# Using the Trainer in Class

## Before class
- Tell students what it is: A dry, phone-only teaching aid for trigger-finger discipline. Not firearms training; use it with a qualified instructor and never with a real firearm. Provided as is, no warranty (MIT).
- Open the **Instructor page** on the laptop for the projector: on the start screen of the trainer tap **About**, then **Instructor page**. See
  "Signs for the projector" below.
- Check volume on a demo phone: hold **Test sound** on the start screen (also in Settings). iPhones: Silent mode off.
- Have students hold **Test sound** and turn their volume down before starting; the alarms are loud. Do not go down to 0: the
  trainer then shows DEMO: NO ALARMS.
- **Settings** has four settings for the student: **Shooting hand**, **Volume**, **Movement alarm sensitivity** and **Screen flash on
  each shot**. Everything else is for you, on **Advanced**.
- For a looser or stricter class, use **Settings → Movement alarm sensitivity**. **Low** lets the phone move more before the alarm sounds, and **High** lets it move less. They set the first three sliders of **Advanced → Alarm limits** to fixed values (Low 32.5 °/s, 1.95 m/s², 6.5°; Default 25 °/s, 1.5 m/s², 5°; High 17.5 °/s, 1.05 m/s², 3.5°). When you move one of these sliders, Settings shows **Custom**.
- For a tighter 180 rule, use **Settings → Advanced → 180 rule → Limit**. Try your values on a demo phone and tell the students the same
  numbers.
- To help one student, open **Settings** and look at the title bar. "Changed in Advanced" means that this phone does not have the normal
  settings. **Advanced → Restore defaults** brings them back; it asks first.
- A phone keeps only the settings that were changed on it; every other setting follows the current version of the page.
  **Restore defaults** removes all changes on that phone, also the hand and the volume; the shots and downrange stay.
- WQ-046: the public page follows the `release` branch; `main` is the development branch. Work merged to `main` reaches
  students only after the owner's phone check and the workflow **release** (`docs/RELEASE.md`).

## Signs for the projector
The Instructor page shows a QR code and one large sign for each drill. It uses the words of the trainer and makes no sound.

1. Open the page before class, while the laptop has a connection. After that it needs none. Set the browser to full screen (F11 on Windows).
2. Show **Start the trainer**. Students scan the QR code and follow the five steps. Scan it yourself from the back of the room first.
3. Go to the next sign with Page Down, an arrow key or a presenter remote. Esc shows the overview.

| Sign | Use |
|---|---|
| **Start the trainer** | QR code, address and the first five steps |
| **Freestyle** | The five commands that every student needs first |
| **Low Ready**, **Bill Drill** | The whole room. The students stay in Freestyle, and your phone gives the beep |
| **Box Drill**, **Transitions** | One student at a time, with the drill on the phone of that student |
| **Back to Freestyle** | For a phone that is in another drill |

If the page says "Students cannot use this address", it was opened from a file on the laptop. Open it from the public address.

## Student setup (about 1 minute)
1. Open the link, tap **Left hand** or **Right hand**, then **Start**. iPhone: tap **Allow** for motion access. Android shows no prompt. If the page
   shows "Motion access is off", follow its steps.
2. Turn the phone sideways. If the screen does not turn, switch off
   rotation lock (the page shows how).
3. Hold the phone so the screen faces your trigger finger. The muzzle end, with **Pause** on it, points at the targets.
4. **Point the muzzle downrange and tap Set downrange** (under the muzzle). Until then the 180
   check is off. To set it again, hold the button for a second until it reads "Set again". If the page goes to the
   background, set it again. Low Ready and Transitions do not show the button.
5. Lay the index finger flat on the dashed strip. It turns green and plays the OK tone.

## What the trainer says
The trainer always shows one command in large letters at the top. The student does what it says.

| Command | Meaning |
|---|---|
| **FINGER ON THE FRAME** | Lay the index finger flat on the frame strip. In red: the alarm sounds until the finger is there |
| **SAFE TO MOVE** | The finger is on the frame. The student may move |
| **HOLD STILL** | The finger is off the frame. Do not move the phone |
| **PRESS STRAIGHT BACK** | The finger is on the trigger |
| **POINT DOWNRANGE** | 180 alarm. Turn the muzzle back, with the finger on the frame |
| **LIFT EXTRA FINGER** | A second finger lies on the frame or on the trigger |
| **TAP FOR SOUND** | The sound is off. Tap anywhere |
| **DEMO: NO ALARMS** | The alarms cannot work. Tap **No motion data** under the muzzle for the fix |

To help one student, read the command first, then the text under the muzzle.

- **Lift your finger. Then lay it on the frame**: the finger slid from the trigger to the frame. It counts only after a lift.
- **The volume is 0**: the student set the volume in the page to 0, so no alarm can sound. Tap **Pause → Settings** and raise it.

## No motion access
Without motion data the alarms cannot work. The page then shows the steps for that phone. They come at once when motion access
is refused, 2 seconds after **Start** when no data arrives, and 5 seconds after the data stops.

- **iPhone**: close Safari completely, open the link or scan the QR code again, tap **Start**, then **Allow**. The iPhone can keep a
  refusal until Safari is closed, so a new tab may not be enough.
- **Android**: tap **⋮**, then **Site controls**, **Permissions**, and allow **Motion sensors**. Tap **Reload** on the page. Vanadium
  on GrapheneOS blocks them by default; there also check Settings → Apps → the browser → Permissions → **Sensors**. Other
  privacy browsers (Brave, Cromite, DuckDuckGo) may block them too; stock Chrome and Samsung Internet allow them by default.
- When the data comes, the page says **Motion data is here**. Tap **Train**.
- **Go on without alarms** shows the trainer as a demo, for example on a laptop. **No motion data** under the muzzle and on
  **Pause** leads back to the steps.

WQ-062: without rotation data the trainer never shows SAFE TO MOVE. It shows **DEMO: NO ALARMS** in amber, and shots are
**Not graded**. If the page says **No rotation data**, the phone may have no gyroscope: use another phone.

WQ-061: the finger goes on the frame first. If a student touches the trigger first after **Start** or a pause, the alarm
sounds until the finger is flat on the frame, and the shot does not count.

To check the sensors, open Settings → **Advanced** → **Sensors**: the values move when the phone moves. **Values on the trainer** shows
them during the training too.

WQ-040: the shot is a click and a flash. On iPhone the page cannot vibrate. If there is no sound, turn Silent mode off
(it can mute the page on some iOS versions).

WQ-059: a call, Siri or the lock screen can stop the sound of the page. The trainer then shows **TAP FOR SOUND**: tap
anywhere on the screen. An alarm that is still active starts to sound again.

WQ-085: a shot is graded from the start of the trigger pull to the break. A student may settle with the finger on the
trigger; only movement during the pull counts in the grade. The alarms still apply while the finger rests there.

## Drills
- **Ready and move:** finger on the frame, move between "targets" around the room. No alarm should sound.
- **Finger off = freeze:** lift the finger to the trigger only when the phone is still. Any movement → alarm.
  Slow movement counts too: once the muzzle has drifted more than 5° by default (**Advanced → Alarm limits → Muzzle
  drift**) from where it pointed when the finger left the frame, the alarm sounds, also on the trigger and
  during a press. Twisting the phone about the barrel axis does not count. Finger back on the frame clears it.
- **Press, don't slap:** slow rearward press; watch the blue trace and the shot dot. Green ring = clean.
- **Reset and follow-up:** after a shot, let the trigger forward until it re-arms, press again.
- **Back to the frame:** after every string, finger flat on the frame → OK tone before moving.
- **One finger at a time:** only the finger that touched first counts; a second finger on the frame or the trigger is
  ignored until it is lifted, so the same finger must leave the frame to reach the trigger.
- **Finger on the trigger is not a rest:** resting the fingertip on the trigger and moving alarms, and so does
  moving during a press. One short jerk during the press is graded, not alarmed; anything longer, or
  several wobbles adding up to more than about a third of a second (300 ms by default), alarms. A jerk
  that moves the muzzle more than the drift limit (5° by default) alarms as well.
- **180:** turn and move freely with the finger on the frame. Past 90° from downrange a lower "wail" alarm
  sounds even with the finger on the frame. During the alarm the text under the muzzle
  shows how far they are from downrange. **Settings → Advanced → 180 rule** shows the angle at any time.

## Timed drills (Bill Drill, Low Ready, Box Drill, Transitions)
The drill card on the start screen (**Change drill**, above **Start**) opens the drill list. **Freestyle** is the trainer
described above, with no timer. Tap a drill to start it at once. Tap **How** beside it to see its three steps first. The
phone remembers the drill, and **Start** on the start screen starts it again.
To change the drill during training, tap **Pause → Change drill** and then the drill.
All Freestyle rules stay on during a drill: movement alarm, drift limit and 180 rule, except the Transitions window
(D-111: from the first shot to the tenth, movement with the finger on the trigger does not alarm).
- **Bill Drill:** tap **Start**, finger flat on the frame. After a random 1–4 s the start beep sounds (a high
  shot-timer beep; it only plays with the finger on the frame). Fire six shots as fast as the phone stays still,
  with a full trigger reset each time, then put the finger back on the frame: the completion tone plays and the
  results open.
- **Low Ready** (five reps): competition-style low ready — the muzzle stays pointed downrange and the gun is
  lowered, so there is no muzzle-angle check and **Set downrange** is not needed (the 180 rule still works if it is
  set). Tap **Start**, finger flat on the frame. After a random 2–5 s the start beep sounds: raise and fire two, then
  put the finger back on the frame. Keep it there: 750 ms later three short beeps mean "back to low ready" (lifting
  the finger before then restarts the wait; with only one shot fired there are no beeps, fire again). 2–5 s after
  the three beeps the next rep's start beep sounds. After rep 5 the completion tone plays instead and the results
  open. The time beside the verdict is the average reaction, from the beep to the first shot. Each rep shows its reaction
  and its split (first to second shot). An alarm during a rep, between reps or still sounding at a beep marks that rep,
  and its reaction is left out of the average.
  At home a student runs this drill alone, with the beeps of their own phone. For a whole room, see "Low Ready with the
  whole class" below.
- **Box Drill** (five positions, student-paced movement): mark four spots on the floor, for example the corners of a
  2–3 m square, numbered 1 to 4 going round clockwise from spot 1 at the lower left (facing downrange, the near spot
  on the left). Every position faces downrange: the student walks sideways, forwards or
  backwards, never turns the muzzle off the range, and keeps the finger flat on the frame while walking (touching the
  trigger while walking alarms). Tap **Start** at spot 1, finger on the frame. After a random 1–4 s the start beep
  sounds: fire two or more, then put the finger back on the frame. Three short beeps (just after the OK tone) mean
  "move to the next spot". The phone cannot see the walk: the cue comes when the finger is back on the frame after two
  or more shots, so with only one shot there are no beeps, fire again. Spots 2, 3, 4, then back at spot 1: after two or
  more shots there and the finger on the frame the completion tone plays and the results open. The time beside the
  verdict is the total, from the beep to the last shot. Each spot shows its time (from the beep or the previous cue to the
  first shot there: the move plus the settle) and its split.
- **Transitions** (ten shots, two at each target): set up two or three targets in view, for example left, middle and
  right (left–middle–right–middle–left is a good order; the phone does not know where the targets are, so any order
  works). Start from low ready as in Low Ready: no muzzle-angle check, **Set downrange** not needed. Tap **Start**,
  finger flat on the frame. After a random 2–5 s the start beep sounds: raise and fire two at the first target, then
  swing to the next target **with the finger on the trigger** and fire two there, and so on: five pairs, ten shots.
  This is the only drill that allows movement with the finger on the trigger, and only from the first shot to the
  tenth. Before the first shot (raising from low ready) and after the tenth the normal rules apply: the finger on the
  trigger while moving alarms. Lifting the finger off the trigger mid-string (not onto the frame) is off the frame
  again: moving then alarms as usual. The 180 rule still applies throughout when downrange is set. After the tenth
  shot put the finger back on the frame: the completion tone plays and the results open. The time beside the
  verdict is the total, from the beep to the tenth shot. Each pair shows its split and, after "next", the time to the first
  shot of the next pair. Each shot is graded from the start of its pull, so the swing is not counted.
- **Pause**, switching away from the page or holding the phone in portrait cancels the run (no tone). After **Pause**, tap
  **Restart** for a new run. The next run starts once the finger is back on the frame.
- Results last for this session; nothing is saved. **Next student**, **Restart** in Freestyle, and **Settings → Advanced → Trigger →
  Set shots and target to 0** clear them.

### Results of a drill
- The large line is the verdict: how many shots were clean, or the number of alarms when an alarm went off.
- The line below it is the one thing to work on next. An alarm comes first, then a shot before the beep, then the misses.
  Speed comes only when every shot was clean. The tip for an alarm fits its cause: the finger was off the frame, the phone moved during
  the press, the muzzle turned too far, or the finger left the trigger in a swing of Transitions.
- Each shot, rep, spot or pair has its own box. A green check mark is clean. Amber with an arrow is a miss and its direction.
  Red is an alarm.
- **Details** shows the other figures: splits, averages, the best run of the session, the number of shots of each grade and the
  shots before the beep. Shots fired during an alarm have no grade.
- **Restart** starts the drill again with a new random delay. **Change drill** opens the drill list. **Finish** shows the
  whole session.

## Low Ready with the whole class
One phone gives every beep: the phone of the instructor. The student phones stay in **Freestyle** and give no start beep.

1. Tell the students to turn their volume low and to tap **Change drill → Freestyle** on the start screen. This starts the trainer.
2. Check that no student phone shows the name Low Ready under the muzzle. A phone in Low Ready gives beeps of its own, and
   they confuse the room.
3. Turn the volume of your phone up. In a large room, connect a speaker.
4. Tell the students to lay the finger flat on the frame and to hold low ready.
5. Tap **Change drill → Low Ready** on your phone. Keep your finger off the frame until the room is quiet. No beep sounds before your finger is
   on the frame.
6. Put your finger flat on the frame. The start beep sounds 2–5 s later.
7. On the beep, everybody raises the phone, fires two and puts the finger back on the frame. Do the same on your phone,
   because it waits for your two shots.
8. On the three short beeps, everybody goes back to low ready. The next start beep follows 2–5 s later. If the room is
   not ready, take your finger off the frame and hold the phone still. The beep then waits, and it can sound directly after
   you put the finger back.
9. After five reps your phone plays the completion tone. Tap **Restart** for five more.

To stop between two beeps, tap **Pause** on your phone. This cancels the run. Tap **Restart**: the run starts again at
rep 1 when your finger is on the frame.

Each student phone still sounds its alarms and shows the grade of each shot. It does not measure the reaction time. For that,
students tap **Low Ready** in the drill list and practice alone at home.

### Bill Drill with the whole class
1. The students stay in **Freestyle**, as above.
2. Tap **Change drill → Bill Drill** on your phone. Put your finger flat on the frame when the room is quiet. The start beep sounds 1–4 s later.
3. On the beep, everybody fires six and puts the finger back on the frame. Do the same on your phone, because it waits for your six shots.
4. Your phone shows your results. Tap **Restart** for the next beep.

## Reading the target
After a Freestyle shot the target shows under the muzzle for 4 s, in place of the button.
- White dot in the green ring: clean press.
- Amber triangle: not clean. The word beside it says **Moved** or **Jerked**, and the arrow and the label give the direction (for example
  "low left"). The target on **Finished** uses the same signs.
- Only valid once the axis check has been done on that phone (Settings → **Advanced** → **Axis check**).

## Pause
Tap **Pause** near the muzzle with the support hand. On an Android phone, Back does the same.

| Button | What it does |
|---|---|
| **Resume** | Goes on. Only in Freestyle, because a pause cancels the run of a drill |
| **Restart** | Starts the drill again. The shots of the session stay. In Freestyle it sets the shots to 0 |
| **Change drill** | Opens the drill list. Tap a drill to start it. The shots and downrange stay |
| **Finish** | Shows the results of the session |
| **Next student** | Asks for the shooting hand and starts the drill for the next student. See below |
| **How it works**, **Settings** | Open and return to Pause |

### Give the phone to the next student
Three taps start the next student in the same drill.

1. Tap **Pause**, then **Next student**.
2. If the page says that the volume is 0, tap that line. A short tone plays.
3. Give the phone to the student. The student taps **Left hand** or **Right hand**. The trainer starts.
4. Point the muzzle downrange and tap **Set downrange**, as at the first start.

The shots, the alarms, the drill results and downrange of the last student are cleared when a hand is tapped. The drill and all
settings stay, also the volume. **Back** clears nothing. Show the last result, or take a screenshot of it, before you tap a hand.

## End of the session
- **Finish**, on **Pause** and on the results of a drill, shows the session: how many shots were clean, the number of alarms, one
  tip and all the shots on one target. Students can show it to you or take a screenshot. Nothing is saved.
- **Details** shows the time, the shots of each grade, the most common miss, the average movement and the steadiest shot, the
  movement alarms and the 180 alarms, and how often the trigger was touched before the frame. Shots fired during an alarm count as shots, but they have no grade.
- **Resume** (Freestyle) or **Restart** (a drill) goes on with the shots kept. **Next student** asks for the shooting
  hand and starts the same drill from zero: use it when you hand the phone to the next student.

## Checking the shot vibration (Android, WQ-023)
Turn on Settings → **Advanced** → **Sensors** → **Values on the trainer**. The readout has a line
`vib: <result> (pattern <ms>)` for the last time the page asked the phone to vibrate (a shot asks for
pattern `45`; alarms and trigger reset ask for longer ones, so read it straight after a shot):
- `vib: true` — Chrome accepted the request. If nothing was felt, the phone's own settings muted it
  (touch/haptic vibration off, Do not disturb, battery saver).
- `vib: false` — Chrome refused it (typically no user activation yet, fullscreen, or page not focused).
- `vib: n/a` — the browser has no vibration (all iPhones; expected).
- `vib: threw` — the call raised an error. `vib: -` — the page has not asked to vibrate yet.

## Shot flash (WQ-044)
Each shot flashes the whole screen white. For a student who is sensitive to flashing light, turn it off in
Settings → **Screen flash on each shot**: the trigger is then outlined briefly instead, and the shot sound stays. The flash is
also replaced automatically when the phone's "reduce motion" accessibility setting is on.

## How it works
New students can tap **How it works** on the start screen or on **Pause**. Eight pictures show the hold, the finger on the frame, the
alarm, the press, the target, Set downrange, **Pause** and the start. They use the words of the trainer and are mirrored for the left
hand. **Hold to hear** plays the OK tone, the alarm, the shot and the 180 alarm. The last step has **Start**, or **Done** during
training. To correct the hold of a student, show step 1: the screen faces the trigger finger, not the eyes.
