# How the trainer works

This document describes the structure of the code for contributors, and it is the source of truth for that subject.
`docs/spec/` describes the current behavior, and `CLAUDE.md` holds the constraints and the working rules. References of
the form "D-nn" point to `docs/DECISIONS.md`.

## The engine and the page, one rule

The trainer is static files served as-is: no build step, no framework, no runtime dependencies.

- **The engine** is `engine.js` and the files in `engine/`. It holds every decision: when the finger counts as
  on the frame, when the trigger breaks, when an alarm starts and stops, how a shot is graded, how a drill advances. It
  never touches the DOM, `window` or a clock (`tests/site/engine-files.test.js` checks this). It loads in the browser as
  the global `TDT` and in Node through `require`.
- **The page** is `index.html` (the markup), the style sheets in `css/` and the scripts in `js/`. It turns browser events
  (`devicemotion`, touches, the mouse) into engine inputs, and engine events into sound, vibration and pixels.

Every engine input carries its own timestamp. That is the purpose of the split (D-17). A session recorded on a phone
is a list of timestamped inputs, and the same list gives exactly the same events in a new engine in Node. Phone
recordings therefore serve as regression tests, and every change to the logic can be checked against all of them. If a
change alters the events for the same inputs, bump `VERSION` in `engine.js` and add a `CHANGELOG.md` section (D-20).

The engine and the page are several plain static files (D-148), and the page and Node load the same engine files.

**The pages for instructors** are `instructor.html` (D-185), with signs for a projector, and `card.html` (D-186), a student card to print.
They have no sound and no sensors, and they do not run the engine. See "The page for instructors" below.

## Files served

Besides `index.html`, `css/`, `js/`, `engine/` and `engine.js`, the site serves `manifest.webmanifest` (home-screen
install, landscape, fullscreen), `icon.svg` (the source icon) and the PNG icons rendered from it by `scripts/render-icons.js`:
`icon-180.png`, `icon-192.png`, `icon-512.png` and `icon-maskable-512.png` (D-127). The pages for instructors add `instructor.html`,
`card.html`, `css/instructor.css`, `css/card.css`, `js/instructor.js`, `js/card.js`, `js/address.js` and `js/qr.js`. Nothing else is fetched; no data
leaves the phone.

`sw.js` keeps an offline copy of the site (D-121). `scripts/stamp.js` writes its file list from the links in `index.html`
and puts the release number of the page into every link. Run `npm run stamp` after each change to a served file. It is not
a build step: the files in the repository are the files that are served. "Release number, load check and offline use" in
`docs/spec/page.md` describes the behavior, and `docs/RELEASE.md` describes a release.

`PAGES` in `scripts/stamp.js` names the pages besides `index.html`. Their files get the release number, but the file list of `sw.js`
holds only the files that `index.html` needs. The phone of a student therefore never loads the page for instructors.

## The engine's files

`index.html` loads the files in this order. In Node, `engine.js` loads the others.

| File | Contents |
|---|---|
| `engine/settings.js` | `DEFAULTS`, `K` |
| `engine/geometry.js` | `ZONES`, the hit test, rounding, `hasRotation`, `rotationFresh`, the orientation (`turn`, `muzzleAngle`) |
| `engine/axis-estimate.js` | The advisory estimate of the gyro axis order |
| `engine/grading.js` | The grade of one shot, the session totals, `summarize` |
| `engine/schedule.js` | The random generator; the schedule of a shared run (replay only) |
| `engine/drills.js` | `DRILL_DEFS`, the two drill families, the run in progress, `status()` |
| `engine/view.js` | `view()` |
| `engine/core.js` | `createEngine`: motion, the one-finger rule, the frame contact, the trigger and the alarms |
| `engine/recording.js` | The rows of a recording, `replay` |
| `engine.js` | `VERSION`, and the public object `TDT` |

- Each file is one closure. It takes names from the files above it in its first statement and gives names in its last one,
  through the object `TDT_PARTS`. Code outside the engine uses `TDT` only.
- `core.js` stays one file, because the finger, the trigger and the alarms share their state, and their order inside a
  tick matters. It does not know any drill.
- A new file needs a link in `index.html` and an entry in `FILES` of `engine.js`, at the same position. Then run
  `npm run stamp`.
- The order of the terms in `turn()` decides the last digits of every recorded angle.

## The engine's contract

`TDT` has these pieces:

| Piece | Purpose |
|---|---|
| `VERSION` | Engine version. Bump it when outputs change for the same inputs (D-20). |
| `DEFAULTS`, `ZONES`, `K` | Default settings, touch and drawing zones, timing constants |
| `zoneFor(name, vw)`, `inZone` | A zone with its pixel offset for a viewport width; the hit test |
| `createEngine(S, {onEvent})` | A trainer instance; see below |
| `gradeShot`, `summarize(state)` | The grade of one shot; the session totals |
| `hasRotation(m)`, `rotationFresh(lastRotT, t)` | Whether a sample has all three rotation rates; whether the last such sample is recent |
| `axisMismatch(est, axisMode)` | The gyro axis order that contradicts the mapping in use, or `null` |
| `DRILL_DEFS`, `mulberry32`, `slotAt`, `nextSlotAfter` | Drill definitions, the random generator, the schedule of a shared run (replay only) |
| `rt`, `r2`, `r4`, `fromDeviceMotion`, `fromTouch` | Conversion and rounding of browser input |
| `packMotion`, `packTouches`, `packEvent`, `unpackMotion`, `unpackTouchList` | The rows of a recording |
| `replay(rec, overrides)` | Runs a recording through a new engine |

`createEngine` takes the full settings object (`DEFAULTS` merged with the changes of the user) and reads it live. It
returns these calls:

| Call | Input |
|---|---|
| `motion(m)` | One motion sample: rotation rates, acceleration, gravity, screen angle, time `t` |
| `touches(t, list, vw, vh)` | The full current touch list in CSS px and the viewport size |
| `tick(t)` | One animation frame; runs the state machine |
| `setPaused(p, t)` | Pause or resume |
| `setDownrange(t)` | The student tapped **Set downrange**; returns `false` without fresh rotation data |
| `startDrill(t, id, seed, wall?)`, `cancelDrill(t)` | Start or drop a timed drill; `wall` is for replay only (D-165) and makes a Low Ready run shared |
| `syncWall(t, wall)` | Replay only (D-165): anchor a shared run to the wall clock again after a resume |
| `resetStats()` | Clear the shots, the session totals, the drill results and the axis estimate |

Two calls give the page what it shows. They have no side effects.

| Call | Result |
|---|---|
| `view()` | The present values. One read-only object for the life of the engine, whose fields read the state, so a frame allocates nothing |
| `status()` | The present step of the drill, or `null` in Freestyle. A new small object at each call |

`state` is the live state object. Only the tests read it; the page uses `view()` and `status()`. `version` repeats `VERSION`.
The engine starts paused.

| Subject | Fields of `view()` |
|---|---|
| Finger | `armed`, `onRest`, `restContact`, `onTrigger`, `pull`, `fired`, `shotOnTouch` (a shot has counted since this finger came onto the trigger), `inPress`, `ignored` (a count), `touches` |
| Slid finger | `triggerOnFrame`: the trigger finger lies on the lowest part of the frame strip, where it still counts on the trigger (D-75, D-193) |
| Extra finger | `extraFinger`: an ignored finger (D-115) lies on the frame strip or on the trigger |
| Alarm | `alarmActive`, `alarmReason`, `violations`, `breaks180`, `drillFree` |
| 180 alarm | `muzzleBack`: the muzzle is back inside the limit, so the alarm waits only for the finger |
| Motion | `refSet`, `dev180` (of the last tick), `muzzleDeg` (the same angle at this moment, also while the engine is paused), `devOff`, `aimH`, `aimV`, `rotEMA`, `linEMA`, `motionEvents`, `axisEst` |
| Shots | `shots`, `tally`, `trace`, `traceBreak` (index of the break in the trace, or −1), `drillRuns` |
| Clock | `tickT`: time of the last tick, `null` after a pause |

The lists in `view()` are the lists of the engine. Do not change them or keep them. The comment above `status()` in
`engine/drills.js` is the reference for its fields and steps; "Steps" in `docs/spec/drills.md` lists the steps.

| Events | Meaning |
|---|---|
| `armed`, `ok` | The trainer armed, which also ends an alarm from before arming; the finger is back on the frame or an alarm has ended |
| `alarmStart` (`reason`: `move` or `180`), `alarmStop` | Alarm |
| `trigOn`, `trigOff`, `shot`, `reset` | Trigger contact, break and reset |
| `downrange`, `downrangeLost` | Downrange was set, or lost through a gap in the rotation data |
| `drillBeep`, `drillCue`, `drillEnd`, `drillCancel` | Drill; see `docs/spec/drills.md` |

`summarize(state)` reads `state.tally` and the alarm counters. The tally has no limit, whereas `state.shots` keeps the
last 200 shots for drawing only.

### Order of the work

- `touches()` replaces the touch list, calls `resolveControl()`, and calls `updateTrigger()` unless the engine is
  paused. A shot therefore breaks in the touch call, not in the next tick. A trigger finger that slides onto the frame also leaves
  the trigger there, and the next `tick()` counts it on the frame (D-192). The alarm for a trigger that is
  touched before the frame also starts there.
- `motion()` checks whether downrange is still valid and updates the smoothed values. For a sample with rotation rates,
  `rotation()` updates the muzzle position, the 180 orientation and the advisory axis estimate.
- `tick()` checks downrange again. It then calls `tickFrame()` (frame contact), `tickPress()`, `drills.free()` (the free
  window of Transitions), `tick180()`, `tickOk()` (the end of an alarm, the finger back on the frame), `tickMoveAlarm()`,
  `drills.tick()` and `tickTrace()` (the grading origin and the trace). Before arming, `arm()` takes the place of the three
  alarm steps.

## The page's files

`index.html` loads the files in this order. `docs/spec/page.md` describes the behavior of each part.

| File | Contents |
|---|---|
| `js/ui.js` | `$`, the page clock `now()`, `onTap`, small helpers |
| `js/router.js` | The screen table, `go()`, `open()` and `close()`, **Back**, the focus |
| `js/settings.js` | `S`, its storage and migration, `SLIDERS`, the sensitivity presets. No DOM |
| `js/sound.js` | `Snd`, `buzz`, `bindTestSound` |
| `js/drill-art.js` | `phone()`, the small drawing of the trainer, and the pictures of the drill pages, of the rotate page, of Next student and of the hold. No DOM |
| `js/drills.js` | The names and texts of the drills. No DOM |
| `js/icons.js` | `icon()`: the icons as SVG. No DOM |
| `js/command.js` | The command, the text and the button of the trainer, from `view()` and `status()`. No DOM |
| `js/verdict.js` | What the results say: the verdict, the tip, the marks and the rows of Details. No DOM |
| `js/recorder.js` | The recorder and its labels, `logRow` |
| `js/input.js` | `onMotion`, `onTouch`, `onMouse`, the portrait hold |
| `js/motion-check.js` | The check for missing rotation data |
| `js/trainer-view.js` | `layout()`, `render()` and all drawing of the trainer |
| `js/session.js` | The owner of the engine: `newEngine`, `start`, `train`, `runDrill`, `nextStudent`, `stopTraining`, `leaveToStart`, `onEvent`, `setEnginePaused`, `tick()` |
| `js/screens/` | One file for each screen: `start`, `about`, `picker` (the drill list and the drill pages), `next` (Next student), `pause`, `settings` (Settings, and the controls that Advanced shares with it), `advanced`, `problems` (the motion page and the rotate page), `results`, `summary` (Finished), `details`, `tutorial` with `tutorial-art` |
| `js/main.js` | `TT.main()`, which starts the page, and `window.__tdt()`, the read-only snapshot for the browser tests |

The style sheets have the same names: `css/base.css` (colors, full screens, the class `.page`, shared controls), `css/trainer.css`, and one
file for each screen. `css/results.css` also serves Finished and Details, and `css/problems.css` holds the motion page and the rotate page.
`css/settings.css` also serves Advanced.

**Rules.** The files are classic scripts, not modules, because a browser does not load a module from the disk.

- Each file is one closure. Its last statement puts the names that other files need into the shared namespace `TT`.
- A file takes names from the files above it in its first statement (`const { $, onTap } = TT;`). It calls a function of
  a file below it as `TT.name()`, because that function does not exist yet at load.
- A file only defines things at load. The last script of `index.html` checks all files and calls `TT.main()`. A page with
  a missing or old file therefore changes nothing on the phone.
- `tests/site/scripts.test.js` checks the names and the order.

**Shared variables.** A variable that more than one file uses is a field of `TT` and is always written `TT.name`. A copy in
a local variable becomes stale. `S` is a constant: it is changed in place and never replaced, because the engine holds it.

| File | Variables |
|---|---|
| `session.js` | `engine`, `enginePaused`, `running`, `startedAt`, `sessionT0`, `drillCancelled`, `fullLeftT` |
| `router.js` | `screen` |
| `recorder.js` | `rec`, `lastRec`, `recSaved`, `warnMsg` |
| `input.js` | `fed`, `portraitT0`, `portraitHeld`, `landSeen` |
| `motion-check.js` | `lastRotT`, `lastAccelOnlyT`, `motionDenied`, `motionBannerOpen`, `motionPauseArmed` |
| Others | `shotFlash` (`settings.js`), `drillSel` (`drills.js`), `vibLast`, `vibPat` (`sound.js`), `soundOff` (`trainer-view.js`), `tutStep` (`tutorial.js`) |

### Adding a screen

1. Add the dialog to `index.html`, with the class `ov ui`, `role="dialog"`, `aria-modal`, `aria-labelledby` and `tabindex="-1"`.
2. Add a row to `SCREENS` in `js/router.js`.
3. Write `js/screens/<name>.js` and `css/<name>.css`, and link both in `index.html`. Open the screen with `go('<name>')`, or
   with `open('<name>')` when more than one screen leads to it. A new screen uses the class `page` of `css/base.css`. Bind a button that
   starts, clears or sets something with `onTap(el, settled(fn))` when it can lie under the button that opened the screen (D-183), and add
   the way to `tests/browser/double-tap.test.js`.
4. Call its bind function in `js/main.js`.
5. Run `npm run stamp`.
6. Add its selectors to `tests/lib/screens.js` and the way to it to `tests/browser/screens.test.js`.

## The page for instructors

`instructor.html` loads `css/base.css` and `css/instructor.css`, and these scripts in this order. The first three belong to the trainer, so
a sign has the words, the icon and the color of the same command on the phone. They need no engine and no DOM; keep them so.

| File | Contents |
|---|---|
| `js/drills.js`, `js/icons.js`, `js/command.js` | The drills, the icons and the command table of the trainer |
| `js/qr.js` | `qr(text)`, the QR code as rows of modules, and `qrSvg()`. No DOM |
| `js/address.js` | `trainerAddress()`, and `addressParts()`: the code, the address and the warning as HTML |
| `js/instructor.js` | The signs (`SIGNS`, `VIEWS`), the keys, `showInstructorPage()` |

- The rules for the scripts of the page (closures, `TT`, nothing at load) apply here too. The last script of `instructor.html` checks
  `TDT_LOADED` and calls `TT.showInstructorPage()`.
- To add a sign for a drill, add an entry to `SIGNS`: who trains at one time, five rows of a command key and a note, and the sentence at
  the bottom. Add its commands in their order to `ORDER` in `tests/browser/instructor.test.js`, which checks the words and the sizes.
- "Page for instructors" in `docs/spec/page.md` describes the behavior.

**The student card** is `card.html`. Its text is in the HTML file. `js/card.js` adds the QR code, the address, the commands and the picture
of the hold. The picture is `holdPic()` of `js/drill-art.js`, which needs the zones, so the card also loads `engine/settings.js` and
`engine/geometry.js`. It loads no other file of the engine. Write a name in `<b>` only when it is a name on the screen of the phone; use
`<strong>` for other bold text. When you change the text, run `node tests/browser/card.test.js`, which checks that the card stays on one page.

## Behavior

The states, the alarm rules, the one-finger rule, the zones and the settings are in `docs/spec/behavior.md`. The
motion processing and the gyro axis order are in `docs/spec/platform.md`. Two properties matter most for a change in
the engine:

- The state changes only through timestamped inputs, and each tick is one of these inputs. The one-finger rule is
  decided in `touches()`, so it does not depend on the number of ticks between two touch calls.
- Touch and drawing share one source of geometry, `zoneFor()`. Change a zone there and not in the page.

## Recordings are tests

Settings → **Advanced** → **Recording** records one labelled drill as JSON: the settings, the device, and a log of rows (`m`
motion, `t` touches, `p` pause, `f` frame, `d` set downrange, `r` drill start, `w` wall clock at a resume of a shared
run, only in old recordings, `x` drill cancel) plus the events the page observed. `replay(rec, overrides)` runs a recording through a fresh
engine. `tests/replay.js` replays every file in `tests/recordings/`, checks the label's expectations in
`tests/expectations.js`, and for recordings made with the current `VERSION` requires the replayed events to equal the
observed ones. `tests/differential.js` compares every output of the engine with a frozen engine, over the recordings and
over random sessions. How to record and the file format: `docs/RECORDINGS.md`.

`docs/spec/tests.md` describes the test groups, the statement of intended differences, the test hooks and the synthetic
recordings. Sensor and touch changes still need a real iPhone and a real Android phone.

## Adding a drill

A drill touches the engine, the page and the tests:

1. **`engine/drills.js`.** Add an entry to `DRILL_DEFS`. The start-beep delay range is `delayMs`. An entry with `shots` is a
   single timed string (`timedString`, like Bill and Transitions). An entry with `reps`, `shotsPerRep`, `cueHoldMs`, `cue`
   and `next` is a per-rep drill (`repetitions`, like Low Ready and Box). Many drills need nothing more in the engine.
   - `shotsPerRep: 1` is possible. The `split` of such a rep is `null`. `pairShots` is the number of shots at each target.
   - A new kind of behavior goes into the family that it belongs to, guarded by a field of the entry, so that every existing
     recording replays unchanged. A drill that fits neither family is a third family: an object with the functions `begin`,
     `shot`, `finishing`, `free` and `step`. The comment above `timedString` describes them. `family()` in `createDrills()`
     selects the family by the field `reps`, so extend that selection too.
   - `step` returns what the student must do now. Use the existing steps where they fit, because the page has words for them.
   - A drill never changes the alarm rules in `core.js`. It can only suspend the movement alarm through `free`, while the
     finger is on the trigger.
   - Delays come from `mulberry32(seed)`, so a recorded run replays to the same beep times.
2. **The page.** In `js/drills.js`, add the entry to `DRILL_MODES`, with the text of the start beep in `go` (at most 19
   characters), with three `steps` and a `note` for the drill page, and with `lowStart: true` when the drill starts at low
   ready. Add the tip after a clean run in `next`. `partsOf()` and `runRows()` in `js/verdict.js` make the marks and the rows of
   Details; extend them when the result has new keys, with a check in `tests/engine/verdict.test.js`. Add a missing picture to `stepPics()` (`js/drill-art.js`), the sounds to `onEvent` (`js/session.js`)
   and a recorder label to `DRILLS` (`js/recorder.js`). Add its sign to `SIGNS` (`js/instructor.js`). `js/command.js` has a command for each existing step. Give a new
   step a command there and a row in `tests/engine/command.test.js`.
   - Some places compare the id of the drill, not a field of its entry. Extend them when the new drill needs the same: `stateKey()`
     (BACK TO LOW READY after the three beeps: `lowready`), `repText()` (pairs: `transitions`; spots: `box`) and `infoFor()` (the text of
     the shot count: `box`) in `js/command.js`, and the case `drillEnd` in `onEvent()` (`js/session.js`), which delays the completion tone
     of every drill except `lowready`. Without this a new drill loses the text silently.
   - The page supports only `pairShots: 2`. `repText()` and `partsOf()` divide the shots by two.
   - The overview of `instructor.html` has no room for a sixth drill on a phone. It needs a new layout in `css/instructor.css`.
3. **Tests.** An expectation for the new label in `tests/expectations.js`, a synthetic recording in
   `tests/make-synthetic.js`, its rules in `tests/engine/drills.test.js`, its steps in `tests/engine/view.test.js`,
   a page test in `tests/browser/`, and real phone recordings once it runs on a phone. These lists name
   the drills one by one: `IDS`, `NAMES` and `STEPS` in `tests/browser/picker.test.js`, and the views, the keys and the words in
   `tests/browser/instructor.test.js`.
4. **Version and stamp.** The comparison with the frozen engine includes `DRILL_DEFS`. A new entry therefore needs a new
   `VERSION`, a changelog line and the statement `exports.DRILL_DEFS.<id>` in `tests/differential-intended.js` ("Comparison
   with the frozen engine" in `docs/spec/tests.md`), although present recordings replay to the same events. The frozen engine does
   not know the new drill, so keep this order:
   - Make the statement and run `npm run test:diff`. It passes without a recording of the new drill.
   - Renew the frozen engine: `node tests/differential.js --renew`.
   - Add the synthetic recording. Before the renewal it fails with many undeclared differences.
   - Add the drill to `newDrill()` in `tests/differential-logs.js` and to the list `need` in `tests/differential.js`, so that the random
     sessions run it.
   - Run `npm run stamp`.

A new drill is a scope change: it needs a decision from Ricky in `docs/DECISIONS.md` first.
