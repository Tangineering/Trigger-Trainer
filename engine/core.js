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
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/core.js'] = '1.1.0';   // written by scripts/stamp.js
