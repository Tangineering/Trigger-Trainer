# Contributing

Thanks for helping. This is a small, free teaching aid; Ricky Tan (Tangineering) decides its scope, and every
decision is logged in [`docs/DECISIONS.md`](docs/DECISIONS.md).

- **Report a problem** as a [GitHub issue](https://github.com/Tangineering/Trigger-Trainer/issues). Name the phone
  model, the OS version and the browser, and the `Version …` line on **About** (start screen).
- **Attach a recording** if you can: Settings → **Advanced** → **Recording** (how-to in [`docs/RECORDINGS.md`](docs/RECORDINGS.md)).
  It is the most useful thing you can send. A contributed recording is committed to this repository under the MIT
  licence; it contains the browser's user-agent string, motion samples and touch positions (plus the screen size,
  settings, label, notes and date) and nothing else. Keep names out of the notes: phone model, grip and hand are enough.
- **Before a pull request**, run `npm test` (see README "Develop"). The replay check in
  [`.github/workflows/test.yml`](.github/workflows/test.yml) must be green on the pull request.
- **Layout:** the tests measure text with Roboto and Inter from `node_modules`, so run `npm install` first, and again after a change of
  `package.json`. A text must also fit with letters 8% larger ([`docs/spec/tests.md`](docs/spec/tests.md), "Fonts").
- **Thresholds and logic** change only with the replay suite's say-so: real-phone recordings in `tests/recordings/`
  are the ground truth. Run `npm run test:replay`, say which recordings change outcome, and never edit a recording
  to make it pass.
- **Versions:** a `VERSION` bump in `engine.js` adds its lines under `[Unreleased]` in [`CHANGELOG.md`](CHANGELOG.md) in the same commit.
- **Served files:** run `npm run stamp` after a change to a file of the page, and commit the result ([`docs/RELEASE.md`](docs/RELEASE.md)).
- **Planning:** outstanding work is in [`docs/WORK_QUEUE.md`](docs/WORK_QUEUE.md), finished work in
  [`docs/WORK_COMPLETED.md`](docs/WORK_COMPLETED.md), open questions in [`docs/OPEN_QUESTIONS.md`](docs/OPEN_QUESTIONS.md).
  [`CLAUDE.md`](CLAUDE.md) is the operating manual (constraints and working rules), [`docs/spec/`](docs/spec/README.md)
  describes the current behavior, and [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) describes the code.
- Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md). Security: [`SECURITY.md`](SECURITY.md).
