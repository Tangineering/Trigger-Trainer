// Zones and small mathematics: hit test, rounding, freshness of the rotation data.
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
   *  by index.html's drawing, so touch and pixels match. */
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

  Object.assign(E, { ZONES, zoneFor, inZone, norm360, rt, r2, r4, hasRotation, rotationFresh });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/geometry.js'] = '1.0.0';   // written by scripts/stamp.js
