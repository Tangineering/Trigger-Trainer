## page
The page's behaviour on its main path is solid. I found no defect in the engine-to-UI wiring, the run start, pause and cancel rows, or the class code handling. The problems are at the edges, and those are what a large unsupervised class will hit.

**Worst problems (reproduced headless, not on phones):**
- A suspended audio context is never resumed by the trainer, so the alarm runs silently with no warning.
- A phone with rotation lock on reaches a "Rotate to landscape" screen with no button and no hint.
- After a deploy, a returning phone can load the new page with the old engine. If the two are incompatible, the page is dead.
- The service worker has no timeout, so an installed app hangs on a weak signal although a good copy is cached.
- There is no way to change drill mid-session without losing stats and the class code, and browser Back ends the session.

**Structure:** `index.html` is one 144 KB file holding CSS, five diagrams, data, audio, recorder and eight overlay screens. Screen state lives in CSS classes: 26 places add, remove or test `show`. The pause rule and `overlayOpen()` list the screens separately and differently. WQ-058 Pause Menu would add another entry to each.

**Keep:**
- the rule that `engine.js` decides and the page translates
- timestamped inputs and row logging in one place (`setEnginePaused`, `logRow`)
- settings stored as differences from defaults
- feature checks instead of platform checks
- the no-motion banner with an automatic pause
- the two-stage portrait hold
- element IDs and `window.__tdt()` as the test contract
- sound unlock and motion permission inside the Start tap
- `textContent` or escaping for user text

### P1 [bug/high/S] Trainer never resumes a suspended audio context: alarms run silently
EV: Snd.resume() is called only from start (index.html:1420), openSettings (1439), Set downrange (1474) and the test-sound buttons (1488, 1496). The visibilitychange handler (1464-1468) only re-requests the wake lock, and onTouch (1060) never touches audio. Reproduced: I suspended the page's AudioContext after Start, fired visibilitychange, put a finger on the frame, lifted it and swung the phone. Result: alarmActive true, Snd.alarm 'move', ctx.state still 'suspended'. I did not reproduce the trigger on a phone. iOS can move a context to 'interrupted' or 'suspended' after a call, Siri or backgrounding; how often it recovers by itself is not checked.
IMP: A student takes a call or locks the phone, returns, sees SAFE and ALARM as normal and hears nothing. The page has a banner for missing motion but none for missing sound. In a large class nobody notices one silent phone.
REC: Call Snd.resume() when the page becomes visible and on every touchend on the stage (a valid user gesture). Listen to the context's statechange. While running with ctx.state other than 'running', show a 'SOUND OFF - tap the screen' banner in the same place as the no-motion banner. Handle the promise returned by resume(). Add a smoke test that suspends the context. Owner check: iPhone and Android, take a call or lock the phone mid-session, then return.
VERDICT: confirmed (high) Reproduced: after Start I suspended the context and fired visibilitychange, then lifted and swung. alarmActive was true, Snd.alarm was 'move' and ctx.state stayed 'suspended'. The visibilitychange handler (index.html:1464-1468) only calls requestWakeLock. How often a real iPhone or Android phone lands in this state is unverified. Partial mitigation the reviewer missed: a return from background clears downrange (engine.js:336), and tapping Set downrange calls Snd.resume() (1474), so students who use the 180 rule re-unlock audio. The recommended fix needs a companion change. Tones scheduled while suspended all sit at the frozen currentTime and play together on resume: I measured a peak of 3.72 against 0.39 for one OK tone. Skip tone creation while the context is not running.

### P2 [ux/high/S] Rotation-locked phone is stuck on Rotate to landscape with no button
EV: #rotateOv (index.html:456) holds only a heading and one sentence, has z-index 20 (256) and stays armed from start() (1435) until leaveToStart (812). Reproduced at 390x844: after Start and 3.6 s the overlay covers the screen, contains 0 buttons, and the element over the gear is rotateOv. It also covers Settings opened while running (visible overlays: settingsOv and rotateOv). iOS cannot lock orientation from a page (CLAUDE.md platform facts). README and CLASS_USE.md do not mention the phone's rotation lock.
IMP: An iPhone with Portrait Orientation Lock on cannot use the app, and the screen does not say why. The student turns the phone, nothing happens, and the only way out is to reload. This needs one-to-one help for each affected student.
REC: Say on the overlay: 'Nothing happening? Turn off rotation lock (iPhone: swipe down from the top right, tap the lock icon)', and add a 'Back to start' button. Show it only over the trainer screen, not over Settings, results or the summary, which can be read in portrait. Mention the lock on the start screen when it is opened in portrait, and in CLASS_USE.md.
VERDICT: confirmed (high) Reproduced at 390x844: after 3.4 s only rotateOv is visible, it has 0 buttons and it covers the gear. This is mainly an iPhone problem. On Android, start() requests fullscreen and orientation.lock('landscape') (1425-1428), which normally overrides the phone's rotation lock (not checked on a phone).

### P3 [bug/high/M] New page can run with the old engine after a deploy
EV: index.html:458 loads engine.js with no version in the URL. The live site sends Cache-Control: max-age=600 for engine.js (checked with curl). Reproduced with a local server using the same header: after switching to a 'version B', both a reload and a new tab returned the NEW index.html with engine 0.18.1. My test B page needs a new engine function; it threw, and window.__tdt was undefined, so no button worked. The same mix occurs with an expired HTTP cache when only the engine.js request fails: networkFirst in sw.js:26-38 falls back file by file. It also writes each file into the current cache separately (line 30), so the mix can be stored.
IMP: For up to 10 minutes after a deploy, returning phones can get a mixed page. If the new page needs a new engine export, nothing responds on class day and there is no error message. Splitting index.html into about 15 files multiplies the chance unless this is fixed first.
REC: Stamp every asset URL in index.html with a version (engine.js?v=..., js/*.js?v=..., css/*.css?v=...). Serve stamped URLs cache first by exact match, because they never change. Only index.html then decides which version runs. Remove ignoreSearch for stamped files. Add a Node test that the stamps and the sw.js file list match index.html. Do this before the split. A classic script with ?v= loads correctly from file:// in Chromium (checked).
VERDICT: partly (medium) The mix is real: with max-age=600, a reload returned the new index.html with the old engine.js. The exposure is narrower than stated. A new tab without a prior reload returned the OLD page and old engine together, because index.html also carries max-age=600 on the live site. The new tab mixed only after a reload had stored the new page. The phone must therefore have loaded engine.js within 10 minutes and then reload after a deploy, and the new page must need a new engine export. Releases are owner-timed pushes to `release` (D-131), so class-day exposure is small. It is still a prerequisite for splitting the file.

### P4 [bug/high/S] Installed app hangs on a weak signal and shows server errors despite a good cached copy
EV: sw.js:29 awaits fetch(req) with no timeout, and sw.js:31 returns any response, including non-ok ones. Reproduced with a controlling worker and expired HTTP cache: a server that accepts the connection but never answers left the page unloaded after 20 s (my test limit). A server returning 503 showed 'Service unavailable' although the cache held the full page. The existing WQ-043 test covers only a fully offline phone.
IMP: A range with one bar of signal, or crowded venue Wi-Fi with a whole class on it, is the case offline use was built for. The student sees a blank or loading page while a working copy sits on the phone.
REC: For the page request, race the network against about 2.5 s, then serve the cached page and refresh in the background. Treat any non-ok response as a failure when a cached copy exists. Serve stamped assets cache first (P3). Add smoke cases for a stalled server and a 503.
VERDICT: partly (medium) Both behaviours reproduced: a stalled server left the page unloaded at my 8 s limit, and a 503 body was shown despite a full cache. The missing timeout is a logged choice, D-128 (e): 'network first has no timeout' (Claude, proposed). The 503 case is not covered by any decision. It affects only returning phones that already ran Start; a first-time class has no cached copy, so it does not help most students in a new large class. Do not add the timeout before stamping: a cached index.html after the timeout plus a slow but successful engine.js fetch creates the P3 mix.

### P5 [ux/high/M] Changing drill mid-session discards all stats and the class code
EV: The Drill button exists only on the start screen (index.html:313). 'Change drill' exists only on the results screen (436), after a completed run. From Freestyle or an unfinished drill the only route is gear, Finish, New session, and the sumNew handler (1737-1742) resets stats and clears classCode. Reproduced from Freestyle: shots 1 before, 0 on reaching the start screen. WQ-058 Pause Menu, as written, offers Resume, Reset drill, Finish and New session, so it keeps this gap.
IMP: This is the owner's stated problem: students cannot work out how to leave or change a drill. When the instructor calls 'now switch to Bill Drill', each student needs three unlabelled steps, loses the session figures, and must retype the class code for the next Low Ready.
REC: Add 'Change drill' to the pause menu. It should open the picker in place, keep stats and the class code, and start the chosen drill on return. Keep Restart, Change drill and End session as three separate actions with those names. Build it on the screen router (P7) rather than as another overlay flag.
ASK: D-145 Pause Menu fixes four buttons with no descriptions. May the menu gain a fifth, Change drill, that keeps stats and the class code?
VERDICT: confirmed (high) Code and probe agree. #drillBtn exists only on the start screen (313), #drillChange only on results (436), and otherwise the route is gear, Finish, New session, which resets stats and clears classCode (1737-1742). The clearing itself is deliberate (D-139 b, D-145). The defect is that no non-destructive route exists, and WQ-058 as written keeps that gap. Same issue as U-04; merge them.

### P6 [ux/medium/M] Browser or Android Back leaves the page and loses the session
EV: index.html has no popstate, pushState or beforeunload code. Reproduced: Start, one shot, open Settings, then page.goBack() leaves the site; going forward again shows the start screen with 0 shots. Fullscreen has the same gap: there is no fullscreenchange handler and requestFullscreen is called only in start() (1425-1428). After fullscreen was exited, Settings then Resume left document.fullscreenElement null.
IMP: Many Android users press Back to close Settings or results. Here it ends the session, including drill results, which are never stored. Once fullscreen is lost, the address bar and the loss of the landscape lock stay until the student returns to the start screen. Behaviour of the Android system gesture was not checked on a phone.
REC: Let the router own one history entry, pushed inside the Start tap. Back closes the current screen; on the trainer it opens the pause menu; on the start screen it leaves as normal. Re-request fullscreen and the landscape lock on Resume, Again and Start whenever fullscreen has been lost.
VERDICT: partly (medium) The missing code is confirmed: no popstate or pushState, and no fullscreen re-request. The loss reproduction does not represent phones. Playwright normally runs Chromium with the back/forward cache disabled, whereas Safari and Chrome may restore the live page. In Android Chrome fullscreen, the first Back normally exits fullscreen instead of leaving the page (general knowledge, not checked). A phone that opened the page from a QR code has no earlier entry to swipe back to. The likely Android harm is losing fullscreen and the landscape lock, then hitting the rotate overlay.

### P7 [architecture/high/L] Screen state is spread over CSS classes, with separate and different lists of screens
EV: 26 lines in index.html add, remove or test the 'show' class. The pause rule in tick() (1143) names Settings, summary and drill results. overlayOpen() (1088) names six overlays. __tdt() (1761-1777) reports them under separate names. rotateOv uses its own classes and appears in neither list. Return targets are hand-coded: doneBtn (1695), sumBack (1733-1736), leaveToStart (807-814). The summary, picker and results close differently from Settings.
IMP: Each new screen must be added correctly in at least four places. Omitting it from the tick() condition leaves the engine running, and the alarm sounding, under an open menu. WQ-058 Pause Menu and any instructor or class setup screen both hit this. Back handling, focus and scroll reset cannot be fixed once for all screens.
REC: Introduce a router with one screen variable and one table that states, per screen, whether the engine runs, where Back goes and which element gets focus. Derive the pause, the no-motion check, visibility and the inert background from it. See the proposal. Fold WQ-058 into this step.
VERDICT: confirmed (medium) There are 27 lines touching the 'show' class. The pause rule (1143) and overlayOpen() (1088) list different screens, and rotateOv is in neither. No current defect results from the difference: start, picker and tutorial are open only while running is false. This is a maintainability cost, not a live bug. It is worth doing before the pause menu.

### P8 [architecture/medium/L] index.html is one 144 KB file mixing markup, CSS, data, audio, recorder and eight screens
EV: 1782 lines: 243 lines of CSS, about 195 of markup, and one closure of about 1320 lines (459-1780) in which every function shares every variable. Drill diagrams sit inline as lines of up to several KB (713-739). A drill's knowledge is spread over DRILL_MODES (741), drillLineText (882-921), showDrillResult (816-840), three row builders (842-881), the completion-tone branch (948), the picker's class row (790) and the recorder labels (704-708). None of the page logic can be loaded in Node, so all of it is tested through the 2611-line browser suite.
IMP: Two work items can never run in parallel on the page. Adding a drill means editing about eight places. Text and result formatting that are pure functions are reachable only through the slow browser run.
REC: Split into css/ and js/ as classic scripts, following the target map in the proposal. Give each drill one definition object holding its name, texts, diagram, status line, result rows and tones. Load the pure files in Node tests, as engine.js already is.
ASK: Hard constraint 1 lists the allowed files (D-17). May it be widened to static css/ and js/ folders, still with no build step and no dependency?
VERDICT: confirmed (medium) The structure and the spread of drill knowledge match the code. This is already logged as I-13 Index File Split, parked for an owner decision, with listed costs: hard constraint 1, tests and line anchors that assume one file, and more requests on first load. The reviewer cites D-17 but not I-13. The split does not fix any student-facing problem by itself.

### P9 [bug/medium/S] If engine.js fails to load, the start screen looks normal but every button is dead
EV: Reproduced by blocking engine.js: the page error is 'TDT is not defined' at index.html:462, before any handler is attached. The start screen is shown as usual, tapping Start does nothing, and the Drill button is empty.
IMP: A first visit over a weak signal, for example a class scanning a QR code together, can produce a dead page with no explanation. With more script files there are more requests that can fail.
REC: Add a small inline guard: if the app has not signalled readiness once the scripts have loaded or failed, replace the Start button with 'The page did not load completely. Tap to reload.' Keep Start disabled until the app is ready.
VERDICT: confirmed (medium) Reproduced by blocking engine.js: 'TDT is not defined', the start screen stays up, Start does nothing and the Drill button is empty. Needs a failed request on first load, so it is uncommon today and becomes more likely with about 15 files.

### P10 [bug/medium/S] Start recording and Restore defaults silently discard the session
EV: Both create a new engine: startRecording at index.html:966 and the resetDefaults handler at 1363. Neither resets sessionT0. Reproduced: 2 shots with downrange set became 0 shots with downrange unset after Start recording. After a further shot, Restore defaults gave 0 shots, and the summary then read Time 0:04, Shots 0. Restore defaults also resets the shooting hand, and 'Reset stats & target' sits beside it (389-390) with no confirmation on either.
IMP: A student who taps Restore defaults to undo one slider loses the session results, the hand setting and the downrange direction, so the 180 check is off again. The summary time then does not belong to the figures shown.
REC: Restore defaults should update the settings object in place without replacing the engine, and should keep the hand setting or ask about it. Start recording needs a fresh engine for replay, so say that it starts a new session and reset sessionT0. Give the engine a settings update path or mutate S so no replacement is needed.
ASK: Should Restore defaults keep the shooting hand?
VERDICT: confirmed (low) Reproduced: Restore defaults took 1 shot with downrange set to 0 shots with downrange unset, and the summary then showed Time 0:02, Shots 0. Resetting the hand is what the button's name says, so that part is taste. The downrange loss is visible because the button returns to its unset colour. startRecording needs a fresh engine for replay by design.

### P11 [bug/medium/S] Recording a drill: results hide the stop button, and Change drill leaves the recording running
EV: Reproduced with Bill Drill. When the run ended, recording was still true and the element over the REC pill was drillResOv. After Change drill the state was running false, recording true, start screen shown with no sign of recording. After the 3-minute limit, stopRecording(false) opened Settings over the start screen by itself (index.html:1148 and 985).
IMP: The owner's recording workflow for drills ends with the stop button covered. A recording then collects up to 3 minutes of idle frames, and Settings later appears on its own.
REC: Stop and keep the recording when a recorded drill ends and its results are closed, or show 'Stop and save' on the results screen. Always stop the recording in leaveToStart(). Stopping at the time limit should not change screen unless the trainer is showing.
VERDICT: confirmed (low) Reproduced with Bill Drill: results open, recording true, drillResOv over the REC pill. After Change drill, running was false and recording still true on the start screen. Advancing the clock past 3 minutes opened Settings by itself. Only the owner's recording workflow is affected, not students.

### P12 [process/medium/S] Page changes carry no version, so nobody can tell which page a phone runs
EV: The version line shows only the engine version (index.html:1418). WQ-050, WQ-053, WQ-054 and WQ-056 all changed index.html under engine 0.18.1 (git log). package.json says 0.17.0. The worker's cache name also uses the engine version (sw.js:5-7), so a page-only release creates no new cache.
IMP: When a student's phone behaves differently in class, 'Engine 0.18.1' does not separate four different pages. Page-only releases also have no clean cache switch.
REC: Add an app version that changes with every release, separate from the engine VERSION used for replays. Show it on the start screen and in Settings, use it for the asset stamps and the cache name, and test that package.json, index.html and sw.js agree.
ASK: Should releases be tagged by the new app version instead of the engine version?
VERDICT: confirmed (low) The page at the WQ-050, WQ-053, WQ-054 and WQ-056 commits all ships engine 0.18.1, and package.json says 0.17.0. With today's network-first worker, a page-only release still reaches phones, so the missing cache switch does no harm now. An app version becomes necessary once assets are stamped and cached first.

### P13 [performance/low/S] Every frame forces a layout and redraws the target, even behind the start screen
EV: Measured over 3 s in headless Chromium: start screen idle gave 181 frames, 180 canvas redraws, 180 layouts and 180 style recalculations. Settings open gave 360 of each and 905 DOM mutations. Causes: the direction line's text and class are written without a comparison (index.html:1176-1181), drawTarget runs unconditionally (1183), renderLive writes text every frame (1379-1383), and drawAxis reads clientWidth after those writes (1386). Main-thread time was about 4 percent (7 percent in Settings) of a desktop core; phone cost was not measured.
IMP: Avoidable battery use and heat during a long lesson with the screen kept on. No visible defect was seen.
REC: Render the trainer only on the trainer screen. Write the direction line only when it changes, as setStatus and drillLine already do. Redraw the target only when a shot, trace or size changes. Limit the Settings live readout to about 10 updates a second. Keep the engine tick and 'f' rows at every frame so replays are unchanged.
VERDICT: confirmed (low) Confirmed by reading: drawTarget runs unconditionally at 1183 and the direction line is written each frame at 1176-1181. I did not repeat the measurements. A redraw-on-change flag must also cover changes to steadyDeg, hand, stats reset and resize, or the target goes stale.

### P14 [ux/low/S] Drill results and picker text start 32 px from the edge, inside the iPhone landscape inset
EV: The .ov .inner padding uses only the top safe-area inset (index.html:130), while the picker and results panels are widened to 820 px (174). Measured at 852x393: the results title and drill list start at x = 32 px. The iPhone 15 landscape side inset is about 59 px (my figure from general knowledge, not measured). Settings, summary and start content begin at 122 px and are clear. viewport-fit=cover is set, so the page extends under the inset.
IMP: With the island on the left, the middle rows of the drill list or results can be partly hidden. Not seen on a device.
REC: Use max(16px, env(safe-area-inset-left)) and the matching right value in the shared panel rule, as the tutorial already does (213). Check on the owner's iPhone in both landscape directions.
VERDICT: confirmed (low) Measured: the drill list starts at x = 32 at 852 px width, and .ov .inner uses only the top inset (130). Overlap with the real cutout is unverified. Button text starts further in than the panel edge, so results-table rows are the more likely casualty.

### P15 [accessibility/low/S] Dialogs do not take focus, close on Escape or block what lies behind them
EV: The overlays declare aria-modal, but only the tutorial receives focus (index.html:1681). Reproduced: after opening Settings, focus stayed on the covered gear, Escape did nothing, and Settings remained open. No element is made inert.
IMP: Screen-reader and keyboard users stay on hidden controls. The declared modal behaviour is not true.
REC: Let the router set inert on every screen except the current one, focus its heading, restore focus on return, and treat Escape as Back.
VERDICT: confirmed (low) Escape left Settings open, and only the tutorial calls focus() (1681). D-130 added the ARIA roles without focus handling. Low value for a touch-only class.

### P16 [ux/low/S] Labels are wrong when Settings is opened before Start
EV: Reproduced: Settings opened from the start screen reads 'Settings (training paused)' with Resume and Finish. Resume returns to the start screen rather than training (index.html:1695). Finish opens an empty summary whose Keep training button also returns to the start screen (1733-1736).
IMP: A new student sees controls for a session that has not begun, and 'Resume' does not do what it says.
REC: Before Start show a single 'Done' button and no 'training paused' text. Once the pause menu exists, move Finish out of Settings so that Settings contains only settings.
ASK: WQ-058 leaves Finish in Settings as an open decision: remove it once the pause menu exists?
VERDICT: confirmed (low) Reproduced: Settings before Start reads '(training paused)' with Resume. Finish opens the summary, and Keep training returns to the start screen. The queued WQ-058 text explicitly leaves the Settings header and buttons unchanged, so the queue item needs editing.

### P17 [bug/low/S] Laptop demo: releasing the mouse over a button leaves a phantom finger
EV: onMouse returns early for UI targets, including on mouseup (index.html:1068). Reproduced: press on the frame, drag to the gear, release. The engine still reports onRest true and armed true with no button held.
IMP: During a projector demonstration the trainer stays SAFE although nothing is pressed, until the next click on the stage. Phones are not affected.
REC: Handle mouseup before the UI check, and also clear the mouse point on window blur.
VERDICT: confirmed (low) Reproduced: press on the frame, drag to the gear, release. onRest and armed stayed true. Laptop demo only.

### P18 [maintainability/low/S] The no-network rule is stated but not enforced
EV: Hard constraint 3 forbids data leaving the phone, and index.html:320 promises it, but the page has no Content-Security-Policy. The inline script and style block rule out a strict policy today.
IMP: A later change could add an outside request without anything failing. With more files and more agents editing, the promise depends on review alone.
REC: After the split, add a CSP meta tag allowing only same-origin scripts, styles and connections, plus blob: if the recording download needs it. Check the share and download paths and file:// behaviour. Inline style attributes must be removed or allowed.
VERDICT: partly (low) No CSP exists, which is correct. The claim that the inline script and style block enforcement until the split is overstated: a policy with 'unsafe-inline' for script and style can already restrict connect-src, img-src and default-src to the same origin. This is hardening, not a defect.

PROPOSAL
**Recommendation:** split into classic `<script defer src>` files under one `TT` namespace, put a screen router in the middle, and make versioning atomic before the split.

**Why classic scripts and not ES modules.** Both need no build step. However, a module does not load from file:// (reproduced: Chromium blocks it by CORS), and both browser suites open index.html from file://. Module import paths would also need an import map to carry version stamps. Classic scripts keep file:// working, keep every version stamp in index.html, and match how engine.js already works in both browser and Node. The cost is that load order is maintained by hand and dependencies are not declared; a header comment and a load test cover that. If explicit imports matter more, modules are possible once the tests are served over local HTTP.

**Target file map (line counts are estimates)**
```
index.html            markup, stamped links, load guard (~220)
engine.js             unchanged, stays at the root
sw.js                 page request with timeout; stamped assets cache first
css/app.css           tokens, trainer, screens (~250)
js/version.js         app version
js/settings.js        store, migration, slider table, presets; pure (~170)
js/sound.js           Snd, vibration, audio health (~110)
js/router.js          screen table, go/back, history, focus, inert (~130)
js/session.js         engine owner, run lifecycle, onEvent, loop, pause rule (~200)
js/input.js           motion, touch, mouse, portrait hold (~90)
js/recorder.js        start, stop, save, labels (~120)
js/drills.js          one object per drill: texts, status line, result rows, tones; pure (~220)
js/drill-art.js       the five diagrams
js/trainer-view.js    layout, guard, target drawing, status, debug (~250)
js/screens/start.js, picker.js, pause.js, settings.js, results.js,
           summary.js, tutorial.js, classroom.js (later)
js/main.js            wiring, lifecycle, window.__tdt()
```
**Boundaries**
- Only session.js calls engine methods and logs rows. input.js hands it converted inputs.
- Only router.js shows or hides screens.
- Screens call session and router; they do not reach into each other.
- settings.js and drills.js have no DOM access, so Node can test them directly.

**Screen state machine**

| Screen | Engine runs | Back goes to |
|---|---|---|
| start | no | leaves the site |
| tutorial, picker, classroom | no | the screen that opened it |
| trainer | yes | pause |
| pause | no | trainer |
| settings | no | the screen that opened it (start, pause or trainer) |
| results | no | trainer, with a fresh run |
| summary | no | pause, or start if the session ended |

- The engine is paused when the current screen's row says so, or when the page is hidden, or when portrait has been held for 3 s. `setEnginePaused` stays the only writer of the `p` row and is still called once per frame, so recordings keep their format and replay unchanged.
- 'Rotate', 'No motion' and 'No sound' are conditions shown on the trainer, not screens. The no-motion rule becomes 'trainer is current and data is stale'.
- `go()` must run synchronously, because audio unlock and motion permission must stay inside the tap.
- Push the history entry inside the Start tap, since browsers may skip entries added without a gesture.

**Versioning and sw.js**
- index.html stamps every asset with the app version. The worker is registered as `sw.js?v=<app version>`.
- On install the worker caches the complete stamped file list, or fails as a whole. Old caches are deleted only after that succeeds.
- The page request goes to the network for about 2.5 s, then falls back to the cached page. Stamped files are served cache first by exact URL, so one page can never load another version's files.
- Store a newly fetched index.html only after its assets are cached, so an interrupted update leaves the old version working.
- A Node test checks three things: the sw.js list equals the files index.html uses, all stamps equal the app version, and the shipped files have not changed without a version bump (a committed hash).

**Migration order**
1. **Safety fixes in the current file:** P1, P2, P9, P10, P11, P17. Land WQ-057 here too.
2. **Versioning and worker:** P3, P4, P12. This must come before the split.
3. **Test helpers:** one shared page opener and touch/motion helper for the 14 file:// openings, so later steps change tests in one place.
4. **Move-only split:** CSS first, then drill art, settings, sound, drills, recorder, trainer view, tutorial. One commit per file, no behaviour change, element IDs and `__tdt()` unchanged.
5. **Router:** replace the show/hide code, derive the pause rule, add Back, focus and inert (P6, P7, P15), with the render saving of P13.
6. **New screens:** pause menu with Change drill (WQ-058 rewritten, P5), Settings without session controls (P16), then instructor or class setup.
7. **CSP (P18) and documentation:** update constraint 1, ARCHITECTURE.md and the repository layout. Line anchors in queued items become stale at step 4, so refresh them then.

**Risks**
- **Order-dependent startup:** a wrong script order fails at load. The load guard and one 'page opens with no error' test catch it.
- **Hidden shared variables:** `rec`, `running`, `sessionT0`, `S` and `engine` are read across the whole closure. Restore defaults replaces `S`, which would break any file holding a reference; change it to update in place before step 4.
- **Frame order:** keep the order of pause, `f` row, engine tick and render exactly as in tick(), and run the roundtrip suite after every step.
- **Phones:** steps 1, 2, 5 and 6 each need an iPhone and an Android check. Step 4 needs only a short one.
- **Parallel work:** steps 1 to 5 all touch index.html, so they must run one after another. After step 5, screens can be built in parallel.

NOTCHECKED
- **Real phones:** nothing was run on a device. All reproductions use headless Chromium with simulated touch and motion. Unverified there: iOS audio interruption, the Android Back gesture, wake lock behaviour, the iPhone share sheet, safe-area overlap, and frame cost on a phone.
- **Audio (P1):** I suspended the context artificially. The real iOS trigger and its frequency are unknown.
- **Mixed versions (P3):** proven with a local server using the live site's cache header, not with an actual GitHub Pages deploy. My 'version B' was an edited copy that deliberately needs a new engine export.
- **Browsers:** Safari and Firefox were not run. The file:// results for modules and stamped scripts are Chromium only.
- **Full test suite:** not run, as instructed.
- **Minor observations not raised as findings:** the wake lock is not released on returning to the start screen (seen in a probe). Stored settings are not checked for type or range (read in the code, effect not established).
- **Out of my area:** engine internals, small-screen visual design, tutorial wording, and accuracy of phone clocks for class codes.
