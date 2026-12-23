// Box Drill on the page: five positions, the command, the results. Rules: tests/engine/drills.test.js.
const { test, check, at } = require('../lib/page.js');
const FRAME_MS = 17, secs = ms => (ms / 1000).toFixed(2) + ' s', near = (shown, ms) => Math.abs(parseFloat(shown) - ms / 1000) <= 0.022;
const TOTAL = 'Total', BEST = 'Best total this session';

// One position: finger off the frame, n shots, finger back. The cue must come in the frame that shows the finger back.
async function spot(p, rep, n = 2) {
  await p.offFrame(3); await p.presses(n); await p.onFrame(4);
  const o = await p.seen(), t = o.at('cue', { rep });
  check(`position ${rep}: it ends in the frame that shows the finger back on the frame, after ${n} shots`, t === o.last('rest') && o.all('shot', { rep }).length === n, o.ev.slice(-6));
}

// Position 1 plain, 2 three shots after a shaky walk, 3 finger back after one shot, 4 with an alarm, 5 plain.
test('a run with every variation', { drill: 'box' }, async p => {
  const line = async (name, want, more = true) => { const l = await p.sign(); check(`${name}: "${want}"`, l === want && more, [l, (await p.st()).drill]); };
  await p.start(); await p.observe(); let d = await p.st();
  await line('after Start: standby, rep 0, nothing done', 'FINGER ON THE FRAME | Point at the targets, then tap:', d.drill.id === 'box' && d.drill.phase === 'standby' && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drill.curShots === 0 && d.drillRuns === 0);
  await p.onFrame(1); await p.live(1); let o = await p.seen(); const g = o.at('beep') - o.at('rest');
  await line('the beep came 1000-4000 ms (+ one frame) after the finger came onto the frame', 'FIRE TWO OR MORE | 0 of 2 or more, Spot 1', g >= 1000 - FRAME_MS && g <= 4000 + FRAME_MS);
  await p.wait(1500); await p.offFrame(3); await p.press(); d = await p.st();
  await line('spot 1 after one shot: still live', 'PRESS AGAIN | 1 of 2 or more, Spot 1', d.drill.phase === 'live' && d.drill.rep === 1 && d.drill.curShots === 1);
  await p.press(); d = await p.st();
  await line('spot 1 after the second shot: finishing, no cue yet', 'FINGER ON THE FRAME | 2 shots, Spot 1', d.drill.phase === 'finishing' && d.drill.curShots === 2 && d.drill.repsDone === 0);
  await p.onFrame(3); d = await p.st(); o = await p.seen();
  check('spot 1: the cue frame is the finger-return frame', o.at('cue', { rep: 1 }) === o.last('rest'), o.ev);
  await line('after cue 1: spot 2 is live at once (rep 2, 0 shots, nothing pending)', 'MOVE TO SPOT 2 | Spot 2, Then fire two', d.drill.phase === 'live' && d.drill.rep === 2 && d.drill.curShots === 0 && d.drill.repsDone === 1 && !d.drill.cuePending && !d.drillResOpen);
  await p.wobble(80); d = await p.st();
  check('walking to spot 2 (phone shaking, finger on the frame): no alarm, still live with no shots', !d.alarmActive && d.drill.phase === 'live' && d.drill.rep === 2 && d.drill.curShots === 0, d);
  await p.wait(800); await spot(p, 2, 3); d = await p.st();
  await line('after cue 2: spot 3 live', 'MOVE TO SPOT 3 | Spot 3, Then fire two', d.drill.rep === 3 && d.drill.phase === 'live' && d.drill.repsDone === 2);
  await p.wait(800); await p.offFrame(3); await p.press(); await p.onFrame(1); await p.wait(1200); d = await p.st();
  await line('spot 3: finger back on the frame after ONE shot, held 1.2 s: no cue, still live', 'PRESS AGAIN | 1 of 2 or more, Spot 3', d.drill.phase === 'live' && d.drill.curShots === 1 && !d.drill.cuePending && d.drill.repsDone === 2 && d.drill.rep === 3);
  await p.press(); await p.onFrame(3); d = await p.st(); o = await p.seen();
  check('spot 3: the second shot and the finger back give the cue', d.drill.repsDone === 3 && o.at('cue', { rep: 3 }) === o.last('rest'), d.drill);
  await p.wait(600); await p.offFrame(18); await p.wobble(80); await p.presses(2); d = await p.st();
  check('spot 4: two shots in the alarm, finishing, alarm still on', d.drill.phase === 'finishing' && d.drill.rep === 4 && d.drill.curShots === 2 && d.alarmActive && d.alarmReason === 'move', d);
  await p.onFrame(3); d = await p.st();
  await line('spot 4: the finger back on the frame silences the alarm; spot 5 live', 'BACK TO SPOT 1 | Spot 1, last, Then fire two', !d.alarmActive && d.drill.rep === 5 && d.drill.phase === 'live');
  await p.wait(800); await p.offFrame(3); await p.press();
  await line('spot 5 after one shot', 'PRESS AGAIN | 1 of 2 or more, Spot 1, last');
  await p.press(); d = await p.st();
  await line('spot 5 after two shots: finishing, no results yet', 'FINGER ON THE FRAME | 2 shots, Spot 1, last', d.drill.phase === 'finishing' && !d.drillResOpen);
  await p.onFrame(4); d = await p.st(); o = await p.seen();
  check('finger back at spot 5: results open, 1 run, engine paused, phase ended, five positions done, position 5 in the frame the results opened', d.drillResOpen && d.drillRuns === 1 && d.paused && d.drill.phase === 'ended' && d.drill.repsDone === 5 &&
    d.drill.result.reps.length === 5 && o.all('cue').map(e => e.rep).join() === '1,2,3,4,5' && Math.abs(o.at('cue', { rep: 5 }) - o.at('res')) <= FRAME_MS, [d, o.ev]);

  const rows = await p.rows(), marks = await p.marks(), res = d.drill.result, labels = ['Spot 1', 'Spot 2', 'Spot 3', 'Spot 4', 'Spot 1'], shots = [2, 3, 2, 2, 2];
  check('results title says Box Drill; a mark for each position; Details: the splits of the spot with three shots, total, best, grades, early shots, alarms',
    /Box Drill/.test(await p.text(at.results.title)) && marks.map(m => m.label).join('|') === labels.join('|') && rows.map(r => r[0]).join('|') === ['Splits, spot 2', TOTAL, BEST, 'Clean', 'Moved', 'Jerked', 'Shots in an alarm', 'Shots before the beep', 'Alarms'].join('|'), [marks, rows]);
  labels.forEach((label, i) => {
    const rep = i + 1, from = rep === 1 ? o.at('beep') : o.at('cue', { rep: i }), n = o.all('shot', { rep }).map(e => e.n);
    const [time, more] = marks[i].lines.map(x => x.replace(/^\+| s$/g, '')), splits = shots[i] > 2 ? rows.of(`Splits, spot ${rep}`).replace(/ s$/, '').split(' · ') : [more];
    check(`position ${rep}, "${label}": time and splits match the observed frames`, near(time, n[0] - from) && (shots[i] === 2 || more === `${shots[i]} shots`) && splits.length === shots[i] - 1 && splits.every((x, k) => near(x, n[k + 1] - n[k])), [marks[i], splits, from, n]);
  });
  check('a list of splits drops the leading zero, a single split has it', /^\.\d\d · \.\d\d s$/.test(rows.of('Splits, spot 2')) && /^\+0\.\d\d s$/.test(marks[0].lines[1]) && /^\+1\.\d\d s$/.test(marks[2].lines[1]), [rows, marks]);
  check("the number of shots in the texts is the def's shotsPerRep", await p.page.evaluate(() => TDT.DRILL_DEFS.box.shotsPerRep) === 2);
  check('spot 4 is marked with the alarm; the other spots are clean', marks.map(m => m.state).join() === 'ok,ok,ok,alarm,ok' && rows.of('Clean') === '9' && rows.of('Shots in an alarm') === '2', [marks, rows]);
  const total = o.at('shot', { rep: 5, i: 2 }) - o.at('beep');
  check('Total is the beep to the LAST SHOT at spot 5, from the observed frames, not to the results opening', near(rows.of(TOTAL), total) && o.at('res') - o.at('beep') > total + 40, [rows.of(TOTAL), total]);
  check('result: only position 4 is marked (alarms 1, withAlarm), the run counts one alarm, no early shot; shot counts 2, 3, 2, 2, 2', res.reps.map(r => r.withAlarm).join() === 'false,false,false,true,false' && res.reps[3].alarms === 1 && res.withAlarm && res.alarms === 1 && res.early === 0 &&
    res.reps.map(r => r.shots.length).join() === shots.join() && res.reps[3].shots.every(x => x.unsafe), res);
  check('the results name one alarm; the best total is a dash (the only run had an alarm); no early shot', rows.of('Alarms') === '1' && await p.text(at.results.verdict) === '1 alarm' && rows.of(BEST) === '—' && rows.of('Shots before the beep') === '0', rows);
  for (const to of ['landscape', 'portrait']) {
    await p.turnPhone(to); const r = [await p.reach(at.results.restart), await p.reach(at.results.change), await p.reach(at.results.finish), await p.reach(at.results.details)], width = p.page.viewportSize().width;
    const cells = await p.page.$$eval(at.results.mark, (els, w) => els.every(e => { const b = e.getBoundingClientRect(); return b.right <= w + 0.5 && b.left >= -0.5; }), width);
    check(`the four buttons are inside the viewport on the results, ${to}; all cells inside, no horizontal overflow`, r.every(x => x === true) && cells && !(await p.overflowsSideways(at.results.ov)), r);
  }
});

test('clean runs, cancel, change drill', { drill: 'box' }, async p => {
  const totals = [];
  await p.start();
  for (const pause of [500, 300]) {
    await p.observe(); await p.onFrame(1); await p.live(1);
    if (totals.length) {                                   // the second run is cancelled at spot 2 and starts again
      await spot(p, 1); await p.wait(300); await p.offFrame(3); await p.press(); await p.onFrame(3); let d = await p.st();
      check('spot 2 with one shot fired, finger on the frame (rep 2, 1 shot, one position done)', d.drill.rep === 2 && d.drill.curShots === 1 && d.drill.repsDone === 1, d.drill);
      await p.openSettings(); d = await p.st();
      check('Pause mid-run cancels: engine paused, standby, rep 0, no positions done, no shots, no result, run count unchanged', await p.shown(at.settings.ov) && d.paused && d.drill.phase === 'standby' && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drill.curShots === 0 && d.drill.result === null && d.drillRuns === 1, d);
      await p.resume();
      check('Restart starts a new run and does not say Cancelled', !/Cancelled/.test(await p.sign()), await p.sign());
      await p.observe(); await p.onFrame(1); d = await p.live(1);
      check('the run restarts at spot 1: a fresh beep, rep 1, no positions done, FIRE TWO OR MORE, no Cancelled', d.drill.rep === 1 && d.drill.repsDone === 0 && d.drill.curShots === 0 && await p.sign() === 'FIRE TWO OR MORE | 0 of 2 or more, Spot 1', await p.sign());
    }
    for (let rep = 1; rep <= 5; rep++) { if (rep > 1) await p.wait(pause); await spot(p, rep); }
    const d = await p.st(), rows = await p.rows(), res = d.drill.result, o = await p.seen(); totals.push(res.total);
    check(`run ${totals.length} ends: results open, paused, clean (no alarms), five positions`, d.drillResOpen && d.drillRuns === totals.length && d.paused && !res.withAlarm && res.alarms === 0 && rows.of('Alarms') === '0' && res.reps.length === 5, rows);
    check(`run ${totals.length}: Total matches the observed frames; the best total is the smaller total so far`, Math.abs(res.total - (o.at('shot', { rep: 5, i: 2 }) - o.at('beep'))) <= FRAME_MS && rows.of(TOTAL) === secs(res.total) && rows.of(BEST) === secs(Math.min(...totals)), [rows, totals]);
    if (totals.length === 1) {
      check('the trainer named spot 4 in turn', ['MOVE TO SPOT 2', 'MOVE TO SPOT 3', 'MOVE TO SPOT 4'].every(x => o.signs.includes(x)), o.signs);
      await p.restart(); const a = await p.st();
      check('Restart hides the results and starts a new run in standby (rep 0); the run count stays 1', !a.drillResOpen && a.drill.phase === 'standby' && a.drill.rep === 0 && a.drillRuns === 1 && a.running, a);
    }
  }
  await p.changeDrill(); const d = await p.st();
  check('Change drill opens the drill list with this drill marked; the session goes on', await p.shown(at.picker.ov) && await p.highlighted() === 'box' && d.running && d.paused && !d.drillResOpen, d);
});
