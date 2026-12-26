// The rules of the timed drills (docs/spec/drills.md) on the engine alone: beeps, delays, cues, cancels, alarm counts and
// the Transitions window. tests/replay.js checks the same rules on the recordings; the page tests check what the student sees.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { test, check } = require('../lib/test.js');
const { ROOT } = require('../lib/server.js');
const { Rig, TDT } = require('../lib/rig.js');
const { STEP_MS, FRAME, TRIGGER } = require('../lib/geometry.js');

const drill = (id, seed) => { const r = new Rig(); r.startDrill(id, seed); return r; };
const live = (r, rep, ms = 6000) => r.until((s, rep) => s.drill.phase === 'live' && (!rep || s.drill.rep === rep), ms, rep);
const lastT = (r, type) => (r.types(new RegExp(`^${type}$`)).pop() || { t: NaN }).t;
const frame = STEP_MS;                                    // every event comes at a tick, so a time is exact to one step

test('start', async () => {
  const r = new Rig();
  check("engine rejects unknown ids ('nope', '', undefined) and leaves state.drill null", !r.startDrill('nope') && !r.startDrill('') && !r.startDrill(undefined) && r.st().drill === null);
  for (const id of ['bill', 'lowready', 'box', 'transitions']) {
    const e = new Rig(), ok = e.startDrill(id, 7), d = e.st().drill;
    check(`engine accepts ${id} and starts in standby`, ok && d.phase === 'standby' && d.id === id, d);
  }
});

test('start beep', async () => {
  for (const [id, min, max] of [['bill', 1000, 4000], ['lowready', 2000, 5000], ['box', 1000, 4000], ['transitions', 2000, 5000]]) {
    const gaps = [];
    for (let seed = 1; seed <= 40; seed++) { const r = drill(id, seed); await r.onFrame(1); live(r); gaps.push(lastT(r, 'drillBeep') - lastT(r, 'armed')); }
    check(`${id}: the beep comes ${min}-${max} ms (+ one frame) after the finger came onto the frame, over 40 seeds`, gaps.every(g => g >= min && g <= max + frame) && Math.max(...gaps) - Math.min(...gaps) > 2000, gaps);
  }
  const r = drill('bill'); r.wait(4200); let s = r.st();
  check('no finger on the frame: still standby, no beep, not armed (the delay has not started)', s.drill.phase === 'standby' && !s.drill.dueSet && !s.armed && !r.types(/drillBeep/).length, s);

  await r.onFrame(3); await r.liftAll(); r.wait(4400); s = r.st();
  check('deferred beep: finger off the frame past the due time: no beep, still standby, no alarm', s.drill.phase === 'standby' && !s.alarmActive && !r.types(/drillBeep/).length, s);
  await r.onFrame(1); live(r);
  const hold = lastT(r, 'drillBeep') - lastT(r, 'ok');
  check('deferred beep: it plays 350 ms after the finger returns (+ one frame), never earlier', hold >= 350 && hold <= 350 + 2 * frame, hold);
});

test('early shot', async () => {
  const r = drill('bill'); await r.onFrame(2); await r.press(); let s = r.st();
  check('a press before the beep counts as early, not as a run shot', s.drill.phase === 'standby' && s.drill.early === 1 && s.drill.shots === 0 && s.shots === 1, s);
  await r.onFrame(); s = live(r);
  check('the run still gets its beep afterwards and keeps early === 1', s.drill.phase === 'live' && s.drill.early === 1 && s.drill.shots === 0, s);
  await r.presses(6); await r.onFrame(); s = r.st();
  check('six run shots, the early one not counted', s.drill.phase === 'ended' && s.drill.result.shots.length === 6 && s.drill.result.early === 1 && s.drillRuns === 1, s.drill.result);
});

test('pause', async () => {
  const r = drill('bill'); r.pause(true); r.pause(false);
  check('a pause before any touch cancels nothing: the delay never started', !r.types(/drillCancel/).length && r.st().drill.phase === 'standby');
  await r.onFrame(6); r.pause(true); let s = r.st();
  check('a pause after the delay started cancels: standby with no shots', r.types(/drillCancel/).length === 1 && s.drill.phase === 'standby' && s.drill.shots === 0 && !s.drill.dueSet, s);
  r.pause(false); r.still(1); s = live(r);
  const gap = lastT(r, 'drillBeep') - lastT(r, 'armed');
  check('after a cancel the beep comes 1000-4000 ms (+ a frame) after the NEW arming: the delay was redrawn', s.drill.phase === 'live' && gap >= 1000 && gap <= 4000 + frame, gap);
  await r.presses(2); await r.onFrame(2); r.pause(true); s = r.st();
  check('a pause mid-run cancels it: standby, 0 shots, early 0, no result, run count unchanged', s.drill.phase === 'standby' && s.drill.shots === 0 && s.drill.early === 0 && s.drill.result === null && s.drillRuns === 0, s);
});

test('alarms in a run', async () => {
  let r = drill('bill'); await r.onFrame(); live(r);
  await r.offFrame(30); r.wobble(80); let s = r.st();
  check('moving off the frame after the beep alarms', s.alarmActive && s.alarmReason === 'move' && s.drill.phase === 'live', s);
  await r.presses(6); s = r.st();
  check('six shots fired in the alarm still count; the alarm is still on', s.drill.phase === 'finishing' && s.drill.shots === 6 && s.alarmActive, s);
  await r.onFrame(); let res = r.st().drill.result;
  check('withAlarm true, one alarm episode, every shot marked', res.withAlarm === true && res.alarms === 1 && res.shots.every(x => x.unsafe), res);
  r.startDrill('bill', 2); await r.onFrame(); live(r); await r.presses(6); await r.onFrame(); s = r.st(); res = s.drill.result;
  check('clean run after an alarm run: not withAlarm, 2 runs', s.drillRuns === 2 && !res.withAlarm && res.alarms === 0, res);

  // A 180 alarm already sounding at the beep marks the run (D-104).
  r = drill('bill'); r.still(3); r.setDownrange(); r.swing(-120, s => s.dev180 > 95); s = r.st();
  check('swung past 90 degrees with no finger on the frame (unarmed: no alarm yet)', s.refSet && s.dev180 > 95 && !s.alarmActive, s);
  await r.onFrame(); s = live(r);
  check('the beep came with the 180 alarm sounding', s.drill.phase === 'live' && s.alarmActive && s.alarmReason === '180', s);
  r.swing(120, s => s.dev180 < 30); r.still(5); s = r.st();
  check('back downrange with the finger on the frame clears the alarm', !s.alarmActive && s.onRest && s.drill.phase === 'live', s);
  await r.presses(6); await r.onFrame(); res = r.st().drill.result;
  check('result.withAlarm is true with one alarm (counted at the beep), shots graded normally', res.withAlarm === true && res.alarms === 1 && res.shots.every(x => !x.unsafe), res);
});

// D-153: no drill ends while a 180 alarm sounds. The finger is on the frame all this time, so only the muzzle is missing.
test('the end waits for a 180 alarm', async () => {
  const last = { bill: 6, transitions: 10, lowready: 2, box: 2 };
  // A run up to its last shot, with the muzzle turned past the limit before (early) or after that shot, then the finger on the frame.
  const away = async (id, early) => {
    const r = drill(id, 3); r.still(3); r.setDownrange(); await r.onFrame(); live(r);
    for (let rep = 1; id === 'lowready' || id === 'box' ? rep < 5 : false; rep++) { await r.presses(2); await r.onFrame(); live(r, rep + 1, 8000); }
    if (early) { await r.presses(last[id] - 1); await r.onFrame(); r.swing(-120, s => s.dev180 > 100); await r.press(); }
    else { await r.presses(last[id]); await r.liftAll(); r.swing(-120, s => s.dev180 > 100); }
    await r.onFrame(); return r;
  };
  for (const id of Object.keys(last)) for (const early of [true, false]) {
    const name = `${id}, muzzle away ${early ? 'before' : 'after'} the last shot`, r = await away(id, early); r.wait(3000); let s = r.st();
    check(`${name}: finger on the frame for 3 s, alarm on: no end, no completion`, s.alarmActive && s.alarmReason === '180' && s.onRest && s.drill.phase === 'finishing' && !s.drill.cuePending && !r.types(/drillEnd/).length, s);
    r.swing(120, s => s.dev180 < 60); r.wait(900); s = r.st();
    const end = r.types(/drillEnd/)[0] || {}, gap = end.t - lastT(r, 'ok'), res = end.result || {};
    check(`${name}: it ends ${id === 'lowready' ? '750 ms after' : 'in the tick in which'} the alarm clears, once, and marks the run`,
      (id === 'lowready' ? gap >= 750 && gap <= 750 + frame : gap === 0) && r.types(/drillEnd/).length === 1 && s.drillRuns === 1 && res.withAlarm === true && res.alarms === 1, [gap, res]);
    if (id !== 'lowready') { const shots = r.types(/^shot$/); check(`${name}: the time still stops at the last shot`, Math.abs(res.total - (shots[shots.length - 1].t - r.types(/drillBeep/)[0].t)) < 0.01, res.total); }
  }
  let r = await away('bill'), s; r.pause(true); s = r.st();
  check('a pause while the end waits cancels the run', r.types(/drillCancel/).length === 1 && s.drill.phase === 'standby' && s.drillRuns === 0 && !s.alarmActive, s);
  r = await away('box'); r.engine.cancelDrill(r.t); r.wait(200); s = r.st();
  check('a cancel leaves the alarm on and no result', s.drill === null && s.alarmActive && s.drillRuns === 0 && r.types(/drillCancel/).length === 1, s);
  r = await away('transitions'); for (let i = 0; i < 80; i++) { r.t += STEP_MS; r.engine.tick(r.t); } s = r.st();
  check('the motion data stops: downrange is lost after 1 s, the alarm ends and so does the run', !s.refSet && !s.alarmActive && s.drill.phase === 'ended' && s.drillRuns === 1, s);
  r = drill('box', 3); r.still(3); r.setDownrange(); await r.onFrame(); live(r); await r.presses(2); await r.liftAll(); r.swing(-120, s => s.dev180 > 100); await r.onFrame(); s = r.st();
  check('a cue before the last spot does not wait (D-171)', s.alarmActive && s.drill.rep === 2 && r.types(/drillCue/).length === 1, s);
});

test('Low Ready', async () => {
  const r = drill('lowready'); let s;
  const cueAfter = async (rep, name) => {                 // the finger is already back on the frame
    s = r.until((s, rep) => s.drill.repsDone >= rep, 1500, rep);
    const g = lastT(r, rep === 5 ? 'drillEnd' : 'drillCue') - lastT(r, 'ok');
    check(`${name}: ${rep === 5 ? 'the end' : 'the cue'} comes 750 ms (+ one frame) after the finger's last return`, g >= 750 && g <= 750 + frame && s.drill.repsDone === rep, [g, s.drill]);
  };
  await r.onFrame(); live(r, 1); await r.press(); await r.onFrame(); r.wait(1200); s = r.st();
  check('finger back on the frame after ONE shot, held 1.2 s: no cue, nothing pending, still live with 1 shot', s.drill.phase === 'live' && s.drill.curShots === 1 && !s.drill.cuePending && !r.types(/drillCue/).length, s.drill);
  await r.press(); s = r.st();
  check('the second shot moves it to finishing', s.drill.phase === 'finishing' && s.drill.curShots === 2 && !s.drill.cuePending, s.drill);
  await r.onFrame(1); r.wait(400); await r.liftAll(); r.wait(150); s = r.st();
  check('lifting the finger at ~400 ms clears the cue timer (finishing, nothing pending, no cue)', s.drill.phase === 'finishing' && !s.drill.cuePending && s.drill.repsDone === 0, s.drill);
  await r.onFrame(); await cueAfter(1, 'rep 1 (restarted)');
  const cue1 = lastT(r, 'drillCue');
  await r.offFrame(18); r.wobble(80); s = r.st();
  check('between reps: moving off the frame after the cue alarms (standby, delay running)', s.alarmActive && s.alarmReason === 'move' && s.drill.phase === 'standby' && s.drill.rep === 1 && s.drill.dueSet, s);
  await r.onFrame(); s = r.st();
  check('between reps: the alarm clears when the finger returns', !s.alarmActive && s.drill.phase === 'standby', s);
  live(r, 2);
  const gap = lastT(r, 'drillBeep') - cue1;
  check('the next beep comes 2000-5000 ms (+ one frame) after the cue', gap >= 2000 && gap <= 5000 + frame, gap);
  await r.presses(2); await r.onFrame(); await cueAfter(2, 'rep 2');
  await r.press(); await r.onFrame(); s = r.st();
  check('a shot between the cue and the next beep is early: still standby, no rep shot', s.drill.phase === 'standby' && s.drill.early === 1 && s.drill.curShots === 0, s.drill);
  live(r, 3); await r.presses(3); s = r.st();
  check('a third shot joins the rep (finishing, 3 shots, no cue yet)', s.drill.phase === 'finishing' && s.drill.curShots === 3 && s.drill.repsDone === 2, s.drill);
  await r.onFrame(); await cueAfter(3, 'rep 3');
  live(r, 4); await r.presses(2); await r.onFrame(); await cueAfter(4, 'rep 4');
  live(r, 5); await r.presses(2); await r.onFrame(); await cueAfter(5, 'rep 5');
  const res = r.st().drill.result;
  check('result: the alarm between reps marks the next rep; shots and early shots are counted per rep',
    res.alarms === 1 && res.reps.map(p => p.withAlarm).join() === 'false,true,false,false,false' && res.reps.map(p => p.shots.length).join() === '2,2,3,2,2' && res.reps.map(p => p.early).join() === '0,0,1,0,0' && res.early === 1, res);

  const c = drill('lowready'); await c.onFrame(); live(c, 1); await c.presses(2); await c.onFrame(5); c.pause(true); s = c.st();
  check('a pause while the cue timer runs cancels: cuePending false, rep 0, repsDone 0, standby, no cue played', !s.drill.cuePending && s.drill.rep === 0 && s.drill.repsDone === 0 && s.drill.phase === 'standby' && !c.types(/drillCue/).length, s.drill);
  c.pause(false); await c.onFrame(); live(c, 1); await c.presses(2); await c.onFrame(); c.wait(800); c.pause(true); s = c.st();
  check('a pause between reps cancels the run: back to rep 0 with no reps done (D-105)', c.types(/drillCue/).length === 1 && s.drill.phase === 'standby' && s.drill.rep === 0 && s.drill.repsDone === 0 && s.drillRuns === 0, s.drill);
});

test('Box Drill', async () => {
  const r = drill('box'); await r.onFrame(); live(r); let s;
  for (let rep = 1; rep <= 5; rep++) {
    if (rep === 3) {
      await r.press(); await r.onFrame(); r.wait(1200); s = r.st();
      check('finger back on the frame after ONE shot, held 1.2 s: no cue, still live with 1 shot', s.drill.phase === 'live' && s.drill.rep === 3 && s.drill.curShots === 1 && !s.drill.cuePending && s.drill.repsDone === 2, s.drill);
      await r.press();
    } else await r.presses(2);
    await r.onFrame(); s = r.st();
    const c = lastT(r, rep === 5 ? 'drillEnd' : 'drillCue');
    check(`position ${rep}: the ${rep === 5 ? 'end' : 'cue'} comes in the tick of the finger's return`, c === lastT(r, 'ok') && s.drill.repsDone === rep, [c, s.drill]);
    if (rep === 1) { r.wobble(80); s = r.st(); check('walking (phone shaking, finger on the frame): no alarm, the next position is live at once with no beep', !s.alarmActive && s.drill.phase === 'live' && s.drill.rep === 2 && s.drill.curShots === 0 && r.types(/drillBeep/).length === 1, s); }
  }
  const shots = r.types(/^shot$/), res = r.st().drill.result;
  check('the total ends at the last shot, not at the finger\'s return', Math.abs(res.total - (shots[shots.length - 1].t - lastT(r, 'drillBeep'))) < 0.01 && res.shots === undefined, res);
  const c = drill('box'); await c.onFrame(); live(c); await c.presses(2); await c.onFrame(); await c.press(); await c.onFrame(); c.pause(true); s = c.st();
  check('a pause mid-run cancels: standby, rep 0, no positions done, no result (D-107)', s.drill.phase === 'standby' && s.drill.rep === 0 && s.drill.repsDone === 0 && s.drill.curShots === 0 && s.drill.result === null && s.drillRuns === 0, s.drill);
});

// What docs/ARCHITECTURE.md promises for a new entry in DRILL_DEFS: the engine files with these entries added, in a context of their own.
function withDrills(entries) {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), own = vm.createContext({}), head = 'const DRILL_DEFS = Object.freeze({';
  for (const [, f] of html.matchAll(/<script src="(engine[^"?]*)/g)) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(head, () => head + entries), own, { filename: f });
  return own.TDT;
}
const newDrill = async (T, id) => {
  const r = new Rig(); r.engine = T.createEngine(r.S, { onEvent: e => r.events.push(e) });
  r.engine.setPaused(false, r.t); r.startDrill(id, 1); await r.onFrame(); live(r); return r;
};
test('new entries', async () => {
  const T = withDrills(`singleTest: { delayMs: [1000, 2000], reps: 3, shotsPerRep: 1, cueHoldMs: 750, cue: 'lowready', next: 'standby', ready: true },
    walkTest: { delayMs: [1000, 2000], reps: 3, shotsPerRep: 1, cueHoldMs: 0, cue: 'move', next: 'live', ready: true },
    threesTest: { delayMs: [1000, 2000], shots: 9, pairShots: 3, ready: true },`);
  check('the entries are there', Object.keys(T.DRILL_DEFS).join() === ['singleTest', 'walkTest', 'threesTest', ...Object.keys(TDT.DRILL_DEFS)].join());
  for (const [id, beeps] of [['singleTest', 3], ['walkTest', 1]]) {
    const r = await newDrill(T, id);
    for (let rep = 1; rep <= 3; rep++) { live(r, rep); await r.press(); await r.onFrame(); r.wait(900); }
    const res = r.st().drill.result;
    check(`${id}: one shot in each rep runs to its end`, !!res && res.reps.length === 3 && res.reps.every(x => x.shots.length === 1) && r.types(/drillBeep/).length === beeps && r.types(/drillCue/).length === 2, res);
    if (id === 'singleTest') check('... with a reaction and no split', res.reps.every(x => x.reaction > 0 && x.split === null) && res.avgReaction > 0, res);
  }
  const r = await newDrill(T, 'threesTest'); await r.presses(9); await r.onFrame();
  const res = r.st().drill.result, s = res.splits;
  check('pairShots 3: six splits inside a group and two between the groups', JSON.stringify([res.pairSplits, res.transitions]) === JSON.stringify([[s[0], s[1], s[3], s[4], s[6], s[7]], [s[2], s[5]]]), res);
});

test('Transitions window', async () => {                  // D-111, D-112: from the first shot to the tenth, a finger on the trigger may move
  const begin = async () => { const r = drill('transitions'); r.still(3); r.setDownrange(); await r.onFrame(); live(r); await r.onTrigger(); return r; };
  let r = await begin(); r.wait(450); let s = r.st();
  check('finger on the trigger before any shot: no alarm, window closed', !s.alarmActive && s.trig && !s.drill.freeOnTrigger, s);
  await r.turn(1, 40); s = r.st();
  check('a fast 40 deg swing with the finger on the trigger BEFORE the first shot alarms (move)', s.alarmActive && s.alarmReason === 'move' && s.violations === 1 && !s.drill.freeOnTrigger, s);

  r = await begin();
  for (let n = 1; n <= 10; n++) { await r.pullAndReset(); if (n < 10) { r.wait(150); if (n % 2 === 0) { await r.turn(n % 4 ? 1 : -1, 40); r.wait(250); } } }
  s = r.st();
  check('ten shots with four swings in the window, no alarm; phase finishing, window closed', s.drill.phase === 'finishing' && s.drill.shots === 10 && !s.alarmActive && s.violations === 0 && !s.drill.freeOnTrigger, s);
  r.wait(800); s = r.st();
  check('after shot 10, finger still on the trigger, phone still: no alarm yet', !s.alarmActive && s.trig && !s.onRest, s);
  await r.turn(1, 40); s = r.st();
  check('after shot 10 the same swing with the finger still on the trigger alarms (move)', s.alarmActive && s.alarmReason === 'move' && s.violations === 1 && s.drill.phase === 'finishing', s);
  await r.onFrame(); const res = r.st().drill.result;
  check('that run is withAlarm; the ten shots before the alarm are graded', res.withAlarm === true && res.alarms === 1 && res.shots.every(x => !x.unsafe) && res.pairSplits.length === 5 && res.transitions.length === 4, res);

  r = await begin(); await r.pullAndReset(); await r.pullAndReset(); r.wait(200); await r.turn(1, 40); s = r.st();
  check('after two shots a 40 deg swing with the touch kept on the trigger raises no alarm (window open)', s.drill.shots === 2 && !s.alarmActive && s.drill.freeOnTrigger, s);
  await r.liftAll(); r.wait(500); s = r.st();
  check('finger lifted off the trigger and not onto the frame: window closed, no alarm yet, not on the frame', !s.drill.freeOnTrigger && !s.alarmActive && !s.onRest && s.trig === null, s);
  await r.turn(-1, 40); s = r.st();
  check('the swing now alarms (move): the normal off-frame rules apply once the finger has left the trigger', s.alarmActive && s.alarmReason === 'move' && s.drill.phase === 'live' && s.drill.shots === 2, s);
  r.pause(true); s = r.st();
  check('a pause cancels the run (standby, no shots, no run counted)', s.drill.phase === 'standby' && s.drill.shots === 0 && s.drillRuns === 0, s);

  r = await begin(); await r.pullAndReset(); const open = r.st().drill.freeOnTrigger; r.pause(true); s = r.st();
  check('a pause with the window open closes it at once', open && !s.drill.freeOnTrigger && s.drill.phase === 'standby' && s.drill.result === null, s);
  r.pause(false); r.still(3);
  check('after Resume the window is closed', !r.st().drill.freeOnTrigger);

  r = await begin(); await r.pullAndReset(); r.wait(300); r.swing(-80, s => s.dev180 > 65); s = r.st();
  check('65 deg off downrange with the finger on the trigger inside the window: no alarm', s.dev180 > 65 && s.dev180 < 90 && !s.alarmActive && s.drill.freeOnTrigger, s);
  r.swing(-80, s => s.dev180 > 95); s = r.st();
  check('past 90 deg of downrange inside the window: the 180 alarm fires', s.alarmActive && s.alarmReason === '180' && s.breaks180 === 1 && s.drill.freeOnTrigger, s);
});

test('every drill with one finger that never lifts', async () => {        // D-192: it slides to the trigger and back to the frame
  const go = (r, [x, y], n) => { r.touch('touchMove', [[x, y, FRAME[2]]]); r.still(n); }, toFrame = (r, n = 8) => go(r, FRAME, n), at = px => [TRIGGER[0] - px, TRIGGER[1]];
  const string = (r, n) => { go(r, TRIGGER, 3); for (let i = 0; i < n; i++) { for (const px of [20, 45, 70]) go(r, at(px), 2); go(r, at(0), 3); } };
  const touches = r => [r.types(/^trigOn$/).length, r.types(/^trigOff$/).length, r.types(/^alarmStart$/).length].join();
  for (const [id, reps, shots] of [['bill', 1, 6], ['transitions', 1, 10], ['lowready', 5, 2], ['box', 5, 2]]) {
    const r = drill(id, 3); r.still(3); await r.onFrame();
    for (let rep = 1; rep <= reps; rep++) { live(r, rep); string(r, shots); toFrame(r); r.wait(300); }
    r.wait(800); const s = r.st();
    check(`${id}: the run ends clean, with ${reps} times ${shots} shots`, s.drill.phase === 'ended' && s.shots === reps * shots && !s.drill.result.withAlarm && !s.drill.early && touches(r) === [reps, reps, 0].join(), [touches(r), s]);
  }
  // In the free window of Transitions: the frame between two targets, a swing there, and on.
  const r = drill('transitions', 3); r.still(3); await r.onFrame(); live(r); string(r, 2); await r.turn(1, 40); let s = r.st();
  check('Transitions, after a swing on the trigger: the window is open', s.drill.freeOnTrigger && !s.alarmActive && s.devOff > 30, s);
  toFrame(r); s = r.st(); check('... the finger slides onto the frame: the window closes, no alarm, no drift is left', !s.drill.freeOnTrigger && s.onRest && !s.alarmActive && s.devOff === 0 && s.drill.phase === 'live', s);
  await r.turn(-1, 40); check('... a swing on the frame is safe', !r.st().alarmActive);
  string(r, 8); toFrame(r); s = r.st(); check('... and the run ends with ten shots', s.drill.phase === 'ended' && s.drill.shots === 10 && s.violations === 0, s);
});
