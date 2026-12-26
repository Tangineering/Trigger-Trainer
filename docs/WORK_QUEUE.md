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
  phrase after its ID (`WQ-086 Class Code Removal`). Sessions write the ID
  and the name together whenever they refer to an item in text for Ricky.
  Rules in `work-queue-add`, "Field rules".

```yaml
next_id: WQ-088
updated: 2026-12-26
```

## Index

| ID | Name | Title | Pri | Size | Status | Depends on | Track |
|----|------|-------|-----|------|--------|------------|-------|
| WQ-087 | Slide to Frame | Let the trigger finger slide back onto the frame without a lift | P1 | M | blocked:owner-machine | — | alarm |
| WQ-006 | Second Phone Recordings | Record axis and clean-press drills on an iPhone and a second Android phone | P1 | S | blocked:owner-machine | — | recordings |
| WQ-042 | GitHub Repo Metadata | Set the GitHub repository description, topics, website and social preview | P2 | S | blocked:user | — | docs |
| WQ-047 | Main Branch Protection | Protect main: require a pull request and the replay check | P2 | S | blocked:owner-machine | — | hygiene |
| WQ-084 | Final Phone Pass | Check the finished app on both phones | P1 | M | blocked:owner-machine | — | recordings |

Status values: `queued` · `claimed:<session or round>` · `blocked:<what>` ·
`blocked:user` (needs a decision only the owner can make — the item says which)
· `blocked:owner-machine` (needs data, hardware or a platform only the owner
has — the item says exactly what to run).

Mechanical edits (claim, un-claim, archive, invariant check) go through
`python scripts/wq.py …` (any Python 3, stdlib only); see `work-queue-run`.

Tracks: axis · platform · recordings · grading · alarm · layout · decisions · docs · ui · drills · hygiene

---

## Items

### WQ-087 Slide to Frame — Let the trigger finger slide back onto the frame without a lift

- **Status:** blocked:owner-machine · **Priority:** P1 · **Size:** M · **Track:** alarm · **Env:** any
- **Added:** 2026-12-26 by Ricky's request in the release 1.0.0 session · **Updated:** 2026-12-26: the agent half landed (63c5762, 940eedf, 85850e1, ff59128; release 1.1.0, 7fbefa1; round-20261226-1). No recording changes. Remaining, for the owner: steps 29 to 31, 61 and 62 of `docs/PHONE_CHECK.md` on the iPhone and the Android phone; look for a shot by accident on the way up to the frame, and for a finger that misses the frame because it slides up behind it (I-37 Slide Behind the Strip)
- **Depends on:** — · **Blocks:** —

**Context.** A finger may slide from the frame to the trigger, but not back: D-75 Trigger Wins says that a touch that engaged the trigger never counts as frame contact until it is lifted. Ricky, 2026-12-26: "I want to change it so that sliding to the frame is accepted as well without raising the finger off the screen first. This is the main usability trip up I'm seeing with new users."

D-75 exists because a finger can drift into the frame strip during a press. The strip ends at y = 0.544 and the trigger zone starts at y = 0.574. Measured over every recording on 2026-12-26, a finger that engaged the trigger entered the strip two times: `iphone-15/tdt-jerked-press-2026-10-21-03-36-36` (452 ms, 2.7% of the strip height deep, after a shot) and `iphone-15/tdt-press-wobble-2026-10-21-03-36-52` (503 ms, 7.4% deep). A handover at the edge of the strip removes a shot from the first recording. A handover at a depth of 20% (about 20 px) changes neither, needs no delay, and keeps a fast string at the edge of the strip working.

**Scope.**
- `engine/settings.js`: a constant in `K`, for example `SLIDE_IN_FRACTION: 0.2`, the part of the height of the frame strip, measured from its lower edge.
- `engine/core.js`, `updateTrigger()`: when the touch of `st.trig` lies in `ZONES.rest` and is at least that deep, call `endTrigger(t)` and leave the trigger disengaged. The same touch keeps control (`resolveControl()`) and `restTouch()` then counts it as frame contact at the next tick. This applies in every state: at rest, after a shot, during a pull, in an alarm, in every drill, and before arming (it then ends the alarm of D-149 and arms). No shot may break in the touch call that hands over.
- A finger less deep than that stays on the trigger, as now. Its help text (`infoFor()` in `js/command.js`, `stripText` in `js/trainer-view.js`) must no longer ask for a lift: tell the student to slide the finger higher onto the frame. Keep `triggerOnFrame`, `slidSince()` and `slidOff()` for this case.
- The same finger can slide back to the trigger and engage it again, with a new zero point of the pull.
- The one-finger rule (D-113, D-115) stays: a second finger still counts for nothing.
- `VERSION` in `engine.js` becomes 0.22.0. State the differences in `tests/differential-intended.js`; adapt the fault for D-75 in `tests/differential-faults.js`. Follow `docs/spec/tests.md`.
- Tests: `tests/engine/alarm.test.js`, `tests/engine/command.test.js`, `tests/replay.js` (the D-75 check), `tests/browser/trainer.test.js`, and new checks for each state above, both hands, the depth just below and above the limit, and the way back to the trigger. Change an old expectation only where this item changes the rule.
- Documents: every statement that becomes wrong in `docs/spec/` (`behavior.md` sections 3, 4, 5 and 9, `page.md`), `docs/ARCHITECTURE.md`, `docs/CLASS_USE.md`, `docs/PHONE_CHECK.md` (steps 30, 31, 61; keep the step numbers), `card.html`, code comments. Add lines under `[Unreleased]` in `CHANGELOG.md`.
- `docs/DECISIONS.md`: row D-192 Slide to Frame (Ricky, 2026-12-26, amends D-75 and D-149, with the quote above) and row D-193 Slide to Frame Details (`Claude (proposed)`: the depth, its evidence, the text, and other choices). Update the status of D-75 and D-177 only.
- Out of scope: the zones, the pull distance, the grading, the release number, `docs/WORK_QUEUE.md`, `docs/WORK_COMPLETED.md`, and any edit of a recording.

**Acceptance.**
- A finger that slides from the trigger to the middle of the strip gives frame contact at the next tick: `trigOff`, then `ok`, or `alarmStop` with `ok` or `armed`. Movement is then safe.
- A press or string with the finger in the lowest 20% of the strip fires and counts as before.
- No recording of a real phone changes its events, shots or grades. If one does, the report names it and the reason.
- `npm test` passes, apart from checks that the environment cannot run; the report names each one.
- *Owner-verifiable:* on a phone, sliding down to the trigger and up to the frame works without a lift, and a slide back does not fire a shot by accident.

**Verification.** `npm run test:replay`, `npm run test:diff`, `node tests/differential.js --faults`, `npm test`, with counts.

---

### WQ-006 Second Phone Recordings — Record axis and clean-press drills on an iPhone and a second Android phone

- **Status:** blocked:owner-machine · **Priority:** P1 · **Size:** S · **Track:** recordings · **Env:** owner-machine
- **Added:** 2026-10-20 by recordings-review session · **Updated:** 2026-12-23: rewritten after the final review; the phone checks of earlier rounds are in `docs/PHONE_CHECK.md`
- **Depends on:** — · **Blocks:** —

**Context.** The recordings of 2026-10-20 and 2026-10-21 were made with an older layout and older rules (D-76). Q10 Long-Drill Gyro Drift needs one run of 3 minutes on the iPhone 15.

**Scope.**
- Owner: the part "Recordings" of `docs/PHONE_CHECK.md` on the Pixel 11 and the iPhone 15. Save the files in the folder of the phone in `tests/recordings/`.
- Agent, after the new files are in: move the old files of that phone to a folder `legacy/`. Let `tests/replay.js` skip the label expectations there, and describe the rule in `docs/RECORDINGS.md`. Tighten the expectations of D-67 if the new files permit it.
- Out of scope: a change of the engine; an edit of a recording. The rest of the set of the Samsung S20+ is optional.

**Acceptance.**
- *Owner-verifiable:* a new set for each phone, and a drift run on the iPhone.
- `npm run test:replay` passes, and Q10 has its result: below 5° at each rest closes it, more than 10° opens I-02 again.

**Verification.** The output of `npm run test:replay`, with each recording whose outcome changes.

---

### WQ-042 GitHub Repo Metadata — Set the GitHub repository description, topics, website and social preview

- **Status:** blocked:user · **Priority:** P2 · **Size:** S · **Track:** docs · **Env:** any
- **Added:** 2026-10-25 by public-release review session · **Updated:** 2026-12-23: an agent can set the texts after Ricky agrees
- **Depends on:** — · **Blocks:** —

**Context.** The public repository has no description, no website and no topics (checked 2026-12-23). Search and link previews show a bare name.

**Scope.**
- After Ricky agrees to the texts, an agent sets them with `gh repo edit`.
- Description: "Free phone-based trigger-finger discipline trainer for pistol classes. No install, no accounts, no data collection."
- Topics: `firearms-training`, `dry-fire`, `trigger-discipline`, `pwa`, `devicemotion`, `static-site`, `github-pages`, `javascript`, `training-aid`.
- Website: `https://tangineering.github.io/Trigger-Trainer/`, after Q21 Custom Domain is answered.
- Owner: the preview picture of 1280×640 in Settings → General → Social preview, from a screenshot of the new trainer.
- Out of scope: the rules for the branches (WQ-047 Main Branch Protection).

**Acceptance.**
- `gh repo view` shows the description, the website and the topics.
- *Owner-verifiable:* a link to the repository shows the picture.

**Verification.** The output of `gh repo view`.

---

### WQ-047 Main Branch Protection — Protect main: require a pull request and the replay check

- **Status:** blocked:owner-machine · **Priority:** P2 · **Size:** S · **Track:** hygiene · **Env:** owner-machine
- **Added:** 2026-10-25 by public-release review session · **Updated:** 2026-12-23: rewritten for the branch `release` and the release workflow
- **Depends on:** — · **Blocks:** —

**Context.** Nothing prevents a force push to `main` or `release`, or their deletion. The public page is served from `release`.

**Scope.**
- Owner, in Settings → Rules → Rulesets: one rule for `main` and `release` that blocks force pushes and deletion. The release workflow only moves `release` forward, so it still works.
- Optional: require the checks `replay`, `browser` and `webkit` for a pull request to `main`, with a bypass for the owner. The commits of the queue go straight to `main`.
- Switch the rule off for a return to 0.18.1 (`docs/RELEASE.md`, section 5).
- Out of scope: required reviews.

**Acceptance.**
- *Owner-verifiable:* the rule is active, and the next `queue:` commit still lands.

**Verification.** `gh api repos/Tangineering/Trigger-Trainer/rulesets` shows the rule.

---

### WQ-084 Final Phone Pass — Check the finished app on both phones

- **Status:** blocked:owner-machine · **Priority:** P1 · **Size:** M · **Track:** recordings · **Env:** owner-machine
- **Added:** 2026-12-22 by the restructure plan (`docs/PLAN_2026-12-22.md`) · **Updated:** 2026-12-23: a short release check, and a full check that no release needs
- **Depends on:** — · **Blocks:** —

**Context.** Plan section 5, Round 7. The new page has never run on a real phone. The list holds the phone half of WQ-023, WQ-031, WQ-037, WQ-043, WQ-045, WQ-050, WQ-054, WQ-056 and WQ-073 to WQ-083.

**Scope.**
- Before release 1.0.0: the section "Release check" of `docs/PHONE_CHECK.md` at the test address (`docs/RELEASE.md`, "Test address").
- After it, over weeks and classes: the section "Full check". It includes the student with the Pixel 9 (GrapheneOS, Vanadium) and a person who has never seen the trainer.
- Out of scope: the new recordings (WQ-006 Second Phone Recordings).

**Acceptance.**
- *Owner-verifiable:* no step of the release check with "Stop" fails on the iPhone 15 and the Pixel 11.
- *Owner-verifiable, does not block the release:* the full check is complete, and each failed step is a queue item.

**Verification.** The owner names the failed steps by number.

---

## Parking lot

Ideas noted but not yet turned into items (an exploratory session may promote one with `work-queue-add`):

- **Beep button for the instructor** (I-35): a page with one button that gives the start beep once or repeatedly; waits for class experience.
- **New drills** (I-15 to I-28, I-32): after WQ-084 Final Phone Pass; I-15 Shoot No-Shoot Drill is recommended first.
