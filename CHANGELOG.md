# Changelog

All notable changes to the Trigger Discipline Trainer, newest first. Each section is one release of the page. Its number is
the `Version x.y.z` line on About, and the tag `vX.Y.Z`. Sections up to 0.20.0 carry the version
of the engine instead, which Settings → Advanced → Sensors shows beside the release number. 0.19.0 and 0.20.0 were versions of the engine
only and were not public. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [1.1.0] - 2026-12-26

### Changed
- The finger can slide from the trigger back onto the frame. You do not have to lift it first. This also stops an alarm, and the finger can
  slide to the trigger again for the next shot.
- When the finger stops at the lower edge of the frame, it still counts as on the trigger, because a finger that presses can touch that edge.
  The text then says "Slide your finger higher, onto the frame."

## [1.0.0] - 2026-12-25

This release also contains the changes of 0.19.0 and 0.20.0 below, which were not public before.

### Added
- About and Settings show one version number for the whole page. A recording holds it too.
- When a part of the page does not load, a message with a **Reload** button appears. **Start** is off until the page is
  complete.
- The start screen says when a new version is ready on the phone.
- **About** on the start screen holds the full disclaimer, the privacy line, the version number and the links to Ko-fi and to the
  source on GitHub.
- Choose **Left hand** or **Right hand** on the start screen. The screen is then mirrored at once.
- **No motion data** under the muzzle when no motion sample arrives after Start (iPhone **Don't Allow**, laptop, plain
  HTTP). A tap on it opens the fix for the phone. The trainer shows DEMO: NO ALARMS meanwhile.
- Home-screen icons for iPhone and Android (PNG renders of the SVG icon, including a maskable one).
- Offline use: after the first load the page opens with no connection (a service worker caches the site's own
  files; Settings → Advanced → Sensors shows "offline ready").
- Box Drill: the picture on its page starts at the lower-left spot (spot 1, nearest you on the left, then clockwise);
  the class notes say so too.
- Accessibility: a **Screen flash on each shot** switch in Settings, the flash replaced by a brief trigger outline when
  it is off or the phone asks for reduced motion, dialog and live-region labels, and higher-contrast alarm and
  trigger pills.
- For contributors: CHANGELOG, CONTRIBUTING, code of conduct, security note, bug-report template, the replay suite
  in GitHub Actions on every push and pull request, `docs/ARCHITECTURE.md`, README screenshots and a browser
  support / known limitations section.
- Start screen: a **How it works** button opens a guide with eight pictures: the hold, the finger on the frame, the alarm, the
  press, the target, **Set downrange**, **Pause** and the start. The pictures show the trainer in its own words, mirrored for the
  left hand. **Hold to hear** plays each sound. **Start** on the last step starts the trainer. It never opens by itself.
- The Back key or gesture of Android closes the open screen. During training it opens **Pause**. On a computer, Escape does
  the same.
- **Pause** has its own screen: **Resume**, **Restart**, **Change drill**, **Finish**, **Next student**, **How it works** and
  **Settings**. A drill starts again in two taps, and another drill starts in three. The shots and downrange stay.
- **Next student** asks for the shooting hand and starts the same drill at once: three taps from the trainer. The shots, the alarms, the
  results and downrange of the last student are cleared; the drill and the settings stay. The page says when the volume is 0, with a
  button for sound, and when a recording is not saved.
- Each drill has a page with three steps, in the words of the trainer. Tap **How** in the drill list.
- **Instructor page** for a projector in class: a QR code to the trainer, and one large sign for each drill in the words of the trainer. Open it
  from **About**. A presenter remote changes the signs.
- **Student card**: one page to print for each student, on A4 or US Letter. It has the QR code, four rules, the commands with their colors and
  sounds, the way to pause, restart and change drill, and the drills for practice at home. Open it from **Instructor page**.
- The class notes are now a guide for the instructor. It starts with a table: what the student says or sees, and what to do.

### Changed
- Settings has four settings for the student: **Shooting hand**, **Volume**, **Movement alarm sensitivity** and **Screen flash on each
  shot**. All other settings, the axis check and the recorder are on **Advanced**. Saved settings stay as they are, and Settings says
  when something on Advanced is changed.
- **Restore defaults** asks before it changes something.
- New start screen. **Start**, the drill, the shooting hand, the volume and **Test sound** all show without scrolling, sideways and
  upright. Tap the drill to change it.
- A tap on a drill in the drill list starts it at once. **Choose** and **Cancel** are gone. **Change drill** on the results
  opens this list, and the session goes on.
- **Finish** moved from Settings to **Pause**. The button that closes Settings now reads **Done** and returns to the screen
  that opened it.
- Android: **Resume** and **Restart** turn full screen on again. Leaving full screen during training opens **Pause**.
- New trainer screen. One command in large letters says what to do now, for example SAFE TO MOVE, HOLD STILL or POINT DOWNRANGE.
  The text under the muzzle gives the reason, the number of shots or the result of the last shot. During an alarm the whole
  screen is red. Two fingers, missing sound and missing motion data have a command of their own.
- **Set downrange**: when downrange is set, hold the button to set it again. A short tap no longer changes it. Low Ready and
  Transitions do not show the button until downrange is set.
- **Set downrange** keeps its instruction, "Point at the targets, then tap", until you have done it, also while SAFE TO MOVE shows.
- The Box Drill says "Then fire two" under MOVE TO SPOT, because no beep comes there. The spots are now numbered 1 to 4 as on the floor.
  Low Ready and Transitions say "Muzzle low" before the first beep.
- The start screen says when the volume in the page is 0.
- When the finger slides from the trigger to the frame, the trainer says to lift it first, because it counts only after a lift.
- With the volume in the page at 0 the trainer shows **DEMO: NO ALARMS** and says why, because no alarm can be heard.
- **Pause** replaces the gear on the trainer. While you record, **REC** with the time takes its place.
- The offline copy is saved when the page opens, not only after **Start**. On a weak connection the page opens from this
  copy after about 2.5 seconds, also when only a part of the page arrives or the server reports an error.
- The trainer is not drawn while another screen covers it, so the phone has less work to do.
- Keyboard and screen reader: an open screen takes the focus, and the controls behind it cannot be reached.
- A drill ends only after a 180 alarm has stopped. After the last shot, point downrange and keep the finger on the frame; the
  completion tone and the results then come. The time of the drill still stops at the last shot, except in Low Ready.
- When motion access is refused, or when motion data stops (2 s after **Start** with none, or 5 s after it stopped), the trainer
  pauses and a page shows the steps for this phone, instead of training on with alarms that cannot work. The page says when the
  data is back. **Go on without alarms** trains as a demo.
- On an iPhone the steps now say to close Safari completely, because it can keep a refusal until then. On Android they name the
  browser's **Motion sensors** setting and have a **Reload** button.
- The page that asks to turn the phone has a picture and the new look.
- New results for the drills and for the session. One large line says how the run went, and one tip says what to work on next. An
  alarm comes before accuracy, and accuracy before speed. The tip for an alarm fits its cause: the finger off the frame, movement during
  the press, the muzzle, the swing of Transitions, or the trigger before the frame. Each shot, rep, spot or pair shows a check mark, the direction in
  which the muzzle moved, or the alarm. **Details** has the other figures.
- The buttons on the results have the names of **Pause**: **Restart**, **Change drill**, **Finish**, **Resume** and **Next
  student**. **Again**, **Keep training** and **New session** are gone. The session results also open from the drill results.

### Fixed
- When the finger leaves the frame during a hard swing, the alarm now sounds also when another finger touches the screen. The
  trainer could show SAFE TO MOVE with no finger on the frame.
- iPhone: the screen stays on during training also when you take more than 5 seconds to answer the question for motion access.
- A quick second tap no longer does something on the screen that has just opened: it cannot set downrange after **Start**, **Resume** or
  **Restart**, start a drill after **Change drill**, or open a link after **Back** or **Done**.
- A damaged saved setting no longer stops **Start**. That setting goes back to its default, and the others stay.
- Settings shows how far the muzzle is from downrange while you turn the phone. The number stood still before.
- **Next student** also clears downrange, so the next student does not start with the direction of the last one.
- **Restore defaults** changes the settings only. The shots, the results and downrange stay.
- A recording ends when you leave the trainer (**Next student**, or **Back** on the page that asks to turn the phone) and is
  kept for **Save last recording**.
- Laptop demo: a mouse button released over a page button no longer leaves a finger on the frame.
- Phones that had saved settings before 2026-10-21 could keep the old trigger travel of 35 px. It is set back to the
  default of 60 px one time. If you chose 35 px yourself, choose it again; it then stays.
- The page that asks to turn the phone now explains how to switch off rotation lock and has a **Back** button. It shows at
  once when **Start** is tapped with the phone upright, and it no longer covers the results, the summary or Settings.
- A finger that stays on the frame while the phone is held upright for more than 3 s is no longer read as a finger on the
  trigger when the phone turns back.
- After **Next student** or **Start recording**, a finger that is already on the frame or the trigger counts at once.
- Every button works while another finger touches the screen, for example **Set downrange** with the index finger on the
  frame, or **Restart** right after a drill. A finger that rests on a button for longer than 0.7 s beside another finger
  does not press it.
- Sound comes back after a call, Siri or the lock screen. While the phone has the sound stopped, the trainer shows
  **TAP FOR SOUND**; any tap brings it back, and an alarm that is still active sounds again.

### Removed
- The **class code** of Low Ready and the **Class cycle** setting. In a real class the beeps of the phones were too far
  apart. Low Ready on one phone works as before. In class, the instructor runs Low Ready on one loud phone and the students
  follow its beeps in Freestyle; the class notes describe the steps. A code or a cycle that is stored on a phone is removed.

## [0.20.0] - 2026-12-22

### Changed
- Every shot is now graded from the start of the trigger pull, in Freestyle and in every drill, as in Transitions. Movement
  while the finger rests on the trigger before the pull, or between two shots, no longer counts in the grade. Movement
  during the pull still does. The alarms are unchanged, so moving too far while the finger rests on the trigger still
  sounds the alarm.
- The pull starts when the trigger has moved 15% of the trigger travel (9 px of 60). The last 0.15 seconds before that count
  too, because the phone reports the finger late. A slapped trigger that moves the muzzle is therefore still **Moved**.
- The line on the target now shows the movement from the start of the pull. The line of the last shot stays until the next
  pull starts.
- A shot is **Not measured** only when rotation data was missing during the pull itself.

## [0.19.0] - 2026-12-22

### Changed
- Touching the trigger before the finger has been on the frame now sounds the alarm at once, even with the phone still.
  This applies after **Start** and after every pause. The alarm stops when the finger is flat on the frame. A shot
  fired before that does not count, has no grade and is not part of a drill.
- The trainer shows **SAFE** only while the phone sends rotation data. A phone without a gyroscope, a phone with blocked
  sensors and a laptop show **DEMO: NO ALARMS** in amber instead.
- A shot fired without rotation data is **Not measured** instead of Clean. It counts as a shot and is left out of the
  grades. The summary shows how many there were.
- **Set downrange** does nothing without rotation data, and the line above it says why.
- When the rotation data stops for more than 1 s, downrange is cleared, also when the phone sends nothing at all. A 180
  alarm then ends with the finger on the frame. Tap **Set downrange** again when the data is back.

### Added
- A phone that sends motion but no rotation is told that it may have no gyroscope.
- A notice under the muzzle and in Settings when a phone seems to report its turns in another axis order, because the
  180 rule may then miss a turn. The setting is not changed by itself.

## [0.18.1] - 2026-10-28

### Changed
- Low Ready with a class code: the shared start beeps come every 8 s (plus the shared random part of up to 3 s)
  instead of every 10 s, so the break between reps is shorter. Settings → Other → **Class cycle** still changes it;
  every phone in the room must use the same value.

## [0.18.0] - 2026-10-27

### Added
- Low Ready for a whole class: enter a **class code** when choosing Low Ready (everyone in the room types the same
  one) and the start beeps of every phone sound at the same moment, with no connection between the phones. Put the
  finger on the frame right after a beep and you join the next one; a phone whose finger is not on the frame when a
  beep is due stays silent and waits for the next. Leave the code empty to train alone as before. Settings → Other →
  **Class cycle** sets the time between beeps (10 s to start).
- The drill line counts down to the next shared beep; the results of a class run name the code.

## [0.17.0] - 2026-10-25

### Changed
- Only one finger controls the trainer at a time. A second finger laid on the frame strip or the trigger while
  another finger controls is ignored until it is lifted, so it no longer keeps the phone "safe" when the first
  finger comes off the frame.

## [0.16.0] - 2026-10-25

### Added
- **Transitions** drill (fifth in the Drill picker): start from low ready, one start beep, then ten shots in five
  pairs at two or three targets. From the first shot to the tenth the phone may move with the finger on the
  trigger; the 180 rule stays on, and before the first and after the tenth shot the normal rules apply.
- Results show the first shot, the five pair splits, the four transitions, the average transition and the total.

## [0.15.0] - 2026-10-25

### Added
- **Box Drill**: five positions round four marked spots, finishing back at spot 1. Fire two or more shots at each
  spot, put the finger back on the frame for the three-beep move cue, then walk to the next spot with the finger
  on the frame.
- Results show each position's time and splits and the total from the beep to the last shot.

## [0.14.0] - 2026-10-25

### Added
- **Low Ready** drill: five reps of two shots from low ready. Each rep starts with a beep; with the finger back on
  the frame, a three-beep cue (back to low ready) follows, then the next beep 2 to 5 seconds later.
- Results show each rep's reaction and split, plus the average and best reaction.

## [0.13.0] - 2026-10-25

### Added
- **Drill picker** on the start screen. **Freestyle** is the default and works as before; timed drills sit
  beside it. All the usual rules stay on during a drill.
- **Bill Drill**: finger on the frame, a random 1 to 4 seconds later the start beep, six shots, then the finger
  back on the frame gives a completion tone and the results (first shot, splits, total). Results last for the
  session only.
- Opening Settings or the summary during a drill cancels the run.

## [0.12.6 and before]

Everything before the drill work (0.12.6 and earlier), collapsed. In the order it was built:
- The base trainer: finger on the frame is safe, off the frame plus movement sounds the alarm, the trigger gives a
  shot click and flash, and the 180 rule alarms when the muzzle points more than 90 degrees from downrange.
- Settings panel, shot grading on a mini target, session summary, handedness mirror, and the test-data recorder.
- The gyro axis order defaults to x/y/z on every phone; the 180 orientation bridges short gaps in the motion data.
- The max-drift alarm (5 degrees off the frame, also during a trigger press), the 3 second portrait hold before
  pausing, a 300 ms jerk allowance, and settings stored only when changed from the default.
- Trigger and frame layout rework (60 px pull), and the shot summary leaving out shots fired during an alarm.

Between 0.12.3 and 0.13.0 the engine went through 0.12.4 to 0.12.6, which are small layout and settings steps
(trigger zone reaching the guard front, and the Low / Default / High **Overall sensitivity** drop-down in
Settings); they are not listed separately.
