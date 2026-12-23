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
