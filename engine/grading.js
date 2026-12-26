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
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/grading.js'] = '1.1.0';   // written by scripts/stamp.js
