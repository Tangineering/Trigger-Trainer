// The student card (card.html, D-186): it prints on one page of A4 and of US Letter, in color and in gray, and its QR code can be read.
// names.test.js checks the names on it.
const { test, check, at } = require('../lib/page.js');
const { audit, SIZES } = require('../lib/audit.js');
const { withFonts } = require('../lib/fonts.js');
const { PUBLIC, openAt, foreign, kept, becomes, scan } = require('../lib/public.js');
const C = at.card, PAPER = { A4: [794, 1123], Letter: [816, 1056] }, MM = 96 / 25.4;      // CSS px
const GRAY = 'html { filter: grayscale(1); }';
const pages = pdf => (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length;
/** Shows the card as the paper has it, with its margins of 10 mm. */
const asPaper = async (p, [w, h], css = '') => { await p.page.emulateMedia({ media: 'print' }); await p.page.setViewportSize({ width: w, height: h }); await p.page.addStyleTag({ content: `body { padding: 10mm; } ${css}` }); };

test('on paper', { size: [1366, 768] }, async p => {
  await openAt(p, PUBLIC + 'card.html');
  const bad = await withFonts(p, async wide => {
    const font = await p.page.evaluate(() => __fonts.right()), wrong = font ? [font] : [];
    for (const format of Object.keys(PAPER)) for (const color of [true, false]) {
      const style = color ? null : await p.page.addStyleTag({ content: GRAY }), n = pages(await p.page.pdf({ format, printBackground: color }));
      if (n !== 1) wrong.push([format, color, n, 'pages']);
      if (style) await style.evaluate(e => e.remove());
    }
    await p.page.emulateMedia({ media: 'print' }); await p.page.setViewportSize({ width: Math.floor(186 * MM), height: 1200 });
    const [w, h] = await p.page.$eval(C.card, e => { const r = e.getBoundingClientRect(); return [r.width, r.height]; });
    if (w > 186.1 * MM || h > 252 * MM) wrong.push(['mm', w / MM, h / MM]);
    await p.page.emulateMedia({ media: null }); await p.page.setViewportSize({ width: 1366, height: 768 }); return wrong;
  });
  check('one page of A4 and of US Letter, in color and in gray, with every font, also 8% larger; at most 186 x 252 mm', bad.length === 0, bad);
  await p.page.addStyleTag({ content: '#card { min-height: 300mm; }' }); check('the check finds a card that is too long', pages(await p.page.pdf({ format: 'Letter' })) === 2);
});

for (const [name, size] of Object.entries(PAPER)) test(`the picture on ${name}`, { size: [1366, 768] }, async p => {
  await openAt(p, PUBLIC + 'card.html'); await asPaper(p, size);
  const bad = (await audit(p, C.card)).filter(([, b]) => b[1] !== 'small letters' && b[0] !== 'scrolls');         // 10 pt on paper; the test above measures the height
  check('no text is cut off, leaves its box or lies over another one', bad.length === 0, bad);
  check('the buttons are not on the paper', !(await p.shown(C.bar)));
  check('the QR code can be read', await scan(p, C.qr) === PUBLIC); await p.shoot('wq-083', `card-${name.toLowerCase()}`);
  await p.page.addStyleTag({ content: GRAY }); check('also in gray', await scan(p, C.qr) === PUBLIC); await p.shoot('wq-083', `card-${name.toLowerCase()}-gray`);
});

test('in gray', async p => {                               // without color, the letters must still stand out, and each command must have a sign and the name of its color
  await openAt(p, PUBLIC + 'card.html');
  const rows = await p.page.$$eval(C.chips, cs => cs.map(c => {
    const light = s => { const [r, g, b] = s.match(/[\d.]+/g).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const s = getComputedStyle(c), back = s.backgroundColor === 'rgba(0, 0, 0, 0)' ? 1 : light(s.backgroundColor), ink = light(s.color);
    return { text: c.textContent, color: c.nextElementSibling.querySelector('strong').textContent, ratio: (Math.max(back, ink) + .05) / (Math.min(back, ink) + .05), icon: c.querySelector('svg').innerHTML, printed: s.printColorAdjust };
  }));
  check('six commands with a contrast of 4.5 or more', rows.length === 6 && rows.every(r => r.ratio >= 4.5), rows.map(r => [r.text, r.ratio]));
  check('each has its own sign and the name of its color', new Set(rows.map(r => r.icon)).size === 6 && rows.map(r => r.color.split(/[ ,.]/)[0]).join() === 'Gray,Green,Amber,Blue,Red,Red', rows.map(r => r.color));
  check('the browser prints the colors also without the option for backgrounds', rows.every(r => r.printed === 'exact'), rows.map(r => r.printed));
});

test('the words', async p => {
  await openAt(p, PUBLIC + 'card.html'); const text = (await p.text(C.card)).replace(/\s+/g, ' ');
  check('the safety line', text.includes('Dry, phone-only practice. Never with a real firearm. Use it with a qualified instructor.'));
  check('in class Freestyle and the beep of the instructor, at home the own phone', /In class, stay in Freestyle\. The instructor gives the beep\. At home, your own phone gives it/.test(text));
  check('no class code and no promise of beeps at the same time', !/class code|class link|same time|together|synchron/i.test(text));
  check('four rules', await p.page.locator('#rules li').count() === 4);
  check('the address', (await p.text(C.address)) === 'tangineering.github.io/Trigger-Trainer/' && await p.page.locator(C.problem).count() === 0);
});

test('from the page for instructors and back', async p => {
  await openAt(p, PUBLIC + 'instructor.html'); check('the overview has the link', await p.shown(at.instructor.card));
  await p.page.click(at.instructor.next); await becomes(p, 'join'); check('a sign has not', !(await p.shown(at.instructor.card)));
  await p.page.click(at.instructor.overview); await becomes(p, 'overview'); await p.page.click(at.instructor.card); await p.page.waitForURL(/card\.html$/);
  await p.page.evaluate(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1; }; }); await p.page.click(C.print); check('Print opens the print window once', await p.page.evaluate(() => window.__printed) === 1);
  check('it asks no other address', p.asked.some(u => u.endsWith('card.html')) && foreign(p).length === 0, foreign(p)); check('it stores nothing', (await kept(p)).length === 0, await kept(p));
  await p.page.click(C.signs); await p.page.waitForURL(/instructor\.html$/); check('and back', await p.shown(at.instructor.app));
});

test('an address that students cannot use', async p => {
  await p.page.goto(p.base + 'card.html'); check('from localhost: a warning and no code', /^Students cannot use this address/.test((await p.text(C.problem)).trim()) && !(await p.shown(C.qr)));
  await openAt(p, 'http://192.168.1.20:8000/card.html'); check('without https: the code with a warning', await p.shown(C.qr) && /The alarms cannot work/.test(await p.text(C.problem)));
});

test('a script is missing', { site: () => ({}) }, async p => {
  p.site.fault = f => (f === 'js/qr.js' ? 404 : 0); await p.page.goto(p.base + 'card.html');
  check('the page says that it did not load, and shows no card', await p.shown(C.load) && !(await p.shown(C.card)) && /did not load completely/.test(await p.text(C.load))); p.errors.length = 0;
});

for (const { name, size, insets } of [{ name: '1366x768', size: [1366, 768], insets: () => {} }, ...SIZES]) test(`on a screen of ${name}`, { size }, async p => {
  await insets(p); await openAt(p, PUBLIC + 'card.html');
  if (size[0] === 390 || size[0] === 1366) await p.shoot('wq-083', `screen-${name}`);
  const tall = await p.page.evaluate(() => document.documentElement.scrollHeight); await p.page.setViewportSize({ width: size[0], height: tall + 600 });      // it scrolls, so look at all of it
  const bad = await audit(p, 'body'); check('nothing is cut off, too small or under the notch', bad.filter(([, b]) => b[0] !== 'scrolls').length === 0, bad);
  check('nothing is wider than the screen', await p.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});
