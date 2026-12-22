# Class code: shared start beeps for Low Ready

A room can run Low Ready together. Every phone with the same **class code** sounds its start beeps at the same time,
with no connection between the phones (D-135, D-136). A Low Ready run with a class code is a **shared run**. Without a
code, the ordinary Low Ready of `drills.md` runs.

## 1. Procedure in class

1. The instructor announces a short code.
2. Each student opens the drill picker, selects Low Ready and types the code. Then the student taps **Choose**.
3. The instructor says "finger on the frame" directly after a beep. The room then joins the same next beep.

Every phone in the room must use the same **Class cycle** value (Settings → Other).

## 2. The schedule

The start beeps are a pure function of the wall clock and the code. Slot `k` beeps at this wall time in ms:

```
slotAt(seed, cycleMs, k) = k × cycleMs + jitter(k),   jitter(k) in [0, K.CLASS_JITTER_MS)
```

- `K.CLASS_JITTER_MS` is 3000. The jitter is the first value of `mulberry32((seed + Math.imul(k, 0x9E3779B9)) >>> 0)`.
- `S.classCycleMs` is 8 s by default (D-138), and the slider covers 6–30 s. `classCycle(S)` limits the cycle to at least
  3 s, so the slot times rise with `k`.
- `nextSlotAfter(seed, cycleMs, w, strict)` returns the slot with the earliest beep at or after the wall time `w`. With
  `strict`, the beep must be after `w`.

`slotAt` and `nextSlotAfter` are exported and have no side effects.

## 3. Behavior of a phone

- A phone joins the first slot that is at least `K.CLASS_JOIN_MS` (1.5 s) later. The time counts from the first armed
  tick with the finger on the frame for rep 1, and from the three-beep cue for reps 2–5.
- A phone beeps at a due slot only when the finger has been on the frame for at least 350 ms. Otherwise it stays silent
  and waits for the next slot (D-136 c).
- All other rules are those of Low Ready.

## 4. Life of the code

The code exists in memory for the session only (D-139). The variable `classCode` holds it.

| Action | Effect on the code |
|---|---|
| **Choose** with Low Ready highlighted | Stores the text of the field, or clears the code when the field is empty |
| **Choose** with another drill | Keeps the code |
| **Again**, **Change drill** | Keeps the code |
| **New session**, reload | Clears the code |

At load, the page removes the storage key `tdt.classCode` that engine 0.18.0 and 0.18.1 pages wrote.

`cleanCode` trims the code and limits it to 24 characters. `classSeed(code)` calculates the seed as the 32-bit FNV-1a
hash of the trimmed code in lower case. `escHtml` escapes the code wherever the page writes it as HTML.

## 5. Engine

- `DRILL_DEFS.lowready.shareable` permits a shared run. `startDrill(t, id, seed, wall)` makes the run shared when
  `wall` is a finite number. The page passes `Date.now()` at the time `t`.
- `d.shared` and `d.wallOff` = `wall − t` stay valid when a cancel resets the run. `d.slot` holds the slot of the
  pending or last beep.
- `joinSlot(d, t)` sets the slot and `d.dueAt`. A shared run does not call the random generator of the run.
- `syncWall(t, wall)` calculates `d.wallOff` and the pending `d.dueAt` again. The page calls it at each resume of a
  shared run.
- The rep result gains `shared: true` and `slot`, and the run result gains `shared: true`. An ordinary run has no
  additional key.

The engine never reads a clock. The recording rows are `['r', t, 'lowready', seed, wall]` at the start and
`['w', t, wall]` at each resume. A recording without the fifth element replays as an ordinary run.

## 6. Page

- `#classRow` with `#classCode` and `#classHint` is visible in the picker only while Low Ready is highlighted. The class
  `withClass` on `#drillBody` makes room for it at 844 × 390.
- The start-screen button reads "Drill: Low Ready · class CODE".
- The drill line shows "Rep n of 5 · next beep in m s", or "Rep n of 5 · finger on the frame" while the finger is off
  the frame.
- The results start with a "Class code" row.
- The recorder label is `drill-low-ready-class`.
