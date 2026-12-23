// The drills as the page shows them: names and texts, the status line, the rows of the results. No DOM.
(TT => {
'use strict';
const { DRILL_SVG = {} } = TT;

// D-93 order. An entry with ready: false would stay in the table but not be shown in the picker.
const DRILL_MODES = [
  { id: 'freestyle', name: 'Freestyle', sub: 'Today’s trainer — no timer',
    how: 'Finger flat on the frame to move; still and on the trigger to fire.', svg: DRILL_SVG.freestyle, ready: true },
  { id: 'lowready', name: 'Low Ready', sub: 'Five reps: beep, raise, two shots',
    how: 'Low ready, finger on the frame. On the beep raise and fire two; finger back on the frame; three beeps: back to low ready. Five reps.', svg: DRILL_SVG.lr, ready: true },
  { id: 'box', name: 'Box Drill', sub: 'Four corners, five positions',
    how: 'Mark four spots. From spot 1, on the beep fire two or more; finger back on the frame: three beeps, move to the next spot. Round the box and finish back at spot 1.', svg: DRILL_SVG.box, ready: true },
  { id: 'bill', name: 'Bill Drill', sub: 'Six shots from the beep',
    how: 'Finger on the frame. On the beep fire six, as fast as the phone stays still. Finger back on the frame to finish.', svg: DRILL_SVG.bill, ready: true },
  { id: 'transitions', name: 'Transitions', sub: 'Five pairs, target to target',
    how: 'Low ready, finger on the frame. On the beep raise and fire two at a target, then swing to the next with the finger on the trigger. Five pairs; finger back on the frame to finish.', svg: DRILL_SVG.transitions, ready: true },
];
const DRILL_KEY = 'tdt.drill';                        // the selected drill, remembered on the phone (D-98 i); not a setting
const drillMode = id => DRILL_MODES.find(m => m.id === id && m.ready) || null;
TT.drillSel = 'freestyle';
const secs2 = ms => (ms / 1000).toFixed(2);
const secsShort = ms => secs2(ms).replace(/^0(?=\.)/, '');
/** Low Ready results (D-96): one row per rep, then the run totals; reaction figures cover reps with no alarm. */
function lowReadyRows(r) {
  const rows = r.reps.map(p => {
    let v = `reaction ${secs2(p.reaction)} s · split ${secsShort(p.split)} s · `
          + p.shots.map(x => x.unsafe ? 'alarm' : x.grade).join(', ');     // D-45: shots in an alarm are not graded
    if (p.early > 0) v += ` · early ${p.early}`;
    if (p.withAlarm) v += ' · alarm';
    return [`Rep ${p.rep}`, v];
  });
  const sOrDash = x => x == null ? '—' : secs2(x) + ' s';
  rows.push(['Total', secs2(r.total) + ' s'],
            ['Average reaction (reps with no alarm)', sOrDash(r.avgReaction)],
            ['Best reaction (reps with no alarm)', sOrDash(r.bestReaction)]);
  return rows;
}
/** Box Drill results (D-95): one row per position, then the total (beep to the last shot at position 5). */
function boxRows(r) {
  const rows = r.reps.map(p => {
    const sp = p.splits.length === 1 ? `split ${secsShort(p.splits[0])} s`
                                     : `splits ${p.splits.map(secsShort).join(' · ')} s`;
    let v = `time ${secs2(p.time)} s · ${sp} · `
          + p.shots.map(x => x.unsafe ? 'alarm' : x.grade).join(', ');     // D-45: shots in an alarm are not graded
    if (p.early > 0) v += ` · early ${p.early}`;
    if (p.withAlarm) v += ' · alarm';
    return [p.rep === r.reps.length ? 'Spot 1 (last)' : `Spot ${p.rep}`, v];
  });
  rows.push(['Total (beep to last shot)', secs2(r.total) + ' s']);
  return rows;
}
// Transitions (D-112 j): pair splits (within a pair) and transitions (between pairs) instead of one splits row.
function transitionsRows(r) {
  return [
    ['First shot', secs2(r.first) + ' s'],
    ['Pairs', r.pairSplits.map(secsShort).join(' · ') + ' s'],
    ['Transitions', r.transitions.map(secsShort).join(' · ') + ' s'],
    ['Average transition', r.avgTransition == null ? '—' : secs2(r.avgTransition) + ' s'],
    ['Total', secs2(r.total) + ' s'],
    ['Shots', r.shots.map(x => x.unsafe ? 'alarm' : x.grade).join(' · ')],   // D-45: shots in an alarm are not graded
  ];
}
// The words of the status line for each step that needs its own; d = status() of the engine, whose steps are explained in
// engine/drills.js. A step without an entry for its drill takes the text under `other`, which has one for every step.
const DRILL_LINE = {
  other: {                                        // Bill; `move` and `target` are for a new drill, no present one takes them
    place: (d, name) => `${name} · finger on the frame, wait for the beep`, wait: (d, name) => `${name} · finger on the frame, wait for the beep`,
    go: () => 'Go', move: () => 'Move to the next spot', target: () => 'Next target',
    again: d => `Shot ${d.shots} of ${d.need}`, frame: () => 'Finger back on the frame', keep: () => 'Hold…', done: () => 'Done',
  },
  lowready: {                                     // D-96
    place: d => `Rep 1 of ${d.reps} · finger on the frame`, wait: d => `Rep ${d.rep} of ${d.reps} · wait for the beep`,
    go: () => 'Go — raise and fire two', again: () => 'Shot 1 of 2 — fire again',
  },
  box: {                                          // D-95, D-107; positions are reps in the data
    go: d => (d.rep === 1 ? `Spot 1 of ${d.reps}` : d.rep === d.reps ? 'Back at spot 1' : `Move to spot ${d.rep}`) + ` · fire ${d.need} or more`,
    move: d => DRILL_LINE.box.go(d),
    again: d => `${d.rep === d.reps ? 'Spot 1 (last)' : `Spot ${d.rep}`} · shot ${d.shots} of ${d.need}`,
    frame: d => (d.rep === d.reps ? 'Finger on the frame to finish' : 'Finger on the frame to move'),
  },
  transitions: {                                  // D-112 k: pairs of shots, target to target
    go: () => 'Go — two at the first target', again: d => `Target ${d.target} · fire again`,
    target: () => 'Next target · finger may stay on the trigger',
  },
};
function drillLineText(d) {
  if (!d) return '';
  if (d.phase === 'standby' && TT.drillCancelled) return 'Cancelled · finger on the frame to restart';
  const m = DRILL_MODES.find(x => x.id === d.drill), own = DRILL_LINE[d.drill];
  return ((own && own[d.step]) || DRILL_LINE.other[d.step])(d, m ? m.name : d.drill);
}

function loadDrillChoice() {
  try { const v = localStorage.getItem(DRILL_KEY); if (v && drillMode(v)) TT.drillSel = v; } catch (e) {}
}

Object.assign(TT, { drillMode, DRILL_MODES, boxRows, lowReadyRows, transitionsRows, secs2, drillLineText, DRILL_KEY,
  loadDrillChoice });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/drills.js'] = '1.0.0';   // written by scripts/stamp.js
