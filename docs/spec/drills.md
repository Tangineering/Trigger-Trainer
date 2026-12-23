# Drills

The start screen offers Freestyle and four timed drills (D-93, D-94, D-97, D-98). Freestyle is the default and has no
timer. The rules of `behavior.md` stay in force during a drill, with one exception in Transitions (section 5).

The drill list shows the drills in the order Freestyle, Low Ready, Box Drill, Bill Drill, Transitions.

## 1. Rules that all timed drills share

- **Standby.** The run waits for the finger on the frame. At the first armed tick with the finger on the frame, a random
  delay starts.
- **Start beep.** The beep sounds when the delay has passed and the finger has been on the frame for at least
  `K.DRILL_BEEP_HOLD_MS` (350 ms). It therefore never overlaps the OK tone (D-104). When the finger is off the frame at
  the due time, the beep waits for the finger.
- **Early shot.** A shot in standby counts in the session and as `early` in the run. It is not timed (D-98 d). A shot
  before the finger was on the frame does not count at all (D-149).
- **Cancel.** A run is active when it is live, when it is finishing, or when the delay in standby has started (D-102).
  A pause cancels an active run, emits `drillCancel` and returns to a new standby. Reps that are complete are lost
  (D-107).
- **Alarm.** An alarm does not stop the run. Each alarm episode between the start beep and the end counts once. A
  movement alarm that changes to a 180 alarm is one episode. An alarm that already sounds at the beep also counts.
- **End.** The completion tone sounds and the results open. Results last for the session only.
- **End during a 180 alarm.** No run ends while a 180 alarm sounds (D-153). The finger on the frame is then not enough; the
  muzzle must also point downrange again. The run stays in the phase `finishing` until the alarm has cleared. A pause in that
  time cancels the run. The rule does not hold back a three-beep cue before the last rep (D-171).
- **Shot marks.** A shot during an alarm has no grade in the results. Its mark shows the alarm (D-45, D-99).
- **Grades.** Each shot is graded from the start of its pull ("Shot grading" in `behavior.md`, D-152). A shot without
  rotation data has the grade "Not measured".

## 2. Bill Drill

The random delay is 1–4 s. The student fires six shots after the beep, and the timer stops at the sixth. When the
finger returns to the frame, the run ends. The results show the first shot, the splits, the total and the grades.

## 3. Low Ready

Low Ready (D-96) follows the competition style: the muzzle stays downrange and the gun is lowered. The drill does not
check the muzzle angle and does not need **Set downrange**. It has five reps:

1. The start beep sounds 2–5 s after the finger is on the frame.
2. The student raises the phone, fires at least two shots and returns the finger to the frame.
3. The three-beep cue sounds after 750 ms with the finger on the frame. The time restarts when the finger leaves the
   frame before the cue. The student returns to low ready.
4. The next start beep follows 2–5 s after the cue, with the finger on the frame.

After rep 5 the completion tone replaces the cue. After a 180 alarm, the 750 ms of rep 5 start when the alarm has cleared. Further shots before the cue belong to the same rep.

## 4. Box Drill

Box Drill (D-95) trains movement. The student marks four spots, starts at spot 1, goes round, and finishes at spot 1.
The run therefore has five shooting positions.

1. The start beep sounds after a random delay of 1–4 s.
2. The student fires two or more shots at the spot and returns the finger to the frame.
3. The three-beep move cue sounds at once. The student walks to the next spot with the finger on the frame, at any pace.
4. The student repeats steps 2 and 3 without a new start beep.

After position 5 the completion tone replaces the cue. After only one shot, a finger on the frame gives no cue; the
student must fire again (D-98 b). The diagram places spot `1·5` at the lower left and continues clockwise, with
downrange at the top (D-132, D-133).

## 5. Transitions

Transitions (D-111, D-112) starts like rep 1 of Low Ready, with a start beep after 2–5 s. It does not check the muzzle
angle and does not need **Set downrange**. The student then fires ten shots in five pairs at two or three targets. The
timer stops at the tenth shot. When the finger returns to the frame, the run ends.

**Free window.** From the first shot to the tenth, the movement alarm is suspended while a trigger touch exists. The
rate test, the press test and the drift test are all suspended. The 180 rule stays on (D-112 e). Before the first shot
and after the tenth, the normal rules apply. An alarm that started before the window continues (D-112 h). No other
limit protects the muzzle inside the window, and a finger that lifts during a swing gets no extra grace (D-119).

**Drift reference.** The engine takes `st.qOff` again in three cases, so that a swing already made does not alarm at the
next tick (D-112 f, g):

- when the trigger touch ends inside the window
- at the tenth shot, which also resets the movement time of the press (`st.trig.moveMs`)
- when `startDrill` or `cancelDrill` replaces or drops a run inside the window (`closeWindow()`)

**Grading.** Each shot is graded from the start of its pull, as in every drill ("Shot grading" in `behavior.md`). As a
result, neither a trigger reset held between two targets nor an aborted press adds the swing to the grade.

## 6. Definitions and phases

`DRILL_DEFS` in `engine/drills.js` holds one definition for each timed drill.

| Key | `delayMs` | Shots or reps | Other keys |
|---|---|---|---|
| `bill` | 1000–4000 | `shots: 6` | — |
| `transitions` | 2000–5000 | `shots: 10` | `pairShots: 2`, `onTriggerFree: true` |
| `lowready` | 2000–5000 | `reps: 5`, `shotsPerRep: 2` | `cueHoldMs: 750`, `cue: 'lowready'`, `next: 'standby'`, `shareable: true` |
| `box` | 1000–4000 | `reps: 5`, `shotsPerRep: 2` | `cueHoldMs: 0`, `cue: 'move'`, `next: 'live'` |

A definition with `shots` is a single timed string (`timedString`). A definition with `reps` is a per-rep drill
(`repetitions`). All definitions carry
`ready: true`. `startDrill` rejects a definition with `ready: false`. No drill uses this path now.

The phases of a run are:

- **Single string:** `standby → live → finishing → ended`. The phase changes to `finishing` at the last shot.
- **Per-rep:** `live → finishing` repeats for each rep. After the cue, Low Ready returns to `standby`. Box Drill makes
  the next position live at once. The run changes to `ended` after the last rep.

`drills.tick(t)` advances the phases at the end of the engine's `tick()`. `drills.shot()` receives each shot from `fire()`.
In Box Drill, the cue comes in the first tick with the finger on the frame, after the `ok` event and at the same time `t`.

**Steps.** `status()` tells the page what the student must do now. It returns `null` in Freestyle. Its field `step` is
finer than the phase:

| Step | Phase | Meaning |
|---|---|---|
| `place` | standby | Put the finger on the frame; the delay has not started |
| `wait` | standby | Wait for the start beep |
| `go` | live | Fire the first shot of the rep |
| `move` | live | Box Drill after a cue: walk to the spot `rep`. The step becomes `go` when the finger leaves the frame |
| `again` | live | Fire again |
| `target` | live | Transitions: the pair is complete; go on to target number `target` |
| `frame` | finishing | Return the finger to the frame; also while a 180 alarm holds back the end |
| `keep` | finishing | Low Ready: keep the finger on the frame until the cue |
| `done` | ended | The run has ended |

The other fields are `drill`, `phase`, `result`, `early`, `rep`, `reps`, `repsDone`, `shots`, `need`, `target`, `cueT` and
`beepAt`. `cueT` is the time of the last three-beep cue. It is not part of `st.drill`.

## 7. Engine data

`startDrill(t, id, seed)` returns `false` and changes nothing for an unknown id. Otherwise it cancels an active
run and creates `st.drill`. `cancelDrill(t)` sets `st.drill` to `null`, which is Freestyle. Both emit `drillCancel`
only for an active run. `freshRun(d)` resets a run and keeps its generator, so the seed also decides the delay after a
cancel. `resetStats()` clears `st.drillRuns`.

`mulberry32(seed)` is the random generator (D-98 h). Bill, Transitions and Box draw one delay for each run. Low Ready
draws one delay for each rep.

| Fields of `st.drill` | Meaning |
|---|---|
| `id`, `seed`, `rng`, `phase`, `result` | Identity, generator, phase and result of the run |
| `dueAt`, `beepT` | Time of the next start beep; time of the first start beep |
| `rep`, `reps`, `cur` | Reps started; results of complete reps; the rep in progress `{rep, startT, beepT, shots, early, alarms}` |
| `shots` | Shots of a single string |
| `cueDueAt` | Time of the pending cue; `null` while the finger is off the frame |
| `early`, `alarms` | Counts for the run |
| `earlyPending`, `alarmsPending` | Counts from between two reps, which the next rep receives |
| `alarmCounted`, `alarmInPending` | Flags that prevent a double count of one alarm episode |
| `shared`, `wallOff`, `slot` | Shared run, replay only; see `class-code.md` |

`st.restSinceT` holds the time at which the finger last came onto the frame. `st.drillFree` is true during a tick
inside the free window of Transitions. `drills.free()` calculates it after the trigger state of that tick, and a
pause sets it to false.

**Alarm counts in per-rep drills.** An alarm during a rep counts into that rep and into the run. An alarm that starts
between two reps of Low Ready counts into the run and into the next rep. A 180 alarm can still sound at a beep or at a
move cue. It then marks the next rep or position, without a second count into the run.

### Results

| Drill | Keys of the run result |
|---|---|
| All | `drill`, `seed`, `beepT`, `total`, `early`, `alarms`, `withAlarm`, `endT` |
| Bill, Transitions | `first`, `splits`, `shots` |
| Transitions | `pairSplits` (five), `transitions` (four), `avgTransition` |
| Low Ready | `reps`, `avgReaction`, `bestReaction` |
| Box Drill | `reps` |

- `total` is the time from the first beep to the last shot. In Low Ready it runs to the end of the run.
- `avgReaction` and `bestReaction` cover the reps without an alarm. They are `null` when no such rep exists.
- A shot entry is `{grade, dev, unsafe}`. `dev` is `null` for a shot that was not measured.
- A Low Ready rep is `{rep, beepT, reaction, split, shots, early, alarms, withAlarm}`. `split` is the time between the first
  two shots. It would be `null` in a rep of one shot, which no present drill has.
- A Box Drill position is `{rep, startT, beepT, time, splits, shots, early, alarms, withAlarm}`. `startT` is the beep
  or the previous cue. `time` runs from `startT` to the first shot, so it contains the walk and the settling. `beepT`
  is `null` after position 1.

### Events and recording rows

| Event | Packed form |
|---|---|
| `drillBeep {drill, rep}` | `[t, 'drillBeep', rep]` |
| `drillCue {drill, cue, rep}` | `[t, 'drillCue', cue, rep]`, with cue `'lowready'` or `'move'` |
| `drillEnd {drill, result}` | `[t, 'drillEnd', drill, total]` |
| `drillCancel {drill}` | `[t, 'drillCancel']` |

The row `['r', t, drill, seed]` calls `startDrill`, and `['x', t]` calls `cancelDrill`. Freestyle writes neither row.

## 8. Page

`DRILL_MODES` lists the drills as `{id, name, sub, go, next, lowStart, steps, note}`. The position in the list is the number of the
drill. A step is `[picture, command, sentence]`. The picture is an entry of `stepPics()` (`js/drill-art.js`), which draws the
phone in the state of that command.

**Drill list** (`#drillOv`). It opens from the start screen, from Pause, from the drill results and from Finished. A tap on a drill calls
`runDrill()`: it stores the selection and starts the drill at once. During a session the shots and downrange stay. **Back**
changes nothing. The current drill has a green border and a check mark. The selection `drillSel` is stored under `tdt.drill`.
It is not a setting (D-98 i).

**Drill page** (`#drillPageOv`). **How** opens it. It shows three steps, a note and **Start**. `stepText()` takes the heading of
each step from the commands of the trainer, so that both always use the same words.

**Run.** `beginDrillRun(t)` starts a run with a random seed and writes the `r` row. **Start**, a drill of the
list, **Restart**, the start of a recording and **Next student** all call it. `stopTraining()` serves **Next student**
and, through `leaveToStart()`, **Back** on the rotate page. It cancels the run and writes the
`x` row when a drill existed. **Next student** then starts a new run, and **Back** shows the start screen.

**Sounds.**

| Event | Sound |
|---|---|
| `drillBeep` | `Snd.timerBeep()`: a sustained tone of `S.beepHz` for `S.beepMs` |
| `drillCue` | `Snd.cue3()`: three beeps of 70 ms at 1.76 kHz, 120 ms apart; 0.35 s later in Box Drill, after the OK tone |
| `drillEnd` | `Snd.complete()`: C5–E5–G5–C6; 0.35 s later except in Low Ready, whose end already comes 750 ms after the OK tone |
| `drillCancel` | none |

**Commands** (D-147). The trainer shows the step of `status()` as a command. `js/command.js` holds the texts, and the entry
`go` of a drill in `DRILL_MODES` holds the text of the start beep. The commands for an alarm, for lost sound and for an extra
finger come first; see "Trainer" in `page.md`.

| Step | Command | Tone |
|---|---|---|
| Not armed, or `place` | FINGER ON THE FRAME | grey |
| `wait` | WAIT FOR THE BEEP | green |
| `wait`, in the first 1.2 s after the three beeps of Low Ready | BACK TO LOW READY | green |
| `place` or `wait`, finger off the frame | HOLD STILL, or FINGER ON THE FRAME from the trigger | amber, blue |
| `go` | FIRE SIX (Bill Drill), FIRE TWO OR MORE (Box Drill), RAISE, FIRE TWO (Low Ready, Transitions) | blue |
| `go`, finger on the trigger | PRESS STRAIGHT BACK | blue |
| `again` | PRESS AGAIN | blue |
| `go` or `again`, the finger has slid from the trigger onto the frame strip and stays there (`page.md`) | FINGER ON THE FRAME | blue |
| `target` | NEXT TARGET | blue |
| `frame` | FINGER ON THE FRAME | blue |
| `keep` | KEEP IT THERE | green |
| `move` | MOVE TO SPOT 2, 3, 4, then BACK TO SPOT 1 | green |
| `done` | The commands of Freestyle | |

Before the beep, the panel under the muzzle shows the number and the name of the drill, with the rep or the number of shots.
In Low Ready and Transitions it says "Muzzle low" before the first beep instead (D-191), because a tap on the tile starts the
drill without its page. During the run it shows the number of shots, with the rep, the pair or the spot. The spots read "Spot 1" to
"Spot 4", then "Spot 1, last". Under MOVE TO SPOT 2 the panel says "Then fire two", because no beep comes there. After a cancel by the
rotate page or by a hidden page it says "Cancelled. Start again." until the finger is on the frame, then "Cancelled. New
run." until the beep. A run that starts with **Restart** does not show this text.

**Results.** `showDrillResult()` opens `#drillResOv`, which pauses the engine. "Results" in `page.md` describes the verdict, the
tip and the marks. `runResult()` in `js/verdict.js` also gives the rows of Details:

- Bill Drill: the first shot and the splits. Transitions: the first shot and the average transition; the marks show the
  splits and the transitions.
- Low Ready: the average and the best reaction. Box Drill: the splits of each position with more than two shots.
- Every drill: the total, the best of the session, the shots of each grade, the shots before the beep and the alarms. The
  numbers of shots in an alarm and of shots without motion data show only when they are not 0.
- "Best total this session" is the smallest total of the runs of that drill without an alarm (D-100). Low Ready shows the
  best average reaction instead, because its total depends on the random delays.

The recorder labels are `drill-bill`, `drill-low-ready`, `drill-box` and `drill-transitions`.
