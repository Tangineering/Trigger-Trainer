// Transitions on the page: ten shots in five pairs, the command, the results. Rules of the window: tests/engine/drills.test.js.
const { test, check, at } = require('../lib/page.js');
const FRAME_MS = 17, secs = ms => (ms / 1000).toFixed(2) + ' s', BEST = 'Best total this session', FIRST = 'FINGER ON THE FRAME | 5 Transitions, Muzzle low';

// Ten shots with the finger kept on the trigger and a fast 40 deg swing after each pair.
async function tenShots(p, each) {
  await p.onTrigger();
  for (let n = 1; n <= 10; n++) {
    await p.pullAndReset(); if (each) await each(n);
    if (n < 10) { await p.wait(150); if (n % 2 === 0) { await p.turn(n % 4 ? 1 : -1, 40); if (each) await each(n, true); await p.wait(250); } }
  }
  await p.still(4);
}

test('two runs', { drill: 'transitions' }, async p => {
  await p.start(); await p.observe(); let d = await p.st();
  check(`after Start the run is in standby: no shots, window closed, "${FIRST}"`, d.drill.id === 'transitions' && d.drill.phase === 'standby' && d.drill.shots === 0 && !d.drill.freeOnTrigger && d.drillRuns === 0 && await p.sign() === FIRST, d.drill);
  await p.onFrame(1); d = await p.live(); let o = await p.seen(); const g = o.at('beep') - o.at('rest');
  check('the beep came 2000-5000 ms (+ one frame) after the finger came onto the frame', g >= 2000 - FRAME_MS && g <= 5000 + FRAME_MS, g);
  check('at the beep: RAISE, FIRE TWO, live, no shots, window closed', d.drill.phase === 'live' && d.drill.shots === 0 && !d.drill.freeOnTrigger && await p.sign() === 'RAISE, FIRE TWO | 0 of 10 shots, Pair 1 of 5', await p.sign());
  const looks = [];
  await tenShots(p, async (n, swung) => {
    const s = await p.st(), want = `${n % 2 ? 'PRESS AGAIN' : 'NEXT TARGET'} | ${n} of 10 shots, Pair ${Math.floor(n / 2) + 1} of 5`;
    if (n < 10) looks.push([n, !!swung, s.drill.shots === n && s.drill.freeOnTrigger && !s.alarmActive && await p.sign() === want]);
  });
  check('shots 1-9: PRESS AGAIN after an odd shot, NEXT TARGET after an even one, the window stays open, and the four swings raise no alarm', looks.length === 13 && looks.every(l => l[2]), looks);
  d = await p.st(); o = await p.seen();
  check('after shot 10 the phase is finishing, the window is closed, no alarm, FINGER ON THE FRAME, no results yet', d.drill.phase === 'finishing' && d.drill.shots === 10 && !d.drill.freeOnTrigger && !d.alarmActive && !d.drillResOpen && await p.sign() === 'FINGER ON THE FRAME | 10 of 10 shots, Pair 5 of 5', d.drill);
  check('over the whole run the observer saw the window open, and no alarm on any frame', o.freeFrames > 100 && o.alarmFrames === 0, [o.freeFrames, o.alarmFrames]);
  await p.onFrame(4); d = await p.st(); o = await p.seen();
  const rows = await p.rows(), marks = await p.marks(), res = d.drill.result, n = o.all('shot').map(e => e.n), nums = k => marks.map(m => m.lines[k]).filter(Boolean).map(x => +x.match(/\d+\.\d\d/)[0]);
  check('finger back on the frame ends the run: results open, 1 run, engine paused, phase ended', d.drillResOpen && d.drillRuns === 1 && d.paused && d.drill.phase === 'ended', d);
  check('results title says Transitions', /Transitions/.test(await p.text(at.results.title)));
  check('a mark for each pair; Details in order: first shot, average transition, total, best, grades, early shots, alarms', marks.map(m => m.label).join() === 'Pair 1,Pair 2,Pair 3,Pair 4,Pair 5' && rows.map(r => r[0]).join('|') === ['First shot', 'Average transition', 'Total', BEST, 'Clean', 'Moved', 'Jerked', 'Shots before the beep', 'Alarms'].join('|'), [marks, rows]);
  const pairs = [0, 2, 4, 6, 8].map(i => n[i + 1] - n[i]), moves = [1, 3, 5, 7].map(i => n[i + 1] - n[i]), close = (a, b, tol) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= tol);
  check('five pair splits and four transitions match the observed frames, and the shown rows match the result', n.length === 10 && close(res.pairSplits, pairs, FRAME_MS) && close(res.transitions, moves, FRAME_MS) && close(nums(0).map(x => x * 1000), res.pairSplits, 6) && close(nums(1).map(x => x * 1000), res.transitions, 6), [res, pairs, moves, rows]);
  const mean = res.transitions.reduce((a, b) => a + b, 0) / 4;
  check('Average transition is the mean of the four and is shown', Math.abs(res.avgTransition - mean) < 0.01 && rows.of('Average transition') === secs(res.avgTransition), rows);
  check('First shot and Total match the observed frames; Total ends at shot 10', Math.abs(res.first - (n[0] - o.at('beep'))) <= FRAME_MS && Math.abs(res.total - (n[9] - o.at('beep'))) <= FRAME_MS && rows.of('First shot') === secs(res.first) && rows.of('Total') === secs(res.total), [res, rows]);
  check('ten graded shots, and the clean run has no early shot, no alarm, and is not withAlarm', +rows.of('Clean') + +rows.of('Moved') + +rows.of('Jerked') === 10 && marks.every(m => ['ok', 'miss'].includes(m.state)) && rows.of('Alarms') === '0' && res.early === 0 && res.alarms === 0 && !res.withAlarm && res.shots.length === 10 && res.splits.length === 9, rows);
  check('Best total this session equals this run (the first clean run)', rows.of(BEST) === secs(res.total), rows);
  const known = ['WAIT FOR THE BEEP', 'RAISE, FIRE TWO', 'PRESS STRAIGHT BACK', ...Array(4).fill(['PRESS AGAIN', 'NEXT TARGET']).flat(), 'PRESS AGAIN', 'FINGER ON THE FRAME'];
  check('the commands of the whole run, in order', o.signs.slice(0, known.length).join() === known.join(), o.signs);
  for (const to of ['landscape', 'portrait']) {
    await p.turnPhone(to); const r = [await p.reach(at.results.restart), await p.reach(at.results.change), await p.reach(at.results.finish), await p.reach(at.results.details)], width = p.page.viewportSize().width;
    const cells = await p.page.$$eval(at.results.mark, (els, w) => els.every(e => { const b = e.getBoundingClientRect(); return b.right <= w + 0.5 && b.left >= -0.5; }), width);
    check(`the four buttons are inside the viewport on the results, ${to}; all cells inside, no horizontal overflow`, r.every(x => x === true) && cells && !(await p.overflowsSideways(at.results.ov)), r);
  }
  await p.turnPhone('landscape');

  await p.restart(); d = await p.st();
  check('Restart hides the results and starts a new run in standby; the run count stays 1', !d.drillResOpen && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drillRuns === 1 && d.running && await p.sign() === FIRST, d.drill);
  await p.onFrame(1); await p.live(); await tenShots(p); await p.wait(800); await p.turn(1, 40); d = await p.st();
  check('after shot 10 the same fast 40 deg swing with the finger still on the trigger alarms (move)', d.alarmActive && d.alarmReason === 'move' && d.violations === 1 && d.drill.phase === 'finishing', d);
  await p.onFrame(5); d = await p.st(); const rows2 = await p.rows(), res2 = d.drill.result;
  check('finger to the frame: the alarm clears and the results open (2 runs); that run has 1 alarm', !d.alarmActive && d.drillResOpen && d.drillRuns === 2 && res2.withAlarm && res2.alarms === 1 && rows2.of('Alarms') === '1', rows2);
  check('The best total is still that of the clean run; the ten shots before the alarm are graded', rows2.of(BEST) === secs(res.total) && !rows2.of('Shots in an alarm') && res2.pairSplits.length === 5 && res2.transitions.length === 4, rows2);

  await p.changeDrill(); d = await p.st();
  check('Change drill opens the drill list with this drill marked; the session goes on', await p.shown(at.picker.ov) && await p.highlighted() === 'transitions' && d.running && d.paused && !d.drillResOpen, d);
  await p.tap(at.picker.run('transitions')); d = await p.st();
  check('a tap on the same drill: a fresh Transitions run in standby, no shots', d.drill && d.drill.id === 'transitions' && d.drill.phase === 'standby' && d.drill.shots === 0, d.drill);
});

test('cancel with the window open', { drill: 'transitions' }, async p => {
  await p.start(); await p.onFrame(1); await p.live(); await p.onTrigger(); await p.wait(450); await p.turn(1, 40); let d = await p.st();
  check('a fast 40 deg swing with the finger on the trigger BEFORE the first shot alarms (move)', d.alarmActive && d.alarmReason === 'move' && d.violations === 1 && !d.drill.freeOnTrigger && d.drill.shots === 0, d);
  await p.onFrame(); d = await p.st();
  check('the finger back on the frame clears that alarm (the run stays live)', !d.alarmActive && d.onRest && d.drill.phase === 'live', d);
  await p.onTrigger(); await p.pullAndReset(); d = await p.st(); const open = d.drill.freeOnTrigger;
  await p.liftAll(); await p.openSettings(); d = await p.st();
  check('Pause in a live run cancels it: paused, standby, no shots, no result, no run counted, results not open, window closed', open && d.paused && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drill.result === null && d.drillRuns === 0 && !d.drillResOpen && !d.drill.freeOnTrigger, d);
  await p.resume();
  check('after Restart the window is closed and a new run waits', !(await p.st()).drill.freeOnTrigger && !/Cancelled/.test(await p.sign()), await p.sign());
});
