// The trainer screen: touches and motion reach the engine, the touch zones are where they are drawn, Finished, Next student.
// The rules themselves are in tests/engine/alarm.test.js.
const { test, check, at } = require('../lib/page.js');
const { W, H, FRAME, TRIGGER, pulled } = require('../lib/geometry.js');
const { K, ZONES, zoneFor } = require('../../engine.js');

test('a training session', async p => {
  await p.start(); let s = await p.st();
  check('starts unarmed', !s.armed && s.running && !s.paused, s);
  await p.onFrame(5); s = await p.st();
  check('finger on frame arms and is safe', s.armed && s.onRest && s.command === 'SAFE TO MOVE', s);
  await p.wobble(80); s = await p.st();
  check('moving with finger on frame: no alarm', !s.alarmActive, s);
  await p.offFrame(); await p.wobble(80); s = await p.st();
  check('finger off, phone moving: alarm, on screen and as sound', s.alarmActive && s.violations === 1 && s.alarmSound === 'move' && s.tone === 'bad' && s.command === 'FINGER ON THE FRAME' && await p.text(at.trainer.command) === s.command, s);
  await p.onFrame(); s = await p.st();
  check('finger back on frame clears alarm', s.onRest && !s.alarmActive && s.alarmSound === null, s);

  await p.offFrame(); await p.press(); await p.wait(300); s = await p.st();
  check('full pull while still fires a clean shot', s.shots === 1 && s.lastGrade === 'Clean' && s.info.word === 'Clean' && /^Clean/.test(await p.text(at.trainer.info)) && await p.shown(at.trainer.dial), s);
  await p.onTrigger(); await p.pull(30); await p.motion(-15, 0, 6); await p.pull(75); s = await p.st();
  check('drift graded as moved', s.shots === 2 && s.lastGrade === 'Moved', s);
  await p.still(40); await p.wobble(80); await p.pull(0); await p.pull(70); s = await p.st();
  check('full pull during an alarm fires a third shot, marked as fired during an alarm', s.shots === 3 && s.alarmActive && s.summary.unsafeShots === 1 && s.summary.graded === 2, s);
  // A second finger beside the frame finger does not count (D-115): the browser's touch list carries both.
  await p.onFrame(); await p.touch('touchStart', [FRAME, TRIGGER]); await p.still(3); await p.touch('touchMove', [FRAME, pulled(70)]); await p.still(3); s = await p.st();
  check('a second finger on the trigger while the frame finger controls: no trigger contact, no shot, safe', s.trig === null && s.shots === 3 && s.onRest && !s.alarmActive && s.ignored === 1, s);
  await p.onFrame(); await p.wait(300); check('for 4 s after a shot the dial has the place of Set downrange', !(await p.shown(at.trainer.downrange)) && await p.shown(at.trainer.dial));
  await p.wait(4000);

  await p.setDownrange(); s = await p.st();
  check('Set downrange turns the 180 check on', s.refSet && s.dev180 < 2, s);
  check('the button now reads Downrange set', await p.text(at.trainer.downrange) === 'Downrange setHold to set again');
  await p.swing(-120, s => s.dev180 > 95); s = await p.st();
  check('swing past 90° with finger on the frame: 180 alarm', s.alarmActive && s.alarmReason === '180' && s.breaks180 === 1 && s.alarmSound === '180', s);
  await p.swing(120, s => s.dev180 < 30); await p.still(5); s = await p.st();
  check('back downrange with finger on the frame: 180 alarm clears', !s.alarmActive && s.onRest, s);

  await p.liftAll(); await p.finish(); s = await p.st();
  check('Finish opens the session summary with the session totals', s.summaryOpen && s.summary.shots === 3 && s.summary.breaks180 === 1 && s.summary.moveAlarms === s.violations && s.violations === 2, s);
  check('summary grades only the shots with no alarm', s.summary.unsafeShots === 1 && s.summary.graded === 2 && s.summary.clean === 1 && s.summary.moved === 1 && s.summary.jerked === 0 && s.summary.cleanPct === 50 && s.summary.bestDev !== null, s.summary);
  const t = await p.rows(at.summary.details);
  check('Details list the shot count, the grades of the 2 shots with no alarm, and the shot in the alarm', t.of('Shots') === '3' && t.of('Clean') === '1 (50%)' && t.of('Moved') === '1 (50%)' && t.of('Shots in an alarm') === '1' && t.of('Movement alarms') === '2' && t.of('180 alarms') === '1', t);
  check('the verdict: clean shots of the graded ones, and the alarms', await p.text(at.summary.verdict) === '1 of 2 clean' && await p.text(at.summary.alarms) === '3 alarms', await p.text(at.summary.ov));
  await p.motion(200, 200, 10); s = await p.st();
  check('trainer is paused while the summary is open', !s.alarmActive && s.summaryOpen && s.paused, s);
  await p.nextStudent('right', at.summary.next); s = await p.st();
  check('Next student resets the stats and shows the trainer', !s.summaryOpen && s.running && s.summary.shots === 0 && s.violations === 0 && s.screen === 'trainer', s);
});

for (const hand of ['right', 'left']) test(`zones, ${hand}-handed`, async p => {     // drawn and touch-sensitive at the same place (D-71, D-72, D-87)
  await p.start(); await p.press1(at.settings.hand(hand)); await p.wait(32);
  const box = sel => p.page.$eval(sel, e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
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
  for (const [w, h] of [[852, 340], [667, 331]]) {
    await p.liftAll(); await p.turnPhone([w, h]);
    const blade = await box(at.trainer.blade), g = await box(at.trainer.guard), zone = await box(at.trainer.trigger);
    check(`${w}×${h}: the blade stands inside the guard and inside the touch zone; the guard ends where the zone ends`, blade.l > g.l + 7 && blade.r < g.r - 7 && blade.l > zone.l && blade.r < zone.r && blade.t >= zone.t && Math.abs(left ? g.l - zone.l : g.r - zone.r) < 4, { blade, zone, g });
  }
  await p.turnPhone([W, H]); await p.onFrame(); s = await p.st();                        // the blade shows the pull, and the dashes where the shot breaks
  const tx = left ? W - (z.x + z.w / 2) * W : (z.x + z.w / 2) * W, back = left ? 1 : -1, ty = tr.y;
  await p.liftAll(); await p.touch('touchStart', [[tx, ty, 2]]); await p.still(3); const rest = await box(at.trainer.blade);
  await p.touch('touchMove', [[tx + back * 59, ty, 2]]); await p.still(3); const near = await box(at.trainer.blade), mark = await box(at.trainer.breakMark), one = await p.st();
  await p.touch('touchMove', [[tx + back * 61, ty, 2]]); await p.still(3); s = await p.st();
  check('the blade follows the finger to the dashes, and there the shot breaks', Math.abs(near.x - rest.x - back * 59) < 0.6 && Math.abs(near.x - mark.x) < 1.5 && one.shots === 0 && s.shots === 1, { rest, near, mark });
});

test('a slide to the trigger and back in Freestyle', async p => {
  const slideTo = async pt => { await p.touch('touchMove', [[pt[0], pt[1], FRAME[2]]]); await p.still(20); }, screen = async () => [await p.text(at.trainer.command), await p.page.$eval(at.trainer.stage, e => e.dataset.tone), await p.page.$eval('#restZone', e => e.className)];
  await p.start(); await p.setDownrange(); await p.onFrame(20); await slideTo(TRIGGER); await slideTo([TRIGGER[0] - 70, TRIGGER[1]]); const shot = await screen();
  await slideTo(FRAME); const s = await p.st(), back = await screen();
  check('the shot, then green again with the same finger', s.shots === 1 && s.onRest && !s.trig && s.ignored === 0 && shot[0] === 'FINGER ON THE FRAME' && back[0] === 'SAFE TO MOVE' && back[1] === 'safe' && /\bon\b/.test(back[2]), [shot, back, s]);
  await p.wobble(80, 40); check('and the phone may move', !(await p.st()).alarmActive);
  await p.liftAll(); await p.still(25); await p.onTrigger(); await p.wobble(80, 40); const loud = await p.st(); await p.touch('touchMove', [[FRAME[0], FRAME[1], TRIGGER[2]]]); await p.still(20); const quiet = await p.st();
  check('in an alarm the slide stops the sound', loud.alarmSound === 'move' && !quiet.alarmSound && !quiet.alarmActive && await p.text(at.trainer.command) === 'SAFE TO MOVE', [loud, quiet]);
});
test('a finger that slides onto the frame in a drill', { drill: 'bill' }, async p => {     // the rules: tests/engine/command.test.js
  const slideTo = y => p.touch('touchMove', [[FRAME[0], y, TRIGGER[2]]]), edge = (ZONES.rest.y + ZONES.rest.h) * H - 4;
  await p.start(); await p.onFrame(1); await p.live(); await p.onTrigger(); await p.pull(70); await slideTo(edge); await p.wait(400);
  const first = await p.text(at.trainer.command); await p.wait(1300);
  check('at the edge of the strip after one of six shots PRESS AGAIN stays, then the page says to slide higher', first === 'PRESS AGAIN' && await p.text(at.trainer.command) === 'FINGER ON THE FRAME' && /^Slide your finger/.test(await p.text(at.trainer.info)), [first, await p.text(at.trainer.info)]);
  await slideTo(FRAME[1]); await p.still(20); let s = await p.st(); check('the finger slides higher, without a lift: it is on the frame, and the drill goes on', s.onRest && !s.trig && s.shots === 1 && await p.text(at.trainer.command) === 'PRESS AGAIN', [s, await p.text(at.trainer.command)]);
  await p.touch('touchMove', [TRIGGER]); await p.still(3); for (const px of [20, 45, 70]) await p.pull(px, 1); s = await p.st(); check('it slides back to the trigger and fires again', s.shots === 2 && !s.alarmActive, s);
});

test('debug readout', { settings: { debug: true }, init: () => Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: () => false }) }, async p => {
  await p.start(); await p.onFrame(); await p.offFrame(); await p.press();
  const s = await p.st(), text = await p.text(at.trainer.debug);
  check('debug readout shows vib: false (pattern 45) after a shot with vibrate refused', s.shots === 1 && /^vib: false \(pattern 45\)$/m.test(text), text);
});

test('next student', async p => {                         // what the next student must not inherit (WQ-065)
  await p.start(); await p.setDownrange(); await p.onFrame(); await p.offFrame(); await p.press();
  await p.finish(); await p.nextStudent('right', at.summary.next); let s = await p.st();
  check('Next student clears downrange, stats and the last grade', s.running && !s.refSet && s.shots === 0 && s.summary.shots === 0 && s.lastGrade === null && !s.info.shot, s);
  await p.motion(150, 0, 60); await p.onFrame(12); s = await p.st();
  check('next student, phone turned far away: no 180 alarm, the button reads Set downrange', s.armed && !s.alarmActive && s.breaks180 === 0 && await p.text(at.trainer.downrange) === 'Set downrange' && !(await p.shown(at.trainer.dial)), s);
});

test('laptop demo', async p => {
  await p.start();
  await p.page.mouse.move(FRAME[0], FRAME[1]); await p.page.mouse.down(); await p.wait(150);
  const on = await p.st(), g = await (await p.page.$(at.trainer.pause)).boundingBox();
  await p.page.mouse.move(g.x + g.width / 2, g.y + g.height / 2, { steps: 1 }); await p.page.mouse.up(); await p.wait(150);
  const off = await p.st();
  check('a mouse button released over Pause leaves no finger on the frame', on.onRest && !off.onRest && !off.restContact && !(await p.shown(at.settings.ov)), [on.onRest, off]);
});

// One button (D-151): a tap sets downrange, a hold of 0.7 s sets it again, and a short tap then says so.
test('Set downrange', async p => {
  const label = () => p.text(at.trainer.downrange), b = async () => { const r = await (await p.page.$(at.trainer.downrange)).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  await p.start(); await p.setDownrange(); await p.onFrame(); await p.motion(60, 0, 40); let s = await p.st(); const turned = s.dev180;
  await p.liftAll(); await p.page.touchscreen.tap(...await b()); await p.wait(48); s = await p.st();
  check('a tap on Downrange set changes nothing and says Hold it longer', turned > 15 && Math.abs(s.dev180 - turned) < 1 && await label() === 'Hold it longer', [s.dev180, turned, await label()]);
  await p.wait(1400); check('... for 1.3 s', await label() === 'Downrange setHold to set again', await label());
  await p.touch('touchStart', [[...await b(), 7]]); await p.wait(640); s = await p.st();
  check('held for 0.64 s: not yet, and the button fills', Math.abs(s.dev180 - turned) < 1 && await p.page.$eval(at.trainer.downrange, e => e.classList.contains('holding')), s.dev180);
  await p.wait(100); s = await p.st(); check('held for 0.7 s: set again, before the finger lifts', s.dev180 < 1 && s.refSet && await label() === 'Set again', [s.dev180, await label()]);
  await p.liftAll(); await p.wait(100); check('the lift is not a tap', await label() === 'Set again', await label());
  await p.onFrame(); await p.motion(60, 0, 40); await p.liftAll(); const [x, y] = await b(); await p.page.mouse.move(x, y); await p.page.mouse.down(); await p.wait(750); await p.page.mouse.up(); await p.wait(50);
  check('the mouse can hold too', (await p.st()).dev180 < 1, (await p.st()).dev180);
  await p.onFrame(); await p.motion(60, 0, 40); await p.page.focus(at.trainer.downrange); await p.page.keyboard.press('Enter'); await p.wait(50);
  check('a keyboard and a screen reader set it again with one press, because they cannot hold', (await p.st()).dev180 < 1);
  await p.wait(1400); await p.liftAll(); await p.sensor('none'); await p.wait(300); await p.touch('touchStart', [[...await b(), 7]]); await p.wait(750); s = await p.st();
  check('without fresh motion data it is refused, and says why', await label() === 'No motion data', await label());
  await p.liftAll();
});

// Held for longer than a tap, the first press sets it too: the button says "hold" from then on.
test('Set downrange, held the first time', async p => {
  await p.start(); await p.ready(); const b = await (await p.page.$(at.trainer.downrange)).boundingBox();
  await p.touch('touchStart', [[b.x + b.width / 2, b.y + b.height / 2, 7]]); await p.wait(650); const before = (await p.st()).refSet; await p.wait(100); const held = (await p.st()).refSet; await p.wait(150); await p.liftAll(); await p.wait(50);
  check('it is set after 0.7 s, before the finger lifts', !before && held && (await p.st()).refSet && await p.text(at.trainer.downrange) === 'Downrange setHold to set again', await p.text(at.trainer.downrange));
});

test('a hold whose button goes away', async p => {
  await p.start(); await p.setDownrange(); await p.onFrame(); await p.motion(60, 0, 40); await p.liftAll(); const was = (await p.st()).dev180;
  const r = await (await p.page.$(at.trainer.downrange)).boundingBox(), b = [r.x + r.width / 2, r.y + r.height / 2, 7];
  await p.touch('touchStart', [b]); await p.wait(300); await p.page.keyboard.press('Escape'); await p.wait(600); let s = await p.st();
  check('Pause opens during the hold: downrange stays', s.screen === 'pause' && Math.abs(s.dev180 - was) < 1, [s.screen, s.dev180, was]);
  await p.touch('touchMove', [[b[0], b[1] - 60, 7]]); await p.liftAll(); await p.tap(at.pause.resume); await p.onFrame(); await p.liftAll(); await p.still(25);
  await p.touch('touchStart', [b]); await p.motion(60, 0, 50); s = await p.st(); const hidden = !(await p.shown(at.trainer.downrange)); await p.liftAll(); await p.wait(50); const end = (await p.st()).dev180;
  check('an alarm hides the button during the hold: downrange stays', s.alarmActive && hidden && s.dev180 > was + 20 && Math.abs(end - s.dev180) < 1, [was, s.dev180, end, hidden]);
});

test('volume 0', { settings: { volume: 0 } }, async p => {
  await p.start(); await p.onFrame(); let s = await p.st();
  check('the alarm cannot be heard: DEMO: NO ALARMS, nothing green, and the text says why', s.command === 'DEMO: NO ALARMS' && s.tone === 'hold' && await p.sign() === 'DEMO: NO ALARMS | The volume is 0. Tap Pause, Settings.' && await p.page.$eval(at.trainer.frame, e => e.classList.contains('demo')), s);
  await p.openSettings(); await p.setSlider('volume', 0.5); await p.resume(); await p.onFrame();
  check('with the volume up it is SAFE TO MOVE', (await p.st()).command === 'SAFE TO MOVE', await p.sign());
});

// What the drawing says must agree with the words: the place of the mark, its form and the arrow.
test('the dial', { settings: { axisMode: 'spec' } }, async p => {      // under `spec`, alpha raises the muzzle and beta turns it left
  await p.start();
  const fire = async (up, right) => { await p.onFrame(); await p.offFrame(); await p.onTrigger(); await p.pull(30); await p.motion(up, -right, 6); await p.pull(70); await p.wait(350); return look(); };
  const look = () => p.page.evaluate(at => {
    const cv = document.querySelector(at.dial), k = cv.width / 100, d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    const mark = near => { let n = 0, x = 0, y = 0; for (let i = 0; i < d.length; i += 4) if (near.every((c, j) => Math.abs(d[i + j] - c) < 12)) { n++; x += (i / 4) % cv.width; y += Math.floor(i / 4 / cv.width); } return n > 5 ? [Math.round(x / n / k - 50), Math.round(y / n / k - 50)] : null; };
    const dir = document.querySelector(at.info + ' .dir svg'), m = dir && new DOMMatrix(getComputedStyle(dir).transform);     // the icon points up when it is not turned
    return { words: document.querySelector(at.info).textContent, triangle: mark([245, 165, 36]), dot: mark([255, 255, 255]), arrow: m && [Math.round(m.c * -10), Math.round(m.d * -10)] };
  }, at.trainer);
  let s = await fire(10, 10); check('high right: a triangle at the top right, and an arrow to there', /high right/.test(s.words) && s.triangle && s.triangle[0] > 12 && s.triangle[1] < -12 && !s.dot && s.arrow.join() === '7,-7', s);
  s = await fire(-10, -10); check('low left: a triangle at the bottom left, and an arrow to there', /low left/.test(s.words) && s.triangle && s.triangle[0] < -12 && s.triangle[1] > 12 && !s.dot && s.arrow.join() === '-7,7', s);
  s = await fire(10, 0); check('high: the arrow points up', /high/.test(s.words) && s.triangle && Math.abs(s.triangle[0]) < 4 && s.triangle[1] < -12 && s.arrow.join() === '0,-10', s);
  s = await fire(3, 3); check('clean: a white dot inside the ring, toward the place where the muzzle went; no arrow', /^Clean/.test(s.words) && !s.triangle && s.dot && Math.hypot(...s.dot) < 20 && s.dot[0] > 2 && s.dot[1] < -2 && !s.arrow, s);
});

test('a command stays long enough to read', async p => {
  await p.start(); await p.onFrame(30); const shows = () => p.text(at.trainer.command);
  check('SAFE TO MOVE on the frame, with a check mark and a green slide', await shows() === 'SAFE TO MOVE' && await p.page.$eval(at.trainer.stage, e => e.dataset.tone) === 'safe');
  await p.offFrame(6); check('green goes at once', await shows() === 'HOLD STILL');
  await p.onTrigger(2); check('the next command waits', await shows() === 'HOLD STILL' && (await p.st()).command === 'PRESS STRAIGHT BACK', await shows());
  await p.wait(300); check('... for 0.3 s after the one before', await shows() === 'PRESS STRAIGHT BACK');
  await p.offFrame(20); await p.wobble(80, 12); let s = await p.st(); const alarm = s.alarmActive;
  check('an alarm shows in the frame in which it sounds', !alarm || await shows() === 'FINGER ON THE FRAME');
  await p.wobble(80); s = await p.st();
  check('it is read out at once; the other commands wait for a pause of the screen reader', s.alarmActive && await p.page.$eval(at.trainer.region, e => e.getAttribute('aria-live')) === 'assertive');
  await p.onFrame(30); check('... and then polite again', await shows() === 'SAFE TO MOVE' && await p.page.$eval(at.trainer.region, e => e.getAttribute('aria-live')) === 'polite');
});
