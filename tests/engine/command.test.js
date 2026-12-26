// What the trainer tells the student (js/command.js), from a real engine with a simulated phone. The rows are those of the
// approved list of commands (D-147; docs/mockups/gui-redesign/images/52-all-commands.png): each one is reached as a student
// reaches it, and its words, icon and tone are checked. Then: never green without alarms, and no flicker.
const path = require('path');
const { test, check } = require('../lib/test.js');
const { Rig, TDT } = require('../lib/rig.js');
const { FRAME, TRIGGER, H } = require('../lib/geometry.js'), words = require('../lib/words.js');
globalThis.TDT = TDT;
for (const f of ['drill-art', 'drills', 'icons', 'command']) require(path.join(__dirname, '../../js', f + '.js'));
const TT = globalThis.TT;

const state = (r, more) => ({ v: r.engine.view(), d: r.engine.status(), t: r.t, limit180: r.S.rule180, motion: 'ok', sound: 'on', cancelled: false, warn: '', ...more });
// The state of the screen in one line: tone icon TEXT | text under the muzzle | button.
const sign = (r, more) => { const x = state(r, more), c = TT.commandFor(x); return `${c.tone} ${c.icon} ${c.text} | ${words(TT.infoFor(c.key, x))} | ${TT.buttonFor(c.key, x)}`; };
const is = (r, want, more, why = '') => { const s = sign(r, more); check(why ? `${why}: ${want}` : want, s === want, s); };
const drill = async (id, live = true) => { const r = new Rig(); r.still(3); r.setDownrange(); r.startDrill(id, 1); await r.onFrame(); if (live) r.until(s => s.drill.phase === 'live', 6000); return r; };

test('Freestyle', async () => {
  let r = new Rig(); r.still(3);
  is(r, 'steel down FINGER ON THE FRAME | Point at the targets, then tap: | set');
  await r.onFrame(); is(r, 'safe check SAFE TO MOVE | Point at the targets, then tap: | set', {}, 'the finger comes first: the instruction stays');
  await r.press(); await r.onFrame(); is(r, 'safe check SAFE TO MOVE | Clean, Or press again | ', {}, 'the dial has the room for 4 s');
  r.wait(4000); is(r, 'safe check SAFE TO MOVE | Point at the targets, then tap: | set', {}, '... and then it asks again');
  is(r, 'safe check SAFE TO MOVE | 1 shot, Last one: clean | ', { limit180: false }, 'the 180 rule is off: nothing to set');
  r = new Rig(); r.still(3); r.setDownrange(); is(r, 'steel down FINGER ON THE FRAME | 1 Freestyle | again');
  await r.onFrame(); is(r, 'safe check SAFE TO MOVE | 1 Freestyle | again');
  await r.offFrame(6); is(r, 'hold still HOLD STILL | Finger on the frame before you move. | again');
  await r.onTrigger(); is(r, 'trig press PRESS STRAIGHT BACK | Hold the phone still. | again');
  await r.pull(70); is(r, 'trig down FINGER ON THE FRAME | Clean, Or press again | ', {}, 'after the shot');
  await r.pull(0); check('the trigger has reset', !r.engine.view().fired && r.engine.view().onTrigger);
  is(r, 'trig down FINGER ON THE FRAME | Clean, Or press again | ', {}, 'the command stays until the finger lifts');
  r.wait(5000); is(r, 'trig down FINGER ON THE FRAME | Clean, Or press again | ', {}, 'however long that takes');
  await r.offFrame(6); is(r, 'hold still HOLD STILL | Finger on the frame before you move. | again', {}, 'later than 4 s after the shot');
  await r.onTrigger(); is(r, 'trig press PRESS STRAIGHT BACK | Hold the phone still. | again', {}, 'the next contact is a new press');
  await r.pull(30); r.motion(-15, 0, 6); await r.pull(75); is(r, 'trig down FINGER ON THE FRAME | Moved, right, Press straight back | ');
  await r.onFrame(); is(r, 'safe check SAFE TO MOVE | Moved, right, Press straight back | ', {}, 'the dial can still be read with the finger back');
  r.wait(4000); is(r, 'safe check SAFE TO MOVE | 2 shots, Last one: moved | again', {}, 'after 4 s');
  await r.offFrame(); r.wobble(80); is(r, 'bad alert FINGER ON THE FRAME | The phone moved. Finger on the frame stops the alarm. | ');
  await r.onTrigger(); await r.pull(70); is(r, 'bad alert FINGER ON THE FRAME | The phone moved. Finger on the frame stops the alarm. | ', {}, 'a shot in the alarm');
  await r.onFrame(); check('... and it says so when the alarm is over', /^safe check SAFE TO MOVE \| \w+, (.*, )?Shot in an alarm \| $/.test(sign(r)), sign(r));
});

test('the trigger before the frame', async () => {
  const r = new Rig(); r.still(3); r.setDownrange(); await r.onTrigger();
  is(r, 'bad alert FINGER ON THE FRAME | The frame comes first. Finger on the frame stops the alarm. | ');
});

// The trigger finger may slide back onto the frame (D-192). On the lowest part of the strip it is still on the trigger (D-193), so a
// student who stops there must hear: slide higher.
const EDGE_Y = (TDT.ZONES.rest.y + TDT.ZONES.rest.h) * H - 4, SLIDE = 'Slide your finger higher, onto the frame.';
const slideTo = (r, y, n = 8) => { r.touch('touchMove', [[FRAME[0], y, TRIGGER[2]]]); r.still(n); };
test('a finger that slides from the trigger onto the edge of the frame', async () => {
  const slide = r => slideTo(r, EDGE_Y), up = (r, want, why) => { slideTo(r, FRAME[1]); is(r, want, {}, why); };
  let r = new Rig(); r.still(3); r.setDownrange(); await r.onTrigger(); slide(r); is(r, `bad alert FINGER ON THE FRAME | ${SLIDE} | `, {}, 'in the alarm of the trigger before the frame');
  is(r, `bad alert FINGER ON THE FRAME | ${SLIDE} | `, { sound: 'off' }, 'also without sound: the slide ends the alarm, and then TAP FOR SOUND shows');
  up(r, 'safe check SAFE TO MOVE | 1 Freestyle | again', 'slid higher'); is(r, 'hold mute TAP FOR SOUND | Tap the screen. iPhone: Silent mode off. | again', { sound: 'off' });
  await r.press(); await r.onTrigger(); await r.pull(70); slide(r); is(r, `trig down FINGER ON THE FRAME | ${SLIDE} | `, {}, 'after a shot');
  r.wait(5000); is(r, `trig down FINGER ON THE FRAME | ${SLIDE} | `, {}, 'however long that takes');
  r.wobble(80, 30); is(r, `bad alert FINGER ON THE FRAME | ${SLIDE} | `, {}, 'in a movement alarm');
  up(r, 'safe check SAFE TO MOVE | 2 shots, Last one: clean | again', 'slid higher');
  await r.offFrame(6); await r.onTrigger(); slide(r); is(r, `trig down FINGER ON THE FRAME | ${SLIDE} | again`, {}, 'without a shot');
  await r.onFrame(); r.wait(4000); await r.turn(1, 100); await r.onTrigger(); slide(r); r.swing(-80, s => s.dev180 < 80); is(r, `bad alert FINGER ON THE FRAME | ${SLIDE} | again`, {}, 'at the end of a 180 alarm');
  r = await drill('bill'); await r.presses(5); await r.onTrigger(); await r.pull(70); slide(r); is(r, `trig down FINGER ON THE FRAME | ${SLIDE} | again`, {}, 'at the end of a drill');
  slideTo(r, FRAME[1]); check('slid higher: the drill ends, without a lift', r.st().drill.phase === 'ended' && /^safe check SAFE TO MOVE/.test(sign(r)), sign(r));
});
test('a finger that slides from the trigger to the middle of the frame', async () => {
  const r = new Rig(); r.still(3); r.setDownrange(); await r.onTrigger(); slideTo(r, FRAME[1], 1); is(r, 'safe check SAFE TO MOVE | 1 Freestyle | again', {}, 'before arming, at the next tick');
  await r.offFrame(); await r.onTrigger(); await r.pull(70); slideTo(r, FRAME[1], 1); is(r, 'safe check SAFE TO MOVE | Clean, Or press again | ', {}, 'after a shot, at the next tick');
  r.touch('touchMove', [TRIGGER]); r.still(8); is(r, 'trig press PRESS STRAIGHT BACK | Hold the phone still. | again', {}, 'back on the trigger with the same finger: a new press');
});

// During a drill the command tells to press or to go on, and that finger does nothing there. But the strip and the trigger are
// neighbours, so a finger that presses fast and correctly may touch the strip: it must never read FINGER ON THE FRAME.
test('a slid finger before the last shot of a drill', async () => {
  const HELP = `trig down FINGER ON THE FRAME | ${SLIDE} | `, EDGE = [TRIGGER[0], EDGE_Y];
  // Looks at the screen in every frame, as the page does.
  const watch = r => { let slid = null; const step = r.step.bind(r); r.seen = []; r.step = (...a) => { step(...a); const v = r.engine.view(); slid = TT.slidSince(v, r.t, slid); r.now = { slid }; const c = TT.commandFor(state(r, r.now)); if (c.text !== r.seen[r.seen.length - 1]) r.seen.push(c.text); }; return r; };
  const slide = r => slideTo(r, EDGE_Y, 2), says = (r, want, why) => is(r, want, r.now, why);
  const count = r => r.st().shots;
  for (const [id, need, button] of [['bill', 'Shot 1 of 6', 'again'], ['box', 'Shot 1 of 2', 'again'], ['lowready', 'Shot 1 of 2', 'again'], ['transitions', 'Shot 1 of 10', 'again']]) {
    const r = watch(await drill(id)); await r.onTrigger(); slide(r); says(r, `trig press PRESS STRAIGHT BACK | ${need}. Hold still. | ${button}`, `${id}, no shot, at once`);
    r.wait(800); says(r, HELP + button, `${id}, no shot, after 0.8 s`);
    slideTo(r, FRAME[1]); check(`${id}, slid higher: it asks to fire again`, /FIRE (SIX|TWO)/.test(sign(r, r.now)), sign(r, r.now));
  }
  let r = watch(await drill('box')); await r.onTrigger(); await r.pull(70); slide(r); check('after one of two shots the command stays at first', /PRESS AGAIN/.test(sign(r, r.now)));
  r.wait(1400); says(r, HELP + 'again', 'and then helps'); slideTo(r, FRAME[1]); says(r, 'trig press PRESS AGAIN | 1 of 2 or more, Spot 1 | again', 'the finger is back');
  r = watch(await drill('transitions')); await r.press(); await r.press(); await r.onTrigger(); await r.pull(70); slide(r); r.wait(1500);
  check('in the free window of Transitions nothing changes: the finger may stay', r.engine.view().drillFree && /PRESS AGAIN/.test(sign(r, r.now)), sign(r, r.now));
  // A pull that only stays does not hold the help back: the finger lies there, px behind its first point.
  const slideBack = (r, px) => { r.touch('touchMove', [[TRIGGER[0] - px, EDGE[1], TRIGGER[2]]]); r.still(2); };
  for (const px of [10, 25, 50]) {
    r = watch(await drill('bill')); await r.onTrigger(); await r.pull(70); slideBack(r, px); r.wait(1500); says(r, HELP + 'again', `after a shot, the finger ${px} px back`);
    r = watch(await drill('bill')); await r.onTrigger(); await r.pull(px); slideBack(r, px); r.wait(900); says(r, HELP + 'again', `without a shot, ${px} px back`);
    r.wait(900); for (let i = 0; i < 20; i++) { slideBack(r, px + (i % 2 ? 1 : -1)); } says(r, HELP + 'again', '... also when it trembles');
  }
  // A slow press at the edge of the strip is a press: 60 px in 3 s.
  r = watch(await drill('bill')); r.seen = []; await r.onTrigger(1); for (let i = 0; i <= 190; i++) { r.touch('touchMove', [[EDGE[0] - i / 3, EDGE[1], TRIGGER[2]]]); r.still(1); }
  check('a slow press in the strip fires and never reads FINGER ON THE FRAME', count(r) === 1 && r.seen.join() === 'PRESS STRAIGHT BACK,PRESS AGAIN', r.seen);
  // Six shots with the finger kept on the glass, in the strip all the time after the contact. gap = frames between two presses.
  for (const gap of [1, 6, 20, 35]) {
    r = watch(await drill('bill')); r.seen = []; await r.onTrigger(1);
    for (let i = 0; i < 6; i++) { for (const px of [15, 40, 65]) { r.touch('touchMove', [[EDGE[0] - px, EDGE[1], TRIGGER[2]]]); r.still(2); } check(`shot ${i + 1} counts`, count(r) === i + 1 && r.engine.view().triggerOnFrame); if (i < 5) { r.touch('touchMove', [[...EDGE, TRIGGER[2]]]); r.still(gap); } }
    check(`a finger that presses in the strip, ${gap * 16 + 96} ms for each shot: only the commands of the drill`, r.seen.join() === 'PRESS STRAIGHT BACK,PRESS AGAIN,FINGER ON THE FRAME', r.seen);
  }
  r = watch(await drill('bill')); r.seen = []; await r.presses(6);
  check('a normal fast string that lifts the finger each time', r.seen.filter(s => /FRAME/.test(s)).length === 1 && /FRAME/.test(r.seen[r.seen.length - 1]), r.seen);
});

test('180 alarm', async () => {
  const r = new Rig(); await r.onFrame(); r.setDownrange(); await r.turn(1, 100); const deg = Math.round(r.engine.view().dev180);
  is(r, `bad turn POINT DOWNRANGE | You are ${deg}° away. Turn back. | again`);
  is(r, `bad turn POINT DOWNRANGE | No sound. ${deg}° away. Tap the screen. Turn back. | again`, { sound: 'off' }, 'without sound');
  is(r, `bad turn POINT DOWNRANGE | No sound. ${deg}° away. Tap the screen. Turn back. | again`, { sound: 'starting' }, 'in its first moment too');
  is(r, `bad turn POINT DOWNRANGE | No sound. ${deg}° away. The volume is 0. Turn back. | again`, { sound: 'mute' }, 'with the volume at 0');
  is(r, `bad turn POINT DOWNRANGE | No sound. ${deg}° away. Turn back. | again`, { sound: 'none' }, 'a browser without Web Audio');
  await r.offFrame(6); is(r, `bad turn POINT DOWNRANGE | ${deg}° away. Turn back, finger on the frame. | again`);
  r.swing(-80, s => s.dev180 < 80); is(r, 'bad alert FINGER ON THE FRAME | Finger on the frame stops the alarm. | again', {}, 'then, with the muzzle back');
});

test('two fingers', async () => {
  const strip = [FRAME[0] + 60, FRAME[1], 7], r = new Rig(); await r.onFrame(); r.setDownrange();
  r.touch('touchStart', [strip]); r.still(3); is(r, 'hold two LIFT EXTRA FINGER | Only one finger on the frame or trigger. | again');
  r.touch('touchEnd', [FRAME]); r.still(8); is(r, 'hold two LIFT EXTRA FINGER | Lift all fingers. Put one on the frame. | again', {}, 'the first finger lifts, and the one that stays does not count');
  r.still(17); r.wobble(80); is(r, 'bad alert FINGER ON THE FRAME | Lift all fingers. Put one on the frame. | ', {}, 'the finger that stays does not count');
});

test('no sound, no motion data', async () => {
  const r = new Rig(); await r.onFrame(); r.setDownrange();
  is(r, 'hold mute TAP FOR SOUND | Tap the screen. iPhone: Silent mode off. | again', { sound: 'off' });
  is(r, 'hold alert DEMO: NO ALARMS | The alarm cannot sound. | motion', { motion: 'none' });
  is(r, 'hold alert DEMO: NO ALARMS | Waiting for motion data. | again', { motion: 'late' });
  is(r, 'hold alert DEMO: NO ALARMS | The alarm cannot sound. | again', { sound: 'none' }, 'a browser without Web Audio');
  is(r, 'hold alert DEMO: NO ALARMS | The volume is 0. Tap Pause, Settings. | again', { sound: 'mute' }, 'the volume of the page at 0');
  is(r, 'hold alert DEMO: NO ALARMS | The alarm cannot sound. | motion', { sound: 'mute', motion: 'none' }, 'the motion data comes first');
  await r.offFrame(); r.wobble(80);
  is(r, 'bad alert FINGER ON THE FRAME | No sound. The volume is 0. | ', { sound: 'mute' }, 'an alarm at volume 0');
  is(r, 'bad alert FINGER ON THE FRAME | No sound. Tap the screen. | ', { sound: 'off' }, 'an alarm that cannot sound');
});

test('Bill Drill', async () => {
  let r = new Rig(); r.still(3); r.setDownrange(); r.startDrill('bill', 1);
  is(r, 'steel down FINGER ON THE FRAME | 4 Bill Drill, 6 shots | again');
  is(r, 'steel down FINGER ON THE FRAME | 4 Bill Drill, Cancelled. Start again. | again', { cancelled: true });
  await r.onFrame(); is(r, 'safe sound WAIT FOR THE BEEP | 4 Bill Drill, 6 shots | again');
  is(r, 'safe sound WAIT FOR THE BEEP | 4 Bill Drill, Cancelled. New run. | again', { cancelled: true });
  await r.offFrame(6); is(r, 'hold still HOLD STILL | Finger on the frame before you move. | again', {}, 'the finger leaves too early');
  await r.onTrigger(); is(r, 'trig down FINGER ON THE FRAME | Finger on the frame. Then wait for the beep. | again', {}, 'on the trigger before the beep');
  r = await drill('bill'); is(r, 'trig play FIRE SIX | 0 of 6 shots | again');
  await r.onTrigger(); is(r, 'trig press PRESS STRAIGHT BACK | Shot 1 of 6. Hold still. | again');
  await r.pull(70); is(r, 'trig press PRESS AGAIN | 1 of 6 shots | again');
  await r.liftAll(); await r.presses(4); is(r, 'trig press PRESS AGAIN | 5 of 6 shots | again');
  await r.press(); is(r, 'trig down FINGER ON THE FRAME | 6 of 6 shots | again');
  await r.onFrame(); check('after the end the trainer is as in Freestyle', /^safe check SAFE TO MOVE/.test(sign(r)), sign(r));
});

test('Low Ready', async () => {
  const r = new Rig(); r.startDrill('lowready', 1); r.still(3); is(r, 'steel down FINGER ON THE FRAME | 2 Low Ready, Muzzle low | ', {}, 'it does not ask for downrange');
  await r.onFrame(); is(r, 'safe sound WAIT FOR THE BEEP | 2 Low Ready, Muzzle low | ');
  r.until(s => s.drill.phase === 'live', 6000); is(r, 'trig play RAISE, FIRE TWO | 0 of 2 shots, Rep 1 of 5 | ');
  await r.press(); is(r, 'trig press PRESS AGAIN | 1 of 2 shots, Rep 1 of 5 | ');
  await r.press(); is(r, 'trig down FINGER ON THE FRAME | 2 of 2 shots, Rep 1 of 5 | ');
  await r.press(); is(r, 'trig down FINGER ON THE FRAME | 3 shots, Rep 1 of 5 | ', {}, 'more shots than asked');
  await r.onFrame(4); is(r, 'safe check KEEP IT THERE | Rep 1 of 5 | ');
  r.until(s => s.drill.repsDone === 1, 2000); is(r, 'safe down BACK TO LOW READY | Rep 2 of 5 | ');
  r.wait(1100); is(r, 'safe down BACK TO LOW READY | Rep 2 of 5 | ', {}, '1.1 s after the three beeps');
  r.wait(150); is(r, 'safe sound WAIT FOR THE BEEP | 2 Low Ready, Rep 2 of 5 | ', {}, '1.2 s after them');
});

test('Box Drill', async () => {
  const r = await drill('box'); is(r, 'trig play FIRE TWO OR MORE | 0 of 2 or more, Spot 1 | again');
  await r.press(); is(r, 'trig press PRESS AGAIN | 1 of 2 or more, Spot 1 | again');
  await r.press(); is(r, 'trig down FINGER ON THE FRAME | 2 shots, Spot 1 | again');
  for (const n of [2, 3, 4]) { await r.onFrame(2); is(r, `safe walk MOVE TO SPOT ${n} | Spot ${n}, Then fire two | again`); await r.offFrame(3); await r.presses(2); }
  await r.onFrame(2); is(r, 'safe walk BACK TO SPOT 1 | Spot 1, last, Then fire two | again');
  await r.offFrame(6); is(r, 'trig play FIRE TWO OR MORE | 0 of 2 or more, Spot 1, last | again');
});

test('Transitions', async () => {
  const r = new Rig(); r.startDrill('transitions', 1); r.still(3); is(r, 'steel down FINGER ON THE FRAME | 5 Transitions, Muzzle low | ');
  is(r, 'steel down FINGER ON THE FRAME | 5 Transitions, Cancelled. Start again. | ', { cancelled: true });
  await r.onFrame(); is(r, 'safe sound WAIT FOR THE BEEP | 5 Transitions, Muzzle low | '); r.until(s => s.drill.phase === 'live', 6000);
  is(r, 'trig play RAISE, FIRE TWO | 0 of 10 shots, Pair 1 of 5 | ');
  await r.press(); is(r, 'trig press PRESS AGAIN | 1 of 10 shots, Pair 1 of 5 | ');
  await r.press(); is(r, 'trig swap NEXT TARGET | 2 of 10 shots, Pair 2 of 5 | ');
  await r.presses(8); is(r, 'trig down FINGER ON THE FRAME | 10 of 10 shots, Pair 5 of 5 | ');
});

// D-151, D-153: green says that the student can move because every alarm works.
test('never green without alarms', async () => {
  const seen = [], bad = [];
  for (const id of ['', ...Object.keys(TDT.DRILL_DEFS)]) {
    const r = new Rig(); if (id) r.startDrill(id, 1);
    const look = () => { for (const more of [{ motion: 'late' }, { motion: 'none' }, { sound: 'starting' }, { sound: 'off' }, { sound: 'mute' }, { sound: 'none' }]) { const c = TT.commandFor(state(r, more)); seen.push(c.key); if (c.tone === 'safe' || c.text === 'SAFE TO MOVE') bad.push([id, more, c]); } };
    look(); await r.onFrame(); look(); if (id) r.until(s => s.drill.phase === 'live', 6000); look();
    for (let i = 0; i < 2; i++) { await r.press(); look(); } await r.onFrame(4); look(); r.wait(1000); look();
  }
  check('no state of any drill is green or says SAFE TO MOVE', bad.length === 0 && seen.length === 42 * (1 + Object.keys(TDT.DRILL_DEFS).length), [seen.length, bad.slice(0, 3)]);
  const r = await drill('bill', false); is(r, 'steel sound WAIT FOR THE BEEP | 4 Bill Drill, 6 shots | motion', { motion: 'none' }, 'a drill without motion data');
  is(r, 'steel sound WAIT FOR THE BEEP | The volume is 0. Tap Pause, Settings. | again', { sound: 'mute' }, 'a drill at volume 0, where the beep is missing too');
  check('the sound that is only starting asks for a tap at once, before the 0.5 s of the other states', TT.commandFor(state(r, { sound: 'starting' })).key === 'nosound');
});

test('no flicker', () => {
  const c = (key, tone) => ({ key, tone, icon: 'x', text: key }), off = c('off', 'hold'), press = c('trigger', 'trig'), safe = c('safe', 'safe'), alarm = c('alarm', 'bad'), go = c('go', 'trig');
  let s = TT.steady(null, off, 1000); check('the first command shows at once', s.key === 'off' && s.since === 1000);
  check('a command stays for 300 ms', TT.steady(s, press, 1299).key === 'off' && TT.steady(s, press, 1300).key === 'trigger');
  check('a change back within that time shows nothing', TT.steady(TT.steady(s, press, 1100), off, 1290) === s);
  check('after it the command of that moment comes, not those in between', TT.steady(TT.steady(s, press, 1100), safe, 1300).key === 'safe');
  check('an alarm does not wait', TT.steady(s, alarm, 1001).key === 'alarm');
  check('a short alarm can be read too', TT.steady(TT.steady(s, alarm, 1001), safe, 1200).key === 'alarm');
  check('the start beep does not wait', TT.steady(s, go, 1001).key === 'go');
  s = TT.steady(null, safe, 1000); check('green never stays when it is not true', TT.steady(s, off, 1001).key === 'off');
  s = TT.steady(null, { ...safe, text: 'A' }, 1000); check('a new text of the same command counts as a new command', TT.steady(s, { ...safe, text: 'B' }, 2000).since === 2000);
});

test('the texts', () => {
  const all = TT.commandTexts().filter(Boolean);
  check('each command has at most 19 characters', all.length > 20 && all.every(t => t.length <= 19), all.filter(t => t.length > 19));
  check('each command has an icon', ['down', 'check', 'still', 'press', 'alert', 'turn', 'two', 'mute', 'sound', 'play', 'swap', 'walk', 'up'].every(n => /<path/.test(TT.icon(n)) && !/undefined/.test(TT.icon(n))));
  const timed = Object.keys(TDT.DRILL_DEFS); check('each timed drill has its command for the beep', timed.every(id => TT.DRILL_MODES.find(m => m.id === id).go), timed);
});

// The page asks for these texts in every frame, so a drill or a step without one would stop the drawing (D-170).
test('every step of every drill', () => {
  const steps = [...require('fs').readFileSync(path.join(__dirname, '../../engine/drills.js'), 'utf8').matchAll(/^ +\* +(?:step +)?'(\w+)' /gm)].map(m => m[1]), bad = [], r = new Rig();
  const status = { phase: 'live', result: null, early: 0, rep: 2, reps: 5, repsDone: 1, shots: 1, need: 2, target: 1, cueT: null, beepAt: null };
  for (const id of [...Object.keys(TDT.DRILL_DEFS), 'a new drill']) for (const step of steps) for (const armed of [false, true]) {
    const v = Object.create(r.engine.view(), { armed: { value: armed }, onRest: { value: armed } });
    let text; try { text = ''; const x = { ...state(r), v, d: { ...status, drill: id, step } }, c = TT.commandFor(x); text = `${c.text} | ${words(TT.infoFor(c.key, x))}`; TT.buttonFor(c.key, x); } catch (e) { text = 'undefined ' + e.message; }
    if (/undefined|null|NaN|^ /.test(text)) bad.push([id, step, text]);
  }
  check('the steps of the engine are found', steps.join() === 'place,wait,go,move,again,target,frame,keep,done', steps);
  check('there is a command and a text for each, also in a drill that js/drills.js does not know', bad.length === 0, bad);
});
