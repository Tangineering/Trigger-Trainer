# Tests

`npm test` runs every test file through `tests/run.js`. Each file is a separate process, and several files run at the
same time. No file depends on another file.

| Group | Files | Environment | Checks |
|---|---|---|---|
| `node` | `tests/replay.js` | Node | Every recording against `tests/expectations.js`; live equals replay for recordings of the current `VERSION`; the axis order of each phone; engine rules of the drills |
| `node` | `tests/engine/` | Node | The rules of the trainer and of the drills, with made-up touches and motion |
| `browser` | `tests/browser/` | Headless Chromium, simulated clock | The page: one file for each subject. `recorder.test.js` records in the page and replays in Node to identical events |
| `realtime` | `tests/realtime/` | Headless Chromium, real clock | Sound after an interruption; the 3 s hold of an upright phone |
| `webkit` | `tests/webkit/` | Headless WebKit, simulated clock | Every screen in both orientations: it loads, it fits, storage works |

The tests prove the state machine and the page, not the sensors. A sensor or touch change also needs a real iPhone and a
real Android phone.

| Command | Runs |
|---|---|
| `npm test` | Every file |
| `npm run test:fast` | The group `node`; no browser is necessary |
| `npm test -- settings` | The files whose path contains the text. If no file matches, the tests whose title contains it |
| `npm test -- --group webkit` | One group. Repeat the option for more groups |
| `npm test -- --verbose` | The same, with a line for each check |
| `npm test -- --workers 2` | Two files at the same time. The default is a third of the processor threads, from 2 to 8 |
| `node tests/browser/picker.test.js` | One file, without the runner |

GitHub Actions runs the tests on every push and every pull request (`.github/workflows/test.yml`): the job `replay` runs
the group `node`, the job `browser` runs `browser` and `realtime`, and the job `webkit` runs `webkit`. After a failure,
the last two jobs keep the folder `test-results/` as an artifact.

`docs/review-2026-12-22/test-mapping.md` shows where each check of the former suites `smoke.js` and `roundtrip.js` is now.

## 1. Recordings

`tests/recordings/` holds one folder for each phone, and `synthetic/` for the generated baseline. The recordings of real
phones are the ground truth. `docs/RECORDINGS.md` describes the labels, the expectations and the file format.

- A recording of an older `VERSION` checks only the expectation of its label.
- A phone with both `axis-*` recordings also fails when the mapping of `axisMode: 'auto'` does not fit them. Synthetic
  recordings set `axisMode: 'spec'` and skip this check.
- The replay prints a warning when `device.ios` contradicts the user agent. This is expected for the `pixel-11/` folder.
- Three `free` recordings contain several touches at once: grip fingers while the frame finger controls.
- `npm run synthetic` regenerates `synthetic/` through `tests/make-synthetic.js`. Do not edit those files by hand.

`npm run axis-estimate` runs the axis-order estimators over the recordings. It is not part of `npm test`.

## 2. Test hooks in the page

- `window.__tdt()` returns a read-only snapshot of the page and the engine. The page tests depend on it. Keep its
  fields when you change the page.
- `window.__tdtClassSeed(code)` returns the seed of a class code.

| Subject | Fields of `__tdt()` |
|---|---|
| Trainer | `running`, `paused`, `armed`, `onRest`, `restContact`, `ignored`, `trig`, `inPress`, `shots`, `lastGrade`, `violations`, `breaks180`, `summary` |
| Alarm and motion | `alarmActive`, `alarmReason`, `alarmSound`, `rotEMA`, `aimH`, `aimV`, `refSet`, `dev180`, `devOff`, `axisEst` |
| Missing motion | `motionSeen` (any sample since load), `motionBannerOpen`, `motionPaused` |
| Drill | `drillSel`, `drillRuns`, `classCode`, and `drill` = `{id, phase, shots, early, rep, repsDone, curShots, cuePending, dueSet, freeOnTrigger, shared, slot, nextBeepIn, result}` |
| Screens | `summaryOpen`, `drillResOpen`, `pickerOpen`, `tutorialOpen`, `tutorialStep` (from 1; `null` when closed), `portraitHeld`, `recording`, `shotFlash` |

## 3. Page tests

A page test calls `test(title, options, function)` of `tests/lib/page.js`. It gets a new browser context with empty
storage. At its end the harness checks that the page reported no error. After a failure it writes a picture and the page
state to `test-results/`.

| File in `tests/lib/` | Contents |
|---|---|
| `page.js` | Actions of a user (`start`, `openSettings`, `choose`, `startRecording`) and readers of the page |
| `finger.js` | Actions of the hand (`onFrame`, `press`, `turn`), shared by the page and the engine tests |
| `screens.js` | The selector of each control. When the page changes, change the selector here |
| `sim.js` | The simulated clock and the motion sensor, inside the page |
| `observer.js` | Notes the frame in which each event was first shown |
| `rig.js` | The engine in Node with the actions of `finger.js` |
| `server.js`, `test.js`, `geometry.js` | The local HTTP server; `test` and `check`; the screen size and the touch points |

- **Simulated clock.** The clock stands still until a test moves it, for example with `wait` or `onFrame`. One step is
  16 ms: the due timers, one motion sample, one frame. The result does not depend on the speed of the computer. The
  clock of Playwright (`page.clock`) is not used, because it needs about 0.6 s of real time for each simulated second.
- **Real clock.** The option `{ real: true }` keeps the real clock. Use it only for a subject with a clock of its own:
  sound, service workers, or the shared clock of a class code. Web Audio always runs in real time.
- **Random delays.** `Math.random` has a fixed seed, so the delay before a start beep is the same in each run.
- **Touch.** `Input.dispatchTouchEvent` of the Chrome DevTools Protocol keeps a point down until a `touchEnd` names
  it. `touchEnd []` lifts all points. The actions of `finger.js` lift every point first; otherwise the one-finger rule
  ignores the new touch.
- **Fullscreen.** `requestFullscreen` is absent, as on an iPhone, so that a test can turn the screen. The option
  `{ fullscreen: true }` keeps it.
- **WebKit.** Playwright's WebKit is not Safari on an iPhone. It has no multi-touch input, its motion events are
  imitated, and on Windows it has no Web Audio. Touch, sound and sensors in Safari need the phone check
  (`docs/PHONE_CHECK.md`).
- **Class code.** All page checks of the class code are in `tests/browser/class-code.test.js`.
- **Screenshots.** The tests write screenshots to `docs/screenshots/` only when the environment variable
  `WQ_SCREENSHOTS` is set, for example to 1. A normal run leaves the working tree clean.
