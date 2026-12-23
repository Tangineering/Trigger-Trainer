// The trainer: finger, trigger and alarms.
(E => {
  'use strict';
  const { K, ZONES, zoneFor, inZone, norm360, r4, hasRotation, rotationFresh, NOT_MEASURED, gradeShot, newTally, addToTally,
    mulberry32, classCycle, slotAt, nextSlotAfter, DRILL_DEFS, drillActive, createAxisEstimator } = E;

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
      qOff: null, devOff: 0,                       // orientation when the finger left the frame; drift from it (deg, D-56)
      trig: null, lastTrace: null, shots: [], tally: newTally(),
      touches: new Map(),
      ctrl: null,                                  // id of the one touch that controls the engine (D-113, D-115)
      ignored: new Set(),                          // ids of touches ignored until lifted (D-115); see touches()
      axisEst: null,                               // advisory gyro-axis estimate {cand, margin, motionS, windows} (D-57)
      drill: null,                                 // current drill run (null = Freestyle); see startDrill()
      drillRuns: [],                               // results of the runs finished this session (resetStats clears)
      drillFree: false,                            // Transitions window this tick: no move alarm on the trigger (D-112 d)
    };
    let grav = null, vw = 1, vh = 1;
    const axisEstimator = createAxisEstimator();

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
      const D2R = Math.PI / 180, ox = mx * D2R * dtQ, oy = my * D2R * dtQ, oz = mz * D2R * dtQ;
      const th = Math.hypot(ox, oy, oz);
      if (th > 0) {
        const sn = Math.sin(th / 2) / th, c = Math.cos(th / 2);
        const [w, x, y, z] = st.q, dx = ox * sn, dy = oy * sn, dz = oz * sn;
        const nq = [w * c - x * dx - y * dy - z * dz, w * dx + x * c + y * dz - z * dy,
                    w * dy - x * dz + y * c + z * dx, w * dz + x * dy - y * dx + z * c];
        const n = Math.hypot(nq[0], nq[1], nq[2], nq[3]);
        st.q = nq.map(v => v / n);
      }
      if (reOff) st.qOff = st.q.slice();
    }

    // Angle between R·ŷ and ŷ for a unit quaternion (roll about the muzzle axis ŷ leaves it unchanged).
    function muzzleAngle(q) {
      const x = q[1], z = q[3];
      return Math.acos(Math.max(-1, Math.min(1, 1 - 2 * (x * x + z * z)))) * 180 / Math.PI;
    }

    function deviation180() { return muzzleAngle(st.q); }

    /** Muzzle angle (deg, roll ignored) between orientation qRef and now: qRel = conj(qRef) · st.q. */
    function deviationFrom(qRef) {
      const [aw, ax, ay, az] = qRef, [bw, bx, by, bz] = st.q;
      return muzzleAngle([aw * bw + ax * bx + ay * by + az * bz, aw * bx - ax * bw - ay * bz + az * by,
                          aw * by + ax * bz - ay * bw - az * bx, aw * bz - ax * by + ay * bx - az * bw]);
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

    // D-75: the touch that engaged the trigger never counts as frame contact, wherever it moves.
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

    function updateTrigger(t) {
      if (st.trig && !st.touches.has(st.trig.id)) endTrigger(t);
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
      drillAlarm();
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
      const wasFree = freeOnTrigger();
      st.trig = null;
      // Transitions (D-112 f): a finger lifted off the trigger inside the window, not onto the frame, is judged by the
      // normal off-frame rules from here, so the swing already made is not counted as drift.
      if (wasFree && st.qOff) st.qOff = st.q.slice();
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
      tr.fired = true; tr.breakT = t; tr.breakIdx = tr.trace.length;
      emit({ type: 'shot', t, shot });
      if (st.drill) drillShot(t, shot);
    }

    /* Drill run (D-97, D-98). Phases: standby (waiting for the frame, then the random delay) → live (beep given,
       counting shots) → finishing (the last shot, def.shots, fired, timer stopped, waiting for the finger on the frame)
       → ended. Transitions (D-111, D-112) is single-string with shots: 10; from its first shot until the tenth (phase
       live, at least one shot) the finger on the trigger suspends the move alarm (freeOnTrigger, gated in tick()).
       Per-rep drills loop live → finishing once per rep: finishing waits cueHoldMs with the finger on the frame,
       then emits drillCue (reps 1–4) or drillEnd (last rep). After the cue Low Ready (D-96, next: 'standby') goes
       back to standby with the next beep due delayMs after it; Box Drill (D-95, next: 'live', cue 'move') makes the
       next position live at once. */
    function drillShot(t, shot) {
      const d = st.drill;
      const def = DRILL_DEFS[d.id];
      if (d.phase === 'standby') {                        // before the beep: counted, not timed (D-98 d)
        d.early++;
        if (def.reps) d.earlyPending++;                   // per-rep: carried into the next rep's result
        return;
      }
      if (def.reps) {                                     // per-rep (Low Ready, Box): shots of the rep in progress
        if (d.phase !== 'live' && d.phase !== 'finishing') return;
        d.cur.shots.push({ t, grade: shot.grade, dev: shot.dev, unsafe: shot.unsafe });
        if (d.phase === 'live' && d.cur.shots.length >= def.shotsPerRep) d.phase = 'finishing';
        return;
      }
      if (d.phase !== 'live') return;                     // finishing / ended: an ordinary Freestyle shot
      d.shots.push({ t, grade: shot.grade, dev: shot.dev, unsafe: shot.unsafe });
      if (d.shots.length < def.shots) return;
      const ts = d.shots.map(x => x.t), splits = [];
      for (let i = 1; i < ts.length; i++) splits.push(r4(ts[i] - ts[i - 1]));
      d.result = {
        drill: d.id, seed: d.seed, beepT: d.beepT, first: r4(ts[0] - d.beepT), splits, total: r4(ts[ts.length - 1] - d.beepT),
        shots: d.shots.map(x => ({ grade: x.grade, dev: x.dev, unsafe: x.unsafe })),
        early: d.early, alarms: 0, withAlarm: false, endT: null,
      };
      if (def.pairShots) {                                // Transitions (D-112 j): within a pair vs between pairs
        const transitions = splits.filter((_, i) => i % 2 === 1);
        d.result.pairSplits = splits.filter((_, i) => i % 2 === 0);
        d.result.transitions = transitions;
        d.result.avgTransition = transitions.length ? r4(transitions.reduce((a, b) => a + b, 0) / transitions.length) : null;
      }
      d.phase = 'finishing';
      if (def.onTriggerFree) {                            // the window ends at the last shot's break (D-112 g)
        if (st.qOff) st.qOff = st.q.slice();
        st.trig.moveMs = 0;
      }
    }

    function tickDrill(t) {
      const d = st.drill;
      const def = DRILL_DEFS[d.id];
      if (!st.alarmActive) { d.alarmCounted = false; d.alarmInPending = false; }   // the episode is over
      if (d.phase === 'standby') {
        // Rep 1 (and Bill): the delay starts at the first armed tick on the frame. Later Low Ready reps: the cue set it.
        if (d.dueAt == null && st.armed && st.onRest) {
          if (d.shared) joinSlot(d, t);
          else {
            const [lo, hi] = def.delayMs;
            d.dueAt = t + lo + d.rng() * (hi - lo);
          }
        }
        // Shared run: a slot the finger is not ready for passes silently; wait for the next one (D-136 c).
        if (d.shared && d.dueAt != null && t >= d.dueAt
            && !(st.onRest && t - st.restSinceT >= K.DRILL_BEEP_HOLD_MS)) {
          d.slot = nextSlotAfter(d.seed, classCycle(S), t + d.wallOff, true);
          d.dueAt = slotAt(d.seed, classCycle(S), d.slot) - d.wallOff;
          return;
        }
        // The beep only plays with the finger on the frame: if it is off when due, at the first tick back on.
        // It also waits until the finger has been on the frame DRILL_BEEP_HOLD_MS, clear of the OK tone (D-104).
        if (d.dueAt != null && t >= d.dueAt && st.onRest && t - st.restSinceT >= K.DRILL_BEEP_HOLD_MS) {
          if (def.reps) {
            d.rep++; d.phase = 'live';
            if (d.rep === 1) d.beepT = t;
            d.cur = { rep: d.rep, startT: t, beepT: t, shots: [], early: d.earlyPending, alarms: d.alarmsPending };
            if (d.shared) d.cur.slot = d.slot;
            d.earlyPending = 0; d.alarmsPending = 0;
            // An alarm still sounding at the beep marks the rep; it counts into the run only once per episode, and
            // into this rep only if it is not already there from between the reps.
            if (st.alarmActive) {
              if (!d.alarmCounted) d.alarms++;
              if (!d.alarmInPending) d.cur.alarms++;
              d.alarmCounted = true;
            }
            d.alarmInPending = false;
            emit({ type: 'drillBeep', t, drill: d.id, rep: d.rep });
            return;
          }
          d.beepT = t; d.rep = 1; d.phase = 'live';
          // an alarm (180) still sounding at the beep marks the run (once per episode)
          if (st.alarmActive) { if (!d.alarmCounted) d.alarms++; d.alarmCounted = true; }
          emit({ type: 'drillBeep', t, drill: d.id, rep: 1 });
        }
      } else if (d.phase === 'finishing' && def.reps) {
        // Per-rep: cueHoldMs with the finger on the frame after at least shotsPerRep shots (D-98 b); the finger
        // leaving the frame before it ends restarts it (D-98 c). Box's cueHoldMs is 0: cueDueAt = t, so the cue
        // comes at the FIRST tick with the finger on the frame, after that tick's OK event (same t, D-95).
        if (!st.onRest) { d.cueDueAt = null; return; }
        if (d.cueDueAt == null) d.cueDueAt = t + def.cueHoldMs;
        if (t < d.cueDueAt) return;
        const c = d.cur, s = c.shots;
        const shots = s.map(x => ({ grade: x.grade, dev: x.dev, unsafe: x.unsafe }));
        if (def.next === 'live') {                        // Box: time = previous cue (or the beep) → first shot here
          const splits = [];
          for (let i = 1; i < s.length; i++) splits.push(r4(s[i].t - s[i - 1].t));
          d.reps.push({
            rep: c.rep, startT: c.startT, beepT: c.beepT, time: r4(s[0].t - c.startT), splits, shots,
            early: c.early, alarms: c.alarms, withAlarm: c.alarms > 0,
          });
        } else {
          const rr = {
            rep: c.rep, beepT: c.beepT, reaction: r4(s[0].t - c.beepT), split: r4(s[1].t - s[0].t), shots,
            early: c.early, alarms: c.alarms, withAlarm: c.alarms > 0,
          };
          if (d.shared) { rr.shared = true; rr.slot = c.slot; }
          d.reps.push(rr);
        }
        const lastShotT = s[s.length - 1].t;
        d.cur = null; d.cueDueAt = null;
        if (d.rep < def.reps) {
          emit({ type: 'drillCue', t, drill: d.id, cue: def.cue, rep: d.rep });
          if (def.next === 'live') {                      // Box: the next position is live now, no beep (D-95)
            d.rep++;
            d.cur = { rep: d.rep, startT: t, beepT: null, shots: [], early: 0, alarms: 0 };
            // A (180) alarm still sounding at the cue marks the next position too; the run counted it already.
            if (st.alarmActive) d.cur.alarms = 1;
            d.phase = 'live';
          } else {
            if (d.shared) joinSlot(d, t);                 // shared: the first slot CLASS_JOIN_MS or more after the cue
            else {
              const [lo, hi] = def.delayMs;
              d.dueAt = t + lo + d.rng() * (hi - lo);     // Low Ready: next beep 2–5 s after the cue (D-96)
            }
            d.phase = 'standby';
          }
          return;
        }
        let res;
        if (def.next === 'live') {                        // Box: total = beep → last shot at position 5
          res = {
            drill: d.id, seed: d.seed, beepT: d.beepT, reps: d.reps, total: r4(lastShotT - d.beepT),
            early: d.early, alarms: d.alarms, withAlarm: d.alarms > 0, endT: t,
          };
        } else {
          const clean = d.reps.filter(x => !x.withAlarm).map(x => x.reaction);
          res = {
            drill: d.id, seed: d.seed, beepT: d.reps[0].beepT, reps: d.reps, total: r4(t - d.reps[0].beepT),
            avgReaction: clean.length ? r4(clean.reduce((a, b) => a + b, 0) / clean.length) : null,
            bestReaction: clean.length ? Math.min.apply(null, clean) : null,
            early: d.early, alarms: d.alarms, withAlarm: d.alarms > 0, endT: t,
          };
          if (d.shared) res.shared = true;
        }
        d.result = res;
        d.phase = 'ended';
        st.drillRuns.push(res);
        emit({ type: 'drillEnd', t, drill: d.id, result: res });
      } else if (d.phase === 'finishing' && st.onRest) {
        const res = d.result;
        res.alarms = d.alarms; res.withAlarm = d.alarms > 0; res.endT = t;
        d.phase = 'ended';
        st.drillRuns.push(res);
        emit({ type: 'drillEnd', t, drill: d.id, result: res });
      }
    }

    // Counts alarm episodes from the beep to the end (a move alarm escalating to 180 is one episode).
    // Per-rep drills also count into the rep in progress, and (Low Ready) an episode that starts between reps (standby
    // after rep 1's beep) into the run and the next rep (carried in alarmsPending to its beep). Box has no standby
    // after the beep.
    const drillAlarm = () => {
      const d = st.drill;
      if (!d) return;
      if (d.phase === 'live' || d.phase === 'finishing') { d.alarms++; if (d.cur) d.cur.alarms++; d.alarmCounted = true; }
      else if (d.phase === 'standby' && d.rep > 0 && DRILL_DEFS[d.id].reps) {
        d.alarms++; d.alarmsPending++; d.alarmCounted = true; d.alarmInPending = true;
      }
    };

    // Replay only (D-165), shared run: the first slot at least CLASS_JOIN_MS after engine time t (no generator call).
    function joinSlot(d, t) {
      d.slot = nextSlotAfter(d.seed, classCycle(S), t + d.wallOff + K.CLASS_JOIN_MS, false);
      d.dueAt = slotAt(d.seed, classCycle(S), d.slot) - d.wallOff;
    }

    function freshRun(d) {
      if (d.shared) d.slot = null;                  // shared / wallOff / seed belong to the run and stay
      d.phase = 'standby'; d.dueAt = null; d.beepT = null; d.rep = 0; d.shots = []; d.early = 0; d.alarms = 0; d.result = null;
      d.reps = []; d.cur = null; d.cueDueAt = null; d.earlyPending = 0;   // per-rep (a cancel loses the reps, D-98 e, D-107)
      d.alarmsPending = 0; d.alarmCounted = false; d.alarmInPending = false;
      return d;
    }

    // A run replaced or dropped inside the Transitions window: re-take the drift reference (as at a lift, D-112 f) so
    // the swing already made does not alarm at the next tick, and clear the window flag.
    function closeWindow() {
      if (freeOnTrigger() && st.qOff) st.qOff = st.q.slice();
      st.drillFree = false;
    }

    /** Start a run of drill `id` (a ready DRILL_DEFS key) with generator seed `seed`. Returns false and changes
     *  nothing for an unknown or not-yet-built drill. A run already in progress is cancelled first. `wall` (optional,
     *  ms, the wall clock at t) makes a shareable drill a shared run: replay only (D-165), the page never passes it. */
    function startDrill(t, id, seed, wall) {
      const def = Object.prototype.hasOwnProperty.call(DRILL_DEFS, id) ? DRILL_DEFS[id] : null;
      if (!def || !def.ready) return false;
      closeWindow();
      if (drillActive(st.drill)) emit({ type: 'drillCancel', t, drill: st.drill.id });
      const shared = !!def.shareable && Number.isFinite(wall);
      st.drill = freshRun({ id, seed: seed >>> 0, rng: mulberry32(seed), shared, wallOff: shared ? wall - t : null });
      return true;
    }

    /** Replay only (D-165). The wall clock at engine time t (after a resume): re-anchor a shared run, keeping the pending slot. */
    function syncWall(t, wall) {
      const d = st.drill;
      if (!d || !d.shared || !Number.isFinite(wall)) return;
      d.wallOff = wall - t;
      if (d.phase === 'standby' && d.dueAt != null && d.slot != null) d.dueAt = slotAt(d.seed, classCycle(S), d.slot) - d.wallOff;
    }

    /** Back to Freestyle: cancel any run in progress (event) and drop the drill. */
    function cancelDrill(t) {
      if (!st.drill) return;
      closeWindow();
      if (drillActive(st.drill)) emit({ type: 'drillCancel', t, drill: st.drill.id });
      st.drill = null;
    }

    // Transitions window (D-112 d): a drill with onTriggerFree, live, at least one shot, finger on the trigger.
    // Phase finishing (after the last shot) is outside it by construction.
    const freeOnTrigger = () => {
      const d = st.drill;
      return !!d && !!DRILL_DEFS[d.id].onTriggerFree && d.phase === 'live' && d.shots.length > 0 && !!st.trig;
    };

    function tick(t) {
      if (st.paused) return;
      if (st.lastMotionT && t - st.lastMotionT > K.STALE_MOTION_MS) st.linEMA = 0;
      if (!rotationFresh(st.lastRotT, t)) st.rotEMA = 0;
      checkDownrange(t);

      const rest = restTouch();
      st.restContact = !!rest;
      if (rest) { if (!st.onRest) st.restSinceT = t; st.restLostAt = null; st.onRest = true; st.qOff = null; }
      else if (st.onRest) {
        if (st.restLostAt == null) st.restLostAt = t;
        if (t - st.restLostAt > K.REST_LOSS_DEBOUNCE_MS) { st.onRest = false; st.offSince = st.restLostAt; st.qOff = st.q.slice(); }
      }

      const moving = st.rotEMA > S.moveDps || st.linEMA > S.moveAcc;
      if (!moving) st.movingSince = null;
      else if (st.movingSince == null) st.movingSince = t;

      const tr0 = st.trig;
      const inPress = !!tr0 && (tr0.fired ? t - tr0.breakT <= K.PRESS_AFTER_BREAK_MS
                                          : tr0.pull >= S.pullPx * K.PULL_START_FRACTION);
      if (st.inPress && !inPress) st.pressEndAt = t;
      st.inPress = inPress;
      // Total time moving during this press (each follow-up shot starts its own count), so a wobble
      // broken into short bursts adds up instead of restarting the clock.
      const dtMs = st.lastTickT == null ? 0 : Math.max(0, Math.min(t - st.lastTickT, K.MAX_DT_S * 1000));
      st.lastTickT = t;
      if (inPress && moving) tr0.moveMs += dtMs;

      st.drillFree = freeOnTrigger();                 // after this tick's st.trig (D-112 d)
      st.dev180 = st.refSet ? deviation180() : 0;     // live readout even before arming
      st.devOff = st.qOff ? deviationFrom(st.qOff) : 0;
      if (!st.armed) {
        // The only alarm before arming is the one for a trigger touched before the frame (D-149); the frame ends it.
        // `armed` plays the OK tone, so no separate `ok` follows.
        if (st.onRest) {
          if (st.alarmActive) { st.alarmActive = false; st.alarmReason = null; emit({ type: 'alarmStop', t }); }
          st.armed = true; emit({ type: 'armed', t });
        }
      } else {
        if (S.rule180 && st.refSet && st.dev180 > S.limit180Deg && st.alarmReason !== '180') {
          const wasActive = st.alarmActive;
          st.alarmActive = true; st.alarmReason = '180'; st.breaks180++;     // also escalates a movement alarm
          if (!wasActive) drillAlarm();
          emit({ type: 'alarmStart', t, reason: '180', rot: st.rotEMA, lin: st.linEMA, dev: st.dev180 });
        }
        if (st.alarmActive) {
          const back = st.alarmReason !== '180' || !S.rule180 || !st.refSet || st.dev180 < S.limit180Deg - K.HYST_180_DEG;
          if (st.onRest && back) {
            st.alarmActive = false; st.alarmReason = null;
            emit({ type: 'alarmStop', t }); emit({ type: 'ok', t });
          }
        } else if (st.onRest && !st.wasOnRest) {
          emit({ type: 'ok', t });
        }
        // Off the frame, movement alarms after the grace period. A finger resting on the trigger
        // counts as off the frame. During a press (pull started → shortly after the break) one short
        // jerk is graded, not alarmed, but more than jerkMs of movement in total still alarms.
        // Grace also applies after a press ends and after the finger leaves the trigger.
        // In every off-frame state (trigger and press included) the muzzle may also drift at most
        // offFrameDeg from where it pointed when the finger left, however slowly (D-56).
        // Inside the Transitions window (st.drillFree, D-112 d) none of these start an alarm; the 180 rule above stays.
        if (!st.onRest && !st.alarmActive && !st.drillFree) {
          let alarm;
          if (st.inPress) alarm = st.trig.moveMs > S.jerkMs;
          else alarm = moving && t - st.offSince > S.graceMs && t - st.pressEndAt > S.graceMs && t - st.trigOffAt > S.graceMs
                       && (!st.trig || t - st.movingSince > K.ON_TRIGGER_CONFIRM_MS);
          if (!alarm && st.qOff && st.devOff > S.offFrameDeg && t - st.offSince > S.graceMs) alarm = true;
          if (alarm) startMoveAlarm(t);
        }
      }
      st.wasOnRest = st.onRest;
      if (st.drill) tickDrill(t);

      const tr = st.trig;
      if (tr) retakeOrigin(tr, t);
      if (tr && pullStarted(tr) && st.armed && !tr.blind && (!tr.fired || t - tr.breakT < K.FOLLOW_THROUGH_MS) && tr.trace.length < K.TRACE_MAX) {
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
        // A pause cancels a run without the completion tone; the drill waits in a fresh standby (D-98 e).
        // The generator carries on, so the next run's delay is still decided by the seed.
        if (drillActive(st.drill)) {
          emit({ type: 'drillCancel', t, drill: st.drill.id });
          freshRun(st.drill);
        }
      } else if (st.touches.size) {
        updateTrigger(t);
      }
    }

    /** The user pressed Set downrange: wherever the muzzle points now is downrange. Returns false and changes nothing
     *  without fresh rotation data: the muzzle could not be followed from here (WQ-062). */
    function setDownrange(t) {
      if (!rotationFresh(st.lastRotT, t)) return false;
      st.q = [1, 0, 0, 0]; st.refSet = true; st.dev180 = 0; st.prevW = null;
      if (st.qOff) st.qOff = st.q.slice();           // st.q restarted: restart the off-frame drift reference too
      emit({ type: 'downrange', t });
      return true;
    }

    function resetStats() { st.shots = []; st.violations = 0; st.breaks180 = 0; st.lastTrace = null; st.tally = newTally();
      axisEstimator.reset(); st.axisEst = null; st.drillRuns = [];
    }

    return { motion, touches, tick, setPaused, setDownrange, resetStats, startDrill, cancelDrill, syncWall, state: st,
      version: E.VERSION };
  }

  Object.assign(E, { createEngine });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/core.js'] = '1.0.0';   // written by scripts/stamp.js
