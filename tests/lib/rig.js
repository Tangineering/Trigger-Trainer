// The engine with a simulated phone round it, in Node: no page, no browser. One step is one motion sample, then one
// tick, STEP_MS apart, as the page does it. st() returns the same field names as window.__tdt() for engine state.
const TDT = require('../../engine.js');
const { W, H, STEP_MS } = require('./geometry.js');
const finger = require('./finger.js');

class Rig {
  constructor(settings = {}) {
    this.S = Object.assign({}, TDT.DEFAULTS, settings);
    this.t = 1000; this.events = []; this.fingers = new Map();
    this.engine = TDT.createEngine(this.S, { onEvent: e => this.events.push(e) });
    this.engine.setPaused(false, this.t);
  }
  // Same meaning as CDP Input.dispatchTouchEvent: a start or a move names points, an end names those that lift ([] = all).
  touch(type, pts) {
    if (type === 'touchEnd') { if (pts.length) pts.forEach(p => this.fingers.delete(p[2])); else this.fingers.clear(); }
    else for (const [cx, cy, id] of pts) this.fingers.set(id, { id, cx, cy, rx: 25, ry: 25 });
    this.engine.touches(this.t, [...this.fingers.values()], W, H);
  }
  step(alpha = 0, beta = 0, gamma = 0) {
    this.t += STEP_MS;
    this.engine.motion(TDT.fromDeviceMotion({ rotationRate: { alpha, beta, gamma }, acceleration: { x: 0, y: 0, z: 0 }, interval: STEP_MS }, this.t, 90));
    this.engine.tick(this.t);
  }
  motion(alpha, beta = alpha, n = 15) { for (let i = 0; i < n; i++) this.step(alpha, beta); }
  wobble(rate, n = 15, beta = 1) { for (let i = 0; i < n; i++) { const r = i % 2 ? rate : -rate; this.step(r, r * beta); } }
  swing(rate, test, arg, max = 400) {
    for (let i = 0; i < max; i++) { this.step(rate); if (test(this.st(), arg)) return true; }
    return false;
  }
  wait(ms) { this.still(Math.ceil(ms / STEP_MS)); }
  until(test, ms, arg) { this.swing(0, test, arg, Math.ceil(ms / STEP_MS)); return this.st(); }
  pause(on) { this.engine.setPaused(on, this.t); }
  setDownrange() { return this.engine.setDownrange(this.t); }
  startDrill(id, seed = 1, wall) { return this.engine.startDrill(this.t, id, seed, wall); }
  types(re) { return this.events.filter(e => re.test(e.type)); }
  st() {
    const s = this.engine.state, d = s.drill;
    return { armed: s.armed, onRest: s.onRest, restContact: s.restContact, ignored: s.ignored.size, alarmActive: s.alarmActive, alarmReason: s.alarmReason,
      violations: s.violations, breaks180: s.breaks180, shots: s.shots.length, lastGrade: s.shots.length ? s.shots[s.shots.length - 1].grade : null,
      trig: s.trig ? { pull: s.trig.pull, fired: s.trig.fired } : null, inPress: s.inPress, rotEMA: s.rotEMA, aimH: s.aimH, aimV: s.aimV,
      refSet: s.refSet, dev180: s.dev180, devOff: s.devOff, summary: TDT.summarize(s), drillRuns: s.drillRuns.length,
      drill: d && { id: d.id, phase: d.phase, shots: d.shots.length, early: d.early, rep: d.rep, repsDone: d.reps.length, curShots: d.cur ? d.cur.shots.length : 0,
        cuePending: d.cueDueAt != null, dueSet: d.dueAt != null, freeOnTrigger: !!s.drillFree, shared: !!d.shared, slot: d.slot ?? null, result: d.result } };
  }
}
module.exports = { Rig: finger(Rig), TDT };
