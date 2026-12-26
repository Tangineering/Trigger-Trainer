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
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/geometry.js'] = '1.1.0';   // written by scripts/stamp.js
