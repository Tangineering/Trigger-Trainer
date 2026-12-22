# Tests

`npm test` runs four suites. Each suite can also run alone.

| Suite | Environment | Checks |
|---|---|---|
| `tests/replay.js` | Node | Every recording against `tests/expectations.js`; live equals replay for recordings of the current `VERSION`; the axis order of each phone; engine rules of the drills |
| `tests/differential.js` | Node | The outputs of `engine.js` against a frozen engine, over every recording, random sessions and targeted logs |
| `tests/smoke.js` | Headless Chromium | The page with simulated touch and `DeviceMotionEvent`: states, screens, settings, drills, offline use, accessibility |
| `tests/roundtrip.js` | Headless Chromium and Node | A recording made in the page replays in Node to identical events |

The tests prove the state machine and the page, not the sensors. A sensor or touch change also needs a real iPhone and a
real Android phone.

GitHub Actions runs the suites on every push and every pull request: `replay` and `differential` in the job `replay`,
and `smoke` and `roundtrip` in the job `browser` (`.github/workflows/test.yml`).

## 1. Recordings

`tests/recordings/` holds one folder for each phone, and `synthetic/` for the generated baseline. The recordings of real
phones are the ground truth. `docs/RECORDINGS.md` describes the labels, the expectations and the file format.

- A recording of an older `VERSION` checks only the expectation of its label here. The comparison of section 2 checks
  its exact output.
- A phone with both `axis-*` recordings also fails when the mapping of `axisMode: 'auto'` does not fit them. Synthetic
  recordings set `axisMode: 'spec'` and skip this check.
- The replay prints a warning when `device.ios` contradicts the user agent. This is expected for the `pixel-11/` folder.
- Three `free` recordings contain several touches at once: grip fingers while the frame finger controls.
- `npm run synthetic` regenerates `synthetic/` through `tests/make-synthetic.js`. Do not edit those files by hand.

`npm run axis-estimate` runs the axis-order estimators over the recordings. It is not part of `npm test`.

## 2. Comparison with the frozen engine

`tests/differential.js` runs the same input through `engine.js` and through the **frozen engine**, a copy of an accepted
version in `tests/fixtures/engine-frozen.js`. Every value must be exactly equal. The comparison covers these outputs:

- all events with all their fields, and the packed events
- the values of each frame, such as the muzzle position, the drift, the alarm, the pull and the trace
- the final state with the session totals and the drill results, and the session summary
- the exported constants and the conversion helpers

The input is every recording, 100 random sessions with fixed seeds, and one targeted log for each rule that the other
logs reach seldom (`tests/differential-logs.js`). The simulated student reads the frozen engine and finishes drills. The
suite fails when the sessions no longer reach every event, grade and drill.

**Intended differences.** `tests/differential-intended.js` states what may differ. An entry names the decision, the
outputs, and each shot of a recording whose grade or deviation changes. The suite fails on a difference that is not
stated, on a statement that no longer applies, and on a difference without a new `VERSION`. A stated output is not
checked in the random sessions, so renew the frozen engine soon after the change is accepted.

To change the output of the engine:

1. Change `engine.js` and its `VERSION`.
2. Run `node tests/differential.js --shots`. The report names each output that differs and shows the first case.
3. If every difference is intended, state it in `tests/differential-intended.js`.
4. When the change is accepted, run `node tests/differential.js --renew`. This command freezes the new engine and
   empties the list. It refuses while the comparison fails.

`node tests/differential.js --faults` checks the suite itself. It inserts the 23 faults of
`tests/differential-faults.js` into the frozen engine, one at a time, and reports the faults that no log shows. The
comparison of the constants does not count for this check. Run it after a change of the logs. It takes one to two
minutes and is not part of `npm test`.

## 3. Test hooks in the page

- `window.__tdt()` returns a read-only snapshot of the page and the engine. The browser suites depend on it. Keep its
  fields when you change the page.
- `window.__tdtClassSeed(code)` returns the seed of a class code.

| Subject | Fields of `__tdt()` |
|---|---|
| Trainer | `running`, `paused`, `armed`, `onRest`, `restContact`, `ignored`, `trig`, `inPress`, `shots`, `lastGrade`, `violations`, `breaks180`, `summary` |
| Alarm and motion | `alarmActive`, `alarmReason`, `alarmSound`, `soundOff` (**TAP FOR SOUND** is visible), `rotEMA`, `aimH`, `aimV`, `refSet`, `dev180`, `devOff`, `axisEst`, `axisMismatch` |
| Missing rotation data | `motionSeen` (any sample with rotation rates since load), `motionBannerOpen`, `motionPaused` |
| Drill | `drillSel`, `drillRuns`, `classCode`, and `drill` = `{id, phase, shots, early, rep, repsDone, curShots, cuePending, dueSet, freeOnTrigger, shared, slot, nextBeepIn, result}` |
| Screens | `summaryOpen`, `drillResOpen`, `pickerOpen`, `tutorialOpen`, `tutorialStep` (from 1; `null` when closed), `portraitHeld`, `recording`, `shotFlash` |

## 4. Notes for the browser suites

- **Touch.** `Input.dispatchTouchEvent` of the Chrome DevTools Protocol keeps a point down until a `touchEnd` names
  it. `touchEnd []` lifts all points. A press helper must lift every point first; otherwise the one-finger rule
  ignores the new touch.
- **Held clock** (D-126). In `tests/smoke.js`, `holdClock()` replaces `performance.now` in the page with a virtual
  time. Only the helpers `motion` and `wobble` advance it, by 16 ms for each sample, and one frame is drawn for each
  sample. `releaseClock()` returns to real time. The main press checks use it, so that the angle of a burst does not
  depend on the speed of the computer. A check that needs real time, such as the portrait hold or a drill delay, must
  not run while the clock is held.
- **Local server.** The browser suites open the page from disk. The icon section and the offline section start a local
  HTTP server. The page does not register a service worker for a `file://` address.
- **Screenshots.** `smoke.js` writes screenshots to `docs/screenshots/` only when the environment variable
  `WQ_SCREENSHOTS` is set, for example to 1. A normal run leaves the working tree clean.
- **Computer load.** `smoke.js` sends its motion samples in real time. On a busy computer the gaps can exceed 250 ms.
  Shots are then `Not measured`, and checks of times fail. Repeat such a run on an idle computer.
- **Browser.** All browser suites use Chromium. Safari is not tested automatically.
