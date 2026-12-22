# docs/WORK_QUEUE.md — outstanding work

The central planning document for this project. An **orchestration session**
schedules work rounds from it; **exploratory sessions** add to it; **execution
agents** receive one item at a time, with the item's text as their brief.
Finished items leave this file and land in `docs/WORK_COMPLETED.md` — this file
holds **only outstanding work**.

How to use it:

- Adding or editing an item → `.claude/skills/work-queue-add/SKILL.md`.
- Pulling a round, handing off, archiving → `.claude/skills/work-queue-run/SKILL.md`.
- The queue's canonical home is the default branch (`main`); a session that finds it
  only on a side branch merges that branch first.
- IDs are `WQ-NNN`, never reused. An item keeps its ID for life (queue →
  completed). Take a new ID from `python scripts/wq.py next`, which scans every
  branch, never from `next_id` below alone: side branches add items before they
  merge (D-116). `next_id` is kept one above the highest ID on any branch, and
  `wq.py check` fails when it is not.
- Order within the index is priority, then dependency order. It is not a
  promise of execution order — the orchestration session picks rounds.
- Project rules that every item inherits: `CLAUDE.md` (hard constraints, architecture, working
  rules). In particular: `npm test` after every engine or input-wiring change; bump `engine.js`
  `VERSION` when outputs change for the same inputs; real-phone checks are owner-verifiable
  acceptance lines; decisions an agent makes are logged as `Claude (proposed)` in
  `docs/DECISIONS.md`.
- Every item, decision, question and idea has a **name**: a 1–5 word noun
  phrase after its ID (`WQ-051 Class Code Beeps`). Sessions write the ID
  and the name together whenever they refer to an item in text for Ricky.
  Rules in `work-queue-add`, "Field rules".

```yaml
next_id: WQ-086
updated: 2026-12-22
```

## Index

| ID | Name | Title | Pri | Size | Status | Depends on | Track |
|----|------|-------|-----|------|--------|------------|-------|
| WQ-051 | Class Code Beeps | Class Low Ready: shared-clock start beeps when a class code is entered (D-135, D-136) | P1 | L | blocked:owner-machine | — | drills |
| WQ-031 | One Finger Control | Let only one fresh touch control the engine; ignore later fingers (D-113, D-115) | P1 | M | blocked:owner-machine | — | alarm |
| WQ-006 | Second Phone Recordings | Record axis and clean-press drills on an iPhone and a second Android phone | P1 | S | blocked:owner-machine | — | recordings |
| WQ-045 | No-Motion Banner | Tell the user when no motion data arrives after Start | P1 | S | blocked:owner-machine | — | platform |
| WQ-050 | Stale Motion Pause | Stale motion data pauses the trainer and opens Settings (D-134) | P1 | M | blocked:owner-machine | — | platform |
| WQ-023 | Android Shot Vibration | Find out why the shot vibration never fires on Android | P2 | S | blocked:owner-machine | — | platform |
| WQ-037 | PNG Home Icons | Add PNG home-screen icons for iOS and Android | P2 | S | blocked:owner-machine | — | ui |
| WQ-042 | GitHub Repo Metadata | Set the GitHub repository description, topics, website and social preview | P2 | S | blocked:owner-machine | — | docs |
| WQ-043 | Offline Service Worker | Offline use: cache the page with a service worker (D-121) | P2 | M | blocked:owner-machine | — | platform |
| WQ-047 | Main Branch Protection | Protect main: require a pull request and the replay check | P2 | S | blocked:owner-machine | — | hygiene |
| WQ-054 | Android Motion Setting Hint | No-motion banner: name the browser's Motion sensors setting on Android (D-123 c) | P2 | S | blocked:owner-machine | — | platform |
| WQ-056 | How It Works Tutorial | Add a "How it works" visual tutorial opened from the start screen (D-140) | P2 | M | blocked:owner-machine | — | ui |
| WQ-059 | Sound Recovery | Resume suspended sound and show when it is off | P1 | M | queued | — | platform |
| WQ-060 | Finger-Down Buttons | Make every button work while another finger touches the screen | P1 | M | queued | — | ui |
| WQ-061 | Trigger Before Frame | Alarm when the trigger is touched before the frame | P1 | S | queued | — | alarm |
| WQ-062 | Motion Health | Never show SAFE or a grade without rotation data | P1 | M | queued | — | platform |
| WQ-063 | Rotate Page Escape | Give the rotate page help and a way back | P1 | S | queued | — | ui |
| WQ-064 | Trigger Travel Migration | Remove the stored 35 px trigger travel once | P1 | S | queued | — | platform |
| WQ-065 | Session Clean-Up | Clear what the next student must not inherit | P1 | S | queued | — | ui |
| WQ-066 | Test Harness | Share one fast test harness and split the suites | P1 | L | queued | WQ-059, WQ-060, WQ-061, WQ-062, WQ-063, WQ-064, WQ-065 | hygiene |
| WQ-067 | Engine Comparison Test | Compare engine changes with a frozen engine | P1 | M | queued | WQ-066 | hygiene |
| WQ-085 | Grading Origin | Grade every shot from the start of the pull | P1 | S | queued | WQ-067 | alarm |
| WQ-068 | Release Identity | Give the page one release number and complete file sets | P1 | L | queued | WQ-066 | platform |
| WQ-069 | Gated Release | Test before the public page changes, and describe the return | P2 | S | queued | WQ-066, WQ-068 | hygiene |
| WQ-070 | Document Trim | Shorten CLAUDE.md and correct stale documents | P2 | M | queued | — | docs |
| WQ-071 | Page Split | Move the page into css/ and js/ files | P1 | L | queued | WQ-066, WQ-068 | hygiene |
| WQ-072 | Engine Split | Split the engine and give drills one interface | P1 | L | queued | WQ-067, WQ-068 | hygiene |
| WQ-073 | Trainer Screen | Show one large command and Pause on the trainer | P1 | L | queued | WQ-071, WQ-072 | ui |
| WQ-074 | Pause and Drill List | Restart in 2 taps and change drill in 3 | P1 | L | queued | WQ-073 | ui |
| WQ-075 | Home Screen | Fit the start screen on one screen | P1 | M | queued | WQ-071 | ui |
| WQ-076 | Problem Pages | Tell the student how to repair motion access and rotation | P1 | M | queued | WQ-071, WQ-062, WQ-063 | platform |
| WQ-077 | Results Screens | Lead with one verdict and one tip | P2 | M | queued | WQ-073 | ui |
| WQ-078 | Next Student | Hand the phone over in 3 taps | P2 | S | queued | WQ-074 | ui |
| WQ-079 | Settings Split | Show four student settings and move the rest to Advanced | P2 | M | queued | WQ-071 | ui |
| WQ-080 | Tutorial Update | Correct the hold and teach Pause | P2 | M | queued | WQ-073, WQ-074 | ui |
| WQ-081 | Class Link | Set drill, code and sensitivity from a link | P1 | M | queued | WQ-075, WQ-074 | drills |
| WQ-082 | Instructor Page | Show the class setup on a projector | P2 | L | queued | WQ-081 | ui |
| WQ-083 | Class Documents | Write the student card and the instructor guide | P2 | M | queued | WQ-080, WQ-082 | docs |
| WQ-084 | Final Phone Pass | Check the finished app on both phones | P1 | M | blocked:owner-machine | WQ-073, WQ-074, WQ-075, WQ-076, WQ-077, WQ-078, WQ-079, WQ-080, WQ-081, WQ-082, WQ-083 | recordings |

Status values: `queued` · `claimed:<session or round>` · `blocked:<what>` ·
`blocked:user` (needs a decision only the owner can make — the item says which)
· `blocked:owner-machine` (needs data, hardware or a platform only the owner
has — the item says exactly what to run).

Mechanical edits (claim, un-claim, archive, invariant check) go through
`python scripts/wq.py …` (any Python 3, stdlib only); see `work-queue-run`.

Tracks: axis · platform · recordings · grading · alarm · layout · decisions · docs · ui · drills · hygiene

---

## Items

### WQ-051 Class Code Beeps — Class Low Ready: shared-clock start beeps when a class code is entered (D-135, D-136)

- **Status:** blocked:owner-machine · **Priority:** P1 · **Size:** L · **Track:** drills · **Env:** any
- **Added:** 2026-10-27 by queue-add session (Ricky's request) · **Updated:** 2026-10-27 by the same session (Q22 answered, · **Updated:** 2026-12-22: the class check failed (D-154): the beeps varied too much across phones. No further work on synchronised beeps before class mode is designed again.
  D-136: no separate drill — an optional class code entered when choosing Low Ready turns the shared clock on; 10 s cycle;
  a phone not ready at a slot stays silent and waits for the next one; status queued); 2026-10-27 by the orchestration session (orchestrated-feature round, Opus implementer, Sonnet test writer, Opus + Sonnet
  reviewers): the agent half landed in 92afd28 on `ccr-c9b0912d-5568lc` — `engine.js` 0.18.0 (`startDrill(t, id, seed, wall)`,
  `slotAt` / `nextSlotAfter`, silent skip, `syncWall`, rows `r`+wall and `w`, `DEFAULTS.classCycleMs`), page (class code field,
  Class cycle slider, countdown line, results row), synthetic `drill-low-ready-class`, replay / smoke / roundtrip sections,
  docs and D-137; `npm test` 946 PASS / 0 FAIL (replay 47 recordings, all 46 earlier ones byte-identical); screenshots in
  `docs/screenshots/wq-051/`. Deviations: the jitter seed uses `Math.imul` (D-137 f); the cycle is floored at 3 s; Choose stores
  the code only with Low Ready highlighted (D-137 c). Remaining, owner half (iPhone 15 and Pixel 11 side by side, deployed page):
  same code on both, fingers on the frame right after a beep → the next five beeps sound as one; results open on both with five
  reps and a Class code row; a phone that lifts the finger before a beep stays silent and rejoins at a later beep. Not on
  `release` yet
- **Depends on:** — · **Blocks:** —

**Context.** Ricky (2026-10-27): Low Ready is run in class with the whole room on it at once, but every phone draws
its own start-beep delay (`engine.js:567-569`, `d.dueAt = t + lo + d.rng() * (hi - lo)` from the run's seeded
`mulberry32`, and again after each cue at `engine.js:628-629`), and the delay only starts when *that* phone's finger
is on the frame. Twenty phones therefore beep at twenty different moments, every student hears everyone else's beeps,
and reaction times cannot be compared. The phones have no connection to each other and must not get one (hard
constraint 3), so synchronisation comes from the one thing every phone shares: the wall clock. Network-set clocks
agree across a room to within tens of milliseconds. D-135 (Claude, proposed) is the design; D-136 (Ricky) accepts it
and settles the open points: it is **not** a separate drill — the instructor announces a **class code**, each student
types it when choosing Low Ready, and the code seeds the shared schedule; no code → the ordinary Low Ready (D-96).

**Scope.**
- `engine.js` (`VERSION` 0.17.0 → 0.18.0). `startDrill(t, id, seed, wall)` (`engine.js:691`) takes an optional
  fourth argument, the page's wall-clock reading (`Date.now()`, ms) taken at the same instant as `t`; when it is a
  finite number and the def is `lowready`, the run is **shared**: `d.shared = true`, `d.wallOff = wall - t`. Any
  other def ignores `wall`. Shared schedule (D-135): slot `k` (integer ≥ 0) beeps at wall time
  `k * S.classCycleMs + jitter(k)` with `jitter(k) = mulberry32((seed + k * 0x9E3779B9) >>> 0)() * K.CLASS_JITTER_MS`
  (3000) — a pure function of the clock and the class code, so every phone with the same code agrees to the ms. In
  `tickDrill` (`engine.js:561`), for a shared run: where the ordinary run draws `dueAt` (rep 1 at the first armed tick
  on the frame, `engine.js:567`; later reps at the cue, `engine.js:628`), the shared run sets `dueAt` to the first
  slot whose wall time is at least `K.CLASS_JOIN_MS` (1500) after the current `t + wallOff`. At the first tick with
  `t >= dueAt`: if the finger is on the frame for at least `DRILL_BEEP_HOLD_MS` (the existing condition at
  `engine.js:573`) the beep fires as today; otherwise (D-136 e) the slot is skipped silently and `dueAt` moves to the
  next slot after `t + wallOff` (no join margin needed). The run's `rng` is not used for delays in a shared run. New
  engine method `syncWall(t, wall)` updates `d.wallOff` of a shared run (no-op otherwise); the page calls it whenever
  running resumes, since `performance.now()` and `Date.now()` can part company while the page is hidden. New
  `DEFAULTS.classCycleMs: 10000` (read only in `tickDrill`). Rep result and run result add `shared: true` in a shared
  run (absent otherwise, so the ordinary Low Ready result object is byte-identical). Row format (`engine.js:835`,
  `docs/RECORDINGS.md`): `['r', t, drill, seed, wall]` — the fifth element is absent in every existing recording and
  `replay` passes `undefined`; `['w', t, wall]` → `syncWall`. All 46 recordings must replay to identical events.
- `index.html`. Picker: when Low Ready is highlighted, a text field **Class code (optional)** with the hint "Everyone
  in the room enters the same code; beeps then sound at the same time on every phone. Leave empty to train alone."
  appears under the diagram; **Choose** stores it in `localStorage['tdt.classCode']` (trimmed; the key is removed when
  empty), like `drillSel` (`index.html:1406-1407`). The code is a short word or number; the page turns it into the
  engine seed with a 32-bit FNV-1a hash of the lower-cased trimmed string (a small page function, tested in smoke).
  `beginDrillRun(t)` (`index.html:695-697`): for Low Ready with a code, `engine.startDrill(t, 'lowready', hash, wall)`
  with `wall = Date.now()` taken next to `t`, and `logRow(['r', t, 'lowready', hash, wall])`; without a code, as today.
  Where running resumes (the `tick` un-pause path and `visibilitychange`), `engine.syncWall(t, Date.now())` and
  `logRow(['w', t, wall])` for a shared run. Start-screen drill button shows "Low Ready · class <code>". Settings →
  Other: slider **Class cycle** (`classCycleMs`, 6–30 s, step 1 s, shown in seconds; D-136 default 10 s).
  `drillLineText` (shared run): "Rep n of 5 · next beep in m s" (ceil of the seconds to `dueAt`), "Rep n of 5 ·
  finger on the frame" when a slot was skipped and the finger is off; the rest as Low Ready. Results: `lowReadyRows`
  unchanged; a "Class code" row at the top of a shared run's results. Recorder label `drill-low-ready-class`.
- `tests/`: synthetic shared recording + expectation (`tests/make-synthetic.js`, `tests/expectations.js`) with a known
  `wall`, so every beep's wall time is asserted to the ms and lies on the schedule; smoke section `WQ-051`: (1) two
  engines created in Node-style via the page's `TDT` with the same code and `wall` and different `t` emit `drillBeep`
  at the same wall times for all five reps; (2) finger off the frame at a slot → no beep, the next slot beeps; (3)
  picker field shows only for Low Ready, empty code → ordinary run (`['r', …]` row has four elements); (4) hash is
  stable and case-insensitive; roundtrip press sequence for a shared run. `window.__tdt().drill` adds `shared`,
  `nextBeepIn`; `window.__tdt()` adds `classCode`.
- Docs: `CLAUDE.md` WQ-051 block (append) and the Low Ready line of the Behavior spec; `docs/CLASS_USE.md` Low Ready
  bullet gains the class script ("announce a code, everyone types it, finger on the frame right after a beep, you all
  join the next one"); `CHANGELOG.md` 0.18.0 section; `docs/RECORDINGS.md` rows `r` (fifth element) and `w`;
  D-135 status → active.
- Out of scope: Bill, Box, Transitions; an instructor master phone (needs a connection); microphone beep detection.

**Acceptance.**
- `npm test` passes; `npm run test:replay` reports every existing recording unchanged.
- Two engines with the same code and `wall`, different `t` and start times inside one cycle, emit `drillBeep` at
  identical wall times for five reps; different codes give different jitter.
- A phone whose finger is off the frame (or on it under 350 ms) at a slot stays silent and beeps at the next slot it
  is ready for.
- Without a code the `r` row has four elements and the run is the ordinary Low Ready.
- Owner-verifiable (iPhone 15 and Pixel 11 side by side, deployed page): same code on both, fingers on the frame right
  after a beep → the next five beeps sound as one; results open on both with five reps; a phone that lifts the finger
  before a beep stays silent and rejoins at a later beep.

**Verification.** `npm test`; the two-engine check as a smoke assertion; screenshots of the picker with the code field
(844×390 and portrait), the countdown drill line and the results in `docs/screenshots/wq-051/`. Record in the
completion entry the hash function used and any replay or layout deviation.

---

### WQ-031 One Finger Control — Let only one fresh touch control the engine; ignore later fingers (D-113, D-115)

- **Status:** blocked:owner-machine · **Priority:** P1 · **Size:** M · **Track:** alarm · **Env:** any
- **Added:** 2026-10-25 by queue-add session (Ricky's request) · **Updated:** 2026-10-25 by the same session (D-115: a
  finger that lands while another controls is ignored for its whole life, not only when it reaches the other zone;
  title, scope and acceptance rewritten); 2026-10-25 by the same session (renumbered from WQ-030 and D-111–D-113: the Transitions drill took WQ-030, D-111 and D-112 on `ccr-8fe231fe-xlcpfb`); 2026-10-25 by the orchestration session at the merge of WQ-030 (Transitions): `engine.js` is now 0.16.0, so this item bumps 0.16.0 → 0.17.0; `restTouch()` is at engine.js:397 still, `updateTrigger()` at engine.js:415 and the state object at engine.js:281ff; the engine now also has `st.drillFree` / `freeOnTrigger()` (a trigger touch keeps the Transitions window open, D-112 d) and `retakeOrigin()` on the trigger object (`minPull`), which an ignored touch must never reach; the 45th recording `synthetic/drill-transitions.json` is single-touch; 2026-10-25 by the orchestration session (round-20261025-4, execution agent on opus): the agent half landed — `engine.js` 0.17.0 (2527dea engine: `resolveControl()` in `touches()`, `st.ctrl` / `st.ignored`, `restTouch()` and `updateTrigger()` skip ignored ids; 3ac4afd tests: five smoke scenarios, synthetic `two-finger` recording + expectation, `trigOnTs` in replay.js; 758865d docs + D-120; 8049b05→a008ec5 and 4b0128c: the smoke and roundtrip drill press helpers lifted nothing before `touchStart [TRG]`, so every drill press so far was a two-finger press — they now lift first; merge 8274ee8). All 45 earlier recordings replay byte-identical (the multi-touch rows in the three `free` recordings are grip fingers while the frame finger controls), so no drill expectation changed; `npm test` 799 PASS / 0 FAIL on the merged branch (replay 46 recordings). Deviations: the trigger zone also counts as wanting control (D-120 a); no recording's events changed. Remaining, owner half on the Pixel 11 (or S20+) and the iPhone 15 from the deployed page: (1) one finger flat on the frame, a second finger pulls the trigger three times → no shot, no click/flash; (2) lift the first finger with the second still on the trigger and pull again → still no shot and the state goes off frame (alarm if the phone moves); lift it and press once normally with one finger → fires; (3) trigger held, a second finger on the strip → no OK tone, and moving the phone alarms as usual; after the trigger finger lifts, the strip finger still gives no OK tone; (4) two fingers on the frame one after the other, lift the first → frame contact lost (alarm if the phone moves). Report the four results in this item's Updated line or in a chat line. A recorder label for this check does not exist yet: the `two-finger` expectation is tuned to the synthetic timeline, so a structural expectation plus a recorder label and a `docs/RECORDINGS.md` row would be a small follow-up if recordings of the owner half are wanted
- **Depends on:** — · **Blocks:** —

**Context.** Ricky (2026-10-25, D-113, D-115): the engine must not accept two fingers at once. Today a student can
keep one finger flat on the frame strip and press the trigger with another: `updateTrigger()` (`engine.js:409`)
engages the first touch found in `zoneFor('trigger', vw)` regardless of other touches, and `restTouch()`
(`engine.js:397`) returns any touch in `ZONES.rest` except the engaged trigger touch (D-75). So the trainer reads
"safe" and "on the trigger" at the same time, which defeats the drill. The reverse also works: with the trigger
engaged, a second finger on the frame strip sets `onRest` and silences the off-frame alarm and drift limit (D-56).
D-115 settles it: **only fresh contact can control the engine state** — a touch that lands while another touch is
controlling is ignored until it is lifted, even after the controlling finger lifts. D-114 (b)–(d) (Claude, proposed)
fix the remaining details; D-114 (a) is superseded by D-115. Real recordings contain multi-touch rows (counted
2026-10-25 by unpacking every `t` row with `TDT.unpackTouchList`): `pixel-11/tdt-free-2026-10-20-22-40-27.json`
(813 rows with >1 touch), `pixel-11/tdt-free-2026-10-20-23-27-38.json` (5753),
`iphone-15/tdt-free-2026-10-21-03-38-03.json` (1); no other recording has any.

**Scope.**
- `engine.js`: decide in `touches()` (the only place a new touch id is first seen) and keep the result in state
  (e.g. `st.ignored`, a set of touch ids, created with the state at `engine.js:281`ff; ids no longer in the list are
  dropped on every `touches()` call). Definitions:
  - A touch is **controlling** while it counts as frame contact (in `ZONES.rest`, raw zone test, not the debounced
    `onRest`, D-114 c) or is the engaged trigger touch (`st.trig.id`).
  - A touch first seen while another touch is controlling is **ignored** for its whole life (D-115): it never
    counts as frame contact, never engages the trigger, wherever it moves, and stays ignored after the controlling
    touch lifts. This includes a second finger laid on the frame beside the first: when the first lifts, frame
    contact is lost (debounce and off-frame rules as usual) — a deliberate change from today.
  - At most one touch controls at a time (D-113). A non-ignored touch that did not control when it appeared (e.g. a
    finger on the grip, which is not touch-sensitive) may later take control only while no other touch controls;
    if it enters the frame strip or trigger zone while another touch controls, it becomes ignored too.
  - One finger sliding from the frame strip into the trigger zone is the same touch and engages as today (D-114 b);
    D-75 (the trigger touch never counts as frame contact) stays.
  - Several new touches in the same `touches()` call with no controlling touch before: a frame touch wins over a
    trigger touch (D-114 d); otherwise the first in list order; the rest are ignored.
  - `restTouch()` and `updateTrigger()` skip ignored ids. A pause (`setPaused`) does not clear the set: touches held
    across a pause keep their status, so the decision never depends on tick timing; replays must stay deterministic.
  - Mouse fallback (`onMouse`) is single-pointer; nothing to change there. `index.html` needs no change unless a
    test hook in `window.__tdt()` helps (e.g. `ignored` count) — keep `__tdt` read-only.
- Bump `VERSION` (outputs change for the same inputs; 0.16.0 → 0.17.0, see the Updated line).
- Run `npm run test:replay` before and after; report which recordings change outcome (expected: the three `free`
  recordings above, possibly only in events, not in drill expectations). Do not edit recordings (CLAUDE.md working
  rules); if a drill expectation fails, stop and report instead of loosening it.
- Add synthetic coverage in `tests/smoke.js` (CDP multi-touch is already used there): (1) finger on frame + second
  finger pulls the trigger → no `trigOn`, no `shot`, state stays SAFE; (2) the frame finger then lifts while the
  second finger is still down and pulls again → still no `trigOn` or shot, and the state goes off frame; the second
  finger lifted and placed again on the trigger fires normally; (3) trigger engaged + second finger on the strip →
  no OK tone, movement alarms as usual, and after the trigger finger lifts the strip finger still gives no frame
  contact; (4) two fingers laid on the frame one after the other, the first lifts → frame contact lost; (5) one
  finger sliding from the strip into the trigger zone and pulling still fires. Optionally a synthetic recording in
  `tests/make-synthetic.js` (`two-finger`) with an expectation in `tests/expectations.js`.
- Docs (hub files, append-only blocks): a `## WQ-031` block in `CLAUDE.md` describing the rule and the ignored set,
  and one Behavior-spec bullet next to "Trigger wins": "**One finger** (D-113, D-115): only a touch that lands while
  no other touch controls can count; a later finger is ignored until it is lifted." Any further detail decided goes
  in `docs/DECISIONS.md` as `Claude (proposed)`.
- Out of scope: trigger geometry, zones, pull distance, the frame debounce (`K.REST_LOSS_DEBOUNCE_MS`), the drills,
  any page layout; the stale synthetic set in the parking lot (regenerate only the new file).

**Acceptance.**
- Agent-verifiable: `npm test` passes (all three suites); the five smoke scenarios above pass; `VERSION` is 0.17.0;
  the completion entry lists every recording whose replayed events change and says no drill expectation changed.
- Owner-verifiable: on a real iPhone and a real Android phone, with one finger flat on the frame a second finger
  cannot fire the trigger, not even after the first finger lifts; with the trigger held, a second finger on the strip
  gives no OK tone and the movement alarm still sounds; a normal one-finger press still fires.

**Verification.** `npm run test:replay` output before/after (outcome changes quoted in the completion entry);
`npm test` totals; the orchestrator returns the item `blocked:owner-machine` for the phone half.

---

### WQ-006 Second Phone Recordings — Record axis and clean-press drills on an iPhone and a second Android phone

- **Status:** blocked:owner-machine · **Priority:** P1 · **Size:** S · **Track:** recordings · **Env:** owner-machine
- **Added:** 2026-10-20 by recordings-review session · **Updated:** 2026-10-21 by iPhone-15 analysis session (iPhone half done; second Android phone and the iPhone 3-minute drift run remain, D-61); 2026-10-21 by orchestration session (Ricky: the second Android phone waits for later; the iPhone 3-minute drift run also waits for later (Ricky, 2026-10-21); nothing is expected from the owner until Ricky says so); 2026-10-21 by orchestration session (D-76: Ricky will re-record the full drill set on the 0.12.0 layout on both phones; the old sets become legacy — see "Re-record on the new layout" below); 2026-10-21 by orchestration session (round-20261021-2 closed: the owner-verifiable checks of WQ-001, WQ-002, WQ-009, WQ-011, WQ-012, WQ-013, WQ-014, WQ-015, WQ-016, WQ-017, WQ-018, WQ-019, WQ-020 and WQ-021 are collected below, so phone work lives in one item); 2026-10-22 by S20+ recordings session (second Android phone: axis drills in, D-80)
- **Depends on:** — · **Blocks:** —

**Progress.** The iPhone half is done. `tests/recordings/iphone-15/` holds all twelve drills (axis, clean-press, the
drift `free` run, and the rest), and the analysis half ran for that phone: Q1 closed (axis verdict `ios`, D-58), Q11
and the contact-size fact are in `CLAUDE.md` "Known platform facts", and the drift drill reads 8.5–9.3° at its rests
(Q10; under D-49's 10° limit, but a 93 s run with no jig confirmation). Two findings went to `docs/OPEN_QUESTIONS.md`
rather than this item: its `clean-press` failed on its first shot (Moved at 0.96°; Q14, settled by trimming that press
out of the file, D-59) and iOS flips to portrait and disarms during hard swings (Q15, I-04). Remaining: the second (non-Pixel) Android phone, plus the
full 3-minute jig drift run on the iPhone 15 (D-61: the 93 s run was on a jig and read 9°, so the long run
decides whether I-02 opens for that phone).

**Second Android phone (2026-10-22, D-80).** A Samsung Galaxy S20+ (Chrome 155, left-handed) recorded `axis-up` and
`axis-right` on engine 0.12.1 (`tests/recordings/samsung-s20/`): both pass, verdict `ios`, so Q1's answer holds on
a non-Pixel Android phone; E-2 ends `xyz` on both (margin 5.7 and 14.0). The rest of that phone's drill set
(clean-press, 180, drift run) is still owed whenever Ricky has the phone again.

**Pending owner checks from rounds 1 and 2** (code landed and passed `npm test`; each line is the
owner-verifiable half of an archived item, see `docs/WORK_COMPLETED.md`; tick them off on the phone, any session then
notes the result here and in the item's entry):
- Pixel 11, Settings: the "Flat-finger check" section is gone (WQ-009); with Gyro axis mapping on Auto, muzzle up
  moves the trace up and a swing right moves it right (WQ-001).
- Pixel 11: Start goes fullscreen and locks landscape, the start screen shows the Android note, a new recording
  carries `device.ios: false` (WQ-002). iPhone: the motion permission prompt still appears, the iPhone note shows.
- Pixel 11 with its old saved settings: after loading the updated page once, Settings shows `jerkMs` at 300 while
  deliberately moved sliders keep their values; after "Restore defaults" a reload keeps every slider at the code
  default (WQ-015).
- Pixel 11 and iPhone 15, finger off the frame: a slow sweep of about 10° alarms within a second of passing `offFrameDeg` (5°; 3° once WQ-017 lands, D-77);
  holding still off the frame does not alarm; twisting about the barrel axis alone does not alarm; decide whether a
  jerk past 5° during a press should alarm as it does now (WQ-011, D-67).
- iPhone 15 then Pixel 11, finger on the frame: swing through vertical so the phone flips to portrait for a moment:
  no disarm, no overlay, no repeated OK tone, and `180-break` still alarms past 90°; hold portrait for 4 s: the
  overlay appears and the trainer disarms (WQ-013). Re-record `180-break` and `free` on the iPhone and check the
  files carry no `p` rows at the flips.
- iPhone 15: the 3-minute jig drift drill with engine 0.11.0 or later; every rest under 5° (WQ-014, D-62).
- Pixel 11, sensor readout on: after a few seconds of handling the debug line reads `axis est xyz ×n` with n
  above 1.5 (WQ-012, D-57).
- iPhone 15 and Pixel 11, both hands: the taller frame strip, the forward trigger and the new guard feel natural to
  hold, and a 60 px pull breaks the shot without the finger running off the trigger (WQ-016, D-71, D-75).
- Pixel 11 and iPhone 15, drift slider never moved: Settings shows 3° after loading the updated page; 10 s still off
  the frame does not alarm; a slow sweep alarms within about a second of passing 3°; a clean press does not alarm
  (WQ-017, D-77); since WQ-019 (D-81) the default is 5° again, so Settings should show 5°.
- Any phone: the longer trigger blade reads as the trigger and the vertical label beside it is legible (WQ-018, D-78, D-79).
- Any phone, both hands: with the trigger 40 px forward of the zone fraction (WQ-020, D-82) it sits where the finger
  expects it, and a full press still breaks without the finger running off the zone.
- Any phone: Settings → Limit from downrange reaches 30°; at 30° a swing past 30° from downrange alarms and clears
  below 25° with the finger on the frame (WQ-021, D-84).

**Context.** Everything measured so far comes from one Pixel 11. Three open points need a second
phone each: the iPhone gyro axis order (Q1), whether the iOS misdetection also affects other
Android phones (Q11), and whether the missing touch contact size (`CLAUDE.md`, "Contact size") is
Pixel-specific. Three short drills per phone answer all three.

**Re-record on the new layout (D-76, Ricky 2026-10-21).** WQ-016 changed the zones (taller, longer frame strip;
trigger 20 px forward; 60 px travel) and WQ-011 added the 5° off-frame limit, so the 2026-10-20/21 recordings were
made on a layout and rules that no longer exist, and three Pixel recordings already replay differently
(`docs/WORK_COMPLETED.md`, WQ-016). Owner half: on the Pixel 11 and the iPhone 15, from the deployed page at engine
0.12.0 or later, record the full drill set of `docs/RECORDINGS.md` again (`axis-up`, `axis-right`, `safe-move`,
`off-frame-still`, `off-frame-move`, `clean-press`, `jerked-press`, `press-wobble`, `trigger-sweep`, `180-safe`,
`180-break`, and a `free` run), with the phone model and "layout 0.12.0" in the notes; save into
`tests/recordings/<phone>/` beside the old files and commit. Agent half, once a phone's new set is in: run
`npm run test:replay`; confirm every new recording's live-equals-replay check passes and every drill expectation
passes with `auto`; then mark that phone's pre-0.12.0 files legacy — move them to `tests/recordings/<phone>/legacy/`
(the replay test keeps replaying them for live-equals-replay, but `tests/replay.js` skips drill expectations for
files under a `legacy/` folder; add that rule and document it in `docs/RECORDINGS.md`), and tighten the D-67
expectations back (`jerked-press` zero alarms, `safe-move` zero alarms) if the new sets allow it, saying so in the
entry. If a new recording fails an expectation, stop and report it (do not edit the recording).

**Scope.** On each additional phone (an iPhone; any non-Pixel Android), from the deployed HTTPS page:
- Record `axis-up`, `axis-right` and `clean-press` as described in `docs/RECORDINGS.md`, with the phone
  model in the notes field.
- Also record the jig drift drill (D-49): a `free` drill, phone placed on a fixed jig at the start, tap
  **Set downrange**, swing hard for about 90 s, return to the jig and hold still 10 s, swing again, and
  end on the jig held still for 10 s. The analysis reads the 180 deviation at the rests (under 10° in
  3 minutes closes the question for that phone; more re-opens `docs/IDEAS.md` I-02).
- Save them into a new folder named after the phone (for example `tests/recordings/iphone-15/`,
  `tests/recordings/galaxy-s24/`) and commit.
- Then (agent-verifiable half, any session): run `npm run test:replay`; record the per-phone axis
  verdict in `docs/OPEN_QUESTIONS.md` Q1; record `device.ios` versus user agent (Q11) and whether any
  touch row has a non-zero radius (contact size) in `CLAUDE.md` "Known platform facts". If an iPhone
  verdict is `spec`, raise a new item to key the `auto` default on the browser engine.
- Out of scope: changing the engine or the page.

**Acceptance.**
- Owner-verifiable: the three drill recordings and the drift recording per phone exist under a per-phone folder.
- Owner-verifiable (D-76): a full 0.12.0 drill set per phone exists under `tests/recordings/<phone>/`.
- Agent-verifiable (D-76): the new sets pass; the old sets sit under `legacy/` and still replay; `docs/RECORDINGS.md` describes the legacy rule.
- Agent-verifiable: `npm run test:replay` passes (or WQ-003's guard fails and a follow-up item is
  raised); Q1, Q11 and the contact-size note are updated with the measured facts.

**Verification.** The "Axis verdict" lines for each phone quoted in the completion entry.

---

### WQ-023 Android Shot Vibration — Find out why the shot vibration never fires on Android

- **Status:** blocked:owner-machine · **Priority:** P2 · **Size:** S · **Track:** platform · **Env:** any
- **Added:** 2026-10-24 by start-screen review session · **Updated:** 2026-10-24 by orchestration session (round-20261024-1: agent half landed in 3588041 — `buzz()` keeps the last `navigator.vibrate` result, the debug readout shows `vib: <true|false|n/a|threw> (pattern <p>)`, `docs/CLASS_USE.md` "Checking the shot vibration" explains it, smoke test added. Call-path facts for the next step: the shot buzz runs synchronously inside the `touchmove` listener (`onTouch` → `feedTouches` → `engine.touches` → `shot` event), not the rAF tick, and always after `start()` has awaited `requestFullscreen` where it exists; nothing ever leaves fullscreen. **Owner next:** on the Pixel 11 and the S20+, debug readout on, fire three shots per case (a) straight after Start, (b) after opening and closing Settings, (c) with the phone's touch-vibration setting confirmed on; report the `vib:` line and whether a buzz was felt for each)
- **Depends on:** — · **Blocks:** —

**Context.** Ricky (2026-10-24): the shot vibration has not worked on any phone observed so far, which includes
the Pixel 11 and the Samsung S20+ (both Chrome 155). The page calls `navigator.vibrate` through
`buzz()` (`index.html:398`), inside a `try` that swallows the result, from the `shot` event handler. Chrome
ignores `vibrate()` and returns `false` (no exception) when the frame lacks sticky user activation, and some
builds ignore it inside a fullscreen session or while the page is not focused; the phone's own "touch vibration"
and Do-not-disturb settings also mute it. Nothing in the page records whether the call returned `true`, so the
cause is unknown. `CLAUDE.md` "Vibration" records the observation; `README.md` stops promising a vibration in
WQ-022.

**Scope.**
- Agent half: make the result observable without changing behaviour: `buzz()` keeps the last `navigator.vibrate`
  return value (or `'n/a'` when absent, `'threw'` on exception) and the debug readout shows it as `vib: true|false|…`
  beside the existing lines. Add a short section to `docs/RECORDINGS.md` or `docs/CLASS_USE.md` telling the owner
  how to read it. No engine change, no `VERSION` bump.
- Owner half: on the Pixel 11 and the S20+, from the deployed page with the debug readout on, fire three shots
  (a) straight after Start, (b) after opening and closing Settings, (c) with the phone's touch-vibration setting
  confirmed on, and report `vib:` and whether a buzz was felt for each.
- Then (agent, next round): from the readings, either fix the call (for example, move it out of the fullscreen
  path, or issue it from a touch handler rather than the rAF tick) in a follow-up item, or record in `CLAUDE.md`
  that Android Chrome does not vibrate here and close the question.
- Out of scope: iPhone (no `navigator.vibrate`, constraint 4), the start-screen text (WQ-022), any audio change.

**Acceptance.**
- Agent-verifiable: the debug readout shows the `vib:` line; `npm test` passes; replays unchanged.
- Owner-verifiable: the six readings above are recorded in this item's `Updated` line or in `docs/OPEN_QUESTIONS.md`
  as a new Q, and a follow-up item or a `CLAUDE.md` fact closes it.

**Verification.** `npm test`; a Playwright run with `navigator.vibrate` stubbed to return `false` shows
`vib: false` in the readout after a simulated shot (add it to `tests/smoke.js`).

---

### WQ-037 PNG Home Icons — Add PNG home-screen icons for iOS and Android

- **Status:** blocked:owner-machine · **Priority:** P2 · **Size:** S · **Track:** ui · **Env:** any
- **Added:** 2026-10-25 by public-release review session · **Updated:** 2026-10-26 by the orchestration session (round-20261025-6, execution agent on opus): the agent half landed in fafba65 (merged on the orchestration branch): `scripts/render-icons.js` (system Playwright Chromium, no dependency) renders `icon.svg` to `icon-180.png` (opaque, corners filled with the icon's #121417 since iOS masks itself), `icon-192.png`, `icon-512.png` (purpose `any`) and a fourth file `icon-maskable-512.png` (the artwork at 0.75 scale on a full-bleed background, farthest artwork pixel 198 px from the centre against the 204.8 px safe circle; the unpadded art reaches ~264 px, so `icon-512.png` is not marked maskable, D-127); `<link rel="apple-touch-icon" href="icon-180.png">` after the SVG icon link; the manifest keeps the SVG first and adds the three PNG entries; smoke block `// WQ-037` serves the tree over a throwaway HTTP server and checks 200 for the page, the manifest and every icon with its stated size; CLAUDE.md constraint 1 companions and layout, README "Develop" render command. `npm test` exit 0 (replay 46 recordings, smoke, roundtrip; 0 FAIL), engine `VERSION` 0.17.0 unchanged. Remaining, owner half, from the deployed page: (1) iPhone 15 Safari → Share → **Add to Home Screen** → the trainer icon (dark square, green strip), not a page screenshot; (2) Pixel 11 or S20+ Chrome → menu → **Add to Home screen** / Install → the icon in the prompt and on the launcher, with the round or squircle crop showing the whole pistol. Report both in a chat line. WQ-043 may proceed on the agent side (it only needs the files to exist)
- **Depends on:** — · **Blocks:** WQ-043

**Context.** The page ships one icon, `icon.svg` (512-unit viewBox: dark rounded square, grey slide, green frame strip,
trigger guard), linked at `index.html:11` and as the only `icons` entry in `manifest.webmanifest:10`–12. iOS Safari
takes no SVG for the home-screen icon and there is no `apple-touch-icon` link, so **Add to Home Screen** on an iPhone
shows a page screenshot; Android Chrome wants 192 and 512 px PNGs (and a `maskable` entry) for the install prompt and
the launcher. Hard constraint 1 (CLAUDE.md line 40) names the static companions; PNG icons are new companions.

**Scope.**
- Render `icon.svg` to `icon-180.png` (apple-touch-icon), `icon-192.png` and `icon-512.png` with a script that is
  committed under `scripts/` or `tests/` (Playwright can rasterise the SVG; no new dependency). Keep the SVG as the
  source; note the command in `README.md` "Develop".
- Add `<link rel="apple-touch-icon" href="icon-180.png">` next to `index.html:11`; add the two PNG entries to the
  manifest, the 512 one also with `"purpose": "maskable"` if the artwork survives the safe zone (check against the
  maskable circle; pad the SVG for the maskable render if it does not).
- Append the new files to CLAUDE.md hard constraint 1's companion list and the "Layout of this repo" block (append
  only) and log a `Claude (proposed)` decision row for the new companions.
- Out of scope: any change to the artwork itself; a service worker or install prompt (WQ-043); `index.html` changes
  beyond the one link. Touches `index.html`: do not run in parallel with WQ-032, WQ-034, WQ-043 or WQ-044.

**Acceptance.**
- Agent-verifiable: the three PNGs exist, are referenced as above, `npm test` passes, engine `VERSION` unchanged; a
  Playwright check that `GET` of each icon from a static server returns 200 and the manifest parses.
- Owner-verifiable: **Add to Home Screen** on the iPhone 15 shows the trainer icon, not a screenshot; Chrome on a
  Pixel 11 or S20+ shows it in the install prompt and the launcher.

**Verification.** `npm test`; the icon fetch check; owner screenshots of the two home screens recorded in the
completion entry.

---

### WQ-042 GitHub Repo Metadata — Set the GitHub repository description, topics, website and social preview

- **Status:** blocked:owner-machine · **Priority:** P2 · **Size:** S · **Track:** docs · **Env:** owner-machine
- **Added:** 2026-10-25 by public-release review session
- **Depends on:** — · **Blocks:** —

**Context.** The repository `Tangineering/Trigger-Trainer` is public with Pages enabled, but the GitHub API shows no
description, no topics and no homepage, and no social preview image is set (checked 2026-10-25). Search and link
previews therefore show a bare name. These are repository settings only the owner can change; no agent tool in this
project writes them.

**Scope.** (owner, about five minutes, on github.com → repository → ⚙ next to About, and Settings → General → Social
preview)
- Description: "Free phone-based trigger-finger discipline trainer for pistol classes. No install, no accounts, no
  data collection."
- Website: `https://tangineering.github.io/Trigger-Trainer/` (tick "Use your GitHub Pages website").
- Topics: `firearms-training`, `dry-fire`, `trigger-discipline`, `pwa`, `devicemotion`, `static-site`,
  `github-pages`, `javascript`, `training-aid`.
- Social preview: a 1280×640 image; the WQ-041 start-screen screenshot on the dark background will do until a
  designed one exists.
- Out of scope: branch protection (decide once WQ-033's check exists); GitHub Discussions.

**Acceptance.**
- Owner-verifiable: the About box shows description, website and topics; a pasted repo link previews with the image.

**Verification.** Owner reports done; the archiving session confirms via the GitHub API (`search_repositories`
with `minimal_output: false` shows `description`, `homepage`, `topics`).

---

### WQ-043 Offline Service Worker — Offline use: cache the page with a service worker (D-121)

- **Status:** blocked:owner-machine · **Priority:** P2 · **Size:** M · **Track:** platform · **Env:** any
- **Added:** 2026-10-25 by public-release review session (Ricky promoted idea I-11, D-121) · **Updated:** 2026-10-26 by the orchestration session (round-20261025-7, execution agent on opus): the agent half landed in 6c7bcec (merged on the orchestration branch): `sw.js` (version from `?v=`, cache `tdt-<VERSION>` holding `./`, `index.html`, `engine.js`, `manifest.webmanifest`, `icon.svg` and the four PNG icons; page, engine and manifest network first with cache fallback, icons cache first; only GET, only this origin, only the listed paths; old `tdt-` caches deleted on activate; `skipWaiting` + `clients.claim`, D-128); `registerOffline()` at the end of `start()` registers `sw.js?v=<TDT.VERSION>` with `updateViaCache: 'none'` only on http(s) with service workers, in a try/catch; `renderVersionLine()` appends " · offline ready" once a worker controls the page; smoke block `// WQ-043` (9 checks on a localhost server: registration, cache name and contents, offline reload shows `#startOv` with the same `TDT.VERSION`, no request leaves the origin, a new version string leaves only the new cache); README "Use it" line, CLAUDE.md constraint 1 and layout, `## WQ-043` block, ARCHITECTURE "Files served" paragraph. `npm test` exit 0 (replay 46 recordings, smoke, roundtrip; 0 FAIL); engine `VERSION` 0.17.0 unchanged. Deviations: manifest network first (D-128 b); no network timeout before the cache answers (D-128 e, a follow-up if reloads on a weak signal feel slow). Remaining, owner half, from the deployed page: (1) iPhone 15, as a home-screen app and as a Safari tab, and (2) a Pixel 11 or S20+: load once online, tap Start (the worker registers at Start; Settings then shows "Engine 0.17.0 · offline ready" on the next open), turn on flight mode, close and reopen → the trainer starts and a drill runs; (3) after the next deploy, open online: the Settings engine line shows the new version within two loads. Report in a chat line
- **Depends on:** — (WQ-037's files landed 2026-10-26; its owner check is independent) · **Blocks:** —

**Context.** Ranges and training halls often have no signal. After the first load the page needs nothing from the
network (hard constraint 3), yet a reload with no connection fails, and the iOS home-screen app shows the Safari
error page. D-121 (Ricky, 2026-10-25) adds a service worker to the static companions, relaxing hard constraint 1's
file list; constraints 2 and 3 are untouched (the worker only caches the site's own files, no network calls
elsewhere). The manifest already declares `display: fullscreen`, `orientation: landscape` and `start_url ./`.

**Scope.**
- Add `sw.js` at the repo root (same scope as the page): install caches `./`, `index.html`, `engine.js`,
  `manifest.webmanifest`, `icon.svg` and the WQ-037 PNGs under a cache name that embeds the engine `VERSION`
  (read by fetching `engine.js`? No: the worker cannot `require` it; instead the page registers the worker with
  `?v=<TDT.VERSION>` and the worker takes the version from its own URL, so a version bump produces a new cache and
  the old one is deleted on activate). Strategy: network first with cache fallback for `index.html` and `engine.js`
  (so a deploy reaches the phone when online), cache first for the icons.
- Register from `index.html` after Start, inside a feature check (`'serviceWorker' in navigator`) and a try/catch;
  failure changes nothing. No update prompt UI; a short note in Settings' version line ("offline ready") once the
  worker controls the page is enough, in the existing `versionLine` element (`index.html:1332`).
- Document: README "Use it" gets one line ("after the first load the page works without a connection"); CLAUDE.md
  hard constraint 1 companion list and "Layout of this repo" get `sw.js` (append); `docs/ARCHITECTURE.md` (WQ-039)
  gets a paragraph if it exists.
- Out of scope: caching anything cross-origin (nothing is loaded cross-origin; keep it so); background sync,
  push, periodic update checks; any engine change. Touches `index.html`: not in parallel with WQ-032, WQ-034,
  WQ-037, WQ-044.

**Acceptance.**
- Agent-verifiable: a Playwright test (new section in `tests/smoke.js` or a small `tests/offline.js` served from a
  local static server) loads the page, waits for the worker to control it, switches the context offline, reloads and
  finds `#startOv` rendered and `TDT.VERSION` the same; after changing the registered version string the old cache
  is gone. `npm test` passes; recordings unchanged; engine `VERSION` unchanged (the page's outputs for the same
  inputs are identical; the worker is outside the engine).
- Owner-verifiable: on the iPhone 15 (home-screen app and Safari tab) and an Android phone, load once online, enable
  flight mode, reopen: the trainer starts and drills run; after a deploy, the next online open picks up the new
  version within two loads.

**Verification.** The offline test in the suite; owner check recorded in the completion entry with the engine
versions seen before and after a deploy.

---

### WQ-045 No-Motion Banner — Tell the user when no motion data arrives after Start

- **Status:** blocked:owner-machine · **Priority:** P1 · **Size:** S · **Track:** platform · **Env:** any
- **Added:** 2026-10-25 by public-release review session · **Updated:** 2026-10-25 by the orchestration session (round-20261025-5, execution agent on opus): the agent half landed in 7d4cdc3 (merged on the orchestration branch): `index.html` records `lastMotionT` on the page clock in `onMotion` (an all-null `devicemotion` event does not count, D-123 e), `updateMotionBanner(t)` in `tick()` opens `#motionBanner` (rear ~46 % of the slide, `pointer-events: none`, D-123 a) after 2 s with no sample since Start or 5 s with no sample while running, visible and landscape, the first sample hides it, the engine is never paused; the fix line follows the feature check (Safari steps where `DeviceMotionEvent.requestPermission` exists in a secure context, else "Open the page over HTTPS on a phone"); the pill reads "NO MOTION · <state>" (D-124); `__tdt()` adds `motionSeen`, `motionBannerOpen`; the old `#warnLine` "No motion sensor data" text is gone (D-123 d); smoke block `// WQ-045` (10 checks); `docs/CLASS_USE.md` note; `CLAUDE.md` block. `npm test` exit 0 in the worktree (replay 46 recordings, smoke incl. the new block, roundtrip; 0 FAIL), engine `VERSION` 0.17.0 unchanged, no recording changed. Remaining, owner half: (1) iPhone 15, Safari: open the deployed page, tap Start, tap **Don't Allow** on the motion prompt → after about 2 s the banner "No motion data. The alarms cannot work." with the Safari steps, and the pill prefixed NO MOTION; follow the steps (close the tab, reopen, Allow) → no banner and the alarms work. (2) Pixel 11 or S20+, Chrome: normal use → the banner never appears, including after a return from the background. Report both in a chat line
- **Depends on:** — · **Blocks:** —

**Context.** `start()` (`index.html:1194`–1211) awaits `DeviceMotionEvent.requestPermission()` inside a try/catch and
ignores the result, binds `onMotion` (`index.html:886`) and starts the trainer. If the student taps **Don't Allow** on
iPhone, has Motion & Orientation Access off in Safari settings, opens the page on a laptop or over plain HTTP, no
`devicemotion` sample ever arrives: the movement alarm, the drift limit and the 180 rule are silently inert, the
drills still beep and count shots, and the only hint is the debug readout's "no motion data yet" line
(`index.html:1168`). iOS remembers a denial for the site until the tab is closed (or Safari's site settings are
reset), so the student cannot fix it by tapping Start again. The page already has an overlay pattern for a blocking
condition (`#rotateOv`, `index.html:354`) and a status pill (`#status`, `index.html:200`).

**Scope.**
- Track the time of the last `devicemotion` sample in `index.html` (page state, not the engine). From Start, if no
  sample has arrived within 2 s while the page is visible and landscape, show a non-modal banner over the slide:
  "No motion data. The alarms cannot work." plus the platform-specific fix chosen by feature checks, not user agent
  (D-53): where `DeviceMotionEvent.requestPermission` exists, "Close this tab, reopen the link and tap Allow; or
  Settings → Safari → Motion & Orientation Access"; otherwise "Open the page over HTTPS on a phone". Hide it at the
  first sample. Do not pause the engine (a laptop demo with the mouse fallback must keep working): the banner informs.
- Also show the banner when samples stop for more than 5 s while running (a tab moved to the background and back
  without motion on some Android builds); hide on the next sample.
- Put the same state into the status pill text ("NO MOTION") while the banner shows, and into `window.__tdt()` as
  `motionSeen` and `motionBannerOpen`.
- `docs/CLASS_USE.md` "Student setup" gets the iPhone fix as a one-line note (append).
- Out of scope: engine changes; the recorder; changing the permission flow itself (the prompt can only be shown once
  per tab by iOS). Touches `index.html`: not in parallel with WQ-032, WQ-034, WQ-037, WQ-043, WQ-044.

**Acceptance.**
- Agent-verifiable: a `tests/smoke.js` section starts the trainer with no `DeviceMotionEvent` dispatched and sees the
  banner and the pill after 2 s; dispatches one sample and sees both clear; the existing sections (which dispatch
  motion within 2 s of Start) are unchanged and still pass. `npm test` passes; recordings unchanged; engine
  `VERSION` unchanged.
- Owner-verifiable: on the iPhone 15, tap **Don't Allow**: the banner appears with the Safari instructions; follow
  them and the trainer works. On an Android phone the banner never appears in normal use.

**Verification.** The smoke section; owner check recorded in the completion entry.

---

### WQ-047 Main Branch Protection — Protect main: require a pull request and the replay check

- **Status:** blocked:owner-machine · **Priority:** P2 · **Size:** S · **Track:** hygiene · **Env:** owner-machine
- **Added:** 2026-10-25 by public-release review session · **Updated:** 2026-10-27 by review-triage session: WQ-049 adds a `browser` job; keep `replay` as the only required check until that job has a record of green runs, then add `browser`
- **Depends on:** — (WQ-033 landed 2026-10-25: the `replay` job exists) · **Blocks:** —

**Context.** `main` has no protection: any push lands and deploys. Once WQ-033 gives the repository a `replay` check
on pull requests, a branch rule can require it. Repository settings are the owner's; the queue's own flow (merge
commits from item branches, `queue:` commits straight to `main` by orchestration sessions) has to keep working, so
the rule must allow the owner's own pushes.

**Scope.** (owner, Settings → Rules → Rulesets → New branch ruleset, target `main`)
- Require status check `replay` (the WQ-033 job name) to pass before merging.
- Require a pull request before merging, 0 approvals (you are the only maintainer), with a bypass for the
  repository admin so orchestration sessions can still push `queue:` commits and merge item branches directly.
- Block force pushes and deletion of `main`.
- Then update `.claude/skills/work-queue-run/SKILL.md` (append): outside contributors' work arrives as pull
  requests and needs the check green; the orchestrator's merges use the bypass.
- Out of scope: required reviews from others; protecting `release` (fold in when WQ-046 lands: same rule, no PR
  requirement).

**Acceptance.**
- Owner-verifiable: a pull request from a fork with a failing replay suite cannot be merged; the owner's direct push
  of a `queue:` commit still lands.

**Verification.** Owner reports the ruleset; the next orchestration round confirms its `queue:` push works and
records it in this item's completion entry.

---

### WQ-050 Stale Motion Pause — Stale motion data pauses the trainer and opens Settings (D-134)

- **Status:** blocked:owner-machine · **Priority:** P1 · **Size:** M · **Track:** platform · **Env:** any
- **Added:** 2026-10-27 by review-triage session (Ricky's decision D-134 in chat, 2026-10-27, on ChatGPT's blind review finding "missing motion must never read as stationary") · **Updated:** 2026-11-02 by the orchestration session (round-20261102-1, Opus execution agent): the agent half landed in 9242310 and 980eb69 on `main` — stale motion (2 s / 5 s, unchanged) now stops a recording, opens Settings at a new **Motion data** section and pauses the engine; armed once per no-motion episode, re-armed only by a motion sample (D-141); 12 smoke checks; `npm test` 641 PASS / 0 FAIL, all 47 recordings identical, engine 0.18.1. Remaining, owner half: iPhone 15 Safari with **Don't Allow** → about 2 s after Start Settings opens with Motion data and the Safari steps, follow them → the trainer runs and Settings does not reopen; Pixel 11 or S20+: normal use, including a return from the background, never opens Settings by itself
- **Depends on:** — (WQ-045's agent half landed 7d4cdc3; its owner check is independent) · **Blocks:** —

**Context.** When `devicemotion` samples stop, the engine has no way to know: `motion()` is simply not called, so
`st.rotNow`, the rate EMA, the orientation `st.q` and `devOff` all freeze at their last values (`engine.js:310`–321 run
only per sample). The engine reads no clock of its own (CLAUDE.md, Architecture), so from its view the phone is
perfectly still: a finger off the frame never alarms, a muzzle swing past 90° is not seen, and the OK tone still
plays. WQ-045 (D-123, D-124) added the page-side banner `#motionBanner` ("No motion data. The alarms cannot work."),
shown by `updateMotionBanner(t)` (`index.html:975`) after `NO_MOTION_START_MS` 2 s with no sample this run or
`NO_MOTION_GAP_MS` 5 s after samples (`index.html:967`), with the pill prefixed "NO MOTION · "; D-123 chose to inform
only and never pause, so a laptop demo with the mouse fallback (`onMouse`, `index.html:953`) keeps working. Ricky
decided (D-134): once the data is stale enough that the trainer is no longer useful, the page takes the user to the
pause / Settings screen instead of training on. The existing pause path is `setEnginePaused(...)` in `tick()`
(`index.html:1002`), which already pauses while Settings is open (`settingsOpen`); `openSettings(section)`
(`index.html:1294`) opens Settings scrolled to a section.

**Scope.**
- `index.html` only; the engine stays at 0.17.0 and nothing new is logged in a recording (the pause itself is already
  logged as a `['p', t, 1]` row, so replays stay identical).
- When `updateMotionBanner(t)` turns the banner on (both the 2 s and the 5 s condition; it already only watches while
  running, visible and landscape), and no recording is in progress, call `openSettings('motion')`: Settings opens,
  which pauses and disarms the engine through the existing `settingsOpen` path (alarm silenced, drill run cancelled
  by `setPaused`, D-98 e / D-107). During a recording, stop it first (`stopRecording(false)` already reopens Settings at
  the recorder) and then show the notice as below.
- Settings gets a **Motion data** section at the top (`section` id `motion`): the banner's text and the feature-checked
  fix line from `motionFixText()`; while Settings is open the live readout (`renderLive`) keeps updating it, so the
  user sees when samples resume ("Motion data OK").
- Closing Settings resumes as today. To keep a laptop demo (never any motion) usable, the automatic opening is armed
  once per no-motion episode: after the user closes Settings with motion still absent, it does not reopen until a
  sample has arrived and the data has gone stale again (new page flag, e.g. `motionPauseArmed`). The banner and the
  pill prefix keep showing meanwhile (D-124 unchanged).
- `window.__tdt()` adds `motionPaused` (true while Settings was opened by this path and motion is still absent).
- Hub files (append-only blocks): `CLAUDE.md` gets a `## WQ-050` block after `## WQ-045` describing the rule and the
  one-per-episode arming; `docs/CLASS_USE.md` student setup note (the trainer opens Settings when motion data stops;
  follow the fix line); `docs/DECISIONS.md` rows for anything the agent decides beyond this text (`Claude (proposed)`,
  numbers from `python scripts/wq.py next`), in particular the once-per-episode arming if kept.
- Out of scope: engine changes; the recorder format; the thresholds (2 s / 5 s stay; a Ricky decision if they move);
  the 180 rule's own gap handling (`ORIENT_GAP_MS`). Touches `index.html`: do not run in parallel with another item
  that edits it.

**Acceptance.**
- Agent-verifiable: the `WQ-045` smoke section (`tests/smoke.js:1921`ff) is updated: 2 s after Start with no motion,
  Settings is open, the engine is paused (`__tdt().paused`), the Motion data section shows the fix line and the pill
  prefix still reads NO MOTION; closing Settings resumes and does not reopen while motion stays absent; one sample,
  then 5 s without, reopens Settings; a drill run in standby at that moment is cancelled with no completion tone. The
  mouse-fallback checks elsewhere in the smoke suite still pass (close Settings once where needed). `npm test` passes;
  every recording replays to identical events; engine `VERSION` unchanged.
- Owner-verifiable: iPhone 15, Safari, tap **Don't Allow** on the motion prompt → about 2 s after Start, Settings opens
  with the Motion data section and the Safari steps; follow them → the trainer runs and Settings does not reopen.
  Pixel 11 or S20+: normal use never opens Settings by itself, including after a return from the background.

**Verification.** The smoke section; `npm test` output and the owner's two reports in the completion entry.

---

### WQ-054 Android Motion Setting Hint — No-motion banner: name the browser's Motion sensors setting on Android (D-123 c)

- **Status:** blocked:owner-machine · **Priority:** P2 · **Size:** S · **Track:** platform · **Env:** any
- **Added:** 2026-11-02 by student-support session (Ricky's report of a student's Pixel 9 on GrapheneOS with no motion data) · **Updated:** 2026-11-02 by the orchestration session (round-20261102-1, Opus execution agent): the agent half landed in 8c5a2c0 and f3d6e93 on `main` — `isAndroidUA()` and an Android branch in `motionFixText()` (wording: "Allow Motion sensors for this site (padlock → Permissions, or the browser's Settings → Site settings → Motion sensors), then reload. On Vanadium (GrapheneOS) also check Settings → Apps → the browser → Permissions → Sensors."), shown in the banner and in Settings → Motion data; the decision is D-142 (D-140 was taken); smoke user agent `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Mobile Safari/537.36`; screenshots in `docs/screenshots/wq-054/`; `npm test` 646 PASS / 0 FAIL, engine 0.18.1. Remaining, owner half: Pixel 11 Chrome with Motion sensors blocked at `chrome://settings/content/sensors` → the Android line about 2 s after Start, allow and reload → no banner and the alarms work; a report from the student's Pixel 9 (Vanadium)
- **Depends on:** — · **Blocks:** —

**Context.** The first Android no-motion case has been observed: a student on a Pixel 9 running GrapheneOS and its
Vanadium browser gets no `devicemotion` samples and never sees a permission prompt. Vanadium ships with the Chromium
**Motion sensors** site setting off by default (a per-site toggle was added in Vanadium 144; the global toggle was always
off), and GrapheneOS also has an OS-level per-app **Sensors** permission. Chromium on Android never prompts: `start()`
(`index.html:1322`–1326) awaits `DeviceMotionEvent.requestPermission()` inside a try/catch, which resolves silently on
Android, and then binds `onMotion`. The banner's fix line, `motionFixText()` (`index.html:1015`–1019), chooses the Safari
steps ("Close this tab, reopen the link and tap Allow; or Settings → Safari → Motion & Orientation Access") whenever
`DeviceMotionEvent.requestPermission` exists in a secure context, and Android Chromium exposes that function too (D-53),
so this student was told to open Safari settings. D-123 c accepted that outcome "since that case has not been observed";
it now has. `isIOS` (`index.html:422`–425) is the page's only user-agent test, used for the recorder's `device.ios` field
and the debug readout; D-53 says behavior uses feature checks, never the platform.

**Scope.**
- In `motionFixText()` add an Android wording branch: when `window.isSecureContext !== false` and the user agent names
  Android (`/Android/i.test(navigator.userAgent)`, or `navigator.userAgentData.platform === 'Android'` where that API
  exists), the fix line names the browser setting instead of Safari's. Proposed text, to be shortened if it does not fit
  the banner at 844×390 (two sentences at most): "Allow Motion sensors for this site: tap the padlock → Permissions, or
  the browser's Settings → Site settings → Motion sensors. Vanadium on GrapheneOS blocks them by default; there also check
  Settings → Apps → the browser → Permissions → Sensors." Order of the checks: non-secure context → HTTPS line (unchanged);
  Android → the new line; `requestPermission` present → the Safari line; else the HTTPS line.
- This reads the user agent to choose *wording*, not behavior; the engine, the permission call and when the banner opens
  are unchanged. Log that as D-140 (`Claude (proposed)`, number from `python scripts/wq.py next`) in `docs/DECISIONS.md`:
  help text may consult the user agent, D-53 still governs every behavior. Append a `## WQ-054` block to `CLAUDE.md`
  (append-only hub file) under the WQ-045 block, and extend the WQ-045 block's "Known platform facts" claim that the
  case had not been observed with a pointer to the new block.
- `tests/smoke.js`: the `// WQ-045` block (`tests/smoke.js:1921`–1965) checks the fix line only against the feature check
  (`tests/smoke.js:1944`–1945, `b.perm`). Add a context created with a Pixel-style Android `userAgent` (Playwright's
  `browser.newContext({ userAgent })`) that starts the trainer with no motion and sees the Android line after 2 s, and
  keep the existing check for the non-Android user agent. Both must pass in headless Chromium, whose default user agent
  does not contain "Android".
- Take a screenshot of the banner with the Android line at 844×390 into `docs/screenshots/wq-054/`.
- Out of scope: pausing or opening Settings on stale motion (WQ-050 owns `updateMotionBanner` changes); the permission
  flow itself; the engine and recordings; `docs/CLASS_USE.md` and the README (WQ-055). Touches `index.html`: not in
  parallel with WQ-050 or any other `index.html` item.

**Acceptance.**
- Agent-verifiable: the two smoke checks (Android user agent → the Motion sensors line; default user agent → the
  existing branch) pass; `npm test` passes; engine `VERSION` 0.18.0 unchanged; no recording changes; D-140 logged;
  the screenshot exists.
- Owner-verifiable: Pixel 11, Chrome: block Motion sensors at `chrome://settings/content/sensors`, open the deployed
  page, tap Start → after about 2 s the banner with the Android line; allow the setting, reload → no banner and the
  alarms work. The student's Pixel 9 (Vanadium): the same line appears, and after allowing Motion sensors for the site
  the trainer works (a report from the student counts).

**Verification.** `npm test`; the screenshot; the completion entry records the final wording and the user agent string
the smoke test uses.

---

### WQ-056 How It Works Tutorial — Add a "How it works" visual tutorial opened from the start screen (D-140)

- **Status:** blocked:owner-machine · **Priority:** P2 · **Size:** M · **Track:** ui · **Env:** browser
- **Added:** 2026-11-02 by tutorial-mockup session (I-34 promoted by Ricky's D-140 after reviewing the mockup) · **Updated:** 2026-11-02 by the orchestration session (round-20261102-1, Opus execution agent): the agent half landed in fd548dc, 62c1870 and 2fd1d12 on `main` — `#howBtn` above the drill button, `#tutorialOv` with the eight mocked steps (inline SVG from the mockup's helpers, animations only without reduced motion, step 4 flash inside the picture and only with Shot flash on), **Hold to hear** through `bindTestSound` `data-sound` (ok / move / shot / 180), step 8 **Start** calls `start()` in the tap, `tutorialOv` in `overlayOpen()`, `__tdt().tutorialOpen` / `tutorialStep`; wording tightened to the page's terms (D-143: step 5 "Clean", picker-order drills on step 7, step 4 text adapts to Shot flash / reduced motion, step 6 reads `S.limit180Deg`); 23 smoke checks, built screenshots in `docs/screenshots/wq-056/built-*.png` (steps 2–5 mid-animation); `npm test` 325 / 581 / 88 PASS, 0 FAIL, engine 0.18.1, recordings identical. Remaining, owner half: iPhone Safari (silent switch on) and Android Chrome: open **How it works**, step through all eight, hold each **Hold to hear** button and hear it at the set volume, **Start** from step 8 starts the trainer with sound; with Reduce Motion on the pictures are still
- **Depends on:** — · **Blocks:** —

**Context.** New students currently learn the rules from four lines of text on the start screen (`index.html:255`–260)
and then from the alarm itself. Ricky asked for a visual tutorial reachable from the start screen (I-34). A mockup was
built and reviewed: `docs/mockups/tutorial/index.html` (open it in a browser; the top frame is clickable, the grid
below shows every step) with screenshots `docs/screenshots/wq-056/mockup-entry.png` and `mockup-step-1.png` …
`mockup-step-8.png`. Ricky's verdict (D-140): build it as mocked, minus the step 3 slow-drift note and the start
screen's "New?" hint; open it only from the button; keep the **Hold to hear** buttons; eight steps is the maximum.
The mockup already has those changes applied, so it is the visual spec.

**Scope.**
- `index.html` only (markup, CSS, wiring). The engine is untouched: no `VERSION` bump, no `CHANGELOG.md` section, nothing
  logged in a recording, every recording replays identically.
- **Entry.** A **How it works** button on the start screen (`#startOv`, `index.html:246`), placed above `#drillBtn`
  (`index.html:262`) as in `mockup-entry.png`. No hint text, no badge, no first-run auto-open, nothing stored about
  having seen the tutorial (D-140 b, c).
- **Overlay.** A new `#tutorialOv` built on the existing `.ov` overlay pattern (`index.html:127`), `role="dialog"`
  `aria-modal="true"` labelled by its title, like the five overlays of WQ-044. Header "How it works · n of 8" with
  **Skip** (on the last step **Close**); body = picture + title + 2–3 lines; footer **Back** / step dots / **Next**
  (last step: **Start**, which closes the tutorial and calls the same `start()` as `#startBtn`, `index.html:1322`, so
  the audio unlock and motion permission still happen inside that tap). **Skip** / **Close** return to the start
  screen. The engine is not running while it is open (it opens only from the start screen).
- **Steps.** Exactly the eight in the mockup, in that order, with its wording: 1 hold the phone like the side of a
  pistol; 2 finger flat on the frame = safe; 3 finger off the frame, hold still (no drift sentence, D-140 a); 4 press
  the trigger straight back; 5 read the shot; 6 Set downrange and the 180 rule; 7 drills; 8 ready. Never more than
  eight (D-140 e). Wording may be tightened to `docs/CLASS_USE.md`'s terms; the facts must match CLAUDE.md's behavior
  spec.
- **Pictures.** Inline SVG (no new files, so `sw.js` needs no change and the tutorial works offline), ported from the
  mockup's `screen()`, `hold()` and `drillPic()` helpers. Pictures are the right-handed layout. Colours from the page's
  `:root` tokens. Animations (sway, pull, flash, alarm blink, highlight pulse) only when `reducedMotion()` is false
  and under `@media (prefers-reduced-motion: reduce) { animation: none }`; every picture must read correctly static.
  The step 4 flash stays inside the picture (never full-screen) and is left out when Shot flash is off (`shotFlash`,
  WQ-044) or reduced motion is on.
- **Hold to hear** (D-140 d) on steps 2 (OK tone, `Snd.ok()`), 3 (move alarm, `Snd.startAlarm('move')` while held,
  `stopAlarm()` on release), 4 (shot, `Snd.shot()`) and 6 (180 wail, `Snd.startAlarm('180')` while held). Reuse or
  generalise `bindTestSound` (`index.html:1381`), which already does `Snd.init()` / `resume()` inside the press and
  handles pointer capture and release; one-shot sounds play on press.
- **Layout.** No scrolling at 844×390 landscape (picture left, text right, as mocked) and readable in portrait at
  390×844 (picture above text; the start screen is shown in portrait too). Touch targets at least 44 px.
- `window.__tdt()` adds `tutorialOpen` and `tutorialStep` (1-based, `null` when closed).
- Hub files (append-only blocks): `CLAUDE.md` `## WQ-056` block (entry, overlay, steps, sounds, test hooks) and one
  line in its `index.html` table; `docs/CLASS_USE.md` one line pointing students to **How it works**;
  `docs/DECISIONS.md` `Claude (proposed)` rows for anything decided beyond this text (numbers from
  `python scripts/wq.py next`). Screenshots of the built tutorial (each step at 844×390, the entry, one portrait step)
  go in `docs/screenshots/wq-056/` beside the mockup ones.
- Out of scope: mirroring the pictures for left-handed students (step 1's text points to Settings → Shooting hand);
  per-drill tutorials (the picker already has diagrams); any engine or recorder change; auto-opening or "seen" flags
  (D-140 c). Touches `index.html`: do not run in parallel with another item that edits it (WQ-050).

**Acceptance.**
- Agent-verifiable, in a new `WQ-056` section of `tests/smoke.js`: the start screen shows **How it works** and no
  tutorial is open at load, and it never opens after a reload or after Start; clicking it opens `#tutorialOv` at step
  1; **Next** ×7 reaches step 8 and there are exactly eight steps; **Back** goes back; **Skip** returns to the start
  screen with the engine untouched; step 8's **Start** closes the tutorial and the trainer starts as from `#startBtn`;
  holding the step 3 button sets `Snd.alarm.kind === 'move'` and releasing clears it (step 6: `'180'`); no step's text
  contains "drift"; at 844×390 `#tutorialOv` does not scroll on any step; nothing new in `localStorage`. The WQ-044
  dialog check covers `tutorialOv` too (add it to the list at `tests/smoke.js:2123`). `npm test` passes; every
  recording replays to identical events; engine `VERSION` unchanged.
- Owner-verifiable: on an iPhone (Safari) and an Android phone (Chrome): open **How it works**, step through all eight,
  hold each **Hold to hear** button and hear the sound at the set volume (on the iPhone with the silent switch on);
  **Start** from step 8 starts the trainer with sound; with Reduce Motion on, the pictures are still.

**Verification.** The smoke section and `npm test` output; the screenshots in `docs/screenshots/wq-056/`; the owner's
two phone reports in the completion entry (the item returns `blocked:owner-machine` for that half).

---

### WQ-059 Sound Recovery — Resume suspended sound and show when it is off

- **Status:** queued · **Priority:** P1 · **Size:** M · **Track:** platform · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** — · **Blocks:** WQ-066

**Context.** Review P1 / U-10 (`docs/review-2026-12-22/page.md`, `verify-page-ux.md`): the page calls `Snd.resume()` only from Start, Settings, Set downrange and Test sound. With a suspended AudioContext the screen shows ALARM and the phone is silent.

**Scope.**
- Resume the context on `visibilitychange` to visible and on every `touchend` / `pointerup`; listen to `statechange`; handle a rejected `resume()`.
- While training and the context is not `running`, show a notice (TAP FOR SOUND, D-147).
- Schedule no tone while the context is not running: tones queued on a suspended context all play at once on resume (peak 3.72 against 0.39). Restart an alarm that is still active after a resume.
- Out of scope: the visual redesign (WQ-073).

**Acceptance.**
- A smoke check suspends the context and shows the notice, recovery on a tap, and one restarted alarm with no burst.
- *Owner-verifiable:* Both phones: receive a call or lock the phone in training, return, and hear the alarm.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-060 Finger-Down Buttons — Make every button work while another finger touches the screen

- **Status:** queued · **Priority:** P1 · **Size:** M · **Track:** ui · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** — · **Blocks:** WQ-066

**Context.** Review U-01: buttons listen for `click`, which the browser does not send for a second finger. The gear, Set downrange and Again do not respond while a finger rests on the frame or grip.

**Scope.**
- One shared button handler for the page (pointer events with capture, movement tolerance, no double activation, keyboard click kept). Start must keep the user activation that motion permission, audio and fullscreen need.
- A touch that starts on a button never reaches the engine.
- Out of scope: changes to the one-finger rule of the engine (D-113, D-115).

**Acceptance.**
- CDP two-finger smoke checks for each trainer control and for Again, with the first finger still down.
- *Owner-verifiable:* Both phones: one finger on the frame, tap the controls with another.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-061 Trigger Before Frame — Alarm when the trigger is touched before the frame

- **Status:** queued · **Priority:** P1 · **Size:** S · **Track:** alarm · **Env:** any
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** — · **Blocks:** WQ-066

**Context.** Review E2 and D-149 (Ricky): all alarm logic sits behind `st.armed`, but a shot does not. After Start or a pause, a finger that goes straight to the trigger causes no alarm and the shot counts.

**Scope.**
- Trigger contact while not armed starts the `move` alarm at once; it stops when the finger is on the frame. A shot in this state does not count, is not graded and does not enter a drill.
- Bump `VERSION`; changelog; a synthetic recording for the case.
- Out of scope: other alarm rules.

**Acceptance.**
- Engine tests for the state after Start and after a pause. All earlier recordings replay to identical events.
- *Owner-verifiable:* Both phones: start with the finger on the trigger.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-062 Motion Health — Never show SAFE or a grade without rotation data

- **Status:** queued · **Priority:** P1 · **Size:** M · **Track:** platform · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** — · **Blocks:** WQ-066, WQ-076

**Context.** Review E1, E5, E4 and D-151: null rotation rates count as 0, so a phone with no gyroscope shows SAFE while the 180 rule and the drift limit are dead, and a press with no data is graded Clean.

**Scope.**
- Engine: track the time of the last non-null rotation rate; expose it in state; a shot without fresh rotation data is `Not measured` and is left out of the grade counts; Set downrange is refused.
- Page: the no-motion check needs rotation data, not any sample. Demo state DEMO: NO ALARMS, never green SAFE (replaces D-124).
- Show a notice when `axisEst` names another order with at least 8 windows and a margin of at least 10. Do not switch the mapping (D-52, D-57).
- Out of scope: the new recovery pages (WQ-076).

**Acceptance.**
- Engine and smoke checks for null rates with live gravity, a single all-null event, a stalled stream, and recovery. Recordings replay unchanged.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-063 Rotate Page Escape — Give the rotate page help and a way back

- **Status:** queued · **Priority:** P1 · **Size:** S · **Track:** ui · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** — · **Blocks:** WQ-066, WQ-076

**Context.** Review P2, U-02, U-03: with rotation lock on, the rotate page has no button and no hint, and it covers results, summary and Settings.

**Scope.**
- Show it only over the trainer. Add rotation-lock help for iPhone and Android and a Back button. When Start is tapped in portrait show it at once; keep the 3 s hold of D-60 once landscape has been seen.
- Out of scope: a trainer that draws rotated in portrait.

**Acceptance.**
- Smoke checks at 390x844 for the button, for results and Settings that stay visible, and for the D-60 hold.
- *Owner-verifiable:* iPhone with rotation lock on: follow the page.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-064 Trigger Travel Migration — Remove the stored 35 px trigger travel once

- **Status:** queued · **Priority:** P1 · **Size:** S · **Track:** platform · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** — · **Blocks:** WQ-066

**Context.** Review Q-33: the v1 settings migration drops only `jerkMs === 500`, so phones that saved settings before 2026-10-21 keep `pullPx` 35 instead of 60.

**Scope.**
- Drop `pullPx` 35 in the v1 migration and clear a stored v2 value of exactly 35 one time. A value of 35 chosen afterwards stays.
- Out of scope: other settings.

**Acceptance.**
- Smoke checks for v1, for v2, and for a later choice of 35.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-065 Session Clean-Up — Clear what the next student must not inherit

- **Status:** queued · **Priority:** P1 · **Size:** S · **Track:** ui · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** — · **Blocks:** WQ-066

**Context.** Review U-06, P10, P11, P17: New session keeps downrange, Restore defaults drops the session, a recording continues after Change drill, and a mouse release over a button leaves a phantom finger.

**Scope.**
- New session makes a fresh engine after any recording has stopped. Restore defaults updates `S` in place and keeps the session. Leaving the trainer stops a recording and keeps it. Handle `mouseup` before the UI check.
- Out of scope: Next student (WQ-078).

**Acceptance.**
- One smoke check for each point.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-066 Test Harness — Share one fast test harness and split the suites

- **Status:** queued · **Priority:** P1 · **Size:** L · **Track:** hygiene · **Env:** any
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-059, WQ-060, WQ-061, WQ-062, WQ-063, WQ-064, WQ-065 · **Blocks:** WQ-067, WQ-068, WQ-069, WQ-071

**Context.** Review R1 to R4: 82% of browser test time is drills in real time, one timing check fails at random, helpers are copied for each section, and Safari is not covered.

**Scope.**
- `tests/lib/` with page, touch, motion and wait helpers, a simulated clock (`page.clock`) and a local HTTP server. One file per subject, a runner with a name filter and parallel workers.
- Move engine rules to Node tests. Keep real-time checks for sound timing, portrait hold and class beeps.
- One WebKit file that opens every screen in both orientations.
- CI: jobs per group, concurrency, timeout, artifacts.
- Out of scope: changes to product code; edits to recordings.

**Acceptance.**
- Every old check maps to a new check or to a written reason for removal. `npm test` passes three times in a row. The wall time is recorded.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-067 Engine Comparison Test — Compare engine changes with a frozen engine

- **Status:** queued · **Priority:** P1 · **Size:** M · **Track:** hygiene · **Env:** any
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-066 · **Blocks:** WQ-072, WQ-085

**Context.** Review E6: `tests/replay.js` caught 6 of 23 deliberate engine faults.

**Scope.**
- `tests/differential.js`: the frozen engine as a fixture against the working copy over all recordings and seeded random sessions. Compare full events, path, final state, tallies and runs. Add targeted logs for the fault types that survive.
- Out of scope: behavior changes.

**Acceptance.**
- Reinsert the 23 faults of the review (or equal ones): at least 21 are caught. The run takes under a minute.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-085 Grading Origin — Grade every shot from the start of the pull

- **Status:** queued · **Priority:** P1 · **Size:** S · **Track:** alarm · **Env:** any
- **Added:** 2026-12-22 by the restructure plan (D-152)
- **Depends on:** WQ-067 · **Blocks:** —

**Context.** D-152 (Ricky). Outside Transitions the aim origin is taken when the finger touches the trigger, so slow settling before the pull is graded Moved (review E9).

**Scope.**
- Use `retakeOrigin` for every drill and for Freestyle, not only for a def with `onTriggerFree`.
- `VERSION`, changelog, and a list of the recordings whose grades change.
- Out of scope: the alarms and the limits of the grades.

**Acceptance.**
- Engine tests: settle, wait, pull is Clean; movement during the pull is not. The comparison test shows grade and trace differences only.
- *Owner-verifiable:* settle slowly on the trigger, then press straight: Clean.

**Verification.** `npm test`; report counts and each recording whose outcome changes.

---

### WQ-068 Release Identity — Give the page one release number and complete file sets

- **Status:** queued · **Priority:** P1 · **Size:** L · **Track:** platform · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-066 · **Blocks:** WQ-069, WQ-071, WQ-072

**Context.** Review P3, P4, P9, P12, E15, R6 and both verifier files: a page and an engine of different versions can load together, the worker has no timeout, and four pages shipped as Engine 0.18.1.

**Scope.**
- An app version apart from the engine `VERSION`; shown on the page and stored in recordings. Every asset link carries it.
- `sw.js` at one fixed URL with its release number and file list inside; the set is installed whole and served from one cache; the page request falls back after about 2.5 s or on an error status.
- Test the path from the installed `sw.js?v=0.18.1` worker. A cached page must not pin a phone to an old release.
- Register at load. A message with a reload button when a script does not load.
- Out of scope: a push to `release`.

**Acceptance.**
- Node test: links, list, version and files agree. Browser tests: old worker to new release, offline, stalled server, 503, mixed versions refused.
- *Owner-verifiable:* Both phones: the first release after this item arrives within two loads.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-069 Gated Release — Test before the public page changes, and describe the return

- **Status:** queued · **Priority:** P2 · **Size:** S · **Track:** hygiene · **Env:** any
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-066, WQ-068 · **Blocks:** —

**Context.** Review R5: the public page changed while the tests for the same commit failed.

**Scope.**
- A manually started workflow that runs all suites and then moves `release` and sets the tag, with an input that confirms the phone check. `docs/RELEASE.md` with release and return steps.
- Out of scope: the Pages source setting; running the workflow.

**Acceptance.**
- The workflow file is valid and its steps are documented. Whether a workflow push starts a Pages build is stated with its source.
- *Owner-verifiable:* Run it for the first release.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-070 Document Trim — Shorten CLAUDE.md and correct stale documents

- **Status:** queued · **Priority:** P2 · **Size:** M · **Track:** docs · **Env:** any
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** — · **Blocks:** —

**Context.** Review R7, R8, R10: `CLAUDE.md` is 60 KB, its item blocks may not be corrected, and some contradict the code.

**Scope.**
- `CLAUDE.md` of about 150 lines: purpose, constraints, rules, commands, map of documents. Current facts go to `docs/spec/` and `docs/ARCHITECTURE.md` by subject. Replace the append-only rule in `BRIEF_RULES.md` and `PROJECT.md`.
- Correct the statements that R8 and R10 list. This item rewrites `CLAUDE.md`.
- Out of scope: `docs/CLASS_USE.md` (WQ-083); history documents.

**Acceptance.**
- No fact is lost without a stated reason. `wq.py check` passes. Links resolve.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-071 Page Split — Move the page into css/ and js/ files

- **Status:** queued · **Priority:** P1 · **Size:** L · **Track:** hygiene · **Env:** any
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-066, WQ-068 · **Blocks:** WQ-073, WQ-075, WQ-076, WQ-079

**Context.** D-148 (Ricky), I-13, review P8: 1,782 lines in one file.

**Scope.**
- Plain `<script src>` files, each in its own closure with one shared namespace, by the file map in `docs/review-2026-12-22/page.md`. Move only; element ids and `window.__tdt()` stay. Then one screen table that derives the pause rule, Back, focus and `inert` (review P7, P15, P6).
- Render the trainer only when it shows (P13). Same order of pause, `f` row, tick and render in each frame.
- Out of scope: new screens; engine.

**Acceptance.**
- All suites pass. Recordings and round trips are identical. The page opens from disk.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-072 Engine Split — Split the engine and give drills one interface

- **Status:** queued · **Priority:** P1 · **Size:** L · **Track:** hygiene · **Env:** any
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-067, WQ-068 · **Blocks:** WQ-073

**Context.** D-148 (Ricky), review E7, E8, E14: drill behavior is spread over nine core functions.

**Scope.**
- Plain files that load in the browser and in Node, by the module map in `docs/review-2026-12-22/engine.md` (zones and math, axis estimate, grading, schedule, drills, recording). Touch, trigger and alarm logic stay together.
- Two drill families behind one interface; `status()` for the current drill step; `view()` for what the page reads.
- Out of scope: behavior changes; `VERSION` stays.

**Acceptance.**
- The comparison test shows exact equality.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-073 Trainer Screen — Show one large command and Pause on the trainer

- **Status:** queued · **Priority:** P1 · **Size:** L · **Track:** ui · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-071, WQ-072 · **Blocks:** WQ-074, WQ-077, WQ-080, WQ-084

**Context.** D-146, D-147 (Ricky). Review U-07, U-12, U-16, E3. Design: `docs/mockups/gui-redesign/` (prototype `app.js`, `style.css`, `pics.js`; images `images/NN-*.png`), images 14 to 29, 52, 53, 54.

**Scope.**
- One pure function from engine state and drill step to command, icon and tone, with a Node test for every row of image 52.
- Slide command, frame and trigger pictures, notices for two fingers, sound and motion, Set downrange with hold to set again, shot dial after a Freestyle shot. Mirror for the left hand. Zones do not move.
- Out of scope: Pause contents (WQ-074).

**Acceptance.**
- Layout checks at 852x340, 667x331 and 892x360 for both hands. Screenshots match the draft.
- *Owner-verifiable:* Both phones: readable at arm's length; command fits.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-074 Pause and Drill List — Restart in 2 taps and change drill in 3

- **Status:** queued · **Priority:** P1 · **Size:** L · **Track:** ui · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-073 · **Blocks:** WQ-078, WQ-080, WQ-081, WQ-084

**Context.** D-146 (Ricky; replaces D-145 and WQ-058). Review U-04, U-14, U-19, P5, P6. Design: images 06 to 09 and 30 to 34.

**Scope.**
- Pause: Change drill, Restart, Finish, Next student, Resume in Freestyle, How it works, Settings. Drill list starts a drill on a tap; How opens its page. Shots, downrange and class code stay.
- Android Back pauses during training. Drill pages use the words of the trainer.
- Out of scope: Next student page (WQ-078).

**Acceptance.**
- Tap counts are tested: restart 2, other drill 3.
- *Owner-verifiable:* Both phones: reach with the support hand; Back gesture.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-075 Home Screen — Fit the start screen on one screen

- **Status:** queued · **Priority:** P1 · **Size:** M · **Track:** ui · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-071 · **Blocks:** WQ-081, WQ-084

**Context.** D-146. Review U-05, U-17, P16. Design: images 01 to 05.

**Scope.**
- Home for landscape and portrait, hand choice, sound line, drill card, Join class, About page with the full disclaimer, privacy, Ko-fi and source links.
- Out of scope: class link (WQ-081).

**Acceptance.**
- No scrolling at the four sizes. Start, hand and drill are visible.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-076 Problem Pages — Tell the student how to repair motion access and rotation

- **Status:** queued · **Priority:** P1 · **Size:** M · **Track:** platform · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-071, WQ-062, WQ-063 · **Blocks:** WQ-084

**Context.** Review U-08; design images 10 to 13, 26, 34. Takes over the screens of WQ-045, WQ-050 and WQ-054.

**Scope.**
- A page for refused or missing motion data with steps for iPhone and Android, Go on without alarms, and a way back from Pause. The rotate page in the new style.
- Out of scope: engine.

**Acceptance.**
- Smoke checks for denied permission, no data, and recovery.
- *Owner-verifiable:* iPhone: Don't Allow, then follow the steps. Pixel: block Motion sensors, then follow the steps.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-077 Results Screens — Lead with one verdict and one tip

- **Status:** queued · **Priority:** P2 · **Size:** M · **Track:** ui · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-073 · **Blocks:** WQ-084

**Context.** Review U-21; includes WQ-057 (D-144). Design: images 35 to 37.

**Scope.**
- Drill results and Finished with a verdict line, one tip, details second, and the same action names. D-45 is stated once.
- Out of scope: new measurements.

**Acceptance.**
- No scrolling at the four sizes for each drill. Pure result functions have Node tests.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-078 Next Student — Hand the phone over in 3 taps

- **Status:** queued · **Priority:** P2 · **Size:** S · **Track:** ui · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-074 · **Blocks:** WQ-084

**Context.** Review U-06, U-17. Design: image 38.

**Scope.**
- Choose the hand, clear shots and downrange, keep drill and class code, start.
- Out of scope: storage of names.

**Acceptance.**
- A smoke check for what is cleared and kept.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-079 Settings Split — Show four student settings and move the rest to Advanced

- **Status:** queued · **Priority:** P2 · **Size:** M · **Track:** ui · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-071 · **Blocks:** WQ-084

**Context.** Review U-15. Design: images 39 and 40.

**Scope.**
- Student settings and Advanced; no decision numbers in the text; question before Restore defaults; the recorder under Advanced.
- Out of scope: default values.

**Acceptance.**
- Every setting remains reachable. Stored settings load unchanged.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-080 Tutorial Update — Correct the hold and teach Pause

- **Status:** queued · **Priority:** P2 · **Size:** M · **Track:** ui · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-073, WQ-074 · **Blocks:** WQ-083, WQ-084

**Context.** Review U-11, U-22; D-140, D-143, D-150. Design: images 41 to 43.

**Scope.**
- New pictures in the style of the trainer, mirrored for the left hand; step 1 corrected; step 7 is Stop, restart, change drill. Eight steps.
- Out of scope: opening by itself.

**Acceptance.**
- No clipping at 852x340.
- *Owner-verifiable:* Both phones: pictures and Hold to hear.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-081 Class Link — Set drill, code and sensitivity from a link

- **Status:** queued · **Priority:** P1 · **Size:** M · **Track:** drills · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`) · **Updated:** 2026-12-22: do not start before class mode is designed again (D-154); a schedule that depends on the clocks of the phones is not usable.
- **Depends on:** WQ-075, WQ-074 · **Blocks:** WQ-082, WQ-084

**Context.** D-150, I-14. Review U-09, E13. Design: images 04, 05.

**Scope.**
- URL fragment with class, drill and sensitivity; valid values only; a session layer over the settings that is never stored; Leave class. Code of at most 8 letters or digits; stays until Leave class (replaces D-139).
- Out of scope: a network call.

**Acceptance.**
- Checks for bad input, for no stored change after Settings, and for old codes.
- *Owner-verifiable:* Both phones: scan and run Low Ready together.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-082 Instructor Page — Show the class setup on a projector

- **Status:** queued · **Priority:** P2 · **Size:** L · **Track:** ui · **Env:** browser
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`) · **Updated:** 2026-12-22: do not start before class mode is designed again (D-154); a schedule that depends on the clocks of the phones is not usable.
- **Depends on:** WQ-081 · **Blocks:** WQ-083, WQ-084

**Context.** D-150. Design: images 44 to 50.

**Scope.**
- A static page with drill, code, sensitivity, a QR code made in the page, and Run and Change drill views from the same command table as the phones. No countdown.
- Out of scope: a library.

**Acceptance.**
- The QR code decodes to the link in an independent decoder (test only).
- *Owner-verifiable:* Scan from the back of the room.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-083 Class Documents — Write the student card and the instructor guide

- **Status:** queued · **Priority:** P2 · **Size:** M · **Track:** docs · **Env:** any
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-080, WQ-082 · **Blocks:** WQ-084

**Context.** Review R9. Design: image 51.

**Scope.**
- Printable student card, instructor guide with a problem table, developer notes moved out of `docs/CLASS_USE.md`, README text and pictures.
- Out of scope: product code.

**Acceptance.**
- Each button name in the documents exists in the page (test).

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

### WQ-084 Final Phone Pass — Check the finished app on both phones

- **Status:** blocked:owner-machine · **Priority:** P1 · **Size:** M · **Track:** recordings · **Env:** owner-machine
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`)
- **Depends on:** WQ-073, WQ-074, WQ-075, WQ-076, WQ-077, WQ-078, WQ-079, WQ-080, WQ-081, WQ-082, WQ-083 · **Blocks:** —

**Context.** Plan section 5, Round 7. Takes over the open recordings of WQ-006 and the phone lines of the redesign items.

**Scope.**
- Follow `docs/PHONE_CHECK.md`. Record the drill set of D-76 and one recording for each timed drill. Hand the phone to a person who has never seen it.
- Out of scope: —

**Acceptance.**
- `docs/PHONE_CHECK.md` exists with one ordered list.
- *Owner-verifiable:* All lines of the list on the iPhone 15 and the Pixel 11.

**Verification.** `npm test`; report counts, recordings whose outcome changes, and screenshots where the screen changes.

---

## Parking lot

Ideas noted but not yet turned into items (an exploratory session may promote one with `work-queue-add`):

- **Class beeps for all drills** (rest of I-29 Class Code): waits for the WQ-051 Class Code Beeps phone check.
- **New drills** (I-15 to I-28, I-32): after WQ-084 Final Phone Pass; I-15 Shoot No-Shoot Drill is recommended first.
