// The page for the instructor (instructor.html, D-185): the QR code as a phone sees it, the address, the signs, the keys, the sizes.
// tests/site/qr.test.js checks the QR code itself.
const fs = require('fs'), path = require('path'), jsQR = require('jsqr');
const { test, check, at } = require('../lib/page.js');
const { audit, SIZES } = require('../lib/audit.js');
const { withFonts } = require('../lib/fonts.js');
const { ROOT } = require('../lib/server.js');
const { release } = require('../lib/site.js');
const I = at.instructor, PUBLIC = 'https://tangineering.github.io/Trigger-Trainer/';
const VIEWS = ['overview', 'join', 'freestyle', 'lowready', 'bill', 'box', 'transitions', 'change'];
const SCREENS = [[1920, 1080], [1366, 768], [1024, 768]];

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
/** true when the view is `name`; a link changes it a moment after the click. */
const becomes = async (p, name) => { for (let i = 0; i < 100; i++) { if (await view(p) === name) return true; await p.page.waitForTimeout(10); } return false; };
const view = p => p.page.$eval(I.app, e => e.dataset.view);
const goTo = (p, name) => p.page.evaluate(n => new Promise(ok => { if (location.hash === '#' + n) return ok(); addEventListener('hashchange', () => ok(), { once: true }); location.hash = n; }), name);      // the listener of the page comes first
/** What a camera reads: the pixels of the screen, after `style` was put on the QR code. */
async function scan(p, style = '') {
  await p.page.$eval(I.qr, (e, s) => { e.style.cssText = s; }, style);
  const png = (await p.page.screenshot()).toString('base64');
  const [data, w, h] = await p.page.evaluate(async png => {
    const m = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()), c = Object.assign(document.createElement('canvas'), { width: m.width, height: m.height }).getContext('2d');
    c.drawImage(m, 0, 0); const d = c.getImageData(0, 0, m.width, m.height).data; let s = ''; for (let i = 0; i < d.length; i += 4) s += String.fromCharCode(d[i], d[i + 1], d[i + 2]); return [btoa(s), m.width, m.height];
  }, png);
  const rgb = Buffer.from(data, 'base64'), rgba = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let i = 0; i < w * h; i++) rgba.set(rgb.subarray(i * 3, i * 3 + 3), i * 4);
  const got = jsQR(rgba, w, h, { inversionAttempts: 'dontInvert' });
  await p.page.$eval(I.qr, e => { e.style.cssText = ''; });
  return got && got.data;
}

for (const size of [...SCREENS, [852, 340], [390, 700]]) test(`scan at ${size.join('x')}`, { size }, async p => {
  await openAt(p, PUBLIC + 'instructor.html', 'join');
  check('the whole screen, as it is', await scan(p) === PUBLIC, await scan(p));
  const box = await p.page.$eval(I.qr + ' svg', e => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height); }), k = 148 / box;      // 41 modules
  if (size[0] !== 1920) return;
  check('small: 148 px, less than 4 px for each module', await scan(p, `transform: scale(${k})`) === PUBLIC);
  for (const [name, style] of [['turned by 17°', 'transform: rotate(17deg) scale(.8)'], ['upside down', 'transform: rotate(180deg)'], ['out of focus', 'filter: blur(5px)'], ['seen from the side', 'transform: perspective(1400px) rotateY(38deg) scale(.8)'],
    ['small, turned and out of focus', 'transform: rotate(-12deg) scale(.4); filter: blur(4px)'], ['pale, as in a bright room', 'filter: contrast(.35) brightness(1.3)']]) check(name, await scan(p, style) === PUBLIC);
});

test('the address', async p => {
  const own = async () => [await scan(p), await p.text(I.address), await p.page.locator(I.problem).count()];
  for (const [address, to, text] of [[PUBLIC + 'instructor.html?x=1', PUBLIC, 'tangineering.github.io/Trigger-Trainer/'], ['https://trainer.example.com/instructor.html', 'https://trainer.example.com/', 'trainer.example.com/'],
    ['https://someone.github.io/a%20fork/instructor', 'https://someone.github.io/a%20fork/', 'someone.github.io/a%20fork/']]) {
    if (address.endsWith('instructor')) await p.ctx.route(address, r => r.fulfill({ path: path.join(ROOT, 'instructor.html') }));
    else await openAt(p, address, 'join');
    if (address.endsWith('instructor')) { await openAt(p, to + 'instructor.html'); await p.page.evaluate(() => history.replaceState(null, '', 'instructor#join')); await p.page.evaluate(() => dispatchEvent(new Event('hashchange'))); }
    const got = await own(); check(`${address}: the code and the text give the folder`, got.join() === [to, text, 0].join(), got);
  }
  const problems = await p.page.evaluate(() => Object.fromEntries(['http://localhost:8000/instructor.html', 'http://127.0.0.1/a/instructor.html', 'http://[::1]:80/', 'https://x.localhost/', 'file:///C:/a/instructor.html', 'http://192.168.1.20:8000/instructor.html', 'http://example.org/', 'https://example.org/b/instructor.html?q#join', 'https://me:secret@example.org/'].map(u => { const a = TT.trainerAddress(u); return [u, `${a.problem} ${a.text}`]; })));
  check('which address a student can use', JSON.stringify(Object.values(problems)) === JSON.stringify(['local http://localhost:8000/', 'local http://127.0.0.1/a/', 'local http://[::1]/', 'local x.localhost/', 'local file:///C:/a/', 'http http://192.168.1.20:8000/', 'http http://example.org/', ' example.org/b/', ' example.org/']), problems);
  const at0 = async u => { await p.page.goto(u); return [await p.text(I.problem), await p.page.locator(I.qr).count()]; };
  let got = await at0(p.base + 'instructor.html#join'); check('from localhost: it says that students cannot use the address, and shows no code', /^Students cannot use this address/.test(got[0].trim()) && got[1] === 0, got); await p.shoot('wq-082', 'join-localhost-844x390');
  got = await at0('file://' + path.join(ROOT, 'instructor.html').replace(/\\/g, '/').replace(/^(?!\/)/, '/') + '#join'); check('from the disk too', /^Students cannot use this address/.test(got[0].trim()) && got[1] === 0, got);
  await p.page.keyboard.press('PageDown'); check('and the signs and the keys work there', await view(p) === 'freestyle');
  await openAt(p, 'http://192.168.1.20:8000/instructor.html', 'join'); check('an address without https: the code shows, with a warning', await scan(p) === 'http://192.168.1.20:8000/' && /The alarms cannot work/.test(await p.text(I.problem)));
});

test('keys', { size: [1366, 768] }, async p => {
  await openAt(p, PUBLIC + 'instructor.html'); check('it opens with the overview', await view(p) === 'overview');
  const press = async key => { await p.page.keyboard.press(key); return view(p); }, seen = [];
  for (const key of ['PageDown', 'ArrowRight', 'ArrowDown', 'PageDown', 'PageDown', 'PageDown', 'PageDown', 'PageDown']) seen.push(await press(key));
  check('Page Down and the arrows go through the signs in the order of a class, and stop at the last one', seen.join() === [...VIEWS.slice(1), 'change'].join(), seen);
  check('Page Up, left and up go back', [await press('PageUp'), await press('ArrowLeft'), await press('ArrowUp')].join() === 'transitions,box,bill');
  await p.page.reload(); check('a reload keeps the sign', await view(p) === 'bill');
  check('Escape goes to the overview, where Page Up does nothing', await press('Escape') === 'overview' && await press('PageUp') === 'overview');
  const length = await p.page.evaluate(() => history.length); await press('PageDown'); await press('PageDown'); check('the keys add nothing to the history', await p.page.evaluate(() => history.length) === length);
  await press('Escape'); await p.page.keyboard.down('PageDown'); await p.page.keyboard.down('PageDown'); await p.page.keyboard.up('PageDown'); check('a key that is held goes one sign on', await view(p) === 'join');
  check('a key with Ctrl belongs to the browser', await press('Control+ArrowRight') === 'join');
  await goTo(p, 'overview'); const links = await p.page.$$eval(I.tiles, as => as.map(a => a.getAttribute('href').slice(1)));
  check('the overview leads to every sign', links.join() === VIEWS.slice(1).join(), links);
  for (const id of links) { await goTo(p, 'overview'); await p.page.click(`${I.tiles}[href="#${id}"]`); check(`the tile ${id}`, await becomes(p, id)); }
  await p.page.click(I.previous); check('the buttons go on and back', await becomes(p, 'transitions')); await p.page.click(I.next); check('... to the last sign', await becomes(p, 'change') && await p.page.$eval(I.next, e => !e.hasAttribute('href')));
  await p.page.click(I.overview); check('Overview', await becomes(p, 'overview'));
  await p.page.goto(PUBLIC + 'instructor.html#class=ROOM7'); check('an unknown name gives the overview', await view(p) === 'overview');
});

test('the words', async p => {
  const words = await p.page.evaluate(() => Object.fromEntries(TT.DRILL_MODES.map((m, i) => [m.id, { label: `${i + 1}${m.name}`, words: Object.keys(TT.COMMANDS).map(k => `${TT.COMMANDS[k][0]} ${TT.stepText(m, k)}`) }])));      // from the phone app
  const buttons = await p.page.$$eval('button', bs => bs.map(b => b.textContent.trim()));
  await openAt(p, PUBLIC + 'instructor.html'); const all = {};
  for (const id of VIEWS) { await goTo(p, id); all[id] = await p.text(I.app); }
  for (const id of Object.keys(words)) {
    await goTo(p, id); const rows = await p.page.$$eval(I.rows, ls => ls.map(l => `${l.className} ${l.querySelector('b').textContent}`));
    check(`${id}: five commands of the trainer, with its colors`, rows.length === 5 && rows.every(r => words[id].words.includes(r)) && await p.text(I.title) === words[id].label, rows);
  }
  const room = Object.keys(words).filter(id => all[id].includes('Whole room')), one = Object.keys(words).filter(id => all[id].includes('One student at a time'));
  check('Freestyle, Low Ready and Bill Drill are for the room, Box Drill and Transitions for one student', room.join() === 'freestyle,lowready,bill' && one.join() === 'box,transitions', [room, one]);
  check('in both room drills with a beep the phones stay in Freestyle, and the instructor gives the beep', ['lowready', 'bill'].every(id => /Your phone stays in Freestyle\. The instructor gives (every|the) beep\./.test(all[id])));
  check('no class code, no class link, no promise of beeps at the same time', !/class code|class link|same time|together|synchron|sensitivity/i.test(Object.values(all).join()));
  check('the buttons that the signs name are on the phone', ['Pause', 'Change drill', 'Left hand', 'Right hand', 'Test sound', 'Start'].every(b => buttons.some(x => x.startsWith(b))), buttons);
  check('the safety line shows beside the code', /Dry, phone-only practice\. Never with a real firearm\./.test(all.join) && all.join.includes('QR code'));
});

test('nothing leaves the page', async p => {
  await openAt(p, PUBLIC + 'instructor.html'); for (const id of VIEWS) await goTo(p, id);
  const files = p.asked.map(u => new URL(u).pathname.replace('/Trigger-Trainer/', '')).filter(f => f !== 'favicon.ico').sort();
  check('it loads its own few files, and nothing of the engine or the sound', files.join() === ['css/base.css', 'css/instructor.css', 'icon.svg', 'instructor.html', 'js/command.js', 'js/drills.js', 'js/icons.js', 'js/instructor.js', 'js/qr.js'].filter(f => f !== 'icon.svg' || files.includes(f)).join(), files);
  check('it stores nothing and starts no worker', await p.page.evaluate(async () => !localStorage.length && !(await navigator.serviceWorker?.getRegistrations?.() || []).length));
  await p.ctx.unroute(() => true).catch(() => {}); await p.ctx.setOffline(true); await goTo(p, 'join'); check('once it is open it needs no connection', await scan(p) === PUBLIC); await p.ctx.setOffline(false);
});

test('a script is missing', { site: () => ({}) }, async p => {
  p.site.fault = f => (f === 'js/icons.js' ? 404 : 0); await p.page.goto(p.base + 'instructor.html');
  check('the page says that it did not load', /did not load completely/.test(await p.text('#load')), await p.text(I.app)); p.errors.length = 0;
});

// The offline copy does not hold this page (D-185): it comes from the network, also under a worker, and the phone keeps the trainer.
test('with the worker', { site: () => ({ root: release('1.0.0') }), real: true, serviceWorkers: 'allow' }, async p => {
  check('the worker controls the trainer', await p.workerControls());
  const cached = await p.page.evaluate(async () => (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).map(q => new URL(q.url).pathname)))).flat());
  check('it holds the trainer and no file that only this page needs', cached.includes('/js/command.js') && !cached.some(f => /instructor|qr\.js/.test(f)), cached);
  const here = () => p.page.$eval('html', e => e.dataset.release);
  await p.page.goto(p.base + 'instructor.html#bill'); check('the page works under the worker', await view(p) === 'bill' && await here() === '1.0.0');
  p.site.root = release('1.1.0'); await p.page.goto(p.base + 'instructor.html?2#box'); check('after an update it is the new page with its new files', await view(p) === 'box' && await here() === '1.1.0', await here());
  p.site.fault = () => 'drop'; await p.page.goto(p.base); check('without a connection the trainer still opens', await p.shown(at.start.ov) && await p.page.isEnabled(at.start.go));
});

test('from the trainer', async p => {
  await p.tap(at.start.about); await p.page.click(at.about.instructor); await p.page.waitForURL(/instructor\.html$/); check('About leads to the page', await view(p) === 'overview');
  await p.page.click(I.trainer); await p.page.waitForURL(/index\.html$/); check('and it leads back', await p.shown(at.start.ov));
});

/* ---- sizes ---- */
const PICTURES = { '1920x1080': ['overview', 'join', 'lowready', 'change'], '1366x768': ['freestyle', 'bill', 'transitions'], '1024x768': ['join', 'box'], '390x700': ['join', 'lowready'], '852x340': ['join'] };      // WQ_SCREENSHOTS=all: every view at every size
const phone = Object.fromEntries(SIZES.map(s => [s.size.join('x'), s]));
for (const size of [...SCREENS, ...SIZES.map(s => s.size)]) test(`fits ${size.join('x')}`, { size }, async p => {
  const name = size.join('x'), big = !phone[name]; if (!big) await phone[name].insets(p);
  await openAt(p, PUBLIC + 'instructor.html'); const share = {}, font = await p.page.evaluate(() => __fonts.right()); check('it is measured with the font of the tests', font === '', font);
  for (const id of VIEWS) {
    await goTo(p, id); let bad = await audit(p, 'body');
    if (!big) bad = bad.filter(([, b]) => b[0] !== 'scrolls' && b[1] !== 'text outside' && b[1] !== 'under a cut-out' || size[0] > size[1]);      // upright on a phone the page may scroll
    check(`${id}: nothing is cut off, too small or under the notch${size[0] > size[1] ? ', and nothing scrolls' : ''}`, bad.length === 0, bad);
    if (size[0] < size[1]) check(`${id}: nothing is wider than the phone`, await p.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (big) await withFonts(p, async wide => { if (!wide) share[id] = await p.page.evaluate(() => Math.min(...[...document.querySelectorAll('#view *, #title, #tag, #foot')].filter(e => !e.closest('svg, [aria-hidden]') && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim())).map(e => parseFloat(getComputedStyle(e).fontSize) / innerHeight * 100))); return []; });
    if ((PICTURES[name] || []).includes(id) || process.env.WQ_SCREENSHOTS === 'all') await p.shoot('wq-082', `${id}-${name}`);
  }
  if (!big) return;
  // The smallest letters of a sign. A capital letter is about 72% of the size.
  await goTo(p, 'lowready'); const command = await p.page.$eval(I.rows + ' b', e => parseFloat(getComputedStyle(e).fontSize) / innerHeight * 100);
  check('a command has at least 6.5% of the height of the screen, and every other text for the students at least 3.2%', command >= 6.5 && Object.entries(share).every(([id, v]) => id === 'overview' || v >= 3.2), [command, share]);
});
