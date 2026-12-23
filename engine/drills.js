// The drills.
(E => {
  'use strict';

  // delayMs: random start-beep delay [lo, hi] once the finger is on the frame (D-98 a). A def with ready: false
  // would be rejected by startDrill().
  // Per-rep drills (a def with `reps`): `reps` reps of at least `shotsPerRep` shots; the cue (or, after the last rep,
  // the end) comes `cueHoldMs` after the finger is back on the frame. `cue` names the drillCue; `next` says what
  // follows it: 'standby' (Low Ready, D-96: the next rep's beep is delayMs after the cue) or 'live' (Box Drill, D-95:
  // the next position is live at once, no beep). In Box data a "rep" is a shooting position.
  // `shareable` (Low Ready): replay only (D-165); with a wall time at startDrill the run is a shared run, see below.
  // Single-string drills (a def with `shots`, Bill and Transitions): one beep, `shots` shots, timer stopped at the last.
  // `pairShots` (Transitions, D-112 j) adds pair splits and transitions to the result; `onTriggerFree` (Transitions,
  // D-111, D-112 d) suspends the move alarm while the finger is on the trigger from the first shot to the last.
  const DRILL_DEFS = Object.freeze({
    bill:     Object.freeze({ delayMs: Object.freeze([1000, 4000]), shots: 6, ready: true }),
    transitions: Object.freeze({ delayMs: Object.freeze([2000, 5000]), shots: 10, pairShots: 2, onTriggerFree: true,
                                 ready: true }),
    lowready: Object.freeze({ delayMs: Object.freeze([2000, 5000]), reps: 5, shotsPerRep: 2, cueHoldMs: 750,
                              cue: 'lowready', next: 'standby', shareable: true, ready: true }),
    box:      Object.freeze({ delayMs: Object.freeze([1000, 4000]), reps: 5, shotsPerRep: 2, cueHoldMs: 0,
                              cue: 'move', next: 'live', ready: true }),
  });
  // A run a pause or cancel interrupts: live, finishing, or standby once the delay has started (D-102).
  const drillActive = d => !!d && (d.phase === 'live' || d.phase === 'finishing' || (d.phase === 'standby' && d.dueAt != null));

  Object.assign(E, { DRILL_DEFS, drillActive });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/drills.js'] = '1.0.0';   // written by scripts/stamp.js
