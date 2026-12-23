// From one release to the next (WQ-068): the update of a phone that has the worker of the real 0.18.1 release, whole sets,
// a slow or broken server, and pages whose files do not belong together. Service workers need the real clock.
// tests/webkit/release.test.js runs the first five tests in WebKit as well.
const fs = require('fs'), path = require('path');
const { test, check, at } = require('../lib/page.js');
const { release, past, put } = require('../lib/site.js');

const engine = v => ({ 'engine.js': s => s.replace(/const VERSION = '[^']*'/, `const VERSION = '${v}'`) });
const WEBKIT = process.env.TDT_ENGINE === 'webkit';
const opts = root => ({ engine: WEBKIT ? 'webkit' : undefined, real: true, serviceWorkers: 'allow', site: () => ({ root: root(), maxAge: 0 }) });
const OLD = 'v0.18.1', V017 = '340fb7bd9b5481c9bada4c98cc13938a2abfdf34';     // V017: a public 0.17.0 build with a worker; it has no tag

// What the phone runs, and which sets it holds.
const now = p => p.page.evaluate(async () => {
  const c = navigator.serviceWorker.controller, r = await navigator.serviceWorker.getRegistration();
  return { page: window.PageLoad ? PageLoad.release : 'old', engine: window.TDT ? TDT.VERSION : null, works: typeof window.__tdt === 'function',
    states: r && ['installing', 'waiting', 'active'].map(k => r[k] && r[k].state).join(),
    worker: c && c.scriptURL.split('/').pop(), sets: (await caches.keys()).map(k => k.replace(/-\d+$/, '')) };
});
// Wait until the worker holds the set of this release and controls the page.
const installed = (p, number) => p.page.evaluate(async number => {
  for (let i = 0; i < 200; i++) {
    const c = navigator.serviceWorker.controller, reg = await navigator.serviceWorker.getRegistration();
    if (c && c.scriptURL.endsWith('/sw.js') && c.state === 'activated' && reg && !reg.installing && !reg.waiting && (await caches.keys()).some(k => k.startsWith(`tdt-${number}-`))) return true;
    await new Promise(r => setTimeout(r, 50));
  }
  return false;
}, number);
// True when no installation has been running for 0.5 s. In Playwright's WebKit an installation that starts after a page was
// closed in the middle of another one may never end, so launch() waits there before it closes the page.
const idle = (p, ms = 10000) => p.page.evaluate(async ms => {
  for (let i = 0, quiet = 0; i < ms / 50; i++) { const reg = await navigator.serviceWorker.getRegistration(); quiet = reg && !reg.installing ? quiet + 1 : 0; if (quiet === 10) return true; await new Promise(r => setTimeout(r, 50)); }
  return false;
}, ms);
// Open the page again as the home-screen icon does: no page of the site is open, then a new load of the start address.
// `site` is what the server has from then on (server.js). It changes between the two pages, because a page that is still
// open looks for a new release at any time.
async function launch(p, site = {}) {
  if (WEBKIT) await idle(p, 3000);
  await p.page.close(); Object.assign(p.site, site);
  p.page = await p.ctx.newPage(); p.page.on('pageerror', e => p.errors.push(e.message)); p.opened = Date.now(); await p.page.goto(p.base);
}
// No connection. Playwright's WebKit on Linux ends every navigation in its offline mode with an internal error, also when the
// worker has the page. There the server cuts each connection instead, which the worker sees as a failed request too.
const offline = async (p, on) => { if (WEBKIT) p.site.fault = on ? () => 'drop' : null; else await p.ctx.setOffline(on); };
const refused = async p => ({ message: await p.page.locator(at.load.ov).count() === 1, start: await p.page.isEnabled(at.start.go), works: await p.page.evaluate(() => typeof window.__tdt === 'function') });

async function onOldRelease(p, number = '0.18.1') {
  await p.start();
  await p.workerControls();
  const s = await now(p);
  check(`the phone runs the real ${number} release with its worker`, s.page === 'old' && s.engine === number && s.worker === `sw.js?v=${number}` && s.sets.join() === `tdt-${number}`, s);
}

test('from 0.18.1', opts(() => past(OLD)), async p => {
  await onOldRelease(p);
  await launch(p, { root: release('1.0.0', engine('9.0.0')) }); let s = await now(p);
  check('the first load gives the new page with the new engine', s.page === '1.0.0' && s.engine === '9.0.0' && s.works, s);
  check('the new worker takes over without a tap on Start', await installed(p, '1.0.0'), await now(p));
  check('no message that a new version is ready: the page has it already', !(await p.shown(at.start.update)));
  await offline(p, true); await launch(p); s = await now(p);
  check('the second load, offline, gives the whole new release', s.page === '1.0.0' && s.engine === '9.0.0' && s.works && s.worker === 'sw.js', s);
  await p.start(); check('it trains offline', (await p.st()).running);

  await offline(p, false);
  await launch(p, { root: release('1.0.1', engine('9.0.1')) }); s = await now(p);
  check('the release after it arrives at the first load too', s.page === '1.0.1' && s.engine === '9.0.1' && s.works, s);
  check('its set is installed', await installed(p, '1.0.1')); s = await now(p);
  check('only this set and the one before it stay', s.sets.join() === 'tdt-1.0.0,tdt-1.0.1', s.sets);

  await launch(p, { root: past(OLD) }); s = await now(p);
  check('a return to 0.18.1 gives the old page with the old engine', s.page === 'old' && s.engine === '0.18.1' && s.works, s);
  await p.start(); await launch(p, { root: release('1.0.2', engine('9.0.2')) }); s = await now(p);
  check('and the next release arrives after it', s.page === '1.0.2' && s.engine === '9.0.2' && s.works, s);
  check('with its set', await installed(p, '1.0.2'), await now(p));
});

// The last file of the new set waits until the reload is complete. If the installation ends in the few milliseconds in which
// the reload starts, Chromium restarts the old worker for it, and the new one can stay in "installed" for 30 s or, with the
// tools of the test attached, longer (I-36).
test('0.18.1 worker and a failed request', opts(() => past(OLD)), async p => {
  let finish; const reloaded = new Promise(ok => { finish = ok; }), last = f => (f === 'icon-maskable-512.png' ? reloaded : 0);
  await onOldRelease(p);
  await launch(p, { root: release('1.0.0', engine('9.0.0')), fault: f => (f === 'engine.js' ? 'drop' : last(f)) }); let s = await refused(p);
  check('the old worker adds its old engine: the page refuses it and offers Reload', s.message && !s.start && !s.works, s);
  p.site.fault = last; await Promise.all([p.page.waitForNavigation(), p.page.click(at.load.reload)]); s = await now(p);
  check('Reload gives the whole new release', s.page === '1.0.0' && s.engine === '9.0.0' && s.works, s);
  check('through the old worker', s.worker === 'sw.js?v=0.18.1', s);
  finish(0); check('then the new worker takes over', await installed(p, '1.0.0'), await now(p));
});

test('bad connection', opts(() => release('1.0.0', engine('9.0.0'))), async p => {
  check('installed', await installed(p, '1.0.0'));
  const timed = async site => { await launch(p, site); return { ms: WEBKIT ? Date.now() - p.opened : await p.page.evaluate(() => Math.round(performance.getEntriesByType('navigation')[0].responseStart)), ...await now(p) }; };      // ms until the page came (WebKit reports no wait in a worker)
  let s = await timed({ fault: () => 'stall' });
  check('a server that does not answer: the page comes from the phone after about 2.5 s', s.works && s.page === '1.0.0' && s.ms > 2300 && s.ms < (WEBKIT ? 9000 : 5000), s);
  p.site.fault = () => 503; p.own.cutStalled(); s = await timed();
  check('a server error: the page comes from the phone', s.works && s.page === '1.0.0' && (WEBKIT || s.ms < 2000), s);

  // The page itself stays too slow, the rest works: the phone must still leave the old release.
  s = await timed({ root: release('1.1.0', engine('9.1.0')), fault: f => (f === 'index.html' ? new Promise(ok => setTimeout(ok, 3500)) : 0) }); check('a slow page request gives the old release, whole', s.page === '1.0.0' && s.engine === '9.0.0' && s.works, s);
  check('the new set is installed meanwhile', await installed(p, '1.1.0'));
  await p.page.waitForSelector(at.start.update, { timeout: 5000 }).catch(() => {});
  check('the start screen says that a new version is ready', await p.shown(at.start.update));
  await Promise.all([p.page.waitForNavigation(), p.click(at.start.updateNow)]); s = await now(p);
  check('Load it gives the new release, from the phone', s.page === '1.1.0' && s.engine === '9.1.0' && s.works, s);

  // The server still sends the older page, and the new worker is in control from the start: no worker takes over, so the
  // page must ask by itself.
  const old = release('1.0.0', engine('9.0.0')); put(old, 'sw.js', fs.readFileSync(path.join(p.site.root, 'sw.js')));
  await launch(p, { root: old, fault: null }); s = await now(p);
  await p.page.waitForSelector(at.start.update, { timeout: 5000 }).catch(() => {});
  check('an older page from the server also says that the new version is ready', s.page === '1.0.0' && s.works && await p.shown(at.start.update), s);
});

test('new page, slow scripts', opts(() => release('1.0.0', engine('9.0.0'))), async p => {      // D-164
  check('installed', await installed(p, '1.0.0'));
  const next = { root: release('1.1.0', engine('9.1.0')), fault: f => (f === 'index.html' ? 0 : 'stall') };
  for (const n of ['first', 'second']) { await launch(p, next); const s = await now(p); check(`the new page arrives but its script does not, ${n} load: the phone runs its stored release, whole`, s.page === '1.0.0' && s.engine === '9.0.0' && s.works, s); }
  p.site.fault = f => (f === 'engine.js' ? 503 : 0); p.own.cutStalled(); await launch(p); let s = await now(p);
  check('an error for the script: the stored release too', s.page === '1.0.0' && s.engine === '9.0.0' && s.works, s);
  check('and the installation that failed has ended', await idle(p));
  await launch(p, { fault: null }); s = await now(p);
  check('with a good connection the next load gives the new release', s.page === '1.1.0' && s.engine === '9.1.0' && s.works, s);
  check('and its set', await installed(p, '1.1.0'), await now(p));
});

test('return after an old worker', opts(() => past(V017)), async p => {      // a phone that never ran 0.18.1
  await onOldRelease(p, '0.17.0');
  await launch(p, { root: release('1.0.0', engine('9.0.0')) }); let s = await now(p);
  check('from 0.17.0 to the new release', s.page === '1.0.0' && s.engine === '9.0.0' && s.works, s);
  check('and the new worker takes over', await installed(p, '1.0.0'), await now(p));
  await launch(p, { root: past(OLD) }); s = await now(p);
  check('the first load after the return to 0.18.1 has the engine of 0.18.1, not the one of the old cache', s.page === 'old' && s.engine === '0.18.1' && s.works, s);
});

test('incomplete set', opts(() => release('1.0.0', engine('9.0.0'))), async p => {
  check('installed', await installed(p, '1.0.0'));
  // The server is in the middle of an update: a new list, but still an old icon.
  const next = release('1.1.0', engine('9.1.0')); fs.appendFileSync(path.join(next, 'icon-192.png'), 'x');
  await launch(p, { root: next }); check('the installation has ended', await idle(p)); let s = await now(p);
  check('a set with a wrong file is not installed; the set before it stays', s.page === '1.1.0' && s.sets.join() === 'tdt-1.0.0', s);
  await offline(p, true); await launch(p); s = await now(p);
  check('offline the phone runs the last whole set', s.page === '1.0.0' && s.engine === '9.0.0' && s.works, s);
  await idle(p); await offline(p, false);
  await launch(p, { root: release('1.1.0', engine('9.1.0')) }); check('the next load installs the set when the server is right', await installed(p, '1.1.0'), await now(p));
});

test('mixed files', opts(() => { const a = release('1.0.0'), b = release('0.9.0'); put(a, 'engine.js', fs.readFileSync(path.join(b, 'engine.js'))); return a; }), async p => {
  const s = await refused(p);
  check('a page with a script of another release does not start', s.message && !s.start && !s.works, s);
  check('it says what to do', /did not load completely/.test(await p.text(at.load.title)) && await p.onTop(at.load.reload));
  await p.shoot('wq-068', 'load-message');
});

// A browser extension or an in-app browser can insert scripts of its own.
const foreign = src => ({ site: () => ({}), init: `new MutationObserver((m, o) => { if (!document.head) return; o.disconnect(); document.head.prepend(Object.assign(document.createElement('script'), { src: '${src}' })); }).observe(document, { childList: true, subtree: true });` });
if (!WEBKIT) for (const [what, src] of [['that loads', 'data:text/javascript,window.foreign=1'], ['that is blocked', 'http://127.0.0.1:1/x.js']]) test(`foreign script ${what}`, foreign(src), async p => {
  await p.page.waitForTimeout(300);
  const n = await p.page.evaluate(() => document.querySelectorAll('script[src]:not([src*="?v="])').length), s = await refused(p);
  check('it is in the page, and the trainer starts all the same', n === 1 && !s.message && s.start && s.works, [n, s]);
});

if (!WEBKIT) test('missing file', { site: () => ({}) }, async p => {
  p.site.fault = f => (f === 'engine.js' ? 404 : 0); await p.page.goto(p.base); let s = await refused(p);
  check('a script that does not load: the message, and Start stays off', s.message && !s.start && !s.works, s);
  let answer; p.site.fault = f => (f === 'engine.js' ? new Promise(ok => { answer = ok; }) : 0);
  await p.page.goto(p.base, { waitUntil: 'commit' }); await p.page.waitForSelector(at.start.go, { state: 'attached' });
  s = await refused(p); check('while a script is still loading Start is off', !s.message && !s.start, s);
  await p.wait(10100); s = await refused(p);
  check('after 10 s the page says that it is still loading', s.message && /still loading/.test(await p.text(at.load.title)), s);
  answer(0); await p.page.waitForLoadState('load'); s = await refused(p);
  check('the message goes away when the script arrives', !s.message && s.start && s.works, s);
});

// Each script and style sheet in turn: the page refuses to start, and no other file fails because of it.
if (!WEBKIT) test('each file missing', { site: () => ({}) }, async p => {
  const files = await p.page.$$eval('script[src], link[rel="stylesheet"]', es => es.map(e => (e.getAttribute('src') || e.getAttribute('href')).split('?')[0])), bad = [];
  await p.page.evaluate(() => localStorage.clear());
  for (const file of files) {
    p.site.fault = f => (f === file ? 404 : 0); await p.page.goto(p.base); const s = await refused(p);
    if (!s.message || s.start || s.works || await p.page.evaluate(() => localStorage.length)) bad.push([file, s]);
  }
  check(`without any one of its ${files.length} files: the message, Start stays off, nothing is stored`, files.length > 20 && bad.length === 0, bad);
});

if (!WEBKIT) test('from the disk', { site: () => ({}) }, async p => {
  await p.page.goto('file://' + path.join(__dirname, '..', '..', 'index.html').replace(/\\/g, '/').replace(/^(?!\/)/, '/'));
  const s = await refused(p); check('the page also starts from a file, for a laptop demo', !s.message && s.start && s.works, s);
  await p.start(); await p.openSettings(); await p.resume(); check('and it trains there', (await p.st()).running && !(await p.st()).paused);
});
