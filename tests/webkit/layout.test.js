// Every screen in WebKit, the browser engine of Safari, in both orientations: it loads, everything fits, storage works.
// It is not an iPhone. Playwright's WebKit has no multi-touch input, on Windows it has no Web Audio either, and its motion
// events are imitated (sim.js), so touch, sound and sensors stay with the Chromium files and with docs/PHONE_CHECK.md.
const { test, check, at } = require('../lib/page.js');
const webkit = o => ({ engine: 'webkit', ...o });

// Each control can be scrolled into view and is then completely on the screen; the screen does not scroll sideways.
async function fits(p, name, ov, controls) {
  const bad = [];
  for (const sel of controls) { const r = await p.reach(sel); if (r !== true) bad.push([sel, r]); }
  check(`${name}: every control can be reached and is not clipped`, bad.length === 0, bad);
  if (ov) check(`${name}: shown, with no sideways scrolling`, await p.shown(ov) && !(await p.overflowsSideways(ov)));
}
const { start, trainer, pause, next, settings, advanced, picker, drill, results, details, summary, tutorial, rotate, motion } = at;

for (const portrait of [false, true]) test(portrait ? 'portrait' : 'landscape', webkit({ portrait, drill: 'bill' }), async p => {
  const upright = () => p.turnPhone('portrait'), sideways = () => p.turnPhone('landscape'), own = () => (portrait ? upright() : sideways());
  check('the page and the engine load, the script runs', await p.page.evaluate(() => !!window.TDT && !!TDT.VERSION && typeof window.__tdt === 'function'));
  await fits(p, 'start', start.ov, [start.how, start.drill, start.settings, start.go, start.volume]);
  await p.openPicker();
  const options = await p.page.$$eval(picker.option, os => os.map(o => o.dataset.id));
  await fits(p, 'drill picker', picker.ov, [...options.map(id => `${picker.option}[data-id="${id}"]`), picker.back]);
  await p.tap(picker.how('box')); await fits(p, 'drill page', drill.ov, [drill.steps, drill.note, drill.go, drill.back]);
  await p.tap(drill.back); await p.tap(picker.back);
  await p.tap(start.how);
  for (let i = 1; i <= 8; i++) { await fits(p, `tutorial step ${i}`, tutorial.ov, [tutorial.done, tutorial.next, tutorial.title, tutorial.text, tutorial.card]); if (i < 8) await p.tap(tutorial.next, 32); }
  await p.tap(tutorial.done);

  await sideways(); await p.start();
  check('Start runs the trainer', (await p.st()).running);
  if (portrait) { await upright(); await p.wait(3300); await fits(p, 'rotate page', rotate.ov, [rotate.back]); await sideways(); }
  else {
    await p.onFrame();
    await p.wait(400); const audio = await p.page.evaluate(() => !!window.AudioContext), sign = await p.text(trainer.command);   // on Windows this WebKit has no sound, so no alarm either
    const { tone } = await p.st();
    check('a finger on the frame (mouse): WAIT FOR THE BEEP, green only in a browser with sound', sign === 'WAIT FOR THE BEEP' && tone === (audio ? 'safe' : 'steel'), [audio, sign, tone]);
    await fits(p, 'trainer', null, [trainer.pause, trainer.downrange, trainer.command, trainer.info, trainer.frame, trainer.trigger]);
  }
  await p.onFrame(1); await p.live(); await p.presses(6); await p.onFrame(); await own();
  check('a whole Bill Drill ends with the results', (await p.st()).drillResOpen, (await p.st()).drill);
  await fits(p, 'drill results', results.ov, [results.restart, results.change, results.finish, results.details]);
  await p.offFrame(5); await p.tap(results.details); await fits(p, 'details', details.ov, [details.rows, details.back]); await p.tap(details.back);
  await sideways(); await p.tap(results.restart); await p.pause(); await own();
  await fits(p, 'pause', pause.ov, [pause.change, pause.restart, pause.finish, pause.next, pause.how, pause.settings]);
  await p.tap(pause.settings);
  await fits(p, 'settings', settings.ov, [settings.done, settings.advanced, settings.hand('left'), settings.sensitivity('high'), settings.flash('off'), settings.testSound, at.slider('volume')]);
  await p.tap(settings.advanced);
  for (const t of await p.page.$$eval(advanced.tabs, es => es.map(e => e.dataset.tab))) {
    await p.tap(advanced.tab(t)); const controls = await p.page.$$eval(`${advanced.panel(t)} :is(input, button, select)`, es => es.filter(e => e.offsetParent).map(e => (e.id ? '#' + e.id : `#${e.closest('.seg').id} [data-v=${e.dataset.v}]`)));
    await fits(p, `advanced, ${t} (${controls.length} controls)`, advanced.ov, [advanced.done, advanced.tab(t), ...controls]);
  }
  await p.tap(advanced.done);
  await p.tap(settings.done); await p.tap(pause.finish);
  await fits(p, 'summary', summary.ov, [summary.restart, summary.next, summary.change, summary.details]);
  await p.ready(); await p.tap(summary.next); await fits(p, 'next student', next.ov, [next.left, next.right, next.back, next.text]);
});

for (const portrait of [false, true]) test(`no motion data, ${portrait ? 'portrait' : 'landscape'}`, webkit({ portrait, motion: 'none', init: () => { DeviceMotionEvent.requestPermission = () => Promise.resolve('denied'); } }), async p => {
  await p.start(); check('a refusal shows the steps', await p.shown(motion.ov) && await p.text(motion.title) === 'Motion access is off');
  await fits(p, 'motion page', motion.ov, [motion.steps, motion.demo, motion.back]);
  await p.sensor('ok'); await p.wait(100); await fits(p, 'motion page with data', motion.ov, [motion.train, motion.back]);
});

test('Escape and the focus', webkit(), async p => {
  const back = async () => { await p.page.keyboard.press('Escape'); await p.wait(50); return (await p.st()).screen; };
  await p.openPicker(); check('Escape closes the picker', await back() === 'start');
  await p.start(); await p.openSettings();
  check('Settings has the focus, and the trainer behind it is inert', await p.page.evaluate(([s, t]) => document.activeElement.matches(s) && document.querySelector(t).inert, [settings.ov, trainer.stage]));
  check('Escape leads from Settings to Pause, to the trainer and to Pause again', await back() === 'pause' && await back() === 'trainer' && await back() === 'pause');
});

test('storage', webkit(), async p => {
  await p.choose('box'); await p.openSettings(); await p.setSlider('pullPx', 80); await p.reload();
  check('the drill choice and a moved slider survive a reload', (await p.st()).drillSel === 'box' && await p.value(at.slider('pullPx')) === 80);
});
