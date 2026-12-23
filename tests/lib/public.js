// The pages at the public address, and the QR code on them as a phone sees it (instructor.test.js, card.test.js).
const fs = require('fs'), path = require('path'), jsQR = require('jsqr');
const { ROOT } = require('./server.js');
const at = require('./screens.js');
const PUBLIC = 'https://tangineering.github.io/Trigger-Trainer/';

/** Opens the page at an address of the internet; the answers come from the folder of the site, and nothing leaves the computer. */
async function openAt(p, address, view = '') {
  const dir = new URL('./', address);
  if (!p.asked) {                                        // every request of the browser is noted; one to a place that no test has opened is stopped
    p.asked = []; p.places = new Set([new URL(p.base).origin]);
    p.ctx.on('request', r => { if (/^https?:/.test(r.url())) p.asked.push(r.url()); }); p.page.on('websocket', w => p.asked.push(w.url()));
    await p.ctx.route(u => /^https?:$/.test(u.protocol) && !p.places.has(u.origin), r => r.abort());
  }
  p.places.add(dir.origin); p.asked.length = 0;
  await p.ctx.route(u => u.origin === dir.origin, async route => {
    const u = new URL(route.request().url()), f = path.join(ROOT, u.pathname.slice(dir.pathname.length) || 'index.html');
    if (!u.pathname.startsWith(dir.pathname) || !fs.existsSync(f)) return route.fulfill({ status: 404 });
    return route.fulfill({ path: f });
  });
  await p.page.goto(address + (view && '#' + view));
}
/** The requests since openAt() that went to another origin than the public address: none may (hard constraint 3 in CLAUDE.md). */
const foreign = p => p.asked.filter(u => new URL(u).origin !== new URL(PUBLIC).origin);
/** What the page has stored: cookies, storage, databases, caches and workers. */
const kept = async p => [...(await p.ctx.cookies()).map(c => 'cookie ' + c.name), ...await p.page.evaluate(async () => [
  ...document.cookie ? ['document.cookie'] : [], ...Object.keys(localStorage).map(k => 'localStorage ' + k), ...Object.keys(sessionStorage).map(k => 'sessionStorage ' + k),
  ...(await indexedDB.databases()).map(d => 'database ' + d.name), ...(await caches.keys()).map(k => 'cache ' + k),
  ...(await navigator.serviceWorker?.getRegistrations?.() || []).map(() => 'worker')])];
const view = p => p.page.$eval(at.instructor.app, e => e.dataset.view);
/** true when the view of instructor.html is `name`, or becomes it within a second. It polls from Node: the clock of the page can be simulated. */
const becomes = async (p, name) => { for (let i = 0; i < 100; i++) { if (await view(p) === name) return true; await p.page.waitForTimeout(10); } return false; };
/** What a camera reads: the pixels of the screen, after `style` was put on the QR code `qr` (a selector). */
async function scan(p, qr, style = '') {
  await p.page.$eval(qr, (e, s) => { e.style.cssText = s; }, style);
  const png = (await p.page.screenshot()).toString('base64');
  const [data, w, h] = await p.page.evaluate(async png => {
    const m = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), c = Object.assign(document.createElement('canvas'), { width: m.width, height: m.height }).getContext('2d');
    c.drawImage(m, 0, 0); const d = c.getImageData(0, 0, m.width, m.height).data; let s = ''; for (let i = 0; i < d.length; i += 4) s += String.fromCharCode(d[i], d[i + 1], d[i + 2]); return [btoa(s), m.width, m.height];
  }, png);
  const rgb = Buffer.from(data, 'base64'), rgba = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let i = 0; i < w * h; i++) rgba.set(rgb.subarray(i * 3, i * 3 + 3), i * 4);
  const got = jsQR(rgba, w, h, { inversionAttempts: 'dontInvert' });
  await p.page.$eval(qr, e => { e.style.cssText = ''; });
  return got && got.data;
}
module.exports = { PUBLIC, openAt, foreign, kept, view, becomes, scan };
