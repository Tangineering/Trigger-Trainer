// Buttons tapped with a second finger while another finger stays down. A browser sends no click then (WQ-060).
// Every button must work, once per tap, and the tapping finger must never reach the engine.
const { test, check, at } = require('../lib/page.js');
const { W, H, FRAME, TRIGGER } = require('../lib/geometry.js');
const GRIP = [60, H - 40, 1], EDGE = [6, H / 2, 1], NEAR = [FRAME[0] + 1, FRAME[1], 1], TRIGGER7 = [TRIGGER[0], TRIGGER[1], 7];

const init = () => {
  window.__perm = 'granted'; window.__clicks = 0;
  DeviceMotionEvent.requestPermission = () => (window.__perm === 'refuse' ? Promise.reject(new DOMException('gesture', 'NotAllowedError')) : Promise.resolve('granted'));
  addEventListener('click', e => { if (e.isTrusted) window.__clicks++; }, true);
  navigator.canShare = undefined;
};
// The finger `down` stays on the glass; finger 7 taps.
function hand(p) {
  const h = {
    down: null,
    async hold(pt) { h.down = pt; await p.liftAll(); await p.touch('touchStart', [pt]); await p.still(8); },
    async lift() { h.down = null; await p.liftAll(); await p.still(3); },
    async place(sel) { await p.page.$eval(sel, e => e.scrollIntoView({ block: 'center' })); const b = await (await p.page.$(sel)).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; },
    async tap(sel, { slide = 0, ms = 48 } = {}) {
      const [x, y] = await h.place(sel);
      await p.touch('touchStart', [h.down, [x, y, 7]]); await p.wait(ms);
      if (slide) await p.touch('touchMove', [h.down, [x, y + slide, 7]]);
      await p.touch('touchEnd', [[x, y + slide, 7]]); await p.wait(100);                   // CDP: touchEnd names the point that lifts
    },
  };
  return h;
}

test('start screen', { init, drill: 'bill', fullscreen: true }, async p => {
  const h = hand(p); await h.hold(EDGE);
  await h.tap(at.start.how); await h.tap(at.tutorial.next); let s = await p.st();
  check('one finger resting on the glass: How it works opens and Next moves exactly one step', s.tutorialOpen && s.tutorialStep === 2, s.tutorialStep);
  const [x, y] = await h.place(at.tutorial.next);          // a quick one-finger tap right after: the click guard must not eat it
  await p.touch('touchStart', [EDGE, [x, y, 7]]); await p.touch('touchEnd', [[x, y, 7]]); await p.liftAll();
  await p.page.touchscreen.tap(x, y); await p.wait(100); s = await p.st();
  check('Next tapped beside a finger, that finger lifted, Next tapped again at once: two steps', s.tutorialStep === 4, s.tutorialStep);
  await h.hold(EDGE); await h.tap(at.tutorial.skip);
  await h.tap(at.start.drill); await h.tap(at.picker.how('bill'));
  check('the drill list and How work too', (await p.st()).screen === 'drill');
  await p.page.evaluate(() => { window.__perm = 'refuse'; }); await h.tap(at.drill.go); s = await p.st();
  check('Start on the drill page with the permission refused: the start screen says so', !s.running && s.screen === 'start' && await p.shown(at.start.note), s.screen);
  await p.page.evaluate(() => { window.__perm = 'refuse'; }); await h.tap(at.start.go); s = await p.st();
  check('Start beside another finger with the motion permission refused for lack of a tap: stays here and says so', !s.running && await p.shown(at.start.note) && /one finger/.test(await p.text(at.start.note)), s.running);
  await p.page.evaluate(() => { window.__perm = 'granted'; }); await h.tap(at.start.go); await p.started(); await p.wait(100);
  const full = await p.page.waitForFunction(() => !!document.fullscreenElement, null, { polling: 20, timeout: 3000 }).then(() => true, () => false); s = await p.st();
  check('Start beside another finger starts the trainer, with sound and fullscreen (user activation kept)', s.running && !s.soundOff && !(await p.shown(at.start.note)) && full, [s, full]);
  await h.lift();
});

for (const [name, pt] of [['frame', FRAME], ['grip', GRIP]]) test(`finger on the ${name}`, { init }, async p => {
  const h = hand(p); await p.start(); await h.hold(pt);
  const clicks = () => p.page.evaluate(() => window.__clicks), before = await clicks();
  await h.tap(at.trainer.downrange); let s = await p.st();
  check('second finger taps Set downrange: set, with no browser click', s.refSet && await clicks() === before, s.refSet);
  check('... the tapping finger never reaches the engine; the other finger is unchanged', s.ignored === 0 && !s.trig && s.onRest === (name === 'frame'), s);
  await h.tap(at.trainer.pause); s = await p.st();
  check('second finger taps Pause: it opens and pauses', await p.shown(at.pause.ov) && s.paused, s.paused);
  await h.tap(at.pause.resume);
  check('... and Resume closes it', !(await p.shown(at.pause.ov)) && !(await p.st()).paused);
});

test('not a tap', { init }, async p => {
  const h = hand(p); await p.start(); await h.hold(FRAME);
  const [x, y] = await h.place(at.trainer.pause);       // it starts on a button and slides onto the trigger
  await p.touch('touchStart', [FRAME, [x, y, 7]]); await p.touch('touchMove', [FRAME, TRIGGER7]); await p.touch('touchMove', [NEAR, TRIGGER7]); await p.still(5);
  let s = await p.st(); const beside = s.ignored === 0 && s.onRest && !s.trig;
  await p.touch('touchEnd', [NEAR]); await p.touch('touchMove', [[TRIGGER[0] - 1, TRIGGER[1], 7]]); await p.still(9); s = await p.st();
  check('a finger that started on a button and slid onto the trigger never reaches the engine, also after the frame finger lifts', beside && !s.trig && s.ignored === 0 && !s.restContact, [beside, s]);
  await h.lift();

  await h.hold(FRAME); await p.press1(at.start.drill);     // the drill list is rebuilt when it opens
  const [ox, oy] = await h.place(`${at.picker.option}[data-id="lowready"]`);
  await p.touch('touchStart', [FRAME, [ox, oy, 7]]);
  await p.press1(at.start.drill); await p.press1(at.picker.run('freestyle'));
  await p.touch('touchMove', [NEAR, TRIGGER7]); await p.still(5); s = await p.st();
  check('... also when its button has left the page meanwhile', s.ignored === 0 && s.onRest && !s.trig, s);
  await h.lift();

  await p.setDownrange(); await h.hold(FRAME); await p.motion(60, 0, 40); const d = (await p.st()).dev180;
  await h.tap(at.trainer.downrange); s = await p.st();
  check('a second finger that taps Downrange set does not set it again', d > 15 && Math.abs(s.dev180 - d) < 1 && await p.text(at.trainer.downrange) === 'Hold it longer', [d, s.dev180]);
  await h.tap(at.trainer.downrange, { ms: 400, slide: 40 }); s = await p.st();
  check('... nor one that slides away', Math.abs(s.dev180 - d) < 1, [d, s.dev180]);
  await h.tap(at.trainer.downrange, { ms: 750 });
  check('... a hold does (D-151)', (await p.st()).dev180 < 1);
  await h.tap(at.trainer.pause, { slide: 40 });
  check('a second finger that slides 40 px does not press the button', !(await p.shown(at.pause.ov)));
  await h.lift();
  await p.page.touchscreen.tap(x, y); await p.wait(100);
  check('one-finger tap on Pause works as before', await p.shown(at.pause.ov));
  await p.page.focus(at.pause.resume); await p.page.keyboard.press('Enter'); await p.wait(100);
  check('the keyboard still presses a button', !(await p.shown(at.pause.ov)));
});

// The button is drawn again while the finger is on it. The end of the touch must still arrive (a lost one kept the hold running).
test('the button changes under the finger', { init }, async p => {
  const h = hand(p); await p.start(); await h.hold(FRAME); await h.tap(at.trainer.downrange); await p.motion(60, 0, 40); const was = (await p.st()).dev180;
  await h.tap(at.trainer.downrange); await p.wait(900); await h.tap(at.trainer.downrange, { ms: 400 }); await p.wait(600); const s = await p.st();
  check('its note ends during a press of 0.4 s: downrange stays', was > 15 && Math.abs(s.dev180 - was) < 1, [was, s.dev180]);
});
test('Set downrange, held', { init }, async p => {
  const h = hand(p); await p.start(); await h.hold(FRAME); await h.tap(at.trainer.downrange, { ms: 900 });
  check('for 0.9 s the first time: set', (await p.st()).refSet && await p.text(at.trainer.downrange) === 'Downrange setHold to set again', await p.text(at.trainer.downrange));
  await p.sensor('none'); await p.wait(1300); const lost = !(await p.st()).refSet; await p.sensor('ok'); await p.wait(300);
  await h.tap(at.trainer.downrange, { ms: 100 }); const s = await p.st(); check('downrange is lost after a hold: the next tap sets it', lost && s.refSet, [lost, s.refSet]);
});
test('a tap across the start beep', { init, drill: 'bill' }, async p => {
  const h = hand(p); await p.start(); await h.hold(FRAME); const s0 = await p.st(); await p.wait(s0.drill.nextBeepIn - 60);
  const early = (await p.st()).drill.phase; await h.tap(at.trainer.downrange, { ms: 140 }); const s = await p.st();
  check('it sets downrange', early === 'standby' && s.drill.phase === 'live' && s.refSet, [early, s.drill, s.refSet]);
});

test('session controls', { init }, async p => {
  const h = hand(p); await p.start(); await p.openAdvanced('recording'); await p.tap(at.advanced.record);
  await h.hold(FRAME);
  const { name } = await p.download(() => h.tap(at.trainer.rec));
  check('finger on the frame, second finger taps REC: the recording stops and is saved', /^tdt-/.test(name) && !(await p.st()).recording && await p.shown(at.advanced.ov));
  await h.tap(at.advanced.done); await h.tap(at.trainer.pause); await h.tap(at.pause.finish);
  check('Finish beside another finger', (await p.st()).summaryOpen);
  await h.tap(at.summary.resume);
  check('Resume beside another finger', !(await p.st()).summaryOpen);
  await h.lift();
  // A new engine must know a finger that stays down and sends nothing.
  await h.hold(FRAME); for (const b of [at.trainer.pause, at.pause.finish, at.summary.next]) await h.tap(b);
  await p.wait(550); await h.tap(at.next.right);
  await p.started(); await p.still(8); let s = await p.st();
  check('frame finger held still, second finger taps Next student and a hand: the finger counts (armed, SAFE)', s.running && s.armed && s.onRest && s.shots === 0, s);
  await h.lift(); await h.hold(TRIGGER);
  await h.tap(at.trainer.pause); await h.tap(at.pause.settings); await h.tap(at.settings.advanced); await h.tap(at.advanced.tab('recording')); await h.tap(at.advanced.record); await p.started(); await p.still(8); s = await p.st();
  check('trigger finger held still, second finger taps Start recording: engaged, and the trigger-first alarm sounds', s.recording && !s.paused && !!s.trig && s.alarmActive && s.alarmReason === 'move', s);
});

test('Restart on the results', { init, drill: 'bill' }, async p => {
  const h = hand(p); await p.start(); await p.onFrame(1); await p.live(); await p.presses(6); await h.hold(FRAME); let s = await p.st();
  check('a Bill Drill run ended with the finger on the frame', s.drillResOpen && s.drillRuns === 1, s.drill);
  await h.tap(at.results.restart); s = await p.st();
  check('Restart with the finger still on the frame starts one new run', !s.drillResOpen && !s.paused && s.drill.phase === 'standby' && s.drillRuns === 1, s);
});

test('every button', { init }, async p => {
  // The page's own scripts, also when they are in files of their own.
  const src = (await p.page.evaluate(async () => Promise.all([...document.scripts].map(s => (s.src ? fetch(s.src).then(r => r.text()) : s.textContent))))).join('\n');
  const ids = await p.page.$$eval('button[id]', bs => bs.map(b => b.id)), hear = [at.start.testSound, '#testSoundSettings', at.tutorial.hear].map(s => s.slice(1));
  const missing = ids.filter(id => !hear.includes(id) && !src.includes(`onTap($('${id}')`));
  check('every button of the page goes through the shared handler (hold-to-hear buttons excepted)', ids.length > 15 && missing.length === 0, { ids, missing });
});
