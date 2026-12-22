## engine
The state machine is sound. I fuzzed the engine with 300 random sessions of 4,000 frames each: 14,434 shots, 3,031 alarm starts and 221 finished drill runs. There were no NaNs, no unpaired alarm start/stop, no ignored finger gaining control, no wrong drill alarm accounting and no replay nondeterminism.

The real problems are cases where the protection is silently off while the screen looks normal:
- A phone that reports no gyro rates (E1).
- A student who never touches the frame first (E2).
- A support finger resting on the frame strip (E3).
- A phone that uses the spec axis order (E4).

These matter most in a large class where nobody is checking each phone.

Keep these:
- No DOM or clock access in the engine; every input is timestamped.
- Seeded drill delays.
- The shared `zoneFor` hit test and drawing.
- The pure wall-clock schedule for class codes.
- The one-finger rule.
- Uncapped session tallies.
- Recordings as ground truth.

The engine is worth splitting, moderately. Drills are the main reason: per-drill flags are read in nine functions of the core and again in the page, and the parked ideas list holds roughly a dozen more drills. The axis estimator, zones, maths, grading and recording code lift out cleanly. The touch, trigger and alarm logic is tightly coupled and should stay in one file.

The recordings alone are not a strong enough safety net. 13 of 23 deliberate breakages changed no replayed event in any recording. Adding my fuzz logs and comparing full state left only 2 of the 23 undetected. Build that harness first.

### E1 [bug/high/M] A phone that reports no gyro rates shows SAFE and 'Muzzle 0° from downrange' while the 180 and drift checks are dead
EV: engine.js:349 turns null rotation rates into 0. The page treats gravity alone as a valid sample (index.html:1045), so the no-motion banner never opens. Reproduced in the real page with null rotationRate and live gravity: after Set downrange and a 166° turn the pill read SAFE and the line read 'Muzzle 0° from downrange', with no banner. Off the frame, an 86° turn gave no alarm. A press was graded Clean. Not verified on hardware: that budget Android phones without a gyroscope deliver exactly this event shape.
IMP: In a class with mixed Android phones, a student on such a phone gets no 180 alarm, no drift alarm and all-Clean grades, with nothing on screen to say so. Only a hard shove (linear acceleration) alarms.
REC: Track gyro presence in the engine (`state.sensors = {gyro, accel, lastGyroT}`), set only by non-null rates. Without a gyro: refuse Set downrange, do not grade shots, and show a blocking 'This phone has no gyroscope; the alarms cannot work' message. The banner should require gyro samples, not any sample.
ASK: On a phone without a gyroscope, should the trainer block, or run as a trigger-only practice mode with a permanent warning?
VERDICT: confirmed (high) Reproduced in Node. With null rates, live gravity and downrange set, the phone was turned and dev180 stayed 0 with no alarm. Off the frame, a turn left devOff at 0 with no alarm. engine.js:349 coerces null to 0 and index.html:1045 accepts gravity alone as a sample. That sample rule is written down in D-123(e) (Claude, proposed), but it covers only the all-null event, not a missing gyro. Whether real gyro-less phones send this event shape is unverified, so severity depends on that.

### E2 [bug/high/S] Until the finger first touches the frame, nothing alarms, yet shots fire, sound and count
EV: All alarm logic sits behind `st.armed` (engine.js:804-841), but updateTrigger() and fire() (engine.js:474-539) never check it. setPaused(true) disarms again (engine.js:859). Reproduced in the page: finger straight onto the trigger while swinging at 150°/s gave no alarm; the shot fired, sounded and counted, with the pill reading 'PLACE FINGER ON FRAME'. The same happens after every pause and resume.
IMP: The student who most needs correction, the one who picks the phone up with a finger on the trigger, hears a normal shot and no alarm. It recurs after every Settings visit or app switch.
REC: Treat trigger contact while not armed as a fault: raise the alarm (or a distinct 'finger on the frame first' cue) until the finger is on the frame, and never count or grade unarmed shots. None of the 47 recordings contains an unarmed shot, so those outcomes should not change. This needs a VERSION bump.
ASK: Should trigger contact before the finger has been on the frame sound the full alarm, or play a softer cue and ignore the shot?
VERDICT: confirmed (high) Reproduced: a 150 deg/s swing with the first contact on the trigger gave trigOn and shot:Jerked, no alarm, and tally.shots 1. All alarm logic sits behind st.armed (engine.js:804-841); updateTrigger and fire do not check it. I found no decision that accepts this. Replaying the logs confirmed 0 unarmed trigger contacts and 0 unarmed shots (95 shots in 47 recordings), so no recording should change.

### E3 [ux/high/S] A support-hand finger on the frame strip takes control: the trigger goes dead and the phone always reads SAFE
EV: resolveControl() (engine.js:438-457) gives control to the first touch in the strip and ignores later touches, and the strip spans 31-96% of the width (engine.js:47). Reproduced in the page: one finger resting toward the muzzle end, then a second finger pressing the trigger during a 150°/s swing. Status stayed SAFE, no trigger contact, no shot, no alarm, `ignored: 1`. index.html uses `ignored` only in the test snapshot (line 1765).
IMP: This follows the one-finger rule (D-113, D-115), but the student sees 'my trigger does not work' while moving without an alarm. In a large class it needs the instructor every time.
REC: Keep the rule and expose the condition. While an ignored touch lies in the frame strip or trigger zone, the engine should report `state.blocked = 'secondFinger'` and the pill should read 'TWO FINGERS — LIFT THE OTHER HAND'. Consider shortening the strip at the muzzle end, or letting a trigger press while blocked raise a cue.
ASK: May the frame strip be shortened toward the muzzle so a support hand is less likely to land on it?
VERDICT: partly (medium) Reproduced: the second finger is ignored, onRest stays true, no alarm and no shot. This is the deliberate rule in D-113 and D-115 (Ricky), as the finding says. The defect is the missing on-screen explanation. The opposite case is worse and not mentioned: if the controlling finger lifts while an ignored finger lies flat on the frame, the engine goes off-frame and alarms (reproduced), and that finger cannot clear it until it is lifted and placed again. A 'blocked' message must cover that state too. How often support hands land on the strip was not measured.

### E4 [bug/medium/M] On a phone with the spec axis order the 180 rule misses a sideways turn, although the engine has already detected the mismatch
EV: 'auto' always means x/y/z (engine.js:332). Simulated a spec-order phone: a 120° yaw read 0° from downrange with no alarm, while a 120° roll about the barrel read 119° and alarmed. The estimator (engine.js:216-293) named 'spec' after 0.5 s of motion with a margin over 5, rising to 67 after 9.6 s, but the result reaches only the debug readout (index.html:1213). All 30 real recordings estimate 'xyz', with margins from 3 upward.
IMP: Three phone models have been measured, and a larger class brings unmeasured ones. A mismatched phone gets false alarms when canted and none when swept sideways. Whether any current phone still uses the spec order is unknown.
REC: Use the estimate in 'auto' mode: switch mapping once it names 'spec' with enough windows and margin (for example at least 8 windows and margin of at least 10), clear downrange at the switch and emit an event. At a minimum, show a visible warning. The estimate is computed from recorded samples, so replay stays deterministic, and all 30 real recordings already end on 'xyz'.
ASK: D-57 parked the auto-switch until a second phone was measured. Three phones now agree. Approve the switch, or only a warning?
VERDICT: partly (medium) The behaviour follows logged decisions: D-52 (auto always means x/y/z) and D-57 (auto-switch parked, advisory only). I did not rerun the spec-phone simulation, but the mapping code supports it. The proposed gate looks safe on current data: in the 8 real recordings with transient non-xyz estimates, no sample had 8 or more windows and margin of at least 10 with a non-xyz result, and none ever named 'spec'. No recording tests the switch itself. A new switch event would also add rows to `observed`. All three measured phones use x/y/z, so the exposure is hypothetical.

### E5 [bug/medium/S] With no usable motion data every shot is graded Clean
EV: `motion: st.motionEvents > 0` (engine.js:532) is true after a single all-null event, which the page forwards (index.html:1045-1047; its own comment says Chrome sends one when there is no sensor). Reproduced: one null event and one press gave summarize() → clean 1, cleanPct 100, avgDev 0. The same applies when the stream stalls mid-session, because no freshness check exists at the break.
IMP: The summary reports 100% Clean when nothing was measured. A student with blocked motion sensors who taps Resume gets perfect scores.
REC: Set `shot.motion` only when a non-null gyro sample arrived within STALE_MOTION_MS of both trigger contact and the break. Shots without it should be 'Not measured' and left out of the grade counts. Implement together with E1.
VERDICT: confirmed (medium) Reproduced: one all-null event plus one press gave clean 1, cleanPct 100, avgDev 0. engine.js:532 tests only motionEvents > 0. D-134 and D-141 pause the trainer and open Settings first, so the student must tap Resume with motion still missing. D-141(a) allows that on purpose for laptop demos; the false grade is not covered by it.

### E6 [test/high/M] The recordings are too weak a safety net for refactoring
EV: I applied 23 one-line breakages to a scratch copy of engine.js and replayed all 47 recordings; 13 changed no packed event. Survivors include a broken left-hand mirror, no cancel on pause, syncWall doing nothing, no 180 reset after a 5 s gap, and the gravity-only acceleration path returning 0. packEvent (engine.js:914-921) also omits shot direction, h/v and devOff. With 60 fuzz logs added and events, path, tallies and runs compared, only 2 of 23 survived: `reOff` removed and the Transitions lift re-take removed. I did not test whether smoke.js or the in-memory blocks of replay.js catch the survivors.
IMP: A refactor could break left-handed use, pause handling or class beeps while `npm run test:replay` stays green. The slower browser suite would be the only remaining check.
REC: Add `tests/differential.js`: compare a frozen reference engine (from a git tag or fixture) with the working copy over every recording plus seeded fuzz logs. Compare full events, per-tick path, final state, tallies and drill runs, and add targeted logs for the two survivors. The fuzz ran 300 sessions in 17 s. My prototype is <scratch>\engine\fuzz.js.
VERDICT: partly (medium) The 13 of 23 figure is right for packed events. The impact examples are partly wrong. I ran all 23 breakages through the real tests/replay.js: 'drill pause does not cancel', 'syncWall no-op', 'upSign removed', 'shared slot skip removed' and 'transitions lift retake removed' are all caught by its in-memory blocks. However, replay.js as a whole catches only 6 of 23, because old recordings check labels and not exact events. Eight breakages are caught by neither method: pause without endTrigger, ORIENT_GAP, STALE_MOTION, qOff on setDownrange, reOff, left-hand mirror, gravity-only path, moveMs reset. The harness is still the right first step. I did not run smoke.js on them.

### E7 [architecture/high/L] Drill behaviour is spread across nine core functions and the page through definition flags
EV: DRILL_DEFS flags or drill state are read in retakeOrigin (engine.js:511), endTrigger (519), drillShot (549-584), tickDrill (586-702, a 117-line function), drillAlarm (708), closeWindow (733), startDrill (741), freeOnTrigger (769), and the tick() alarm gate (801, 829). Per-rep result building branches on `def.next === 'live'` as a stand-in for 'is Box'. The delay draw is written twice (595, 668) and the at-beep alarm rule twice (617, 628). The page repeats the branching by id in showDrillResult and drillLineText (index.html:815-920).
IMP: Each new drill edits the shared alarm path and several page functions, with a risk to every existing drill. Transitions already needed five changes in core code.
REC: Use two factories, `timedString({...})` for Bill and Transitions and `reps({...})` for Low Ready and Box, behind one small interface (see proposal). The core calls hooks and never names a drill. Each drill returns a semantic status such as `{key: 'fireAgain', n: 1, of: 2}` that the page maps to text.
VERDICT: confirmed (medium) The flag reads exist where cited (engine.js:511, 519, 549-584, 586-702, 708, 733, 769, 829), and the page branches by drill id at index.html:815-920. This is a maintenance cost, not a defect: the reviewer's own fuzzing found the logic sound. 'High' is justified only if more drills are actually planned.

### E8 [architecture/medium/L] Split engine.js into native ES modules, keeping touch, trigger and alarm logic together
EV: engine.js is one 947-line factory. createEngine alone is 583 lines (304-886) of closures over one state object of about 40 fields. The quaternion step is written twice (engine.js:234-240 and 389-397). Tested: Node 24 loads an ES module graph with plain require(), and Chromium runs it over http. Over file:// Chromium blocks it ('Access to script ... from origin null'), and smoke.js and roundtrip.js open the page by file:// in 17 places.
IMP: Changes to unrelated concerns collide in one file, which is why the working rules forbid parallel engine items. Pure parts such as the schedule, quaternion maths and tally cannot be tested on their own.
REC: Adopt the module map and order in the proposal. Serve the tests over a local http server first. Set `engines.node` to >=20.19 (the first Node 20 release I recall loading ES modules through require(); check this). CI already uses Node 22.
ASK: ES modules stop the page working when index.html is opened directly from disk. Is that acceptable? If not, use plain scripts on one `TDT` namespace instead.
VERDICT: partly (low) The size and coupling facts are correct. I confirmed on Node 24.15 that a CommonJS file can require() a two-file ES module graph; it prints a warning unless a package.json says type: module. The benefit is moderate for a 947-line file. Modules add delivery risks the finding does not cover: HTTP-cache mixing, taps before modules load, and service worker listing. Losing file:// matters less than suggested, because README line 46 already says a file opened from disk gets no motion data. Plain scripts on one TDT namespace give most of the split with less risk.

### E9 [bug/medium/S] The same press is graded differently in Freestyle and in Transitions
EV: In Freestyle, Bill, Low Ready and Box the grading origin is fixed when the finger touches the trigger (engine.js:480-481). In Transitions it follows the muzzle until the pull starts (retakeOrigin, engine.js:510-515). Reproduced in Freestyle: 1.5° of slow settling over 2 s with the finger on the trigger, then a perfectly still press, was graded Moved with dev 1.5°. The retakeOrigin rule would discard that settling. The Settings help text documents the Freestyle rule ('from trigger contact to the break').
IMP: A student who takes time to settle is told the press moved the gun when it did not, so the grade teaches the wrong lesson. Grades cannot be compared between drills.
REC: Use the press-start origin in every mode. That removes a drill-specific branch from the core. It changes grades, so bump VERSION and list the recordings whose grades change.
ASK: Should a shot be graded from the start of the pull in every mode, as Transitions does now?
VERDICT: partly (medium) Reproduced: 1.5 deg of slow settling and then a still press grades Moved. The Transitions rule is D-112(i) (Claude, proposed) and is deliberately limited to that drill. The recommendation has a cost it does not state: movement during the first 15% of the pull would no longer be graded in any mode, which hides a slap onto the trigger or an early flinch. It is a teaching decision for Ricky, not a plain bug.

### E10 [bug/medium/S] A drill can complete with the muzzle past the 180 limit, and the results screen silences the alarm
EV: tickDrill ends a run on frame contact alone (engine.js:631-701) without checking alarmActive. The page then opens the results and pauses the engine (index.html:1142), and setPaused stops the alarm (engine.js:858). In the fuzz runs 42 of 221 drill ends fired during an active 180 alarm. D-104 records this as 'accepted as is', but that row is only Claude (proposed).
IMP: A student who finishes facing the class hears the completion tone and the 180 alarm stops. The run is only marked 'With alarm'.
REC: Do not emit drillEnd or the move cue while an alarm is active; the run ends once the muzzle is back downrange. Timed figures are unaffected, except Low Ready's total, which runs to the completion tone.
ASK: Should a drill wait for a 180 alarm to clear before it completes? This would replace that part of D-104.
VERDICT: partly (medium) Reproduced: drillEnd fired with a 180 alarm active at 122 deg from downrange, and the run was marked withAlarm. D-104 accepts this explicitly ('accepted as is'), but that row is Claude (proposed) and never ratified. D-98(d) also says an alarm does not stop a run. If the move cue is held for the alarm, Box position times change, because each position starts at the previous cue. The claim that timed figures are unaffected except Low Ready's total is therefore wrong for Box.

### E11 [bug/low/S] Continuous movement while firing repeatedly never alarms
EV: Each trigger reset sets moveMs to 0 (engine.js:504) and the press window lasts 500 ms after each break, so a steady cadence never reaches jerkMs. Reproduced: a constant 3 m/s² shove (limit 1.5), and separately a constant 60°/s roll about the barrel, while firing four shots a second for 5 s produced 20 shots and no alarm. D-35 chose the per-shot reset. The 5° drift limit still catches a change in muzzle direction, but not walking or rolling.
IMP: A student can walk while firing, which D-34 intended to alarm ('tighter boundaries any other scenario').
REC: Also accumulate movement across the whole time on the trigger, with its own cap (for example 600 ms of continuous movement). Check it against the press-wobble, jerked-press and trigger-sweep recordings.
ASK: Should sustained movement across several quick shots alarm?
VERDICT: partly (low) Reproduced: a constant 3 m/s2 shove with 20 shots gave 0 alarms. D-35 chose the per-shot reset ('Each follow-up shot after a trigger reset starts its own count'), so it is a logged choice that conflicts with the intent of D-34. Four shots a second without a pause while walking is unusual.

### E12 [bug/low/S] The first 60-77 ms after the finger lifts are missing from the drift limit
EV: The comments and manual say the reference is where the muzzle pointed when the finger left, but qOff is captured when the 60 ms debounce expires (engine.js:783), while offSince uses the true lift time. Reproduced: a 9.6° flick starting at the lift left devOff at 0.96° and raised no alarm. Capturing at the true lift changed the packed events of 6 recordings: iphone-15 safe-move, pixel-11 free (2), press-wobble (2) and trigger-sweep.
IMP: A jerk while the finger comes off, a common beginner fault, can exceed the 5° limit without an alarm.
REC: Save the orientation when restLostAt is set and use it if the loss is confirmed. Review the six changed recordings first; if the change is unwanted, correct the comments and manual.
VERDICT: confirmed (low) Reproduced: 120 deg/s for 80 ms starting at the lift left devOff at 0.96 deg and gave no alarm (engine.js:783). The same 6 recordings change packed events with the fix. I also ran the fix through tests/replay.js and every label expectation still passes, which the reviewer had not checked.

### E13 [ux/low/S] Two phones with the same class code but different Class cycle settings never beep together, with no warning
EV: The schedule uses the seed and the local setting classCycleMs (engine.js:141-157, 719). The seed comes from the code text alone (index.html:797-800). The slider allows 6-30 s, and docs/CLASS_USE.md:82 relies on an instruction to keep it equal.
IMP: One phone with a moved slider beeps at the wrong times and the student cannot tell why.
REC: Remove the slider and use a fixed cycle, or encode the cycle in the code itself (for example 'A7-10'). If a cycle is encoded, record it in the run row so replay still works.
ASK: Is a fixed 8 s cycle enough, or do you need to vary it by class?
VERDICT: partly (low) True from the code (engine.js:141 and 719, index.html:797-800), but deliberate and documented: D-136(b) and D-138 make the cycle a setting and say a room must share one value. The same mismatch occurs with no slider touched when one phone runs an older cached page, because the default changed from 10 s to 8 s. A build id shown on screen would help there.

### E14 [maintainability/low/M] The page reads live engine internals and page-only settings live in the engine
EV: createEngine returns the mutable `st` (engine.js:884). The page reads trig, drill.cur, cueDueAt, dueAt, slot, tally and others directly (index.html:819-920, 1156-1213, 1762-1777). DEFAULTS holds beepHz, beepMs, volume and debug, marked page only or unused by the engine (engine.js:29-35), while the page-only shotFlash lives elsewhere. package.json says 0.17.0 and the engine 0.18.1.
IMP: Renaming any internal field during the split can break the page without a test naming the cause.
REC: Add a read-only `view()` with the documented fields the page needs and move rendering to it. Split DEFAULTS into engine settings and page settings, still merged into one stored object so saved settings and recordings keep loading. Drop the version from package.json or test that it matches.
VERDICT: confirmed (low) createEngine returns the mutable st, and the page reads drill.cur, cueDueAt, slot and others directly. package.json says 0.17.0 and the engine 0.18.1. It costs effort only when engine internals change.

### E15 [architecture/medium/M] More files raise the chance of a mixed old/new version, and engine VERSION is a poor release id
EV: sw.js fetches each listed file separately, network first with cache fallback, and has no timeout (sw.js:27-38). Its cache name comes from the engine VERSION, but recent page changes (WQ-045, 050, 054, 056) shipped without a VERSION bump. Read from the code, not reproduced on a deployed site.
IMP: With two files a mixed set is unlikely. With ten or more modules, one failed fetch on weak hall Wi-Fi can pair new files with old ones, and a missing export stops the whole page. A stalled network also holds up a page that is already cached.
REC: Give each release its own id in sw.js, separate from the engine VERSION. Install all listed files as one set and serve them cache first from that set; a new release takes over on the next load. Add a test that hashes the listed files and fails when they change without a new release id, and one that checks every imported module is listed.
ASK: Cache first means a returning phone shows an update on its second load, not the first. Is that acceptable?
VERDICT: partly (high) The mixed-version risk is real; I reproduced it on a local server. After a release, with engine.js failing to load, the page was 0.20.0 and the engine 0.19.0. The cache-first recommendation is dangerous if combined with today's registration URL. sw.js takes its version from ?v=, which the page supplies. In my probe, cache-first pages with that URL stayed on 0.18.1 for four online loads after 0.19.0 was released, because the cached page keeps registering the old URL. The release id must be in the bytes of sw.js, which must be registered at a fixed URL, and old phones need a migration path.

PROPOSAL
**Target layout** (native ES modules, no build step; line counts are estimates)

```
engine/
  index.js          VERSION and public exports, same names as today's TDT        30
  settings.js       engine DEFAULTS and K                                        70
  zones.js          ZONES, zoneFor, inZone                                       40
  math.js           rounding, mulberry32, quaternion step/relative/muzzleAngle   80
  motion.js         axis mapping, smoothing, gravity fallback, aim, orientation,
                    gyro presence                                               130
  axis-estimate.js  AXIS_CANDS, createAxisEstimator                             100
  grading.js        gradeShot, tally, summarize                                  70
  core.js           createEngine: one-finger control, frame contact, trigger,
                    alarms, pause, view()                                       330
  drills/run.js     lifecycle, seeded delay, beep hold, alarm-episode counting  130
  drills/string.js  timedString(): Bill, Transitions                            100
  drills/reps.js    reps(): Low Ready, Box                                      130
  drills/schedule.js slotAt, nextSlotAfter, join, syncWall                       50
  recording.js      fromDeviceMotion, fromTouch, pack/unpack, replay             80
```

**Drill interface**
- `onShot(run, t, shot, ctx)` and `onTick(run, t, ctx)` advance the run.
- `suspendsMoveAlarm(run, ctx)` replaces the `onTriggerFree` checks in the core.
- `status(run, t)` returns a semantic state for the page to word.
- `ctx` offers `onRest`, `restSinceT`, `armed`, `alarmActive`, `onTrigger`, `rebaseDrift()`, `resetPressMovement()` and `emit()`.
- `gradesFromPressStart` is also needed until E9 is decided. If every mode adopts it, it disappears.

**Splits worth doing**
- Drills: the largest gain, because new drills stop touching the alarm path.
- `axis-estimate`, `zones`, `grading`, `recording`, `schedule`: almost no coupling, low risk.
- `math`: removes the duplicated quaternion step.
- `motion`: worth it once E1 adds gyro presence. It should report 'gap' and 'orientation lost' to the core, which owns `qOff` and `refSet`.

**Splits not worth doing**
- Separate files for one-finger control, trigger and alarm. They share `trig`, `qOff`, `pressEndAt`, `trigOffAt` and `inPress`, and their order inside a tick matters. Split `tick()` into named functions within core.js: `updateFrameContact`, `updatePress`, `update180`, `updateMoveAlarm`.
- One file per drill: Bill and Transitions are each a few lines of configuration.
- An event bus, class hierarchy or state library.

**Browser, Node and cache**
- index.html loads `<script type="module">` and sets `window.TDT` for the browser tests. Add `modulepreload` links so modules do not load one after another.
- Tests keep `require()`. I verified this works on Node 24; CI runs Node 22. The root engine.js can re-export engine/index.js so `require('../engine.js')` paths stay valid. It then needs ES module scope, and the CommonJS test files need `.cjs` or their own package.json.
- sw.js must list every module and move to release-set caching (E15) before the split ships.
- If opening from disk must keep working, use the same files as plain scripts on one `TDT` namespace. That costs hand-maintained script order.

**Migration order** (one commit each; steps 0-7 change no output and no VERSION)
0. Add the differential harness (E6) against the frozen 0.18.1 engine. Every later step must give exactly equal results.
1. Serve smoke and roundtrip over local http. Add the release id and cache-set change.
2. Convert engine.js to an ES module without moving any code.
3. Extract settings, zones, math, grading, axis-estimate and recording. Keep the floating-point operation order in the quaternion code, because reordering changes the last digits.
4. Extract schedule, then the drill factories, one family at a time.
5. Extract motion.
6. Break `tick()` into named functions in core.js.
7. Add `view()` and `status()`, and move the page onto them. Coordinate this with the index.html split.
8. Make the behaviour changes separately, each with a VERSION bump, a changelog section and a list of changed recordings: E1 with E5, then E2, E3, E10, E9, E4, E12, E11.

E1, E2, E3 and E5 are small. If a class is due soon, ship them before the split and freeze the reference engine afterwards.

**Risks**
- Float drift from reordered arithmetic: caught by exact comparison.
- Event order inside a tick, such as `ok` before `drillCue`: caught by comparing full event lists.
- Mixed cached versions: addressed by step 1.
- Conflicts with parallel index.html work: only steps 2 and 7 touch the page.

NOTCHECKED
- No real phone was used. The no-gyro event shape (E1) and the existence of current spec-order phones (E4) are assumptions about hardware.
- I did not run the full npm test, and I did not check which of the 13 surviving breakages smoke.js, roundtrip.js or the in-memory blocks of replay.js would catch.
- The target split was not prototyped. I only tested that a two-file ES module graph loads in Node 24, loads in Chromium over http, and fails over file://. Safari and Node 20/22 were not tested.
- Service worker behaviour with many files was read from the code, not tested on GitHub Pages.
- Clock differences between phones in a class-code run were not measured; docs/CLASS_USE.md already states that limit.
- For E12 I listed the recordings whose events change, but did not check whether any label expectation then fails. For E9 to E11 I did not measure the effect on recordings.
- Long-term gyro drift (Q10), the choice of default thresholds, and the rest of index.html were not reviewed.
