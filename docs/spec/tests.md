# Tests

`npm test` runs three suites. Each suite can also run alone.

| Suite | Environment | Checks |
|---|---|---|
| `tests/replay.js` | Node | Every recording against `tests/expectations.js`; live equals replay for recordings of the current `VERSION`; the axis order of each phone; engine rules of the drills |
| `tests/smoke.js` | Headless Chromium | The page with simulated touch and `DeviceMotionEvent`: states, screens, settings, drills, offline use, accessibility |
| `tests/roundtrip.js` | Headless Chromium and Node | A recording made in the page replays in Node to identical events |

The tests prove the state machine and the page, not the sensors. A sensor or touch change also needs a real iPhone and a
real Android phone.

GitHub Actions runs the suites on every push and every pull request: `replay` in one job, and `smoke` and `roundtrip`
in the job `browser` (`.github/workflows/test.yml`).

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

- `window.__tdt()` returns a read-only snapshot of the page and the engine. The browser suites depend on it. Keep its
  fields when you change the page.
- `window.__tdtClassSeed(code)` returns the seed of a class code.

| Subject | Fields of `__tdt()` |
|---|---|
| Trainer | `running`, `paused`, `armed`, `onRest`, `restContact`, `ignored`, `trig`, `inPress`, `shots`, `lastGrade`, `violations`, `breaks180`, `summary` |
| Alarm and motion | `alarmActive`, `alarmReason`, `alarmSound`, `rotEMA`, `aimH`, `aimV`, `refSet`, `dev180`, `devOff`, `axisEst` |
| Missing motion | `motionSeen` (any sample since load), `motionBannerOpen`, `motionPaused` |
| Drill | `drillSel`, `drillRuns`, `classCode`, and `drill` = `{id, phase, shots, early, rep, repsDone, curShots, cuePending, dueSet, freeOnTrigger, shared, slot, nextBeepIn, result}` |
| Screens | `summaryOpen`, `drillResOpen`, `pickerOpen`, `tutorialOpen`, `tutorialStep` (from 1; `null` when closed), `portraitHeld`, `recording`, `shotFlash` |

## 3. Notes for the browser suites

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
- **Browser.** All browser suites use Chromium. Safari is not tested automatically.
