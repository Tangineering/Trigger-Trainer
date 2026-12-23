// The drill results, Finished and Details on the page: they fit, the buttons lead where those of Pause lead, and what they say comes
// from the run. What each verdict and tip says: tests/engine/verdict.test.js.
const { test, check, at } = require('../lib/page.js');
const { audit, SIZES } = require('../lib/audit.js');
const { run, shotsOf } = require('../lib/runs.js');
const screen = async p => (await p.st()).screen;
const back = async p => { await p.page.keyboard.press('Escape'); await p.wait(50); return screen(p); };
const bill = async (p, n = 6) => { await p.onFrame(1); await p.live(); await p.presses(n); await p.onFrame(); await p.offFrame(5); };

test('the drill results', { drill: 'bill' }, async p => {
  await p.start(); await p.setDownrange(); await p.onFrame(1); await p.live(); await p.presses(3); await p.onTrigger(); await p.pull(30); await p.motion(-15, 0, 6); await p.pull(75); await p.liftAll(); await p.presses(2); await p.onFrame(); await p.offFrame(5);
  let m = await p.marks(), s = await p.st(); const text = await p.text(at.results.tip);
  check('verdict, time and one tip', await p.text(at.results.verdict) === '5 of 6 clean' && await p.text(at.results.second) === (s.drill.result.total / 1000).toFixed(2) + ' s' && text === 'Shot 4 went right. Press straight back.' && (await p.page.$$(at.results.tip)).length === 1, text);
  check('a mark for each shot; shot 4 is the miss, with words for a screen reader', m.map(x => x.state).join() === 'ok,ok,ok,miss,ok,ok' && /^Shot 4, not clean, right, \+\d\.\d\d s$/.test(m[3].says), m);
  check('the actions have the names of Pause', (await p.page.$$eval(at.results.ov + ' .acts button', bs => bs.map(b => b.textContent))).join() === 'Finish,Change drill,Restart');
  await p.tap(at.results.details); check('Details names the drill and says once what is left out', await screen(p) === 'details' && await p.text(at.details.of) === 'Bill Drill' && /alarm/.test(await p.text(at.details.note)));
  check('Back leads to the results, and there to a new run, as Restart', await back(p) === 'results' && await back(p) === 'trainer' && (await p.st()).drill.phase === 'standby');
  await bill(p); await p.tap(at.results.finish, 550); s = await p.st();
  check('Finish shows Finished with the shots of both runs', s.screen === 'summary' && await p.text(at.summary.verdict) === '11 of 12 clean', await p.text(at.summary.verdict));
  await p.tap(at.summary.restart); s = await p.st(); check('Restart there starts the drill again; the shots and downrange stay', s.screen === 'trainer' && s.drill.phase === 'standby' && s.shots === 12 && s.refSet, s);
  await p.finish(); await p.tap(at.summary.details); check('Details of the session', await p.text(at.details.of) === 'This session' && await back(p) === 'summary');
  await p.ready(); await p.tap(at.summary.change); check('Change drill opens the list, and Back returns', await screen(p) === 'picker' && await back(p) === 'summary');
  await p.openPicker(at.summary.change); await p.tap(at.picker.run('box')); s = await p.st(); check('a drill goes on with the session', s.drill.id === 'box' && s.shots === 12 && s.refSet, s);
  await p.finish(); await p.nextStudent('right', at.summary.next); s = await p.st(); check('Next student: the drill starts, no shots, no downrange', s.screen === 'trainer' && s.drill.id === 'box' && s.shots === 0 && !s.refSet, s);
});

// The alarms reach the tip with their reason, and one alarm that changes from movement to 180 is one alarm.
test('alarms', { drill: 'bill' }, async p => {
  const tip = () => p.text(at.results.tip), alarms = () => p.text(at.summary.alarms);
  await p.start(); await p.setDownrange(); await p.onFrame(1); await p.live(); await p.offFrame(30); await p.wobble(80); await p.presses(6); await p.onFrame(); await p.offFrame(5);
  check('a movement alarm: the verdict is the alarm, and the tip is the finger', await p.text(at.results.verdict) === '1 alarm' && await p.text(at.results.second) === '6 shots' && await tip() === 'Put your finger on the frame before you move.', await tip());
  check('it stands on red with an icon, and so do the shots in it', await p.page.$eval(at.results.verdict, e => getComputedStyle(e).backgroundColor === 'rgb(163, 19, 26)' && !!e.querySelector('svg')) && (await p.marks()).every(m => m.state === 'alarm'));
  await p.restart(); await p.onFrame(1); await p.live(); await p.presses(6); await p.offFrame(30); await p.swing(120, s => s.dev180 > 95); const s = await p.st();
  await p.swing(-120, s => s.dev180 < 20); await p.onFrame(); await p.offFrame(5);
  check('a movement alarm that becomes a 180 alarm: one alarm, and the tip is the muzzle', s.alarmReason === '180' && await p.text(at.results.verdict) === '1 alarm' && await tip() === 'Keep the muzzle on the targets.', [s.alarmReason, await tip()]);
  await p.tap(at.results.finish, 550); check('Finished counts two alarms', await alarms() === '2 alarms' && await p.text(at.summary.verdict) === '6 of 6 clean', await alarms());
  await p.openPicker(at.summary.change); await p.tap(at.picker.run('freestyle')); await p.pause(); await p.tap(at.pause.restart); await p.finish();
  check('after Restart in Freestyle there is none', (await p.page.$$(at.summary.alarms)).length === 0 && await p.text(at.summary.verdict) === 'No shots yet' && !(await p.shown(at.summary.target)));
  await p.tap(at.summary.resume); check('Resume goes on', await screen(p) === 'trainer');
  await p.onFrame(); await p.offFrame(); await p.wobble(80); await p.finish(); check('an alarm that a pause ended counts', await alarms() === '1 alarm');
  await p.tap(at.summary.resume); await p.onFrame(); await p.offFrame(); await p.wobble(80); await p.swing(120, s => s.dev180 > 95); await p.swing(-120, s => s.dev180 < 20); await p.onFrame(); await p.offFrame(5); await p.finish();
  const d = await p.rows(at.summary.details); check('Details counts as Finished does: an alarm that became a 180 alarm is one', await alarms() === '2 alarms' && d.of('Movement alarms') === '1' && d.of('180 alarms') === '1', d);
  await p.nextStudent('right', at.summary.next); await p.finish(); check('Next student has none', (await p.page.$$(at.summary.alarms)).length === 0);
});

test('no motion data', { drill: 'bill', motion: 'none' }, async p => {
  await p.start(); await p.wait(5000); await p.tap(at.motion.demo); await bill(p);
  check('no grade, no check mark', await p.text(at.results.verdict) === '6 shots' && await p.text(at.results.tip) === 'Not graded: no motion data.' && (await p.marks()).every(m => m.state === 'none'), await p.marks());
  await p.tap(at.results.finish, 550); check('Finished says the same and has no target', await p.text(at.summary.verdict) === '6 shots' && await p.text(at.summary.tip) === 'Not graded: no motion data.' && !(await p.shown(at.summary.target)));
});

// The tip fits the alarm: the kind is noted when it starts (alarmKind() in js/verdict.js; its rules are in verdict.test.js).
test('the kinds of alarm', { settings: { rule180: false }, drill: 'bill' }, async p => {
  const tip = () => p.text(at.results.tip);
  await p.start(); await p.onFrame(1); await p.live(); await p.presses(2); await p.onTrigger(); await p.pull(30); await p.wobble(80, 30); await p.pull(75); await p.liftAll(); await p.presses(3); await p.onFrame(); await p.offFrame(5);
  check('moving during a press', await tip() === 'Hold still while you press.' && (await p.marks())[2].state === 'alarm', await tip());
  await p.openPicker(at.results.change); await p.tap(at.picker.run('transitions')); await p.onFrame(1); await p.live(); await p.presses(3); await p.offFrame(); await p.wobble(80); await p.presses(7); await p.onFrame(); await p.offFrame(5);
  check('Transitions, the finger lifted for the swing', await tip() === 'Keep your finger on the trigger while you swing.', await tip());
  await p.tap(at.results.finish); await p.nextStudent('right', at.summary.next); await p.onTrigger(); await p.onFrame(); await p.offFrame(5); await p.finish(); const d = await p.rows(at.summary.details);
  check('the trigger before the frame, with the phone still', await p.text(at.summary.tip) === 'Finger on the frame first, then the trigger.' && d.of('Movement alarms') === '0' && d.of('Trigger before the frame') === '1' && !d.of('180 alarms'), d);
});

// The longest texts, for the layout: [name, drill, shots, more, kept as a picture].
const L = 'Mlow-right', RUNS = [
  ['bill', 'bill', 'C C C Mlow-left C C', {}, 1], ['bill-alarm', 'bill', 'C Mlow-left C! C! C C', { alarms: 1, withAlarm: true }, 1], ['bill-clean', 'bill', 'C C C C C C', {}, 1], ['bill-slow', 'bill', `${L} ${L} Mhigh-left ${L} ${L} C`, { total: 3599000, first: 754000, splits: [754000, 59990, 59990, 754000, 754000], early: 12 }],
  ['lowready', 'lowready', 'C C, C C, C C, C Mlow-left, C C', {}, 1], ['lowready-alarm', 'lowready', `C C, C C, C C, C! C!, C ${L}`, { alarms: 12, withAlarm: true, early: 3 }, 1], ['lowready-long', 'lowready', `C C, C C C, C -, C C, C ${L}`, { avgReaction: 754000, early: 1 }],
  ['box', 'box', 'C C, C C, Mlow-left C C, C C, C C', {}, 1], ['box-long', 'box', `C C C C C C C, C C C, C C C, C C C, C C C ${L} -`, {}], ['box-alarm', 'box', 'C C, C C, C C, C C, C! C -', { alarms: 1, withAlarm: true }],
  ['transitions', 'transitions', 'C C C C Mlow-left C C C C C', {}, 1], ['transitions-slow', 'transitions', `C C C C ${L} C C C C C`, { transitions: [754000, 59990, 3599000, 800], pairSplits: [59990, 754000, 400, 400, 400], total: 5999000 }], ['transitions-alarm', 'transitions', `C C C! C! C! C! C! C! C! C!`, { alarms: 1, withAlarm: true, kind: 'swing' }, 1], ['bill-press', 'bill', 'C C C! C C C', { alarms: 1, withAlarm: true, kind: 'press' }, 1]];
for (const size of SIZES) for (const hand of ['right', 'left']) test(`fits ${size.name}, ${hand} hand`, { size: size.size, settings: { hand } }, async p => {
  await size.insets(p); const wide = size.size[0] > size.size[1], bad = []; let n = 0;
  const see = async (name, ov, keep) => { n++; bad.push(...(await audit(p, ov)).map(x => [name, ...x])); if (keep && (size.shot || size.name === '892x360') && (hand === 'right' || size.shot === 'both' && keep === 2)) await p.shoot('wq-077', `${name}-${size.name}-${hand}`); };
  if (!wide) await p.turnPhone('landscape');
  await p.start(); if (!wide) { await p.finish(); await p.turnPhone(size.size); }
  const show = async (id, text, more) => { const r = run(id, text, more); r.reps && r.drill === 'lowready' && text.includes('C C C') && r.reps.forEach(x => { x.reaction = 754000; });
    const mid = r.reps ? r.reps[3].beepT || r.reps[3].startT : 2000; await p.page.evaluate(([r, shots, mid]) => {
    const v = TT.engine.view(); v.shots.splice(0, 999, ...shots); v.drillRuns.splice(0, 999, r); TT.alarms = r.withAlarm ? [{ t: mid, end: mid + 500, kind: r.kind || 'frame' }] : []; TT.showDrillResult(r); }, [r, shotsOf(r), mid]); await p.wait(50); };
  for (const [name, id, text, more, keep] of RUNS) {
    await show(id, text, more); await see(name, at.results.ov, keep && (name === 'bill' ? 2 : keep));
    await p.tap(at.results.details); await see(`details-${name}`, at.details.ov, name === 'lowready-alarm' ? 1 : 0); await p.tap(at.details.back);
  }
  if (wide) { const x = await p.page.$eval(at.results.restart, e => { const r = e.getBoundingClientRect(); return (r.left + r.right) / 2 / innerWidth; }); check('Restart is at the muzzle', hand === 'right' ? x > .6 : x < .4, x); }
  // Finished, with a session put into the engine.
  const spots = [[.1, .2], [-.2, .1], [.3, -.15], [0, -.3], [-.15, .4], [.35, .2], [-.4, -.15], [.15, .45], [-.9, -.7], [-1.4, -.5], [-.6, -1.3], [-1.2, -1.2]];
  const session = async (tally, alarms, ms, drill = 'freestyle', count = 12) => { await p.page.evaluate(([spots, tally, alarms, ms, drill, count]) => {
    const v = TT.engine.view(); Object.assign(v.tally, { shots: 0, Clean: 0, Moved: 0, Jerked: 0, unsafe: 0, unmeasured: 0, devSum: 0, devN: 0, best: null, dirs: {} }, tally);
    v.shots.splice(0, 999, ...Array.from({ length: count }, (_, i) => { const [h, u] = spots[i % spots.length], dev = Math.hypot(h, u); return { t: i, h, v: u, dev, grade: dev <= .75 ? 'Clean' : 'Moved', dir: '', motion: !tally.unmeasured || tally.Clean > 0, unsafe: false }; }));
    TT.alarms = Array.from({ length: alarms }, (_, i) => ({ t: 1, end: 2, kind: i ? 'frame' : 'first' })); TT.sessionT0 = TDT.rt(performance.now()) - ms; TT.drillSel = drill; TT.finish(); }, [spots, tally, alarms, ms, drill, count]); await p.wait(50); };
  await session({ shots: 38, Clean: 34, Moved: 3, Jerked: 1, dirs: { 'low-left': 4 } }, 2, 660000, 'bill'); await see('finished', at.summary.ov, 2);
  await session({ shots: 38, Clean: 34, Moved: 3, Jerked: 1, dirs: { 'low-left': 4 } }, 0, 660000); await see('finished-freestyle', at.summary.ov, 1);
  await session({ shots: 1250, Clean: 1041, Moved: 150, Jerked: 50, unsafe: 5, unmeasured: 4, devSum: 400, devN: 1241, best: .01, dirs: { 'high-right': 1200 } }, 104, 7500000, 'bill', 200); await see('finished-long', at.summary.ov); await p.tap(at.summary.details); await see('details-session', at.details.ov, 1); await p.tap(at.details.back);
  await session({ shots: 38, unmeasured: 38 }, 0, 660000); await see('finished-no-data', at.summary.ov);
  await session({}, 0, 3000, 'freestyle', 0); await see('finished-empty', at.summary.ov, 1);
  check('nothing is cut off, too small or under the notch, and nothing scrolls', bad.length === 0 && n === 34, [n, bad]);
});
