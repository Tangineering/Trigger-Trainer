# orchestrated-feature — project specifics

<!-- Fill in once per repo. The `orchestrated-feature` skill reads this file
before every round; SKILL.md stays generic so the kit can refresh it. Keep
entries short and verified. A section left as a placeholder makes the skill
derive it from CLAUDE.md / README / CI and propose text for it here. -->

## Code layout

- `engine/` and `engine.js` — the engine: all trainer logic and the
  record/replay helpers; no DOM, no `performance.now()`, no `window`.
  `engine.js` holds `VERSION` and the public object `TDT`; it runs in the
  browser and in Node via `require`.
- `index.html` (markup), `css/` and `js/` — the page: browser events → engine
  inputs, engine events → sound, vibration and pixels. It reads the engine
  only through `view()` and `status()`.
- The file tables in `docs/ARCHITECTURE.md` say what each file of `engine/`
  and `js/` holds, and the rules for a new file.
- `manifest.webmanifest`, `icon.svg` — static companions.
- `tests/` — Node replay harness, Playwright browser tests, drill
  expectations, synthetic-recording generator; real phone recordings under
  `tests/recordings/<phone>/`.

## Checks

- **Fast checks** (implementer may run): `node -e "require('./engine.js')"`
  (engine loads in Node); `npm run test:fast`.
- **After an edit of a served file**: `npm run stamp`, and commit the result
  (`docs/RELEASE.md`). `tests/site/files.test.js` fails without it.
- **Test suite**: `npm test` — `tests/replay.js` (every recording against
  `tests/expectations.js`, live == replay, axis diagnosis), `tests/engine/`
  (engine rules in Node), `tests/browser/` and `tests/realtime/` (the page in
  Chromium), `tests/webkit/` (every screen in WebKit). `npm test -- <text>`
  runs the files, or else the tests, with that text in the name. See
  `docs/spec/tests.md`. The browser files need Playwright (`npm install` in a
  new worktree).
- **Slow regression checks** (orchestrator only): `npm run test:replay`
  before and after the change, stating which recordings change outcome.
  `node tests/make-synthetic.js` regenerates `tests/recordings/synthetic/`
  when a drill or the generator changes.
- **UI runtime verification**: serve the repo root statically and drive
  `index.html` in a browser with the mouse fallback; `window.__tdt()` gives a
  read-only state snapshot. Sensor and touch behavior is owner-verifiable
  only (a real iPhone and a real Android phone): ship the mechanism and
  return the item `blocked:owner-machine` for that half.
- **Documentation pass**: `docs/spec/` (the section for the subject that
  changed: behavior and states, drills, class code, platform facts, page,
  tests), `docs/ARCHITECTURE.md` (engine calls and events, code structure),
  `CLAUDE.md` only when a constraint, a rule or a command changes,
  `docs/DECISIONS.md` (a `Claude (proposed)` row for every
  decision made), `docs/RECORDINGS.md` (drills, file format),
  `docs/CLASS_USE.md` (student-facing steps), `README.md` when user-visible
  behavior changes. Bump `VERSION` in `engine.js` when outputs change for the
  same inputs.

## Model overrides

<!-- The defaults are the role table in `.claude/skills/work-queue-run/MODELS.md`
(Opus implementer and integrity reviewer; Sonnet test-writer and correctness
reviewer; Sonnet/Haiku research; the orchestrator never below Opus tier).
List ONLY departures from that table, one per line, each with its reason —
and keep the table's hard rules (nothing below Sonnet edits, nothing below
Opus judges, the independent check on a different model). Normally empty. -->

None.

## Integration-surface checklist

For a setting, a threshold or an engine event, the places a reader or writer
can live:

- Engine: `DEFAULTS` and `K` in `engine/settings.js`, `ZONES` in
  `engine/geometry.js`, the state and the emitted event list in
  `engine/core.js`, the drills and `status()` in `engine/drills.js`, `view()`
  in `engine/view.js`, `summarize` in `engine/grading.js`, `replay` and its
  `overrides` in `engine/recording.js`.
- Page: `S`, `SLIDERS` and the load of `localStorage['tdt.settings.v2']` in
  `js/settings.js` (a diff against `DEFAULTS` since D-64; a `v1` whole-object
  save is migrated once, D-66; bump the key on an incompatible schema
  change), `onEvent` in `js/session.js`, the texts of the drills in
  `js/drills.js`, the Settings readout in `js/screens/settings.js`, the
  Summary table in `js/screens/summary.js`, `window.__tdt()` in `js/main.js`.
- Tests: `tests/expectations.js`, `tests/make-synthetic.js`, the recorder
  labels `DRILLS` in `js/recorder.js` (`id`, `name`, `hint`), `tests/lib/screens.js`
  (selectors), the file of the subject in `tests/browser/` or `tests/engine/`.
- Docs: the tables in `docs/spec/` (settings in `behavior.md`, storage in
  `page.md`, `__tdt()` fields in `tests.md`), the event table in
  `docs/ARCHITECTURE.md`, `docs/RECORDINGS.md` drill table,
  `docs/CLASS_USE.md`.

## Mechanisms to mirror

- A new tunable setting → `jerkMs` (D-35): default in `DEFAULTS`
  (`engine/settings.js`), read in `tickMoveAlarm()` (`engine/core.js`),
  Settings slider in `SLIDERS` (`js/settings.js`), label `press-wobble` in
  `DRILLS` (`js/recorder.js`),
  `tests/make-synthetic.js` and `tests/expectations.js`, row in
  `docs/RECORDINGS.md`.

## Conventions and invariants

- Every decision lives in the engine (`engine/`, `engine.js`); every engine input carries its own
  timestamp. The engine never reads `performance.now()`, `window` or the DOM.
- Static files, no build step, no runtime dependencies, no CDN scripts.
- No data leaves the phone: no network calls, analytics or cookies;
  `localStorage` access is wrapped in try/catch and the page works without it.
- Live == replay: a recording made with the current `VERSION` replays to
  identical events. Bump `VERSION` when outputs change; not for refactors
  that keep replays identical.
- Degrade gracefully on missing capabilities (no vibration on iOS, no touch
  radius, no orientation lock).
- Shared documents (`CLAUDE.md`, `README.md`, `docs/spec/`,
  `docs/ARCHITECTURE.md`): edit the section for the subject you changed and
  replace what is now wrong; add no block for an item. Log documents
  (`docs/OPEN_QUESTIONS.md`, `docs/DECISIONS.md`, `docs/IDEAS.md`): add rows,
  update a status, never remove a row. The full rule is in `CLAUDE.md`
  "Documentation rules". Items that touch `engine.js` or `index.html` never run in
  parallel with each other.

## Protected paths

- `tests/recordings/` except `synthetic/` — real phone recordings are ground
  truth; never edit one to make a test pass. `synthetic/` changes only
  through `tests/make-synthetic.js`.

## Failure-mode instances

| Failure mode | Instance in this repo |
|---|---|
