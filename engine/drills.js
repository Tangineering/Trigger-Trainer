// The timed drills (D-93, D-97, D-98): definitions, the two drill families, and the run in progress. docs/spec/drills.md
// describes the rules. core.js knows no drill: it calls the functions that createDrills() returns.
(E => {
  'use strict';
  const { K, r4, mulberry32, classCycle, slotAt, nextSlotAfter } = E;

  // delayMs: random start-beep delay [lo, hi] once the finger is on the frame (D-98 a). A def with ready: false
  // would be rejected by startDrill().
  // Per-rep drills (a def with `reps`): `reps` reps of at least `shotsPerRep` shots; the cue (or, after the last rep,
  // the end) comes `cueHoldMs` after the finger is back on the frame. `cue` names the drillCue; `next` says what
  // follows it: 'standby' (Low Ready, D-96: the next rep's beep is delayMs after the cue) or 'live' (Box Drill, D-95:
  // the next position is live at once, no beep). In Box data a "rep" is a shooting position.
  // `shareable` (Low Ready): replay only (D-165); with a wall time at startDrill the run is a shared run (schedule.js).
  // Single-string drills (a def with `shots`, Bill and Transitions): one beep, `shots` shots, timer stopped at the last.
  // `pairShots` (Transitions, D-112 j), the shots at each target, adds pair splits and transitions to the result;
  // `onTriggerFree` (Transitions, D-111, D-112 d) suspends the move alarm while the finger is on the trigger from the first
  // shot to the last.
  const DRILL_DEFS = Object.freeze({
    bill:     Object.freeze({ delayMs: Object.freeze([1000, 4000]), shots: 6, ready: true }),
    transitions: Object.freeze({ delayMs: Object.freeze([2000, 5000]), shots: 10, pairShots: 2, onTriggerFree: true,
                                 ready: true }),
    lowready: Object.freeze({ delayMs: Object.freeze([2000, 5000]), reps: 5, shotsPerRep: 2, cueHoldMs: 750,
                              cue: 'lowready', next: 'standby', shareable: true, ready: true }),
    box:      Object.freeze({ delayMs: Object.freeze([1000, 4000]), reps: 5, shotsPerRep: 2, cueHoldMs: 0,
                              cue: 'move', next: 'live', ready: true }),
  });

  const shotOf = x => ({ grade: x.grade, dev: x.dev, unsafe: x.unsafe });
  const splitsOf = shots => { const out = []; for (let i = 1; i < shots.length; i++) out.push(r4(shots[i].t - shots[i - 1].t)); return out; };

  /* A drill family is an object with these functions. d = the run (st.drill), def = its entry in DRILL_DEFS.
       begin(d, t)          the start beep is due: before its event
       shot(d, def, t, s)   shot `s` was fired while the run is live or finishing
       finishing(d, def, t) one tick in phase finishing
       free(d, def)         is the move alarm suspended while the finger is on the trigger?
       step(d, def)         what the student must do now; see status()
     `run` offers what both need: st, emit, setNextBeep(d, def, t), finish(d, t, result), cue(d, def, t), endWindow().
     Phases: standby (waiting for the frame, then the random delay) -> live (beep given, counting shots) -> finishing (enough
     shots, waiting for the finger on the frame) -> ended. */

  /** Bill and Transitions: one beep and def.shots shots. The timer stops at the last shot, and the finger on the frame ends
   *  the run, but never while a 180 alarm sounds (D-153). In Transitions (D-111, D-112) the finger on the trigger suspends the move alarm from the first shot to the last. */
  function timedString(run) {
    const { st } = run;
    return {
      begin() {},
      shot(d, def, t, shot) {
        if (d.phase !== 'live') return;                   // finishing: an ordinary Freestyle shot
        d.shots.push(Object.assign({ t }, shotOf(shot)));
        if (d.shots.length < def.shots) return;
        const first = d.shots[0].t, splits = splitsOf(d.shots);
        d.result = {
          drill: d.id, seed: d.seed, beepT: d.beepT, first: r4(first - d.beepT), splits, total: r4(t - d.beepT),
          shots: d.shots.map(shotOf), early: d.early, alarms: 0, withAlarm: false, endT: null,
        };
        if (def.pairShots) {                              // Transitions (D-112 j): within a pair vs between pairs
          const between = i => (i + 1) % def.pairShots === 0;
          const transitions = splits.filter((_, i) => between(i));
          d.result.pairSplits = splits.filter((_, i) => !between(i));
          d.result.transitions = transitions;
          d.result.avgTransition = transitions.length ? r4(transitions.reduce((a, b) => a + b, 0) / transitions.length) : null;
        }
        d.phase = 'finishing';
        if (def.onTriggerFree) run.endWindow();           // the window ends at the last shot's break (D-112 g)
      },
      finishing(d, def, t) {
        if (!st.onRest || st.alarmActive) return;         // on the frame only a 180 alarm still sounds: the muzzle must turn back
        d.result.alarms = d.alarms; d.result.withAlarm = d.alarms > 0; d.result.endT = t;
        run.finish(d, t, d.result);
      },
      free: (d, def) => !!def.onTriggerFree && d.phase === 'live' && d.shots.length > 0,
      step(d, def) {
        if (d.phase === 'finishing') return 'frame';
        if (!d.shots.length) return 'go';
        return def.pairShots && d.shots.length % def.pairShots === 0 ? 'target' : 'again';
      },
    };
  }

  /** Low Ready and Box Drill: def.reps times at least def.shotsPerRep shots. When the finger has been on the frame for
   *  cueHoldMs after them (D-98 b), the cue follows, or the end after the last rep. The finger leaving the frame before
   *  that restarts the time (D-98 c). Box has cueHoldMs 0: its cue comes at the first tick with the finger on the frame,
   *  after the OK event of that tick (same t, D-95). A 180 alarm holds back the end of the run, and the time of the last rep
   *  then starts when the alarm has ended (D-153). It does not hold back a cue (D-171). */
  function repetitions(run) {
    const { st, emit } = run;
    /** Box: from the previous cue (or the beep) to the first shot here. Low Ready: the reaction to the beep. */
    function repResult(d, def) {
      const c = d.cur, s = c.shots, shots = s.map(shotOf), counts = { early: c.early, alarms: c.alarms, withAlarm: c.alarms > 0 };
      if (def.next === 'live') return { rep: c.rep, startT: c.startT, beepT: c.beepT, time: r4(s[0].t - c.startT), splits: splitsOf(s), shots, ...counts };
      const rr = { rep: c.rep, beepT: c.beepT, reaction: r4(s[0].t - c.beepT), split: s.length > 1 ? r4(s[1].t - s[0].t) : null, shots, ...counts };
      if (d.shared) { rr.shared = true; rr.slot = c.slot; }
      return rr;
    }
    /** Box: the total ends at the last shot of the last position. Low Ready: at the end of the run. */
    function runResult(d, def, t, lastShotT) {
      const base = { drill: d.id, seed: d.seed, beepT: d.beepT, reps: d.reps }, counts = { early: d.early, alarms: d.alarms, withAlarm: d.alarms > 0, endT: t };
      if (def.next === 'live') return { ...base, total: r4(lastShotT - d.beepT), ...counts };
      const clean = d.reps.filter(x => !x.withAlarm).map(x => x.reaction);
      const res = { ...base, total: r4(t - d.beepT),
        avgReaction: clean.length ? r4(clean.reduce((a, b) => a + b, 0) / clean.length) : null,
        bestReaction: clean.length ? Math.min.apply(null, clean) : null, ...counts };
      if (d.shared) res.shared = true;
      return res;
    }
    return {
      begin(d, t) {
        d.cur = { rep: d.rep, startT: t, beepT: t, shots: [], early: d.earlyPending, alarms: d.alarmsPending };
        if (d.shared) d.cur.slot = d.slot;
        d.earlyPending = 0; d.alarmsPending = 0;
      },
      shot(d, def, t, shot) {                             // more shots before the cue belong to the same rep
        if (!d.cur) return;
        d.cur.shots.push(Object.assign({ t }, shotOf(shot)));
        if (d.cur.shots.length >= def.shotsPerRep) d.phase = 'finishing';
      },
      finishing(d, def, t) {
        if (!st.onRest || (st.alarmActive && d.rep >= def.reps)) { d.cueDueAt = null; return; }
        if (d.cueDueAt == null) d.cueDueAt = t + def.cueHoldMs;
        if (t < d.cueDueAt) return;
        const s = d.cur.shots, lastShotT = s[s.length - 1].t;
        d.reps.push(repResult(d, def));
        d.cur = null; d.cueDueAt = null;
        if (d.rep >= def.reps) return run.finish(d, t, runResult(d, def, t, lastShotT));
        run.cue(d, def, t);
        if (def.next === 'live') {                        // Box: the next position is live now, no beep (D-95)
          d.rep++;
          // A (180) alarm still sounding at the cue marks the next position too; the run counted it already.
          d.cur = { rep: d.rep, startT: t, beepT: null, shots: [], early: 0, alarms: st.alarmActive ? 1 : 0 };
          d.phase = 'live';
        } else {                                          // Low Ready: the next beep follows the cue (D-96)
          run.setNextBeep(d, def, t);
          d.phase = 'standby';
        }
      },
      free: () => false,
      step(d, def) {
        if (d.phase === 'finishing') return d.cueDueAt != null ? 'keep' : 'frame';
        if (d.cur && d.cur.shots.length) return 'again';
        return d.rep > 1 && def.next === 'live' && st.onRest ? 'move' : 'go';
      },
    };
  }

  // A run a pause or cancel interrupts: live, finishing, or standby once the delay has started (D-102).
  const drillActive = d => !!d && (d.phase === 'live' || d.phase === 'finishing' || (d.phase === 'standby' && d.dueAt != null));

  /**
   * The run in progress (st.drill, null = Freestyle) and the results (st.drillRuns) of one engine.
   * @param host  { emit, rebaseDrift(): restart the drift reference, resetPress(): restart the movement time of the press }
   */
  function createDrills(S, st, { emit, rebaseDrift, resetPress }) {
    let cueT = null;                                      // time of the last cue of this run; for status() only
    const run = {
      st, emit, setNextBeep,
      endWindow() { rebaseDrift(); resetPress(); },
      cue(d, def, t) { cueT = t; emit({ type: 'drillCue', t, drill: d.id, cue: def.cue, rep: d.rep }); },
      finish(d, t, result) {
        d.result = result; d.phase = 'ended';
        st.drillRuns.push(result);
        emit({ type: 'drillEnd', t, drill: d.id, result });
      },
    };
    const strings = timedString(run), reps = repetitions(run);
    const family = d => (DRILL_DEFS[d.id].reps ? reps : strings);

    /** The next start beep: a random delay from t, or the next slot of a shared run (replay only, D-165). */
    function setNextBeep(d, def, t) {
      if (d.shared) return setSlot(d, t + d.wallOff + K.CLASS_JOIN_MS, false);   // no generator call
      const [lo, hi] = def.delayMs;
      d.dueAt = t + lo + d.rng() * (hi - lo);
    }
    // Replay only (D-165), shared run: the first slot at or after (`strict`: after) wall time w.
    function setSlot(d, w, strict) {
      d.slot = nextSlotAfter(d.seed, classCycle(S), w, strict);
      d.dueAt = slotAt(d.seed, classCycle(S), d.slot) - d.wallOff;
    }

    function standby(d, def, t) {
      // Rep 1: the delay starts at the first armed tick on the frame. Later Low Ready reps: the cue set it.
      if (d.dueAt == null && st.armed && st.onRest) setNextBeep(d, def, t);
      if (d.dueAt == null || t < d.dueAt) return;
      // The beep only plays with the finger on the frame: if it is off when due, at the first tick back on.
      // It also waits until the finger has been on the frame DRILL_BEEP_HOLD_MS, clear of the OK tone (D-104).
      if (!st.onRest || t - st.restSinceT < K.DRILL_BEEP_HOLD_MS) {
        if (d.shared) setSlot(d, t + d.wallOff, true);    // a slot the finger is not ready for passes silently (D-136 c)
        return;
      }
      d.rep++; d.phase = 'live';
      if (d.rep === 1) d.beepT = t;
      family(d).begin(d, t);
      // An alarm (180) still sounding at the beep marks the run and the rep; it counts into the run only once per episode,
      // and into this rep only if it is not already there from between the reps.
      if (st.alarmActive) {
        if (!d.alarmCounted) d.alarms++;
        if (d.cur && !d.alarmInPending) d.cur.alarms++;
        d.alarmCounted = true;
      }
      d.alarmInPending = false;
      emit({ type: 'drillBeep', t, drill: d.id, rep: d.rep });
    }

    /** One tick, at the end of the engine's tick. */
    function tick(t) {
      const d = st.drill;
      if (!d) return;
      const def = DRILL_DEFS[d.id];
      if (!st.alarmActive) { d.alarmCounted = false; d.alarmInPending = false; }   // the episode is over
      if (d.phase === 'standby') standby(d, def, t);
      else if (d.phase === 'finishing') family(d).finishing(d, def, t);
    }

    function shot(t, s) {
      const d = st.drill;
      if (!d) return;
      const def = DRILL_DEFS[d.id];
      if (d.phase === 'standby') {                        // before the beep: counted, not timed (D-98 d)
        d.early++;
        if (def.reps) d.earlyPending++;                   // per-rep: carried into the next rep's result
      } else if (d.phase !== 'ended') family(d).shot(d, def, t, s);
    }

    // Counts alarm episodes from the beep to the end (a move alarm escalating to 180 is one episode).
    // Per-rep drills also count into the rep in progress, and (Low Ready) an episode that starts between reps (standby
    // after rep 1's beep) into the run and the next rep (carried in alarmsPending to its beep). The other drills have no
    // standby after the beep.
    function alarm() {
      const d = st.drill;
      if (!d) return;
      if (d.phase === 'live' || d.phase === 'finishing') { d.alarms++; if (d.cur) d.cur.alarms++; d.alarmCounted = true; }
      else if (d.phase === 'standby' && d.rep > 0) { d.alarms++; d.alarmsPending++; d.alarmCounted = true; d.alarmInPending = true; }
    }

    function freshRun(d) {
      cueT = null;
      if (d.shared) d.slot = null;                  // shared / wallOff / seed belong to the run and stay
      d.phase = 'standby'; d.dueAt = null; d.beepT = null; d.rep = 0; d.shots = []; d.early = 0; d.alarms = 0; d.result = null;
      d.reps = []; d.cur = null; d.cueDueAt = null; d.earlyPending = 0;   // per-rep (a cancel loses the reps, D-98 e, D-107)
      d.alarmsPending = 0; d.alarmCounted = false; d.alarmInPending = false;
      return d;
    }

    /** Does the drill suspend the move alarm now? Only while the finger is on the trigger (D-112 d). */
    const free = () => !!st.drill && !!st.trig && family(st.drill).free(st.drill, DRILL_DEFS[st.drill.id]);

    // A run replaced or dropped inside the Transitions window: re-take the drift reference (as at a lift, D-112 f) so
    // the swing already made does not alarm at the next tick, and clear the window flag.
    function closeWindow() {
      if (free()) rebaseDrift();
      st.drillFree = false;
    }

    /** Start a run of drill `id` (a ready DRILL_DEFS key) with generator seed `seed`. Returns false and changes
     *  nothing for an unknown or not-yet-built drill. A run already in progress is cancelled first. `wall` (optional,
     *  ms, the wall clock at t) makes a shareable drill a shared run: replay only (D-165), the page never passes it. */
    function start(t, id, seed, wall) {
      const def = Object.prototype.hasOwnProperty.call(DRILL_DEFS, id) ? DRILL_DEFS[id] : null;
      if (!def || !def.ready) return false;
      closeWindow();
      if (drillActive(st.drill)) emit({ type: 'drillCancel', t, drill: st.drill.id });
      const shared = !!def.shareable && Number.isFinite(wall);
      st.drill = freshRun({ id, seed: seed >>> 0, rng: mulberry32(seed), shared, wallOff: shared ? wall - t : null });
      return true;
    }

    /** Back to Freestyle: cancel any run in progress (event) and drop the drill. */
    function cancel(t) {
      if (!st.drill) return;
      closeWindow();
      if (drillActive(st.drill)) emit({ type: 'drillCancel', t, drill: st.drill.id });
      st.drill = null;
    }

    /** A pause cancels a run without the completion tone; the drill waits in a fresh standby (D-98 e).
     *  The generator carries on, so the next run's delay is still decided by the seed. */
    function pause(t) {
      if (!drillActive(st.drill)) return;
      emit({ type: 'drillCancel', t, drill: st.drill.id });
      freshRun(st.drill);
    }

    /** Replay only (D-165). The wall clock at engine time t (after a resume): re-anchor a shared run, keeping the pending slot. */
    function syncWall(t, wall) {
      const d = st.drill;
      if (!d || !d.shared || !Number.isFinite(wall)) return;
      d.wallOff = wall - t;
      if (d.phase === 'standby' && d.dueAt != null && d.slot != null) d.dueAt = slotAt(d.seed, classCycle(S), d.slot) - d.wallOff;
    }

    /**
     * What the student must do now, for the texts of the page; null in Freestyle. A new object at each call.
     *   drill, phase, result (of a finished run), early (shots before a beep)
     *   step    'place'  put the finger on the frame, the delay has not started
     *           'wait'   wait for the start beep (the finger may have left the frame: view().onRest)
     *           'go'     fire the first shot of the rep
     *           'move'   Box Drill: walk to spot `rep`; it becomes 'go' when the finger leaves the frame
     *           'again'  fire again
     *           'target' Transitions: go on to target number `target`
     *           'frame'  enough shots: finger back on the frame
     *           'keep'   Low Ready: keep the finger on the frame until the cue
     *           'done'   the run has ended
     *   rep, reps, repsDone   the rep in progress, or the next one before its beep (from 1); 1 of 1 in a single string
     *   shots, need           shots of this rep (of the run in a single string), and how many it needs
     *   target                Transitions: number of the present or next target, else null
     *   cueT, beepAt          time of the last three-beep cue; time at which the start beep is due; else null
     */
    function status() {
      const d = st.drill;
      if (!d) return null;
      const def = DRILL_DEFS[d.id], waiting = d.phase === 'standby', shots = d.cur ? d.cur.shots.length : d.shots.length;
      return {
        drill: d.id, phase: d.phase, result: d.result, early: d.early,
        step: waiting ? (d.dueAt == null ? 'place' : 'wait') : d.phase === 'ended' ? 'done' : family(d).step(d, def),
        rep: waiting ? d.rep + 1 : d.rep, reps: def.reps || 1, repsDone: d.reps.length,
        shots, need: def.shotsPerRep || def.shots, target: def.pairShots ? Math.floor(shots / def.pairShots) + 1 : null,
        cueT, beepAt: waiting ? d.dueAt : null,
      };
    }

    return { start, cancel, pause, syncWall, tick, shot, alarm, free, status };
  }

  Object.assign(E, { DRILL_DEFS, createDrills });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/drills.js'] = '1.0.0';   // written by scripts/stamp.js
