// Runs inside the page, before its own scripts (page.js adds it with addInitScript). It is a phone: a motion sensor that
// the test controls, and, when opts.real is false, a clock that stands still until the test moves it.
//
// The simulated clock replaces performance.now, Date, the timers and requestAnimationFrame. One step is STEP_MS: the due
// timers, one motion sample, one frame. Everything that carries a time stamp is then the same on every run, however busy
// the computer is. Playwright's page.clock does the same job, but it needs about 0.6 s for each simulated second of this
// page, because it leaves the page after every timer. What stays real: Web Audio, service workers, CSS transitions, promises.
//
// Math.random is seeded in both modes, so the delay before a start beep is the same on every run.
module.exports = function installSim(opts) {
  const STEP = opts.stepMs, frames = window.requestAnimationFrame.bind(window), RealDate = Date, timeout = window.setTimeout.bind(window);
  let rnd = opts.seed >>> 0;
  Math.random = () => { let t = rnd += 0x6D2B79F5; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
  if (!opts.fullscreen) Element.prototype.requestFullscreen = undefined;       // as on an iPhone; the viewport can then be resized

  const sim = window.__sim = { n: 0 };
  // kind: 'ok' = rotation rates, 'null' = null rates with live gravity (no gyroscope), 'none' = no samples.
  const src = sim.src = { kind: opts.motion, alpha: 0, beta: 0, alternate: false, gravity: opts.gravity };
  sim.send = (kind = src.kind) => {
    if (kind === 'none' || typeof DeviceMotionEvent === 'undefined') return;
    const sg = src.alternate && sim.n++ % 2 === 0 ? -1 : 1, e = { interval: STEP };
    if (kind !== 'allnull') {
      e.rotationRate = kind === 'null' ? { alpha: null, beta: null, gamma: null } : { alpha: sg * src.alpha, beta: sg * src.beta, gamma: 0 };
      e.acceleration = { x: 0, y: 0, z: 0 };
      if (src.gravity || kind === 'null') e.accelerationIncludingGravity = { x: 0, y: 0, z: 9.81 };
    }
    let ev;                                                // WebKit has the event but no constructor for it
    try { ev = new DeviceMotionEvent('devicemotion', e); } catch (x) { ev = Object.assign(new Event('devicemotion'), e); }
    window.dispatchEvent(ev);
  };
  sim.set = o => { if (o.alternate && !src.alternate) sim.n = 0; Object.assign(src, o); };
  const Audio = window.AudioContext;
  if (Audio) window.AudioContext = class extends Audio { constructor(...a) { super(...a); sim.audio = this; } };
  // CSS transitions run in real time. Jump to their end before a colour or a place is read.
  sim.settle = () => { document.body.getBoundingClientRect(); document.getAnimations().forEach(a => { if (a instanceof CSSTransition) a.finish(); }); };
  const frame = () => new Promise(ok => { frames(ok); timeout(ok, 250); });             // at most 250 ms: a hidden page may draw none
  sim.realFrames = async n => { for (let i = 0; i < n; i++) await frame(); };

  if (opts.real) {
    setInterval(() => (sim.onStep ? sim.onStep() : sim.send()), STEP);
    sim.run = ms => new Promise(ok => timeout(ok, ms));
    sim.steps = n => sim.run(n * STEP);
    sim.until = async (test, arg, max) => {
      for (const end = performance.now() + max * STEP; performance.now() < end; await sim.run(STEP)) if (test(window.__tdt(), arg)) return true;
      return false;
    };
    return;
  }

  let now = 100, id = 0, queue = new Map();
  const timers = new Map(), T0 = opts.wall - now;
  performance.now = () => now;
  window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(T0 + now); } static now() { return T0 + now; } };
  const add = (fn, ms, every, a) => { timers.set(++id, { fn, at: now + Math.max(1, +ms || 0), every, a }); return id; };
  window.setTimeout = (fn, ms, ...a) => add(fn, ms, 0, a);
  window.setInterval = (fn, ms, ...a) => add(fn, ms, Math.max(1, +ms || 0), a);
  window.clearTimeout = window.clearInterval = i => { timers.delete(i); };
  window.requestAnimationFrame = fn => { queue.set(++id, fn); return id; };
  window.cancelAnimationFrame = i => { queue.delete(i); };

  const step = () => {
    const end = now + STEP;
    for (;;) {
      let next = null;
      for (const [i, t] of timers) if (t.at <= end && (!next || t.at < next[1].at)) next = [i, t];
      if (!next) break;
      const [i, t] = next;
      now = Math.max(now, t.at);
      if (t.every) t.at += t.every; else timers.delete(i);
      t.fn(...t.a);
    }
    now = end;
    if (sim.onStep) sim.onStep(); else sim.send();
    const q = queue; queue = new Map();
    q.forEach(fn => fn(now));
  };
  const breathe = i => (i % 250 === 249 ? new Promise(ok => timeout(ok, 0)) : null);     // let the page's real events in
  sim.steps = async n => { for (let i = 0; i < n; i++) { step(); await breathe(i); } };
  sim.run = ms => sim.steps(Math.ceil(ms / STEP));
  // Step until test(window.__tdt(), arg) holds, at most `max` steps. It is evaluated after each frame.
  sim.until = async (test, arg, max) => {
    for (let i = 0; i < max; i++) { step(); await breathe(i); if (test(window.__tdt(), arg)) return true; }
    return false;
  };
};
