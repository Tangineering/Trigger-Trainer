// view() and status(), the two calls through which the page reads the engine (docs/ARCHITECTURE.md). The first tests follow
// the rows of docs/mockups/gui-redesign/images/52-all-commands.png: each row must be told apart by these two calls. The rows
// TAP FOR SOUND and DEMO: NO ALARMS come from the page itself, which knows the sound and the wait for motion data.
const { test, check } = require('../lib/test.js');
const { Rig, TDT } = require('../lib/rig.js');
const { FRAME, TRIGGER, STEP_MS } = require('../lib/geometry.js');

const see = r => { const v = r.engine.view(), d = r.engine.status(); return { armed: v.armed, onRest: v.onRest, onTrigger: v.onTrigger, fired: v.fired, shotOnTouch: v.shotOnTouch,
  alarm: v.alarmActive ? v.alarmReason : null, muzzleBack: v.muzzleBack, extraFinger: v.extraFinger, step: d && d.step, d }; };
const is = (r, want) => { const s = see(r); return Object.keys(want).every(k => s[k] === want[k]); };
const at = (name, r, want) => check(name, is(r, want), see(r));
const go = async (id, rep) => { const r = new Rig(); r.startDrill(id, 1); await r.onFrame(); r.live = n => r.until((s, n) => s.drill.phase === 'live' && s.drill.rep === n, 6000, n); r.live(rep || 1); return r; };

test('Freestyle rows', async () => {
  const r = new Rig();
  at('FINGER ON THE FRAME: waiting for the finger; no drill', r, { armed: false, onRest: false, alarm: null, step: null });
  await r.onFrame(); at('SAFE TO MOVE: finger on the frame', r, { armed: true, onRest: true, extraFinger: false });
  await r.offFrame(6); at('HOLD STILL: off the frame, not on the trigger', r, { armed: true, onRest: false, onTrigger: false, alarm: null });
  await r.onTrigger(); at('PRESS STRAIGHT BACK: on the trigger, no shot yet', r, { onTrigger: true, fired: false, alarm: null });
  await r.pull(70); at('FINGER ON THE FRAME: shot fired, finger still on the trigger', r, { onTrigger: true, fired: true, shotOnTouch: true });
  const v = r.engine.view(); check('the shot is there for the dial', v.shots.length === 1 && v.shots[0].t > 0 && v.trace.length > 1 && v.traceBreak > 0 && v.pull === 70, [v.shots, v.traceBreak]);
  await r.pull(0); at('still FINGER ON THE FRAME after the reset: the shot belongs to this touch', r, { onTrigger: true, fired: false, shotOnTouch: true });
  await r.offFrame(); at('the finger leaves the trigger: HOLD STILL again', r, { onTrigger: false, shotOnTouch: false });
  r.wobble(80); at('FINGER ON THE FRAME: movement alarm', r, { armed: true, onRest: false, alarm: 'move' });
});

test('alarm before the frame', async () => {
  const r = new Rig(); await r.onTrigger(); at('told apart from the other movement alarm by `armed`', r, { armed: false, onTrigger: true, alarm: 'move' });
});

test('180 rows', async () => {
  const r = new Rig(); await r.onFrame(); r.setDownrange();
  await r.turn(1, 100); at('POINT DOWNRANGE: muzzle past the limit', r, { alarm: '180', onRest: true, muzzleBack: false });
  await r.offFrame(6); at('POINT DOWNRANGE: also with the finger off', r, { alarm: '180', onRest: false, muzzleBack: false });
  r.swing(-80, s => s.dev180 < 87); at('still POINT DOWNRANGE inside the 5 deg of hysteresis', r, { alarm: '180', muzzleBack: false });
  r.swing(-80, s => s.dev180 < 80); at('then FINGER ON THE FRAME: the muzzle is back, the alarm waits for the finger', r, { alarm: '180', onRest: false, muzzleBack: true });
  await r.onFrame(); at('and the alarm ends', r, { alarm: null, onRest: true });
});

test('the angle while the engine is paused', async () => {       // Settings shows it (D-172 h)
  const r = new Rig(); check('0 while downrange is not set', r.engine.view().muzzleDeg === 0);
  await r.onFrame(); r.setDownrange(); await r.turn(1, 30); const v = r.engine.view(); check('it is dev180 while the engine runs', v.muzzleDeg === v.dev180 && v.dev180 > 25, [v.muzzleDeg, v.dev180]);
  r.pause(true); const was = v.muzzleDeg; r.motion(60, 0, 40);
  check('it goes on in a pause, and dev180 waits for the next tick', Math.abs(v.muzzleDeg - was) > 20 && v.dev180 === was, [was, v.muzzleDeg, v.dev180]);
});

test('LIFT EXTRA FINGER', async () => {
  const strip = [FRAME[0] + 60, FRAME[1], 7], grip = [30, 300, 8], r = new Rig(); await r.onFrame();
  r.touch('touchStart', [grip]); r.still(3); at('a finger on the grip does no harm', r, { onRest: true, extraFinger: false });
  r.touch('touchStart', [strip]); r.still(3); at('a second finger on the frame', r, { onRest: true, extraFinger: true });
  r.touch('touchEnd', [strip]); r.still(3); at('lifted', r, { extraFinger: false });
  r.touch('touchStart', [TRIGGER]); r.still(3); at('a second finger on the trigger', r, { onRest: true, onTrigger: false, extraFinger: true });
  r.touch('touchEnd', [TRIGGER]); r.touch('touchStart', [strip]); r.touch('touchEnd', [FRAME]); r.still(10);
  at('the first finger lifts, the extra one stays on the frame, where it does not count', r, { onRest: false, extraFinger: true });
});

test('rows of the single strings', async () => {
  const w = new Rig(); w.startDrill('bill', 1); at('FINGER ON THE FRAME: before the finger', w, { step: 'place', armed: false });
  await w.onFrame(); at('WAIT FOR THE BEEP', w, { step: 'wait', onRest: true });
  check('the due time of the beep', w.engine.status().beepAt > w.t && w.engine.status().cueT === null, w.engine.status());
  let r = await go('bill'), d; at('FIRE SIX', r, { step: 'go', onRest: true }); d = r.engine.status(); check('six', d.need === 6 && d.reps === 1 && d.rep === 1 && d.beepAt === null, d);
  await r.press(); at('PRESS AGAIN', r, { step: 'again' }); check('shot 1 of 6', r.engine.status().shots === 1);
  await r.presses(4); at('PRESS AGAIN until the last', r, { step: 'again' });
  await r.press(); at('FINGER ON THE FRAME: after the last shot', r, { step: 'frame', onRest: false });
  await r.onFrame(); at('the end', r, { step: 'done' }); check('with the result', r.engine.status().result.shots.length === 6);

  r = await go('transitions'); at('RAISE, FIRE TWO (Transitions)', r, { step: 'go' });
  const seen = []; for (let i = 0; i < 10; i++) { await r.press(); d = r.engine.status(); seen.push(`${d.step} ${d.target}`); }
  check('PRESS AGAIN inside a pair, NEXT TARGET after it, FINGER ON THE FRAME after the last', seen.join() === 'again 1,target 2,again 2,target 3,again 3,target 4,again 4,target 5,again 5,frame 6', seen);
});

test('rows of Low Ready', async () => {
  const r = await go('lowready'); at('RAISE, FIRE TWO', r, { step: 'go' });
  await r.press(); at('PRESS AGAIN', r, { step: 'again' });
  await r.press(); at('FINGER ON THE FRAME', r, { step: 'frame' });
  await r.onFrame(4); at('KEEP IT THERE: before the cue', r, { step: 'keep', onRest: true });
  await r.offFrame(6); at('FINGER ON THE FRAME again when it leaves', r, { step: 'frame', onRest: false });
  await r.onFrame(1); r.until(s => s.drill.repsDone === 1, 2000);
  const d = r.engine.status(), cue = r.types(/drillCue/)[0];
  check('BACK TO LOW READY: from the time of the cue, before the next beep', d.step === 'wait' && d.cueT === cue.t && d.rep === 2 && d.repsDone === 1 && d.beepAt - d.cueT >= 2000, d);
  r.pause(true); r.pause(false); check('a cancelled run has no cue', r.engine.status().cueT === null && r.engine.status().step === 'place', r.engine.status());
});

test('rows of Box Drill', async () => {
  const r = await go('box'), moves = []; at('FIRE TWO OR MORE: after the beep, not yet a move', r, { step: 'go', onRest: true });
  for (let rep = 1; rep < 5; rep++) {
    await r.press(); if (rep === 1) at('PRESS AGAIN', r, { step: 'again' });
    await r.press(); if (rep === 1) at('FINGER ON THE FRAME', r, { step: 'frame' });
    await r.onFrame(2); const d = r.engine.status(); moves.push(`${d.step} ${d.rep}/${d.reps} ${d.cueT === r.types(/drillCue/).pop().t}`);
    if (rep === 1) { await r.offFrame(6); at('FIRE TWO OR MORE: at a new spot, when the finger leaves the frame', r, { step: 'go' }); }
  }
  check('MOVE TO SPOT 2, 3, 4 and BACK TO SPOT 1', moves.join() === 'move 2/5 true,move 3/5 true,move 4/5 true,move 5/5 true', moves);
});

test('the view', async () => {
  const r = new Rig(), v = r.engine.view(); await r.onFrame();
  check('it is one object that shows the present state, so a frame allocates nothing', v === r.engine.view() && v.onRest === true && r.engine.view().shots === v.shots);
  let threw = 0; for (const k of ['armed', 'dev180', 'new']) try { (() => { 'use strict'; v[k] = 5; })(); } catch (e) { threw++; }
  check('nobody can write to it', threw === 3 && v.armed === true && !('new' in v), threw);
  const s = r.engine.state, same = Object.keys(v).filter(k => k in s && k !== 'ignored');
  check('a field with the name of a state field has its value', same.length >= 18 && same.every(k => v[k] === s[k]), same);
  await r.press(); check('summarize() accepts it', JSON.stringify(TDT.summarize(v)) === JSON.stringify(TDT.summarize(s)) && TDT.summarize(v).shots === 1);
  check('the time of the last tick', v.tickT === r.t && r.t % STEP_MS === 1000 % STEP_MS, [v.tickT, r.t]);
});
