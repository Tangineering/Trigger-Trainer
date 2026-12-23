// The tests measure with the fonts of tests/lib/fonts.js on every computer (D-178). These checks fail when the page draws with
// another font. The second half: every text also has room on the screens that are not of the class .page.
const fs = require('fs'), path = require('path');
const { test, check, at } = require('../lib/page.js');
const { audit, SIZES } = require('../lib/audit.js');
const { FONTS, WIDE } = require('../lib/fonts.js');
const CSS = path.join(__dirname, '..', '..', 'css'), css = fs.readdirSync(CSS).map(f => fs.readFileSync(path.join(CSS, f), 'utf8')).join('\n');

test('the font of the tests is in use', async p => {
  const right = () => p.page.evaluate(() => __fonts.right()), width = async () => (await p.page.evaluate(() => __fonts.width()))[0], got = {};
  for (const name of Object.keys(FONTS)) for (const wide of [false, true]) { await p.useFont(name, wide); const wrong = await right(); check(`${name}${wide ? ` ${WIDE}%` : ''}: loaded, and as wide as it must be`, wrong === '', wrong); got[name + wide] = await width(); }
  check('the four have different widths', Object.values(got).every((a, i, all) => all.every((b, k) => i === k || Math.abs(a / b - 1) > .01)), got);
  await p.useFont('inter');
  const weights = [...new Set([400, ...(css.match(/font-weight:\s*\d+/g) || []).map(s => +s.match(/\d+$/)[0])])].sort((a, b) => a - b);
  const wide = await p.page.evaluate(ws => ws.map(w => { const c = document.createElement('canvas').getContext('2d'); c.font = `${w} 100px "Test Inter"`; return c.measureText('Trigger Discipline').width; }), weights);
  check(`each weight of the page is a weight of the font: ${weights}`, weights.length > 4 && wide.every((w, i) => !i || w > wide[i - 1] + .5), wide);
  await p.page.evaluate(() => document.fonts.clear()); const wrong = await right();
  check('without the font the check fails', /the tests need inter/.test(wrong), wrong);
});

test('the page itself loads no font', async p => check('no @font-face in the style sheets', !/@font-face|@import/.test(css)));

// Every letter comes from the font of the tests, in every screen. Not checked: the numbers of the sensors (monospace) and the
// loudspeaker button of How it works (emoji). The files do not have the SIGNS, so these come from the computer.
const SIGNS = '⋮→▸⚙✓✋♪●';
const WAYS = { start: async () => {}, about: p => p.tap(at.start.about), picker: p => p.openPicker(), drill: async p => { await p.openPicker(); await p.tap(at.picker.how('box')); }, tutorial: p => p.tap(at.start.how), settings: p => p.tap(at.start.settings),
  trainer: p => p.start(), pause: async p => { await p.start(); await p.pause(); }, summary: async p => { await p.start(); await p.finish(); }, motion: async p => { await p.page.evaluate(() => Object.defineProperty(navigator, 'userAgentData', { value: { platform: 'Android' } })); await p.start(); await p.sensor('none'); await p.wait(5500); }, rotate: async p => { await p.start(); await p.turnPhone('portrait'); await p.wait(3300); } };
for (const [name, way] of Object.entries(WAYS)) test(`the letters of ${name}`, async p => {
  await way(p); await p.wait(50); const cdp = await p.ctx.newCDPSession(p.page); await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const pages = name === 'tutorial' ? 8 : 1;
  for (let page = 1; page <= pages; page++) {
    const foreign = []; let n = 0;
    const texts = await p.page.evaluate(sel => { document.querySelectorAll('[data-look]').forEach(e => e.removeAttribute('data-look')); const all = [...document.querySelector(sel).querySelectorAll('*')].filter(e => e.getClientRects().length && !e.closest('.live, #debug, #tutHear') && [...e.childNodes].some(c => c.nodeType === 3 && c.data.trim())); all.forEach((e, i) => e.setAttribute('data-look', i)); return all.map(e => e.textContent); }, name === 'trainer' ? at.trainer.stage : at[name].ov);
    const { root } = await cdp.send('DOM.getDocument'), { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-look]' });
    for (const [i, nodeId] of nodeIds.entries()) {
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId }), other = fonts.filter(f => !f.isCustomFont); n += fonts.length;
      if (other.reduce((sum, f) => sum + f.glyphCount, 0) > [...texts[i]].filter(c => SIGNS.includes(c)).length) foreign.push([texts[i], other]);
    }
    check(`all from the font of the tests${pages > 1 ? `, page ${page}` : ''}`, texts.length > 3 && nodeIds.length === texts.length && n >= texts.length && foreign.length === 0, [texts.length, n, foreign]);
    if (page < pages) await p.tap(at.tutorial.next, 16);
  }
});

// The other screens are audited in the file of their subject.
for (const size of SIZES) test(`room for the text, ${size.name}`, { size: size.size, drill: 'transitions' }, async p => {
  await size.insets(p); const see = async (what, ov) => { const bad = await audit(p, ov, { plain: true }); check(`${what}: no text is cut off, lies over another or leaves its box`, bad.length === 0, bad); };
  const upright = size.size[1] > size.size[0], sideways = () => upright && p.turnPhone('landscape'), back = () => upright && p.turnPhone(size.size);
  await p.tap(at.start.settings); await see('Settings', at.settings.ov); await p.tap(at.settings.done);
  await p.tap(at.start.how); for (let i = 1; i <= 8; i++) { await see(`How it works ${i}`, at.tutorial.ov); if (i < 8) await p.tap(at.tutorial.next, 16); } await p.tap(at.tutorial.skip);
  await sideways(); await p.start(); await p.finish(); await back(); await see('the summary', at.summary.ov);
  const shot = { grade: 'Jerked' }, reps = Array.from({ length: 5 }, (_, i) => ({ rep: i + 1, reaction: 1.23, split: .45, splits: [.45, .52, .61], time: 2.34, early: 1, withAlarm: true, shots: [shot, { unsafe: true }, shot] }));
  const runs = [{ drill: 'bill', first: 1.2, splits: [.4, .4, .4, .4, .4], shots: Array(6).fill(shot) }, { drill: 'box', reps }, { drill: 'lowready', reps, avgReaction: 1.2, bestReaction: 1.1 },
    { drill: 'transitions', first: 1.2, pairSplits: Array(5).fill(.45), transitions: Array(4).fill(.8), avgTransition: .8, shots: Array(10).fill(shot) }];
  for (const r of runs) { await p.page.evaluate(r => TT.showDrillResult(r), { total: 12.34, early: 2, withAlarm: true, alarms: 2, ...r }); await p.wait(50); await see(`the longest results of ${r.drill}`, at.results.ov); }
});
