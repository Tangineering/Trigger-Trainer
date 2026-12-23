# Trigger Discipline Trainer — Operating Manual

This repository holds a phone-based teaching aid for Ricky Tan's (Tangineering) pistol classes. The phone stands in
for the side of a pistol. The student keeps the index finger flat on the frame while moving, and goes to the trigger
only when the "gun" is still. The tool is free, has no accounts and no tracking, and sells nothing. An optional Ko-fi
tip link is the only element related to money (D-63). It is a plain anchor, never an embedded button or widget.

This manual holds the constraints and the rules. It links to facts and does not hold them. The facts about current
behavior are in `docs/spec/`, and the structure of the code is in `docs/ARCHITECTURE.md`.

## Read this for that task

| Task | Read |
|---|---|
| Change an alarm, a zone, the trigger, the grading or a default | `docs/spec/behavior.md` |
| Change or add a drill | `docs/spec/drills.md`, then "Adding a drill" in `docs/ARCHITECTURE.md` |
| Change the replay-only shared run of Low Ready | `docs/spec/class-code.md` |
| Change motion handling, orientation or a permission text | `docs/spec/platform.md` |
| Change a screen, a sound, storage, the recorder or offline use | `docs/spec/page.md` |
| Change or run a test, or judge a recording | `docs/spec/tests.md`, `docs/RECORDINGS.md` |
| Understand the engine calls, events and state | `docs/ARCHITECTURE.md` |
| Change text for students or instructors | `docs/CLASS_USE.md`, `card.html`; bold means a checked screen name |
| Release or deploy | `docs/RELEASE.md`, `CHANGELOG.md` |
| Find out why something is the way it is | `docs/DECISIONS.md`, then `docs/WORK_COMPLETED.md` |

## Scope and decisions

**Ricky owns scope and decisions.** Each document has one purpose:

- `docs/DECISIONS.md` records every decision and proposal, with the attribution scheme at its top. Execution agents
  log each choice that they make as a `Claude (proposed)` row.
- `docs/OPEN_QUESTIONS.md` holds the questions for Ricky. A `blocked:user` or `blocked:owner-machine` queue item names
  the question behind it. When Ricky answers, log the decision and queue the item again with the decision in its Scope.
- `docs/IDEAS.md` holds ideas that nobody has committed to. Never build an idea without a Ricky decision. When you
  notice something outside the current task, add it there. An idea becomes a queue item only after that decision, so
  the parking lot of the queue overlaps with this file on purpose.
- `docs/WORK_QUEUE.md` is the central planning document. It holds outstanding work only, one `WQ-NNN` item for each
  unit of work. An item must be sufficient as the whole brief of an execution agent.
- `docs/WORK_COMPLETED.md` is the archive: what was done, why, and the deviations.

### Queue rules

- Add items with the `work-queue-add` skill. Run rounds with the `work-queue-run` skill.
- Implement size-L code items with the `orchestrated-feature` skill. Its `PROJECT.md` holds the checks, the invariants
  and the protected paths of this repository.
- `.claude/skills/work-queue-run/MODELS.md` fixes the model of each dispatched agent. Put an override and its reason in
  that `PROJECT.md`.
- Never mark an item done inside the queue. The run skill moves it to the archive.
- Give queue edits their own `queue:` commits. Never bundle them into feature commits.
- Use `scripts/wq.py` (Python 3, standard library only) for the mechanical edits.
- Never run two items that touch the engine (`engine/`, `engine.js`) or the page (`index.html`, `js/`, `css/`) in
  parallel.
- A sensor or touch change has a half that only the owner can verify, on a real iPhone and a real Android phone. Write
  that half as *Owner-verifiable* acceptance lines. The orchestrator returns the item `blocked:owner-machine` for it.

### Numbers and names

- Numbers (`WQ-`, `D-`, `Q`, `I-`) are assigned across all branches (D-116). Take them from
  `python scripts/wq.py next`, never from your own copy of a file. `check` fails when `next_id` is behind any branch.
- Question numbers have no hyphen in the documents (`Q22`). `wq.py next` prints them with one (`Q-22`).
- Every numbered item has a name: a noun phrase of 1–5 words in Title Case, for example `Pause Menu`. The name follows
  the ID in the `### WQ-NNN <Name> — …` heading and in the `Name` column of each table.
- **In chat, round reports and any other text addressed to Ricky, always write the ID and the name together**: "Q22
  Class Low Ready", never a bare "Q22".
- When an item has no name, coin one from its text, use it, and add it in the next `queue:` commit.
- A name is fixed for the life of the item. Change it only when the subject changes, and record the change in the
  `Updated` line or the Notes of the item.

## Hard constraints

Do not change these without a logged Ricky decision.

1. **Static files, no build step.** `index.html` (markup), `css/`, `js/` (UI wiring), and `engine/` with `engine.js`
   (all logic, no DOM) are served as they are. There is no framework, no bundler, no runtime dependency and no CDN
   script. The other served files are `sw.js`, `manifest.webmanifest`, `icon.svg` and four PNG icons. D-148 permits
   these several plain static files (amends D-17).
2. **Free static hosting.** GitHub Pages serves the `release` branch; `main` is the development branch (D-131). The
   tool must work when a person opens a URL. Motion sensors on iOS require HTTPS.
3. **No data leaves the phone.** There are no analytics, no network calls and no cookies. Settings live in
   `localStorage`, wrapped in try/catch, and the page must work without it.
4. **Works on iPhone Safari and Android Chrome.** iPhone haptics and detection of a truly flat finger are explicitly
   not required (Ricky, 2026-10-14). Degrade gracefully when a capability is missing.
5. **Not a firearm product.** The tool is a dry, phone-only drill aid. Keep the imagery generic, with no likeness of a
   brand or model.

Do not add a feature that needs a server, accounts or an app store.

## The engine and page rule

**Every decision lives in the engine (`engine/`, `engine.js`), and every engine input carries its own timestamp.** The
page (`index.html`, `js/`) turns browser events into engine inputs. It also turns engine events into sound, vibration
and pixels, and it does nothing else. It reads the engine only through `view()` and `status()`. For this reason
recordings replay exactly. Never read `performance.now()`, `Date.now()`, `window` or the DOM inside the
engine.

## Commands

```
npm install                            # once per clone or worktree; development only
npx playwright install chromium webkit # once per machine
npm test                               # every test file, two at a time
npm test -- settings                   # only the files, or else the tests, with this text in the name
npm run test:fast                      # Node only: recordings and engine rules, about 2 s
npm run test:replay                    # every recording, about 1 s
npm run test:diff                      # the engine against the frozen engine; every difference must be stated
npm run stamp                          # after each change to a served file: links, file list, checksums (docs/RELEASE.md)
npm run axis-estimate                  # gyro axis-order estimators over the recordings
npm run synthetic                      # regenerate tests/recordings/synthetic/
node scripts/render-icons.js           # render the PNG icons from icon.svg
python scripts/wq.py check             # queue invariants; also: next, claim, unclaim, archive
```

## Working rules

- Test on a real iPhone and a real Android phone before you call a sensor or touch change done. Synthetic tests prove
  the state machine, not the sensors.
- Treat the real phone recordings in `tests/recordings/` as the ground truth. Before you change a threshold or logic,
  run `npm run test:replay` and state which recordings change outcome.
- Never edit a recording to make it pass. Record it again or change the code.
- Run `npm test` after every change to the engine or to the input wiring.
- Bump `VERSION` in `engine.js` when outputs change for the same inputs (D-20). Do not bump it for a refactor that
  keeps replays identical.
- Run `npm run stamp` after every change to a served file (`index.html`, its scripts, styles and icons, the manifest), and
  commit the result. The tests fail without it. Do not edit the file list in `sw.js` by hand.
- Add lines under `[Unreleased]` in `CHANGELOG.md` in the same commit as a `VERSION` bump. Write them for users, in the
  words of `docs/CLASS_USE.md`, without WQ numbers.
- Never push a tag, never move `release` and never start the workflow **release**. The owner starts it; it runs the
  tests, moves `release` and sets the tag (`docs/RELEASE.md`).
- Keep defaults conservative for beginners. Ricky tunes them in class through Settings.
- Write short commit messages in the imperative. Put one logical change in each commit.

## Documentation rules

- When a change alters behavior, update the section for its subject in `docs/spec/` or `docs/ARCHITECTURE.md` in the
  same branch. Replace each statement that the change makes wrong, whoever wrote it.
- Do not add blocks for single items, here or in `docs/spec/`. Item history belongs in `docs/WORK_COMPLETED.md`.
- State a fact in one place and link to it from other places.
- Refer to code by function, constant or element id. Do not use line numbers.
- In `docs/DECISIONS.md`, `docs/OPEN_QUESTIONS.md` and `docs/IDEAS.md`, add rows and update the status of a row. Do
  not remove a row. Change the text of a decision only to correct a wrong reference.
- Parallel items may edit the same document. The orchestrator resolves the conflicts and checks the merged section.

## Repository map

```
index.html, css/, js/     the page; js/screens/ has one file for each screen
instructor.html, card.html    signs for the projector; student card to print (not in the offline set, D-185, D-186)
engine/, engine.js        the engine; engine.js holds VERSION and the public object TDT
sw.js                     offline cache (service worker)
manifest.webmanifest, icon.svg, icon-*.png    home-screen install
.nojekyll                 GitHub Pages serves the files as they are
scripts/                  wq.py (queue tool), stamp.js (release number, file list), render-icons.js
tests/                    run.js (the runner), replay.js, differential*.js, expectations.js, make-synthetic.js, axis-estimate.js
tests/engine/, tests/site/    engine rules; release number and file list; both in Node
tests/browser/            the page in Chromium on a simulated clock, one file for each subject
tests/realtime/, tests/webkit/    checks on the real clock; every screen in WebKit
tests/lib/                helpers: page, fingers, simulated clock, screens, server
tests/recordings/         one folder for each phone, and synthetic/
docs/spec/                current behavior, by subject
docs/ARCHITECTURE.md      structure of the code, engine contract, adding a drill
docs/RECORDINGS.md        how to record a drill; the file format
docs/RELEASE.md           how to release and how to return to an earlier release
docs/CLASS_USE.md         guide for the instructor
docs/PLAN_2026-12-22.md   the accepted restructure plan; docs/review-2026-12-22/ holds its evidence
docs/PROPOSAL_2026-10-20.md, docs/axis-estimate-2026-10-20.txt    rationale and output of the axis-order work
docs/mockups/, docs/screenshots/    design mockups; screenshots for each item and for the README
.claude/skills/           work-queue-add, work-queue-run, orchestrated-feature
.github/                  test and release workflows, bug report template, funding link
README.md, CHANGELOG.md, CONTRIBUTING.md, CODE_OF_CONDUCT.md, SECURITY.md, LICENSE
```
