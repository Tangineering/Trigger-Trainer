(function (globalThis, require) {
// ===== engine/settings.js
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

// ===== engine/geometry.js
// Zones and small mathematics: the hit test, rounding, freshness of the rotation data, orientation.
(E => {
  'use strict';
  const { K } = E;

  // Fractions of the viewport for a RIGHT-handed layout (muzzle at x=1). Left-handed mirrors x.
  // Only 'rest' and 'trigger' are touch-sensitive; the rest are drawing only.
  // 'trigger' and 'guard' also take a fixed pixel offset toward the muzzle: use zoneFor(name, vw) (D-71, D-72).
  const ZONES = Object.freeze({
    slide:   { x: .02, y: .03, w: .96, h: .21 },
    frame:   { x: .23, y: .26, w: .75, h: .304 },
    grip:    { x: .00, y: .26, w: .24, h: .74 },
    guard:   { x: .24, y: .554, w: .32, h: .38 },   // rear end joins the grip's front edge; front edge + TRIGGER_FWD_PX
    rest:    { x: .31, y: .28, w: .65, h: .264 },
    trigger: { x: .28, y: .574, w: .28, h: .30 },  // + TRIGGER_FWD_PX; front edge = guard's front edge (D-87)
    target:  { x: .60, y: .55, w: .38, h: .43 },   // shot movement indicator, under the muzzle; clear of the guard (D-74)
    debug:   { x: .01, y: .30, w: .22, h: .66 },   // drawn over the grip (grip ignores touches)
  });

  /** Zone `name` in right-handed viewport fractions for a viewport `vw` CSS px wide, with the fixed
   *  pixel offsets applied: the trigger moves TRIGGER_FWD_PX toward the muzzle, and the guard's
   *  front edge moves with it (its rear end stays at the grip). Used by the engine's hit test and
   *  by the drawing of the page, so touch and pixels match. */
  function zoneFor(name, vw) {
    const z = ZONES[name], d = vw > 1 ? K.TRIGGER_FWD_PX / vw : 0;
    if (name === 'trigger') return { x: z.x + d, y: z.y, w: z.w, h: z.h };
    if (name === 'guard') return { x: z.x, y: z.y, w: z.w + d, h: z.h };
    return z;
  }
  const inZone = (p, z) => p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h;
  const norm360 = a => ((a % 360) + 360) % 360;
  const rnd = (x, q) => (x == null || !isFinite(x)) ? null : Math.round(x * q) / q;
  const rt = t => rnd(t, 1000);   // timestamps: 1 µs
  const r4 = x => rnd(x, 1e4);    // sensor values
  const r2 = x => rnd(x, 100);    // touch coordinates

  /* ---------- rotation data (WQ-062, D-151) ---------- */
  /** Does the motion input carry all three rotation rates? A phone with no gyroscope reports null rates. */
  const hasRotation = m => m.a != null && m.b != null && m.g != null;
  /** Is the last sample with rotation rates (time lastRotT, null = none yet) recent enough at time t? */
  const rotationFresh = (lastRotT, t) => lastRotT != null && t - lastRotT <= K.STALE_MOTION_MS;

  /* ---------- orientation: unit quaternions [w, x, y, z], device frame -> reference frame ---------- */
  /** Turn q in place by the body-frame rotation vector (ox, oy, oz), rad. The order of the terms decides the last digits
   *  of every recorded angle, so do not change it. */
  function turn(q, ox, oy, oz) {
    const th = Math.hypot(ox, oy, oz);
    if (!(th > 0)) return;
    const sn = Math.sin(th / 2) / th, c = Math.cos(th / 2), dx = ox * sn, dy = oy * sn, dz = oz * sn;
    const w = q[0], x = q[1], y = q[2], z = q[3];
    const nw = w * c - x * dx - y * dy - z * dz, nx = w * dx + x * c + y * dz - z * dy,
          ny = w * dy - x * dz + y * c + z * dx, nz = w * dz + x * dy - y * dx + z * c;
    const n = Math.hypot(nw, nx, ny, nz);
    q[0] = nw / n; q[1] = nx / n; q[2] = ny / n; q[3] = nz / n;
  }
  // Angle (deg) between R·ŷ and ŷ for a unit quaternion (roll about the muzzle axis ŷ leaves it unchanged).
  function muzzleAngle(q) {
    const x = q[1], z = q[3];
    return Math.acos(Math.max(-1, Math.min(1, 1 - 2 * (x * x + z * z)))) * 180 / Math.PI;
  }
  /** Muzzle angle (deg, roll ignored) between two orientations: that of conj(qRef) · q. */
  function muzzleAngleFrom(qRef, q) {
    const [aw, ax, ay, az] = qRef, [bw, bx, by, bz] = q;
    return muzzleAngle([aw * bw + ax * bx + ay * by + az * bz, aw * bx - ax * bw - ay * bz + az * by,
                        aw * by + ax * bz - ay * bw - az * bx, aw * bz - ax * by + ay * bx - az * bw]);
  }

  Object.assign(E, { turn, muzzleAngle, muzzleAngleFrom, ZONES, zoneFor, inZone, norm360, rt, r2, r4, hasRotation, rotationFresh });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/geometry.js'] = '1.0.0';   // written by scripts/stamp.js

// ===== engine/axis-estimate.js
// The advisory estimate of the gyro axis order. It changes no engine output.
(E => {
  'use strict';
  const { K, turn } = E;

  /* ---------- run-time gyro-axis estimate (advisory, D-57) ---------- */
  // Port of estimator E-2 with fused gravity from tests/axis-estimate.js (docs/PROPOSAL_2026-10-20.md
  // section 3): for each 0.5 s window (a new one every 0.25 s) integrate the raw rotationRate under all
  // 48 axis candidates (6 permutations x 8 sign combinations), rotate the window's first gravity vector
  // (accelerationIncludingGravity - acceleration) and compare it with the measured one at the window end.
  // The candidate with the smallest residual sum is the estimate. It reads raw alpha/beta/gamma only,
  // never axisMode, and emits no events: it changes no engine output.
  const AXIS_EST = Object.freeze({ WIN_S: 0.5, STEP_S: 0.25, GAP_S: 0.1, MIN_ROT_DEG: 5, MOVING_DPS: 10,
                                   NOTICE_WINDOWS: 8, NOTICE_MARGIN: 10 });
  const AXIS_CANDS = (() => {
    const RAW = ['a', 'b', 'g'], out = [];
    for (const perm of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) for (let s = 0; s < 8; s++) {
      const sign = [s & 1 ? -1 : 1, s & 2 ? -1 : 1, s & 4 ? -1 : 1];
      const p = perm.join(''), plus = sign.every(v => v > 0);
      const name = plus && p === '012' ? 'xyz' : plus && p === '120' ? 'spec'
        : perm.map((r, j) => (sign[j] > 0 ? '+' : '-') + RAW[r]).join('');
      out.push({ perm, sign, name });
    }
    return out;
  })();

  /** The axis order the estimate names when it clearly contradicts the mapping in use, else null. For a notice only:
   *  the mapping is never switched (D-52, D-57). */
  function axisMismatch(est, axisMode) {
    const used = axisMode === 'spec' ? 'spec' : 'xyz';
    return est && est.windows >= AXIS_EST.NOTICE_WINDOWS && est.margin >= AXIS_EST.NOTICE_MARGIN && est.cand !== used ? est.cand : null;
  }

  /** Streaming E-2 estimator. add(m) takes an engine motion input; result is null until a window counts. */
  function createAxisEstimator() {
    const D2R = Math.PI / 180, W = AXIS_EST;
    let buf, startT, res, motionS, windows, lastT, result;
    function reset() {
      buf = []; startT = -Infinity; res = new Float64Array(AXIS_CANDS.length);
      motionS = 0; windows = 0; lastT = null; result = null;
    }
    reset();

    // One window [0, j] of buf: integrate each candidate's rates, rotate g0, compare with g1.
    function score(j) {
      const g0 = buf[0].g, g1 = buf[j].g, q = [1, 0, 0, 0];
      for (let c = 0; c < AXIS_CANDS.length; c++) {
        const { perm, sign } = AXIS_CANDS[c];
        q[0] = 1; q[1] = q[2] = q[3] = 0;
        for (let k = 0; k < j; k++) {
          const r = buf[k].raw, dt = Math.min(buf[k + 1].t - buf[k].t, K.MAX_DT_S);
          turn(q, sign[0] * r[perm[0]] * D2R * dt, sign[1] * r[perm[1]] * D2R * dt, sign[2] * r[perm[2]] * D2R * dt);
        }
        const [w, x, y, z] = q;
        // g0 (reference frame) expressed in the device frame at the window end: R(q)^T g0.
        const R = [[1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
                   [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
                   [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]];
        let e2 = 0;
        for (let i = 0; i < 3; i++) {
          const e = R[0][i] * g0[0] + R[1][i] * g0[1] + R[2][i] * g0[2] - g1[i];
          e2 += e * e;
        }
        res[c] += e2;
      }
      windows++;
      let best = 0, run = -1;
      for (let c = 1; c < res.length; c++) if (res[c] < res[best]) best = c;
      for (let c = 0; c < res.length; c++) if (c !== best && (run < 0 || res[c] < res[run])) run = c;
      result = { cand: AXIS_CANDS[best].name, margin: res[best] > 0 ? res[run] / res[best] : (res[run] > 0 ? Infinity : 1),
                 motionS, windows };
    }

    function add(m) {
      const t = m.t / 1000, raw = [m.a || 0, m.b || 0, m.g || 0];
      if (lastT != null && Math.hypot(raw[0], raw[1], raw[2]) > W.MOVING_DPS) motionS += Math.min(t - lastT, K.MAX_DT_S);
      lastT = t;
      if (result) result.motionS = motionS;
      let g = null;
      if (m.ax != null && m.gx != null) {
        const v = [m.gx - m.ax, (m.gy || 0) - (m.ay || 0), (m.gz || 0) - (m.az || 0)], n = Math.hypot(v[0], v[1], v[2]) || 1;
        g = [v[0] / n, v[1] / n, v[2] / n];
      }
      if (t >= startT) buf.push({ t, raw, g });
      // Resolve every window that the buffered samples decide; buf[0] is the next window's first sample.
      for (;;) {
        if (!buf.length) break;
        const t0 = buf[0].t;
        let j = 0, ok = true, rot = 0;
        for (; j + 1 < buf.length && buf[j].t - t0 < W.WIN_S; j++) {
          const dt = buf[j + 1].t - buf[j].t;
          if (dt > W.GAP_S) { ok = false; break; }
          rot += Math.hypot(buf[j].raw[0], buf[j].raw[1], buf[j].raw[2]) * dt;
        }
        if (ok && buf[j].t - t0 < W.WIN_S) break;              // window still open: wait for more samples
        if (ok && rot >= W.MIN_ROT_DEG && buf.slice(0, j + 1).every(s => s.g)) score(j);
        startT = t0 + W.STEP_S;                                // next window starts 0.25 s later
        let k = 1;
        while (k < buf.length && buf[k].t < startT) k++;
        buf = buf.slice(k);
      }
      return result;
    }

    return { add, reset, get result() { return result; } };
  }

  Object.assign(E, { axisMismatch, createAxisEstimator });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/axis-estimate.js'] = '1.0.0';   // written by scripts/stamp.js

// ===== engine/grading.js
// The grade of one shot and the totals of a session.
(E => {
  'use strict';

  const NOT_MEASURED = 'Not measured';   // grade of a shot pressed without fresh rotation data

  function gradeShot(h, v, tol) {
    const dev = Math.hypot(h, v);
    const grade = dev <= tol ? 'Clean' : dev <= 2.5 * tol ? 'Moved' : 'Jerked';
    let dir = '';
    if (dev > tol) {
      const vv = v < -0.4 * dev ? 'low' : v > 0.4 * dev ? 'high' : '';
      const hh = h < -0.4 * dev ? 'left' : h > 0.4 * dev ? 'right' : '';
      dir = [vv, hh].filter(Boolean).join('-');
    }
    return { dev, grade, dir };
  }

  /* ---------- session totals (never trimmed, unlike st.shots) ---------- */
  // D-45: shots fired during an alarm count in `shots`, `unsafe` and `dirs` only; the grade counts
  // and the movement stats (devSum, devN, best) cover shots fired with no alarm. Of those, shots without rotation
  // data (WQ-062) count in `unmeasured` only.
  const newTally = () => ({ shots: 0, Clean: 0, Moved: 0, Jerked: 0, unsafe: 0, unmeasured: 0, devSum: 0, devN: 0, best: null, dirs: {} });
  function addToTally(ty, shot) {
    ty.shots++;
    if (shot.dir) ty.dirs[shot.dir] = (ty.dirs[shot.dir] || 0) + 1;
    if (shot.unsafe) { ty.unsafe++; return; }
    if (!shot.motion) { ty.unmeasured++; return; }
    ty[shot.grade]++;
    ty.devSum += shot.dev; ty.devN++;
    if (ty.best === null || shot.dev < ty.best) ty.best = shot.dev;
  }

  /**
   * Session summary from engine state. Pure; reads only st.tally / counters.
   * `shots` and `unsafeShots` count every shot; `graded` (shots with no alarm, D-45, and with rotation data,
   * WQ-062) is the base for clean/moved/jerked, cleanPct, avgDev and bestDev; `unmeasured` counts the shots without data. cleanPct is null when `graded` is 0.
   */
  function summarize(st) {
    const ty = st.tally;
    const graded = ty.shots - ty.unsafe - ty.unmeasured;
    const dirs = Object.entries(ty.dirs).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    return {
      shots: ty.shots, graded, clean: ty.Clean, moved: ty.Moved, jerked: ty.Jerked,
      cleanPct: graded ? Math.round(100 * ty.Clean / graded) : null,
      unsafeShots: ty.unsafe, unmeasured: ty.unmeasured,
      avgDev: ty.devN ? ty.devSum / ty.devN : null, bestDev: ty.best,
      commonMiss: dirs.length ? { dir: dirs[0][0], n: dirs[0][1] } : null,
      moveAlarms: st.violations, breaks180: st.breaks180,
    };
  }

  Object.assign(E, { NOT_MEASURED, gradeShot, newTally, addToTally, summarize });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/grading.js'] = '1.0.0';   // written by scripts/stamp.js

// ===== engine/schedule.js
// The random generator of the drill delays, and the schedule of a shared run (replay only).
(E => {
  'use strict';
  const { DEFAULTS, K } = E;

  // Deterministic generator for drill delays (D-98 h): the page passes a seed when a run starts (row 'r'),
  // so a recording replays to the same beep times. mulberry32: 32-bit state, returns [0, 1).
  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // REPLAY ONLY (D-165). The page has no class code any more and never starts a shared run. This schedule, setSlot,
  // syncWall, an 'r' row with a fifth value and the 'w' row stay so that recordings of such a run replay exactly.
  // Shared Low Ready (D-135, D-136): a run started with a wall time (a class code) takes its start beeps from a
  // schedule that is a pure function of the wall clock (ms) and the seed, so every phone with the same code beeps at
  // the same instant. Slot k beeps at k * cycleMs + jitter(k), jitter(k) in [0, CLASS_JITTER_MS).
  // Floored at CLASS_JITTER_MS, so slot times rise with k (nextSlotAfter relies on it).
  const classCycle = S => Math.max(K.CLASS_JITTER_MS, (S && S.classCycleMs) || DEFAULTS.classCycleMs);
  function slotAt(seed, cycleMs, k) {
    return k * cycleMs + mulberry32((seed + Math.imul(k, 0x9E3779B9)) >>> 0)() * K.CLASS_JITTER_MS;
  }
  /** The slot with the earliest beep at or after wall time `w` (strictly after it when `strict`). Every k above
   *  w / cycleMs qualifies and none below (w - CLASS_JITTER_MS) / cycleMs does, so the search is bounded.
   *  Precondition: cycleMs >= CLASS_JITTER_MS (classCycle guarantees it), so slot times are monotonic in k. */
  function nextSlotAfter(seed, cycleMs, w, strict) {
    const lo = Math.max(0, Math.floor((w - K.CLASS_JITTER_MS) / cycleMs));
    const hi = Math.max(0, Math.floor(w / cycleMs) + 1);
    let best = null, bestW = Infinity;
    for (let k = lo; k <= hi; k++) {
      const sw = slotAt(seed, cycleMs, k);
      if ((strict ? sw > w : sw >= w) && sw < bestW) { best = k; bestW = sw; }
    }
    return best;
  }

  Object.assign(E, { mulberry32, classCycle, slotAt, nextSlotAfter });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/schedule.js'] = '1.0.0';   // written by scripts/stamp.js

// ===== engine/drills.js
// The timed drills (D-93, D-97, D-98): definitions, the two drill families, and the run in progress. docs/spec/drills.md
// describes the rules. core.js knows no drill: it calls the functions that createDrills() returns.
(E => {
  'use strict';
  const { K, r4, mulberry32, classCycle, slotAt, nextSlotAfter } = E;

  // delayMs: random start-beep delay [lo, hi] once the finger is on the frame (D-98 a). A def with ready: false
  // would be rejected by startDrill().
  // Per-rep drills (a def with `reps`): `reps` reps of at least `shotsPerRep` shots; the cue (or, after the last rep,
  // the end) comes `cueHoldMs` after the finger is back on the frame. `cue` names the drillCue; `next` says what
  // follows it: 'standby' (Low Ready, D-96: the next rep's beep is delayMs after the cue) or 'live' (Box Drill, D-95:
  // the next position is live at once, no beep). In Box data a "rep" is a shooting position.
  // `shareable` (Low Ready): replay only (D-165); with a wall time at startDrill the run is a shared run (schedule.js).
  // Single-string drills (a def with `shots`, Bill and Transitions): one beep, `shots` shots, timer stopped at the last.
  // `pairShots` (Transitions, D-112 j), the shots at each target, adds pair splits and transitions to the result;
  // `onTriggerFree` (Transitions, D-111, D-112 d) suspends the move alarm while the finger is on the trigger from the first
  // shot to the last.
  const DRILL_DEFS = Object.freeze({
    bill:     Object.freeze({ delayMs: Object.freeze([1000, 4000]), shots: 6, ready: true }),
    transitions: Object.freeze({ delayMs: Object.freeze([2000, 5000]), shots: 10, pairShots: 2, onTriggerFree: true,
                                 ready: true }),
    lowready: Object.freeze({ delayMs: Object.freeze([2000, 5000]), reps: 5, shotsPerRep: 2, cueHoldMs: 750,
                              cue: 'lowready', next: 'standby', shareable: true, ready: true }),
    box:      Object.freeze({ delayMs: Object.freeze([1000, 4000]), reps: 5, shotsPerRep: 2, cueHoldMs: 0,
                              cue: 'move', next: 'live', ready: true }),
  });

  const shotOf = x => ({ grade: x.grade, dev: x.dev, unsafe: x.unsafe });
  const splitsOf = shots => { const out = []; for (let i = 1; i < shots.length; i++) out.push(r4(shots[i].t - shots[i - 1].t)); return out; };

  /* A drill family is an object with these functions. d = the run (st.drill), def = its entry in DRILL_DEFS.
       begin(d, t)          the start beep is due: before its event
       shot(d, def, t, s)   shot `s` was fired while the run is live or finishing
       finishing(d, def, t) one tick in phase finishing
       free(d, def)         is the move alarm suspended while the finger is on the trigger?
       step(d, def)         what the student must do now; see status()
     `run` offers what both need: st, emit, setNextBeep(d, def, t), finish(d, t, result), cue(d, def, t), endWindow().
     Phases: standby (waiting for the frame, then the random delay) -> live (beep given, counting shots) -> finishing (enough
     shots, waiting for the finger on the frame) -> ended. */

  /** Bill and Transitions: one beep and def.shots shots. The timer stops at the last shot, and the finger on the frame ends
   *  the run, but never while a 180 alarm sounds (D-153). In Transitions (D-111, D-112) the finger on the trigger suspends the move alarm from the first shot to the last. */
  function timedString(run) {
    const { st } = run;
    return {
      begin() {},
      shot(d, def, t, shot) {
        if (d.phase !== 'live') return;                   // finishing: an ordinary Freestyle shot
        d.shots.push(Object.assign({ t }, shotOf(shot)));
        if (d.shots.length < def.shots) return;
        const first = d.shots[0].t, splits = splitsOf(d.shots);
        d.result = {
          drill: d.id, seed: d.seed, beepT: d.beepT, first: r4(first - d.beepT), splits, total: r4(t - d.beepT),
          shots: d.shots.map(shotOf), early: d.early, alarms: 0, withAlarm: false, endT: null,
        };
        if (def.pairShots) {                              // Transitions (D-112 j): within a pair vs between pairs
          const between = i => (i + 1) % def.pairShots === 0;
          const transitions = splits.filter((_, i) => between(i));
          d.result.pairSplits = splits.filter((_, i) => !between(i));
          d.result.transitions = transitions;
          d.result.avgTransition = transitions.length ? r4(transitions.reduce((a, b) => a + b, 0) / transitions.length) : null;
        }
        d.phase = 'finishing';
        if (def.onTriggerFree) run.endWindow();           // the window ends at the last shot's break (D-112 g)
      },
      finishing(d, def, t) {
        if (!st.onRest || st.alarmActive) return;         // on the frame only a 180 alarm still sounds: the muzzle must turn back
        d.result.alarms = d.alarms; d.result.withAlarm = d.alarms > 0; d.result.endT = t;
        run.finish(d, t, d.result);
      },
      free: (d, def) => !!def.onTriggerFree && d.phase === 'live' && d.shots.length > 0,
      step(d, def) {
        if (d.phase === 'finishing') return 'frame';
        if (!d.shots.length) return 'go';
        return def.pairShots && d.shots.length % def.pairShots === 0 ? 'target' : 'again';
      },
    };
  }

  /** Low Ready and Box Drill: def.reps times at least def.shotsPerRep shots. When the finger has been on the frame for
   *  cueHoldMs after them (D-98 b), the cue follows, or the end after the last rep. The finger leaving the frame before
   *  that restarts the time (D-98 c). Box has cueHoldMs 0: its cue comes at the first tick with the finger on the frame,
   *  after the OK event of that tick (same t, D-95). A 180 alarm holds back the end of the run, and the time of the last rep
   *  then starts when the alarm has ended (D-153). It does not hold back a cue (D-171). */
  function repetitions(run) {
    const { st, emit } = run;
    /** Box: from the previous cue (or the beep) to the first shot here. Low Ready: the reaction to the beep. */
    function repResult(d, def) {
      const c = d.cur, s = c.shots, shots = s.map(shotOf), counts = { early: c.early, alarms: c.alarms, withAlarm: c.alarms > 0 };
      if (def.next === 'live') return { rep: c.rep, startT: c.startT, beepT: c.beepT, time: r4(s[0].t - c.startT), splits: splitsOf(s), shots, ...counts };
      const rr = { rep: c.rep, beepT: c.beepT, reaction: r4(s[0].t - c.beepT), split: s.length > 1 ? r4(s[1].t - s[0].t) : null, shots, ...counts };
      if (d.shared) { rr.shared = true; rr.slot = c.slot; }
      return rr;
    }
    /** Box: the total ends at the last shot of the last position. Low Ready: at the end of the run. */
    function runResult(d, def, t, lastShotT) {
      const base = { drill: d.id, seed: d.seed, beepT: d.beepT, reps: d.reps }, counts = { early: d.early, alarms: d.alarms, withAlarm: d.alarms > 0, endT: t };
      if (def.next === 'live') return { ...base, total: r4(lastShotT - d.beepT), ...counts };
      const clean = d.reps.filter(x => !x.withAlarm).map(x => x.reaction);
      const res = { ...base, total: r4(t - d.beepT),
        avgReaction: clean.length ? r4(clean.reduce((a, b) => a + b, 0) / clean.length) : null,
        bestReaction: clean.length ? Math.min.apply(null, clean) : null, ...counts };
      if (d.shared) res.shared = true;
      return res;
    }
    return {
      begin(d, t) {
        d.cur = { rep: d.rep, startT: t, beepT: t, shots: [], early: d.earlyPending, alarms: d.alarmsPending };
        if (d.shared) d.cur.slot = d.slot;
        d.earlyPending = 0; d.alarmsPending = 0;
      },
      shot(d, def, t, shot) {                             // more shots before the cue belong to the same rep
        if (!d.cur) return;
        d.cur.shots.push(Object.assign({ t }, shotOf(shot)));
        if (d.cur.shots.length >= def.shotsPerRep) d.phase = 'finishing';
      },
      finishing(d, def, t) {
        if (!st.onRest || (st.alarmActive && d.rep >= def.reps)) { d.cueDueAt = null; return; }
        if (d.cueDueAt == null) d.cueDueAt = t + def.cueHoldMs;
        if (t < d.cueDueAt) return;
        const s = d.cur.shots, lastShotT = s[s.length - 1].t;
        d.reps.push(repResult(d, def));
        d.cur = null; d.cueDueAt = null;
        if (d.rep >= def.reps) return run.finish(d, t, runResult(d, def, t, lastShotT));
        run.cue(d, def, t);
        if (def.next === 'live') {                        // Box: the next position is live now, no beep (D-95)
          d.rep++;
          // A (180) alarm still sounding at the cue marks the next position too; the run counted it already.
          d.cur = { rep: d.rep, startT: t, beepT: null, shots: [], early: 0, alarms: st.alarmActive ? 1 : 0 };
          d.phase = 'live';
        } else {                                          // Low Ready: the next beep follows the cue (D-96)
          run.setNextBeep(d, def, t);
          d.phase = 'standby';
        }
      },
      free: () => false,
      step(d, def) {
        if (d.phase === 'finishing') return d.cueDueAt != null ? 'keep' : 'frame';
        if (d.cur && d.cur.shots.length) return 'again';
        return d.rep > 1 && def.next === 'live' && st.onRest ? 'move' : 'go';
      },
    };
  }

  // A run a pause or cancel interrupts: live, finishing, or standby once the delay has started (D-102).
  const drillActive = d => !!d && (d.phase === 'live' || d.phase === 'finishing' || (d.phase === 'standby' && d.dueAt != null));

  /**
   * The run in progress (st.drill, null = Freestyle) and the results (st.drillRuns) of one engine.
   * @param host  { emit, rebaseDrift(): restart the drift reference, resetPress(): restart the movement time of the press }
   */
  function createDrills(S, st, { emit, rebaseDrift, resetPress }) {
    let cueT = null;                                      // time of the last cue of this run; for status() only
    const run = {
      st, emit, setNextBeep,
      endWindow() { rebaseDrift(); resetPress(); },
      cue(d, def, t) { cueT = t; emit({ type: 'drillCue', t, drill: d.id, cue: def.cue, rep: d.rep }); },
      finish(d, t, result) {
        d.result = result; d.phase = 'ended';
        st.drillRuns.push(result);
        emit({ type: 'drillEnd', t, drill: d.id, result });
      },
    };
    const strings = timedString(run), reps = repetitions(run);
    const family = d => (DRILL_DEFS[d.id].reps ? reps : strings);

    /** The next start beep: a random delay from t, or the next slot of a shared run (replay only, D-165). */
    function setNextBeep(d, def, t) {
      if (d.shared) return setSlot(d, t + d.wallOff + K.CLASS_JOIN_MS, false);   // no generator call
      const [lo, hi] = def.delayMs;
      d.dueAt = t + lo + d.rng() * (hi - lo);
    }
    // Replay only (D-165), shared run: the first slot at or after (`strict`: after) wall time w.
    function setSlot(d, w, strict) {
      d.slot = nextSlotAfter(d.seed, classCycle(S), w, strict);
      d.dueAt = slotAt(d.seed, classCycle(S), d.slot) - d.wallOff;
    }

    function standby(d, def, t) {
      // Rep 1: the delay starts at the first armed tick on the frame. Later Low Ready reps: the cue set it.
      if (d.dueAt == null && st.armed && st.onRest) setNextBeep(d, def, t);
      if (d.dueAt == null || t < d.dueAt) return;
      // The beep only plays with the finger on the frame: if it is off when due, at the first tick back on.
      // It also waits until the finger has been on the frame DRILL_BEEP_HOLD_MS, clear of the OK tone (D-104).
      if (!st.onRest || t - st.restSinceT < K.DRILL_BEEP_HOLD_MS) {
        if (d.shared) setSlot(d, t + d.wallOff, true);    // a slot the finger is not ready for passes silently (D-136 c)
        return;
      }
      d.rep++; d.phase = 'live';
      if (d.rep === 1) d.beepT = t;
      family(d).begin(d, t);
      // An alarm (180) still sounding at the beep marks the run and the rep; it counts into the run only once per episode,
      // and into this rep only if it is not already there from between the reps.
      if (st.alarmActive) {
        if (!d.alarmCounted) d.alarms++;
        if (d.cur && !d.alarmInPending) d.cur.alarms++;
        d.alarmCounted = true;
      }
      d.alarmInPending = false;
      emit({ type: 'drillBeep', t, drill: d.id, rep: d.rep });
    }

    /** One tick, at the end of the engine's tick. */
    function tick(t) {
      const d = st.drill;
      if (!d) return;
      const def = DRILL_DEFS[d.id];
      if (!st.alarmActive) { d.alarmCounted = false; d.alarmInPending = false; }   // the episode is over
      if (d.phase === 'standby') standby(d, def, t);
      else if (d.phase === 'finishing') family(d).finishing(d, def, t);
    }

    function shot(t, s) {
      const d = st.drill;
      if (!d) return;
      const def = DRILL_DEFS[d.id];
      if (d.phase === 'standby') {                        // before the beep: counted, not timed (D-98 d)
        d.early++;
        if (def.reps) d.earlyPending++;                   // per-rep: carried into the next rep's result
      } else if (d.phase !== 'ended') family(d).shot(d, def, t, s);
    }

    // Counts alarm episodes from the beep to the end (a move alarm escalating to 180 is one episode).
    // Per-rep drills also count into the rep in progress, and (Low Ready) an episode that starts between reps (standby
    // after rep 1's beep) into the run and the next rep (carried in alarmsPending to its beep). The other drills have no
    // standby after the beep.
    function alarm() {
      const d = st.drill;
      if (!d) return;
      if (d.phase === 'live' || d.phase === 'finishing') { d.alarms++; if (d.cur) d.cur.alarms++; d.alarmCounted = true; }
      else if (d.phase === 'standby' && d.rep > 0) { d.alarms++; d.alarmsPending++; d.alarmCounted = true; d.alarmInPending = true; }
    }

    function freshRun(d) {
      cueT = null;
      if (d.shared) d.slot = null;                  // shared / wallOff / seed belong to the run and stay
      d.phase = 'standby'; d.dueAt = null; d.beepT = null; d.rep = 0; d.shots = []; d.early = 0; d.alarms = 0; d.result = null;
      d.reps = []; d.cur = null; d.cueDueAt = null; d.earlyPending = 0;   // per-rep (a cancel loses the reps, D-98 e, D-107)
      d.alarmsPending = 0; d.alarmCounted = false; d.alarmInPending = false;
      return d;
    }

    /** Does the drill suspend the move alarm now? Only while the finger is on the trigger (D-112 d). */
    const free = () => !!st.drill && !!st.trig && family(st.drill).free(st.drill, DRILL_DEFS[st.drill.id]);

    // A run replaced or dropped inside the Transitions window: re-take the drift reference (as at a lift, D-112 f) so
    // the swing already made does not alarm at the next tick, and clear the window flag.
    function closeWindow() {
      if (free()) rebaseDrift();
      st.drillFree = false;
    }

    /** Start a run of drill `id` (a ready DRILL_DEFS key) with generator seed `seed`. Returns false and changes
     *  nothing for an unknown or not-yet-built drill. A run already in progress is cancelled first. `wall` (optional,
     *  ms, the wall clock at t) makes a shareable drill a shared run: replay only (D-165), the page never passes it. */
    function start(t, id, seed, wall) {
      const def = Object.prototype.hasOwnProperty.call(DRILL_DEFS, id) ? DRILL_DEFS[id] : null;
      if (!def || !def.ready) return false;
      closeWindow();
      if (drillActive(st.drill)) emit({ type: 'drillCancel', t, drill: st.drill.id });
      const shared = !!def.shareable && Number.isFinite(wall);
      st.drill = freshRun({ id, seed: seed >>> 0, rng: mulberry32(seed), shared, wallOff: shared ? wall - t : null });
      return true;
    }

    /** Back to Freestyle: cancel any run in progress (event) and drop the drill. */
    function cancel(t) {
      if (!st.drill) return;
      closeWindow();
      if (drillActive(st.drill)) emit({ type: 'drillCancel', t, drill: st.drill.id });
      st.drill = null;
    }

    /** A pause cancels a run without the completion tone; the drill waits in a fresh standby (D-98 e).
     *  The generator carries on, so the next run's delay is still decided by the seed. */
    function pause(t) {
      if (!drillActive(st.drill)) return;
      emit({ type: 'drillCancel', t, drill: st.drill.id });
      freshRun(st.drill);
    }

    /** Replay only (D-165). The wall clock at engine time t (after a resume): re-anchor a shared run, keeping the pending slot. */
    function syncWall(t, wall) {
      const d = st.drill;
      if (!d || !d.shared || !Number.isFinite(wall)) return;
      d.wallOff = wall - t;
      if (d.phase === 'standby' && d.dueAt != null && d.slot != null) d.dueAt = slotAt(d.seed, classCycle(S), d.slot) - d.wallOff;
    }

    /**
     * What the student must do now, for the texts of the page; null in Freestyle. A new object at each call.
     *   drill, phase, result (of a finished run), early (shots before a beep)
     *   step    'place'  put the finger on the frame, the delay has not started
     *           'wait'   wait for the start beep (the finger may have left the frame: view().onRest)
     *           'go'     fire the first shot of the rep
     *           'move'   Box Drill: walk to spot `rep`; it becomes 'go' when the finger leaves the frame
     *           'again'  fire again
     *           'target' Transitions: go on to target number `target`
     *           'frame'  enough shots: finger back on the frame
     *           'keep'   Low Ready: keep the finger on the frame until the cue
     *           'done'   the run has ended
     *   rep, reps, repsDone   the rep in progress, or the next one before its beep (from 1); 1 of 1 in a single string
     *   shots, need           shots of this rep (of the run in a single string), and how many it needs
     *   target                Transitions: number of the present or next target, else null
     *   cueT, beepAt          time of the last three-beep cue; time at which the start beep is due; else null
     */
    function status() {
      const d = st.drill;
      if (!d) return null;
      const def = DRILL_DEFS[d.id], waiting = d.phase === 'standby', shots = d.cur ? d.cur.shots.length : d.shots.length;
      return {
        drill: d.id, phase: d.phase, result: d.result, early: d.early,
        step: waiting ? (d.dueAt == null ? 'place' : 'wait') : d.phase === 'ended' ? 'done' : family(d).step(d, def),
        rep: waiting ? d.rep + 1 : d.rep, reps: def.reps || 1, repsDone: d.reps.length,
        shots, need: def.shotsPerRep || def.shots, target: def.pairShots ? Math.floor(shots / def.pairShots) + 1 : null,
        cueT, beepAt: waiting ? d.dueAt : null,
      };
    }

    return { start, cancel, pause, syncWall, tick, shot, alarm, free, status };
  }

  Object.assign(E, { DRILL_DEFS, createDrills });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/drills.js'] = '1.0.0';   // written by scripts/stamp.js

// ===== engine/view.js
// What the page may read of an engine between two calls.
(E => {
  'use strict';

  /** One read-only object for the life of the engine: each field reads the present state, so a frame allocates nothing. The
   *  lists (shots, trace, drillRuns), tally, touches and axisEst are those of the engine: read them, never change or keep them.
   *  The names are those of the state where the value is the same. docs/ARCHITECTURE.md lists the fields. */
  function createView(st, { muzzleBack, muzzleDeg, extraFinger, triggerOnFrame, shotOnTouch }) {
    const traced = () => (st.trig && st.trig.trace.length ? st.trig : st.lastTrace);
    return Object.freeze({
      // finger
      get armed() { return st.armed; },
      get onRest() { return st.onRest; },
      get restContact() { return st.restContact; },
      get onTrigger() { return !!st.trig; },
      get pull() { return st.trig ? st.trig.pull : 0; },
      get fired() { return !!st.trig && st.trig.fired; },
      get shotOnTouch() { return shotOnTouch(); },
      get triggerOnFrame() { return triggerOnFrame(); },
      get inPress() { return st.inPress; },
      get ignored() { return st.ignored.size; },
      get extraFinger() { return extraFinger(); },
      get touches() { return st.touches; },
      // alarms
      get alarmActive() { return st.alarmActive; },
      get alarmReason() { return st.alarmReason; },
      get muzzleBack() { return muzzleBack(); },
      get violations() { return st.violations; },
      get breaks180() { return st.breaks180; },
      get drillFree() { return st.drillFree; },
      // motion
      get refSet() { return st.refSet; },
      get dev180() { return st.dev180; },
      get muzzleDeg() { return muzzleDeg(); },
      get devOff() { return st.devOff; },
      get aimH() { return st.aimH; },
      get aimV() { return st.aimV; },
      get rotEMA() { return st.rotEMA; },
      get linEMA() { return st.linEMA; },
      get motionEvents() { return st.motionEvents; },
      get axisEst() { return st.axisEst; },
      // shots
      get shots() { return st.shots; },
      get tally() { return st.tally; },
      get trace() { const tr = traced(); return tr ? tr.trace : null; },
      get traceBreak() { const tr = traced(); return tr ? tr.breakIdx : -1; },
      get drillRuns() { return st.drillRuns; },
      get tickT() { return st.lastTickT; },
    });
  }

  Object.assign(E, { createView });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/view.js'] = '1.0.0';   // written by scripts/stamp.js

// ===== engine/core.js
// The trainer: the finger, the trigger and the alarms. These parts share their state and their order inside a tick matters,
// so they stay in one file.
(E => {
  'use strict';
  const { K, ZONES, zoneFor, inZone, norm360, hasRotation, rotationFresh, turn, muzzleAngle, muzzleAngleFrom, NOT_MEASURED,
    gradeShot, newTally, addToTally, createDrills, createAxisEstimator, createView } = E;

  /**
   * @param S     settings object (read live; the page may mutate it between sessions)
   * @param opts  { onEvent: fn({type, t, ...}) }
   * Events: armed, ok, alarmStart {reason: 'move'|'180', devOff on 'move'}, alarmStop, trigOn, trigOff, shot, reset,
   *         downrange (set by the user), downrangeLost (orientation tracking interrupted),
   *         drillBeep {drill, rep} (start beep), drillCue {drill, cue, rep} (cue 'lowready': back to low ready after rep;
   *         cue 'move': Box Drill, move to the next spot after position rep),
   *         drillEnd {drill, result} (run complete), drillCancel {drill}
   */
  function createEngine(S, opts) {
    opts = opts || {};
    const emit = typeof opts.onEvent === 'function' ? opts.onEvent : () => {};
    const st = {
      rotEMA: 0, linEMA: 0, rotNow: 0, linNow: 0, aimH: 0, aimV: 0,
      lastMotionT: 0, motionEvents: 0,
      lastRotT: null,                              // time of the last sample with rotation rates (hasRotation); null = none yet
      restContact: false,
      paused: true, armed: false, onRest: false, wasOnRest: false, restLostAt: null, offSince: 0,
      restSinceT: null,                            // when the finger last came onto the frame (drill beep hold, D-104)
      trigOffAt: -Infinity, inPress: false, pressEndAt: -Infinity, movingSince: null, lastTickT: null,
      alarmActive: false, alarmReason: null, violations: 0, breaks180: 0,
      // Orientation since downrange was set (quaternion w,x,y,z, device frame → reference frame).
      q: [1, 0, 0, 0], dev180: 0, refSet: false,    // 180 check is off until setDownrange()
      prevW: null,                                 // previous body-frame rates [wx, wy, wz] (deg/s) for the gap bridge
      qOff: null, devOff: 0,                       // orientation when the loss of the frame was confirmed, REST_LOSS_DEBOUNCE_MS after the lift; drift from it (deg, D-56)
      trig: null, lastTrace: null, shots: [], tally: newTally(),
      touches: new Map(),
      ctrl: null,                                  // id of the one touch that controls the engine (D-113, D-115)
      ignored: new Set(),                          // ids of touches ignored until lifted (D-115); see touches()
      axisEst: null,                               // advisory gyro-axis estimate {cand, margin, motionS, windows} (D-57)
      drill: null,                                 // current drill run (null = Freestyle); see drills.js
      drillRuns: [],                               // results of the runs finished this session (resetStats clears)
      drillFree: false,                            // Transitions window this tick: no move alarm on the trigger (D-112 d)
    };
    let grav = null, vw = 1, vh = 1;
    let shotOnTouch = false;                       // a shot counted since this finger came onto the trigger; for view() only
    const axisEstimator = createAxisEstimator();
    /** Off the frame: count the drift from where the muzzle points now (D-56). */
    const rebaseDrift = () => { if (st.qOff) st.qOff = st.q.slice(); };
    const drills = createDrills(S, st, { emit, rebaseDrift, resetPress: () => { st.trig.moveMs = 0; } });
    const view = createView(st, { muzzleBack, muzzleDeg, extraFinger, triggerOnFrame, shotOnTouch: () => shotOnTouch });

    // 'auto' = x/y/z rotationRate order on every platform (the only order real recordings fit; D-52).
    const axisMode = () => (S.axisMode === 'auto' ? 'ios' : S.axisMode);

    const emaGain = dt => (dt > 0 ? 1 - Math.exp(-dt / K.EMA_TAU_S) : 1);

    /** m = {t, a, b, g, ax, ay, az, gx, gy, gz, angle}; a/b/g = rotationRate alpha/beta/gamma (deg/s) */
    function motion(m) {
      // A sample without rotation rates (no gyroscope, sensor blocked) says nothing about rotation: it is not a rate of
      // 0. Everything integrated from the rates uses the time since the last sample that had them (WQ-062).
      const rot = hasRotation(m), rotGap = st.lastRotT == null ? 0 : m.t - st.lastRotT;
      checkDownrange(m.t);
      const linDt = st.lastMotionT ? Math.min(Math.max(0, (m.t - st.lastMotionT) / 1000), K.MAX_DT_S) : 0;
      st.lastMotionT = m.t; st.motionEvents++;

      let lin = 0;
      if (m.ax != null) {
        lin = Math.hypot(m.ax, m.ay || 0, m.az || 0);
      } else if (m.gx != null) {
        if (!grav) grav = { x: m.gx, y: m.gy, z: m.gz };
        grav.x += (m.gx - grav.x) * 0.1; grav.y += (m.gy - grav.y) * 0.1; grav.z += (m.gz - grav.z) * 0.1;
        lin = Math.hypot(m.gx - grav.x, m.gy - grav.y, m.gz - grav.z);
      }
      st.linNow = lin;
      st.linEMA += (lin - st.linEMA) * emaGain(linDt);
      if (rot) rotation(m, rotGap);
    }

    /** No rotation data for ORIENT_GAP_MS: the orientation since downrange is unknown, so it must be set again. Checked at
     *  every sample and every tick: when the stream stops completely no sample comes to notice it, and a 180 alarm could
     *  not end, because setDownrange() needs fresh data too. */
    function checkDownrange(t) {
      if (!st.refSet || t - st.lastRotT <= K.ORIENT_GAP_MS) return;
      st.refSet = false; st.dev180 = 0; st.prevW = null;
      emit({ type: 'downrangeLost', t });
    }

    /** The rotation half of motion(): m has rates; rotGap = ms since the previous sample that had them (0 = first). */
    function rotation(m, rotGap) {
      // A long gap restarts the advisory axis estimate too (D-57); it never feeds back into the engine.
      if (rotGap > K.ORIENT_GAP_MS) axisEstimator.reset();
      st.axisEst = axisEstimator.add(m);
      // Rotation during a long gap is unknown: restart the off-frame drift reference after this step (D-56).
      const reOff = !!st.qOff && rotGap > K.ORIENT_GAP_MS;
      if (st.trig && !rotationFresh(st.lastRotT, m.t)) st.trig.blind = true;   // data stopped during this press
      const gapS = Math.max(0, rotGap / 1000);
      const dt = Math.min(gapS, K.MAX_DT_S);           // rate EMA and aim trace
      st.lastRotT = m.t;

      const { a, b, g } = m;
      // Device axes: x = short edge (portrait right), y = long edge (portrait up), z = out of screen.
      // Spec: alpha about z, beta about x, gamma about y. Some iOS builds report x, y, z order instead.
      let wx, wy, wz;
      if (axisMode() === 'ios') { wx = a; wy = b; wz = g; } else { wx = b; wy = g; wz = a; }
      st.rotNow = Math.hypot(wx, wy, wz);

      st.rotEMA += (st.rotNow - st.rotEMA) * emaGain(dt);

      // Muzzle = screen-right (RH) or screen-left (LH); screen normal points to the shooter's side.
      // Screen-up is device +x at orientation angle 90 and device -x at 270.
      const upSign = norm360(m.angle == null ? 90 : m.angle) === 270 ? -1 : 1;
      let pitchUp = wz * (S.hand === 'left' ? -1 : 1);
      let yawRight = -wx * upSign;
      if (S.flipV) pitchUp = -pitchUp;
      if (S.flipH) yawRight = -yawRight;
      st.aimH += yawRight * dt;
      st.aimV += pitchUp * dt;

      // 180 rule: integrate full 3-D orientation (body-frame rates). In landscape the muzzle lies
      // along device ±y for either hand and either landscape direction, and the angle between two
      // vectors doesn't depend on sign, so deviation = angle between R·ŷ and ŷ. Roll (canting,
      // rotation about the muzzle axis) correctly leaves it unchanged.
      // Each step integrates the mean of the previous and current rates over the raw gap (capped at
      // ORIENT_BRIDGE_MS), so a sensor stall (iOS stops devicemotion ~100-120 ms at a portrait flip) is
      // bridged instead of losing rotation. No previous rates (first sample, after setDownrange): no step.
      const pw = st.prevW, dtQ = pw ? Math.min(gapS, K.ORIENT_BRIDGE_MS / 1000) : 0;
      const mx = pw ? (pw[0] + wx) / 2 : wx, my = pw ? (pw[1] + wy) / 2 : wy, mz = pw ? (pw[2] + wz) / 2 : wz;
      st.prevW = [wx, wy, wz];
      const D2R = Math.PI / 180;
      turn(st.q, mx * D2R * dtQ, my * D2R * dtQ, mz * D2R * dtQ);
      if (reOff) rebaseDrift();
    }

    /** list = [{id, cx, cy, rx, ry}] in CSS px; w/h = viewport */
    function touches(t, list, w, h) {
      if (w) vw = w; if (h) vh = h;
      const seen = new Set(st.touches.keys());   // ids of the previous call: a touch not in it is new
      st.touches.clear();
      for (const p of list) {
        let x = p.cx / vw;
        if (S.hand === 'left') x = 1 - x;
        st.touches.set(p.id, { x, y: p.cy / vh, cx: p.cx });
      }
      resolveControl(seen);
      if (!st.paused) updateTrigger(t);
    }

    // One finger (D-113, D-115): decided here, the only place a new touch id is first seen, and kept in state
    // (`st.ctrl`, `st.ignored`), so it never depends on tick timing or pauses. A touch wants control while it is the
    // engaged trigger touch or lies in the frame strip or the trigger zone (raw zone test, not the debounced onRest,
    // D-114 c). The controller keeps control while it wants it. A touch first seen while a touch controls is ignored
    // until it is lifted, wherever it moves; so is a touch already down that enters a zone while another controls.
    // With no controller, the first touch wanting control takes it (a frame touch before a trigger touch, D-114 d;
    // otherwise list order); the other new touches of that call are ignored.
    function resolveControl(seen) {
      for (const id of st.ignored) if (!st.touches.has(id)) st.ignored.delete(id);
      const trigZone = zoneFor('trigger', vw);
      const inRest = tc => inZone(tc, ZONES.rest);
      const wants = (id, tc) => (st.trig && st.trig.id === id) || inRest(tc) || inZone(tc, trigZone);
      if (st.ctrl != null && !(st.touches.has(st.ctrl) && wants(st.ctrl, st.touches.get(st.ctrl)))) st.ctrl = null;
      if (st.ctrl == null) {
        let pick = null, pickRest = false;
        for (const [id, tc] of st.touches) {
          if (st.ignored.has(id) || !wants(id, tc)) continue;
          if (pick == null || (inRest(tc) && !pickRest)) { pick = id; pickRest = inRest(tc); }
        }
        st.ctrl = pick;
      }
      if (st.ctrl == null) return;
      for (const [id, tc] of st.touches) {
        if (id === st.ctrl || st.ignored.has(id)) continue;
        if (!seen.has(id) || wants(id, tc)) st.ignored.add(id);
      }
    }

    // D-75, D-192: the touch that engaged the trigger never counts as frame contact while it is on the trigger. updateTrigger()
    // ends that when the finger lifts or slides far enough into the strip.
    // D-115: an ignored touch never counts as frame contact.
    function restTouch() {
      let best = null;
      for (const [id, tc] of st.touches) {
        if (st.trig && id === st.trig.id) continue;
        if (st.ignored.has(id)) continue;
        if (!inZone(tc, ZONES.rest)) continue;
        best = tc;
      }
      return best;
    }

    const rearPx = tc => (S.hand === 'left' ? tc.cx : -tc.cx);   // larger = further rearward

    /** Has the trigger finger slid back onto the frame (D-192)? Only from K.SLIDE_IN_FRACTION of the height of the strip on: a
     *  finger that presses near the lower edge can touch the strip, and it stays on the trigger (D-75, D-193). */
    function slidBack(tc) {
      const z = ZONES.rest;
      return inZone(tc, z) && tc.y <= z.y + z.h * (1 - K.SLIDE_IN_FRACTION);
    }

    function updateTrigger(t) {
      if (st.trig && !st.touches.has(st.trig.id)) endTrigger(t);
      // Before the pull is read, so no shot breaks in the call that hands the finger over. It keeps control, and the next tick
      // counts it on the frame.
      if (st.trig && slidBack(st.touches.get(st.trig.id))) return endTrigger(t);
      if (!st.trig) {
        for (const [id, tc] of st.touches) {
          if (st.ignored.has(id)) continue;                            // D-115: an ignored touch never engages
          if (inZone(tc, zoneFor('trigger', vw))) {
            st.trig = { id, base: rearPx(tc), pull: 0, fired: false, breakT: 0, breakIdx: -1,
                        oh: st.aimH, ov: st.aimV, past: [], trace: [], moveMs: 0, minPull: 0,
                        blind: !rotationFresh(st.lastRotT, t) };   // blind: rotation data missing since the pull started
            emit({ type: 'trigOn', t });
            if (!st.armed && !st.alarmActive) startMoveAlarm(t);       // trigger before the frame (D-149)
            break;
          }
        }
      }
      const tr = st.trig;
      if (!tr) return;
      const tc = st.touches.get(tr.id);
      let pull = rearPx(tc) - tr.base;
      if (pull < 0 && !tr.fired) { tr.base = rearPx(tc); pull = 0; }   // slid forward: re-zero
      tr.pull = Math.max(0, pull);
      if (tr.pull <= tr.minPull) { tr.minPull = tr.pull; if (!tr.fired) tr.past = []; }   // lowest pull of this press attempt: no press before this moment
      retakeOrigin(tr, t);
      if (!tr.fired && pull >= S.pullPx) fire(t);
      else if (tr.fired && pull <= S.pullPx * K.RESET_FRACTION) {      // trigger reset -> follow-up
        st.lastTrace = tr;
        st.trig = Object.assign({}, tr, { fired: false, breakT: 0, breakIdx: -1, past: [], trace: [], moveMs: 0,
                                             minPull: tr.pull });
        retakeOrigin(st.trig, t);
        emit({ type: 'reset', t });
      }
    }

    function startMoveAlarm(t) {
      st.alarmActive = true; st.alarmReason = 'move'; st.violations++;
      drills.alarm();
      emit({ type: 'alarmStart', t, reason: 'move', rot: st.rotEMA, lin: st.linEMA, dev: st.dev180, devOff: st.devOff });
    }

    // A shot is graded from the start of its pull, in every drill and in Freestyle (D-152, D-112 i): the pull has started
    // once it is PULL_START_FRACTION of pullPx above its lowest point of this attempt (contact, a reset held between two
    // shots, an aborted press). Until then the finger only rests on the trigger: the origin follows the muzzle, and
    // there is no trace. From there to the break everything counts; only dropping back below starts again. Called on
    // every touch update and every tick, because a finger held still sends no touch events while the phone moves.
    // A touch reports travel later than the finger presses, and a slap moves the muzzle in that time. The origin is
    // therefore the aim PULL_LAG_MS ago, or at the last touch sample at the lowest point when that is later (D-163).
    // tr.past holds the aim since then: [t, aimH, aimV, rotation data fresh]. It is empty once the pull has started.
    const pullStarted = tr => tr.fired || tr.pull >= tr.minPull + S.pullPx * K.PULL_START_FRACTION;
    function retakeOrigin(tr, t) {
      const started = pullStarted(tr), past = tr.past;
      if (started && !past.length) return;
      past.push([t, st.aimH, st.aimV, rotationFresh(st.lastRotT, t)]);
      while (past.length > 1 && past[1][0] <= t - K.PULL_LAG_MS) past.shift();
      tr.oh = past[0][1]; tr.ov = past[0][2]; tr.trace = [];
      tr.blind = past.some(p => !p[3]);
      if (!started) return;
      if (st.armed && !tr.blind) tr.trace = past.map(p => [p[1] - tr.oh, p[2] - tr.ov]);   // the trace starts at the origin
      tr.past = [];
    }

    function endTrigger(t) {
      if (st.trig && st.trig.trace.length) st.lastTrace = st.trig;
      const wasFree = drills.free();
      st.trig = null; shotOnTouch = false;
      // Transitions (D-112 f): a finger that leaves the trigger inside the window, not onto the frame, is judged by the
      // normal off-frame rules from here, so the swing already made is not counted as drift.
      if (wasFree) rebaseDrift();
      st.trigOffAt = t;
      emit({ type: 'trigOff', t });
    }

    function fire(t) {
      const tr = st.trig;
      // Trigger before the frame (D-149): the trigger moves and resets, but there is no shot: no event, count or grade.
      if (!st.armed) { tr.fired = true; tr.breakT = t; tr.breakIdx = 0; return; }
      // Rotation data must have been fresh from the start of the pull to the break, else nothing measured the press (WQ-062).
      if (!rotationFresh(st.lastRotT, t)) tr.blind = true;
      let shot;
      if (tr.blind) {
        tr.trace = [];
        shot = { t, h: null, v: null, dev: null, grade: NOT_MEASURED, dir: '', unsafe: st.alarmActive, motion: false };
      } else {
        const h = st.aimH - tr.oh, v = st.aimV - tr.ov, g = gradeShot(h, v, S.steadyDeg);
        shot = { t, h, v, dev: g.dev, grade: g.grade, dir: g.dir, unsafe: st.alarmActive, motion: true };
      }
      st.shots.push(shot);
      if (st.shots.length > 200) st.shots.shift();       // drawing only; totals live in st.tally
      addToTally(st.tally, shot);
      tr.fired = true; tr.breakT = t; tr.breakIdx = tr.trace.length; shotOnTouch = true;
      emit({ type: 'shot', t, shot });
      drills.shot(t, shot);
    }

    /** Is the muzzle back inside the limit, so that a 180 alarm may end? True without the rule or without downrange. */
    function muzzleBack() { return !S.rule180 || !st.refSet || st.dev180 < S.limit180Deg - K.HYST_180_DEG; }

    /** The angle from downrange at this moment, also while the engine is paused; st.dev180 is that of the last tick. */
    function muzzleDeg() { return st.refSet ? muzzleAngle(st.q) : 0; }

    /** Does the trigger finger lie on the lowest part of the frame strip? It counts there only when it slides higher (slidBack())
     *  or is lifted and laid down again (D-75, D-192). */
    function triggerOnFrame() {
      const tc = st.trig && st.touches.get(st.trig.id);
      return !!tc && inZone(tc, ZONES.rest);
    }

    /** Does an ignored finger (D-115) lie on the frame strip or on the trigger, where it does nothing? */
    function extraFinger() {
      for (const id of st.ignored) {
        const tc = st.touches.get(id);
        if (tc && (inZone(tc, ZONES.rest) || inZone(tc, zoneFor('trigger', vw)))) return true;
      }
      return false;
    }

    function tick(t) {
      if (st.paused) return;
      if (st.lastMotionT && t - st.lastMotionT > K.STALE_MOTION_MS) st.linEMA = 0;
      if (!rotationFresh(st.lastRotT, t)) st.rotEMA = 0;
      checkDownrange(t);
      tickFrame(t);
      const moving = tickPress(t);
      st.drillFree = drills.free();                   // after this tick's st.trig (D-112 d)
      st.dev180 = st.refSet ? muzzleAngle(st.q) : 0;  // live readout even before arming
      st.devOff = st.qOff ? muzzleAngleFrom(st.qOff, st.q) : 0;
      if (st.armed) { tick180(t); tickOk(t); tickMoveAlarm(t, moving); }
      else if (st.onRest) arm(t);
      st.wasOnRest = st.onRest;
      drills.tick(t);
      tickTrace(t);
    }

    /** Finger on the frame, with the debounce when it leaves. */
    function tickFrame(t) {
      const rest = restTouch();
      st.restContact = !!rest;
      if (rest) { if (!st.onRest) st.restSinceT = t; st.restLostAt = null; st.onRest = true; st.qOff = null; }
      else if (st.onRest) {
        if (st.restLostAt == null) st.restLostAt = t;
        if (t - st.restLostAt > K.REST_LOSS_DEBOUNCE_MS) { st.onRest = false; st.offSince = st.restLostAt; st.qOff = st.q.slice(); }
      }
    }

    /** Is the phone moving, and is a press in progress? Returns the first answer. */
    function tickPress(t) {
      const moving = st.rotEMA > S.moveDps || st.linEMA > S.moveAcc;
      if (!moving) st.movingSince = null;
      else if (st.movingSince == null) st.movingSince = t;

      const tr = st.trig;
      const inPress = !!tr && (tr.fired ? t - tr.breakT <= K.PRESS_AFTER_BREAK_MS
                                        : tr.pull >= S.pullPx * K.PULL_START_FRACTION);
      if (st.inPress && !inPress) st.pressEndAt = t;
      st.inPress = inPress;
      // Total time moving during this press (each follow-up shot starts its own count), so a wobble
      // broken into short bursts adds up instead of restarting the clock.
      const dtMs = st.lastTickT == null ? 0 : Math.max(0, Math.min(t - st.lastTickT, K.MAX_DT_S * 1000));
      st.lastTickT = t;
      if (inPress && moving) tr.moveMs += dtMs;
      return moving;
    }

    /** The finger is on the frame for the first time. The only alarm before arming is the one for a trigger touched before
     *  the frame (D-149); the frame ends it. `armed` plays the OK tone, so no separate `ok` follows. */
    function arm(t) {
      if (st.alarmActive) { st.alarmActive = false; st.alarmReason = null; emit({ type: 'alarmStop', t }); }
      st.armed = true; emit({ type: 'armed', t });
    }

    function tick180(t) {
      if (!(S.rule180 && st.refSet && st.dev180 > S.limit180Deg && st.alarmReason !== '180')) return;
      const wasActive = st.alarmActive;
      st.alarmActive = true; st.alarmReason = '180'; st.breaks180++;     // also escalates a movement alarm
      if (!wasActive) drills.alarm();
      emit({ type: 'alarmStart', t, reason: '180', rot: st.rotEMA, lin: st.linEMA, dev: st.dev180 });
    }

    /** The end of an alarm, or the finger back on the frame. */
    function tickOk(t) {
      if (st.alarmActive) {
        if (!st.onRest || (st.alarmReason === '180' && !muzzleBack())) return;
        st.alarmActive = false; st.alarmReason = null;
        emit({ type: 'alarmStop', t }); emit({ type: 'ok', t });
      } else if (st.onRest && !st.wasOnRest) {
        emit({ type: 'ok', t });
      }
    }

    // Off the frame, movement alarms after the grace period. A finger resting on the trigger
    // counts as off the frame. During a press (pull started → shortly after the break) one short
    // jerk is graded, not alarmed, but more than jerkMs of movement in total still alarms.
    // Grace also applies after a press ends and after the finger leaves the trigger.
    // In every off-frame state (trigger and press included) the muzzle may also drift at most
    // offFrameDeg from where it pointed when the loss of the frame was confirmed (st.qOff), however slowly (D-56).
    // Inside the Transitions window (st.drillFree, D-112 d) none of these start an alarm; the 180 rule stays.
    function tickMoveAlarm(t, moving) {
      if (st.onRest || st.alarmActive || st.drillFree) return;
      let alarm;
      if (st.inPress) alarm = st.trig.moveMs > S.jerkMs;
      else alarm = moving && t - st.offSince > S.graceMs && t - st.pressEndAt > S.graceMs && t - st.trigOffAt > S.graceMs
                   && (!st.trig || t - st.movingSince > K.ON_TRIGGER_CONFIRM_MS);
      if (!alarm && st.qOff && st.devOff > S.offFrameDeg && t - st.offSince > S.graceMs) alarm = true;
      if (alarm) startMoveAlarm(t);
    }

    /** The origin follows the muzzle while no pull is in progress; then the aim is traced until shortly after the break. */
    function tickTrace(t) {
      const tr = st.trig;
      if (!tr) return;
      retakeOrigin(tr, t);
      if (pullStarted(tr) && st.armed && !tr.blind && (!tr.fired || t - tr.breakT < K.FOLLOW_THROUGH_MS) && tr.trace.length < K.TRACE_MAX) {
        tr.trace.push([st.aimH - tr.oh, st.aimV - tr.ov]);
      }
    }

    function setPaused(p, t) {
      p = !!p;
      if (p === st.paused) return;
      st.paused = p;
      st.lastTickT = null;
      if (p) {
        if (st.alarmActive) { st.alarmActive = false; st.alarmReason = null; emit({ type: 'alarmStop', t }); }
        st.armed = false; st.onRest = st.wasOnRest = false; st.restLostAt = null; st.restContact = false;
        st.qOff = null; st.devOff = 0; st.drillFree = false;
        if (st.trig) endTrigger(t);
        drills.pause(t);
      } else if (st.touches.size) {
        updateTrigger(t);
      }
    }

    /** The user pressed Set downrange: wherever the muzzle points now is downrange. Returns false and changes nothing
     *  without fresh rotation data: the muzzle could not be followed from here (WQ-062). */
    function setDownrange(t) {
      if (!rotationFresh(st.lastRotT, t)) return false;
      st.q = [1, 0, 0, 0]; st.refSet = true; st.dev180 = 0; st.prevW = null;
      rebaseDrift();                                 // st.q restarted: restart the off-frame drift reference too
      emit({ type: 'downrange', t });
      return true;
    }

    function resetStats() { st.shots = []; st.violations = 0; st.breaks180 = 0; st.lastTrace = null; st.tally = newTally();
      axisEstimator.reset(); st.axisEst = null; st.drillRuns = [];
    }

    return { motion, touches, tick, setPaused, setDownrange, resetStats, startDrill: drills.start, cancelDrill: drills.cancel,
      syncWall: drills.syncWall, status: drills.status, view: () => view, state: st,
      version: E.VERSION };
  }

  Object.assign(E, { createEngine });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/core.js'] = '1.0.0';   // written by scripts/stamp.js

// ===== engine/recording.js
// The rows of a recording, and the replay.
(E => {
  'use strict';
  const { DEFAULTS, norm360, r2, r4, createEngine } = E;

  /* ---------- record / replay helpers ---------- */
  // Log rows (in the order they happened):
  //   ['m', t, a, b, g, ax, ay, az, gx, gy, gz, angle]   motion sample
  //   ['t', t, vw, vh, [[id, cx, cy, rx, ry], ...]]       full touch list after a touch event
  //   ['p', t, 0|1]                                       engine paused (1) / resumed (0)
  //   ['f', t]                                            animation-frame tick
  //   ['d', t]                                            Set downrange pressed
  //   ['r', t, drill, seed]                               drill run requested (seed for the engine's generator)
  //   ['r', t, drill, seed, wall]                         replay only (D-165): shared Low Ready run, wall = Date.now() at t
  //   ['w', t, wall]                                      replay only (D-165): wall clock at a resume of a shared run (syncWall)
  //   ['x', t]                                            drill cancelled (back to the start screen)
  function fromDeviceMotion(e, t, angle) {
    const r = e.rotationRate || {}, a = e.acceleration, g = e.accelerationIncludingGravity;
    const hasA = a && a.x != null, hasG = g && g.x != null;
    return {
      t, a: r4(r.alpha), b: r4(r.beta), g: r4(r.gamma),
      ax: hasA ? r4(a.x) : null, ay: hasA ? r4(a.y) : null, az: hasA ? r4(a.z) : null,
      gx: hasG ? r4(g.x) : null, gy: hasG ? r4(g.y) : null, gz: hasG ? r4(g.z) : null,
      angle: angle == null ? null : norm360(angle),
    };
  }
  const fromTouch = tc => ({ id: tc.identifier, cx: r2(tc.clientX), cy: r2(tc.clientY), rx: r2(tc.radiusX || 0), ry: r2(tc.radiusY || 0) });
  const packMotion = m => ['m', m.t, m.a, m.b, m.g, m.ax, m.ay, m.az, m.gx, m.gy, m.gz, m.angle];
  const unpackMotion = r => ({ t: r[1], a: r[2], b: r[3], g: r[4], ax: r[5], ay: r[6], az: r[7], gx: r[8], gy: r[9], gz: r[10], angle: r[11] });
  const packTouches = (t, list, w, h) => ['t', t, w, h, list.map(p => [p.id, p.cx, p.cy, p.rx, p.ry])];
  const unpackTouchList = rows => rows.map(r => ({ id: r[0], cx: r[1], cy: r[2], rx: r[3], ry: r[4] }));
  function packEvent(e) {
    if (e.type === 'shot') return [e.t, 'shot', e.shot.grade, r4(e.shot.dev)];
    if (e.type === 'alarmStart') return [e.t, 'alarmStart', e.reason, r4(e.rot), r4(e.lin), r4(e.dev)];
    if (e.type === 'drillBeep') return [e.t, 'drillBeep', e.rep];
    if (e.type === 'drillCue') return [e.t, 'drillCue', e.cue, e.rep];
    if (e.type === 'drillEnd') return [e.t, 'drillEnd', e.drill, r4(e.result.total)];
    return [e.t, e.type];
  }

  /** Replay a recording through a fresh engine. overrides: settings to change (e.g. axisMode). */
  function replay(rec, overrides) {
    const S = Object.assign({}, DEFAULTS, rec.settings || {}, overrides || {});
    const events = [], path = [];
    const eng = createEngine(S, { onEvent: e => events.push(e) });
    for (const row of rec.log) {
      switch (row[0]) {
        case 'm': eng.motion(unpackMotion(row)); break;
        case 't': eng.touches(row[1], unpackTouchList(row[4]), row[2], row[3]); break;
        case 'p': eng.setPaused(!!row[2], row[1]); break;
        case 'd': eng.setDownrange(row[1]); break;
        case 'r': eng.startDrill(row[1], row[2], row[3], row[4]); break;
        case 'w': eng.syncWall(row[1], row[2]); break;
        case 'x': eng.cancelDrill(row[1]); break;
        case 'f': eng.tick(row[1]); path.push([row[1], eng.state.aimH, eng.state.aimV, eng.state.dev180]); break;
      }
    }
    return { S, events, packed: events.map(packEvent), path, state: eng.state };
  }

  Object.assign(E, { fromDeviceMotion, fromTouch, packMotion, unpackMotion, packTouches, unpackTouchList, packEvent, replay });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/recording.js'] = '1.0.0';   // written by scripts/stamp.js

// ===== engine.js
/*
 * Trigger Discipline Trainer: the engine, one object `TDT` for the page and for the Node tests.
 * The logic is in the files of engine/, which index.html links before this file. In Node this file loads them.
 * No engine file reads a clock, window or the DOM. Every input carries its own timestamp, so a recorded session replays
 * deterministically.
 */
(() => {
  'use strict';

  // Bump when a change alters engine outputs for the same inputs. Recordings store this;
  // replay.js only demands live == replay for recordings made with the current version.
  const VERSION = '0.22.0';

  // The order of index.html: a file takes names only from the files before it (tests/site/scripts.test.js checks this).
  const FILES = ['settings', 'geometry', 'axis-estimate', 'grading', 'schedule', 'drills', 'view', 'core', 'recording'];
  const inNode = typeof module === 'object' && module.exports;
  if (inNode) for (const f of FILES) require(`./engine/${f}.js`);

  const E = globalThis.TDT_PARTS;                       // what the files give each other; everything outside uses TDT
  E.VERSION = VERSION;
  const { DEFAULTS, ZONES, K, zoneFor, inZone, hasRotation, rotationFresh, axisMismatch, gradeShot, createEngine, summarize,
    DRILL_DEFS, mulberry32, slotAt, nextSlotAfter, rt, r2, r4, fromDeviceMotion, fromTouch, packMotion, unpackMotion,
    packTouches, unpackTouchList, packEvent, replay } = E;
  const TDT = {
    VERSION, DEFAULTS, ZONES, K, zoneFor, inZone, hasRotation, rotationFresh, axisMismatch, gradeShot, createEngine, summarize,
    DRILL_DEFS, mulberry32, slotAt, nextSlotAfter, rt, r2, r4, fromDeviceMotion, fromTouch, packMotion, unpackMotion,
    packTouches, unpackTouchList, packEvent, replay,
  };
  if (inNode) module.exports = TDT; else globalThis.TDT = TDT;
})();
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine.js'] = '1.0.0';   // written by scripts/stamp.js
})({}, () => {});
