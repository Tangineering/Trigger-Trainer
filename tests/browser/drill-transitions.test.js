// Transitions on the page: ten shots in five pairs, the drill line, the results. Rules of the window: tests/engine/drills.test.js.
const { test, check, at } = require('../lib/page.js');
const FRAME_MS = 17, secs = ms => (ms / 1000).toFixed(2) + ' s', BEST = 'Best clean total this session', FIRST = 'Transitions · finger on the frame, wait for the beep';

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
  check(`after Start the run is in standby: no shots, window closed, line "${FIRST}"`, d.drill.id === 'transitions' && d.drill.phase === 'standby' && d.drill.shots === 0 && !d.drill.freeOnTrigger && d.drillRuns === 0 && await p.drillLine() === FIRST, d.drill);
  await p.onFrame(1); d = await p.live(); let o = await p.seen(); const g = o.at('beep') - o.at('rest');
  check('the beep came 2000-5000 ms (+ one frame) after the finger came onto the frame', g >= 2000 - FRAME_MS && g <= 5000 + FRAME_MS, g);
  check('at the beep the line says "Go — two at the first target", live, no shots, window closed', d.drill.phase === 'live' && d.drill.shots === 0 && !d.drill.freeOnTrigger && await p.drillLine() === 'Go — two at the first target', await p.drillLine());
  const looks = [];
  await tenShots(p, async (n, swung) => {
    const s = await p.st(), want = n % 2 ? `Target ${(n + 1) / 2} · fire again` : 'Next target · finger may stay on the trigger';
    if (n < 10) looks.push([n, !!swung, s.drill.shots === n && s.drill.freeOnTrigger && !s.alarmActive && await p.drillLine() === want]);
  });
  check('shots 1-9: each drill line matches (Target n · fire again after an odd shot, Next target after an even one), the window stays open, and the four swings raise no alarm', looks.length === 13 && looks.every(l => l[2]), looks);
  d = await p.st(); o = await p.seen();
  check('after shot 10 the phase is finishing, the window is closed, no alarm, line "Finger back on the frame", no results yet', d.drill.phase === 'finishing' && d.drill.shots === 10 && !d.drill.freeOnTrigger && !d.alarmActive && !d.drillResOpen && await p.drillLine() === 'Finger back on the frame', d.drill);
  check('over the whole run the observer saw the window open, and no alarm on any frame', o.freeFrames > 100 && o.alarmFrames === 0, [o.freeFrames, o.alarmFrames]);
  await p.onFrame(4); d = await p.st(); o = await p.seen();
  const rows = await p.rows(), res = d.drill.result, n = o.all('shot').map(e => e.n), nums = k => rows.of(k).replace(/ s$/, '').split(' · ').map(Number);
  check('finger back on the frame ends the run: results open, 1 run, engine paused, phase ended', d.drillResOpen && d.drillRuns === 1 && d.paused && d.drill.phase === 'ended', d);
  check('results title says Transitions', /Transitions/.test(await p.text(at.results.title)));
  check('results rows in order: First shot, Pairs, Transitions, Average transition, Total, Shots, Best clean total this session (no With alarm, no Early)', rows.map(r => r[0]).join('|') === ['First shot', 'Pairs', 'Transitions', 'Average transition', 'Total', 'Shots', BEST].join('|'), rows);
  const pairs = [0, 2, 4, 6, 8].map(i => n[i + 1] - n[i]), moves = [1, 3, 5, 7].map(i => n[i + 1] - n[i]), close = (a, b, tol) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) <= tol);
  check('five pair splits and four transitions match the observed frames, and the shown rows match the result', n.length === 10 && close(res.pairSplits, pairs, FRAME_MS) && close(res.transitions, moves, FRAME_MS) && close(nums('Pairs').map(x => x * 1000), res.pairSplits, 6) && close(nums('Transitions').map(x => x * 1000), res.transitions, 6), [res, pairs, moves, rows]);
  const mean = res.transitions.reduce((a, b) => a + b, 0) / 4;
  check('Average transition is the mean of the four and is shown', Math.abs(res.avgTransition - mean) < 0.01 && rows.of('Average transition') === secs(res.avgTransition), rows);
  check('First shot and Total match the observed frames; Total ends at shot 10', Math.abs(res.first - (n[0] - o.at('beep'))) <= FRAME_MS && Math.abs(res.total - (n[9] - o.at('beep'))) <= FRAME_MS && rows.of('First shot') === secs(res.first) && rows.of('Total') === secs(res.total), [res, rows]);
  const grades = rows.of('Shots').split(' · ');
  check('the Shots row lists ten grades (no "alarm"), and the clean run has no early shot, no alarm, and is not withAlarm', grades.length === 10 && grades.every(g => g && g !== 'alarm') && res.early === 0 && res.alarms === 0 && !res.withAlarm && res.shots.length === 10 && res.splits.length === 9, rows);
  check('Best clean total this session equals this run (the first clean run)', rows.of(BEST) === secs(res.total), rows);
  const known = [FIRST, 'Go — two at the first target', ...[1, 2, 3, 4, 5].map(t => `Target ${t} · fire again`), 'Next target · finger may stay on the trigger', 'Finger back on the frame'];
  check('the drill line showed every text of D-112 k and no other', known.every(x => o.lines.includes(x)) && o.lines.every(x => known.includes(x) || x === 'Done'), o.lines);
  for (const to of ['landscape', 'portrait']) {
    await p.turnPhone(to); const r = [await p.reach(at.results.again), await p.reach(at.results.change)], width = p.page.viewportSize().width;
    const cells = await p.page.$$eval(at.results.cells, (els, w) => els.every(e => { const b = e.getBoundingClientRect(); return b.right <= w + 0.5 && b.left >= -0.5; }), width);
    check(`Again and Change drill are inside the viewport on the results, ${to}; all cells inside, no horizontal overflow`, r.every(x => x === true) && cells && !(await p.overflowsSideways(at.results.ov)), r);
    await p.shoot('wq-030', 'results-' + to);
  }
  await p.turnPhone('landscape');

  await p.again(); d = await p.st();
  check('Again hides the results and starts a new run in standby; the run count stays 1', !d.drillResOpen && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drillRuns === 1 && d.running && await p.drillLine() === FIRST, d.drill);
  await p.onFrame(1); await p.live(); await tenShots(p); await p.wait(800); await p.turn(1, 40); d = await p.st();
  check('after shot 10 the same fast 40 deg swing with the finger still on the trigger alarms (move)', d.alarmActive && d.alarmReason === 'move' && d.violations === 1 && d.drill.phase === 'finishing', d);
  await p.onFrame(5); d = await p.st(); const rows2 = await p.rows(), res2 = d.drill.result;
  check('finger to the frame: the alarm clears and the results open (2 runs); that run is With alarm (1 alarm)', !d.alarmActive && d.drillResOpen && d.drillRuns === 2 && res2.withAlarm && res2.alarms === 1 && /^1 alarm /.test(rows2.of('With alarm')), rows2);
  check('Best clean total is still that of the clean run; the ten shots before the alarm are graded', rows2.of(BEST) === secs(res.total) && !rows2.of('Shots').includes('alarm') && res2.pairSplits.length === 5 && res2.transitions.length === 4, rows2);

  await p.changeDrill(); d = await p.st();
  check('Change drill: trainer stopped, start screen shown, results closed, drill is null; the stored choice stays Transitions', !d.running && d.drill === null && !d.drillResOpen && await p.shown(at.start.ov) && await p.stored('tdt.drill') === 'transitions', d);
  await p.start(); d = await p.st();
  check('Start again: a fresh Transitions run in standby, no shots', d.drill && d.drill.id === 'transitions' && d.drill.phase === 'standby' && d.drill.shots === 0, d.drill);
});

test('cancel with the window open', { drill: 'transitions' }, async p => {
  await p.start(); await p.onFrame(1); await p.live(); await p.onTrigger(); await p.wait(450); await p.turn(1, 40); let d = await p.st();
  check('a fast 40 deg swing with the finger on the trigger BEFORE the first shot alarms (move)', d.alarmActive && d.alarmReason === 'move' && d.violations === 1 && !d.drill.freeOnTrigger && d.drill.shots === 0, d);
  await p.onFrame(); d = await p.st();
  check('the finger back on the frame clears that alarm (the run stays live)', !d.alarmActive && d.onRest && d.drill.phase === 'live', d);
  await p.onTrigger(); await p.pullAndReset(); d = await p.st(); const open = d.drill.freeOnTrigger;
  await p.liftAll(); await p.openSettings(); d = await p.st();
  check('gear in a live run cancels it: paused, standby, no shots, no result, no run counted, results not open, window closed', open && d.paused && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drill.result === null && d.drillRuns === 0 && !d.drillResOpen && !d.drill.freeOnTrigger, d);
  await p.resume();
  check('after Resume the window is closed and the line says Cancelled and to restart', !(await p.st()).drill.freeOnTrigger && /^Cancelled/.test(await p.drillLine()) && /restart/i.test(await p.drillLine()), await p.drillLine());
});
