// Bill Drill on the page: the command, the results, Restart, Change drill and the cancel note. Rules: tests/engine/drills.test.js.
const { test, check, at } = require('../lib/page.js');
const secs = ms => (ms / 1000).toFixed(2) + ' s';
const FRAME_MS = 17;                                      // a time that the page shows is one frame old at most

test('a clean run', { drill: 'bill' }, async p => {
  await p.start(); await p.observe();
  let d = await p.st();
  check('after Start the drill is in standby with no shots', d.drill && d.drill.id === 'bill' && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drillRuns === 0, d);
  const wait = await p.sign();
  check('the command asks for the finger, the text for downrange', wait === 'FINGER ON THE FRAME | Point at the targets, then tap:', wait);
  await p.wait(1300); d = await p.st();
  check('1.3 s with no finger on the frame: still standby, no beep, not armed (the delay has not started)', d.drill.phase === 'standby' && !d.armed && !d.drill.dueSet, d);
  await p.onFrame(1); d = await p.live();
  let o = await p.seen(); const gap = o.at('beep') - o.at('rest');
  check('beep 1000-4000 ms (+ one frame) after THAT arming (first touch, after the 1.3 s wait), from page timestamps', d.drill.phase === 'live' && gap >= 1000 - FRAME_MS && gap <= 4000 + FRAME_MS, gap);
  check('FIRE SIX at the beep', await p.sign() === 'FIRE SIX | 0 of 6 shots', await p.sign());
  for (let i = 1; i <= 6; i++) {
    await p.press(); d = await p.st();
    if (i < 6) check(`after press ${i} the drill has ${i} shot${i > 1 ? 's' : ''} and is live`, d.drill.phase === 'live' && d.drill.shots === i, d);
  }
  check('after the sixth shot the phase is finishing, no results yet', d.drill.phase === 'finishing' && d.drill.shots === 6 && !d.drillResOpen && !d.alarmActive, d);
  check('the command asks for the finger back on the frame', await p.sign() === 'FINGER ON THE FRAME | 6 of 6 shots', await p.sign());
  await p.onFrame(4); d = await p.st();
  check('finger back on the frame ends the run: results open, 1 run, engine paused', d.drillResOpen && d.drillRuns === 1 && d.paused && d.drill.phase === 'ended', d);
  const rows = await p.rows(), marks = await p.marks(), res = d.drill.result;
  check('Details have First shot, Splits and Total with 2-decimal seconds', /^\d+\.\d\d s$/.test(rows.of('First shot')) && /^\d*\.\d\d( · \d*\.\d\d){4} s$/.test(rows.of('Splits')) && /^\d+\.\d\d s$/.test(rows.of('Total')), rows);
  check('... and no alarm, no shot in an alarm, no shot before the beep', rows.of('Alarms') === '0' && rows.of('Shots before the beep') === '0' && !rows.of('Shots in an alarm'), rows);
  check('six marks with the first shot and the splits, all clean', marks.map(m => m.label).join() === '1,2,3,4,5,6' && marks.every(m => m.state === 'ok') && marks[0].lines.join() === secs(res.first) && res.splits.every((x, i) => marks[i + 1].lines.join() === '+' + secs(x)), marks);
  check('the verdict is all six and the total', await p.text(at.results.verdict) === '6 of 6 clean' && await p.text(at.results.second) === secs(res.total), await p.text(at.results.ov));
  o = await p.seen(); const shots = o.all('shot').map(e => e.n), beep = o.at('beep');
  check('first shot, splits and total are within one frame of the frames that showed them', shots.length === 6 && res.splits.length === 5 && res.shots.length === 6 &&
    Math.abs(res.first - (shots[0] - beep)) <= FRAME_MS && Math.abs(res.total - (shots[5] - beep)) <= FRAME_MS && res.splits.every((x, i) => Math.abs(x - (shots[i + 1] - shots[i])) <= FRAME_MS), [res, shots, beep]);
  check('the shown First shot / Total match the result in seconds', rows.of('First shot') === secs(res.first) && rows.of('Total') === secs(res.total), rows);
  check('the clean run has no early shot and is not marked with an alarm', res.first > 0 && res.early === 0 && res.withAlarm === false && res.alarms === 0, res);
  check('Best total this session equals this run (first clean run)', rows.of('Best total this session') === secs(res.total), rows);
  for (const to of ['landscape', 'portrait']) {
    await p.turnPhone(to); const r = [await p.reach(at.results.restart), await p.reach(at.results.change), await p.reach(at.results.finish), await p.reach(at.results.details)];
    check(`the four buttons are inside the viewport on the results, ${to}`, r.every(x => x === true), r);
  }
  await p.turnPhone('landscape');

  await p.restart(); d = await p.st();
  check('Restart hides the results and starts a new run in standby; the run count stays 1; the engine is no longer paused', !d.drillResOpen && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drillRuns === 1 && d.running && !d.paused, d);
});

test('cancel and change drill', { drill: 'bill' }, async p => {
  await p.start(); await p.openSettings(); await p.resume(); let d = await p.st();
  check('Pause before any touch: back in standby, and the text does NOT say Cancelled', d.drill.phase === 'standby' && await p.sign() === 'FINGER ON THE FRAME | Point at the targets, then tap:', await p.sign());
  await p.onFrame(3); await p.press(); d = await p.st();
  check('a press before the beep counts as early, not as a run shot', d.drill.phase === 'standby' && d.drill.early === 1 && d.drill.shots === 0 && d.shots === 1, d);
  await p.onFrame(1); await p.live(); await p.presses(6); await p.onFrame(); d = await p.st(); const rows = await p.rows();
  check('early shot: the run ends, and the results count 1 shot before the beep', d.drillResOpen && d.drill.result.early === 1 && d.drill.result.shots.length === 6 && rows.of('Shots before the beep') === '1' && await p.text(at.results.tip) === 'One shot came before the beep. Wait for it.', rows);

  await p.restart(); await p.onFrame(6); await p.openSettings(); d = await p.st();
  check('Pause after the delay started: settings open, drill back in standby with no shots, engine paused', await p.shown(at.settings.ov) && d.drill.phase === 'standby' && d.drill.shots === 0 && d.paused, d);
  await p.resume();
  check('Restart starts a new run and does not say Cancelled', !/Cancelled/.test(await p.sign()), await p.sign());
  d = await p.live();
  check('the beep clears the cancelled note', d.drill.phase === 'live' && await p.sign() === 'FIRE SIX | 0 of 6 shots', await p.sign());
  await p.presses(2); d = await p.st();
  check('live run with two shots fired before pausing', d.drill.shots === 2, d);
  await p.onFrame(2); await p.openSettings(); d = await p.st();
  check('Pause mid-run cancels it: standby, 0 shots, early 0, no result, run count unchanged', d.drill.phase === 'standby' && d.drill.shots === 0 && d.drill.early === 0 && d.drill.result === null && d.drillRuns === 1, d);
  await p.resume();
  check('... and again', !/Cancelled/.test(await p.sign()), await p.sign());
  await p.onFrame(3); await p.turnPhone('portrait'); await p.wait(3300); await p.turnPhone('landscape'); await p.wait(50);
  check('a run that ended because the phone was held upright says so', /Cancelled. New run.$/.test(await p.sign()), await p.sign());
  await p.onFrame(1); await p.live(); await p.presses(6); await p.onFrame(); d = await p.st();
  check('the next run ends with the results open', d.drillResOpen && d.drillRuns === 2, d);
  await p.changeDrill(); d = await p.st();
  check('Change drill opens the drill list with this drill marked; the session goes on', await p.shown(at.picker.ov) && await p.highlighted() === 'bill' && d.running && d.paused && !d.drillResOpen, d);
  check('... and the stored choice stays', await p.stored('tdt.drill') === 'bill');
  await p.tap(at.picker.run('freestyle')); await p.onFrame(); d = await p.st();
  check('Freestyle after Bill: no drill, SAFE TO MOVE, armed', await p.stored('tdt.drill') === 'freestyle' && d.drill === null && /^SAFE TO MOVE/.test(await p.sign()) && d.armed, d);
});

test('a run with an alarm', { drill: 'bill' }, async p => {
  await p.start(); await p.onFrame(); await p.live(); await p.offFrame(30); await p.wobble(80); await p.presses(6); await p.onFrame();
  const alarm = (await p.st()).drill.result; let rows = await p.rows();
  check('the results count the alarm and its six shots, and every shot is marked with it', rows.of('Alarms') === '1' && rows.of('Shots in an alarm') === '6' && (await p.marks()).map(m => m.state).join() === Array(6).fill('alarm').join(), rows);
  check('Best total is a dash when the only run had an alarm', rows.of(/^Best total/) === '—', rows);
  await p.restart(); await p.onFrame(); await p.live();
  for (let i = 0; i < 6; i++) { await p.press(); await p.still(60); }                 // slower than the alarm run
  await p.onFrame(); const d = await p.st(), clean = d.drill.result; rows = await p.rows();
  check('Best total is this clean run, not the faster alarm run', d.drillRuns === 2 && !clean.withAlarm && alarm.total < clean.total && rows.of(/^Best total/) === secs(clean.total), [rows, alarm.total, clean.total]);
});
