# Using the Trainer in Class

## Before class
- Tell students what it is: A dry, phone-only teaching aid for trigger-finger discipline. Not firearms training; use it with a qualified instructor and never with a real firearm. Provided as is, no warranty (MIT).
- Scan-to-open QR code for the site URL on a slide or handout.
- Check volume on a demo phone: hold **Test sound** on the start screen (also in Settings). iPhones: Silent mode off.
- Have students hold **Test sound** and turn their volume down before starting; the alarms are loud. Do not go down to 0: the
  trainer then shows DEMO: NO ALARMS.
- Pick starting thresholds in Settings on your demo phone and tell students the same numbers if they need tuning.
- For a quick looser or stricter class setting, use Settings → Movement alarm → **Overall sensitivity**: Low, Default and High set the rotation, linear and max-drift sliders to fixed values (Low 32.5 °/s, 1.95 m/s², 6.5°; Default 25 °/s, 1.5 m/s², 5°; High 17.5 °/s, 1.05 m/s², 3.5°). You can fine-tune any of the three sliders afterwards; the drop-down then shows **Custom**.
- A phone keeps only the settings that were changed on it; every other setting follows the current version of the page.
  **Restore defaults** (Settings) removes all changes on that phone; the shots and downrange stay.
- WQ-046: the public page follows the `release` branch; `main` is the development branch. Work merged to `main` reaches
  students only after the owner's phone check and the workflow **release** (`docs/RELEASE.md`).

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

To check the sensors, turn on Settings → "Show sensor readout on the trainer screen": the rate values move when the phone moves.

WQ-040: the shot is a click and a flash. On iPhone the page cannot vibrate. If there is no sound, turn Silent mode off
(it can mute the page on some iOS versions).

WQ-059: a call, Siri or the lock screen can stop the sound of the page. The trainer then shows **TAP FOR SOUND**: tap
anywhere on the screen. An alarm that is still active starts to sound again.

WQ-085: a shot is graded from the start of the trigger pull to the break. A student may settle with the finger on the
trigger; only movement during the pull counts in the grade. The alarms still apply while the finger rests there.

## Drills
- **Ready and move:** finger on the frame, move between "targets" around the room. No alarm should sound.
- **Finger off = freeze:** lift the finger to the trigger only when the phone is still. Any movement → alarm.
  Slow movement counts too: once the muzzle has drifted more than 5° by default (Settings, "Max muzzle drift off the
  frame") from where it pointed when the finger left the frame, the alarm sounds, also on the trigger and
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
  shows how far they are from downrange. Settings shows the angle at any time.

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
  open: for each rep the reaction (beep to first shot), the split (first to second shot) and the grades, then the
  total (first beep to the end), the average and best reaction over the reps with no alarm, early shots, "With
  alarm" (an alarm during a rep, between reps or still sounding at a beep marks the run and that rep; its reaction
  is left out of the average), and the best average reaction of the session among runs with no alarm. **Again**
  starts a new five-rep run; **Change drill** opens the drill list.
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
  more shots there and the finger on the frame the completion tone plays and the results open: for each position the
  time (from the beep or the previous cue to the first shot there: the move plus the settle), the split(s) and
  grades, then the total (beep to the last shot), early shots, "With alarm", and the best total of the session among
  runs with no alarm. **Again** starts a new run; **Change drill** opens the drill list.
- **Transitions** (ten shots, two at each target): set up two or three targets in view, for example left, middle and
  right (left–middle–right–middle–left is a good order; the phone does not know where the targets are, so any order
  works). Start from low ready as in Low Ready: no muzzle-angle check, **Set downrange** not needed. Tap **Start**,
  finger flat on the frame. After a random 2–5 s the start beep sounds: raise and fire two at the first target, then
  swing to the next target **with the finger on the trigger** and fire two there, and so on: five pairs, ten shots.
  This is the only drill that allows movement with the finger on the trigger, and only from the first shot to the
  tenth. Before the first shot (raising from low ready) and after the tenth the normal rules apply: the finger on the
  trigger while moving alarms. Lifting the finger off the trigger mid-string (not onto the frame) is off the frame
  again: moving then alarms as usual. The 180 rule still applies throughout when downrange is set. After the tenth
  shot put the finger back on the frame: the completion tone plays and the results open: first shot (beep to first
  shot), the five pair splits (first to second shot of each pair), the four transitions (last shot of a pair to the
  first shot of the next), the average transition, the total (beep to the tenth shot), the grade of each shot (each
  graded from the start of its pull, so the swing is not counted), early shots, "With
  alarm", and the best total of the session among runs with no alarm. **Again** starts a new run; **Change drill**
  opens the drill list.
- **Bill Drill results:** first shot (beep to first shot), the five splits, total (beep to sixth shot), the grade of each
  shot, early shots (fired before the beep; not timed), "With alarm" if an alarm went off during the run or was
  still sounding at the beep (shots fired during an alarm show as "alarm", not graded), and the best total of the session among runs with no alarm.
  **Again** starts a new run with a new random delay; **Change drill** opens the drill list.
- **Pause**, switching away from the page or holding the phone in portrait cancels the run (no tone). After **Pause**, tap
  **Restart** for a new run. The next run starts once the finger is back on the frame.
- Results last for this session (**Next student**, **New session** or **Reset stats** clears them); nothing is saved.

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
9. After five reps your phone plays the completion tone. Tap **Again** for five more.

To stop between two beeps, tap **Pause** on your phone. This cancels the run. Tap **Restart**: the run starts again at
rep 1 when your finger is on the frame.

Each student phone still sounds its alarms and shows the grade of each shot. It does not measure the reaction time. For that,
students tap **Low Ready** in the drill list and practice alone at home.

## Reading the target
After a Freestyle shot the target shows under the muzzle for 4 s, in place of the button.
- White dot in the green ring: clean press.
- Amber triangle: not clean. The word beside it says **Moved** or **Jerked**, and the arrow and the label give the direction (for example
  "low left"). On the summary, moved shots are amber and jerked shots are red.
- Only valid once the axis check has been done on that phone (Settings → Aim trace axis check).

## Pause
Tap **Pause** near the muzzle with the support hand. On an Android phone, Back does the same.

| Button | What it does |
|---|---|
| **Resume** | Goes on. Only in Freestyle, because a pause cancels the run of a drill |
| **Restart** | Starts the drill again. The shots of the session stay. In Freestyle it sets the shots to 0 |
| **Change drill** | Opens the drill list. Tap a drill to start it. The shots and downrange stay |
| **Finish** | Shows the session summary |
| **Next student** | Clears the shots and downrange and returns to the start screen. The drill and the shooting hand stay |
| **How it works**, **Settings** | Open and return to Pause |

## End of the session
- **Pause → Finish** shows the session summary: time, shots, shots fired during an alarm, how many were clean /
  moved / jerked, average and steadiest movement during the press, most common miss direction, movement alarms
  and 180 violations. Shots fired during an alarm count in the total and on the plot, but the clean / moved /
  jerked figures and the movement figures cover only the shots fired with no alarm. Students can show it to you
  or screenshot it; nothing is saved.
- **Keep training** goes back with the stats kept. **New session** clears them and downrange, and returns
  to the start screen: use it when you hand the phone to the next student. **Pause → Next student** does the same without the summary.

## Checking the shot vibration (Android, WQ-023)
Turn on Settings → "Show sensor readout on the trainer screen". The readout has a line
`vib: <result> (pattern <ms>)` for the last time the page asked the phone to vibrate (a shot asks for
pattern `45`; alarms and trigger reset ask for longer ones, so read it straight after a shot):
- `vib: true` — Chrome accepted the request. If nothing was felt, the phone's own settings muted it
  (touch/haptic vibration off, Do not disturb, battery saver).
- `vib: false` — Chrome refused it (typically no user activation yet, fullscreen, or page not focused).
- `vib: n/a` — the browser has no vibration (all iPhones; expected).
- `vib: threw` — the call raised an error. `vib: -` — the page has not asked to vibrate yet.

## Shot flash (WQ-044)
Each shot flashes the whole screen white. For a student who is sensitive to flashing light, turn it off in
Settings → Other → **Shot flash**: the trigger is then outlined briefly instead, and the shot sound stays. The flash is
also replaced automatically when the phone's "reduce motion" accessibility setting is on.

WQ-056: new students can tap **How it works** on the start screen or on **Pause**: eight short pictures of the rules, with **Hold to hear** for the OK tone, the alarm, the shot and the 180 wail, and **Start** at the end (**Done** during training).
