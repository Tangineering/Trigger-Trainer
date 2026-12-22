// The site as files on a server: icons and manifest (WQ-037), the offline copy (WQ-043, WQ-068).
// How a phone moves from one release to the next: release.test.js.
const { test, check, at } = require('../lib/page.js');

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
  check('apple-touch-icon is icon-180.png, a 180 px PNG served with 200', r.apple.src.startsWith('icon-180.png?v=') && r.apple.status === 200 && r.apple.type === 'image/png' && r.apple.w === 180 && r.apple.h === 180, r.apple);
});

test('offline', { site: () => ({}), serviceWorkers: 'allow', real: true }, async p => {      // the worker is not on the simulated clock
  const { page, ctx, base } = p, line = () => p.text(at.start.version);
  const v0 = await page.evaluate(() => TDT.VERSION), number = await page.evaluate(() => PageLoad.release);
  const got = await page.evaluate(async () => {           // Start is not tapped: a student who only opens the page gets the copy too
    const reg = await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
    const keys = await caches.keys(), c = await caches.open(keys[0] || 'none');
    return { script: reg.active && reg.active.scriptURL, regs: (await navigator.serviceWorker.getRegistrations()).length, keys, cached: (await c.keys()).map(q => new URL(q.url)).map(u => u.pathname + u.search).sort() };
  });
  check('the page registers sw.js at its fixed address at load, and it controls the page', got.regs === 1 && got.script === base + 'sw.js', got);
  check('one cache, named after the release', got.keys.length === 1 && got.keys[0].startsWith(`tdt-${number}-`), got.keys);
  const want = ['/', ...['engine.js', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'icon.svg', 'manifest.webmanifest'].map(f => `/${f}?v=${number}`)];
  check('the cache holds the page, the engine, the manifest and every icon', want.every(f => got.cached.includes(f)), got.cached);
  await page.waitForFunction(() => /offline ready/.test(document.getElementById('versionLine').textContent), null, { polling: 50 }).catch(() => {});
  check('the version line has the release, the engine and offline ready', await line() === `Version ${number} · engine ${v0} · offline ready`, await line());
  check('the start screen shows the release', await p.text(at.start.release) === `Version ${number}`);

  const asked = []; ctx.on('request', q => asked.push(q.url()));
  await ctx.setOffline(true); p.server.close();
  const reloaded = await page.reload({ waitUntil: 'load' }).then(() => true, () => false);
  const off = reloaded && await page.evaluate(() => ({ v: window.TDT && TDT.VERSION, ctl: !!navigator.serviceWorker.controller }));
  check('offline reload renders the start screen with the same engine version', !!off && await p.shown(at.start.ov) && off.v === v0 && off.ctl, off);
  check('offline reload shows offline ready', !!off && /offline ready/.test(await line()));
  await p.start(); check('Start works offline', (await p.st()).running);
  check('no request leaves the local origin', asked.length > 0 && asked.every(u => u.startsWith(base)), asked);
});
