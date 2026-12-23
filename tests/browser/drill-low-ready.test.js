// Low Ready on the page: five repetitions, the command, the results. Rules: tests/engine/drills.test.js.
const { test, check, at } = require('../lib/page.js');
const FRAME_MS = 17, BEST = 'Best average reaction this session (runs with no alarm)';
const near = (shown, ms, tol = 0.022) => Math.abs(parseFloat(shown) - ms / 1000) <= tol;          // shown with 2 decimals; one frame old at most, rounded

// The cue, or after repetition 5 the results, 750 ms after the finger's last return, on the frames that the page showed.
async function cue(p, rep) {
  const s = await p.until((s, rep) => (rep === 5 ? s.drillResOpen : s.drill.repsDone >= rep), 1500, rep), o = await p.seen();
  const t = o.last('cue', { rep }), g = t - o.last('rest', {}, t);
  check(`rep ${rep}: ${rep === 5 ? 'the results open' : 'the cue arrives'} 750 ms (+ one frame) after the frame that showed the finger on the frame`, g >= 750 - FRAME_MS && g <= 750 + FRAME_MS && (rep < 5 || s.drillResOpen), g);
}

// Repetition 1 plain, 2 finger lifted during the 750 ms and an alarm after its cue, 3 finger back after one shot, 4 with an alarm, 5 plain.
test('a run with every variation', { drill: 'lowready' }, async p => {
  const line = async (name, want, more = true) => { const l = await p.sign(); check(`${name}: "${want}"`, l === want && more, [l, (await p.st()).drill]); };
  await p.start(); await p.observe(); let d = await p.st();
  check('after Start the run is in standby: rep 0, nothing done, no shots, no cue pending', d.drill.id === 'lowready' && d.drill.phase === 'standby' && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drill.curShots === 0 && !d.drill.cuePending && d.drillRuns === 0, d);
  await line('before any touch', 'FINGER ON THE FRAME | 2 Low Ready, Rep 1 of 5', !d.drill.dueSet);
  await p.onFrame(4); d = await p.st();
  await line('finger on the frame starts the delay', 'WAIT FOR THE BEEP | 2 Low Ready, Rep 1 of 5', d.drill.dueSet && d.drill.phase === 'standby');
  d = await p.live(1); let o = await p.seen();
  await line('at the beep', 'RAISE, FIRE TWO | 0 of 2 shots, Rep 1 of 5', d.drill.rep === 1);
  let g = o.at('beep', { rep: 1 }) - o.at('rest');
  check('rep 1: the beep came 2000-5000 ms (+ one frame) after the finger came onto the frame', g >= 2000 - FRAME_MS && g <= 5000 + FRAME_MS, g);
  await p.wait(1500);                                      // slow on purpose: repetition 4, with the alarm, must be the fastest
  await p.press(); d = await p.st();
  await line('after one shot', 'PRESS AGAIN | 1 of 2 shots, Rep 1 of 5', d.drill.phase === 'live' && d.drill.curShots === 1);
  await p.press(); d = await p.st();
  await line('after the second shot', 'FINGER ON THE FRAME | 2 of 2 shots, Rep 1 of 5', d.drill.phase === 'finishing' && d.drill.curShots === 2 && !d.drill.cuePending && d.drill.repsDone === 0);
  await p.onFrame(4); d = await p.st();
  await line('finger on the frame: the cue timer runs', 'KEEP IT THERE | Rep 1 of 5', d.drill.phase === 'finishing' && d.drill.cuePending);
  await cue(p, 1); d = await p.st();
  await line('after cue 1', 'BACK TO LOW READY | Rep 2 of 5', d.drill.phase === 'standby' && d.drill.rep === 1 && d.drill.repsDone === 1 && !d.drillResOpen && d.drillRuns === 0);
  d = await p.live(2); o = await p.seen(); g = o.at('beep', { rep: 2 }) - o.at('cue', { rep: 1 });
  check('rep 2: the beep came 2000-5000 ms (+ one frame) after cue 1', g >= 2000 - FRAME_MS && g <= 5000 + FRAME_MS, g);
  await p.wait(1500); await p.presses(2); await p.onFrame(1); await p.wait(400); await p.liftAll(); await p.wait(150); d = await p.st();
  await line('rep 2: finger lifted during the hold', 'FINGER ON THE FRAME | 2 of 2 shots, Rep 2 of 5', d.drill.phase === 'finishing' && !d.drill.cuePending && d.drill.repsDone === 1);
  await p.onFrame(1); await cue(p, 2);
  await p.offFrame(18); await p.wobble(80); d = await p.st();
  check('between reps: moving off the frame after cue 2 alarms (standby, rep 2 played, delay running)', d.alarmActive && d.alarmReason === 'move' && d.drill.phase === 'standby' && d.drill.rep === 2 && d.drill.dueSet, d);
  await p.onFrame(4); d = await p.st();
  check('between reps: the alarm clears when the finger returns, before beep 3', !d.alarmActive && d.drill.phase === 'standby' && d.drill.rep === 2, d);
  await p.live(3); await p.wait(1500); await p.press(); await p.onFrame(1); await p.wait(1200); d = await p.st();
  await line('rep 3: finger back on the frame after ONE shot, held 1.2 s: no cue', 'PRESS AGAIN | 1 of 2 shots, Rep 3 of 5', d.drill.phase === 'live' && d.drill.curShots === 1 && !d.drill.cuePending && d.drill.repsDone === 2);
  await p.press(); await p.onFrame(1); await cue(p, 3);
  await p.live(4); await p.offFrame(18); await p.wobble(80); await p.presses(2); d = await p.st();
  check('rep 4: two shots in the alarm complete the shot count; the alarm is still on', d.drill.phase === 'finishing' && d.drill.rep === 4 && d.drill.curShots === 2 && d.alarmActive && d.alarmReason === 'move', d);
  await p.onFrame(3); d = await p.st();
  check('rep 4: finger back on the frame silences the alarm and starts the 750 ms', !d.alarmActive && d.drill.cuePending, d);
  await cue(p, 4);
  await p.live(5); await p.wait(1500); await p.presses(2); await p.onFrame(1); await cue(p, 5);
  await p.still(2); d = await p.st(); o = await p.seen();
  check('after rep 5: results open, one run, the engine is paused, phase ended, five reps done', d.drillResOpen && d.drillRuns === 1 && d.paused && d.drill.phase === 'ended' && d.drill.repsDone === 5 && d.drill.result.reps.length === 5, d);

  const rows = await p.rows(), res = d.drill.result, reps = [1, 2, 3, 4, 5];
  check('results table: rows Rep 1..Rep 5, Total, Average reaction, Best reaction, With alarm, Best average reaction (in that order)', JSON.stringify(rows.map(r => r[0])) ===
    JSON.stringify([...reps.map(n => 'Rep ' + n), 'Total', 'Average reaction (reps with no alarm)', 'Best reaction (reps with no alarm)', 'With alarm', BEST]), rows);
  check('results title says Low Ready', /Low Ready/.test(await p.text(at.results.title)));
  const reaction = reps.map(rep => o.at('shot', { rep, i: 1 }) - o.at('beep', { rep })), split = reps.map(rep => o.at('shot', { rep, i: 2 }) - o.at('shot', { rep, i: 1 }));
  for (const i of [0, 1, 2, 3, 4]) {
    const m = /^reaction (\d+\.\d\d) s · split (\d*\.\d\d) s · /.exec(rows.of(`Rep ${i + 1}`));
    check(`Rep ${i + 1} row: reaction and split match the observed frames`, !!m && near(m[1], reaction[i]) && near(m[2], split[i]), [rows[i], reaction[i], split[i]]);
  }
  check('Rep 4 row ends with "alarm" and lists alarm for both shots; Rep 3 (alarm between the reps) ends with "alarm" but its shots are graded; reps 1, 2, 5 have no alarm mark',
    /alarm, alarm · alarm$/.test(rows.of('Rep 4')) && /Clean, Clean · alarm$/.test(rows.of('Rep 3')) && [1, 2, 5].every(n => /Clean, Clean$/.test(rows.of(`Rep ${n}`))), rows);
  check("Total is rep 1's beep to the end, from the observed frames", near(rows.of('Total'), o.at('res') - o.at('beep', { rep: 1 })), rows.of('Total'));
  const clean = [0, 1, 4].map(i => reaction[i]);
  check('Average / Best reaction cover the three reps with no alarm (1, 2, 5); the alarm rep is faster and excluded', reaction[3] < Math.min(...clean) - 200 &&
    near(rows.of(/^Average reaction/), clean.reduce((a, b) => a + b) / 3) && near(rows.of(/^Best reaction/), Math.min(...clean)), [rows, reaction]);
  check('result: reps 3 (alarm between reps) and 4 (alarm in the rep) are marked; the run counts two alarms', res.reps.map(r => r.withAlarm).join() === 'false,false,true,true,false' && res.withAlarm && res.alarms === 2 && res.reps[2].alarms === 1 && res.reps[3].alarms === 1, res);
  check('With alarm row appears and names two alarms; Best average reaction is a dash (the only run had an alarm)', /^2 alarms/.test(rows.of('With alarm')) && rows.of(BEST) === '—', rows);
  check('shots per rep 2, 2, 2, 2, 2 (the one-shot rep got its second shot) and no early shots', res.reps.map(r => r.shots.length).join() === '2,2,2,2,2' && res.early === 0, res.reps);
  for (const to of ['landscape', 'portrait']) {
    await p.turnPhone(to); const r = [await p.reach(at.results.again), await p.reach(at.results.change)];
    check(`Again and Change drill are inside the viewport on the results, ${to}; no horizontal overflow`, r.every(x => x === true) && !(await p.overflowsSideways(at.results.ov)), r);
    await p.shoot('wq-028', 'results-' + to);
  }
});

test('cancel, early shots, a clean run', { drill: 'lowready' }, async p => {
  await p.start(); await p.observe(); await p.onFrame(); await p.live(1); await p.presses(2); await p.onFrame(5); await p.openSettings(); let d = await p.st();
  check('Pause while the cue timer runs cancels: paused, cuePending false, rep 0, repsDone 0, standby, no cue played', d.paused && d.drill.phase === 'standby' && !d.drill.cuePending && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drill.curShots === 0 && !(await p.seen()).all('cue').length, d);
  await p.resume();
  check('after Resume the text says Cancelled. New run.', /Cancelled. New run.$/.test(await p.sign()), await p.sign());
  await p.onFrame(5); await p.press(); d = await p.st();
  check("a shot before rep 1's beep is early: run early 1, standby, rep 0", d.drill.phase === 'standby' && d.drill.early === 1 && d.drill.rep === 0 && d.drill.curShots === 0, d.drill);
  await p.onFrame(1); d = await p.live(1);
  check('after the cancel the run restarts at rep 1: a fresh beep, 0 reps done, RAISE, FIRE TWO, no Cancelled', d.drill.rep === 1 && d.drill.repsDone === 0 && await p.sign() === 'RAISE, FIRE TWO | 0 of 2 shots, Rep 1 of 5', await p.sign());
  await p.observe(); await p.presses(2); await p.onFrame(1); await cue(p, 1); await p.press(); d = await p.st();
  check('a shot between the cue and the next beep is early: run early 2 (with the one before rep 1), still standby, no rep shot', d.drill.phase === 'standby' && d.drill.early === 2 && d.drill.curShots === 0 && d.drill.rep === 1, d.drill);
  await p.onFrame(1);
  for (let rep = 2; rep <= 5; rep++) { await p.live(rep); await p.presses(rep === 3 ? 3 : 2); await p.onFrame(1); await cue(p, rep); }
  d = await p.st(); const rows = await p.rows(), res = d.drill.result, o = await p.seen();
  check('the run ends with the results open; clean run: no With alarm row', d.drillResOpen && d.drillRuns === 1 && !rows.of('With alarm') && res.withAlarm === false, rows);
  check('the early shots show on Rep 1 and Rep 2 ("early 1") and as an Early shots row of 2; the other reps carry none', [1, 2].every(n => / · early 1$/.test(rows.of(`Rep ${n}`))) && [3, 4, 5].every(n => !/early/.test(rows.of(`Rep ${n}`))) &&
    rows.of(/^Early shots/) === '2' && res.reps.map(r => r.early).join() === '1,1,0,0,0' && res.early === 2, rows);
  check('three shots in rep 3 list three grades (and the other reps two), with no extra cue', /Clean, Clean, Clean$/.test(rows.of('Rep 3')) && res.reps.map(r => r.shots.length).join() === '2,2,3,2,2' && !rows.of('Rep 6'), rows);
  const avg = [2, 3, 4, 5].reduce((a, rep) => a + o.at('shot', { rep, i: 1 }) - o.at('beep', { rep }), res.reps[0].reaction) / 5;
  check("its Average reaction matches the observed frames and is the session's Best average reaction", near(rows.of(/^Average reaction/), avg) && rows.of(BEST) === rows.of(/^Average reaction/), [rows, avg]);

  await p.again(); d = await p.st();
  check('Again: results closed, new run in standby at rep 0, run count stays 1, rep 1 of 5', !d.drillResOpen && d.drill.phase === 'standby' && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drillRuns === 1 && d.running && await p.sign() === 'FINGER ON THE FRAME | 2 Low Ready, Rep 1 of 5', d);
  await p.press1(at.results.change); d = await p.st();
  check('Change drill: trainer stopped, start screen shown, drill is null; the stored choice stays Low Ready', !d.running && d.drill === null && !d.drillResOpen && await p.shown(at.start.ov) && await p.stored('tdt.drill') === 'lowready', d);
});
