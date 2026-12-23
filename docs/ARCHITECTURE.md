# How the trainer works

This document describes the structure of the code for contributors, and it is the source of truth for that subject.
`docs/spec/` describes the current behavior, and `CLAUDE.md` holds the constraints and the working rules. References of
the form "D-nn" point to `docs/DECISIONS.md`.

## Two files, one rule

The trainer is static files served as-is: no build step, no framework, no runtime dependencies.

- **`engine.js`** holds every decision: when the finger counts as on the frame, when the trigger breaks, when an
  alarm starts and stops, how a shot is graded, how a drill advances. It never touches the DOM, `window` or
  `performance.now()`. It loads in the browser as the global `TDT` and in Node through `require`.
- **`index.html`** holds the markup, CSS and wiring. It turns browser events (`devicemotion`, touches, the mouse)
  into engine inputs, and engine events into sound, vibration and pixels.

Every engine input carries its own timestamp. That is the purpose of the split (D-17). A session recorded on a phone
is a list of timestamped inputs, and the same list gives exactly the same events in a new engine in Node. Phone
recordings therefore serve as regression tests, and every change to the logic can be checked against all of them. If a
change alters the events for the same inputs, bump `VERSION` in `engine.js` and add a `CHANGELOG.md` section (D-20).

D-148 permits a split of both files into several plain static files. The rule stays the same after a split.

## Files served

Besides `index.html` and `engine.js`, the site serves `manifest.webmanifest` (home-screen install, landscape,
fullscreen), `icon.svg` (the source icon) and the PNG icons rendered from it by `scripts/render-icons.js`:
`icon-180.png`, `icon-192.png`, `icon-512.png` and `icon-maskable-512.png` (D-127). Nothing else is fetched; no data
leaves the phone.

`sw.js` keeps an offline copy of the site (D-121). `scripts/stamp.js` writes its file list from the links in `index.html`
and puts the release number of the page into every link. Run `npm run stamp` after each change to a served file. It is not
a build step: the files in the repository are the files that are served. "Release number, load check and offline use" in
`docs/spec/page.md` describes the behavior, and `docs/RELEASE.md` describes a release.

## The engine's contract

`engine.js` exports these pieces:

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

The page reads `state`, the live state object, for drawing and never writes to it. `version` repeats `VERSION`. The
engine starts paused.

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
  paused. A shot therefore breaks in the touch call, not in the next tick. The alarm for a trigger that is
  touched before the frame also starts there.
- `motion()` checks whether downrange is still valid and updates the smoothed values. For a sample with rotation rates,
  `rotation()` updates the muzzle position, the 180 orientation and the advisory axis estimate.
- `tick()` checks downrange again and evaluates the frame contact, the press, the free window of Transitions, the 180
  rule and the movement alarm. It then calls `tickDrill()`, moves the grading origin while no pull is in progress, and
  extends the trace.

## The page's parts

`onMotion`, `onTouch` and `onMouse` convert browser events and feed the engine. The `tick()` of the page runs once in
each animation frame. `onEvent` plays the sounds (`Snd`), vibrates and updates the screen. `docs/spec/page.md`
describes each part. `window.__tdt()` is a read-only snapshot for the browser tests.

## Behavior

The states, the alarm rules, the one-finger rule, the zones and the settings are in `docs/spec/behavior.md`. The
motion processing and the gyro axis order are in `docs/spec/platform.md`. Two properties matter most for a change in
the engine:

- The state changes only through timestamped inputs, and each tick is one of these inputs. The one-finger rule is
  decided in `touches()`, so it does not depend on the number of ticks between two touch calls.
- Touch and drawing share one source of geometry, `zoneFor()`. Change a zone there and not in the page.

## Recordings are tests

Settings → **Record test data** records one labelled drill as JSON: the settings, the device, and a log of rows (`m`
motion, `t` touches, `p` pause, `f` frame, `d` set downrange, `r` drill start, `w` wall clock at a resume of a shared
run, only in old recordings, `x` drill cancel) plus the events the page observed. `replay(rec, overrides)` runs a recording through a fresh
engine. `tests/replay.js` replays every file in `tests/recordings/`, checks the label's expectations in
`tests/expectations.js`, and for recordings made with the current `VERSION` requires the replayed events to equal the
observed ones. `tests/differential.js` compares every output of the engine with a frozen engine, over the recordings and
over random sessions. How to record and the file format: `docs/RECORDINGS.md`.

`docs/spec/tests.md` describes the test groups, the statement of intended differences, the test hooks and the synthetic
recordings. Sensor and touch changes still need a real iPhone and a real Android phone.

## Adding a drill

A drill touches both files:

1. **`engine.js`: `DRILL_DEFS`.** One entry per drill: the start-beep delay range and either `shots` (a single
   timed string, like Bill and Transitions) or `reps` with `shotsPerRep`, `cueHoldMs`, `cue` and `next` (a per-rep
   drill, like Low Ready and Box). `startDrill` rejects an unknown id or one with `ready: false`. The run advances in
   `tickDrill()` (end of each `tick`) and `drillShot()` (from each shot); delays come from `mulberry32(seed)`, so a
   recorded run replays to the same beep times. A new kind of behaviour goes into those two functions, guarded by a
   field of its def, so the other drills and every existing recording replay unchanged.
2. **`index.html`.** Add the picker entry to `DRILL_MODES` (with its diagram in `DRILL_SVG`), the status line text
   in `drillLineText()`, the results rows in `showDrillResult()` (the per-drill helpers are `lowReadyRows`,
   `boxRows` and `transitionsRows`), the sounds in `onEvent`, and a recorder label in `DRILLS`.
3. **Tests.** An expectation for the new label in `tests/expectations.js`, a synthetic recording in
   `tests/make-synthetic.js`, its rules in `tests/engine/drills.test.js`, a page test in `tests/browser/`, and real
   phone recordings once it runs on a phone.

A new drill is a scope change: it needs a decision from Ricky in `docs/DECISIONS.md` first.
