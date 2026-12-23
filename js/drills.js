// The drills as the page shows them: names and texts, the rows of the results. No DOM.
(TT => {
'use strict';
// D-93 order; the position is the number of the drill. sub: the line under its name. go: the command after the start beep
// (js/command.js), at most 19 characters. lowStart: the drill starts with the muzzle low, so the trainer does not ask for Set
// downrange. The page of the drill (js/screens/picker.js) shows three steps, [picture in stepPics(), command, sentence], and a
// note. A step names the command by its key in COMMANDS, so that the page and the trainer use the same words.
const DRILL_MODES = [
  { id: 'freestyle', name: 'Freestyle', sub: 'Practice, no timer', note: 'No timer and no beep. Good for a first try.', steps: [
    ['move', 'safe', 'Finger flat on the frame. Walk and turn as you like.'],
    ['press', 'trigger', 'Stop first. Hold still while you press.'],
    ['frame', 'shot', 'Put it back before you move again.']] },
  { id: 'lowready', name: 'Low Ready', sub: 'Beep, raise, two shots', go: 'RAISE, FIRE TWO', lowStart: true, note: 'It times you from the beep to your first shot.', steps: [
    ['waitLow', 'wait', 'Muzzle low. Finger on the frame.'],
    ['raise', 'go', 'Raise first. Hold still for each shot.'],
    ['lower', 'back', 'Three beeps: lower. Do it five times.']] },
  { id: 'box', name: 'Box Drill', sub: 'Shoot, walk, shoot', go: 'FIRE TWO OR MORE', note: 'Mark four spots on the floor before you start. Always face the targets.', steps: [
    ['fire2', 'go', 'Start at spot 1, after the beep.'],
    ['frameBeeps', 'back', 'Three beeps tell you to walk.'],
    ['box', 'move', 'Finger on the frame. Then 3, 4 and back to 1.']] },
  { id: 'bill', name: 'Bill Drill', sub: 'Six fast shots', go: 'FIRE SIX', note: 'The timer stops at shot six.', steps: [
    ['wait', 'wait', 'Finger on the frame.'],
    ['fire6', 'go', 'As fast as you can hold still.'],
    ['frame', 'back', 'This ends the run and shows your result.']] },
  { id: 'transitions', name: 'Transitions', sub: 'Two shots per target', go: 'RAISE, FIRE TWO', lowStart: true, note: 'Put up two or three targets before you start. After shot ten, put your finger on the frame.', steps: [
    ['waitLow', 'wait', 'Muzzle low. Finger on the frame.'],
    ['raise', 'go', 'Two at the first target.'],
    ['swing', 'target', 'The finger may stay on the trigger. Five pairs.']] },
];
const DRILL_KEY = 'tdt.drill';                        // the selected drill, remembered on the phone (D-98 i); not a setting
const drillMode = id => DRILL_MODES.find(m => m.id === id) || null;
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
function loadDrillChoice() {
  try { const v = localStorage.getItem(DRILL_KEY); if (v && drillMode(v)) TT.drillSel = v; } catch (e) {}
}

Object.assign(TT, { drillMode, DRILL_MODES, boxRows, lowReadyRows, transitionsRows, secs2, DRILL_KEY, loadDrillChoice });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/drills.js'] = '1.0.0';   // written by scripts/stamp.js
