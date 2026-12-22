// The site as files on a server: icons and manifest (WQ-037), the offline copy (WQ-043).
const { test, check, at } = require('../lib/page.js');
const { serve } = require('../lib/server.js');

test('icons', async p => {
  const r = await p.page.evaluate(async () => {
    const probe = async src => { const x = await fetch(src), b = await x.blob(); let w = 0, h = 0; if (x.ok && b.type === 'image/png') { const m = await createImageBitmap(b); w = m.width; h = m.height; } return { src, status: x.status, type: b.type, w, h }; };
    const m = await fetch(document.querySelector('link[rel="manifest"]').getAttribute('href')); let man = null; try { man = JSON.parse(await m.text()); } catch (e) {}
    return { page: (await fetch('./')).status, status: m.status, parsed: !!man, icons: man ? await Promise.all(man.icons.map(async i => ({ ...i, got: await probe(i.src) }))) : [], apple: await probe(document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href')) };
  });
  check('index.html served over HTTP', r.page === 200);
  check('the manifest is served (200) and parses as JSON', r.status === 200 && r.parsed, r);
  check('every manifest icon is served with 200', r.icons.length > 0 && r.icons.every(i => i.got.status === 200), r.icons);
  const has = (sz, purpose) => r.icons.some(i => i.type === 'image/png' && i.sizes === `${sz}x${sz}` && i.purpose === purpose && i.got.w === sz && i.got.h === sz);
  check('manifest lists 192 and 512 px PNG icons of their stated size', has(192, 'any') && has(512, 'any'), r.icons);
  check('manifest lists a 512 px maskable PNG', has(512, 'maskable'), r.icons);
  check('apple-touch-icon is icon-180.png, a 180 px PNG served with 200', r.apple.src === 'icon-180.png' && r.apple.status === 200 && r.apple.type === 'image/png' && r.apple.w === 180 && r.apple.h === 180, r.apple);
});

test('offline', { serviceWorkers: 'allow', real: true }, async p => {      // the worker is not on the simulated clock
  const { page, ctx, base } = p, line = () => p.text(at.start.version);
  const v0 = await page.evaluate(() => TDT.VERSION);
  const before = await page.evaluate(async () => ({ ctl: !!navigator.serviceWorker.controller, regs: (await navigator.serviceWorker.getRegistrations()).length }));
  check('no worker is registered before Start', !before.ctl && before.regs === 0 && !/offline/.test(await line()), before);
  await page.click(at.start.go);
  const got = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
    const keys = await caches.keys(), c = await caches.open(keys.find(k => k.startsWith('tdt-')) || 'none');
    return { script: reg.active && reg.active.scriptURL, ctl: !!navigator.serviceWorker.controller, keys, cached: (await c.keys()).map(q => new URL(q.url).pathname).sort() };
  });
  check('Start registers sw.js?v=<VERSION> and it controls the page', got.ctl && got.script === base + 'sw.js?v=' + encodeURIComponent(v0), got);
  check('the cache is named after the engine version', got.keys.length === 1 && got.keys[0] === 'tdt-' + v0, got.keys);
  const want = ['/', '/engine.js', '/icon-180.png', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/icon.svg', '/index.html', '/manifest.webmanifest'];
  check('the cache holds the page, the engine, the manifest and every icon', JSON.stringify(got.cached) === JSON.stringify(want), got.cached);
  check('the version line says offline ready once the worker controls the page', /offline ready/.test(await line()), await line());

  const asked = []; ctx.on('request', q => asked.push(q.url()));
  await ctx.setOffline(true); p.server.close();
  const reloaded = await page.reload({ waitUntil: 'load' }).then(() => true, () => false);
  const off = reloaded && await page.evaluate(() => ({ v: window.TDT && TDT.VERSION, ctl: !!navigator.serviceWorker.controller }));
  check('offline reload renders the start screen with the same engine version', !!off && await p.shown(at.start.ov) && off.v === v0 && off.ctl, off);
  check('offline reload shows offline ready', !!off && /offline ready/.test(await line()));
  check('no request leaves the local origin', asked.length > 0 && asked.every(u => u.startsWith(base)), asked);
  const old = await page.evaluate(() => caches.keys());
  await ctx.setOffline(false); const again = await serve(p.server.port);
  const next = await page.evaluate(async () => {           // a new version string installs a new worker, which deletes the old cache
    const swap = new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
    await navigator.serviceWorker.register('sw.js?v=wq043-next', { updateViaCache: 'none' }); await swap;
    for (let i = 0; i < 50 && (await caches.keys()).length !== 1; i++) await new Promise(r => setTimeout(r, 50));
    return { keys: await caches.keys(), script: navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL };
  });
  check('a changed version string makes a new cache and deletes the old one', old.includes('tdt-' + v0) && next.keys.join() === 'tdt-wq043-next' && /sw\.js\?v=wq043-next$/.test(next.script || ''), { old, next });
  await page.goto('about:blank'); again.close();
});
