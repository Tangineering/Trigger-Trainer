// The second tap of a double tap (docs/spec/page.md, D-183): it lands on the screen that the first tap has opened. It must not set
// downrange, start a drill, leave Finished, or open a link of the start screen (D-190). The two taps are real touches at the same point, 120 ms apart.
const { test, check, at } = require('../lib/page.js');
const { SIZES } = require('../lib/audit.js');
const { run, shotsOf } = require('../lib/runs.js');
const GAP = 120;

const middle = async (p, sel) => { const b = await (await p.page.$(sel)).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
async function twice(p, sel) {
  await p.ready(); const [x, y] = await middle(p, sel);
  await p.page.touchscreen.tap(x, y); await p.started(); await p.wait(GAP);
  const under = await p.page.evaluate(([x, y]) => { const b = document.elementFromPoint(x, y).closest('button, a'); return b ? b.id || b.className || b.textContent : ''; }, [x, y]);
  await p.page.touchscreen.tap(x, y); await p.wait(100); return under;
}
// The results of a run; the real way to them is in results.test.js.
const results = async p => { const r = run('bill', 'C C C C C C'); await p.page.evaluate(([r, shots]) => { TT.engine.view().shots.push(...shots); TT.showDrillResult(r); }, [r, shotsOf(r)]); await p.wait(50); };

for (const size of SIZES) for (const hand of ['right', 'left']) test(`${size.name}, ${hand} hand`, { size: size.size, settings: { hand }, drill: 'freestyle' }, async p => {
  await size.insets(p); const wide = size.size[0] > size.size[1], under = [], bad = [];
  const turn = async up => { if (!wide) await p.turnPhone(up ? size.size : [700, 390]); };
  // want: the screen that must show, and a drill that must be selected; downrange is never set.
  const see = async (name, sel, want, drill) => { const u = await twice(p, sel), s = await p.st(); under.push(u); if (s.screen !== want || s.refSet || s.drillSel !== drill) bad.push([name, u, s.screen, s.refSet, s.drillSel]); };
  await see('Change drill on the start screen', at.start.drill, 'picker', 'freestyle');
  await see('How', at.picker.how('transitions'), 'drill', 'freestyle'); await p.ready(); await p.tap(at.drill.back); await p.ready(); await p.tap(at.picker.back);
  if (wide) await see('Start', at.start.go, 'trainer', 'freestyle'); else { await turn(false); await p.start(); }
  await p.pause(); await turn(true); await see('Change drill on Pause', at.pause.change, 'picker', 'freestyle'); await p.ready(); await p.tap(at.picker.back);
  if (wide) { await see('Resume', at.pause.resume, 'trainer', 'freestyle'); await p.pause(); await see('Restart in Freestyle', at.pause.restart, 'trainer', 'freestyle'); await p.pause(); }
  await see('Finish on Pause', at.pause.finish, 'summary', 'freestyle');
  await see('Change drill on Finished', at.summary.change, 'picker', 'freestyle'); await p.ready(); await p.tap(at.picker.back);
  if (wide) { await see('Resume on Finished', at.summary.resume, 'trainer', 'freestyle'); await p.pause(); } else { await p.ready(); await turn(false); await p.tap(at.summary.resume); await p.pause(); }
  await turn(false); await p.openPicker(at.pause.change); await p.tap(at.picker.run('bill'));
  if (wide) { await p.pause(); await see('Restart', at.pause.restart, 'trainer', 'bill'); }
  await results(p); await turn(true); await see('Change drill on the results', at.results.change, 'picker', 'bill'); await p.ready(); await p.tap(at.picker.back);
  await see('Finish on the results', at.results.finish, 'summary', 'bill');
  if (wide) { await see('Restart on Finished', at.summary.restart, 'trainer', 'bill'); await results(p); await see('Restart on the results', at.results.restart, 'trainer', 'bill'); }
  check(`the second tap changes nothing (under the finger: ${[...new Set(under.filter(Boolean))].join(', ')})`, bad.length === 0, bad);
  check('it does lie on buttons, so this test means something', under.filter(Boolean).length >= 3, under);
});

// Back of the drill list and Done of Settings lie over About, Source or the button of a new version.
for (const size of SIZES) for (const hand of ['right', 'left']) test(`back to the start screen, ${size.name}, ${hand} hand`, { size: size.size, settings: { hand } }, async p => {
  await size.insets(p); await p.ctx.route(/ko-fi|github/, r => r.abort());
  let opened = 0, loads = 0; p.ctx.on('page', () => opened++); p.page.on('framenavigated', () => loads++);
  const under = [];
  for (const [open, back] of [[at.start.drill, at.picker.back], [at.start.settings, at.settings.done], [at.start.about, at.about.back]]) for (const update of [false, true]) {
    await p.page.evaluate(on => { document.getElementById('updateNote').hidden = !on; }, update);
    await p.ready(); await p.tap(open); under.push(await twice(p, back)); const s = await p.st();
    check(`${back}${update ? ', with a new version' : ''}: the start screen stays, and no link opens`, s.screen === 'start' && !s.running && !opened && !loads, [s.screen, opened, loads, under]);
  }
  // At 852 x 340, left hand, the point lies just beside About, which Chromium still gives the tap.
  if (size.size[0] > size.size[1] && !(size.name === '852x340' && hand === 'left')) check('the second tap does lie on something, so this test means something', under.filter(Boolean).length >= 3, under);
});
test('a link after the first moment, and with the keyboard', async p => {
  await p.ctx.route(/ko-fi|github/, r => r.abort()); await p.tap(at.start.settings); await p.ready(); await p.tap(at.settings.done, 50);
  const opens = async act => { const page = p.ctx.waitForEvent('page', { timeout: 3000 }).then(w => w.close().then(() => true), () => false); await act(); return page; };
  const link = 'a[href*="github.com"]'; check('Enter opens it at once', await opens(async () => { await p.page.focus(link); await p.page.keyboard.press('Enter'); }));
  await p.ready(); check('a tap after 0.5 s opens it', await opens(() => p.page.click(link)));
});

test('later taps and the keyboard', { size: [852, 340], drill: 'bill' }, async p => {
  await p.start(); await p.page.focus(at.trainer.downrange); await p.page.keyboard.press('Enter'); await p.wait(20); check('the keyboard sets downrange at once', (await p.st()).refSet);
  await p.pause(); await p.tap(at.pause.change, 50); await p.page.focus(at.picker.run('box')); await p.page.keyboard.press('Enter'); await p.wait(50); check('and starts a drill at once', (await p.st()).drillSel === 'box' && (await p.st()).screen === 'trainer');
  await p.pause(); await p.tap(at.pause.change, 480); await p.tap(at.picker.run('bill'), 20); check('a tap after 0.48 s does not', (await p.st()).screen === 'picker');
  await p.wait(30); await p.tap(at.picker.run('bill'), 50); check('a tap after 0.5 s does', (await p.st()).drillSel === 'bill');
  await p.pause(); await p.nextStudent(); const [x, y] = await middle(p, at.trainer.downrange); await p.pause(); await p.tap(at.pause.restart, 100);
  await p.touch('touchStart', [[x, y, 7]]); await p.wait(330); await p.liftAll(); await p.wait(50); check('a press that ends in the first half second does not set downrange', !(await p.st()).refSet);
  await p.pause(); await p.tap(at.pause.restart, 100); await p.touch('touchStart', [[x, y, 7]]); await p.wait(750); check('nor does a hold that begins in it', !(await p.st()).refSet); await p.touch('touchCancel', []); await p.wait(50);
  await p.touch('touchStart', [[x, y, 7]]); await p.wait(750); await p.liftAll(); check('a hold after it does', (await p.st()).refSet);
});
