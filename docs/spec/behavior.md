# Trainer behavior

This document describes the rules that apply in Freestyle and, unless `drills.md` states an exception, in every drill.
All of these rules are in `engine/core.js`, and the grade is in `engine/grading.js`. Names in capitals after `K.` are
timing constants in the object `K`. Names after `S.` are settings.

## 1. The rules for the student

- The screen is the side of the handgun. An index finger flat on the frame strip is **safe**, and the phone may move
  freely.
- When the phone moves while the finger is off the frame, an **alarm** sounds. It continues until the finger is back on
  the frame.
- The trigger is near the rear of the screen. A press with the fingertip, pulled rearwards, fires a **shot**. The phone
  must stay steady during the press. The shot signal is a click and a flash, with vibration where the phone supports it.
- When the finger returns to the frame, an **OK tone** sounds and movement is permitted again.
- The finger goes on the frame first. A trigger that is touched before the frame sounds the alarm, and the shot does not
  count.
- After the student sets downrange, a separate alarm sounds when the muzzle points more than 90° from it. This **180
  rule** applies even with the finger on the frame.

## 2. Zones

`ZONES` defines each screen area as fractions of the viewport for a right-handed layout, with the muzzle at x = 1. The
left-handed layout mirrors x. Only two zones respond to touch: `rest`, which is the frame strip, and `trigger`. The
other zones are drawings.

The layout has a wide grip at the rear, a thin slide, and a high frame strip and trigger (D-21). The shot movement
indicator is in the empty area below the muzzle.

`zoneFor(name, vw)` adds a fixed offset of `K.TRIGGER_FWD_PX` (40 px) toward the muzzle. The offset moves the whole
trigger zone, and it moves only the front edge of the guard. The hit test of the engine and the drawing function
`rectFor()` of the page both use `zoneFor()`, so touch and pixels agree (D-72, D-82).

The trigger zone extends forward to the front edge of the trigger guard (`ZONES.trigger.w` = 0.28, D-87). The trigger
therefore engages anywhere between its rear edge and the front bar of the guard.

## 3. Finger contact

**Frame contact.** Any controlling touch inside the frame strip counts as the finger on the frame. The contact size is
not evaluated (D-46). A loss of contact counts only after `K.REST_LOSS_DEBOUNCE_MS` (60 ms), so a short flicker is not a
lift.

**One finger** (D-113, D-115, D-120). At most one touch controls the engine, and `st.ctrl` holds its id:

- A touch wants control while it is the engaged trigger touch, or while it lies in the frame strip or the trigger zone.
  This test uses the raw zones, not the debounced frame contact.
- The controlling touch keeps control while it is present and wants control. A controlling touch that slides out of
  every zone gives control up.
- A touch that is first seen while another touch controls is ignored until it is lifted. It stays ignored wherever it
  moves, and also after the controlling touch lifts.
- A finger that is already down, for example on the grip, can enter a zone while another touch controls. It is then also
  ignored until it is lifted.
- When no touch controls, the first touch that wants control takes it. A frame touch precedes a trigger touch (D-114 d);
  otherwise the order of the touch list decides. The other new touches of that call are ignored.

As a result, a second finger beside the first does not keep frame contact when the first finger lifts. The set
`st.ignored` holds the ids of ignored touches. An ignored touch can neither engage the trigger nor count as frame
contact.

`resolveControl()` makes this decision inside `touches()`, whether or not the engine is paused. The decision does not
depend on tick timing, so replays stay deterministic. A pause keeps both fields.

One finger that slides from the frame strip into the trigger zone is one touch, and it engages the trigger (D-114 b).

**Slide to the frame** (D-192). The same finger can also slide from the trigger back onto the frame strip, without a
lift. When it lies inside the strip, at least `K.SLIDE_IN_FRACTION` (20%) of the height of the strip above the lower
edge, the trigger disengages in that touch call (`trigOff`). No shot breaks in that call. The finger keeps control and
counts as frame contact from the next tick. This applies in every state: at rest, during a pull, after a shot, in an
alarm, in every drill and before arming.

**Trigger wins at the edge** (D-75, D-193). The strip and the trigger are neighbours, so a finger that presses can touch
the strip. In the lowest 20% of the strip, and everywhere outside the strip, a touch that engaged the trigger stays on
the trigger and does not count as frame contact. A finger that is already on the frame counts there down to the edge.

The finger can slide to the trigger again. That is a new trigger contact with a new zero point of the pull.

## 4. Trigger

1. A controlling touch that enters the trigger zone engages the trigger. The event is `trigOn`.
2. The pull is the rearward travel in CSS px from the point of contact. Forward travel before the break moves the
   zero point forward.
3. The shot breaks when the pull reaches `S.pullPx` (60 px by default, about 9–10 mm on most phones, D-71).
4. The trigger resets when the pull returns to `K.RESET_FRACTION` (0.5) of `S.pullPx`. A follow-up shot is then
   possible.
5. When the touch is lifted or slides onto the frame (section 3), the trigger disengages. The event is `trigOff`.

A **press** starts when the pull passes `K.PULL_START_FRACTION` (15%) of `S.pullPx`. It ends `K.PRESS_AFTER_BREAK_MS`
(500 ms) after the break, or when the pull falls below 15% before the break (D-25).

## 5. Arming

The trainer arms at the first tick with the finger on the frame, and the event is `armed`. A pause disarms the trainer.
It also stops an active alarm.

**Trigger before the frame** (D-149, D-156). While the trainer is not armed, a trigger contact starts the movement alarm
in the same touch call, also when the phone is still. This is the only alarm that can start before arming. It applies
after **Start** and after every pause, and also to a finger that is still on the trigger at the resume.

- The alarm continues until the finger is on the frame. The finger can slide there from the trigger (section 3). The
  events are then `alarmStop` and `armed`, which give one OK tone.
- The trigger moves and resets, but there is no `shot` event, no count, no grade and no trace. A drill does not count
  the shot as early.

## 6. Movement alarm

Apart from the case in section 5, the movement alarm (`alarmStart` with reason `move`) can start only while the trainer
is armed and the finger is off the frame. The phone counts as moving when the smoothed rotation rate exceeds `S.moveDps`
or the smoothed linear acceleration exceeds `S.moveAcc`. Three tests can start the alarm:

- **Rate, outside a press.** The phone is moving, and the grace period `S.graceMs` (300 ms) is over. The period starts
  when the finger leaves the frame, when a press ends, and when the finger leaves the trigger. When the finger rests
  on the trigger, the movement must also last longer than `K.ON_TRIGGER_CONFIRM_MS` (150 ms). This delay lets a slap
  register as a press.
- **Rate, during a press.** The total time in movement exceeds `S.jerkMs` (300 ms by default, D-34, D-35, D-47). One
  short jerk is graded instead of alarmed. Short bursts add up, and each follow-up shot starts its own total.
- **Off-frame drift limit** (D-56). The muzzle has turned more than `S.offFrameDeg` (5° by default) from the direction
  in which it pointed when the finger left the frame. This test starts `S.graceMs` after the finger left the frame. It
  applies in every off-frame state, a press included, however slowly the muzzle moves. Rotation about the barrel axis is
  ignored.

A finger that rests on the trigger without a pull counts as off the frame (D-24).

The alarm holds until the finger is on the frame. The events are then `alarmStop` and `ok`.

**Drift reference.** `st.qOff` holds the orientation `st.q` for the drift test, and `st.devOff` holds the drift. The
engine sets `st.qOff` when the debounce of the lost frame contact ends. It takes the reference again when
`setDownrange()` restarts `st.q`, and after a gap in the rotation data longer than `K.ORIENT_GAP_MS`. Transitions adds
the cases in `drills.md`.

## 7. 180 rule

The student points downrange and taps **Set downrange** (D-26, D-31). Until then the 180 check is off and everything
else works.

- **Set downrange.** `setDownrange(t)` needs fresh rotation data (section 8). Without it, the call returns `false` and
  changes nothing.
- **Start.** While the trainer is armed, an alarm with reason `180` starts when the muzzle points more than
  `S.limit180Deg` (90°) from downrange. Any mix of left, right, up and down counts. Rotation about the barrel axis does
  not count (D-33).
- **Escalation.** A 180 violation during a movement alarm changes that alarm to reason `180`.
- **End.** The alarm stops when the muzzle is back inside the limit by `K.HYST_180_DEG` (5°) and the finger is on the
  frame.
- **Loss of downrange.** After `K.ORIENT_GAP_MS` (1 s) without rotation data, the orientation is unknown. The engine
  clears downrange and emits `downrangeLost`. It checks this at every sample and at every tick, so it also works when
  the phone sends nothing at all (D-155). A 180 alarm can then end with the finger on the frame. The student must set
  downrange again.

The switch `S.rule180` turns the rule off. `platform.md` describes how the orientation is calculated.

## 8. Shot grading

Every shot is graded from the start of its pull to the break, in Freestyle and in every drill (D-152). The angle in
degrees between the muzzle directions at these two moments is the movement `dev` of the shot.

**Start of the pull.** The pull starts when it is `K.PULL_START_FRACTION` (15%) of `S.pullPx` above its lowest point
(D-112 i, D-158). `tr.minPull` holds the lowest point since the trigger contact or since the last trigger reset. Until
the pull starts, `retakeOrigin()` moves the grading origin with the muzzle at every touch update and at every tick. A
finger that is held still sends no touch events, so the tick is necessary.

**Grading origin.** A phone reports the travel of the finger later than the finger presses. In a slap, the muzzle moves
in that time. The origin is therefore the aim `K.PULL_LAG_MS` (150 ms) before the start of the pull. When the last touch
sample at the lowest point is later than that, the origin is the aim at that sample (D-163). The origin is never earlier
than the trigger contact or the trigger reset.

- Movement while the finger rests on the trigger is not graded, except in the last 150 ms before the pull. The same
  applies while a trigger reset is held between two shots.
- Movement from the grading origin to the break is graded.
- When the finger relaxes below the starting point, the pull starts again. When it relaxes less, the origin stays.
- Movement during the first 15% of the travel is graded only in its last 150 ms.

| Grade | Condition |
|---|---|
| Clean | `dev` ≤ `S.steadyDeg` (0.75° by default) |
| Moved | `dev` ≤ 2.5 × `S.steadyDeg` |
| Jerked | larger |

A shot outside the Clean tolerance also has a direction such as "low-left". Each part of the direction is present when
that component exceeds 40% of `dev`.

When the pull starts, the trace of the muzzle appears from the origin on, and it continues for `K.FOLLOW_THROUGH_MS` (350 ms)
after the break. While the finger rests on the trigger there is no new trace, and the target shows the trace of the last
shot.

**Not measured.** A shot has the grade `Not measured` when no fresh rotation data covered its pull (D-151, D-156,
D-158). Rotation data is **fresh** for `K.STALE_MOTION_MS` (250 ms) after a sample with all three rates. A longer gap
between the grading origin and the break makes the shot `Not measured`. Its `h`, `v` and `dev` are `null`, and
`motion` is `false`.

A shot during an alarm is counted, graded and plotted, and it carries `unsafe: true`. Session figures for grades and
movement cover only measured shots without an alarm (D-45). `summarize(state)` reports the number of these shots as
`graded`. It reports the shots that were not measured as `unmeasured`; a shot during an alarm counts as an alarm shot
only. The shot count, the alarm shots and the most common miss cover all shots (D-69).

## 9. State machine

```
not armed → finger on the frame → SAFE (OK tone) → finger lifts → OFF FRAME
not armed → finger on the trigger → ALARM (latched) → finger on the frame → SAFE (OK tone)
OFF FRAME → finger on the trigger → ON TRIGGER → pull → SHOT → reset, lift, or slide to the frame → …
any off-frame state → movement alarm test true → ALARM (latched) → finger on the frame → SAFE (OK tone)
any off-frame state → finger on the frame, also by a slide from the trigger → SAFE (OK tone)
any armed state → 180 test true → ALARM (180) → inside the limit and finger on the frame → SAFE (OK tone)
```

A pause returns every state to "not armed" and silences the alarm. "Pause rule" in `page.md` lists the conditions under
which the page pauses the engine. The page shows SAFE only while rotation data arrives; see "Missing rotation data" in
`page.md`.

## 10. Settings and defaults

`DEFAULTS` in `engine/settings.js` holds every setting that the page stores, and `classCycleMs` for old recordings.

| Key | Default | Meaning |
|---|---|---|
| `hand` | `'right'` | Shooting hand; `'left'` mirrors the layout |
| `moveDps` | 25 °/s | Rotation limit |
| `moveAcc` | 1.5 m/s² | Linear limit |
| `graceMs` | 300 ms | Grace after leaving the frame, after a press and after leaving the trigger |
| `offFrameDeg` | 5° | Maximum muzzle drift off the frame (D-81) |
| `jerkMs` | 300 ms | Movement permitted in total during a press |
| `rule180` | on | 180 rule |
| `limit180Deg` | 90° | Limit from downrange; the slider goes down to 30° (D-84) |
| `pullPx` | 60 px | Trigger travel to fire |
| `steadyDeg` | 0.75° | Tolerance for a Clean shot |
| `volume` | 0.8 | Volume of the page |
| `debug` | off | **Values on the trainer**: the sensor readout on the trainer screen |
| `axisMode` | `'auto'` | Gyro axis order; see `platform.md` |
| `flipH`, `flipV` | off | Inversion of the trace directions |
| `beepHz`, `beepMs` | 1650 Hz, 350 ms | Start beep of a drill (D-109, D-110); read by the page only |
| `classCycleMs` | 8000 ms | Replay only: the page does not show or store it (D-165); see `class-code.md` |

There is no sensitivity setting and no multiplier in the engine. `tick()` reads `S.moveDps`, `S.moveAcc` and
`S.offFrameDeg` directly. **Movement alarm sensitivity** in Settings is part of the page; see `page.md`.

Pull distance is in CSS px. Most phones have about 160 CSS px per inch. A muzzle angle of 1° corresponds to about 6.3
inches at 10 yards.
