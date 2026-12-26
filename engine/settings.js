// The settings with their defaults, and the timing constants.
(E => {
  'use strict';

  const DEFAULTS = Object.freeze({
    hand: 'right',       // 'right' => muzzle at screen right, rear at left
    moveDps: 25,         // rotation-rate alarm threshold, deg/s
    moveAcc: 1.5,        // linear-acceleration alarm threshold, m/s^2
    graceMs: 300,        // ignore motion this long after the finger leaves the frame
    offFrameDeg: 5,      // off the frame, muzzle drift (deg, roll ignored) past this from where it pointed when the loss of
                         // the frame was confirmed (REST_LOSS_DEBOUNCE_MS after the lift) alarms, however slow; D-56, 5° (D-81)
    jerkMs: 300,         // during a press, total movement longer than this alarms (one short jerk doesn't); D-47
    rule180: true,       // alarm when the muzzle points more than limit180Deg from downrange
    limit180Deg: 90,
    pullPx: 60,          // rearward finger travel (CSS px) that breaks the shot (D-71)
    steadyDeg: 0.75,     // aim-drift tolerance for a "clean" shot, deg
    volume: 0.8,
    debug: false,
    axisMode: 'auto',    // 'auto' (= 'ios', x/y/z order) | 'spec' | 'ios'
    flipH: false,
    flipV: false,
    beepHz: 1650,        // drill start beep pitch, Hz (page only, D-110)
    beepMs: 350,         // drill start beep length, ms (page only, D-110)
    classCycleMs: 8000,  // replay only (D-165): cycle of the shared Low Ready run; the page neither shows nor stores it
  });

  const K = Object.freeze({
    TRIGGER_FWD_PX: 40,          // trigger zone (and the guard's front edge) sit this many CSS px toward the muzzle (D-72, D-82)
    REST_LOSS_DEBOUNCE_MS: 60,   // contact flicker tolerance on the frame strip
    SLIDE_IN_FRACTION: 0.2,      // the trigger finger that slides this far into the frame strip (part of its height, from the
                                 // lower edge) leaves the trigger and counts on the frame, without a lift (D-192, D-193)
    RESET_FRACTION: 0.5,         // trigger re-arms after returning forward to this fraction of travel
    FOLLOW_THROUGH_MS: 350,      // keep tracing aim this long after the break
    PULL_START_FRACTION: 0.15,   // a press starts once the trigger is pulled this fraction of pullPx; the pull that is
                                 // graded too, counted from the lowest pull since contact or reset (D-152)
    PULL_LAG_MS: 150,            // the finger presses up to this long before the touch reports that much travel (D-163)
    PRESS_AFTER_BREAK_MS: 500,   // a press ends this long after the break
    ON_TRIGGER_CONFIRM_MS: 150,  // finger on trigger, not pulling: movement must last this long to alarm
                                 // (a slap moves the phone and the finger together; let the pull register)
    STALE_MOTION_MS: 250,        // sensor stream stalled: drop smoothed motion to zero
    EMA_TAU_S: 0.08,             // motion smoothing time constant
    MAX_DT_S: 0.1,
    TRACE_MAX: 1500,
    HYST_180_DEG: 5,             // a 180 alarm can clear only once the muzzle is this far back inside the limit
    ORIENT_GAP_MS: 1000,         // motion data gap this long (page hidden, sensor stall) invalidates downrange
    ORIENT_BRIDGE_MS: 300,       // longest motion gap bridged in the 180 orientation (mean of the rates before and
                                 // after); longer gaps are credited 300 ms, and gaps over ORIENT_GAP_MS clear downrange
    DRILL_BEEP_HOLD_MS: 350,     // a drill start beep waits until the finger has been on the frame this long, so it
                                 // never overlaps the OK tone (D-98 g, D-104)
    CLASS_JITTER_MS: 3000,       // replay only (D-165), shared run: a slot's beep is up to this much after its cycle start
    CLASS_JOIN_MS: 1500,         // replay only (D-165), shared run: a phone joins the first slot at least this far ahead
  });

  Object.assign(E, { DEFAULTS, K });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/settings.js'] = '1.0.0';   // written by scripts/stamp.js
