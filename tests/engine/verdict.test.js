// What the results say (js/verdict.js): the verdict, the tip, the marks and the details. First with made-up results, one check for
// each verdict and each tip, then with runs of the real engine.
const path = require('path');
const { test, check } = require('../lib/test.js');
const { Rig, TDT } = require('../lib/rig.js');
const { run, shotsOf } = require('../lib/runs.js');
globalThis.TDT = TDT;
for (const f of ['drills', 'verdict']) require(path.join(__dirname, '../../js', f + '.js'));
const TT = globalThis.TT;

const alarm1 = kind => ({ t: 1500, end: 1800, kind }), [MOVE, TURN, PRESS, SWING, FIRST] = ['frame', 'turn', 'press', 'swing', 'first'].map(alarm1);
const FRAME = 'Put your finger on the frame before you move.', TURNED = 'Keep the muzzle on the targets.', STILL = 'Hold still while you press.', STAY = 'Keep your finger on the trigger while you swing.', ORDER = 'Finger on the frame first, then the trigger.', DATA = 'Not graded: no motion data.';
// 'C' Clean, 'M' Moved, 'J' Jerked with a direction after it, '-' not measured; '!' after it: shot in an alarm. See tests/lib/runs.js.
const result = (id, text, more = {}, ctx = {}) => { const r = run(id, text, more); return TT.runResult(r, { shots: shotsOf(r), runs: [r], alarms: r.withAlarm ? [MOVE] : [], ...ctx }); };
const says = (why, x, verdict, second, tip) => check(`${why}: ${verdict} / ${second} / ${tip}`, x.verdict === verdict && x.second === second && x.tip === tip, [x.verdict, x.second, x.tip]);

test('one miss', () => {
  says('Bill Drill', result('bill', 'C C C Mlow-left C C'), '5 of 6 clean', '2.60 s', 'Shot 4 went low left. Press straight back.');
  says('Low Ready', result('lowready', 'C C, C C, C C, C Jlow, C C'), '9 of 10 clean', '1.10 s to first shot', 'Rep 4: the second shot went low. Press straight back.');
  says('Box Drill', result('box', 'C C, C C, Mright C C, C C, C C'), '10 of 11 clean', '20.30 s', 'Spot 3: the first shot went right. Press straight back.');
  says('Box Drill, the last position is spot 1 again', result('box', 'C C, C C, C C, C C, C Mright'), '9 of 10 clean', '20.30 s', 'Last spot: the second shot went right. Press straight back.');
  says('Transitions, the second shot of a pair', result('transitions', 'C C C C C Mhigh C C C C'), '9 of 10 clean', '5.80 s', 'Pair 3: the second shot went high. Press straight back.');
  says('Transitions, after a swing', result('transitions', 'C C C C Mleft C C C C C'), '9 of 10 clean', '5.80 s', 'Pair 3: the first shot went left. Stop the swing, then press.');
  says('Transitions, no swing before the first pair', result('transitions', 'Mleft C C C C C C C C C'), '9 of 10 clean', '5.80 s', 'Pair 1: the first shot went left. Press straight back.');
  says('the last of seven shots at a spot', result('box', 'C C C C C C Mlow, C C, C C, C C, C C'), '14 of 15 clean', '20.30 s', 'Spot 1: the last shot went low. Press straight back.');
  says('the seventh of nine has a number', result('box', 'C C, C C C C C C Mlow C C, C C, C C, C C'), '16 of 17 clean', '20.30 s', 'Spot 2: shot 7 went low. Press straight back.');
  says('the sixth of six has its word', result('box', 'C C C C C Mlow, C C, C C, C C, C C'), '13 of 14 clean', '20.30 s', 'Spot 1: the sixth shot went low. Press straight back.');
});

test('several misses: one tip', () => {
  says('most of them in one direction', result('bill', 'Mlow-left Jlow-left Mright Mlow-left C C'), '2 of 6 clean', '2.60 s', 'Most shots that moved went low left. Press straight back.');
  says('no direction has more than half', result('bill', 'Mlow Jhigh Mright Mlow C C'), '2 of 6 clean', '2.60 s', '4 shots were not clean. Press straight back.');
  says('no clean shot', result('bill', 'Jlow Jlow Jlow Jlow Jlow Jlow'), '0 of 6 clean', '2.60 s', 'Most shots that moved went low. Press straight back.');
  says('Transitions, mostly after swings', result('transitions', 'C C Mleft C Mleft C C Mlow C C'), '7 of 10 clean', '5.80 s', 'Most shots that moved went left. Stop the swing, then press.');
});

test('alarm comes first', () => {
  const alarm = { alarms: 1, withAlarm: true };
  says('shots in the alarm', result('bill', 'C Mlow! C! C C C', alarm), '1 alarm', '4 of 4 clean', FRAME);
  says('before a miss, an early shot and missing data', result('bill', 'C Mlow - C C C', { ...alarm, early: 2 }), '1 alarm', '4 of 5 clean', FRAME);
  says('every shot in it', result('bill', 'C! C! C! C! C! C!', { alarms: 2, withAlarm: true }), '2 alarms', '6 shots', FRAME);
  says('the 180 rule', result('bill', 'C C C C C C', alarm, { alarms: [TURN] }), '1 alarm', '6 of 6 clean', TURNED);
  says('one of each: the muzzle', result('bill', 'C C C C C C', { alarms: 2, withAlarm: true }, { alarms: [MOVE, TURN] }), '2 alarms', '6 of 6 clean', TURNED);
  says('the more frequent kind', result('bill', 'C C C C C C', { alarms: 3, withAlarm: true }, { alarms: [MOVE, TURN, MOVE] }), '3 alarms', '6 of 6 clean', FRAME);
  says('an alarm before the beep and one after the run do not count', result('bill', 'C C C C C C', alarm, { alarms: [{ t: 100, end: 900, kind: 'turn' }, MOVE, { t: 99000, end: null, kind: 'turn' }] }), '1 alarm', '6 of 6 clean', FRAME);
  says('one that still sounds at the beep does', result('bill', 'C C C C C C', alarm, { alarms: [{ t: 100, end: 1100, kind: 'turn' }] }), '1 alarm', '6 of 6 clean', TURNED);
  says('one that ends in the tick of the beep does not', result('bill', 'C C C C C C', alarm, { alarms: [{ t: 100, end: 1000, kind: 'turn' }, MOVE] }), '1 alarm', '6 of 6 clean', FRAME);
  says('the phone moved during a press', result('bill', 'C C C! C C C', alarm, { alarms: [PRESS] }), '1 alarm', '5 of 5 clean', STILL);
  says('... in one rep', result('lowready', 'C C, C C, C! C!, C C, C C', alarm, { alarms: [PRESS] }), '1 alarm', '8 of 8 clean', 'Rep 3: hold still while you press.');
  says('the finger left the trigger in a swing', result('transitions', 'C C C! C! C! C! C! C! C! C!', alarm, { alarms: [SWING] }), '1 alarm', '2 of 2 clean', STAY);
  says('of a finger off the frame and a press, equally frequent: the frame', result('bill', 'C C C C C C', { alarms: 2, withAlarm: true }, { alarms: [PRESS, MOVE] }), '2 alarms', '6 of 6 clean', FRAME);
  says('the most frequent of three kinds', result('bill', 'C C C C C C', { alarms: 4, withAlarm: true }, { alarms: [TURN, PRESS, MOVE, PRESS] }), '4 alarms', '6 of 6 clean', STILL);
  says('one rep: the tip names it', result('lowready', 'C C, C C, C C, C! C!, C C', alarm), '1 alarm', '8 of 8 clean', 'Rep 4: put your finger on the frame before you move.');
  says('two reps: it does not', result('lowready', 'C C, C! C!, C C, C! C!, C C', { alarms: 2, withAlarm: true }), '2 alarms', '6 of 6 clean', FRAME);
  says('Box Drill', result('box', 'C C, C C, C C, C C, C! C', alarm, { alarms: [TURN] }), '1 alarm', '9 of 9 clean', 'Last spot: keep the muzzle on the targets.');
});

test('before the beep, no data, all well', () => {
  says('an early shot comes before accuracy', result('bill', 'C C C Mlow C C', { early: 1 }), '5 of 6 clean', '2.60 s', 'One shot came before the beep. Wait for it.');
  says('two of them', result('bill', 'C C C C C C', { early: 2 }), '6 of 6 clean', '2.60 s', '2 shots came before the beep. Wait for it.');
  says('no motion data at all', result('bill', '- - - - - -'), '6 shots', '2.60 s', DATA);
  says('... also with an early shot', result('bill', '- - - - - -', { early: 1 }), '6 shots', '2.60 s', DATA);
  says('one shot without data: not "All clean"', result('bill', 'C C - C C C'), '5 of 5 clean', '2.60 s', 'One shot is not graded: no motion data.');
  says('two', result('bill', 'C C - - C C'), '4 of 4 clean', '2.60 s', '2 shots are not graded: no motion data.');
  says('a miss is more useful than that', result('bill', 'C Mlow - - C C'), '3 of 4 clean', '2.60 s', 'Shot 2 went low. Press straight back.');
  for (const [id, text, next] of [['bill', 'C C C C C C', 'Now press a little faster.'], ['lowready', 'C C, C C, C C, C C, C C', 'Now raise a little faster.'], ['box', 'C C, C C, C C, C C, C C', 'Do it again just like that.'], ['transitions', 'C C C C C C C C C C', 'Now swing a little faster.']])
    check(`${id}, all clean: ${next}`, result(id, text).tip === 'All clean. ' + next, result(id, text).tip);
  check('every timed drill has its own next step', Object.keys(TDT.DRILL_DEFS).every(id => TT.DRILL_MODES.find(m => m.id === id).next));
});

test('odd runs', () => {
  const r = run('bill', 'C'); r.drill = 'new drill';
  says('a drill that the page does not know, one shot', TT.runResult(r, { shots: shotsOf(r) }), '1 of 1 clean', '0.60 s', 'All clean. Do it again.');
  const m = run('bill', 'Mlow'); says('one shot, a miss', TT.runResult(m, { shots: shotsOf(m) }), '0 of 1 clean', '0.60 s', 'Shot 1 went low. Press straight back.');
  says('one shot without data', TT.runResult(run('bill', '-')), '1 shot', '0.60 s', DATA);
  const lost = run('bill', 'C C C Mlow C C');              // the engine keeps the last 200 shots only
  says('the direction is no longer known', TT.runResult(lost, { shots: [] }), '5 of 6 clean', '2.60 s', 'Shot 4 was not clean. Press straight back.');
  check('... its mark is a miss without an arrow', TT.runResult(lost, { shots: shotsOf(lost).slice(3) }).marks[3].state === 'miss' && TT.runResult(lost, { shots: [] }).marks[3].dir === '');
  const slow = result('bill', 'C C C C C C', { total: 754321, first: 59996, splits: [59994, 3600000, 400, 400, 400] });
  check('a very long time is in minutes', slow.second === '12:34 min' && slow.marks[0].lines[0] === '1:00' && slow.marks[1].lines[0] === '+59.99 s' && slow.marks[2].lines[0] === '+60:00', slow);
  const one = run('lowready', 'C, C, C, C, C'); check('a rep of one shot has no split', TT.runResult(one, { shots: shotsOf(one) }).marks.every(x => x.lines.length === 1), TT.runResult(one).marks);
});

test('marks', () => {
  const of = x => x.marks.map(m => `${m.label} ${m.state}${m.dir && ' ' + m.dir}: ${m.lines.join(', ')}`), is = (why, x, want) => check(why, JSON.stringify(of(x)) === JSON.stringify(want), of(x));
  is('Bill Drill: one for each shot', result('bill', 'C Mlow-left - C! C C', { alarms: 1, withAlarm: true }), ['1 ok: 0.60 s', '2 miss low left: +0.40 s', '3 none: +0.40 s', '4 alarm: +0.40 s', '5 ok: +0.40 s', '6 ok: +0.40 s']);
  is('Low Ready: one for each rep, with the worst shot', result('lowready', 'C C, Mleft Jhigh, C -, C! C!, C C C', { alarms: 1, withAlarm: true }), ['Rep 1 ok: 1.10 s, +0.40 s', 'Rep 2 miss high: 1.10 s, +0.40 s', 'Rep 3 none: 1.10 s, +0.40 s', 'Rep 4 alarm: 1.10 s, +0.40 s', 'Rep 5 ok: 1.10 s, 3 shots']);
  is('Box Drill: the last one is spot 1', result('box', 'C C, C C C, C C, C C, C C'), ['Spot 1 ok: 1.10 s, +0.40 s', 'Spot 2 ok: 1.10 s, 3 shots', 'Spot 3 ok: 1.10 s, +0.40 s', 'Spot 4 ok: 1.10 s, +0.40 s', 'Spot 1 ok: 1.10 s, +0.40 s']);
  is('Transitions: one for each pair', result('transitions', 'C C C C C Mlow C C C C'), ['Pair 1 ok: +0.40 s, next 0.80 s', 'Pair 2 ok: +0.40 s, next 0.80 s', 'Pair 3 miss low: +0.40 s, next 0.80 s', 'Pair 4 ok: +0.40 s, next 0.80 s', 'Pair 5 ok: +0.40 s']);
  const r = run('lowready', 'C C, C C, C C, C C, C C', { alarms: 1, withAlarm: true }); r.reps[2].withAlarm = true;
  check('a rep with an alarm and clean shots has no check mark', TT.runResult(r, { shots: shotsOf(r), alarms: [MOVE] }).marks[2].state === 'alarm');
  check('a screen reader hears the same', result('bill', 'C Mlow-left C C C C').marks.slice(0, 2).map(m => m.says).join(' | ') === 'Shot 1, clean, 0.60 s | Shot 2, not clean, low left, +0.40 s', result('bill', 'C Mlow-left C C C C').marks);
});

test('details of a run', () => {
  const rows = (x, want) => check(`${x.title}: ${want.map(w => w[0]).join(', ')}`, JSON.stringify(x.rows) === JSON.stringify(want), x.rows);
  rows(result('bill', 'C C C Mlow C C'), [['First shot', '0.60 s'], ['Splits', '.40 · .40 · .40 · .40 · .40 s'], ['Total', '2.60 s'], ['Best total this session', '2.60 s'], ['Clean', 5], ['Moved', 1], ['Jerked', 0], ['Shots before the beep', 0], ['Alarms', 0]]);
  rows(result('lowready', 'C C, C! C!, C -, C C, C C', { alarms: 1, withAlarm: true, early: 1 }), [['Average reaction', '1.10 s'], ['Best reaction', '1.10 s'], ['Total', '20.30 s'], ['Best average this session', '—'], ['Clean', 7], ['Moved', 0], ['Jerked', 0], ['Shots in an alarm', 2], ['Not graded, no motion data', 1], ['Shots before the beep', 1], ['Alarms', 1]]);
  rows(result('box', 'C C, C C C, C C, C C, C C C C C C'), [['Splits, spot 2', '.40 · .40 s'], ['Splits, last spot', '.40 · .40 · .40 · .40 …'], ['Total', '20.30 s'], ['Best total this session', '20.30 s'], ['Clean', 15], ['Moved', 0], ['Jerked', 0], ['Shots before the beep', 0], ['Alarms', 0]]);
  rows(result('transitions', 'C C C C C C C C C C'), [['First shot', '0.60 s'], ['Average transition', '0.80 s'], ['Total', '5.80 s'], ['Best total this session', '5.80 s'], ['Clean', 10], ['Moved', 0], ['Jerked', 0], ['Shots before the beep', 0], ['Alarms', 0]]);
  const now = run('bill', 'C C C C C C'), runs = [now, run('bill', 'C C C C C C', { total: 2400 }), run('bill', 'C C C C C C', { total: 1000, alarms: 1, withAlarm: true }), run('transitions', 'C C C C C C C C C C', { total: 900 })];
  check('the best is that of this drill, without an alarm', TT.runResult(now, { runs }).rows.find(x => /^Best/.test(x[0]))[1] === '2.40 s');
  const every = [...['bill', 'lowready', 'box', 'transitions'].map(id => result(id, 'C C C C C C C C C C'.replace(/ /g, id === 'bill' || id === 'transitions' ? ' ' : ', '))).flatMap(x => x.rows)];
  check('no row repeats what is left out (D-144)', every.every(([k]) => !/no alarm|not graded below|all shots|\(/.test(k)), every);
});

/* ---- the session ---- */
const sum = o => ({ shots: 0, graded: 0, clean: 0, moved: 0, jerked: 0, unsafeShots: 0, unmeasured: 0, avgDev: null, bestDev: null, commonMiss: null, moveAlarms: 0, breaks180: 0, ...o });
const session = (o, more) => TT.sessionResult(sum(o), more), hears = (why, x, verdict, alarms, tip) => says(why, { ...x, second: x.alarms }, verdict, alarms, tip);
test('Finished', () => {
  const list = n => Array.from({ length: n }, () => MOVE), miss = (dir, n) => ({ commonMiss: { dir, n } });
  hears('as designed', session({ shots: 38, graded: 38, clean: 34, moved: 3, jerked: 1, ...miss('low-left', 3) }), '34 of 38 clean', '', 'Most shots that moved went low left. Press straight back.');
  hears('an alarm comes first', session({ shots: 40, graded: 38, clean: 34, moved: 4, unsafeShots: 2, ...miss('low', 6) }, { alarms: list(2) }), '34 of 38 clean', '2 alarms', FRAME);
  hears('all clean with an alarm: no praise', session({ shots: 9, graded: 9, clean: 9 }, { alarms: [TURN] }), '9 of 9 clean', '1 alarm', TURNED);
  hears('the trigger before the frame', session({ shots: 6, graded: 6, clean: 6 }, { alarms: [FIRST] }), '6 of 6 clean', '1 alarm', ORDER);
  hears('no shots', session({}), 'No shots yet', '', 'Fire some shots first.');
  hears('no shots, an alarm', session({}, { alarms: list(1) }), 'No shots yet', '1 alarm', FRAME);
  hears('every shot in an alarm', session({ shots: 2, unsafeShots: 2 }, { alarms: list(1) }), '2 shots', '1 alarm', FRAME);
  hears('no motion data', session({ shots: 7, unmeasured: 7 }), '7 shots', '', DATA);
  hears('one shot', session({ shots: 1, graded: 1, clean: 1 }), '1 of 1 clean', '', 'A clean start. Fire a few more.');
  hears('one shot, a miss', session({ shots: 1, graded: 1, jerked: 1, ...miss('high-right', 1) }), '0 of 1 clean', '', 'One shot went high right. Press straight back.');
  hears('misses in all directions', session({ shots: 9, graded: 9, clean: 5, moved: 4, ...miss('low', 2) }), '5 of 9 clean', '', '4 shots were not clean. Press straight back.');
  hears('all clean', session({ shots: 5, graded: 5, clean: 5 }), '5 of 5 clean', '', 'All clean. Now try another drill.');
  hears('clean, some not measured', session({ shots: 7, graded: 6, clean: 6, unmeasured: 1 }), '6 of 6 clean', '', 'One shot is not graded: no motion data.');
  const len = ms => session({}, { ms }).length, time = ms => session({}, { ms }).rows[0][1];
  check('the length in words', [0, 1000, 59000, 60000, 660000, 5340000, 7500000, 90000000].map(len).join() === '0 seconds,1 second,59 seconds,1 minute,11 minutes,89 minutes,2 h 5 min,25 h 0 min', [0, 1000, 59000, 60000, 660000, 5340000, 7500000, 90000000].map(len));
  check('and in Details', [3000, 660000, 7500000].map(time).join() === '0:03,11:00,2:05:00', [3000, 660000, 7500000].map(time));
  const rows = (o, more) => session(o, { rule180: false, alarms: [PRESS], ...more }).rows.map(r => r.join(': ')).join(', ');
  check('the details', rows({ shots: 4, graded: 3, clean: 2, moved: 1, unsafeShots: 1, avgDev: .5, bestDev: .1, moveAlarms: 1, ...miss('low-left', 1) }) === 'Time: 0:00, Shots: 4, Clean: 2 (67%), Moved: 1 (33%), Jerked: 0 (0%), Shots in an alarm: 1, Most common direction: low left (1), Average movement: 0.50°, Steadiest shot: 0.10°, Movement alarms: 1', rows({ shots: 4, graded: 3, clean: 2, moved: 1, unsafeShots: 1, avgDev: .5, bestDev: .1, moveAlarms: 1, ...miss('low-left', 1) }));
  const counts = more => rows({}, more).split('0.00°, ').pop().replace(/^.*Steadiest shot: —, /, '');
  check('the alarms add up to the number beside the verdict, whatever the engine has counted', session({ moveAlarms: 9, breaks180: 9 }, { alarms: [MOVE, TURN, PRESS, SWING, FIRST] }).alarms === '5 alarms' && counts({ alarms: [MOVE, TURN, PRESS, SWING, FIRST] }) === 'Movement alarms: 3, Trigger before the frame: 1, 180 alarms: 1', counts({ alarms: [MOVE, TURN, PRESS, SWING, FIRST] }));
  check('180 alarms has a row when the rule is on, or when there was one', counts({ alarms: [] }) === 'Movement alarms: 0' && counts({ alarms: [], rule180: true }) === 'Movement alarms: 0, 180 alarms: 0', counts({ alarms: [] }));
  check('without a graded shot there is no percentage', /Clean: 0 \(—\)/.test(rows({ shots: 1, unmeasured: 1 })));
});

test('real runs', async () => {
  const r = new Rig(), look = () => { const v = r.engine.view(); return TT.runResult(v.drillRuns[v.drillRuns.length - 1], { shots: v.shots, runs: v.drillRuns, alarms: noted }); };
  const noted = []; r.events.push = e => { if (e.type === 'alarmStart') noted.push({ t: e.t, end: e.t + 1, kind: TT.alarmKind(e, r.engine.view(), r.engine.status()) }); return Array.prototype.push.call(r.events, e); };
  const live = async id => { r.startDrill(id, 1); await r.onFrame(); r.until(s => s.drill.phase === 'live', 6000); };
  await r.onFrame(); await r.press(); await live('bill');   // a shot of the session before the run must not shift the directions
  await r.presses(3); await r.onTrigger(); await r.pull(30); r.motion(-15, 0, 6); await r.pull(75); await r.liftAll(); await r.presses(2); await r.onFrame();
  let x = look(), s = r.engine.view().shots.find(a => a.grade !== 'Clean');
  check('Bill Drill: shot 4 and its direction from the engine', x.verdict === '5 of 6 clean' && s.dir === 'right' && x.tip === 'Shot 4 went right. Press straight back.' && x.marks[3].dir === 'right', [x.verdict, x.tip, s]);
  r.startDrill('lowready', 1); await r.onFrame();
  for (let rep = 1; rep <= 5; rep++) {
    r.until((a, n) => a.drill.phase === 'live' && a.drill.rep === n, 6000, rep); await r.press();
    if (rep === 2) { await r.onTrigger(); await r.pull(30); r.motion(-15, 0, 6); await r.pull(75); await r.liftAll(); } else await r.press();
    await r.onFrame(); r.wait(900); if (rep < 5) { await r.press(); await r.onFrame(); }      // an early shot between the reps
  }
  x = look(); check('Low Ready: the shots between the reps do not shift the directions', x.marks.map(m => m.state + m.dir).join() === 'ok,missright,ok,ok,ok' && x.verdict === '9 of 10 clean' && /^4 shots came before the beep/.test(x.tip), x);
  await live('bill'); await r.offFrame(); r.wobble(80); await r.presses(6); await r.onFrame(); x = look();
  check('an alarm: verdict, tip, marks', x.verdict === '1 alarm' && x.second === '6 shots' && x.tip === FRAME && x.marks.every(m => m.state === 'alarm'), x);
  await live('bill'); await r.presses(2); await r.onTrigger(); await r.pull(30); r.wobble(80, 30); await r.pull(75); await r.liftAll(); await r.presses(3); await r.onFrame(); x = look();
  check('moving during the third press: hold still', x.verdict === '1 alarm' && x.tip === STILL && x.marks[2].state === 'alarm', [x, noted]);
  await live('bill'); await r.presses(2); await r.onTrigger(); r.wobble(80, 30); await r.pull(75); await r.liftAll(); await r.presses(3); await r.onFrame(); check('moving with the finger only resting on the trigger: the frame', look().tip === FRAME, noted);
  await live('bill'); await r.presses(5); await r.onTrigger(); await r.pull(75); r.wobble(80, 30); await r.onFrame(); check('moving after the shot with the finger still on the trigger: the frame', look().tip === FRAME, noted);
  await live('transitions'); await r.presses(3); await r.offFrame(); r.wobble(80); await r.presses(7); await r.onFrame(); check('Transitions, the finger lifted for the swing: keep it on the trigger', look().tip === STAY, noted);
  await live('transitions'); await r.offFrame(); r.wobble(80); await r.presses(10); await r.onFrame(); check('... before the first shot: the frame', look().tip === FRAME, noted);
  await live('transitions'); await r.presses(10); await r.offFrame(); r.wobble(80); await r.onFrame(); check('... after the tenth: the frame', look().tip === FRAME, noted);
  r.pause(true); r.pause(false); await r.onTrigger(); check('the trigger before the frame', noted[noted.length - 1].kind === 'first', noted); await r.onFrame();
  const before = r.engine.view().drillRuns.length, shots = r.engine.view().tally.shots; await live('bill'); await r.presses(3); r.pause(true);
  const sum = TT.sessionResult(TDT.summarize(r.engine.view()), {}); check('a cancelled run gives no result, and its shots count in the session', r.engine.view().drillRuns.length === before && r.engine.status().result === null && r.engine.view().tally.shots === shots + 3 && / of \d+ clean$/.test(sum.verdict), [sum.verdict, r.engine.view().tally]);
});
