# Page: screens, sound, settings and storage

This document describes `index.html` and `sw.js`. The page holds no decision about the training; those are in the
engine.

## 1. Screens

The trainer is `#stage`. Seven elements can cover it.

| Element | Screen | Opens from |
|---|---|---|
| `#startOv` | Start screen | Load, **Change drill**, **New session** |
| `#drillOv` | Drill picker | `#drillBtn` |
| `#tutorialOv` | How it works | `#howBtn` |
| `#settingsOv` | Settings | The gear, **Settings** on the start screen, the end of a recording, missing motion data |
| `#summaryOv` | Session summary | **Finish** in Settings |
| `#drillResOv` | Drill results | The end of a drill run |
| `#rotateOv` | "Rotate to landscape" | Portrait that persists while training |

The first six are dialogs: `role="dialog"`, `aria-modal="true"`, and a label from their `h1`. The class `show` makes
them visible. `overlayOpen()` lists the same six ids; a new dialog must be added to that list. `#rotateOv` is not a
dialog. Its classes `armed` and `portrait` make it visible. `#drillOv` and `#tutorialOv` lie over the start screen
(z-index 11), and `#rotateOv` lies over everything (z-index 20).

**Frame loop.** `tick()` runs once in each animation frame. It does these steps in this order:

1. It updates the portrait hold and calls `setEnginePaused()`.
2. It writes the `f` row and calls `engine.tick(t)`.
3. It limits the length of a recording.
4. It calls `updateMotionBanner(t)` and `render(t)`.

**Pause rule.** The engine is paused when one of these conditions is true:

- the trainer is not running, which covers the start screen, the picker and the tutorial
- Settings, the summary or the drill results are open
- portrait has persisted for `PORTRAIT_HOLD_MS` (3 s, D-60)
- the page is hidden; a `visibilitychange` listener applies this at once, because no animation frame follows

**Start.** `start()` unlocks the audio and requests motion permission inside the tap. It then binds `devicemotion`,
requests fullscreen, the landscape lock and the wake lock, registers the offline worker, and starts the selected drill.

**Summary.** `showSummary()` shows the figures of `TDT.summarize` and a plot of the shots that the engine keeps (at
most 200). **Keep training** returns to the trainer. **New session** resets the figures and the class code and shows
the start screen. `sessionT0` is the start of the summarized time.

## 2. Trainer layout

`layout()` places each element with a `data-z` attribute through `rectFor()`, which uses `TDT.zoneFor`. It runs at load,
at a resize, at an orientation change and after a change of hand.

- **Blade.** `sizeBlade()` places the front face of the trigger blade in px from the edge of the trigger zone on the
  muzzle side. The CSS properties are `--bladeOff` for the face and `--gapMid` for the label. The label is centered
  between the face and the inner edge of the guard bar (D-87, D-88).
- **Guard.** `drawGuard()` builds the SVG path of the trigger guard from the pixel size of its zone (D-73).
- **Dial.** `layout()` reserves 160 px beside the dial `#target` for the shot text and **Set downrange**. The button
  therefore stays clear of the guard on a small phone (D-83).

`user-scalable=no` stays in the viewport tag. A zoom would move the frame strip and the trigger under the finger
(D-130).

The start screen carries the disclaimer, the privacy line, the Ko-fi link and the source link (D-63, D-122, D-125).

## 3. Input

`onMotion`, `onTouch` and `onMouse` convert browser events with `TDT.fromDeviceMotion` and `TDT.fromTouch`. They give
the result to the engine and write the same row when a recording runs. Touches on an element inside `.ui` do not reach
the engine. The mouse serves as one touch, so that the page can be demonstrated on a laptop.

## 4. Sound, vibration and flash

`Snd` uses Web Audio. The audio context is created or resumed inside a tap, because iOS requires this. The page sets
`navigator.audioSession.type = 'playback'` where the property exists, so that the silent switch does not mute it (iOS 17
and later).

| Function | Sound |
|---|---|
| `ok()` | OK tone: two short rising tones |
| `shot()` | Shot click |
| `startAlarm(kind)`, `stopAlarm()` | `move`: fast high beeps; `180`: slow low wail |
| `timerBeep()`, `cue3()`, `complete()` | Drill sounds; see `drills.md` |

`bindTestSound(btn)` connects a button that sounds while it is held. The attribute `data-sound` selects `ok`, `move`,
`shot` or `180`, and the default is `move`. The alarms sound while the button is held; `ok` and `shot` sound once. The
two **Test sound** buttons are in the warning box of the start screen and in Settings.

`buzz()` calls `navigator.vibrate` where it exists. The debug readout shows its last result as `vib`.

**Shot flash** (D-129). `flash()` lights the whole screen for each shot. The flash is replaced when the setting **Shot
flash** is off or when the phone requests reduced motion. The trigger zone then gets a static white outline of 3 px
for 150 ms (class `hit` on `#trigZone`). Sound and vibration do not change. The warning box on the start screen names
the flash.

## 5. Settings and storage

`S` is always the complete settings object: `DEFAULTS` merged with the stored changes.

| Key in `localStorage` | Content |
|---|---|
| `tdt.settings.v2` | Only the settings whose value differs from `DEFAULTS` (D-64) |
| `tdt.drill` | The selected drill |
| `tdt.shotFlash` | `'off'` while the shot flash is off; absent otherwise |

- A changed default therefore reaches every phone on which the user never moved that setting. When a setting returns to
  its default, its key disappears.
- A `tdt.settings.v1` save, which holds the whole object, is migrated once at load (D-66). Its `jerkMs` value of 500
  is an old default and is dropped.
- Use a new settings key when the schema changes incompatibly.
- **Restore defaults** removes the stored settings, turns the shot flash on and creates a new engine.
- The page removes the obsolete key `tdt.classCode` at load.

`SLIDERS` defines the sliders of Settings and of the start screen. `syncSliders(k)` keeps two sliders of the same
setting equal. Settings also shows live sensor values, the axis check `#axisCanvas` and the recorder.

**Overall sensitivity** (D-89, D-91, D-92). This list is a preset of the page. `SENS_PRESETS` holds the factors, and
`applySensitivity` writes the results into three sliders, rounded to the slider step:

| Preset | Factor | `moveDps` | `moveAcc` | `offFrameDeg` |
|---|---|---|---|---|
| Low | 1.3 | 32.5 | 1.95 | 6.5 |
| Default | 1 | 25 | 1.5 | 5 |
| High | 0.7 | 17.5 | 1.05 | 3.5 |

`sensPreset` calculates the values of a preset. `sensitivityFor(S)` returns the preset that matches the sliders, or
**Custom**. The page stores the changed slider keys and never the preset. The slider steps are 0.5, 0.05 and 0.5, and
`trim: true` removes trailing zeros from the values. The slider order is `moveDps`, `moveAcc`, `offFrameDeg`, `graceMs`,
`jerkMs`.

## 6. Missing motion data

The page detects missing motion data with its own clock. This time is never an engine input (D-123).

- **Sample.** `onMotion` stores `lastMotionT` for an event with at least one rotation-rate or gravity component.
- **Condition.** The page must be running, visible and in landscape. No sample has arrived for `NO_MOTION_START_MS` (2
  s) when the run has had none, or for `NO_MOTION_GAP_MS` (5 s) after the last sample. The time starts again at
  `watchT0`, when the page becomes running, visible and in landscape.
- **Banner.** `updateMotionBanner(t)` opens `#motionBanner` in the rear part of the slide. The banner does not intercept
  touches. While it is open, the status pill starts with "NO MOTION · " (D-124). The next sample closes the banner.
- **Pause.** If no dialog is open, the page also stops a recording and opens Settings at the section **Motion data**. It
  pauses the engine in the same frame (D-134, D-141). An active drill run is cancelled, and an alarm stops. A recording
  that was stopped stays available under **Save last recording**.
- **Once for each episode.** The variable `motionPauseArmed` permits this pause once, and only a new sample permits it
  again. After **Resume** without motion data, the trainer runs with the banner, for example in a laptop demonstration.
- **Section.** `#motionSection` is visible only while `motionNotice` is true. `closeSettings()` clears `motionNotice`.
  The section shows the help text, or "Motion data OK" after samples return.

`motionFixText()` selects the help text. It checks these conditions in this order:

1. The context is not secure: open the page over HTTPS.
2. The user agent names Android (`isAndroidUA()`): allow **Motion sensors** for the site. On Vanadium, also check the
   **Sensors** permission of the browser (D-142).
3. `DeviceMotionEvent.requestPermission` exists: open the page again and tap **Allow**, or use the Safari settings.
4. Otherwise: open the page over HTTPS on a phone.

## 7. Recorder

- `startRecording()` creates a new engine, so that a replay starts from the same state. A selected drill starts first.
- While a recording runs, the page writes each engine input as a row and each event to `rec.observed`. The status row
  shows the **REC** button.
- `stopRecording(share)` ends the recording and opens Settings at the recorder. With `share`, it also saves the file.
- `saveRecording()` uses the share sheet when the phone accepts files, first as `.json` and then as `.txt`. Otherwise it
  downloads the file. `#warnLine` and Settings show the outcome.
- `openSettings()` stops a recording without saving it. A recording also stops at 3 minutes.

`docs/RECORDINGS.md` describes the drills, the labels and the file format.

## 8. How it works

The tutorial (D-140, D-143) opens only from `#howBtn`. It never opens by itself, and the page stores nothing about it.
It has eight steps, which is the maximum:

1. Hold the phone like the side of a pistol.
2. Finger flat on the frame: safe.
3. Finger off the frame: hold still.
4. Press the trigger straight back.
5. Read the shot.
6. Set downrange: the 180 rule, with the limit from `S.limit180Deg`.
7. Drills.
8. Ready.

`tutSteps()` builds the steps at each display, and `tutPics()` supplies the pictures. The pictures come from
`docs/mockups/tutorial/index.html`, show the right-handed layout and take their colors from the `:root` variables. The
animation classes (`tu-sway`, `tu-pull`, `tu-blink`, `tu-pulse`, `tu-bang`) are present only when `reducedMotion()` is
false. The flash in step 4 is absent when the shot flash is off.

- The header shows the step number (`#tutOf`) and **Skip**, which reads **Close** on step 8.
- The footer has **Back** (hidden on step 1), the dots and **Next**. On step 8, **Next** reads **Start**. It calls
  `start()` in the same tap and closes the tutorial.
- `#tutHear` is the **Hold to hear** button for the OK tone, the alarm, the shot and the 180 wail. `stopHearSound()`
  ends the sound when the step changes or the tutorial closes.
- In landscape the picture is on the left and the text on the right, with no scrolling at 844 × 390. In portrait the
  picture is above the text.

The picker also fits its five entries, the diagram and the buttons at 844 × 390 without scrolling. In portrait its
diagram is at the top.

## 9. Offline use

`sw.js` caches the files of the site, so that the page opens without a connection after the first load (D-121, D-128).

- **Registration.** `registerOffline()` runs at the end of `start()`. It registers `sw.js?v=<TDT.VERSION>` with
  `updateViaCache: 'none'`. It does nothing for a `file://` page or in a browser without service workers, and a
  failure has no effect.
- **Cache.** The worker takes the version from its own URL and uses the cache `tdt-<version>`.
- **Network first.** The page, `engine.js` and `manifest.webmanifest` come from the network, with the cache as
  fallback. A navigation falls back to the cached page.
- **Cache first.** `icon.svg` and the four PNG icons come from the cache.
- **Update.** A new worker calls `skipWaiting()` at install. At activation it deletes the other `tdt-` caches and calls
  `clients.claim()`. A `VERSION` bump therefore reaches a phone at its next load with a connection.
- **Scope.** The worker handles only GET requests for the listed files of the same origin.

`renderVersionLine()` writes `Engine <VERSION>` in Settings and adds " · offline ready" when a worker controls the page.
Add every new served file to the lists in `sw.js`; otherwise the page fails without a connection.

## 10. Accessibility

- `#status`, `#drillLine` and `#motionState` are polite live regions. `#motionBanner` has `role="status"`.
- The gear, the **REC** button and **Set downrange** have an `aria-label`.
- White text on `.pill.bad` and `#recPill` (#d13438) and on `.pill.trig` (#2563eb) has a contrast of at least 4.5:1
  (D-130). The variables `--bad` and `--trig` keep their lighter values for other uses.
- A `prefers-reduced-motion` rule stops the flash and the tutorial animations.
