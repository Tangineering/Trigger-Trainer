## repo
The foundations are good and should be kept:
- The engine/page split holds. 47 recordings plus about 250 in-memory checks replay in 0.7 s.
- CHANGELOG, decision attribution, `scripts/wq.py` (its `check` passes) and an exact Playwright pin.
- CI caught a real recorder problem on 2 November.

What limits a large restructure:

1. **Tests are slow and flaky because drills run in real time.** In CI run 41543862794 the browser suites take about 410 s. About 337 s (82 %) is drill sections waiting for beeps and stepping 16 ms samples one call at a time. The same commit (a70f46d) passed twice and failed once, on a timing tolerance. My virtual-clock probe ran full Low Ready, Bill and Box runs in about 6, 2.5 and 5 s.

2. **`smoke.js` tests mostly engine logic through the browser and repeats its helpers per section.** Moving or renaming UI will break hundreds of checks unless a shared harness comes first.

3. **`CLAUDE.md` is 60 KB.** 55 % of it is per-item blocks that an append-only rule forbids anyone to correct. Some now contradict each other and the code.

4. **Release is not gated or identifiable.** Pages deployed while the test run for that commit failed. Four page changes share "Engine 0.18.1", and no tag exists.

5. **The queue is mostly landed work.** 12 of 14 items wait for scattered phone checks.

6. **`docs/CLASS_USE.md` does not explain changing drill mid-session.** It mixes instructor text with developer notes.

Recommended order: test harness, then documentation split, then UI restructure, then one consolidated phone pass and a gated release.

### R1 [test/high/L] 82 % of browser test time is drills running in real time
EV: Per-line timestamps of CI run 41543862794 (browser job 7m15s). Smoke is about 312 s: WQ-028 69.5, WQ-030 50.7, WQ-027 46.1, WQ-029 36.6, WQ-053 32.2, base 28.2, WQ-051 10.4. Roundtrip is about 98 s: WQ-051 36.6, WQ-028 26.5, WQ-029 13.1, WQ-030 9.8. Drill and class-code sections total about 337 of 410 s. Each 16 ms sample is one `page.evaluate` plus `waitForTimeout(16)` (tests/smoke.js:94-101, 468-475, 1202-1208, 1521-1527). Fixed `waitForTimeout` call sites in smoke.js add only about 37 s. Replay takes 0.7 s for 47 recordings. Probe (scratchpad/repo/probe.js, probe2.js): Playwright's `page.clock` with an in-page 16 ms motion source ran a full Low Ready run (19-23 s simulated) in 5.9-6.9 s, Bill in 2.2-2.7 s and Box in 5.0-5.3 s, with no page errors and no change to the product code.
IMP: Every agent round and every CI push costs 7 minutes. A large restructure needs many runs, so checks get skipped or batched.
REC: Use `page.clock.install` / `pauseAt` / `runFor` plus an in-page motion generator in one shared harness. Keep one or two real-time sections (portrait hold, one class-code beep against `Date.now`). Move engine-only assertions to Node (R3) and run section files in parallel. A total under 90 s looks reachable, but that is an estimate, not a measurement.
VERDICT: confirmed (medium) I reran the timing script on the CI log. The sections it printed match the finding (roundtrip WQ-051 36.6 s, WQ-028 26.5 s, smoke WQ-053 32.2 s), and the largest gaps are real-time drill waits. It is a developer cost, not a product fault. I did not rerun the virtual-clock probe. The under-90 s figure is the reviewer's estimate.

### R2 [test/high/M] The browser suite is flaky on timing tolerances
EV: Commit a70f46d has three runs of the `tests` workflow: success on main and on ccr-2462c09b-yizsgo, failure on release (run 41543865627). The failure was `WQ-027: deferred beep: it plays 350 ms after the finger returns (461 ms)`. The assertion accepts at most 350 + 100 ms of wall time (tests/smoke.js:785-788). WQ-036 fixed the same class of fault for only one block, by holding the clock (tests/smoke.js:78-92). docs/WORK_COMPLETED.md:384-386 records earlier intermittent failures. Of 65 runs since 2026-10-25, 3 failed; the other two (9435a40, 146c175) both failed `stopping returns to Settings at the recorder`.
IMP: A red run does not mean a defect, so `browser` cannot be a required check. The run on the release branch itself was the red one and was ignored.
REC: Run every timing assertion on the virtual clock and seed or stub `Math.random`. In three probe runs with a paused clock and a stubbed random, Low Ready's total was identical, and Bill and Box varied by at most 13 ms (less than one frame), so assert to one frame. Then make `browser` a required check. Upload a screenshot and the `__tdt()` state on failure.
VERDICT: confirmed (medium) The GitHub run list confirms a70f46d passed twice and failed once, and the 350 + 100 ms limit is at tests/smoke.js:788. The other two failures were not timing flakiness: they came from WQ-049's first CI runs, where the section top was at -0.22 px. Commit 066b0e5 fixed that in the test. So there is one proven timing flake, not a pattern of three.

### R3 [maintainability/high/L] smoke.js is one 2611-line function with copied helpers and no way to run one section
EV: tests/smoke.js is a single async function from line 18 to the end. Motion, press, wait, in-view and frame-observer helpers are rewritten per section with new prefixes: `dmotion`/`press`/`inView` (468, 478, 527), `lmotion`/`lpress` (860, 873, 890), `bmotion`/`bpress` (1202, 1215, 1231), `tmotion`/`tfire` (1521, 1539, 1548), `omotion` (1832), `amotion` (2168), `cmotion`/`cpress` (2292, 2442). tests/roundtrip.js:41-54 and 154-410 hold further copies. There is no section filter. tests/replay.js:137-922 is a second monolith: about 785 lines of per-drill engine checks attached to the recording runner. The WQ-031 change needed the same comment and fix pasted into several press helpers (479, 874, 1216).
IMP: A UI move or a changed touch rule means editing about ten copies. An agent changing the picker must run everything to see one result. Parallel items conflict in one file.
REC: Split before the UI restructure, using the layout in the proposal. Create `tests/lib/page.js` (open, touch, motion, press, waitFor, observe, inView, screenshots) and one file per screen or drill. Use a runner with a name filter and a process per file. Move drill rules, alarm rules and result arithmetic into Node engine tests, and leave the browser suite for wiring, layout and overlays. From WQ-027 on nearly every section already opens its own context (WQ-037 reuses the first one), so the split is mostly mechanical.
VERDICT: confirmed (medium) smoke.js is a single async function from line 18 to line 2611, with no section filter and 16 matches for file://. Splitting it before a UI restructure is sound. I did not audit every copied helper.

### R4 [test/medium/M] No WebKit coverage although iPhone Safari is a primary target
EV: The only launches are `chromium.launch()` (tests/smoke.js:19, tests/roundtrip.js:22). A search for `webkit` in tests/*.js and package.json finds nothing. Touch input depends on CDP, which is Chromium only. CLAUDE.md constraint 4 requires iPhone Safari.
IMP: A layout or syntax fault that appears only in Safari is found only on Ricky's phone or in class. A GUI redesign raises that risk.
REC: Add one WebKit file that loads the page at iPhone landscape and portrait sizes. It should open every overlay by tap, check that primary buttons are inside the viewport, and check for no page errors. Dispatch `TouchEvent`s in the page where needed. This does not replace the phone check. I did not run WebKit here.
VERDICT: confirmed (medium) No match for webkit in tests or package.json. Note that Playwright WebKit on Linux or Windows is not iOS Safari: it does not reproduce iOS audio unlock and interruption, the motion permission prompt, or Safari's toolbar height. It catches layout and syntax faults only.

### R5 [process/high/M] Pages publishes `release` without waiting for the tests
EV: Pages source is branch `release`, `/` (GitHub API). For a70f46d on release the Pages deployment started 2026-11-02T23:14:29Z and succeeded in 56 s. The `tests` run started at 23:14:30Z and failed after 5m52s. .github/workflows/test.yml has no deploy or gating job. `main` is not protected (API returns false; WQ-047 is open). docs/CLASS_USE.md says work reaches students only after the owner's phone check, but docs/WORK_COMPLETED.md:42 records that the owner asked for the 2 November push before the phone pass.
IMP: A bad push is on every student's phone within a minute. There is no written rollback, which matters most on a class day.
REC: Add a manual `release` workflow: run all suites, require a phone-check confirmation input, then fast-forward `release` and create the tag. Document rollback: revert on `main` and release again, or run the workflow with an older tag. Add a rule of no release within 24 hours of a class except a rollback.
ASK: May a GitHub Actions workflow with write permission move `release` and create tags, instead of your manual push?
VERDICT: confirmed (high) Confirmed through the GitHub API: Pages uses legacy branch builds from release, main is unprotected, and Pages deployed a70f46d while the test run on release failed. Two gaps in the fix: from memory, a push made with the workflow's GITHUB_TOKEN does not trigger a branch-based Pages build, so check this or use the Pages deploy action. Also, running the workflow with an older tag is not a fast-forward, so rollback by revert is the only option that fits the described workflow.

### R6 [process/high/M] The version shown does not identify the page a phone is running
EV: `VERSION` 0.18.1 (engine.js:15) was set in ebf8fca. Four later page commits kept it: 993e99c (WQ-053), 9242310 (WQ-050), 8c5a2c0 (WQ-054), fd548dc (WQ-056). README Deploy step 5 says to check a release by the `Engine x.y.z` line, which cannot tell these apart. sw.js:6-8 names the cache from the same version, and icons are cache-first, so a changed icon with an unchanged engine version never reaches a phone that cached it. package.json says 0.17.0. CHANGELOG.md says versions are tagged `vX.Y.Z`, but `git tag` and `git ls-remote` list no tags. Its [Unreleased] section holds features that are already on `release`.
IMP: In a class of twenty phones nobody can tell which ones have the new page. Bug reports and recordings carry an ambiguous version.
REC: Add an app version separate from the engine version and bump it on every release. Show it on the start screen, store it in recordings and use it as the service-worker cache key. Keep `VERSION` for replay identity only. Close [Unreleased] into a numbered section at each release. Remove the version from package.json or test that it matches.
VERDICT: confirmed (high) All four commits change index.html and not engine.js, and there are no local or remote tags. Using the app version as the worker cache key needs care: see E15. With cache-first and the current ?v= URL, phones never update.

### R7 [docs/high/M] CLAUDE.md is 60 KB because an append-only rule prevents edits
EV: CLAUDE.md is 610 lines, 60,040 bytes and 8,962 words. The `## WQ-NNN` blocks (lines 273-610) are 338 lines, about 55 % of the file. .claude/skills/work-queue-run/BRIEF_RULES.md makes CLAUDE.md append-only for agents: add a block headed by your item id; never rewrite another block. PROJECT.md repeats it. The Architecture part is also duplicated in docs/ARCHITECTURE.md, which says CLAUDE.md wins when they differ.
IMP: Every agent loads the whole history whatever its task. The file grows with every item, and nobody is allowed to correct an outdated block, so contradictions accumulate (R8).
REC: Cut CLAUDE.md to about 150 lines: purpose, constraints, the engine/page rule, commands, working rules and a map of which document to read for which task. Move the rest by subject, not by item, to docs/spec and docs/ARCHITECTURE.md, and make those the source of truth. Replace the append-only rule with: edit the section for the subject you changed, and the orchestrator resolves conflicts. Add a size check to `wq.py check`.
VERDICT: confirmed (medium) CLAUDE.md is 610 lines and 60,040 bytes; the item blocks are 338 lines and 32,971 bytes (55%). The append-only rule is in BRIEF_RULES.md:19 and PROJECT.md:93. It affects agents, not students.

### R8 [docs/medium/S] CLAUDE.md contains statements that contradict each other and the code
EV: (a) The WQ-045 block says the banner `never pauses the engine`. The WQ-050 block and index.html:1115-1117 pause it and open Settings. (b) The WQ-044 block says there are five dialog overlays; index.html has six (296, 324, 396, 411, 431, 443). (c) The WQ-050 block lists five overlays in `overlayOpen()`; index.html:1088 also has `tutorialOv`. (d) The WQ-045 block gives a feature-check-only order for the fix line, which WQ-054 replaced with a user-agent check first (index.html:1090-1091); only a sentence added at the end corrects it. By contrast, a scan of backticked identifiers in CLAUDE.md found none missing from the code, so names are accurate and behaviour descriptions are what drift.
IMP: An agent that reads an earlier block implements against replaced behaviour, for example by adding an overlay without registering it in `overlayOpen()`.
REC: Fix these during the R7 move by writing one current description per subject. Put lists such as the overlays in one place in the code and have a test read that list.
VERDICT: confirmed (low) Checked: CLAUDE.md:472 says 'never pauses the engine' while index.html:1111-1118 pauses it; line 540 says five overlays while index.html has six dialogs; line 482 lists five in overlayOpen() while the code has six. The WQ-050 block does say it replaces the inform-only stance, and the WQ-056 block mentions tutorialOv, so a full reader can resolve them.

### R9 [docs/high/M] The class guide does not say how to change drill or restart during training
EV: docs/CLASS_USE.md mentions **Change drill** only on the results screen (lines 74, 83, 97, 111, 116). Line 132 says **New session** returns to the start screen, but no sentence says that this is how to leave or change a drill while training. It is 2,617 words with long single bullets for Box Drill and Transitions. It mixes in developer content: `git push origin main:release`, item numbers WQ-023, WQ-040, WQ-044, WQ-046, WQ-050 and WQ-056, D-111, and the `vib:` debug readout.
IMP: This is the exact gap Ricky named. Neither an instructor nor a student can find `how do I get out of this drill` in it during a lesson.
REC: Split it in three: a one-page printable student card (QR code, start, change drill, restart, no sound, no motion data); a two-page instructor guide with setup, commands and a problem/fix table; and developer notes moved to docs/dev. Write the card after the new UI is settled, and test that every button label it names exists in index.html.
VERDICT: confirmed (high) Change drill appears only for the results screen, and New session is described only as returning to the start screen. No sentence says how to leave or switch a drill during training. This is the gap Ricky named. The document should follow the UI fix (D-145 Pause Menu), not replace it.

### R10 [docs/medium/S] Other stale statements in the documentation set
EV: docs/CLASS_USE.md `Reading the target` says results are valid only once the axis check has been done on that phone; D-52 and D-58 made the default correct on all three measured phones. OPEN_QUESTIONS Q2 lists pull 35 px as the default; engine.js has `pullPx: 60`. DECISIONS D-01 says `superseded by D-62` and `Narrowed by D-62`, but D-62 is Motion Gap Bridging and the tips decision is D-63. D-15 (Pages from `main`) is still `active` although D-131 moved it to `release`. docs/ARCHITECTURE.md:101 omits the `w` row that docs/RECORDINGS.md documents. README `Project files` says the planning documents are in the root, then links to docs/. OPEN_QUESTIONS Q20 and the parking lot still ask whether to move files out of the root that are already in docs/. SECURITY.md says only settings and the drill are stored; `tdt.shotFlash` is stored too. CLAUDE.md says question IDs have no hyphen, but `wq.py next` prints `Q-23`.
IMP: Each is small. Together they make the documents unreliable as agent briefs, and the axis-check line sends instructors to a needless task.
REC: Correct all of them in the documentation round. Add a small `docs-lint` script that checks defaults quoted in docs against `DEFAULTS`, D/Q/WQ references, and button labels.
VERDICT: confirmed (low) The items I checked are correct: CLASS_USE.md:124 axis-check line, Q2 'pull 35 px' against pullPx 60, D-01 citing D-62 instead of D-63, D-15 still active, README:115 'in the root', and wq.py printing 'Q-23'. I did not check the SECURITY.md or Q20 items.

### R11 [process/high/M] The queue is mostly landed work waiting for scattered phone checks
EV: docs/WORK_QUEUE.md has 14 items; 12 are `blocked:owner-machine` and make up about 68 of 80 KB of item text. For most of them the code is already on `main` and `release`. Owner steps are spread through the items (lines 81, 149, 223, 291, 319, 349, 394, 425, 467, 511, 540, 598, 651, 723). The two queued items have drifted: WQ-058 cites `#gear` at index.html:231 (now 281), `openSettings` at 1341 (now 1438), `beginDrillRun` at 728 (now 797), `setEnginePaused` at 884 (now 953) and `#sumNew` at 1446 (now 1737). It also calls its overlay the sixth (it would be the seventh) and names screenshot folder wq-055.
IMP: Ricky has no single list to follow with phones in hand, so checks stay open. Checking each current screen separately is also wasted effort if the GUI is about to change.
REC: Archive items whose agent half has landed. Move their open owner steps to one `docs/PHONE_CHECK.md` table (step, iPhone, Android, result, source item), ordered as one 20-minute walk-through. Rewrite the UI-dependent steps for the new GUI. Fold WQ-057 and WQ-058 into the GUI redesign. In items, cite function names or element ids instead of line numbers.
ASK: May items be archived once the code has landed, with the phone checks tracked in one list?
VERDICT: confirmed (medium) 12 of 14 items are blocked:owner-machine, and WQ-058's line references are stale (#gear cited at 231, now 281). Two caveats: WQ-006, WQ-042 and WQ-047 are owner work with no landed agent half, so they are not archivable. Archiving the rest changes the rule that an item is done only after the phone half.

### R12 [process/medium/S] 37 decisions are implemented but not ratified
EV: docs/DECISIONS.md has 145 rows and 111 KB. 37 have status `proposed`, 96 are active and 8 are superseded, all in one table. The longest row is about 2,900 characters.
IMP: A redesign may change behaviour Ricky never confirmed, or preserve it as if he had. Agents cannot easily tell current rules from history.
REC: Give Ricky one ratification list with a line per proposed row and accept, change or drop. Keep the log as history, but state current rules only in docs/spec. Limit new rows to about 400 characters and put implementation detail in the completion entry.
ASK: Will you go through the 37 proposed decisions in one pass before the redesign starts?
VERDICT: confirmed (medium) I counted exactly 37 rows with status 'proposed' among 145, plus 3 rows that are partly proposed. Several drive the findings above, for example D-104, D-112 and D-123. Some Claude-proposed rows are also marked active (D-65, D-141), so the ratification list should be built from the attribution column as well as the status.

### R13 [process/low/S] CI repeats the same commit and has no limits or diagnostics
EV: .github/workflows/test.yml runs on every push to every branch and on every pull request. 65 `tests` runs cover 47 commits; 10 commits ran two or three times. There is no `concurrency` group, `timeout-minutes` or artifact upload. Without a lockfile it uses `npm install`; Playwright is pinned exactly to 1.63.0, so drift risk is small.
IMP: Duplicate 7-minute runs, and a failure leaves only a JSON line to diagnose.
REC: Trigger on pushes to `main` and on pull requests, and let the release workflow call the same job. Add concurrency cancellation, a 10-minute timeout, artifacts on failure and a matrix over the split test files. Commit package-lock.json and use `npm ci`.
VERDICT: confirmed (low) test.yml runs on every push and pull request with no concurrency, timeout or artifacts, and a70f46d ran three times. The runs are on a public repository, so the cost is waiting time.

### R14 [maintainability/low/S] Screenshots, old proposals and merged branches add clutter
EV: docs/screenshots has 79 files and 5.4 MB; 43 filenames are not mentioned anywhere else in the repository (search by filename; folder-level references were not counted). README uses two of them. docs/PROPOSAL_2026-10-20.md and docs/axis-estimate-2026-10-20.txt describe finished work. .gitignore excludes `*.png` except docs/screenshots, so product icons need `git add -f`; a new product PNG would be left out silently. 13 `origin/ccr-*` branches and `origin/wq-033` are fully merged into `main`.
IMP: Agents and visitors search through outdated images. `wq.py` scans every branch for numbers. A missing icon would make the service-worker install fail, because `cache.addAll` rejects on any 404.
REC: Keep docs/screenshots/readme and one current set generated by a script (`npm run screens`) for every screen and size. Delete the per-item folders; git history keeps them. Move the proposal files to docs/archive. Replace the `*.png` ignore with the actual output folders. Delete the merged branches.
ASK: OK to delete the merged remote branches and the per-item screenshot folders?
VERDICT: confirmed (low) 79 files, 5.4 MB, and I also count 43 filenames with no mention elsewhere. The *.png ignore rule is as described. Deleting folders does not shrink history. Completed items refer to these folders, so check folder-level references first.

### R15 [architecture/medium/M] The offline file list is maintained by hand and must follow any code split
EV: sw.js:9-10 lists the served files. Each is fetched network first with its own cache fallback (sw.js:26-38). Only files on the list are handled (sw.js:51-56). I did not reproduce the mixed-version case; it follows from the code.
IMP: If index.html is split into several scripts and one is missing from the list, the page works online and fails offline at a range. On a weak connection a new index.html can also load with an older cached script. More files make that more likely.
REC: In the restructure, serve one consistent version per cache: precache all files under the app version (R6) and switch when the new cache is complete. Add a Node test that every local script, stylesheet and icon referenced by index.html and the manifest is in the sw.js list and exists on disk.
VERDICT: confirmed (medium) Reproduced the mixed set on a local server (page 0.20.0 with engine 0.19.0 when engine.js failed to load). It duplicates E15; merge them. The recommended 'switch when the new cache is complete' has the same stuck-update trap if the worker URL still carries the page's version.

PROPOSAL
**Target layout**

```
CLAUDE.md                 about 150 lines: purpose, hard constraints, engine/page rule, commands,
                          working rules, "read this for that task" map
README.md                 public description, use, limitations, links
CHANGELOG.md              one section per app release
docs/
  ARCHITECTURE.md         source of truth for structure, engine contract, page modules, storage keys
  spec/trainer.md         zones, alarms, 180 rule, one finger, trigger wins, grading
  spec/drills.md          Freestyle, Low Ready (with class code), Box, Bill, Transitions
  spec/platform.md        measured phone facts: axes, motion rate, orientation, permissions
  class/STUDENT_CARD.md   one page, printable
  class/INSTRUCTOR.md     setup, class code, problem/fix table
  dev/TESTING.md  dev/RECORDINGS.md  dev/RELEASE.md (release, rollback, tags)
  PHONE_CHECK.md          the one owner checklist
  WORK_QUEUE.md           open work only
  DECISIONS.md  OPEN_QUESTIONS.md  IDEAS.md
  archive/                WORK_COMPLETED.md, PROPOSAL_2026-10-20.md, axis-estimate txt, closed questions
  screenshots/            readme/ and current/ (generated)
tests/
  run.js                  runs files in parallel; name filter
  lib/page.js             open, touch, motion, press, waitFor, observe, inView, virtual clock
  lib/engine.js           drives createEngine in Node with synthetic time
  engine/*.test.js        alarms, one-finger, 180, grading, one file per drill, class schedule
  replay/                 recording runner, expectations, axis verdict
  browser/*.test.js       start, picker, tutorial, trainer, settings, results, motion-banner,
                          offline, accessibility, recorder round trip, layout (Chromium and WebKit)
  recordings/             unchanged; protected
```

**Boundaries**
- Engine tests own every rule and number: drill phases, delays, alarm counts, splits. They run in Node.
- Browser tests own wiring, visibility, reachability, labels and overlay navigation. Each drill needs one complete browser run and one record/replay round trip.
- CLAUDE.md links to facts and does not hold them. A spec section describes current behaviour; item numbers belong only in the archive and in decision references.

**Migration order**
1. Test harness: `lib/page.js` with the virtual clock. Port the drill sections first, since they hold 82 % of the time. Keep the old suite running beside the new one until each section's checks are accounted for by name.
2. Move engine-only checks from `smoke.js` and `replay.js:137-922` to `tests/engine/`.
3. CI: matrix, concurrency, artifacts, lockfile. Make `browser` required after about 20 consecutive green runs.
4. Documentation: split CLAUDE.md by subject, fix the statements in R8 and R10, and change the append-only rule in BRIEF_RULES.md and PROJECT.md in the same commit.
5. Queue: consolidate phone checks, fold WQ-057 and WQ-058 into the redesign, ratify the proposed decisions.
6. UI and code restructure, protected by steps 1-3. Add the app version and the sw.js file-list test here.
7. Student card and instructor guide, written against the finished UI.
8. One phone pass, then the first gated release with a tag.

Steps 1-3 and steps 4-5 can run in parallel; they share few files.

**Risks**
- A virtual clock can hide real scheduling faults. Keep a small real-time file and the phone check.
- Porting can drop checks silently. The browser suites print 669 checks (581 smoke, 88 roundtrip) and replay prints about 325 more; keep a mapping of old check to new file, or to a stated reason for removal.
- BRIEF_RULES.md and the skills come from a shared kit. Local edits can be overwritten when the kit is refreshed, so the append-only change should also go into the kit.
- Moving documents breaks paths in `wq.py`, the skills and CONTRIBUTING.md; change them in one commit and run `wq.py check`.

NOTCHECKED
- I did not run the full `npm test`. Timings come from one GitHub Actions run, not this machine.
- The virtual-clock probe covered clean Low Ready, Bill and Box runs only. I did not try it on Transitions, class code, recorder round trips, portrait hold or offline. The probe speed comes from this machine and the suite times from CI, so the ratio between them is approximate.
- I did not run WebKit or any real phone, and did not check whether WebKit is installed.
- The cause of the two `stopping returns to Settings at the recorder` CI failures was not traced; I saw only that later runs pass.
- Documentation was sampled, not proofread. I read README, ARCHITECTURE, CONTRIBUTING, SECURITY, RECORDINGS and most of CLASS_USE. DECISIONS, WORK_COMPLETED, IDEAS, the PROPOSAL, CODE_OF_CONDUCT and the three SKILL.md files were only searched or measured.
- I did not list test coverage per feature or judge the quality of each check in smoke.js.
- `scripts/wq.py` was run (`check`, `next`) but its code was not reviewed; `scripts/render-icons.js` was read but not run.
- The mixed-version offline case (R15) is reasoned from sw.js and was not reproduced.
