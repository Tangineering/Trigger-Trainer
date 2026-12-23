# Shared run of Low Ready (replay only)

The page had a **class code** until engine 0.20.0: every phone with the same code gave its Low Ready start beeps at the
same time. The code is removed (D-165), because the beeps varied too much across the phones of a real class (D-154).
`docs/CLASS_USE.md` describes how a class runs Low Ready now.

The engine keeps the **shared run**, so that a recording of such a run replays to identical events. The page never starts a
shared run. The rules are tested in Node only, in `tests/replay.js`, `tests/expectations.js` and `tests/differential.js`,
with the recording `synthetic/drill-low-ready-class.json`. Do not build on this code.
The schedule is in `engine/schedule.js` and the run in `engine/drills.js`.

## 1. The schedule

The start beeps are a pure function of the wall clock and a seed. Slot `k` beeps at this wall time in ms:

```
slotAt(seed, cycleMs, k) = k × cycleMs + jitter(k),   jitter(k) in [0, K.CLASS_JITTER_MS)
```

- `K.CLASS_JITTER_MS` is 3000. The jitter is the first value of `mulberry32((seed + Math.imul(k, 0x9E3779B9)) >>> 0)`.
- `cycleMs` is the setting `classCycleMs` of the recording, or 8 s when the recording has none. `classCycle(S)` limits it
  to at least 3 s, so the slot times rise with `k`.
- `nextSlotAfter(seed, cycleMs, w, strict)` returns the slot with the earliest beep at or after the wall time `w`. With
  `strict`, the beep must be after `w`.

`slotAt` and `nextSlotAfter` are exported and have no side effects.

## 2. The run

- The run joins the first slot that is at least `K.CLASS_JOIN_MS` (1.5 s) later. The time counts from the first armed
  tick with the finger on the frame for rep 1, and from the three-beep cue for reps 2–5.
- A due slot beeps only when the finger has been on the frame for at least 350 ms. Otherwise the run waits for the next
  slot (D-136 c).
- All other rules are those of Low Ready in `drills.md`.

## 3. Engine

- `DRILL_DEFS.lowready.shareable` permits a shared run. `startDrill(t, id, seed, wall)` makes the run shared when
  `wall` is a finite number.
- `d.shared` and `d.wallOff` = `wall − t` stay valid when a cancel resets the run. `d.slot` holds the slot of the
  pending or last beep.
- `setSlot(d, w, strict)` sets the slot and `d.dueAt`. A shared run does not call the random generator of the run.
- `syncWall(t, wall)` calculates `d.wallOff` and the pending `d.dueAt` again.
- The rep result gains `shared: true` and `slot`, and the run result gains `shared: true`. An ordinary run has no
  additional key.

The engine never reads a clock. The recording rows are `['r', t, 'lowready', seed, wall]` at the start and
`['w', t, wall]` at each resume. A recording without the fifth element replays as an ordinary run.

## 4. Stored data of earlier releases

At each load the page removes the key `tdt.classCode` and the value `classCycleMs` in the stored settings.
`changedFrom()` skips `classCycleMs`, so the page never stores it again. `S.classCycleMs` therefore always has its default.
