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

  // REPLAY ONLY (D-165). The page has no class code any more and never starts a shared run. This schedule, joinSlot,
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
