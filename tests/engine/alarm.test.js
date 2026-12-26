// The movement alarm, the press and the frame contact (docs/spec/behavior.md), on the engine alone.
const { test, check } = require('../lib/test.js');
const { Rig, TDT } = require('../lib/rig.js');
const { W, H, FRAME, TRIGGER, pulled } = require('../lib/geometry.js');
const LIM = TDT.DEFAULTS.offFrameDeg;                     // off-frame drift limit (D-56)

const safe = async () => { const r = new Rig(); await r.onFrame(); return r; };

test('frame contact', async () => {
  const r = new Rig(); let s = r.st();
  check('starts unarmed', !s.armed, s);
  await r.onFrame(5); s = r.st();
  check('finger on frame arms and is safe', s.armed && s.onRest, s);
  r.wobble(80); s = r.st();
  check('moving with finger on frame: no alarm', !s.alarmActive, s);
  r.still(20); await r.offFrame(30); s = r.st();
  check('finger off, phone still: no alarm', !s.onRest && !s.alarmActive, s);
  r.wobble(80); s = r.st();
  check('finger off, phone moving: alarm', s.alarmActive && s.violations === 1, s);
  r.still(10); s = r.st();
  check('alarm latches after motion stops', s.alarmActive, s);
  await r.onFrame(); s = r.st();
  check('finger back on frame clears alarm', s.onRest && !s.alarmActive, s);
});

test('press', async () => {
  const r = await safe(); let s;
  await r.offFrame(); await r.onTrigger(5); s = r.st();
  check('trigger contact engages', s.trig && !s.trig.fired, s);
  await r.pull(20); s = r.st();
  check('partial pull does not fire', s.shots === 0, s);
  await r.pull(70); s = r.st();
  check('full pull while still fires a clean shot', s.shots === 1 && s.lastGrade === 'Clean', s);
  await r.pull(10); await r.pull(30); r.motion(-15, 0, 6);   // reset, then the muzzle dips about 1.4 deg after the pull has started
  await r.pull(75, 0); s = r.st();
  check('trigger reset allows follow-up; drift graded as moved', s.shots === 2 && s.lastGrade === 'Moved', s);
  let v = s.violations;
  r.motion(60, 0, 3); r.motion(-60, 0, 3); s = r.st();    // a short hard jerk that comes back (D-34)
  check('short hard jerk during the press: no alarm', !s.alarmActive && s.violations === v && s.devOff < LIM, s);
  r.still(40); r.wobble(80); s = r.st();                  // the press window closes 0.5 s after the break
  check('moving with the finger resting on the trigger: alarm', s.alarmActive && s.violations === v + 1, s);
  await r.onFrame(); s = r.st();
  check('back on the frame clears it', s.onRest && !s.alarmActive, s);

  v = s.violations;
  await r.offFrame(); await r.onTrigger(); await r.pull(20, 2); r.wobble(60, 12); s = r.st();
  check('brief movement during a press: no alarm', !s.alarmActive, s);
  r.wobble(60, 60); s = r.st();
  check('movement sustained during a press: alarm', s.alarmActive && s.violations === v + 1, s);
  await r.pull(70); s = r.st();
  check('full pull during an alarm fires a third shot, marked as fired during an alarm', s.shots === 3 && s.summary.unsafeShots === 1 && s.summary.graded === 2, s);
  await r.onFrame(5); s = r.st();
  check('return to frame after shots is safe', s.onRest && !s.alarmActive && !s.trig, s);
});

test('off-frame drift limit', async () => {               // D-56: however slow; 8 deg/s is far below moveDps
  const r = await safe(); let s;
  await r.offFrame(); r.swing(8, (s, l) => s.devOff > l - 0.8 || s.alarmActive, LIM); s = r.st();
  check('slow drift off the frame to just under the limit: no alarm', !s.alarmActive && s.devOff > LIM - 0.8 && s.devOff < LIM && s.rotEMA < 25, s);
  r.swing(8, (s, l) => s.alarmActive || s.devOff > l + 2, LIM); s = r.st();
  check('slow drift off the frame past the limit: move alarm', s.alarmActive && s.alarmReason === 'move' && s.violations === 1 && s.devOff > LIM && s.devOff < LIM + 0.5 && s.rotEMA < 25, s);
  r.still(10); s = r.st();
  check('drift alarm latches after the muzzle stops', s.alarmActive, s);
  await r.onFrame(); s = r.st();
  check('finger back on the frame clears the drift alarm', s.onRest && !s.alarmActive && s.devOff === 0, s);
  await r.offFrame(); r.swing(-8, (s, l) => s.devOff > l - 0.8 || s.alarmActive, LIM); r.still(40); s = r.st();
  check('slow drift off the frame to just under the limit, then still: no alarm', !s.alarmActive && s.devOff > LIM - 1.3 && s.devOff < LIM, s);
  await r.onFrame(); await r.offFrame(); r.motion(0, 20, 45); s = r.st();
  check('twist about the barrel axis off the frame: no alarm', !s.alarmActive && s.devOff < 1, s);
  await r.onFrame(); await r.offFrame(); await r.onTrigger(); await r.pull(20, 2);
  r.swing(8, (s, l) => s.alarmActive || s.devOff > l + 2, LIM); s = r.st();
  check('slow drift past the limit during a press: move alarm', s.alarmActive && s.alarmReason === 'move' && s.inPress && s.violations === 2 && s.devOff > LIM && s.devOff < LIM + 0.5, s);
  await r.onFrame(); s = r.st();
  check('back on the frame after the press clears it', s.onRest && !s.alarmActive && !s.trig, s);
});

test('180 rule', async () => {
  const r = await safe(); let s = r.st();
  check('180 check starts off (downrange not set)', !s.refSet, s);
  r.swing(-120, s => Math.abs(s.aimH) > 110); s = r.st();
  check('before Set downrange, swinging past 90°: no 180 alarm', !s.alarmActive && s.breaks180 === 0 && Math.abs(s.aimH) > 110, s);
  r.setDownrange(); r.still(3); s = r.st();
  check('Set downrange turns the 180 check on', s.refSet && s.dev180 < 2, s);
  r.swing(-120, s => s.dev180 > 65); s = r.st();
  check('swing to ~65° with finger on the frame: no alarm', !s.alarmActive && s.onRest && s.dev180 > 65, s);
  r.swing(-120, s => s.dev180 > 95); s = r.st();
  check('swing past 90° with finger on the frame: 180 alarm', s.alarmActive && s.alarmReason === '180' && s.breaks180 === 1, s);
  r.swing(120, s => s.dev180 < 30); r.still(5); s = r.st();
  check('back downrange with finger on the frame: 180 alarm clears', !s.alarmActive && s.onRest, s);
});

// D-75, D-192, D-193: the trigger finger may slide back onto the frame. It leaves the trigger only when it is SLIDE_IN_FRACTION deep
// in the strip; the edge of the strip belongs to the press.
const Z = TDT.ZONES.rest, LIMIT_Y = (Z.y + Z.h * (1 - TDT.K.SLIDE_IN_FRACTION)) * H, EDGE_Y = (Z.y + Z.h) * H - 4;
for (const hand of ['right', 'left']) test(`the trigger finger slides onto the frame, ${hand} hand`, async () => {
  const mx = x => (hand === 'left' ? W - x : x), ID = 2;
  const T0 = TRIGGER[0], rig = () => new Rig({ hand });
  const move = (r, x, y, n = 0) => { r.touch('touchMove', [[mx(x), y, ID]]); r.still(n); };
  const down = (r, x, y, id = ID, n = 3) => { r.touch('touchStart', [[mx(x), y, id]]); r.still(n); };
  const onFrame = async r => { await r.liftAll(); down(r, FRAME[0], FRAME[1], 1, 8); };
  const onTrigger = async r => { await r.liftAll(); down(r, T0, TRIGGER[1]); };
  const pull = (r, px, y = TRIGGER[1]) => move(r, T0 - px, y, 2);
  const ready = async () => { const r = rig(); await onFrame(r); await onTrigger(r); r.still(25); r.events.length = 0; return r; };
  // The slide itself, and what follows it: no event but trigOff in the touch call, then `want` at the next tick; movement is then safe.
  const hands = (r, name, want, x = FRAME[0], y = FRAME[1]) => {
    const n = r.events.length, shots = r.st().shots; move(r, x, y); const inCall = r.events.slice(n).map(e => e.type).join(); r.still(1);
    let s = r.st(); const types = r.events.slice(n).map(e => e.type).join();
    check(`${name}: trigOff, then ${want} at the next tick`, inCall === 'trigOff' && types === 'trigOff,' + want && s.onRest && s.restContact && !s.trig && !s.alarmActive && s.shots === shots && s.ignored === 0, [inCall, types, s]);
    const v = s.violations; r.wobble(80, 40); r.still(20); s = r.st(); check(`${name}: movement is then safe`, !s.alarmActive && s.violations === v && s.onRest, s);
  };
  let r = await ready(), s;
  hands(r, 'at rest on the trigger', 'ok');
  r = await ready(); pull(r, 30); hands(r, 'during a pull', 'ok');
  r = await ready(); pull(r, 70); check('a shot', r.st().shots === 1); hands(r, 'after a shot, not reset', 'ok');
  r = await ready(); pull(r, 70); pull(r, 0); hands(r, 'after a shot and a reset', 'ok');
  r = await ready(); r.wobble(80); check('an alarm', r.st().alarmActive); hands(r, 'in a movement alarm', 'alarmStop,ok');
  r = rig(); r.still(3); down(r, T0, TRIGGER[1]); check('the alarm before arming', r.st().alarmActive && !r.st().armed); hands(r, 'before arming', 'alarmStop,armed');
  check('... and it is armed', r.st().armed);

  // No shot breaks in the call that hands over, although the finger has moved farther back than the pull.
  r = await ready(); hands(r, 'a jump 90 px back onto the frame', 'ok', T0 - 90 < Z.x * W ? Z.x * W + 1 : T0 - 90);
  r = await ready(); pull(r, 50); hands(r, 'a pull that would reach the break in the same call', 'ok', T0 - 65, LIMIT_Y - 0.5);
  check('no shot at all', r.types(/shot/).length === 0);
  r = await ready(); pull(r, 50); move(r, T0 - 65, LIMIT_Y + 0.5); check('the same pull just below the limit fires', r.st().shots === 1);

  // The limit, 20% of the strip.
  r = await ready(); r.wobble(80); move(r, FRAME[0], LIMIT_Y + 0.5, 20); s = r.st();
  check('just below the limit it stays on the trigger, and the alarm goes on', !!s.trig && !s.onRest && !s.restContact && s.alarmActive && r.engine.view().triggerOnFrame, s);
  hands(r, 'just above the limit', 'alarmStop,ok', FRAME[0], LIMIT_Y - 0.5); check('nothing is left on the edge', !r.engine.view().triggerOnFrame);
  move(r, FRAME[0], EDGE_Y, 20); s = r.st(); check('a finger that is on the frame stays there down to the edge of the strip', s.onRest && !s.trig, s);
  r = await ready(); move(r, Z.x * W - 3, FRAME[1], 20); s = r.st(); check('beside the strip, over the grip: still on the trigger', !!s.trig && !s.onRest, s);

  // A string with the finger on the edge of the strip counts as before.
  for (const y of [EDGE_Y, LIMIT_Y + 0.5]) {
    r = await ready(); move(r, T0, y, 2); for (let i = 0; i < 6; i++) { for (const px of [20, 45, 70, 20, 0]) pull(r, px, y); }
    s = r.st(); check(`six shots ${Math.round((Z.y + Z.h) * H - y)} px inside the strip`, s.shots === 6 && s.summary.graded === 6 && r.types(/trigOff|ok/).length === 0 && !s.alarmActive, s);
  }

  // And back: the same touch engages again, with a new zero point.
  r = await ready(); pull(r, 70); move(r, FRAME[0], FRAME[1], 8); move(r, T0 - 40, TRIGGER[1], 6); s = r.st();     // longer than the 60 ms after which the loss of the frame counts
  check('back on the trigger: engaged, pull 0, no shot', s.trig && s.trig.pull === 0 && !s.trig.fired && !s.onRest && s.shots === 1 && !s.alarmActive && r.types(/^trigOn$/).length === 1, s);
  pull(r, 40 + 55); check('55 px from there do not fire', r.st().shots === 1); pull(r, 40 + 62); check('62 px do', r.st().shots === 2);
  for (let i = 0; i < 5; i++) { move(r, FRAME[0], FRAME[1], 4); move(r, T0, TRIGGER[1], 2); for (const px of [30, 65]) pull(r, px); }
  s = r.st(); check('five more shots, each from the frame, without a lift', s.shots === 7 && s.summary.unsafeShots === 0 && s.ignored === 0, s);

  // One finger (D-113, D-115).
  r = await ready(); down(r, FRAME[0] + 60, FRAME[1], 9); s = r.st(); check('a second finger on the strip counts for nothing', !!s.trig && !s.onRest && s.ignored === 1, s);
  const both = [mx(FRAME[0] + 60), FRAME[1], 9]; r.touch('touchMove', [[mx(FRAME[0]), FRAME[1], ID], both]); r.still(1); s = r.st();
  check('the trigger finger slides up beside it: that one is on the frame', s.onRest && !s.trig && s.ignored === 1, s);
  r.touch('touchEnd', [[0, 0, ID]]); r.still(8); s = r.st(); check('it lifts: the second one still counts for nothing', !s.onRest && !s.restContact && s.ignored === 1, s);
  r = await ready(); r.touch('touchStart', [[mx(FRAME[0]), FRAME[1], ID], [mx(T0), TRIGGER[1], 9]]); r.still(8); s = r.st();
  check('a finger that lands on the trigger in the call that hands over does not engage', s.onRest && !s.trig && s.ignored === 1, s);

  // A pause while the finger lies on the strip. It ends the trigger, so at the resume any part of the strip is the frame.
  for (const y of [EDGE_Y, FRAME[1]]) {
    r = await ready(); move(r, FRAME[0], y, 3); r.pause(true); r.t += 500; r.pause(false); r.still(1); s = r.st();
    check(`pause and resume with the finger ${y === EDGE_Y ? 'on the edge' : 'in the middle'} of the strip: armed, no alarm`, s.armed && s.onRest && !s.trig && !s.alarmActive && !r.types(/alarmStart/).length, s);
  }
  r = await ready(); r.pause(true); move(r, FRAME[0], FRAME[1]); r.t += 500; r.pause(false); r.still(1); s = r.st(); check('slid up during a pause: armed at the resume', s.armed && s.onRest && !s.alarmActive, s);
  r = await ready(); move(r, FRAME[0], FRAME[1], 3); r.pause(true); move(r, T0, TRIGGER[1]); r.t += 500; r.pause(false); s = r.st(); check('slid down during a pause: the trigger before the frame', !!s.trig && !s.armed && s.alarmActive, s);
  hands(r, 'and up again', 'alarmStop,armed');
});

test('the trigger finger slides onto the frame in a 180 alarm', async () => {
  const r = await safe(); r.setDownrange(); await r.offFrame(5); await r.onTrigger(); r.swing(-120, s => s.dev180 > 95); let s = r.st();
  check('the 180 alarm', s.alarmActive && s.alarmReason === '180', s);
  r.touch('touchMove', [[FRAME[0], FRAME[1], TRIGGER[2]]]); r.still(8); s = r.st(); check('the finger is on the frame, the alarm goes on', s.onRest && !s.trig && s.alarmActive, s);
  r.swing(120, s => s.dev180 < 80); r.still(3); s = r.st(); check('the muzzle comes back: the alarm ends', !s.alarmActive && s.onRest, s);
});

test('sensitivity', async () => {                               // D-91: the presets are the page's; the engine reads three limits
  const burst = async settings => { const r = new Rig(settings); await r.onFrame(); await r.offFrame(30); const quiet = !r.st().alarmActive; r.wobble(20, 25, 0); return Object.assign(r.st(), { quiet }); };
  let s = await burst();
  check('Default: a 20 °/s burst off the frame does not alarm', s.armed && !s.onRest && !s.alarmActive && s.rotEMA > 17.5, s);
  s = await burst({ moveDps: 17.5, moveAcc: 1.05, offFrameDeg: 3.5 });
  check('High: off the frame and still, no alarm before the burst', s.quiet && !s.onRest, s);
  check('High (17.5 °/s): the same 20 °/s burst off the frame alarms', s.alarmActive && s.alarmReason === 'move' && s.devOff < 3.5, s);
  check('the engine has no sensitivity setting or limitsFor', TDT.DEFAULTS.sensitivity === undefined && TDT.limitsFor === undefined && TDT.SENSITIVITY === undefined);
});

// D-113 to D-115: only a touch that lands while no other touch controls (frame contact or the engaged trigger) can count.
test('one finger', async () => {
  const r = new Rig(), one = FRAME, onStrip = [FRAME[0] + 40, FRAME[1], 4], second = [TRIGGER[0], TRIGGER[1], 2];
  let s;
  await r.onFrame(5); s = r.st();
  check('finger on the frame arms and is safe', s.armed && s.onRest && s.ignored === 0, s);

  r.touch('touchStart', [one, second]); r.still(3);
  for (let px = 20; px <= 75; px += 15) { r.touch('touchMove', [one, pulled(px)]); r.still(2); }
  s = r.st();
  check('(1) a second finger on the trigger while the frame finger controls: no trigger contact, no shot, safe', s.trig === null && s.shots === 0 && s.onRest && s.armed && !s.alarmActive && s.ignored === 1, s);

  r.touch('touchEnd', [one]); r.still(2); await r.pull(0, 2);
  for (let px = 20; px <= 75; px += 15) await r.pull(px, 2);
  r.still(10); s = r.st();
  check('(2) the frame finger lifts, the ignored finger pulls again: no trigger contact, no shot, off the frame', s.trig === null && s.shots === 0 && !s.onRest && !s.restContact && s.ignored === 1 && !s.alarmActive, s);
  await r.liftAll(); r.still(3); s = r.st();
  check('(2) lifting the ignored finger drops it from the ignored set', s.ignored === 0, s);
  r.touch('touchStart', [pulled(0, 3)]); r.still(3); s = r.st();
  check('(2) the same finger placed again on the trigger engages', !!s.trig && !s.trig.fired, s);
  for (const px of [20, 45, 70]) { r.touch('touchMove', [pulled(px, 3)]); r.still(2); }
  s = r.st();
  check('(2) ... and fires normally', s.shots === 1 && !!s.trig && s.trig.fired && !s.alarmActive, s);

  await r.offFrame(); await r.onFrame(); s = r.st();
  check('(3) back on the frame: safe', s.onRest && !s.alarmActive, s);
  await r.offFrame(); await r.onTrigger(); r.touch('touchStart', [second, onStrip]); r.still(8); s = r.st();
  check('(3) trigger engaged, a second finger on the strip: no frame contact (no OK tone)', !!s.trig && !s.onRest && !s.restContact && s.ignored === 1 && !s.alarmActive, s);
  const v = s.violations;
  r.wobble(80); r.still(5); s = r.st();
  check('(3) ... and moving alarms as usual', s.alarmActive && s.alarmReason === 'move' && s.violations === v + 1, s);
  r.touch('touchEnd', [second]); r.still(10); s = r.st();
  check('(3) the trigger finger lifts: the strip finger still gives no frame contact, the alarm holds', s.trig === null && !s.onRest && !s.restContact && s.alarmActive && s.ignored === 1, s);
  await r.onFrame(); s = r.st();
  check('(3) a fresh finger on the strip clears the alarm', s.onRest && !s.alarmActive && s.ignored === 0, s);

  r.touch('touchStart', [one, onStrip]); r.still(5); s = r.st();
  check('(4) a second finger on the frame is ignored', s.onRest && s.ignored === 1, s);
  r.touch('touchEnd', [one]); r.still(10); s = r.st();
  check('(4) the first finger lifts: frame contact is lost although the second is still on the strip', !s.onRest && !s.restContact && s.ignored === 1, s);

  await r.onFrame(); s = r.st();
  check('(5) finger on the frame, safe', s.onRest && !s.alarmActive && s.ignored === 0, s);
  const shots = s.shots;
  for (let k = 1; k <= 4; k++) { r.touch('touchMove', [[FRAME[0] + (TRIGGER[0] - FRAME[0]) * k / 4, FRAME[1] + (TRIGGER[1] - FRAME[1]) * k / 4, 1]]); r.still(2); }
  s = r.st();
  check('(5) sliding the same finger into the trigger zone engages', !!s.trig && !s.trig.fired && !s.onRest, s);
  for (const px of [20, 45, 70]) { r.touch('touchMove', [pulled(px, 1)]); r.still(2); }
  s = r.st();
  check('(5) ... and the pull fires', s.shots === shots + 1 && s.trig && s.trig.fired && !s.alarmActive, s);
});
