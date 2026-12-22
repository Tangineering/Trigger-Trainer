// Box Drill on the page: five positions, the drill line, the results. Rules: tests/engine/drills.test.js.
const { test, check, at } = require('../lib/page.js');
const FRAME_MS = 17, secs = ms => (ms / 1000).toFixed(2) + ' s', near = (shown, ms) => Math.abs(parseFloat(shown) - ms / 1000) <= 0.022;
const TOTAL = 'Total (beep to last shot)', BEST = 'Best clean total this session';

// One position: finger off the frame, n shots, finger back. The cue must come in the frame that shows the finger back.
async function spot(p, rep, n = 2) {
  await p.offFrame(3); await p.presses(n); await p.onFrame(4);
  const o = await p.seen(), t = o.at('cue', { rep });
  check(`position ${rep}: it ends in the frame that shows the finger back on the frame, after ${n} shots`, t === o.last('rest') && o.all('shot', { rep }).length === n, o.ev.slice(-6));
}

// Position 1 plain, 2 three shots after a shaky walk, 3 finger back after one shot, 4 with an alarm, 5 plain.
test('a run with every variation', { drill: 'box' }, async p => {
  const line = async (name, want, more = true) => { const l = await p.drillLine(); check(`${name}: line "${want}"`, l === want && more, [l, (await p.st()).drill]); };
  await p.start(); await p.observe(); let d = await p.st();
  await line('after Start: standby, rep 0, nothing done', 'Box Drill · finger on the frame, wait for the beep', d.drill.id === 'box' && d.drill.phase === 'standby' && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drill.curShots === 0 && d.drillRuns === 0);
  await p.onFrame(1); await p.live(1); let o = await p.seen(); const g = o.at('beep') - o.at('rest');
  await line('the beep came 1000-4000 ms (+ one frame) after the finger came onto the frame', 'Spot 1 of 5 · fire 2 or more', g >= 1000 - FRAME_MS && g <= 4000 + FRAME_MS);
  await p.wait(1500); await p.offFrame(3); await p.press(); d = await p.st();
  await line('spot 1 after one shot: still live', 'Spot 1 · shot 1 of 2', d.drill.phase === 'live' && d.drill.rep === 1 && d.drill.curShots === 1);
  await p.press(); d = await p.st();
  await line('spot 1 after the second shot: finishing, no cue yet', 'Finger on the frame to move', d.drill.phase === 'finishing' && d.drill.curShots === 2 && d.drill.repsDone === 0);
  await p.onFrame(3); d = await p.st(); o = await p.seen();
  check('spot 1: the cue frame is the finger-return frame', o.at('cue', { rep: 1 }) === o.last('rest'), o.ev);
  await line('after cue 1: spot 2 is live at once (rep 2, 0 shots, nothing pending)', 'Move to spot 2 · fire 2 or more', d.drill.phase === 'live' && d.drill.rep === 2 && d.drill.curShots === 0 && d.drill.repsDone === 1 && !d.drill.cuePending && !d.drillResOpen);
  await p.wobble(80); d = await p.st();
  check('walking to spot 2 (phone shaking, finger on the frame): no alarm, still live with no shots', !d.alarmActive && d.drill.phase === 'live' && d.drill.rep === 2 && d.drill.curShots === 0, d);
  await p.wait(800); await spot(p, 2, 3); d = await p.st();
  await line('after cue 2: spot 3 live', 'Move to spot 3 · fire 2 or more', d.drill.rep === 3 && d.drill.phase === 'live' && d.drill.repsDone === 2);
  await p.wait(800); await p.offFrame(3); await p.press(); await p.onFrame(1); await p.wait(1200); d = await p.st();
  await line('spot 3: finger back on the frame after ONE shot, held 1.2 s: no cue, still live', 'Spot 3 · shot 1 of 2', d.drill.phase === 'live' && d.drill.curShots === 1 && !d.drill.cuePending && d.drill.repsDone === 2 && d.drill.rep === 3);
  await p.press(); await p.onFrame(3); d = await p.st(); o = await p.seen();
  check('spot 3: the second shot and the finger back give the cue', d.drill.repsDone === 3 && o.at('cue', { rep: 3 }) === o.last('rest'), d.drill);
  await p.wait(600); await p.offFrame(18); await p.wobble(80); await p.presses(2); d = await p.st();
  check('spot 4: two shots in the alarm, finishing, alarm still on', d.drill.phase === 'finishing' && d.drill.rep === 4 && d.drill.curShots === 2 && d.alarmActive && d.alarmReason === 'move', d);
  await p.onFrame(3); d = await p.st();
  await line('spot 4: the finger back on the frame silences the alarm; spot 5 live', 'Back at spot 1 · fire 2 or more', !d.alarmActive && d.drill.rep === 5 && d.drill.phase === 'live');
  await p.wait(800); await p.offFrame(3); await p.press();
  await line('spot 5 after one shot', 'Spot 1 (last) · shot 1 of 2');
  await p.press(); d = await p.st();
  await line('spot 5 after two shots: finishing, no results yet', 'Finger on the frame to finish', d.drill.phase === 'finishing' && !d.drillResOpen);
  await p.onFrame(4); d = await p.st(); o = await p.seen();
  check('finger back at spot 5: results open, 1 run, engine paused, phase ended, five positions done, position 5 in the frame the results opened', d.drillResOpen && d.drillRuns === 1 && d.paused && d.drill.phase === 'ended' && d.drill.repsDone === 5 &&
    d.drill.result.reps.length === 5 && o.all('cue').map(e => e.rep).join() === '1,2,3,4,5' && Math.abs(o.at('cue', { rep: 5 }) - o.at('res')) <= FRAME_MS, [d, o.ev]);

  const rows = await p.rows(), res = d.drill.result, labels = ['Spot 1', 'Spot 2', 'Spot 3', 'Spot 4', 'Spot 1 (last)'], shots = [2, 3, 2, 2, 2];
  check('results title says Box Drill; rows Spot 1, Spot 2, Spot 3, Spot 4, Spot 1 (last), Total (beep to last shot), With alarm, Best clean total this session (in that order)',
    /Box Drill/.test(await p.text(at.results.title)) && rows.map(r => r[0]).join('|') === [...labels, TOTAL, 'With alarm', BEST].join('|'), rows);
  labels.forEach((label, i) => {
    const rep = i + 1, from = rep === 1 ? o.at('beep') : o.at('cue', { rep: i }), n = o.all('shot', { rep }).map(e => e.n);
    const m = /^time (\d+\.\d\d) s · splits? ([\d. ·]+) s · /.exec(rows.of(label)), splits = m && m[2].split(' · ');
    check(`"${label}" row: time and splits match the observed frames`, !!m && near(m[1], n[0] - from) && splits.length === shots[i] - 1 && splits.every((x, k) => near(x, n[k + 1] - n[k])), [rows.of(label), from, n]);
  });
  check('a split under 1 s drops the leading zero, a split of 1 s or more reads 1.xx; one split is written "split", two "splits"; a grade for each shot', /^time \d+\.\d\d s · split \.\d\d s · Clean, Clean$/.test(rows.of('Spot 1')) &&
    /^time \d+\.\d\d s · splits \.\d\d · \.\d\d s · Clean, Clean, Clean$/.test(rows.of('Spot 2')) && /^time \d+\.\d\d s · split 1\.\d\d s · Clean, Clean$/.test(rows.of('Spot 3')), rows);
  check("the number of shots in the texts is the def's shotsPerRep", await p.page.evaluate(() => TDT.DRILL_DEFS.box.shotsPerRep) === 2);
  check('spot 4 ends with "alarm" and lists alarm for both shots; the other spots carry no alarm mark and are graded', /alarm, alarm · alarm$/.test(rows.of('Spot 4')) && [0, 1, 2, 4].every(i => /Clean$/.test(rows.of(labels[i]))), rows);
  const total = o.at('shot', { rep: 5, i: 2 }) - o.at('beep');
  check('Total is the beep to the LAST SHOT at spot 5, from the observed frames, not to the results opening', near(rows.of(TOTAL), total) && o.at('res') - o.at('beep') > total + 40, [rows.of(TOTAL), total]);
  check('result: only position 4 is marked (alarms 1, withAlarm), the run counts one alarm, no early shot; shot counts 2, 3, 2, 2, 2', res.reps.map(r => r.withAlarm).join() === 'false,false,false,true,false' && res.reps[3].alarms === 1 && res.withAlarm && res.alarms === 1 && res.early === 0 &&
    res.reps.map(r => r.shots.length).join() === shots.join() && res.reps[3].shots.every(x => x.unsafe), res);
  check('the With alarm row names one alarm; Best clean total is a dash (the only run had an alarm); no Early row', /^1 alarm /.test(rows.of('With alarm')) && rows.of(BEST) === '—' && !rows.some(r => /Early/.test(r[0])), rows);
  for (const to of ['landscape', 'portrait']) {
    await p.turnPhone(to); const r = [await p.reach(at.results.again), await p.reach(at.results.change)], width = p.page.viewportSize().width;
    const cells = await p.page.$$eval(at.results.cells, (els, w) => els.every(e => { const b = e.getBoundingClientRect(); return b.right <= w + 0.5 && b.left >= -0.5; }), width);
    check(`Again and Change drill are inside the viewport on the results, ${to}; all cells inside, no horizontal overflow`, r.every(x => x === true) && cells && !(await p.overflowsSideways(at.results.ov)), r);
    await p.shoot('wq-029', 'results-' + to);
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
      check('gear mid-run cancels: engine paused, standby, rep 0, no positions done, no shots, no result, run count unchanged', await p.shown(at.settings.ov) && d.paused && d.drill.phase === 'standby' && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drill.curShots === 0 && d.drill.result === null && d.drillRuns === 1, d);
      await p.resume();
      check('after Resume the line says Cancelled and to restart', /^Cancelled/.test(await p.drillLine()) && /restart/i.test(await p.drillLine()), await p.drillLine());
      await p.observe(); await p.onFrame(1); d = await p.live(1);
      check('the run restarts at spot 1: a fresh beep, rep 1, no positions done, line "Spot 1 of 5 · fire 2 or more" (no Cancelled)', d.drill.rep === 1 && d.drill.repsDone === 0 && d.drill.curShots === 0 && await p.drillLine() === 'Spot 1 of 5 · fire 2 or more', await p.drillLine());
    }
    for (let rep = 1; rep <= 5; rep++) { if (rep > 1) await p.wait(pause); await spot(p, rep); }
    const d = await p.st(), rows = await p.rows(), res = d.drill.result, o = await p.seen(); totals.push(res.total);
    check(`run ${totals.length} ends: results open, paused, clean (no With alarm row, no alarms), five positions`, d.drillResOpen && d.drillRuns === totals.length && d.paused && !res.withAlarm && res.alarms === 0 && !rows.of('With alarm') && res.reps.length === 5, rows);
    check(`run ${totals.length}: Total matches the observed frames; Best clean total is the smaller total so far`, Math.abs(res.total - (o.at('shot', { rep: 5, i: 2 }) - o.at('beep'))) <= FRAME_MS && rows.of(TOTAL) === secs(res.total) && rows.of(BEST) === secs(Math.min(...totals)), [rows, totals]);
    if (totals.length === 1) {
      check('the drill line named spot 4 in turn', o.lines.includes('Move to spot 4 · fire 2 or more') && o.lines.includes('Spot 4 · shot 1 of 2') && o.lines.includes('Spot 2 · shot 1 of 2'), o.lines);
      await p.again(); const a = await p.st();
      check('Again hides the results and starts a new run in standby (rep 0); the run count stays 1', !a.drillResOpen && a.drill.phase === 'standby' && a.drill.rep === 0 && a.drillRuns === 1 && a.running, a);
    }
  }
  await p.changeDrill(); const d = await p.st();
  check('Change drill: trainer stopped, start screen shown, results closed, drill is null; the stored choice stays Box', !d.running && d.drill === null && !d.drillResOpen && await p.shown(at.start.ov) && await p.stored('tdt.drill') === 'box', d);
});
