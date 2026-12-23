// The pages at the public address, and the QR code on them as a phone sees it (instructor.test.js, card.test.js).
const fs = require('fs'), path = require('path'), jsQR = require('jsqr');
const { ROOT } = require('./server.js');
const at = require('./screens.js');
const PUBLIC = 'https://tangineering.github.io/Trigger-Trainer/';

/** Opens the page at an address of the internet; the answers come from the folder of the site, and nothing leaves the computer. */
async function openAt(p, address, view = '') {
  const dir = new URL('./', address);
  p.asked = [];
  await p.ctx.route(u => u.origin === dir.origin, async route => {
    const u = new URL(route.request().url()), f = path.join(ROOT, u.pathname.slice(dir.pathname.length) || 'index.html'); p.asked.push(u.href);
    if (!u.pathname.startsWith(dir.pathname) || !fs.existsSync(f)) return route.fulfill({ status: 404 });
    return route.fulfill({ path: f });
  });
  await p.page.goto(address + (view && '#' + view));
}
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
module.exports = { PUBLIC, openAt, view, becomes, scan };
