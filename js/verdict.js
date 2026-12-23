// What the results say: one verdict, one tip, a mark for each shot or rep, and the details. No DOM, so that
// tests/engine/verdict.test.js checks every verdict and every tip in Node. A grade always comes from the engine.
(TT => {
'use strict';
const { DRILL_MODES } = TT;

/* ======================= words ======================= */
/** A time: 2.68 s, and from one minute on 12:34 min. */
const time = ms => (ms < 59995 ? (ms / 1000).toFixed(2) + ' s' : `${Math.floor(Math.round(ms / 1000) / 60)}:${String(Math.round(ms / 1000) % 60).padStart(2, '0')} min`);
const inMark = ms => time(ms).replace(' min', '');            // a mark has little room
const timeOr = ms => (ms == null ? '—' : time(ms));
const short = ms => (ms / 1000).toFixed(2).replace(/^0(?=\.)/, '');
const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
/** The length of a session in words. */
function length(ms) {
  const s = Math.max(0, Math.round(ms / 1000)), m = Math.floor(s / 60);
  return s < 60 ? some(s, 'second') : m < 90 ? some(m, 'minute') : `${Math.floor(m / 60)} h ${m % 60} min`;
}
const clock = ms => { const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), two = n => String(n).padStart(2, '0'); return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`; };

const graded = s => !s.unsafe && s.dev !== null;            // D-45: a shot in an alarm does not enter the grades; dev is null without motion data
const isClean = s => graded(s) && s.grade === 'Clean', isMiss = s => graded(s) && s.grade !== 'Clean';

/* ======================= tips ======================= */
const BACK = 'Press straight back.', NO_DATA = 'no motion data.';
/** The kinds of alarm with their tips. Of two kinds that are equally frequent, the one that stands first gives the tip. */
const ALARM_TIPS = {
  turn: 'Keep the muzzle on the targets.', frame: 'Put your finger on the frame before you move.', press: 'Hold still while you press.',
  swing: 'Keep your finger on the trigger while you swing.', first: 'Finger on the frame first, then the trigger.' };
/** The kind of an alarm. e: the alarmStart event; v, d: view() and status() at that moment.
 *  'first': the trigger before the frame; 'press': the phone moved during a pull. After the break the finger belongs on the frame, so
 *  that is 'frame' again. 'swing': the finger left the trigger in the free window of Transitions, where it may stay. */
function alarmKind(e, v, d) {
  if (e.reason === '180') return 'turn';
  if (!v.armed) return 'first';
  if (v.inPress && !v.fired) return 'press';
  return d && d.phase === 'live' && d.shots && TDT.DRILL_DEFS[d.drill].onTriggerFree ? 'swing' : 'frame';
}
const ofKind = (alarms, ...kinds) => alarms.filter(a => kinds.includes(a.kind)).length;
/** The alarm that a student should work on: the most frequent kind. */
const alarmTip = alarms => ALARM_TIPS[!alarms.length ? 'frame' : Object.keys(ALARM_TIPS).reduce((a, b) => (ofKind(alarms, b) > ofKind(alarms, a) ? b : a))];
const upper = s => s[0].toUpperCase() + s.slice(1);
const notGraded = n => (n === 1 ? 'One shot is' : `${n} shots are`) + ' not graded: ' + NO_DATA;
/** The direction that more than half of n misses have, or ''. */
function mostly(dirs, n) {
  const count = {}; dirs.filter(Boolean).forEach(d => { count[d] = (count[d] || 0) + 1; });
  const [dir, k] = Object.entries(count).sort((a, b) => b[1] - a[1])[0] || ['', 0];
  return k > n / 2 ? dir : '';
}
const missed = (n, dir) => (dir ? `Most shots that moved went ${dir}.` : `${n} shots were not clean.`);

/* ======================= one run of a drill ======================= */
/** The shots of a run with their directions. The result of the engine has none, so they come from its list of shots, which
 *  holds the last 200. A shot that is not found there has no direction. */
function withDirs(list, from, shots) {
  const later = shots.filter(s => s.t >= from);
  return list.map((x, i) => { const s = later[i]; return { ...x, dir: s && s.dev === x.dev && s.grade === x.grade ? s.dir.replace('-', ' ') : '' }; });
}
/** The parts of a run, one for each mark: { label, place: its name in a sentence, lines, shots, alarm }. */
function partsOf(r, shots) {
  if (r.reps) return r.reps.map((p, i) => {
    const box = !!p.splits, last = box && i > 0 && i === r.reps.length - 1, n = p.shots.length;
    return { label: box ? `Spot ${last ? 1 : p.rep}` : `Rep ${p.rep}`, place: last ? 'Last spot' : `${box ? 'Spot' : 'Rep'} ${p.rep}`, alarm: p.withAlarm, shots: withDirs(p.shots, box ? p.startT : p.beepT, shots),
      lines: [inMark(box ? p.time : p.reaction), n > 2 ? `${n} shots` : box ? (p.splits.length ? '+' + inMark(p.splits[0]) : '') : p.split == null ? '' : '+' + inMark(p.split)].filter(Boolean) };
  });
  const all = withDirs(r.shots, r.beepT, shots);
  if (r.pairSplits) return r.pairSplits.map((ms, i) => ({ label: `Pair ${i + 1}`, place: `Pair ${i + 1}`, shots: all.slice(2 * i, 2 * i + 2),
    lines: ['+' + inMark(ms), i < r.transitions.length ? 'next ' + inMark(r.transitions[i]) : ''].filter(Boolean) }));
  return all.map((s, i) => ({ label: String(i + 1), place: '', shots: [s], lines: [i ? '+' + inMark(r.splits[i - 1]) : inMark(r.first)] }));
}
/** state: 'alarm', 'miss' (with the direction of the worst shot), 'ok' (every shot is Clean), 'none' (not all are graded). */
function markOf(p) {
  const worst = p.shots.filter(isMiss).sort((a, b) => b.dev - a.dev)[0];
  const state = p.alarm || p.shots.some(s => s.unsafe) ? 'alarm' : worst ? 'miss' : p.shots.every(isClean) ? 'ok' : 'none', dir = state === 'miss' ? worst.dir : '';
  const says = { alarm: 'alarm', miss: 'not clean' + (dir ? ', ' + dir : ''), ok: 'clean', none: 'not graded' }[state];
  return { label: p.label, lines: p.lines, state, dir, says: [p.place || `Shot ${p.label}`, says, ...p.lines].join(', ') };
}
function missTip(r, parts) {
  const misses = parts.flatMap(p => p.shots.map((s, i) => ({ s, p, i }))).filter(x => isMiss(x.s)), n = misses.length;
  // In Transitions the first shot of a later pair follows a swing.
  const swing = !!r.pairSplits && misses.filter(x => x.i === 0 && x.p !== parts[0]).length > n / 2, advice = swing ? 'Stop the swing, then press.' : BACK;
  if (n > 1) return `${missed(n, mostly(misses.map(x => x.s.dir), n))} ${advice}`;
  const { s, p, i } = misses[0], went = s.dir ? `went ${s.dir}` : 'was not clean';
  const which = ORDER[i] ? `the ${ORDER[i]} shot` : i === p.shots.length - 1 ? 'the last shot' : `shot ${i + 1}`;
  return (p.place ? `${p.place}: ${which} ${went}. ` : `Shot ${p.label} ${went}. `) + advice;
}
/** The one tip of a run. An alarm comes first, then a shot before the beep, then accuracy, and speed only when all is well. */
function runTip(r, parts, c, alarms) {
  if (r.withAlarm || c.unsafe) {
    const marked = parts.filter(p => p.alarm), tip = alarmTip(alarms);
    return marked.length === 1 ? `${marked[0].place}: ${tip[0].toLowerCase() + tip.slice(1)}` : tip;
  }
  if (!c.graded) return upper(`not graded: ${NO_DATA}`);
  if (r.early) return `${r.early === 1 ? 'One shot' : r.early + ' shots'} came before the beep. Wait for it.`;
  if (c.clean < c.graded) return missTip(r, parts);
  if (c.unmeasured) return notGraded(c.unmeasured);
  return 'All clean. ' + ((DRILL_MODES.find(m => m.id === r.drill) || {}).next || 'Do it again.');
}
function gradeRows(c) {
  return [['Clean', c.clean], ['Moved', c.moved], ['Jerked', c.jerked], ...(c.unsafe ? [['Shots in an alarm', c.unsafe]] : []), ...(c.unmeasured ? [['Not graded, no motion data', c.unmeasured]] : [])];
}
/** Details of a run. `runs` are the runs of the session: the bests cover those of this drill without an alarm (D-100). */
function runRows(r, c, runs) {
  const safe = runs.filter(x => x.drill === r.drill && !x.withAlarm), best = list => (list.length ? Math.min(...list) : null);
  const rows = !r.reps ? [['First shot', time(r.first)], r.pairSplits ? ['Average transition', timeOr(r.avgTransition)] : ['Splits', r.splits.map(short).join(' · ') + ' s']]
    : 'avgReaction' in r ? [['Average reaction', timeOr(r.avgReaction)], ['Best reaction', timeOr(r.bestReaction)]]
    : r.reps.filter(p => p.splits.length > 1).map(p => [`Splits, ${p.rep === r.reps.length ? 'last spot' : 'spot ' + p.rep}`, p.splits.slice(0, 4).map(short).join(' · ') + (p.splits.length > 4 ? ' …' : ' s')]);
  rows.push(['Total', time(r.total)], 'avgReaction' in r ? ['Best average this session', timeOr(best(safe.map(x => x.avgReaction).filter(x => x != null)))] : ['Best total this session', timeOr(best(safe.map(x => x.total)))]);
  return [...rows, ...gradeRows(c), ['Shots before the beep', r.early], ['Alarms', r.alarms]];
}
/** Everything that the results of a run show.
 *  r: the result of the engine; shots, runs: view().shots and view().drillRuns; alarms: TT.alarms, every alarm of the session.
 *  { title, verdict, alarm: the verdict is an alarm, second, tip, marks, rows } */
function runResult(r, { shots = [], runs = [], alarms = [] } = {}) {
  const parts = partsOf(r, shots), all = parts.flatMap(p => p.shots), n = f => all.filter(f).length;
  const c = { graded: n(graded), clean: n(isClean), moved: n(s => graded(s) && s.grade === 'Moved'), jerked: n(s => graded(s) && s.grade === 'Jerked'), unsafe: n(s => s.unsafe), unmeasured: n(s => !s.unsafe && !graded(s)) };
  const score = c.graded ? `${c.clean} of ${c.graded} clean` : some(all.length, 'shot'), alarm = !!(r.withAlarm || c.unsafe);
  const m = DRILL_MODES.find(x => x.id === r.drill), speed = 'avgReaction' in r ? timeOr(r.avgReaction) + ' to first shot' : time(r.total);
  return { title: m ? m.name : r.drill, alarm, verdict: alarm ? some(Math.max(1, r.alarms), 'alarm') : score, second: alarm ? score : speed,
    tip: runTip(r, parts, c, alarms.filter(a => (a.end === null || a.end > r.beepT) && a.t <= r.endT)), marks: parts.map(markOf), rows: runRows(r, c, runs) };
}

/* ======================= the session ======================= */
const FEW = 5;                                         // shots: with fewer the tip asks for more
/** Everything that Finished shows. m: TDT.summarize(); ms: its length; alarms: TT.alarms; rule180: the setting.
 *  { verdict, alarms: '2 alarms' or '', tip, length, rows } */
function sessionResult(m, { ms = 0, alarms = [], rule180 = true } = {}) {
  const turns = ofKind(alarms, 'turn'), first = ofKind(alarms, 'first');
  const misses = m.moved + m.jerked, dir = m.commonMiss && m.commonMiss.n > misses / 2 ? m.commonMiss.dir.replace('-', ' ') : '';
  const tip = alarms.length || m.unsafeShots ? alarmTip(alarms)
    : !m.shots ? 'Fire some shots first.'
    : !m.graded ? upper(`not graded: ${NO_DATA}`)
    : misses ? `${misses > 1 ? missed(misses, dir) : dir ? `One shot went ${dir}.` : 'One shot was not clean.'} ${BACK}`
    : m.unmeasured ? notGraded(m.unmeasured)
    : m.graded < FEW ? 'A clean start. Fire a few more.' : 'All clean. Now try another drill.';
  const pct = n => `${n} (${m.graded ? Math.round(100 * n / m.graded) + '%' : '—'})`, deg = x => (x === null ? '—' : x.toFixed(2) + '°');
  const rows = [['Time', clock(ms)], ['Shots', m.shots], ...gradeRows({ clean: pct(m.clean), moved: pct(m.moved), jerked: pct(m.jerked), unsafe: m.unsafeShots, unmeasured: m.unmeasured }),
    ['Most common direction', m.commonMiss ? `${m.commonMiss.dir.replace('-', ' ')} (${m.commonMiss.n})` : '—'], ['Average movement', deg(m.avgDev)], ['Steadiest shot', deg(m.bestDev)],
    ['Movement alarms', ofKind(alarms, 'frame', 'press', 'swing')], ...(first ? [['Trigger before the frame', first]] : []), ...(rule180 || turns ? [['180 alarms', turns]] : [])];
  return { verdict: !m.shots ? 'No shots yet' : m.graded ? `${m.clean} of ${m.graded} clean` : some(m.shots, 'shot'), alarms: alarms.length ? some(alarms.length, 'alarm') : '', tip, length: length(ms), rows };
}

Object.assign(TT, { alarmKind, runResult, sessionResult });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/verdict.js'] = '1.0.0';   // written by scripts/stamp.js
