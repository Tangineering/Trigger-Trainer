// The movement alarm, the press and the frame contact (docs/spec/behavior.md), on the engine alone.
const { test, check } = require('../lib/test.js');
const { Rig, TDT } = require('../lib/rig.js');
const { FRAME, TRIGGER, pulled } = require('../lib/geometry.js');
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

test('a finger stays on the trigger until it lifts', async () => {     // D-75
  const r = await safe(); let s;
  await r.offFrame(); await r.onTrigger(); r.wobble(80); r.still(10); s = r.st();
  check('moving while resting on the trigger alarms', s.alarmActive && !!s.trig, s);
  r.touch('touchMove', [[FRAME[0], FRAME[1], TRIGGER[2]]]); r.still(10); s = r.st();
  check('trigger finger slid into the frame strip stays on the trigger, not on the frame', !!s.trig && !s.onRest && s.alarmActive, s);
  await r.onFrame(); s = r.st();
  check('lifting it and placing a finger on the strip arms and clears the alarm', !s.trig && s.onRest && !s.alarmActive, s);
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
