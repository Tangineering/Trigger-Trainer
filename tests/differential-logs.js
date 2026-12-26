// Input logs for tests/differential.js: seeded random sessions and short logs aimed at one rule each. The rows are those of
// a recording (engine.js, "record / replay helpers"), plus ['z', t] for resetStats(), which a recording does not carry.
// The student is simulated on the engine passed in (always the frozen one), so that drills are really finished.
const W = 844, H = 390;

// Own generator: the logs must not change when the engine's does.
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x9E3779B9) >>> 0;
    let t = a ^ (a >>> 16); t = Math.imul(t, 0x21F0AAAD); t ^= t >>> 15; t = Math.imul(t, 0x735A2D97);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}

function feed(eng, T, row) {
  switch (row[0]) {
    case 'm': eng.motion(T.unpackMotion(row)); break;
    case 't': eng.touches(row[1], T.unpackTouchList(row[4]), row[2], row[3]); break;
    case 'p': eng.setPaused(!!row[2], row[1]); break;
    case 'd': eng.setDownrange(row[1]); break;
    case 'r': eng.startDrill(row[1], row[2], row[3], row[4]); break;
    case 'w': eng.syncWall(row[1], row[2]); break;
    case 'x': eng.cancelDrill(row[1]); break;
    case 'z': eng.resetStats(); break;
    case 'f': eng.tick(row[1]); break;
    default: throw new Error(`unknown row ${row[0]}`);
  }
}

/** A simulated phone and hand. Every call appends rows and feeds them to a live engine. */
function student(T, settings, rnd, angle = 90) {
  const S = Object.assign({}, T.DEFAULTS, settings), eng = T.createEngine(S, {}), log = [], WALL = 1_770_000_000_000;
  const mir = x => (S.hand === 'left' ? W - x : x), back = S.hand === 'left' ? 1 : -1;
  let id = 0, touches = [], shared = false;
  const p = {
    S, eng, log, t: 1000, rate: [0, 0, 0], acc: 0, tremor: 0, data: 'ok', jitter: 0, drop: 0, noLinear: false,
    row(...r) { log.push(r); feed(eng, T, r); },
    frame() {
      p.t = T.rt(p.t + 1000 / 60 + (rnd() - 0.5) * p.jitter);
      const n = () => T.r4((rnd() - 0.5) * p.tremor), lin = p.noLinear ? null : T.r4(p.acc);
      if (p.data !== 'none' && rnd() >= p.drop) {
        const [a, b, g] = p.data === 'ok' ? p.rate.map(x => T.r4(x + n())) : p.data === 'part' ? [1, null, 2] : [null, null, null];
        const dead = p.data === 'allnull';
        p.row('m', p.t, a, b, g, dead ? null : lin, dead || lin == null ? null : 0, dead || lin == null ? null : 0,
          dead ? null : T.r4(p.acc), dead ? null : 0, dead ? null : 9.8, angle);
      }
      p.row('f', p.t);
    },
    run(ms) { for (const e = p.t + ms; p.t < e;) p.frame(); },
    send() { p.row('t', p.t, W, H, touches.map(q => [q.id, T.r2(q.x), T.r2(q.y), 0, 0])); },
    /** New finger in zone 'rest' or 'trigger' (or null = none), replacing the others unless `add`. */
    put(zone, add) {
      if (!add) touches = [];
      if (zone) {
        const z = T.zoneFor(zone, W), x = mir((z.x + z.w * (0.45 + 0.4 * rnd())) * W);
        touches.push({ id: ++id, x, y: (z.y + z.h * (0.2 + 0.6 * rnd())) * H, x0: x });
      }
      p.send();
    },
    /** The last finger lifts and is not replaced; another one stays. */
    lift(first) { if (first) touches.shift(); else touches.pop(); p.send(); },
    /** The first finger slides to the zone, `up` of its height from the lower edge. */
    slideTo(zone, up = 0.5) {
      const z = T.zoneFor(zone, W), q = touches[0]; if (!q) return;
      q.x = q.x0 = mir((z.x + z.w * 0.6) * W); q.y = (z.y + z.h * (1 - up)) * H; p.send();
    },
    /** Trigger finger at `px` rearward of its first contact, reached over `ms`. */
    pull(px, ms) {
      const q = touches[0]; if (!q) return;
      const from = (q.x - q.x0) * back, n = Math.max(1, Math.round(ms * 60 / 1000));
      for (let i = 1; i <= n; i++) { q.x = q.x0 + back * (from + (px - from) * i / n); p.send(); p.frame(); }
    },
    still() { p.rate = [0, 0, 0]; p.acc = 0; },
    pause(on) { p.row('p', p.t, on ? 1 : 0); if (!on && shared) p.row('w', p.t, WALL + p.t + (rnd() < 0.3 ? 4000 * rnd() : 0)); },
    drill(name, seed, cls) { shared = !!cls; p.row(...(cls ? ['r', p.t, name, seed, WALL + p.t] : ['r', p.t, name, seed])); },
    cancel() { shared = false; p.row('x', p.t); },
  };
  return p;
}

const record = (name, p) => ({ name, settings: p.S, log: p.log });

/** Seeded random session: a student who mostly does the drill and often makes mistakes. */
function session(T, seed) {
  const r = random(seed), pick = a => a[Math.floor(r() * a.length)], ms = (a, b) => a + r() * (b - a), chance = q => r() < q;
  const p = student(T, {
    hand: pick(['right', 'left']), axisMode: pick(['auto', 'auto', 'spec', 'ios']), flipH: chance(0.15), flipV: chance(0.15),
    graceMs: pick([300, 300, 0, 1000]), jerkMs: pick([300, 300, 100]), offFrameDeg: pick([5, 5, 2, 10]), rule180: chance(0.9),
    limit180Deg: pick([90, 90, 45]), pullPx: pick([60, 60, 35, 90]), steadyDeg: pick([0.75, 0.75, 1.5]), classCycleMs: pick([8000, 6000]),
  }, r, pick([90, 270]));
  p.jitter = pick([0, 2, 6]); p.tremor = pick([0, 0.5, 3]); p.drop = pick([0, 0, 0.05]); p.noLinear = chance(0.25);
  const D = () => p.eng.state.drill;
  const turn = (dps, time) => { const a = r() * 6.283, b = (r() - 0.5) * 2; p.rate = [Math.cos(a) * dps, Math.sin(a) * dps, b * dps]; p.run(time); p.still(); };
  const full = p.S.pullPx * 1.15;
  // One pull and release; `bad` moves the phone at some moment of it.
  const shot = bad => {
    const slow = chance(0.3), settle = chance(0.35);
    if (settle) { turn(ms(0.5, 6), ms(200, 900)); p.run(ms(0, 200)); }
    if (chance(0.12)) { p.pull(full * ms(0.2, 0.6), ms(50, 200)); p.run(ms(0, 200)); p.pull(chance(0.5) ? 0 : full * 0.1, 60); }   // aborted
    if (chance(0.1)) p.pull(-ms(2, 25), 60);                                                                                        // forward slide
    if (chance(0.2)) p.pull(full * ms(0.03, 0.14), ms(200, 700));                                                                    // creep
    if (bad) { const d = pick([4, 15, 60, 150]); p.rate = [d * (r() - 0.5) * 2, d * (r() - 0.5) * 2, d * (r() - 0.5)]; if (chance(0.3)) p.acc = 3; }
    p.pull(full, slow ? ms(300, 700) : ms(30, 200));
    p.run(ms(0, bad ? 200 : 100)); p.still(); p.run(ms(0, 150));
    p.pull(full * pick([0, 0, 0.1, 0.4]), ms(20, 120));
    p.run(ms(0, 200));
  };
  const toFrame = () => { if (chance(0.7)) { p.put(null); p.run(ms(20, 350)); } p.put('rest'); };
  const accident = () => pick([
    () => { p.pause(true); p.run(ms(50, 800)); if (chance(0.5)) p.put(pick(['rest', 'trigger', null])); p.pause(false); },
    () => { p.t += pick([80, 200, 500, 1500]); if (chance(0.5)) turn(ms(5, 25), 300); },               // no frames, no samples
    () => { p.data = pick(['null', 'none', 'allnull', 'part']); p.run(ms(100, 1500)); if (chance(0.5)) { p.put('trigger'); shot(false); } p.data = 'ok'; },
    () => { p.put(pick(['rest', 'trigger']), true); p.run(ms(50, 400)); if (chance(0.5)) p.lift(true); p.run(ms(50, 400)); },
    () => { p.put(null); p.run(ms(10, 120)); p.put('rest'); },                                           // contact flicker
    () => { p.put('rest'); p.run(200); p.slideTo('trigger'); p.run(200); p.slideTo('rest'); p.run(ms(100, 300)); },
    () => { p.put(null); p.run(ms(100, 500)); turn(pick([3, 12, 40, 120]), ms(100, 900)); p.run(ms(0, 400)); },
    () => { p.acc = ms(1, 4); p.run(ms(50, 700)); p.still(); },
    () => { p.row('d', p.t); },
    () => { turn(ms(80, 200), ms(400, 1400)); },
    () => { p.row('z', p.t); },
    () => { p.cancel(); newDrill(); },
  ])();
  const newDrill = () => {
    const d = pick(['bill', 'box', 'lowready', 'class', 'transitions', 'transitions', 'free']);
    if (d === 'free') return;
    p.drill(d === 'class' ? 'lowready' : d, Math.floor(r() * 4294967296), d === 'class');
  };
  const careful = chance(0.6);                       // finishes drills; the others mostly make mistakes
  newDrill(); p.pause(false);
  if (chance(0.7)) p.put('rest');
  p.run(ms(100, 500)); if (chance(0.7)) p.row('d', p.t);
  for (const end = p.t + 60000; p.t < end;) {
    if (chance(careful ? 0.04 : 0.35)) { accident(); continue; }
    const d = D(), waiting = d && (d.phase === 'standby' || d.phase === 'ended');
    if (waiting && d.phase === 'ended' && chance(0.7)) { newDrill(); continue; }
    if (waiting || !p.eng.state.armed || p.eng.state.alarmActive || (d && d.phase === 'finishing')) {
      toFrame();
      const moved = chance(0.4); if (moved) turn(ms(10, 90), ms(100, 500));
      for (let i = 0; i < 40 && D() && D().phase === 'standby'; i++) p.run(200);
      p.run(ms(50, 900));
      if (D() && D().phase === 'standby' && chance(0.7)) continue;
    }
    p.put(null); p.run(ms(20, 300)); p.put('trigger'); p.run(ms(0, 400));
    const n = d && d.id === 'transitions' && d.phase === 'live' ? 10 : d && d.id === 'bill' ? 6 : pick([1, 2, 2, 3]);
    for (let i = 0; i < n; i++) {
      shot(chance(careful ? 0.2 : 0.5));
      if (n === 10 && i % 2) { if (chance(0.15)) { p.put(null); p.run(ms(50, 400)); p.put('trigger'); } turn(ms(30, 120), ms(200, 500)); p.run(ms(50, 400)); }
      if (p.eng.state.alarmActive && chance(0.5)) break;
    }
    toFrame(); p.run(ms(100, 1000));
  }
  return record(`session ${seed}`, p);
}

/** Logs that isolate one rule, where random sessions reach it seldom or hide it behind another alarm. */
function targeted(T) {
  const out = [];
  const make = (name, settings, fn, angle) => {
    const p = student(T, settings, () => 0.5, angle);
    fn(p); out.push(record(name, p));
  };
  const ready = p => { p.pause(false); p.put('rest'); p.run(600); };
  const shoot = p => { p.pull(70, 150); p.run(100); p.pull(0, 100); p.run(150); };
  const live = (p, name) => { p.drill(name, 7); ready(p); while (p.eng.state.drill.phase === 'standby') p.frame(); };

  // The 300 ms bridge credits 6.6 deg at 22 deg/s, under the rate limit: only a new drift reference prevents the alarm.
  make('drift reference after a motion gap over 1 s', {}, p => {
    ready(p); p.put(null); p.run(500); p.rate = [22, 0, 0]; p.frame(); p.t += 1400; p.frame(); p.still(); p.run(1500);
  });
  make('drift reference after Set downrange off the frame', {}, p => {
    ready(p); p.rate = [30, 0, 0]; p.run(1000); p.still(); p.run(500); p.put(null); p.run(600); p.row('d', p.t); p.run(1500);
  });
  make('Transitions: finger lifted after a swing, not onto the frame', {}, p => {
    live(p, 'transitions'); p.put(null); p.run(100); p.put('trigger'); p.run(500); shoot(p); shoot(p);
    p.rate = [80, 0, 0]; p.run(500); p.still(); p.run(400); p.put(null); p.run(1500); p.put('rest'); p.run(300);
  });
  make('Transitions: slow drift after the tenth shot', {}, p => {
    live(p, 'transitions'); p.put(null); p.run(100); p.put('trigger'); p.run(500);
    for (let i = 0; i < 9; i++) { shoot(p); if (i % 2) { p.rate = [60, 0, 0]; p.run(400); p.still(); p.run(400); } }
    p.pull(70, 150); p.run(800); p.rate = [10, 0, 0]; p.run(400); p.still(); p.run(500); p.put('rest'); p.run(300);
  });
  make('Transitions: run dropped after a swing', {}, p => {
    live(p, 'transitions'); p.put(null); p.run(100); p.put('trigger'); p.run(500); shoot(p);
    p.rate = [80, 0, 0]; p.run(500); p.still(); p.run(400); p.cancel(); p.run(1000);
  });
  make('movement split over follow-up shots', {}, p => {
    ready(p); p.put(null); p.run(100); p.put('trigger'); p.run(500);
    for (let i = 0; i < 4; i++) { p.rate = [0, 40, 0]; p.pull(70, 150); p.still(); p.run(60); p.pull(0, 60); p.run(250); }
  });
  // Rolls about the barrel, so that only the rate test can alarm and not the drift limit.
  make('grace after a press and after the finger leaves the trigger', {}, p => {
    ready(p); p.put(null); p.run(100); p.put('trigger'); p.run(500); p.pull(70, 150); p.run(510);
    p.rate = [0, 60, 0]; p.run(170); p.still(); p.run(800);
    p.put(null); p.rate = [0, 60, 0]; p.run(170); p.still(); p.run(800); p.rate = [0, 60, 0]; p.run(170); p.still(); p.run(300);
  });
  make('180 alarm during a movement alarm', {}, p => {
    ready(p); p.row('d', p.t); p.put(null); p.run(500); p.rate = [120, 0, 0]; p.run(1000); p.still(); p.run(200); p.put('rest'); p.run(300);
    p.rate = [-120, 0, 0]; p.run(1000); p.still(); p.run(300);
  });
  make('pause with the finger on the trigger', {}, p => {
    ready(p); p.put(null); p.run(100); p.put('trigger'); p.run(300); p.pull(30, 100);
    p.pause(true); p.run(300); p.put('rest'); p.pause(false); p.run(300); p.put(null); p.run(100); p.put('trigger'); p.run(200); shoot(p);
  });
  // The edge of the strip belongs to the press (D-75, D-193); from 20% of its height on the finger is on the frame (D-192).
  make('the trigger finger on the edge of the frame strip: a press, then a movement alarm that goes on', {}, p => {
    ready(p); p.put(null); p.run(100); p.put('trigger'); p.run(300); p.slideTo('rest', 0.1); p.run(200); shoot(p); shoot(p);
    p.rate = [60, 0, 0]; p.run(600); p.still(); p.run(300); p.put(null); p.run(300); p.put('rest'); p.run(300);
  });
  make('the trigger finger slides onto the frame and back, without a lift', {}, p => {
    ready(p); p.slideTo('trigger'); p.run(300); shoot(p); p.pull(70, 150); p.slideTo('rest'); p.run(300);
    p.slideTo('trigger'); p.run(300); shoot(p); p.pull(30, 100); p.slideTo('rest', 0.3); p.run(300);
    p.put(null); p.run(300); p.put('trigger'); p.run(300); shoot(p); p.put('rest'); p.run(300); p.put(null); p.run(300);
  });
  make('stalled samples while the finger rests on the trigger, then a pull', {}, p => {
    ready(p); p.put(null); p.run(100); p.put('trigger'); p.run(200); p.data = 'none'; p.run(400); p.data = 'ok'; p.run(200); shoot(p);
    p.pull(30, 100); p.data = 'none'; p.run(400); p.data = 'ok'; p.run(200); shoot(p);
  });
  make('stalled samples while moving off the frame', {}, p => {
    ready(p); p.rate = [60, 0, 0]; p.acc = 3; p.run(300); p.data = 'none'; p.run(200); p.put(null); p.run(1200);
  });
  make('180 alarm: past the limit, back to just inside it, then downrange', {}, p => {
    ready(p); p.row('d', p.t); p.rate = [100, 0, 0]; p.run(950); p.still(); p.run(200);
    p.rate = [-50, 0, 0]; while (p.eng.state.dev180 > 88) p.frame(); p.still(); p.run(500); p.rate = [-50, 0, 0]; p.run(1000); p.still(); p.run(200);
  });
  // The finger is back on the frame after the last shot, and only the muzzle is missing (D-153).
  for (const drill of ['bill', 'box', 'lowready']) make(`${drill}: the end waits for the 180 alarm`, {}, p => {
    live(p, drill); p.row('d', p.t); const d = () => p.eng.state.drill, need = drill === 'bill' ? 6 : 2;
    const string = () => { p.put(null); p.run(100); p.put('trigger'); p.run(300); for (let i = 0; i < need; i++) shoot(p); p.put(null); };
    while (need === 2 && d().rep < 5) { const rep = d().rep; string(); p.put('rest'); for (let i = 0; i < 60 && !(d().phase === 'live' && d().rep > rep); i++) p.run(200); }
    string(); p.rate = [120, 0, 0]; p.run(900); p.still(); p.put('rest'); p.run(1500);
    p.rate = [-120, 0, 0]; p.run(900); p.still(); p.run(1500);
  });
  make('180 alarm: every rotation order with the finger on the frame', { axisMode: 'spec' }, p => {
    ready(p); p.row('d', p.t); for (const k of [0, 1, 2]) for (const s of [100, -100]) { p.rate = [0, 0, 0]; p.rate[k] = s; p.run(1000); p.still(); p.run(200); }
  }, 270);
  for (const hand of ['right', 'left']) for (const angle of [90, 270]) make(`presses with movement in each direction, ${hand} hand, angle ${angle}`, { hand }, p => {
    ready(p); p.put(null); p.run(100); p.put('trigger'); p.run(500);
    for (const k of [0, 1, 2]) for (const s of [6, -6]) { p.rate = [0, 0, 0]; p.rate[k] = s; p.pull(70, 250); p.still(); p.run(600); p.pull(0, 100); p.run(400); }
    p.put('rest'); p.run(300);
  }, angle);
  make('phone without linear acceleration, shoved off the frame', {}, p => {
    p.noLinear = true; ready(p); p.put(null); p.run(600); p.acc = 4; p.run(600); p.still(); p.put('rest'); p.run(300);
  });
  make('class code: finger off at a due slot, then a clock step at the resume', {}, p => {
    p.drill('lowready', 99, true); ready(p);
    for (let i = 0; i < 3; i++) {
      const due = p.eng.state.drill.dueAt; p.run(Math.max(0, due - p.t - 200));
      if (i !== 1) p.put(null); p.run(400); p.put('rest'); p.run(500);
    }
    p.pause(true); p.run(500); p.row('p', p.t, 0); p.row('w', p.t, 1_770_000_003_333 + p.t); p.put('rest'); p.run(9000);
  });
  return out;
}

module.exports = { random, feed, session, targeted };
