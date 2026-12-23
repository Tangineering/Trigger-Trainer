// The recorder: a session recorded in the page replays in Node to identical events; saving and sharing (docs/RECORDINGS.md).
const { test, check, at } = require('../lib/page.js');
const { TRIGGER, pulled } = require('../lib/geometry.js');
const TDT = require('../../engine.js');

const same = (rec, res = TDT.replay(rec)) => { check(`replay reproduces the live events exactly`, JSON.stringify(rec.observed) === JSON.stringify(res.packed) && rec.observed.length > 0, { live: rec.observed, replay: res.packed }); return res; };
const opts = { gravity: true, init: () => { navigator.canShare = undefined; } };      // no share sheet: a file is downloaded
const of = (rec, type) => rec.observed.filter(o => o[1] === type);

test('record, save, share', opts, async p => {
  await p.tap(at.start.settings); await p.startRecording('off-frame-move', 'roundtrip test');
  check('recording started and settings closed', (await p.st()).recording && !(await p.shown(at.settings.ov)));
  await p.onFrame(10); await p.setDownrange(); await p.wobble(70, 15, 0.3); await p.still(20);     // moves while safe
  await p.offFrame(); await p.wobble(80, 15, -0.4); await p.onFrame(10);                             // alarm, then OK
  await p.offFrame(); await p.onTrigger(5);
  for (let px = 5; px <= 70; px += 5) { await p.touch('touchMove', [pulled(px)]); await p.motion(0.5, 0, 1); }
  await p.liftAll(); await p.still(5); await p.onFrame(10);
  const live = await p.st(), { name, json: rec } = await p.download(() => p.page.click(at.trainer.rec));
  check('saved file is a tdt recording with the chosen label', rec.format === 'tdt-recording' && rec.label === 'off-frame-move' && rec.notes === 'roundtrip test');
  check('the recording names the release of the page and the engine', rec.release === require('../../package.json').version && rec.app === TDT.VERSION, [rec.release, rec.app]);
  check('file name carries the label', /^tdt-off-frame-move-.*\.json$/.test(name), name);
  check('log has motion, touch, pause, frame and downrange rows', ['m', 't', 'p', 'f', 'd'].every(k => rec.log.some(r => r[0] === k)));
  check('live run recorded the downrange event', of(rec, 'downrange').length === 1);
  check('live run had an alarm and a shot', live.violations >= 1 && live.shots >= 1, live);
  same(rec);
  check('a Freestyle recording has no r or x row and no drill event', !rec.log.some(r => r[0] === 'r' || r[0] === 'x') && !rec.observed.some(o => /^drill/.test(o[1])));
  check('recording stopped after save', !(await p.st()).recording);
  await p.wait(100);
  check('the page says where the file went', /Downloaded .*Downloads/.test(await p.text(at.settings.recInfo)));
  // Allows a rounding of less than 1 px: with the fonts of the Actions runner the section starts at -0.22 px.
  const pos = await p.page.evaluate(([ov, r]) => ({ scroll: document.querySelector(ov).scrollTop, top: document.querySelector(r).getBoundingClientRect().top, h: innerHeight }), [at.settings.ov, at.settings.recorder]);
  check('stopping returns to Settings at the recorder', await p.shown(at.settings.ov) && pos.scroll > 0 && pos.top > -1 && pos.top < pos.h / 2, pos);

  // Android Chrome: canShare refuses .json but accepts text/plain, so the share sheet gets a .txt copy.
  await p.page.evaluate(() => { navigator.canShare = d => d.files.every(f => f.type === 'text/plain'); navigator.share = d => { window.__shared = d.files[0].name; return Promise.resolve(); }; });
  await p.tap(at.settings.save);
  const shared = await p.page.evaluate(() => window.__shared);
  check('Save last recording shares a .txt copy when .json is refused', /^tdt-off-frame-move-.*\.txt$/.test(shared || ''), shared);
  check('Settings confirms the share', /Shared tdt-/.test(await p.text(at.settings.recInfo)));
  await p.page.evaluate(() => { navigator.share = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  const again = await p.download(() => p.page.click(at.settings.save));
  check('failed share falls back to a download', /\.json$/.test(again.name), again.name);
  await p.page.evaluate(() => { navigator.share = () => Promise.reject(new DOMException('x', 'AbortError')); });
  await p.tap(at.settings.save);
  check('cancelled share says it was not saved', /Not saved/.test(await p.text(at.settings.recInfo)));
});

test('finger down before the recording', opts, async p => {     // it sends no touch event, but it must be in the log
  await p.start(); await p.onFrame(2);
  await p.press1(at.trainer.pause); await p.press1(at.pause.settings); await p.press1(at.settings.record); await p.still(12);
  await p.offFrame(10); await p.onFrame(5);
  const { json: rec } = await p.download(() => p.page.click(at.trainer.rec));
  check('finger already down at Start recording: armed live', of(rec, 'armed').length === 1, rec.observed); same(rec);
});

test('High preset', opts, async p => {                     // D-91: the recording carries the slider values
  await p.tap(at.start.settings); await p.set(at.settings.sensitivity, 'high'); await p.startRecording('off-frame-move', 'High preset');
  await p.onFrame(10); await p.offFrame(); await p.wobble(20, 25, 0); await p.onFrame(10);
  const { json: rec } = await p.download(() => p.page.click(at.trainer.rec)), s = rec.settings;
  check('the settings carry 17.5 / 1.05 / 3.5 and no sensitivity key', s.moveDps === 17.5 && s.moveAcc === 1.05 && s.offFrameDeg === 3.5 && !('sensitivity' in s), s);
  check('the 20 °/s burst alarmed live', of(rec, 'alarmStart').length > 0, rec.observed); same(rec);
  check('the same log under the default limits does not alarm', !TDT.replay(rec, { moveDps: 25, moveAcc: 1.5, offFrameDeg: 5 }).events.some(e => e.type === 'alarmStart'));
});

test('leaving the trainer', { ...opts, drill: 'bill' }, async p => {             // WQ-065: it ends the recording and keeps it
  await p.start(); await p.openSettings(); await p.startRecording('free'); await p.onFrame(1); await p.live(); await p.liftAll();
  check('a recording runs', (await p.st()).recording);
  await p.page.keyboard.press('Escape'); await p.wait(50); await p.turnPhone('portrait'); await p.wait(3300);
  await p.tap(at.pause.restart); await p.wait(3300); await p.tap(at.rotate.back); await p.turnPhone('landscape'); const s = await p.st(), info = await p.text(at.settings.recInfo);
  check('Back on the rotate page ends the recording and keeps it; the start screen stays', !s.recording && !s.running && /^Last recording: .*ended when you left/.test(info) && !(await p.shown(at.trainer.rec)) && await p.shown(at.start.ov) && !(await p.shown(at.settings.ov)), [s, info]);
  await p.tap(at.start.settings);
  const { json: rec } = await p.download(() => p.page.click(at.settings.save));
  check('Save last recording saves it, with its end time', rec.format === 'tdt-recording' && rec.t1 > rec.t0 && rec.log.length > 5);
  check('the run that was left has an x row', rec.log.some(x => x[0] === 'x')); same(rec);
});

test('limit on the results', { ...opts, drill: 'bill' }, async p => {     // D-170: the recording ends, the results stay
  await p.tap(at.start.settings); await p.startRecording('drill-bill');
  await p.onFrame(1); await p.live(); await p.presses(6); await p.onFrame(4); await p.offFrame(5);
  let s = await p.st(); check('the run has ended and still records', s.drillResOpen && s.recording, s);
  await p.wait(181000); s = await p.st();
  check('after 3 minutes the recording has ended and the results still show', !s.recording && s.screen === 'results' && !(await p.shown(at.trainer.rec)), s);
  await p.restart(); await p.onFrame(1); s = await p.live();
  check('Restart starts a run that beeps', s.screen === 'trainer' && s.drill.phase === 'live' && s.drillRuns === 1 && !s.recording, s);
  await p.openSettings();
  check('Settings say why it ended and offer it', /3-minute limit/.test(await p.text(at.settings.recInfo)) && await p.shown(at.settings.save), await p.text(at.settings.recInfo));
  const { json: rec } = await p.download(() => p.page.click(at.settings.save));
  check('the saved file holds the run', rec.label === 'drill-bill' && of(rec, 'drillEnd').length === 1 && rec.t1 - rec.t0 >= 180000); same(rec);
});

test('limit in the trainer', opts, async p => {           // D-43
  await p.tap(at.start.settings); await p.startRecording('free'); await p.onFrame(5);
  await p.wait(181000); const s = await p.st();
  check('Settings open at the recorder', !s.recording && s.screen === 'settings' && /3-minute limit/.test(await p.text(at.settings.recInfo)), s);
  await p.resume(); check('Done goes on training', (await p.st()).screen === 'trainer');
});

// One recorded run for each drill: the first log row starts the run, the replay gives the same events and the same result.
async function record(p, id, label, name, run) {
  await p.choose(id); await p.openSettings();
  check(`the recorder offers the ${label} label`, await p.page.$$eval(at.settings.label + ' option', (os, l) => os.some(o => o.value === l), label));
  await p.startRecording(label); let s = await p.st();
  check(`${name} recording started with the drill in standby`, s.recording && s.drill && s.drill.id === id && s.drill.phase === 'standby' && s.drill.rep === 0 && s.drill.shots === 0, s.drill);
  await p.onFrame(1); await p.live(); await run(); await p.still(2); s = await p.st();
  check(`${name} run finished live: results open, one run, engine paused`, s.drillResOpen && s.drillRuns === 1 && s.paused, s);
  await p.changeDrill(); check('the drill list does not end the recording', (await p.st()).recording);
  await p.tap(at.picker.run('freestyle')); check('another drill does', !(await p.st()).recording);
  await p.openSettings();
  const { json: rec } = await p.download(() => p.page.click(at.settings.save)), r = rec.log[0];
  check(`label ${label} and the first log row is ['r', t, '${id}', seed]; exactly one r row`, rec.label === label && r[0] === 'r' && r[2] === id && Number.isInteger(r[3]) && r[3] >= 0 && r[3] < 2 ** 32 && r.length === 4 && rec.log.filter(x => x[0] === 'r').length === 1, r);
  check('no drillCancel was observed', !of(rec, 'drillCancel').length);
  const res = same(rec), end = of(rec, 'drillEnd'), result = res.state.drillRuns[0];
  check('one drillEnd; the replayed result total matches it', end.length === 1 && end[0][2] === id && res.state.drillRuns.length === 1 && Math.abs(result.total - end[0][3]) < 0.001, [end, result]);
  return { rec, res, result };
}

test('Bill Drill', opts, async p => {
  const { rec, res } = await record(p, 'bill', 'drill-bill', 'Bill', async () => { await p.presses(6); await p.onFrame(4); });
  check('observed has one drillBeep and no drillCue', of(rec, 'drillBeep').length === 1 && !of(rec, 'drillCue').length);
  const beep = r => TDT.replay(r).events.find(e => e.type === 'drillBeep'), first = res.events.find(e => e.type === 'drillBeep').t;
  let other = null;                                        // another seed that also beeps inside the log
  for (let add = 1; add <= 5000 && !other; add++) { const r = structuredClone(rec); r.log[0][3] = (r.log[0][3] + add) >>> 0; const b = beep(r); if (b && b.t !== first) other = b; }
  check('another seed gives a beep too, at a different time', !!other, first);
});

test('Low Ready', opts, async p => {
  const { rec, result } = await record(p, 'lowready', 'drill-low-ready', 'Low Ready', async () => {
    for (let rep = 1; rep <= 5; rep++) { await p.live(rep); await p.presses(2); await p.onFrame(1); await p.until((s, rep) => (rep === 5 ? s.drillResOpen : s.drill.repsDone >= rep), 1500, rep); }
  });
  check('observed has 5 drillBeep (reps 1-5) and 4 drillCue (reps 1-4, "lowready"); five reps in the result', of(rec, 'drillBeep').map(o => o[2]).join() === '1,2,3,4,5' && of(rec, 'drillCue').map(o => o[2] + o[3]).join() === 'lowready1,lowready2,lowready3,lowready4' && result.reps.length === 5, rec.observed);
  check('each cue comes 750 ms (+ a frame) after the last ok before it', of(rec, 'drillCue').concat(of(rec, 'drillEnd')).every(c => { const g = c[0] - of(rec, 'ok').filter(o => o[0] <= c[0]).pop()[0]; return g >= 750 && g <= 767; }), rec.observed);
});

test('Box Drill', opts, async p => {                       // position 2: the finger returns after one shot; position 3: three shots
  let oneShot = null;
  const { rec, result } = await record(p, 'box', 'drill-box', 'Box', async () => {
    for (let rep = 1; rep <= 5; rep++) {
      if (rep === 2) { await p.press(); await p.onFrame(50); oneShot = (await p.st()).drill; await p.press(); } else await p.presses(rep === 3 ? 3 : 2);
      await p.onFrame(4); await p.still(rep < 5 ? 40 : 0);
    }
  });
  check('finger back after one shot: no cue, still live', oneShot.phase === 'live' && oneShot.curShots === 1 && oneShot.repsDone === 1, oneShot);
  const cues = of(rec, 'drillCue'), shots = of(rec, 'shot').map(o => o[0]), beeps = of(rec, 'drillBeep');
  check('observed has 1 drillBeep (rep 1) and 4 drillCue (reps 1-4, "move"); five positions in the result', beeps.length === 1 && beeps[0][2] === 1 && cues.map(o => o[2] + o[3]).join() === 'move1,move2,move3,move4' && result.reps.length === 5, rec.observed);
  check('each cue and the end carry the same t as an ok event (the finger returning)', cues.concat(of(rec, 'drillEnd')).every(c => of(rec, 'ok').some(o => o[0] === c[0])), rec.observed);
  check('eleven shots in all (2, 2, 3, 2, 2) and no cue between the one shot and its second shot', shots.length === 11 && !cues.some(c => c[0] > shots[2] && c[0] < shots[3]) && cues[0][0] < shots[2] && cues[1][0] > shots[3], rec.observed);
  check('the total is the last shot minus the beep', Math.abs(result.total - (shots[10] - beeps[0][0])) < 0.01, result.total);
});

test('Transitions', opts, async p => {                     // four fast swings with the touch kept on the trigger
  let open = 0;
  const { rec, result } = await record(p, 'transitions', 'drill-transitions', 'Transitions', async () => {
    await p.onTrigger(4);
    for (let n = 1; n <= 10; n++) {
      await p.pullAndReset(); if (n < 10 && (await p.st()).drill.freeOnTrigger) open++;
      if (n < 10 && n % 2 === 0) { await p.motion(n % 4 ? 80 : -80, 0, 30); await p.still(12); if ((await p.st()).drill.freeOnTrigger) open++; }
    }
    await p.onFrame(4);
  });
  const shots = of(rec, 'shot'), beeps = of(rec, 'drillBeep');
  check('ten shots, window open at each look inside it, no alarm; observed has 1 drillBeep, 0 drillCue, 0 alarmStart', open === 13 && shots.length === 10 && beeps.length === 1 && !of(rec, 'drillCue').length && !of(rec, 'alarmStart').length, [open, rec.observed]);
  check('the log holds fast turns: at least 100 motion rows with a rate over 25 deg/s', rec.log.filter(r => r[0] === 'm' && Math.hypot(r[2], r[3], r[4]) > 25).length >= 100);
  check('the replayed run has ten shots, five pair splits and four transitions; its total is shot 10 minus the beep', result.shots.length === 10 && result.pairSplits.length === 5 && result.transitions.length === 4 && Math.abs(result.total - (shots[9][0] - beeps[0][0])) < 0.01, result);
  const bill = structuredClone(rec); bill.log[0][2] = 'bill';
  check('the same log replayed as a Bill run alarms: only the window keeps the Transitions run quiet', TDT.replay(bill).events.some(e => e.type === 'alarmStart'));
});
