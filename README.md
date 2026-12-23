# Trigger Discipline Trainer

A free, phone-only drill aid for teaching trigger finger discipline. The phone screen plays the side of a
pistol: keep the index finger flat on the frame while moving; go to the trigger only when still.

<p align="center">
  <img src="docs/screenshots/readme/armed.png" width="49%" alt="The trainer in landscape with the index finger flat on the frame strip: the command SAFE TO MOVE on a green slide, a green frame strip, the trigger, and the button that says downrange is set.">
  <img src="docs/screenshots/readme/picker.png" width="49%" alt="The drill list with Freestyle, Low Ready, Box Drill, Bill Drill and Transitions. A tap on a drill starts it, and How beside it shows its steps.">
</p>

- **Finger flat on the frame strip** → safe; move freely.
- **Finger off the frame and the phone moves** → alarm until the finger is back on the frame.
- **Trigger** (rear of the screen): press and pull back to fire. The shot is a click and a flash.
  A small target then shows how much the muzzle drifted during the press.
- **Finger back on the frame** → OK tone.
- **One command at a time:** large letters on the slide say what to do now, for example SAFE TO MOVE or HOLD STILL.
- **180 rule:** point downrange and tap **Set downrange**; pointing the muzzle more than 90° from it then sounds a
  separate alarm, finger on the frame or not.
- **Pause** restarts a drill in two taps and changes it in three.
- **For the class:** **About → Instructor page** shows a QR code and large signs for a projector. **Student card** on that
  page is one page to print for each student, on A4 or US Letter.
- **Drills:** **Change drill** on the start screen lists timed drills next to the free trainer (**Freestyle**). The
  **Bill Drill** times six shots from a random start beep and shows first shot, splits and total; **Low Ready** runs
  five reps of two shots from low ready, with a three-beep cue between reps, and shows each rep's reaction and split;
  **Box Drill** is the movement drill: two or more shots at each corner of a four-spot box, a three-beep cue to move
  on, finishing back at spot 1, and shows each position's time and splits and the total; **Transitions** starts from
  low ready with one beep and runs five pairs of shots at two or three targets, the only drill where the phone may move
  with the finger on the trigger (from the first shot to the tenth), and shows the pair splits and the transitions.

No install, no accounts, no data collection. Settings stay on the phone.

A dry, phone-only teaching aid for trigger-finger discipline. Not firearms training; use it with a qualified instructor and never with a real firearm. Provided as is, no warranty (MIT).

Free to use. If you want to support this work, [buy Ricky a coffee](https://ko-fi.com/rickytan4) on Ko-fi; the
tool never asks for it and nothing is unlocked by it.

<p align="center">
  <img src="docs/screenshots/wq-082/lowready-1920x1080.png" width="58%" alt="The sign of Low Ready for a projector: five commands with their colors, and the line that the phones of the students stay in Freestyle and the instructor gives every beep.">
  <img src="docs/screenshots/wq-083/card-letter.png" width="36%" alt="The student card on US Letter: QR code, first steps, four rules, the commands with their colors and sounds, Pause, practice at home and help.">
</p>

## Use it

Open **https://tangineering.github.io/Trigger-Trainer/** on a phone, tap **Start**, and turn the phone sideways. On iPhone, allow motion
access when asked and turn off Silent mode if there's no sound. Instructors: [`docs/CLASS_USE.md`](docs/CLASS_USE.md) starts with
a table of problems and what to do.
After the first load the page works without a connection (WQ-043), so it still opens at a range with no signal.

### Supported browsers

iPhone Safari 17 or newer and Android Chrome. Tested on an iPhone 15 (iOS 18.7), a Pixel 11 and a Galaxy S20+ (both
Chrome 155). Other phones and browsers may work but have not been checked.

### Known limitations

- **HTTPS only.** Motion sensors work only on the https link; a file opened from disk or plain HTTP gets no motion data.
- **Laptops and desktops** get a mouse demo with no motion data, so the alarms cannot work. A page
  with the fix opens a couple of seconds after Start when no motion arrives, and at once on an iPhone if you refuse motion
  access. The trainer then shows **DEMO: NO ALARMS**, and shots are not graded. A phone without a gyroscope behaves the same way.
- **No vibration on iPhone**, and the shot vibration has not been felt on the Android phones tried so far. The shot is
  a click and a flash.
- **Silent mode on iPhone** can mute the page on some iOS versions. If there is no sound, turn Silent mode off.
- **The 180 check is off until you tap Set downrange.** Everything else works without it. Set it again if the page
  goes to the background.
- **180 drift:** the muzzle direction is worked out from the gyro and can drift a few degrees over minutes, so set
  downrange again now and then in a long session.
- **Portrait swings on iPhone:** in a hard swing Safari can report portrait for up to about 4 seconds. The page waits
  3 seconds before it pauses and shows **Turn the phone sideways**, so a very hard swing can still pause it.
- **Motion sensors blocked on some Android browsers** (WQ-055). The page then shows the steps: **⋮ → Site
  controls → Permissions → Motion sensors**, then **Reload**. Vanadium on GrapheneOS blocks them by default; there also check
  Settings → Apps → the browser → Permissions → **Sensors**. Other privacy browsers (Brave, Cromite, DuckDuckGo) may
  block them too; stock Chrome and Samsung Internet allow them by default.

## Deploy (GitHub Pages)

The public page follows the `release` branch (D-131). `main` is the development branch: a merged item is on `main` but
not yet on the phones.

1. Push this repo to GitHub.
2. Repo **Settings → Pages → Build and deployment → Deploy from a branch**, branch `release`, folder `/ (root)`.
3. The site appears at `https://<user>.github.io/<repo>/`. `instructor.html` and `card.html` in the same folder show a QR code of that URL for class.
4. To release, or to return to an earlier release: [`docs/RELEASE.md`](docs/RELEASE.md). The workflow **release** runs all
   tests before it changes the public page.

Motion sensors need HTTPS, which GitHub Pages provides. Opening `index.html` from disk or plain HTTP on a
LAN won't get motion data on iPhone.

## Develop

No build step. `index.html`, `css/` and `js/` are the UI, `instructor.html` is the page for the projector, `card.html` the student card; `engine/` and `engine.js` are the logic (how they fit together:
`docs/ARCHITECTURE.md`). Tests:

```
npm install
npx playwright install chromium webkit
npm test              # everything: recordings, engine rules, the page in a browser
npm run test:fast     # recordings and engine rules only (no browser needed)
npm run test:diff     # the engine against the frozen engine (no browser needed)
```

Home-screen icons (WQ-037): `icon.svg` is the source; after changing it, run `node scripts/render-icons.js` to
re-render `icon-180.png` (apple-touch-icon), `icon-192.png`, `icon-512.png` and `icon-maskable-512.png`, and commit them
with `git add -f` (`*.png` is gitignored).

All tests run in GitHub Actions on every push and pull request (`.github/workflows/test.yml`, jobs `replay`, `browser`
and `webkit`). What each group covers: `docs/spec/tests.md`.

### Test data from real phones

Settings → **Advanced** → **Recording** records one labeled drill (motion, touches, timing) and hands you a JSON
file through the share sheet. Put it in `tests/recordings/<phone>/` and the replay tests check it
automatically. Format and drills: `docs/RECORDINGS.md`.

For on-phone testing before deploying, push to a branch Pages serves, or use any HTTPS tunnel to a local
static server.

After a change to a served file, run `npm run stamp` and commit the result. It keeps the links, the offline file list and
the checksums in step. Versions and tags: `docs/RELEASE.md`.

What changed in each version: see [CHANGELOG.md](CHANGELOG.md).

## Project files

How the project is run: [CONTRIBUTING.md](CONTRIBUTING.md) says how to report a problem, contribute a phone
recording and open a pull request; [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md) sit beside
it. The planning documents are in `docs/`: [docs/WORK_QUEUE.md](docs/WORK_QUEUE.md) (outstanding work),
[docs/WORK_COMPLETED.md](docs/WORK_COMPLETED.md) (finished work), [docs/OPEN_QUESTIONS.md](docs/OPEN_QUESTIONS.md) (questions for the
owner), [docs/DECISIONS.md](docs/DECISIONS.md) (every decision, attributed; Ricky decides scope),
and [docs/IDEAS.md](docs/IDEAS.md) (ideas not yet committed to). [CLAUDE.md](CLAUDE.md) in the root is the operating
manual for the coding agents that do most of the work, with their skills in `.claude/skills/`. Real-phone recordings in
`tests/recordings/` are the ground truth for every threshold.

**Report a problem:** open an issue at https://github.com/Tangineering/Trigger-Trainer/issues (name the phone, OS and
browser; a recording from Settings → **Advanced** → **Recording** helps most).

## Documentation

Where to read more:

- [docs/spec/](docs/spec/README.md): the current behavior by subject (alarms, drills, phones, page, tests).
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the code is built, for contributors (engine / page split, engine
  calls and events, recordings as tests, adding a drill).
- [docs/CLASS_USE.md](docs/CLASS_USE.md): the guide for the instructor: help for a student, preparation, the first 5 minutes, each drill in a room.
- [docs/RECORDINGS.md](docs/RECORDINGS.md): how to record drills on a phone and the recording file format.
- [docs/DECISIONS.md](docs/DECISIONS.md): every decision, with who made it.
- [docs/IDEAS.md](docs/IDEAS.md): ideas for later, not committed to.
- [docs/PROPOSAL_2026-10-20.md](docs/PROPOSAL_2026-10-20.md): the rationale behind the first round of work (axis
  order, platform check, estimators).
- [docs/axis-estimate-2026-10-20.txt](docs/axis-estimate-2026-10-20.txt): output of the gyro axis-order estimators
  over the Pixel 11 and synthetic recordings of 2026-10-20 (`npm run axis-estimate`).
- [docs/mockups/](docs/mockups/): design mockups (the drill diagrams in `drills/diagrams.js`).
- [docs/screenshots/](docs/screenshots/): screenshots kept with the changes that made them.
- [CONTRIBUTING.md](CONTRIBUTING.md): reporting a problem, contributing a recording, opening a pull request.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md).
- [CHANGELOG.md](CHANGELOG.md): what changed in each release.
- [docs/RELEASE.md](docs/RELEASE.md): how to release and how to return to an earlier release.
