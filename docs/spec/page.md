# Page: screens, sound, settings and storage

This document describes the page (`index.html`, `css/`, `js/`) and `sw.js`. The page holds no decision about the training;
those are in the engine. Section 11 describes the page for instructors, and section 12 the student card. "The page's files" in `docs/ARCHITECTURE.md` names the file of each part.

## 1. Screens

The trainer is `#stage`. Fourteen elements can cover it.

| Element | Screen | Opens from |
|---|---|---|
| `#startOv` | Start screen | Load, **Back** on the rotate page, **Back** after a refusal of motion access |
| `#aboutOv` | About | `#aboutBtn` |
| `#drillOv` | Drill list | `#drillBtn`; **Change drill** on Pause, on the drill results and on Finished |
| `#drillPageOv` | Page of one drill | **How** in the drill list |
| `#tutorialOv` | How it works | `#howBtn`; **How it works** on Pause |
| `#pauseOv` | Pause | **Pause**; the end of full screen during training |
| `#nextOv` | Next student: the choice of the hand | **Next student** on Pause and on Finished |
| `#settingsOv` | Settings | **Settings** on Pause and on the start screen |
| `#advancedOv` | Advanced: the other settings, the axis check and the recorder | **Advanced** and **Custom** in Settings, the end of a recording |
| `#summaryOv` | Finished: the summary of the session | **Finish** on Pause and on the drill results |
| `#drillResOv` | Drill results | The end of a drill run |
| `#detailsOv` | Details: the figures of a run or of the session | **Details** on the drill results and on Finished |
| `#motionOv` | Motion page: steps for missing motion data | **Start** when motion access is refused, missing motion data, **No motion data** on the trainer and on Pause |
| `#rotateOv` | "Turn the phone sideways" | Portrait while training; see "Rotate page" |

All of them are dialogs: `role="dialog"`, `aria-modal="true"`, and a label from their `h1`.

**Screen table** (D-167). One screen shows at a time, and `TT.screen` holds its name. `SCREENS` in `js/router.js` has a row
for each screen. Only `go(name)` shows or hides a screen.

| Screen | Element | Engine runs | **Back** |
|---|---|---|---|
| `start` | `#startOv` | no | leaves the page |
| `about` | `#aboutOv` | no | the start screen |
| `picker` | `#drillOv` | no | the screen that opened it |
| `drill` | `#drillPageOv` | no | the drill list |
| `tutorial` | `#tutorialOv` | no | as **Done**: the screen that opened it |
| `trainer` | `#stage` | yes | opens Pause |
| `pause` | `#pauseOv` | no | as the green button: **Resume** in Freestyle, **Restart** in a timed drill |
| `next` | `#nextOv` | no | the screen that opened it; nothing is cleared |
| `rotate` | `#rotateOv` | no | as **Back**: the start screen |
| `motion` | `#motionOv` | no | the start screen after a refusal at **Start**, otherwise the screen that opened it; see section 6 |
| `settings` | `#settingsOv` | no | as **Done**: the screen that opened it |
| `advanced` | `#advancedOv` | no | as **Done**: the screen that opened it: Settings, or after a recording the screen on which it ended |
| `results` | `#drillResOv` | no | as **Restart** |
| `summary` | `#summaryOv` | no | as the green button: **Resume** in Freestyle, **Restart** in a timed drill |
| `details` | `#detailsOv` | no | the screen that opened it |

- **Return.** More than one screen leads to the drill list, How it works, Settings, Advanced, Pause, Next student and Details. `open(name)` notes the screen
  that opened them, and `close()` returns to it.
- **Covered screens.** Every other screen is `inert`. It takes no focus and no tap, and a screen reader does not read it.
  The lift of a finger that is already on the trainer still reaches the engine.
- **Focus.** A dialog takes the focus when it opens. The start screen and the trainer give it back to the control that had it.
- **Back.** Escape and the Back key or gesture of Android do what the table shows. The page uses `CloseWatcher` for the Back
  of Android and adds no entry to the browser history. Where `CloseWatcher` is missing, for example in Safari, the Back of
  the browser leaves the page.
- **Double tap** (D-183). A new screen comes under the finger that has tapped. In the first 500 ms (`TAP_GUARD_MS`) after `go()` a button that is
  bound with `settled()` takes no tap, so that the second tap of a double tap changes nothing. These are **Set downrange** (a tap and a
  hold), the drill list, **Start** on a drill page, the actions of Finished, the hands of Next student, the choices of Settings and
  Advanced, and on the start screen **Start**, the drill card, **About** and **New version ready**. A link opens nothing in this time
  (D-190), because **Back** and **Done** of other screens lie over the links of the start screen. A screen calls `guardTaps()` when its
  buttons have moved. The keyboard and a screen reader are not held back.
- **Full screen.** `train()` leads to the trainer from every other screen of a session and requests full screen again
  (`fullScreen()`). When full screen ends while the trainer shows, `onFullScreen()` opens Pause (D-173). Chrome on Android is
  expected to use the first Back to leave full screen, so that this Back also pauses. This is not checked on a phone. A
  **Back** within 400 ms after that does nothing. An end of full screen in its first second is ignored, so that a browser
  that refuses full screen does not stop the training. On every other screen the end of full screen changes nothing.

**Frame loop.** `tick()` runs once in each animation frame. It does these steps in this order:

1. It updates the portrait hold, changes between `trainer` and `rotate`, and calls `setEnginePaused()`.
2. It writes the `f` row and calls `engine.tick(t)`.
3. It limits the length of a recording.
4. It calls `updateMotionBanner(t)` and `updateSoundNotice(t)`.
5. It calls `render(t)` when the trainer shows, and in the frame in which another screen opens.

Behind another screen the trainer is not drawn. Its texts and its target keep their last state until it shows again.

**Pause rule.** `engineRuns()` derives it from the table. The engine is paused when one of these conditions is true:

- the screen is not `trainer`
- the page is hidden; a `visibilitychange` listener applies this at once, because no animation frame follows

**Rotate page** (WQ-063, D-157 c). `#rotateOv` replaces the trainer when portrait has persisted for `PORTRAIT_HOLD_MS` (3 s,
D-60), or when the phone has not been sideways since **Start**. It never replaces another screen, so the results, the
summary, Settings and the motion page can be read upright. The page shows how to hold the phone, mirrored for the left hand, and
how to switch off the rotation lock on an iPhone and on Android. **Back** calls `leaveToStart()` and keeps the session.

**Pause** (D-173). `openPause()` shows the menu; `js/screens/pause.js` holds its actions.

| Button | Effect | Shots | Downrange |
|---|---|---|---|
| **Resume** (Freestyle only) | Training goes on | stay | stays |
| **Restart** in a timed drill | A new run of the drill | stay | stays |
| **Restart** in Freestyle | The count starts again | 0 | stays |
| **Change drill** | Opens the drill list | stay | stays |
| **Finish** | Shows Finished | stay | stays |
| **Next student** | Opens the choice of the hand; a hand then clears the session | stay until a hand is tapped | stays until a hand is tapped |

- The title names the drill, the number of shots and a running recording. It follows a change while Pause shows.
- A pause cancels the run of a drill, so a timed drill has no **Resume**. Its green button is **Restart**.
- **No motion data: tap to fix** (`#pauseFix`) shows while `motionBannerOpen` is true.
- From the trainer, a restart takes two taps. Another drill and the next student take three.
- In landscape the green button is at the muzzle, on the side of the support hand. For the left hand, `layout()` sets the
  class `left` on `body`, and the title bar and the grid of each `.page` are mirrored. In portrait the buttons form a list.

**Next student** (`#nextOv`, D-146, D-180). The page asks "Which hand do you shoot with?" and names the drill that starts. A tap on
**Left hand** or **Right hand** calls `nextStudent(hand, tap)`. It clears the last student, sets the hand and calls `start()`, so that the
trainer shows after three taps: **Pause**, **Next student**, the hand.

| Cleared | Kept |
|---|---|
| Shots, target and grades | The selected drill |
| Alarms and their counters | The volume and every other setting |
| Drill results and the best run | The last recording, for **Save last recording** |
| Session time | Motion access |
| Downrange, and the collected drift of the gyroscope | |
| **Go on without alarms**: without motion data the steps open again | |

- Before a hand is tapped, nothing changes, and **Back** returns to Pause or to Finished.
- **Volume 0.** The button **The volume is 0: tap for sound** (`#nextSound`) shows. It sets the default volume and plays the OK tone.
  A student who does not tap it gets DEMO: NO ALARMS.
- **Recording.** A running recording ends when a hand is tapped, and it is kept. While a recording runs, or while the last one is not
  saved (`recSaved`), the page says "A recording is not saved. It stays in Settings, Advanced." (`#nextRec`).
- The cards ignore a tap for 500 ms after the page opens and also after `#nextSound`, because that button moves them.
- **Left hand** is always the left card. The grid is not mirrored for the left hand.
- With the phone upright, the rotate page shows at once.

**Start screen** (D-146, D-174). It fits without scrolling at the four sizes below. `renderStart()` in `js/screens/start.js` draws
everything on it that can change.

- **Title bar.** The line "Dry, phone-only practice. Never with a real firearm." always shows. In landscape **About**, **Ko-fi**
  and **Source** are on the title bar, and in portrait they are above the drill.
- **Sound line.** It names the loud alarm and the flash. It names the flash only when a shot flashes the screen. When the
  volume of the page is 0, it says so and names the slider. The volume slider and
  **Test sound** are below it.
- **Hand.** **Left hand** and **Right hand** set `S.hand`, as **Shooting hand** in Settings does. In landscape a change mirrors the
  screen, so **Start** can come under the finger. The change therefore calls `guardTaps()`; see "Double tap" above.
- **Drill card** (`#drillBtn`). It shows the number, the name and the short text of the selected drill, and opens the drill list.
- **Notes.** `#startNote` stands above **Start** and takes the place of the short text of the drill. `#updateNote` takes the place
  of **Ko-fi** and **Source**.

**About** holds the full disclaimer, the sound and flash warnings, the privacy line, the release number, the link **Instructor page**
(`#instructorLink`), and the Ko-fi and source
links (D-63, D-122, D-125). All links are plain anchors. The two links to other sites open a new tab and have `rel="noopener noreferrer"`.

The start screen, About, the drill list, the drill pages, Pause, Next student, Settings, Advanced, the drill results, Finished, Details, the motion page and the rotate page use the class `.page`, with the colors of the trainer. They fit without scrolling
from 667 × 331 to 892 × 360 and at 390 × 700, also with letters 8% larger (D-178). Their letters are at least 16 px high, and
their buttons at least 48 px.

**Start.** `start()` unlocks the audio, requests the wake lock and requests motion permission inside the tap. It then binds
`devicemotion`, requests fullscreen and the landscape lock, and starts the selected drill.

- WebKit grants the wake lock only within 5 s of a tap, or after an earlier grant on the same page (source of WebKit, read
  2026-12-23; not checked on a phone). For this reason the request comes before the question of the phone.

- While the question of the phone is open for longer than `ASK_PAGE_MS` (250 ms), the motion page behind it says **Tap Allow**.
  **Back** there cancels the start (`cancelStart()`), and a later answer does nothing.
- After the answer `denied`, the motion page opens at once and full screen is not requested; see section 6.
- If Safari refuses the permission for a tap beside another finger, the start screen shows and asks for a tap with one
  finger (`#startNote`).

**Results** (D-144, D-179). The drill results and Finished show one verdict, one tip and the actions. The figures are on
Details. `runResult()` and `sessionResult()` in `js/verdict.js` decide what the screens say. They have no DOM access, and
`tests/engine/verdict.test.js` checks each verdict and each tip. A grade always comes from the engine.

| Screen | Verdict | Beside it | Actions |
|---|---|---|---|
| Drill results | "5 of 6 clean", or "1 alarm" on red when the run had an alarm | The total time; in Low Ready the average reaction; after an alarm the clean shots | **Finish**, **Change drill**, **Restart** |
| Finished | "34 of 38 clean" | The number of alarms, when there were any | **Change drill**, **Next student**, and **Resume** in Freestyle or **Restart** in a timed drill |

- The verdict counts the graded shots only (D-45). Without a graded shot it is the number of shots, for example "6 shots".
- The actions have the names and the effects of Pause. The green button is at the muzzle.
- **Tip.** The first line of this list that applies gives the only tip:
  1. An alarm. The most frequent kind decides; see "Alarms" below. When one rep or position has the alarm, the tip names it.
  2. No graded shot: "Not graded: no motion data."
  3. A shot before the beep: "One shot came before the beep. Wait for it."
  4. A shot that is not Clean: one shot with its place and direction, or the direction that more than half of these shots
     have. The advice is "Press straight back." In Transitions it is "Stop the swing, then press." when most of these shots
     are the first shot after a swing.
  5. A shot without motion data.
  6. All clean: the next step of the drill (`next` in `DRILL_MODES`). On Finished it is another drill, or more shots after
     fewer than five.
- **Marks** on the drill results: one for each shot of the Bill Drill, each rep, each position or each pair. A mark shows the
  times and a check mark, the direction of the worst shot on amber, or a warning sign on red. A shot or rep that is not
  completely graded has no sign.
- **Directions.** The result of the engine has no direction, so the page finds each shot of a run in the last 200 shots of
  `view()`. A shot that is not found there has no direction in the tip.
- **Alarms** (D-184). `TT.alarms` (`js/session.js`) notes each alarm with its kind, which `alarmKind()` decides when the alarm starts. A
  movement alarm that becomes a 180 alarm is one 180 alarm. The rows on Details of the session come from this list, so that they add up
  to the number on Finished. When two kinds are equally frequent, the first one in this table gives the tip.

  | Kind | The alarm | Tip | Row on Details |
  |---|---|---|---|
  | `turn` | 180 alarm | Keep the muzzle on the targets. | 180 alarms |
  | `frame` | Every other movement alarm, also after the break with the finger still on the trigger | Put your finger on the frame before you move. | Movement alarms |
  | `press` | The phone moved during a pull, before the break | Hold still while you press. | Movement alarms |
  | `swing` | Transitions, between the first and the tenth shot: the finger had left the trigger | Keep your finger on the trigger while you swing. | Movement alarms |
  | `first` | The trigger before the frame (D-149) | Finger on the frame first, then the trigger. | Trigger before the frame (only when there was one) |
- **Target** on Finished: the last 200 shots, with the marks of the trainer. It is hidden when no shot was measured.
- **Time.** `sessionT0` is the start of the session. **Restart** in Freestyle, **Set shots and target to 0** and **Next student** set it again.
- **Details** of the session show the time, the shots of each grade, the most common direction of the shots that were not Clean, the average movement, the steadiest shot and the
  alarms by kind. A shot during an alarm counts as a shot and has no grade.
- **Details** say once what the figures leave out: "Grades, averages and bests leave out everything with an alarm."

## 2. Trainer

The trainer shows one command at a time. The command stands on the slide of the pistol, the finger zones are the frame
strip and the trigger, and the panel under the muzzle holds a short text and at most one button.

**Layout.** `layout()` places each element with a `data-z` attribute through `rectFor()`, which uses `TDT.zoneFor`. It runs
at load, at a resize, at an orientation change and after a change of hand. The pictures never change a zone. For the left
hand the picture is mirrored, and the texts and the icons are not. The exception is the arrow of PRESS STRAIGHT BACK, which
points to the rear.

- **Pistol.** `drawPistol()` draws the slide, the frame, the trigger guard and the blade from the pixel sizes of their
  zones. The dashed line behind the blade shows where the shot breaks (`S.pullPx`). The blade follows the finger, and the
  chevrons before the line disappear after 8 px of pull.
- **Letter size.** `fitCommand()` selects one size at which every command of `commandTexts()` fits beside **Pause**. The
  size does not change with the command.
- **Safe area.** The style sheet keeps the texts and the buttons out of the area of a camera cutout.

`user-scalable=no` stays in the viewport tag. A zoom would move the frame strip and the trigger under the finger
(D-130).

**Command** (D-146, D-147). `js/command.js` calculates the command, the text and the button from `view()`, `status()`, the
state of the sound and the state of the motion data. It has no DOM. The first row that applies wins.

| Condition | Command | Tone |
|---|---|---|
| 180 alarm, muzzle outside the limit | POINT DOWNRANGE | red |
| Any other alarm, or a 180 alarm that waits only for the finger | FINGER ON THE FRAME | red |
| The sound is off for 0.5 s; at once in place of a green command | TAP FOR SOUND | amber |
| A second finger lies on the frame strip or on the trigger | LIFT EXTRA FINGER | amber |
| Not armed | FINGER ON THE FRAME | grey |
| Freestyle, finger on the frame | SAFE TO MOVE | green |
| The same, but an alarm could not sound | DEMO: NO ALARMS | amber |
| Freestyle, finger off the frame | HOLD STILL | amber |
| Freestyle, finger on the trigger | PRESS STRAIGHT BACK | blue |
| The trigger finger lies on the lowest part of the frame strip, without a shot | FINGER ON THE FRAME | blue |
| Freestyle, after a shot, until the finger leaves the trigger | FINGER ON THE FRAME | blue |
| A drill runs | See "Page" in `drills.md` | |

- **Green.** A command is green only while rotation data is fresh, the sound runs and the volume of the page is above 0 (D-176). A drill command that is otherwise
  green is then grey. The frame strip follows the same rule.
- **Color.** Each command has words and an icon, so the color is never the only sign.
- **Minimum time.** `steady()` keeps a command for at least 300 ms (`SHOW_MS`), so that a quick change can be read. An
  alarm, the end of a green command and the command of the start beep do not wait. Commands in between are not shown.
- **Volume 0.** The text is "The volume is 0. Tap Pause, Settings.", also before the start beep of a drill. The page cannot read the
  volume of the phone.
- **Slid finger.** The trigger finger counts on the frame when it slides far enough into the strip ("Finger contact" in
  `behavior.md`). When it stops on the lowest part of the strip and the command is FINGER ON THE FRAME, the text is "Slide your
  finger higher, onto the frame." (D-193). In an alarm the strip reads "Slide your finger higher". The text under the muzzle
  comes before the result of the shot and before the text for missing sound.
- **Slid finger in a drill.** Before the last shot the command first stays, because the strip and the trigger are neighbours and the
  finger of a fast string can touch the edge of the strip. When the finger has rested on the edge for 0.7 s (`SLID_MS`), the command is FINGER
  ON THE FRAME with the same text. The 500 ms after a shot do not count, and a pull that goes on starts the time again. A pull that only
  stays, for example after a shot, does not. A press, a slide onto the frame or a lift ends the help. In the free window of Transitions the finger may stay, so nothing changes.
- **Alarm.** The whole screen is red. The text gives the reason, or it says that the sound is missing. A 180 alarm without sound
  also shows the angle. Sound, vibration
  and timing of the alarm do not depend on the command.

**Panel.** `infoFor()` selects the text. After a Freestyle shot the panel shows the **dial** for 4 s (`RESULT_MS`), or
longer while the finger stays on the trigger. The dial shows the drift during the pull, and beside it stand the grade and
the direction. It takes the place of the button. A shot without rotation data reads "Shot, Not graded" and has no dial.
In a drill the panel shows the number of shots. The rep, the pair or the spot stands below it.

While downrange is not set, the text above the button **Set downrange** is "Point at the targets, then tap:". It shows before the finger
is on the frame and under SAFE TO MOVE, because a student who puts the finger on the frame first would lose the instruction (D-191).

`buttonFor()` selects the button:

- **Set downrange** while downrange is not set. A tap sets it, and so does a hold of 0.7 s (D-177). The button is
  amber before the training and quiet during a drill. Low Ready and Transitions do not show it, because they start at low ready (`lowStart`).
- **Downrange set, Hold to set again** after that (D-151). A hold of 0.7 s (`HOLD_MS`) sets downrange again, and the button
  then reads "Set again". A shorter tap changes nothing and reads "Hold it longer". A press on the keyboard or by a screen
  reader sets it at once.
- **No motion data, Tap to fix** while rotation data is missing; see section 6.
- No button during a movement alarm, and none while the setting of the 180 rule is off.

`buttonNote()` shows an answer on the button for 1.3 s. **Pause** opens the menu of the same name.

## 3. Input

`onMotion`, `onTouch` and `onMouse` convert browser events with `TDT.fromDeviceMotion` and `TDT.fromTouch`. They give
the result to the engine and write the same row when a recording runs. A touch that starts on an element inside `.ui`
never reaches the engine, wherever it moves (`isUiTouch`). The mouse serves as one touch, so that the page can be
demonstrated on a laptop.

`feedTouches()` keeps the last list that the engine received in `fed`. `newEngine()` gives this list to the new engine,
because a finger that stays down sends no event. A recording writes the same list as its first `t` row (D-155 c).

**Buttons** (WQ-060, D-157 b). `onTap(el, fn)` connects every button. A browser sends no `click` for a tap beside
another finger. The page therefore takes such a tap from its `touchend`:

- The tap may move at most 15 px (`TAP_SLOP_PX`) and last at most 700 ms (`TAP_MAX_MS`, D-155 d). A support hand that
  rests on a button is therefore not a tap.
- A tap with one finger, the mouse, the keyboard and a screen reader use the `click` of the browser.
- `onTap(el, fn, hold)` adds a hold: `hold.fn` runs after a finger or the mouse has stayed on the button for 700 ms
  (`HOLD_MS`). The class `holding` shows the progress. The end of that press is not a tap.
- The hold does nothing when its button is hidden or covered by another screen at that moment.
- The parts of a button take no touch (`button *` in `css/base.css`). The page can draw a button again under a finger, and a part
  that leaves the document would take the end of the touch with it.
- `fn` receives `{multi}`, which is true for a tap beside another finger.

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
two **Test sound** buttons are beside the volume on the start screen and in Settings.

`buzz()` calls `navigator.vibrate` where it exists. The debug readout shows its last result as `vib`.

**Shot flash** (D-129). `flash()` lights the whole screen for each shot. The flash is replaced when the setting **Screen
flash on each shot** is off or when the phone requests reduced motion. The trigger zone then gets a static white outline of 3 px
for 150 ms (class `hit` on `#trigZone`). Sound and vibration do not change.

**Lost sound** (WQ-059, D-147, D-157 a). The phone can stop the audio context, for example for a call.

- While the context is not running, the page schedules no sound. All sounds go through `Snd.bus`, which is replaced when
  the context stops, so that no old sound remains.
- `Snd.want` holds the active alarm. The alarm starts again when the context runs. Other sounds are lost.
- `Snd.play(fn)` serves a sound that answers a tap. It keeps the last such sound for up to 3 s.
- After 0.5 s without a running context (`SOUND_OFF_MS`), the trainer shows the command TAP FOR SOUND. It shows at
  once in place of a green command. Every
  tap and every return to the page try to start the context again.

## 5. Settings and storage

`S` is always the complete settings object: `DEFAULTS` merged with the stored changes.

| Key in `localStorage` | Content |
|---|---|
| `tdt.settings.v2` | Only the settings whose value differs from `DEFAULTS` (D-64) |
| `tdt.drill` | The selected drill |
| `tdt.shotFlash` | `'off'` while the shot flash is off; absent otherwise |
| `tdt.pull35Cleared` | `'1'` after the check for the old trigger travel; set at the first load |

- A changed default therefore reaches every phone on which the user never moved that setting. When a setting returns to
  its default, its key disappears.
- A `tdt.settings.v1` save, which holds the whole object, is migrated once at load (D-66). Its `jerkMs` value of 500
  and its `pullPx` value of 35 are old defaults and are dropped.
- A `pullPx` value of 35 in a `tdt.settings.v2` save is removed one time (WQ-064, D-157 d). A value of 35 that is chosen
  later stays.
- A stored value of a wrong type, an unknown choice or a number outside the range of its slider counts as not stored: the default takes its
  place. The other values stay.
- `S` is changed in place and never replaced, because the engine holds this object.
- Use a new settings key when the schema changes incompatibly.
- **Restore defaults** removes the stored settings and turns the shot flash on. The engine, the shots, the drill and downrange stay
  (WQ-065). It also resets the shooting hand and the volume. The button on Advanced opens a question, and only **Yes, restore**
  changes something.
- The page removes the class code settings of earlier releases at load (D-165); see `class-code.md`.

**Settings** (`#settingsOv`, D-181) holds the four settings of a student: **Shooting hand**, **Volume** with **Test sound**,
**Movement alarm sensitivity** and **Screen flash on each shot**.

- The line "Changed in Advanced" (`#advChanged`) shows when `advancedChanged()` finds another value than the default in a setting of
  Advanced. The three limits that **Low** and **High** set do not count.
- The cards are not mirrored for the left hand, so that a change of hand does not move them under the finger.

**Advanced** (`#advancedOv`, D-181) is for the instructor. A button for each group shows its panel. It always opens at **Alarm limits**,
and after a recording at **Recording**.

| Panel | Contents |
|---|---|
| **Alarm limits** | `moveDps`, `moveAcc`, `offFrameDeg`, `graceMs` |
| **Trigger** | `pullPx`, `steadyDeg`, `jerkMs`, and **Set shots and target to 0** |
| **180 rule** | `rule180`, `limit180Deg`, and the live angle from downrange (`muzzleDeg`, which goes on while the engine is paused) |
| **Drill beeps** | `beepHz`, `beepMs` |
| **Sensors** | `axisMode`, `debug` (**Values on the trainer**), the live sensor values, the axis notice, the version line |
| **Axis check** | The picture `#axisCanvas`, **Re-center**, `flipV`, `flipH` |
| **Recording** | The recorder; see section 7 |
| **Restore defaults** | The question before it |

`SLIDERS` defines the sliders of Settings, of Advanced and of the start screen. `syncSliders(k)` keeps two sliders of the same
setting equal. The last line of a panel with sliders shows the help of the slider in use. No text of the page names a decision number.

**Movement alarm sensitivity** (D-89, D-91, D-92). It is a preset of the page. `SENS_PRESETS` holds the factors, and
`chooseSensitivity` writes the results into three sliders, rounded to the slider step:

| Preset | Factor | `moveDps` | `moveAcc` | `offFrameDeg` |
|---|---|---|---|---|
| Low | 1.3 | 32.5 | 1.95 | 6.5 |
| Default | 1 | 25 | 1.5 | 5 |
| High | 0.7 | 17.5 | 1.05 | 3.5 |

`sensPreset` calculates the values of a preset. `sensitivityFor(S)` returns the preset that matches the sliders, or
**Custom**. The button **Custom** shows only then, and it leads to **Alarm limits**. The page stores the changed slider keys and never the preset. The slider steps are 0.5, 0.05 and 0.5, and
`trim: true` removes trailing zeros from the values.

## 6. Missing rotation data

Without rotation data the alarms cannot work, so the trainer is then only a demonstration (D-151, D-156). The page
detects this with its own clock, and this time is never an engine input (D-123).

- **Sample.** `onMotion` stores `lastRotT` for a sample with all three rotation rates. It stores `lastAccelOnlyT` for a
  sample with acceleration but without rates.
- **Condition.** The page must be running, visible and in landscape. No sample with rates has arrived for
  `NO_MOTION_START_MS` (2 s) when the run has had none, or for `NO_MOTION_GAP_MS` (5 s) after the last sample. The time
  starts again at `watchT0`, when the page becomes running, visible and in landscape, and at each start (`startedAt`).
  After a refusal (`motionDenied`) the condition is true at once, also upright, until the first sample.
- **Demo.** `updateMotionBanner(t)` sets `motionBannerOpen`. The trainer is then a demo until the next sample with rates.
  The button under the muzzle reads **No motion data, Tap to fix** and opens the motion page.
- **Command.** With the finger on the frame, the trainer never shows SAFE TO MOVE without fresh rotation data. It shows
  DEMO: NO ALARMS as soon as the data is not fresh. The text is "Waiting for motion data." until the demo starts, and
  "The alarm cannot sound." afterwards. The commands of a drill stay, but none is green. The frame strip is grey with a
  white border.
- **Downrange.** **Set downrange** without fresh rotation data gives a low tone, reads "No motion data" and does nothing.
- **Stop.** While the trainer shows, `openMotionHelp()` opens the motion page and pauses the engine in the same frame (D-134,
  D-141, D-175). An active drill run is cancelled, an alarm stops, and a recording ends. The recording stays available under
  **Save last recording**, and Advanced gives the reason.
- **Once for each episode.** The variable `motionPauseArmed` permits this stop once, and only a new sample permits it
  again. After **Go on without alarms** the trainer runs as a demo, for example on a laptop. **Next student** permits the stop again.

**Motion page** (`#motionOv`, D-146, D-175). `renderMotion()` in `js/screens/problems.js` draws it in each frame.

- **Title.** It says "Motion access is off" after a refusal, "Motion data stopped" when the run has had data, "No rotation data"
  without a gyroscope, and "No motion data" otherwise.
- **Recovery.** While fresh samples arrive, the title is "Motion data is here" and the only action is **Train**. The steps come
  back when the samples stop for 1 s.
- **Go on without alarms** leads to the trainer as a demo. **Reload** shows on Android only, and it says when the shots go to 0.
- **Back.** After a refusal at **Start** it leads to the start screen. When the page opened by itself it leads to Pause. From the
  trainer and from Pause it returns there. On the way to the trainer it requests full screen again.
- **Full screen.** On Android the page ends full screen, because the steps need the menu of the browser.

`stepsKind()` selects the steps. It checks these conditions in this order:

1. The question of the phone is open: tap **Allow**.
2. Samples arrive: **Train**.
3. Acceleration arrives without rates: the phone may have no gyroscope; use another phone.
4. The context is not secure: open the link with https.
5. The user agent names Android (`isAndroidUA()`): allow **Motion sensors** for the site, then **Reload**.
6. The user agent names an iPhone or iPad (`isIOS`): close the browser completely, open the link again, **Start**, **Allow**.
7. Otherwise: open the trainer on a phone.

For 5 and 6, other steps show when the page was opened from the home screen, because there is no menu and no tab there. The user
agent selects words only (D-142). "Motion permission" in `platform.md` gives the facts behind the steps.

**Axis notice.** When `TDT.axisMismatch` names another gyro axis order, the panel under the muzzle and `#axisNotice` under
**Sensors** on Advanced say that the 180 rule may miss a turn. The mapping does not change (D-156 f).

## 7. Recorder

- `startRecording()` creates a new engine, so that a replay starts from the same state. A selected drill starts first.
- While a recording runs, the page writes each engine input as a row and each event to `rec.observed`. The **REC**
  button with the time takes the place of **Pause**.
- `stopRecording(share)` ends the recording and opens Advanced at the recorder (`openRecorder()`). With `share`, it also saves the file.
- `saveRecording()` uses the share sheet when the phone accepts files, first as `.json` and then as `.txt`. Otherwise it
  downloads the file. The panel under the muzzle and `#recInfo` show the outcome. `#recInfo` takes the place of the hint until another drill is chosen.
- A recording goes on through Pause, **Resume**, **Restart** and **How it works**. **Back** opens Pause while **REC** shows.
  The replay gives the same events.
- `openSettings()`, **Finish**, **Next student** and the start of another drill end a recording without saving it.
- A recording also stops at 3 minutes without saving. When the trainer shows at that moment, Advanced opens at the recorder.
  Every other screen stays (D-170, D-173). In all these cases **Save last recording** offers it.
- A recording that ends because the trainer is left stays available under **Save last recording**, and no share sheet
  opens (D-157 f).

`docs/RECORDINGS.md` describes the drills, the labels and the file format.

## 8. How it works

How it works (D-140, D-182) opens only from `#howBtn` and from **How it works** on Pause. It never opens by itself, and the page
stores nothing about it. It has eight steps, which is the maximum:

| Step | Picture | Hold to hear |
|---|---|---|
| 1. Hold it like a pistol | The hold from the side of the screen and from above. The screen faces the trigger finger, and the muzzle end points at the targets | |
| 2. Finger on the frame | SAFE TO MOVE | OK tone |
| 3. Finger off? Hold still | The movement alarm: the finger is on the trigger and the phone moves | Movement alarm |
| 4. Press straight back | PRESS STRAIGHT BACK, with the dashed line at `S.pullPx` | Shot |
| 5. Read the shot | The target of a Clean shot and of a Moved shot | |
| 6. Set downrange | From above: the directions in which the 180 alarm starts, from `S.limit180Deg` | 180 alarm |
| 7. Stop, restart, change drill | **Pause** on the trainer, and the Pause screen of a timed drill | |
| 8. Ready | FINGER ON THE FRAME | Movement alarm |

- **Words.** The commands in the pictures and in the text come from `COMMANDS` in `js/command.js`. Each button that the text names is a
  button of the page. `tests/browser/tutorial.test.js` checks both.
- **Pictures.** `js/screens/tutorial-art.js` draws them as inline SVG, with `phone()` of `js/drill-art.js` and the zones of the engine.
  They show the colors of the trainer. The style sheet mirrors them for the left hand, and the letters stay readable. The targets of
  step 5 are not mirrored. Nothing moves in a picture, and no picture flashes.
- **Alarm picture.** On the trainer, a drawn red finger lies on the strip during a movement alarm. The picture of step 3 leaves it out,
  because it could be taken for the finger of the student.
- `steps()` in `js/screens/tutorial.js` builds the steps at each display. When the 180 alarm is off, step 6 says that the trainer has no
  button for it and names the place of the setting.
- The title bar shows the step number (`#tutOf`) and **Done** (`#tutDone`), which returns to the screen that opened the tutorial.
- **Previous** (hidden on step 1) and **Next** lie at the muzzle. On step 8, **Next** reads **Start**. It calls `start()` in the same tap.
  During a session it reads **Done** and returns to Pause. It ignores a tap in the first 500 ms after step 8 appears, so a quick
  series of taps does not start the training.
- `#tutHear` is the **Hold to hear** button. `stopHearSound()` ends the sound when the step changes or the tutorial closes. While the
  volume of the page is 0, the button reads "No sound: the volume is 0".
- Sideways, the picture lies at the grip and the text at the muzzle. Upright, the picture is above the text. Nothing scrolls.

## 9. Release number, load check and offline use

**Release number** (D-160). The page has one release number, separate from the engine `VERSION`. Its source is
`data-release` on the `html` element. `scripts/stamp.js` copies it to every asset link (`?v=1.0.0`), to `sw.js`, to
`package.json` and to the last line of each script. `renderVersionLine()` writes `Version 1.0.0` on About
and `Version 1.0.0 · engine 0.22.0` under **Sensors** on Advanced, with " · offline ready" when the worker controls the page. A recording
holds the number in `release`. `docs/RELEASE.md` describes when it changes.

**File list.** The links in `index.html`, in the style sheets and in the manifest decide which files the phone keeps offline.
The files of the page for instructors and of the student card get the release number too, but they are not in the list (D-185, D-186).
Run `npm run stamp` after each change to a served file. It writes the list and a checksum of each file into `sw.js`.
`tests/site/files.test.js` fails when the list, a link, a checksum or the number does not agree.

**Load check** (D-161). `PageLoad` is an inline script at the top of `index.html`, so it works when another file is
missing. **Start** is off until the last script has run. The last script is also inline. It calls `TT.main()` only when
`PageLoad.complete()` is true, and no other file does anything before that.

| Case | Result |
|---|---|
| A script or a style sheet does not load | "The page did not load completely" with **Reload** (`#loadOv`) |
| A script stops before its last line, or is of another release | The same; the page does not start |
| The page is not ready after 10 s | "The page is still loading" with **Reload**; it goes away when the page is ready |

`complete()` checks the last line of each script (`TDT_LOADED`), and that no style sheet is missing. It looks only at links with
the release number of the page, because a browser extension can insert scripts of its own (D-164). A new script needs only
its link and `npm run stamp`; keep the inline script that calls `complete()` last.

**Worker.** `sw.js` keeps an offline copy of the site (D-121, D-160).

- **Registration.** `PageLoad` registers `sw.js` at load, always at this address. The release number is inside the file.
  A page from the cache can therefore not keep a phone on an old release. A `file://` page does nothing.
- **Set.** The worker installs all files of the release or none. It compares each file with its checksum. The cache is
  `tdt-<release>-<number derived from the list>`.
- **Page request.** The page comes from the network. After 2.5 s without an answer, or after an error, it comes from the
  set. A page from the network is not stored. The worker answers with it only when the scripts and style sheets of that
  page have arrived within the same 2.5 s (D-164). A new page without its engine is of no use when a whole release is
  on the phone.
- **Other files.** A file is found only by its exact address, which holds the release number. An address without a
  number, as in releases up to 0.18.1, is never taken from another set. A file that is not in a set
  comes from the network. An icon that the manifest asks for falls back to the set.
- **Update.** A new worker takes over when its set is complete. The set before it stays until the next release, because a
  page of that release may still be loading. The page asks the worker for its number at load and when
  another worker takes over. If the page is older, the start screen shows the button **New version ready** (`#updateNote`), which loads the page
  again. When the session has shots, the button also says "Shots go to 0".
- **Check for a new release.** The page checks at load, and when it is shown again after more than 10 minutes. A
  home-screen app can stay open for days without a load.

Releases up to 0.18.1 registered `sw.js?v=<engine version>`. The new registration replaces that worker, because both have
the same scope. The old worker can add its old engine to the new page when the connection fails; the load check refuses
that page. `tests/browser/release.test.js` runs this way from the real 0.18.1 release.

## 10. Accessibility

- Focus, covered screens and Escape: see "Screen table" in section 1.
- `#command` has `role="status"` and is a polite live region, so a screen reader reads each new command. the title bar of
  the motion page is a polite live region too, and `#startNote` has `role="alert"`. The icons are hidden from a screen reader.
- The **REC** button and **Set downrange** have an `aria-label`.
- Each text of the trainer has a contrast of at least 4.5:1 in every tone. `tests/browser/trainer-layout.test.js` checks it.
- A `prefers-reduced-motion` rule stops the flash and the movements of the trainer. The pictures of How it works never move.

## 11. Page for instructors

`instructor.html` (D-185) shows signs for a projector in class. A laptop opens it from **About** → **Instructor page**, and it also works on
a phone. It makes no sound, stores nothing, starts nothing on a phone and sends nothing.

| View (after `#` in the address) | Content |
|---|---|
| `overview` | A tile for each sign, the links to the trainer and to the student card, and the keys |
| `join` | Start the trainer: the QR code, the address and five steps |
| `freestyle`, `lowready`, `bill` | The drill as five commands, marked **Whole room** |
| `box`, `transitions` | The same, marked **One student at a time**, with the way to start the drill on the phone of that student |
| `change` | Back to Freestyle: three small pictures of the phone with **Pause**, **Change drill** and 1 Freestyle |

- **Class** (D-154, D-165). The signs of Low Ready and Bill Drill say that the phones of the students stay in Freestyle and that the instructor
  gives the beep. No sign promises beeps of several phones at the same time.
- **Words.** A row holds the key of a command and a note. The text, the icon and the color come from `js/command.js`.
- **Pictures of `change`.** The buttons have the colors of the phone. On Pause of a timed drill the green button is **Restart**, so a white
  ring marks the button to tap, and no color does (D-188).
- **Address.** `trainerAddress()` takes the folder of the page itself, without the query and the part after `#`. A custom domain or a copy of
  the site therefore needs no change. The text under the code leaves out `https://`.
- **Address that students cannot use.** From the disk or from localhost no code shows. The page says "Students cannot use this address" and
  what to do. An address without https shows the code with the warning that the alarms cannot work.
- **QR code.** Byte mode, error correction level M, versions 1 to 10 (up to 213 bytes), the mask with the lowest penalty, 4 light modules on
  every side, black on white. The public address needs version 4 (33 x 33 modules). Sideways on a projector the code with its margin is
  up to 66% of the screen height.
- **Keys.** Page Down, right and down show the next sign; Page Up, left and up the one before. Escape shows the overview. The keys add
  nothing to the history. A reload keeps the sign, but it needs a connection. F5 and Shift+F5 do
  nothing, because the button of a presenter remote that starts a slide show sends them (D-187). Ctrl+R still loads the page. **Overview**, **Previous sign** and **Next sign** do the same by mouse or finger.
- **Letters.** The sizes are shares of the screen height, so that they do not depend on the projector. A capital letter is about 72% of
  the letter size. The buttons and the overview are for the instructor and are smaller.

| Letter size, share of the screen height | 16:9 (1920x1080, 1366x768) | 4:3 (1024x768) |
|---|---|---|
| Command | 8% | 6.6% |
| Step of `join` | 6% | 4.5% |
| Note beside a command, sentence at the bottom | 4% | 3.8% |
| Note below a step | 3.8% | 3.5% |
| Address, in two lines | 4.6% | 3.7% |

- **Fit.** Nothing scrolls at these sizes and on a phone held sideways. Upright, the steps under the code can need a scroll.
- **Load.** The page shows its signs only when every script is there and of the same release; else it says that it did not load completely.
- **Offline.** The worker does not keep this page. It comes from the network, also on a computer that has the worker. Once open, the
  signs need no connection. A reload and the student card need one; the overview and the class guide say so. A phone that has the trainer loads nothing more because of it.

## 12. Student card

`card.html` (D-186) is one page to print for each student. **Student card** on the overview of the page for instructors opens it, and
**Print** opens the print window of the browser. It stores nothing and sends nothing.

- **Contents.** The QR code and the address, the first six steps, four rules, the commands with their colors and sounds, the actions of
  Pause, practice at home, and help for problems. The four rules are those of the trainer. They do not replace the rules for firearms that
  an instructor teaches.
- **Class** (D-154, D-165). The card says that the instructor gives the beep in class and that the phone gives it at home.
- **Words.** The commands come from `js/command.js`. Each name in `<b>` and each name in capitals must be on a screen of the trainer.
  `tests/browser/names.test.js` checks this for the card and for `docs/CLASS_USE.md`.
- **Paper.** The card is 186 mm wide and at most 252 mm high, so it fits on A4 and on US Letter with margins of 10 mm. The letters are
  10 pt. The height also holds with letters 8% larger (D-178).
- **Gray print.** Each command has an icon, and the name of its color stands beside it. The two alarms have an outline and no filled
  background. The colors are printed also when the background graphics are off in the print window (`print-color-adjust`). This was
  checked in Chromium only.
- **Address.** `js/address.js` gives the code and the address, as on the sign `join`. From the disk or from localhost the card has no code
  and shows the warning.
- **Screen.** The card shows as a white sheet, and on a narrow screen in one column.
