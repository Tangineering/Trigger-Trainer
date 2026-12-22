MISSED
Reproduced unless marked otherwise.

1. **The alarm can be completely silent while the screen shows ALARM (high).** `Snd.resume()` is called only from Start, opening Settings, Set downrange and the Test sound buttons (index.html:1420, 1438, 1474, 1488-1500). The visibilitychange handler (index.html:1464-1468) re-requests the wake lock but does not resume audio, and touches do not either. In my probe I suspended the AudioContext, sent a hidden/visible change, touched the frame, lifted and swung. The result was `alarmActive: true`, `alarmSound: 'move'`, the pill read 'ALARM', and the context was still `suspended`. On iPhone, a call, Siri or an app switch can interrupt audio; that is from general knowledge, not tested here. In a class, that student then trains with no sounds at all. **Again** and **Change drill** do not recover it. Fix: resume on every touchstart/touchend and on visibilitychange, listen to `statechange`, and show 'NO SOUND — TAP HERE' while running and not `running`.

2. **Cache-first with the current worker URL strands phones on an old release (high, a trap in both proposals).** sw.js:6 reads its version from `?v=`, and index.html:1414 supplies the page's own version. With pages served cache first, my probe stayed on 0.18.1 through four online loads after 0.19.0 was released.

3. **The browser HTTP cache can mix versions without any failed request (medium; header checked, mix not reproduced).** The live site sends `Cache-Control: max-age=600` for index.html, engine.js and sw.js. networkFirst (sw.js:28-30) uses plain `fetch(req)`, so 'network' may mean a copy up to 10 minutes old, and each file expires separately. A new index.html can run with an old engine.js now; ten or more modules multiply the chance. Fix: give files versioned names or query strings per release, or have the worker fetch with `cache: 'no-cache'`.

4. **An ignored finger that is flat on the frame cannot stop the alarm (medium, engine.js:438-468).** With two fingers on the strip, the first lifts, the remaining finger does not count, the engine goes off-frame and the next movement alarms. It follows D-115, but the pill says 'ALARM — MOVED, FINGER OFF FRAME' while the finger is on the frame. E3 describes only the opposite case.

5. **Restore defaults creates a new engine during a session (from the code, not run).** index.html:1363 calls `newEngine()`, which drops all shots, alarms, drill results and downrange with no warning. The summary's `sessionT0` is not reset, so the time shown no longer matches the counts. In a class, an instructor resetting one slider loses the student's session.

Not checked: real phones, WebKit, iOS audio interruption behaviour, and Pages builds triggered by a workflow token.

CRITIQUE
**Overall:** build the harnesses and fix the silent-protection bugs first. The engine module split has the weakest return of the large items and should not block class readiness.

**Native ES modules**
- **file:// stops working.** smoke.js and roundtrip.js open the page by file://, so the http harness must come first, as proposed. Users lose only the laptop demo from disk.
- **Tests and CI:** `require()` of a module graph works on Node 24.15. CI's Node 22 is untested. Put `{"type":"module"}` in `engine/` only; setting it at the root breaks the CommonJS tests. If root engine.js also becomes a module, it relies on syntax detection and prints a warning.
- **Start can be dead on a slow network.** Module scripts are deferred. The start screen is static HTML, so a student can tap Start before any handler exists and nothing happens. Disable Start until the modules are ready and show a message if loading fails.
- **iOS gestures.** `Snd.init()` and `DeviceMotionEvent.requestPermission()` must run in the tap itself. No `await import(...)` may come before them in `start()`. Neither proposal states this rule.
- **Execution order.** An inline classic script runs before module scripts, so the page script must become a module in the same commit.
- **Alternative.** Plain `<script src>` files on one `TDT` namespace keep file://, synchronous loading and today's test loading. The cost is a hand-kept script order that a small test can check. I would choose this unless Ricky wants modules for their own sake.

**Service worker**
- Do not ship cache-first with `sw.js?v=...`: phones never update (reproduced). Put the release id and file list inside sw.js and register one fixed URL.
- Phones in the field already have `?v=0.18.1` workers. They are network first, so they fetch the new page and can migrate; test that path.
- `skipWaiting()` plus deleting old caches at activation contradicts 'takes over on the next load'. Keep the old set until no page uses it, or a loading page can mix sets.
- `addAll` fails on any single 404, so a longer list makes a failed install more likely. A test must check that each listed file exists.
- Registration happens only at the end of `start()`. A student who opens the link and does not tap Start never gets the offline copy. Register at load.

**Replay identity**
- An exact differential test against frozen 0.18.1 is the right safeguard. Compare full events, path and final state; `replay.js` alone catches only 6 of the 23 breakages.
- 'Steps 0-7 change no output' and 'ship E1, E2, E3, E5 before the split' conflict. Decide the order, then freeze the reference after the behaviour fixes. I recommend fixes first.
- New events such as an axis switch or 'blocked' add rows to `observed`. Prefer state fields where no sound depends on them, or bump VERSION.
- `shot.motion` is not in the packed event, so the E5 change is invisible to `replay.js`. The new harness must compare it.
- Splitting DEFAULTS must keep the merged stored object and the settings saved in recordings.

**Drill factories**
- Two factories suit the four current drills. `onTriggerFree` still reaches into the drift reference, the press counter and the grading origin, so the interface needs `rebaseDrift`, `resetPressMovement` and an origin hook. Decide E9 first; it determines whether that hook exists.
- Give the page the status keys and `view()` in the same round as the UI restructure. Otherwise the drill text is rewritten twice.

**Test and repository plan**
- The engine and repo proposals both start with a new test harness and an http server. Make them one work item, with one owner for tests/.
- `page.clock` replaces timers, frames and Date, but not AudioContext time or service workers. Keep real-time checks for sound timing, portrait hold and class beeps.
- Porting browser checks for screens that the redesign will replace is wasted work. Port the engine rules and drill flows first, and write the screen checks against the new UI.
- Running about 20 green builds before making `browser` required would delay the gate past the redesign. Fix the one timing flake and require it sooner.
- R5's workflow may not publish: from memory, a push with GITHUB_TOKEN does not trigger a branch-based Pages build. Verify, or use the Pages deploy action. An older tag is not a fast-forward either.
- The repo summary says CI caught a real recorder problem on 2 November. It did not: commit 066b0e5 shows a -0.22 px rounding difference in the test.
- Moving documents, changing the append-only rule and archiving queue items all touch the skills and `wq.py`. Do this when no execution round is running.

**Suggested order**
1. Audio recovery, E1 with E5, E2, and the E3 message including the ignored-finger-on-frame case.
2. One shared harness: differential engine test, virtual clock, http server.
3. Release id, fixed worker URL, gated release.
4. UI restructure with the pause menu (D-145), `view()` and drill status keys.
5. Class guide and student card.
6. Engine file split, only if more drills are planned.