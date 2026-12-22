// The trainer screen: touches and motion reach the engine, the touch zones are where they are drawn, the summary, New session.
// The rules themselves are in tests/engine/alarm.test.js.
const { test, check, at } = require('../lib/page.js');
const { W, H, FRAME, TRIGGER, pulled } = require('../lib/geometry.js');
const { K, zoneFor } = require('../../engine.js');

test('a training session', async p => {
  await p.start(); let s = await p.st();
  check('starts unarmed', !s.armed && s.running && !s.paused, s);
  await p.onFrame(5); s = await p.st();
  check('finger on frame arms and is safe', s.armed && s.onRest && await p.text(at.trainer.status) === 'SAFE', s);
  await p.wobble(80); s = await p.st();
  check('moving with finger on frame: no alarm', !s.alarmActive, s);
  await p.offFrame(); await p.wobble(80); s = await p.st();
  check('finger off, phone moving: alarm, on screen and as sound', s.alarmActive && s.violations === 1 && s.alarmSound === 'move' && /ALARM/.test(await p.text(at.trainer.status)), s);
  await p.onFrame(); s = await p.st();
  check('finger back on frame clears alarm', s.onRest && !s.alarmActive && s.alarmSound === null, s);

  await p.offFrame(); await p.press(); s = await p.st();
  check('full pull while still fires a clean shot', s.shots === 1 && s.lastGrade === 'Clean' && /Clean/.test(await p.text(at.trainer.lastShot)), s);
  await p.onTrigger(); await p.pull(30); await p.motion(-15, 0, 6); await p.pull(75); s = await p.st();
  check('drift graded as moved', s.shots === 2 && s.lastGrade === 'Moved', s);
  await p.still(40); await p.wobble(80); await p.pull(0); await p.pull(70); s = await p.st();
  check('full pull during an alarm fires a third shot, marked as fired during an alarm', s.shots === 3 && s.alarmActive && s.summary.unsafeShots === 1 && s.summary.graded === 2, s);
  // A second finger beside the frame finger does not count (D-115): the browser's touch list carries both.
  await p.onFrame(); await p.touch('touchStart', [FRAME, TRIGGER]); await p.still(3); await p.touch('touchMove', [FRAME, pulled(70)]); await p.still(3); s = await p.st();
  check('a second finger on the trigger while the frame finger controls: no trigger contact, no shot, safe', s.trig === null && s.shots === 3 && s.onRest && !s.alarmActive && s.ignored === 1, s);
  await p.onFrame();

  await p.setDownrange(); s = await p.st();
  check('Set downrange turns the 180 check on', s.refSet && s.dev180 < 2, s);
  check('the button now reads Reset downrange', await p.text(at.trainer.downrange) === 'Reset downrange');
  await p.swing(-120, s => s.dev180 > 95); s = await p.st();
  check('swing past 90° with finger on the frame: 180 alarm', s.alarmActive && s.alarmReason === '180' && s.breaks180 === 1 && s.alarmSound === '180', s);
  await p.swing(120, s => s.dev180 < 30); await p.still(5); s = await p.st();
  check('back downrange with finger on the frame: 180 alarm clears', !s.alarmActive && s.onRest, s);

  await p.liftAll(); await p.finish(); s = await p.st();
  check('Finish opens the session summary with the session totals', s.summaryOpen && s.summary.shots === 3 && s.summary.breaks180 === 1 && s.summary.moveAlarms === s.violations && s.violations === 2, s);
  check('summary grades only the shots with no alarm', s.summary.unsafeShots === 1 && s.summary.graded === 2 && s.summary.clean === 1 && s.summary.moved === 1 && s.summary.jerked === 0 && s.summary.cleanPct === 50 && s.summary.bestDev !== null, s.summary);
  const t = await p.text(at.summary.rows);
  check('summary lists the shot count', t.includes('Shots3'), t);
  check('summary percentages say they cover the 2 shots with no alarm', t.includes('Clean, of 2 shots with no alarm1 (50%)') && t.includes('Moved, of 2 shots with no alarm1 (50%)') && t.includes('Shots fired during an alarm (not graded below)1'), t);
  await p.motion(200, 200, 10); s = await p.st();
  check('trainer is paused while the summary is open', !s.alarmActive && s.summaryOpen && s.paused, s);
  await p.tap(at.summary.newSession); s = await p.st();
  check('New session resets the stats and shows the start screen', !s.summaryOpen && !s.running && s.summary.shots === 0 && s.violations === 0 && await p.shown(at.start.ov), s);
});

for (const hand of ['right', 'left']) test(`zones, ${hand}-handed`, async p => {     // drawn and touch-sensitive at the same place (D-71, D-72, D-87)
  await p.start(); await p.set(at.settings.hand, hand); await p.wait(32);
  const box = sel => p.page.$eval(sel, e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const tr = await box(at.trainer.trigger), fr = await box(at.trainer.frame), guard = await box(at.trainer.guard), left = hand === 'left';
  const z = zoneFor('trigger', W), ex = (left ? 1 - z.x - z.w / 2 : z.x + z.w / 2) * W;
  check(`trigger drawn ${K.TRIGGER_FWD_PX} px toward the muzzle`, Math.abs(tr.x - ex) < 0.5, { tr, ex });
  const put = async (x, y, id) => { await p.liftAll(); await p.still(3); await p.touch('touchStart', [[x, y, id]]); await p.still(8); return p.st(); };
  let s = await put(fr.x, fr.y, 1);
  check('touch at the drawn rest centre is on the frame', s.armed && s.onRest && !s.trig, s);
  s = await put(tr.x, tr.y, 3);
  check('touch at the drawn trigger centre engages the trigger', !!s.trig && !s.alarmActive, s);
  // 10 px behind the guard's front edge, 20 px below the top of the zone: outside the zone as it was before D-87.
  const sx = left ? guard.l + 10 : guard.r - 10, old = 0.50 * W + K.TRIGGER_FWD_PX;
  s = await put(sx, tr.t + 20, 3);
  check("touch 10 px behind the guard's front edge engages the trigger (trigOn)", !!s.trig && !s.alarmActive && (left ? sx < W - old : sx > old), { s, sx });
  for (const [w, h] of [[852, 393], [667, 375]]) {
    await p.liftAll(); await p.turnPhone([w, h]);
    const blade = await box(at.trainer.blade), label = await box(at.trainer.triggerLabel), g = await box(at.trainer.guard);
    const face = left ? blade.l : blade.r, inner = left ? g.l + 7 : g.r - 7, lo = Math.min(face, inner), hi = Math.max(face, inner);
    check(`${w}×${h}: TRIGGER label centred between the blade face and the guard bar, touching neither`, label.l > lo && label.r < hi && Math.abs(label.x - (lo + hi) / 2) <= 1, { blade, label, g });
  }
});

test('debug readout', { settings: { debug: true }, init: () => Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: () => false }) }, async p => {
  await p.start(); await p.onFrame(); await p.offFrame(); await p.press();
  const s = await p.st(), text = await p.text(at.trainer.debug);
  check('debug readout shows vib: false (pattern 45) after a shot with vibrate refused', s.shots === 1 && /^vib: false \(pattern 45\)$/m.test(text), text);
});

test('next student', async p => {                         // New session: what the next student must not inherit (WQ-065)
  await p.start(); await p.setDownrange(); await p.onFrame(); await p.offFrame(); await p.press();
  await p.finish(); await p.tap(at.summary.newSession); let s = await p.st();
  check('New session clears downrange, stats and the last grade', !s.running && !s.refSet && s.shots === 0 && s.summary.shots === 0 && s.lastGrade === null && await p.text(at.trainer.lastShot) === '', s);
  await p.motion(150, 0, 60);
  await p.start(); await p.onFrame(12); s = await p.st();
  check('next student, phone turned far away: no 180 alarm, the button reads Set downrange', s.armed && !s.alarmActive && s.breaks180 === 0 && await p.text(at.trainer.downrange) === 'Set downrange', s);
});

test('laptop demo', async p => {
  await p.start();
  await p.page.mouse.move(FRAME[0], FRAME[1]); await p.page.mouse.down(); await p.wait(150);
  const on = await p.st(), g = await (await p.page.$(at.trainer.settings)).boundingBox();
  await p.page.mouse.move(g.x + g.width / 2, g.y + g.height / 2, { steps: 1 }); await p.page.mouse.up(); await p.wait(150);
  const off = await p.st();
  check('a mouse button released over the gear leaves no finger on the frame', on.onRest && !off.onRest && !off.restContact && !(await p.shown(at.settings.ov)), [on.onRest, off]);
});
