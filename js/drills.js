// The drills as the page shows them: names and texts. No DOM.
(TT => {
'use strict';
// D-93 order; the position is the number of the drill. sub: the line under its name. go: the command after the start beep
// (js/command.js), at most 19 characters. lowStart: the drill starts with the muzzle low, so the trainer does not ask for Set
// downrange. The page of the drill (js/screens/picker.js) shows three steps, [picture in stepPics(), command, sentence], and a
// note. A step names the command by its key in COMMANDS, so that the page and the trainer use the same words.
// next: what to try after a run in which all is well (js/verdict.js).
const DRILL_MODES = [
  { id: 'freestyle', name: 'Freestyle', sub: 'Practice, no timer', note: 'No timer and no beep. Good for a first try.', steps: [
    ['move', 'safe', 'Finger flat on the frame. Walk and turn as you like.'],
    ['press', 'trigger', 'Stop first. Hold still while you press.'],
    ['frame', 'shot', 'Put it back before you move again.']] },
  { id: 'lowready', name: 'Low Ready', sub: 'Beep, raise, two shots', go: 'RAISE, FIRE TWO', next: 'Now raise a little faster.', lowStart: true, note: 'It times you from the beep to your first shot.', steps: [
    ['waitLow', 'wait', 'Muzzle low. Finger on the frame.'],
    ['raise', 'go', 'Raise first. Hold still for each shot.'],
    ['lower', 'back', 'Three beeps: lower. Do it five times.']] },
  { id: 'box', name: 'Box Drill', sub: 'Shoot, walk, shoot', go: 'FIRE TWO OR MORE', next: 'Do it again just like that.', note: 'Mark four spots on the floor before you start. Always face the targets.', steps: [
    ['fire2', 'go', 'Start at spot 1, after the beep.'],
    ['frameBeeps', 'back', 'Three beeps tell you to walk.'],
    ['box', 'move', 'Walk, then fire two. Then 3, 4 and back to 1.']] },
  { id: 'bill', name: 'Bill Drill', sub: 'Six fast shots', go: 'FIRE SIX', next: 'Now press a little faster.', note: 'The timer stops at shot six.', steps: [
    ['wait', 'wait', 'Finger on the frame.'],
    ['fire6', 'go', 'As fast as you can hold still.'],
    ['frame', 'back', 'This ends the run and shows your result.']] },
  { id: 'transitions', name: 'Transitions', sub: 'Two shots per target', go: 'RAISE, FIRE TWO', next: 'Now swing a little faster.', lowStart: true, note: 'Put up two or three targets before you start. After shot ten, put your finger on the frame.', steps: [
    ['waitLow', 'wait', 'Muzzle low. Finger on the frame.'],
    ['raise', 'go', 'Two at the first target.'],
    ['swing', 'target', 'The finger may stay on the trigger. Five pairs.']] },
];
const DRILL_KEY = 'tdt.drill';                        // the selected drill, remembered on the phone (D-98 i); not a setting
const drillMode = id => DRILL_MODES.find(m => m.id === id) || null;
TT.drillSel = 'freestyle';
function loadDrillChoice() {
  try { const v = localStorage.getItem(DRILL_KEY); if (v && drillMode(v)) TT.drillSel = v; } catch (e) {}
}

Object.assign(TT, { drillMode, DRILL_MODES, DRILL_KEY, loadDrillChoice });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/drills.js'] = '1.0.0';   // written by scripts/stamp.js
