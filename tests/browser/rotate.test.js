// The upright phone: the rotate page (WQ-063) and the 3 s hold before the trainer pauses (D-60, D-68). tests/realtime/ repeats the hold in real time.
const { test, check, at } = require('../lib/page.js');
const { W, H, FRAME } = require('../lib/geometry.js');
const { audit, SIZES } = require('../lib/audit.js');
const page = p => p.shown(at.rotate.ov);

test('brief and long portrait while training', async p => {
  await p.start(); await p.onFrame(); await p.turnPhone('portrait');
  await p.touch('touchMove', [[H / 2, W / 2, 1]]); await p.wait(1500); let s = await p.st();     // the finger is still down; portrait coordinates
  check('portrait for 1.5 s: still running, armed and safe, engine not paused, no rotate page', s.running && s.armed && s.onRest && !s.paused && !s.portraitHeld && !(await page(p)), s);
  await p.turnPhone('landscape'); await p.touch('touchMove', [FRAME]); await p.still(8); s = await p.st();
  check('back to landscape after 1.5 s: still armed and safe', s.armed && s.onRest && !s.paused, s);
  await p.turnPhone('portrait'); await p.wait(2850); s = await p.st();
  check('portrait for 2.9 s: not paused yet', !s.paused, s);
  await p.wait(200); s = await p.st();
  check('portrait for 3.1 s: engine paused and disarmed, rotate page shown', s.paused && !s.armed && s.portraitHeld && await page(p), s);
  await p.liftAll(); await p.turnPhone('landscape'); await p.still(8); s = await p.st();
  check('back to landscape: unpaused but not armed until the finger is on the frame', !s.paused && !s.armed && !(await page(p)), s);
  await p.onFrame(); s = await p.st();
  check('finger back on the frame re-arms', s.armed && s.onRest, s);

  // The finger never leaves the glass and moves a little while the phone is upright. The middle of the strip, in upright
  // coordinates, lies in the trigger zone: it must not be read as the trigger on return.
  const up = [H - FRAME[1], FRAME[0], 1];
  await p.turnPhone('portrait'); await p.wait(3400); await p.touch('touchMove', [up]); await p.touch('touchMove', [[up[0] + 1, up[1], 1]]); await p.still(3); const held = await p.st();
  await p.turnPhone('landscape'); await p.still(8); s = await p.st();
  check('portrait for 3.4 s with a finger that never leaves the frame: back in landscape it is on the frame, no trigger, no alarm', held.paused && held.portraitHeld && s.armed && s.onRest && !s.trig && !s.alarmActive && s.violations === 0, [held.paused, s]);
  await p.turnPhone('portrait'); await p.wait(3400); await p.liftAll(); await p.touch('touchStart', [up]);     // lifted and put down again upright, same touch id
  await p.turnPhone('landscape'); await p.still(8); s = await p.st();
  check('a finger put down upright is not taken for the old one on the frame', !s.paused && !s.armed && !s.trig && !s.alarmActive, s);
  await p.onFrame(); s = await p.st();
  check('... lifted and put on the frame it counts', s.armed && s.onRest, s);
});

// A second finger on the glass, for example of the grip, must not stand in for the finger that has left the frame (D-189).
const GRIP = [40, 300, 5], alarmed = s => s.alarmActive && !s.onRest && s.tone === 'bad';
test('upright for a moment: the finger on the frame lifts and a grip finger stays', async p => {
  await p.start(); await p.onFrame(); await p.touch('touchStart', [FRAME, GRIP]); await p.still(8); let s = await p.st();
  check('a finger on the frame and one on the grip: safe', s.onRest && s.tone === 'safe', s);
  await p.turnPhone('portrait'); await p.touch('touchEnd', [FRAME]); await p.motion(60, 0, 40); s = await p.st();
  check('it lifts while the phone reports upright, and the phone turns: the alarm sounds, nothing is green', alarmed(s), s);
  await p.turnPhone('landscape'); await p.motion(60, 0, 40); s = await p.st();
  check('sideways again with only the grip finger on the glass: still the alarm', alarmed(s), s);
  await p.onFrame(); s = await p.st(); check('the finger on the frame stops it', !s.alarmActive && s.onRest, s);
  await p.touch('touchStart', [FRAME, GRIP]); await p.turnPhone('portrait'); await p.touch('touchEnd', [GRIP]); await p.motion(60, 0, 40); s = await p.st();
  check('only the grip finger lifts: the finger on the frame still counts', s.onRest && !s.alarmActive && s.tone === 'safe', s);
});
test('upright for a moment: a new finger does not replace a lifted one', async p => {
  await p.start(); await p.onFrame(); await p.turnPhone('portrait'); await p.liftAll(); await p.motion(60, 0, 40); let s = await p.st();
  check('the only finger lifts and the phone turns: the alarm sounds', alarmed(s), s);
  await p.touch('touchStart', [[60, 700, 6]]); await p.motion(60, 0, 40); s = await p.st();
  check('a finger that touches the glass now does not stop it', alarmed(s), s);
  await p.turnPhone('landscape'); await p.motion(60, 0, 40); s = await p.st();
  check('nor when the phone is sideways again', alarmed(s), s);
});

test('Start while upright', { portrait: true }, async p => {
  await p.wait(100); await p.start(300); let s = await p.st();
  check('Start tapped upright right after the load: the rotate page shows at once, not after the 3 s hold; the engine is paused', await page(p) && s.running && s.paused, s);
  const text = await p.text(at.rotate.ov), fit = await p.page.evaluate(([o, b]) => { o = document.querySelector(o); return { v: o.scrollHeight - o.clientHeight, h: o.scrollWidth - o.clientWidth, back: document.querySelector(b).getBoundingClientRect().height }; }, [at.rotate.ov, at.rotate.back]);
  check('it has rotation-lock help for iPhone and Android, and a Back button; nothing to scroll', /rotation lock/.test(text) && /iPhone:/.test(text) && /Android:/.test(text) && await p.onTop(at.rotate.back) && fit.v <= 1 && fit.h <= 1 && fit.back >= 44, [text, fit]);
  await p.tap(at.rotate.back); s = await p.st();
  check('Back returns to the start screen', !s.running && !(await page(p)) && await p.onTop(at.start.go), s);
  await p.wait(3300);
  check('the start screen is not covered, however long it stays upright', !(await page(p)) && await p.onTop(at.start.go));
  await p.start();
  check('Start again while still upright: at once again', await page(p));
  await p.turnPhone('landscape'); await p.wait(300); s = await p.st();
  check('turned sideways: the page goes and the trainer runs', !(await page(p)) && s.running && !s.paused, s);
  await p.turnPhone('portrait'); await p.wait(1500); s = await p.st();
  check('upright for 1.5 s after sideways: D-60 hold, no page, not paused', !(await page(p)) && !s.paused, s);
  await p.wait(2000); s = await p.st();
  check('upright for 3.5 s: page and pause', await page(p) && s.paused && s.portraitHeld, s);
});

test('it covers no other screen', async p => {
  await p.start(); await p.openSettings(); await p.turnPhone('portrait'); await p.wait(3300);
  check('Settings opened from the trainer stays visible upright', !(await page(p)) && await p.onTop(at.settings.done));
  await p.tap(at.settings.done); await p.wait(3300);
  check('Pause stays visible upright', !(await page(p)) && await p.onTop(at.pause.restart));
  await p.tap(at.pause.finish);
  check('the summary stays visible upright', !(await page(p)) && await p.onTop(at.summary.next) && (await p.st()).summaryOpen);
  await p.ready(); await p.tap(at.summary.resume);
  check('Resume while upright: the rotate page', await page(p));
  await p.page.evaluate(() => TT.go('results')); await p.wait(100);       // without a run; the drill files cover real runs
  check('the drill results stay visible upright', !(await page(p)) && await p.onTop(at.results.restart) && await p.onTop(at.results.change));
});

test('Back ends a recording', async p => {
  await p.start(); await p.openAdvanced('recording'); await p.page.click(at.advanced.record); await p.wait(300); await p.turnPhone('portrait'); await p.wait(3300); await p.tap(at.rotate.back);
  const s = await p.st();
  check('leaving by the rotate page ends the recording and keeps it', !s.recording && !s.running && /ended when you left/.test(await p.text(at.advanced.recInfo)), s);
});

for (const hand of ['right', 'left']) test(`fits, ${hand} hand`, { settings: { hand } }, async p => {
  await p.start(); const size = SIZES.find(s => s.name === '390x700');
  for (const [w, h] of [size.size, [430, 740], [390, 844]]) {
    await p.turnPhone([w, h]); await size.insets(p); await p.wait(3300);
    const bad = await audit(p, at.rotate.ov); check(`${w} x ${h}: nothing is cut off, too small or under the home bar, and nothing scrolls`, bad.length === 0 && await page(p), bad);
    if (h === 700) await p.shoot('wq-076', `rotate-${w}x${h}-${hand}`);
  }
  await p.turnPhone([375, 553]); await p.wait(100);        // an iPhone with a Home button and the bars of Safari: it may scroll, and everything can be reached
  check('375 x 553: Back shows and the text can be scrolled to', await p.onTop(at.rotate.back) && await p.reach(at.rotate.lock) === true && !(await p.overflowsSideways(at.rotate.ov)));
});
