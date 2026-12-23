# Tests

`npm test` runs every test file through `tests/run.js`. Each file is a separate process, and several files run at the
same time. No file depends on another file.

| Group | Files | Environment | Checks |
|---|---|---|---|
| `node` | `tests/replay.js` | Node | Every recording against `tests/expectations.js`; live equals replay for recordings of the current `VERSION`; the axis order of each phone; engine rules of the drills; the shared run of Low Ready (replay only) |
| `node` | `tests/differential.js` | Node | The outputs of the engine against a frozen engine, over every recording, random sessions and targeted logs |
| `node` | `tests/engine/` | Node | The rules of the trainer and of the drills, with made-up touches and motion; `view()` and `status()` for each command of the redesign; every command, verdict and tip of the page |
| `node` | `tests/site/` | Node | The release number, the links, the file list and the checksums agree; the check finds each kind of fault. The scripts of the page and of the engine give each other every name that they use. Every drill has a text for every step. The page and Node load the same engine files, and no engine file can reach a clock, `window` or the DOM. `qr.test.js` reads the QR codes of `js/qr.js` with another decoder |
| `browser` | `tests/browser/` | Headless Chromium, simulated clock | The page: one file for each subject. `recorder.test.js` records in the page and replays in Node to identical events |
| `realtime` | `tests/realtime/` | Headless Chromium, real clock | Sound after an interruption; the 3 s hold of an upright phone |
| `webkit` | `tests/webkit/` | Headless WebKit, simulated clock | Every screen in both orientations: it loads, it fits, storage works. The way from one release to the next |

The tests prove the state machine and the page, not the sensors. A sensor or touch change also needs a real iPhone and a
real Android phone.

| Command | Runs |
|---|---|
| `npm test` | Every file |
| `npm run test:fast` | The group `node`; no browser is necessary |
| `npm test -- settings` | The files whose path contains the text. If no file matches, the tests whose title contains it |
| `npm test -- --group webkit` | One group. Repeat the option for more groups |
| `npm test -- --verbose` | The same, with a line for each check |
| `npm test -- --workers 4` | Four files at the same time. The default is 2 |
| `node tests/browser/picker.test.js` | One file, without the runner |

GitHub Actions runs the tests on every push and every pull request (`.github/workflows/test.yml`): the job `replay` runs
the group `node`, the job `browser` runs `browser` and `realtime`, and the job `webkit` runs `webkit`. After a failure,
the last two jobs keep the folder `test-results/` as an artifact.

`docs/review-2026-12-22/test-mapping.md` shows where each check of the former suites `smoke.js` and `roundtrip.js` went. The
page checks of the class code were removed later with the class code (D-165).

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

`tests/differential.js` runs the same input through the engine and through the **frozen engine**, a copy of an accepted
version in one file, `tests/fixtures/engine-frozen.js`. It takes the engine scripts that `index.html` links, in their order. Every value must be exactly equal. The comparison covers these outputs:

- all events with all their fields, and the packed events
- the values of each frame, such as the muzzle position, the drift, the alarm, the pull and the trace
- the final state with the session totals and the drill results, and the session summary
- the exported constants and the conversion helpers

The input is every recording, 100 random sessions with fixed seeds, and one targeted log for each rule that the other
logs reach seldom (`tests/differential-logs.js`). The simulated student reads the frozen engine and finishes drills. The
suite fails when the sessions no longer reach every event, grade and drill.

**Intended differences.** `tests/differential-intended.js` states what may differ. An entry names the decision, the
outputs, each shot of a recording whose grade, deviation or direction changes, and the changed session summaries. State
packed events by type, for example `packed.shot[]`. The suite fails on a difference that is not
stated, on a statement that no longer applies, and on a difference without a new `VERSION`. A stated output is not
checked in the random sessions, so renew the frozen engine soon after the change is accepted.

To change the output of the engine:

1. Change the engine, and `VERSION` in `engine.js`.
2. Run `node tests/differential.js --shots`. The report names each output that differs and shows the first case.
3. If every difference is intended, state it in `tests/differential-intended.js`.
4. When the change is accepted, run `node tests/differential.js --renew`. This command freezes the new engine and
   empties the list. It refuses while the comparison fails.

`node tests/differential.js --faults` checks the suite itself. It inserts the 25 faults of
`tests/differential-faults.js` into the frozen engine, one at a time, and reports the faults that no log shows. The
comparison of the constants does not count for this check. Run it after a change of the logs. It takes one to two
minutes and is not part of `npm test`. The faults are text replacements, so adapt those that it reports as STALE after a
renewal of the frozen engine.

## 3. Test hooks in the page

- `window.__tdt()` returns a read-only snapshot of the page and the engine. The page tests depend on it. Keep its
  fields when you change the page.

| Subject | Fields of `__tdt()` |
|---|---|
| Trainer | `running`, `paused`, `armed`, `onRest`, `restContact`, `ignored`, `trig`, `inPress`, `shots`, `lastGrade`, `violations`, `breaks180`, `summary` |
| Alarm and motion | `alarmActive`, `alarmReason`, `alarmSound`, `soundOff` (TAP FOR SOUND stays until the sound runs), `rotEMA`, `aimH`, `aimV`, `refSet`, `dev180`, `devOff`, `axisEst`, `axisMismatch` |
| Command | `command`, `tone`, `info`, `button`: the result of `js/command.js` for this moment, without the minimum time of 300 ms |
| Missing rotation data | `motionSeen` (any sample with rotation rates since load), `motionBannerOpen`, `motionPaused` (the motion page shows and the data is missing) |
| Drill | `drillSel`, `drillRuns`, and `drill` = `{id, phase, shots, early, rep, repsDone, curShots, cuePending, dueSet, freeOnTrigger, nextBeepIn, result}` |
| Screens | `screen` (the name in the screen table), `summaryOpen`, `drillResOpen`, `pickerOpen`, `tutorialOpen`, `tutorialStep` (from 1; `null` when closed), `portraitHeld`, `recording`, `shotFlash` |

## 4. Page tests

A page test calls `test(title, options, function)` of `tests/lib/page.js`. It gets a new browser context with empty
storage. At its end the harness checks that the page reported no error. After a failure it writes a picture and the page
state to `test-results/`.

| File in `tests/lib/` | Contents |
|---|---|
| `page.js` | Actions of a user (`start`, `pause`, `openSettings`, `openAdvanced`, `choose`, `startRecording`) and readers of the page |
| `finger.js` | Actions of the hand (`onFrame`, `press`, `turn`), shared by the page and the engine tests |
| `screens.js` | The selector of each control. When the page changes, change the selector here |
| `audit.js` | The check that a screen of the class `.page` fits, with its buttons, links and sliders: cut-outs, sizes, overlaps, scrolling; and the screen sizes for it |
| `fonts.js` | The fonts that the tests measure with, and `withFonts`, which repeats a check with each font and with larger letters |
| `sim.js` | The simulated clock and the motion sensor, inside the page |
| `trainer-tour.js` | The way to each picture of the trainer, for `trainer-layout.test.js` and the screenshots |
| `words.js` | The words of the text under the muzzle |
| `public.js` | The pages for instructors at the public address, their requests and stored data, and the QR code as a camera reads it |
| `qr-strict.js` | The strict check of a QR code |
| `observer.js` | Notes the frame in which each event was first shown |
| `rig.js` | The engine in Node with the actions of `finger.js` |
| `site.js` | The site under another release number, and the site at a git tag or commit, in temporary folders |
| `server.js`, `test.js`, `geometry.js` | The local HTTP server; `test` and `check`; the screen size and the touch points |

- **Fonts.** The page uses the font of the phone (`system-ui`), and each computer has another one. So `fonts.js` lays a font
  from `node_modules` over the page (D-178). The bytes come with an init script, not over the network, and the served files stay
  the same. Roboto, the font of Android, is used at 892 px. Inter is used at every other size. The upright size is checked with both.
- **Inter is a stand-in** for San Francisco, the font of the iPhone, whose licence does not permit this use. Its width was not
  compared with San Francisco, because no computer of the project has that font. For the sample text at weight 800, Inter is 6% wider than Roboto.
- **Larger letters.** `audit` and `trainer-layout.test.js` repeat each check with letters 8% larger. A Samsung font, bold text or a
  San Francisco that is up to 8% wider than Inter then still fits. This check runs in Chromium only.
- **The font is really in use.** Each page compares the width of a sample with the known width, and the test fails when it differs.
  `fonts.test.js` also asks the browser for the font of every text on 11 screens, and on every page of
  **How it works**. Exceptions are the monospace sensor values and the signs `⋮ →`, which are not in the font files.
- **Simulated clock.** The clock stands still until a test moves it, for example with `wait` or `onFrame`. One step is
  16 ms: the due timers, one motion sample, one frame. The result does not depend on the speed of the computer. The
  clock of Playwright (`page.clock`) is not used, because it needs about 0.6 s of real time for each simulated second.
- **Real clock.** The option `{ real: true }` keeps the real clock. Use it only for a subject with a clock of its own:
  sound or service workers. Web Audio always runs in real time.
- **Releases.** `release.test.js` serves the files of the tag `v0.18.1`, then the present files from the same address. One
  test starts from a public build of 0.17.0. In a clone without them it fetches the tag and the commit from `origin`. The option `site` gives a test its own server, which can answer
  with an error, stop answering or cut the connection. A test that
  reloads the page while a set is being installed must hold one file until the reload is complete. Otherwise the end of the
  installation can fall into the start of the reload, and Chromium then keeps the old worker (I-36).
- **Random delays.** `Math.random` has a fixed seed, so the delay before a start beep is the same in each run.
- **Touch.** `Input.dispatchTouchEvent` of the Chrome DevTools Protocol keeps a point down until a `touchEnd` names
  it. `touchEnd []` lifts all points. The actions of `finger.js` lift every point first; otherwise the one-finger rule
  ignores the new touch.
- **First moment of a screen.** Some buttons and every link take no tap in the first 500 ms (D-183, D-190). `p.start()` waits for it. Call
  `p.ready()` before another tap on them.
- **A failed test.** The runner names the requests of the page that failed. A file that does not arrive leaves **Start** disabled, and the
  test then reports "element is not enabled". The error `net::ERR_NO_BUFFER_SPACE` comes from Windows: the computer has no free port or
  buffer for a connection (events 4231 and 4266 of `Tcpip` in the system log). `load()` in `page.js` opens the page again for this
  error only, before the test begins, and prints it. The picture and the JSON file in `test-results/` hold the rest.
- **Command.** `p.sign()` returns the command and the text of the present moment. `p.text(at.trainer.command)` returns
  what the screen shows, which can be up to 300 ms older. Each command has a row in `tests/engine/command.test.js`.
- **Hidden trainer.** The page does not draw the trainer behind another screen. Read its texts while it shows.
- **Screens.** `screens.test.js` goes to every screen and checks the pause, the focus and **Back**. Add a new screen there.
- **Fullscreen.** `requestFullscreen` is absent, as on an iPhone, so that a test can turn the screen. The option
  `{ fullscreen: true }` keeps it.
- **WebKit.** Playwright's WebKit is not Safari on an iPhone. It has no multi-touch input, its motion events are
  imitated, and on Windows it has no Web Audio. Touch, sound and sensors in Safari need the phone check
  (`docs/PHONE_CHECK.md`). Its offline mode fails on Linux, so in WebKit the test server cuts each connection instead.
  Chromium uses the offline mode.
- **Page for instructors.** `instructor.test.js` opens `instructor.html` at the public address; the answers come from the folder of the site,
  and nothing leaves the computer. `openAt()` notes every request of the browser and stops those to another origin, so `foreign(p)` and
  `kept(p)` show whether the page sends or stores something. It decodes the QR code from the pixels of the screen: also small, turned, blurred, seen from the side and pale.
  The decoder is `jsqr` (exact version in `devDependencies`), which is used in the tests only. It does not replace a scan with a real phone.
- **QR code.** A decoder repairs a damaged code, so a readable code can still be a wrong one. `tests/lib/qr-strict.js` therefore checks
  every module against the standard: patterns, format, version, filling and error correction. `tests/site/qr.test.js` uses both.
- **Student card.** `card.test.js` prints the card with `page.pdf()` on A4 and on US Letter, in color and in gray, with each font and with
  letters 8% larger, and counts the pages. `WQ_SCREENSHOTS` also writes pictures of the paper layout.
- **Names in the documents.** `names.test.js` goes through the screens and collects their words. Every bold text and every name in capitals
  in `docs/CLASS_USE.md`, `docs/PHONE_CHECK.md` and `card.html` must be among them. In the two documents, use bold only for one name or one
  text of the page; the column Phone of the phone check is the exception. The test also checks the numbers of the steps in the phone check,
  and that its section "Release check" has at most 20 steps for each phone.
- **Screenshots.** The tests write screenshots to `docs/screenshots/` only when the environment variable
  `WQ_SCREENSHOTS` is set, for example to 1. A normal run leaves the working tree clean.
