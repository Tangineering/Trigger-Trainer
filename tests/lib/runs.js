// Made-up results of a drill, in the form that the engine gives (docs/spec/drills.md, "Results"), for the tests of what the page
// says about them. run('lowready', 'C C, C Mlow-left, ...'): the shots, with a comma between two reps. C = Clean, M = Moved and
// J = Jerked with a direction, - = not measured, ! = fired in an alarm. shotsOf(run) is the list of shots of the engine.
const FIRST = 600, SPLIT = 400, NEXT = 800, REACTION = 1100;
let n = 0;
function shot(text, t) {
  const [, kind, dir, unsafe] = text.match(/^([CMJ-])([a-z-]*)(!?)$/);
  return { t, grade: { C: 'Clean', M: 'Moved', J: 'Jerked', '-': 'Not measured' }[kind], dev: kind === '-' ? null : { C: .3, M: 1.2, J: 3 }[kind] + (++n % 97) / 1000, dir, unsafe: !!unsafe };
}
const list = new WeakMap();
const plain = s => ({ grade: s.grade, dev: s.dev, unsafe: s.unsafe });
function run(id, text, more = {}) {
  const base = { drill: id, seed: 1, beepT: 1000, early: 0, alarms: 0, withAlarm: false, endT: 30000 }, all = [];
  let r;
  if (id === 'bill' || id === 'transitions') {
    let t = 1000 + FIRST - SPLIT; const pairs = id === 'transitions', splits = [];
    text.split(' ').forEach((x, i) => { const gap = pairs && i && i % 2 === 0 ? NEXT : SPLIT; t += gap; if (i) splits.push(gap); all.push(shot(x, t)); });
    r = { ...base, first: FIRST, splits, total: t - 1000, shots: all.map(plain) };
    if (pairs) Object.assign(r, { pairSplits: splits.filter((_, i) => i % 2 === 0), transitions: splits.filter((_, i) => i % 2), avgTransition: NEXT });
  } else {
    const box = id === 'box', reps = text.split(/, ?/).map((rep, k) => {
      const from = 1000 + k * 4000, shots = rep.split(' ').map((x, i) => shot(x, from + REACTION + i * SPLIT)), splits = shots.slice(1).map(() => SPLIT), withAlarm = shots.some(s => s.unsafe);
      all.push(...shots);
      return { rep: k + 1, beepT: box && k ? null : from, shots: shots.map(plain), early: 0, alarms: +withAlarm, withAlarm, ...(box ? { startT: from, time: REACTION, splits } : { reaction: REACTION, split: splits.length ? SPLIT : null }) };
    });
    r = { ...base, reps, total: 20300, ...(box ? {} : { avgReaction: REACTION, bestReaction: REACTION }) };
  }
  Object.assign(r, more); list.set(r, all); return r;
}
const shotsOf = r => list.get(r).map(s => ({ ...s, h: s.dev === null ? null : s.dev, v: 0, motion: s.dev !== null }));
module.exports = { run, shotsOf };
