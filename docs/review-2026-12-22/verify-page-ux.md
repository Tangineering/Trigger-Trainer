MISSED
All probes are headless Chromium. Scripts are in <scratch>/verify-page-ux/ (a.js, b.js, sw.js, sw2.js).

1. **The split can break phones that already have the current worker (reproduced, high for the split).**
   - The worker is registered only at the end of start() (index.html:1430, D-128 d). The installed one caches index.html on every online load but knows nothing about new js/ files (sw.js:8, 30, 55).
   - I served a split release to a phone with the old worker, loaded it once online without tapping Start, then went offline. The new index.html came from the old cache, the split file was missing, and window.__tdt was undefined.
   - Neither proposal covers this first migration.
   - Fix: register or update the worker at page load when a controller already exists. Add the load guard (P9) in the same release. Test old worker to new release explicitly.

2. **Resuming audio plays every queued tone at once (reproduced).** See P1. Output peaked at 3.72 against 0.39 for one OK tone. On a phone held near a face this is a loud clipped burst. tone(), timerBeep(), shot() and startAlarm() (index.html:516-585) should do nothing while ctx.state is not 'running'. An alarm still active after resume should then be started fresh.

3. **Overlay buttons also ignore a second-finger tap (reproduced).** Drill results open when the finger returns to the frame, so the student is normally still touching the frame strip. Again did nothing in that state. The U-01 fix must be one shared button handler for the whole page.

4. **Session-only class settings would be saved to students' phones.** closeSettings() always calls save() (index.html:1451-1452), and save() stores every difference from DEFAULTS. A class link that writes into S would persist the first time a student opens and closes Settings. This needs a separate session layer over S.

5. **No Safari engine in any test.** tests/ and .github/workflows/test.yml use Chromium only, although iPhone Safari is a hard requirement. Playwright's WebKit build is dev-only and would catch layout, history and script-loading differences. It does not replace the phone check. The `browser` CI job is also not a required check yet (test.yml comment).

6. **Large backlog of unverified phone work.** docs/WORK_QUEUE.md lines 41-52 list 12 items as blocked:owner-machine. They include One Finger Control, No-Motion Banner, Stale Motion Pause, Offline Service Worker, Class Code Beeps and the tutorial. A restructure on top of them makes a phone failure hard to attribute. Do one owner phone pass and tag that version before the split.

CRITIQUE
**Overall:** the direction is sound: classic scripts, one screen table, versioning before the split. The two reviews duplicate each other (P1=U-10, P2=U-02, P5=U-04, P6=U-18, P16 is part of U-15) and disagree on order. Merge them into one plan.

**Classic scripts or modules**
- Classic scripts are the right choice while the suites open file:// pages.
- Top-level `const` in classic scripts shares one global scope across files, so two files declaring the same name fail at load. Each file needs its own closure and one `TT` export.
- `defer` changes timing: any inline load guard must run after the deferred files or listen for their error events.

**Versioning and sw.js**
- The claim that "one page can never load another version's files" is too strong. `engine.js?v=new` is still the same file on GitHub Pages, and the query does not select a version. If a CDN edge answers with the old file during a deploy, cache-first would keep the wrong content under the new stamp permanently. Check content as well: compare TDT.VERSION and an app version inside the scripts with the page's stamp, and refuse to cache on mismatch. Real file names per version would avoid this but clutter the repository.
- The present worker matches with `ignoreSearch` (sw.js:33, 43), so during the first migration it can answer a stamped engine request with the old engine when the network fails. See missed item 1.
- P4 without P3 makes mixed versions more likely. Ship both together.
- Keeping the old cache until the new one is complete conflicts with D-128 (c), where the new worker takes over at once. Record the change as a decision.

**Router and Back**
- Browsers may skip history entries that were added without a user gesture. Back can open the pause sheet once, but re-adding the entry inside the popstate handler has no gesture, so a second Back may leave the page. Re-add it on the next tap, such as Resume.
- Back is not a gesture for fullscreen or audio. Those must be requested on the Resume tap.
- Android Chrome normally uses the first Back to leave fullscreen. Handle fullscreenchange as well, and test on the Pixel before promising "Back means Pause".
- "go() must be synchronous" is right but not sufficient. start() already awaits the permission request before fullscreen (1421-1428). A multi-step Get ready flow must keep permission and audio unlock in the same tap.
- The proposal says pausing stays once per frame. Today setEnginePaused is also called from visibilitychange (1466) and the stale-motion path. Keep those, because animation frames stop while the page is hidden.

**Replay identity**
- Moving code and adding a router do not change replays if every engine call is still logged in the order it is applied.
- A new row type for clearing downrange is avoidable. replay() has no default case, so an older replay would ignore the row silently and diverge. A new engine on New session, after stopping any recording, gives the same result with no format change.
- "Restore defaults updates S in place" is a required step before the split, as the page review says.

**UX proposal**
- The pause sheet has seven actions. At 48 px each they need about 336 px plus a title, and an iPhone landscape page is about 340 px high. Use two columns or fewer actions. It also contradicts D-145 (four buttons, no descriptions).
- Four Get ready steps add friction for every student. Set downrange is optional (D-31) and not needed for Low Ready or Transitions (D-96, D-112). Show a step only when it is unmet, and never block Start on downrange.
- Opening the pause sheet after every return from background adds a tap to a class-code round, where the phone rejoins by itself today.
- A QR scan usually opens a new tab: new motion permission, new audio unlock, lost stats. Use the link to set up the class once, not for each drill change.
- The instructor page's countdown depends on the laptop and phone clocks agreeing. No network check is allowed, so it needs a visible warning.
- Colouring the whole slide by state needs text or shape as well, for colour-blind students, and the contrast work of D-130 must be redone.
- Drawing the gun rotated on a portrait-locked phone should be dropped from this round. Help text and a Back button solve the problem at far lower risk.

**Suggested order**
1. One owner phone pass on the current build, including the two-finger tap and a call mid-session.
2. Safety fixes: audio resume with no tone pile-up, shared button handler, rotate overlay, New session downrange, alarm wording.
3. Load guard, stamps and worker migration as one release.
4. Router and pause menu with Change drill, before the file split. This delivers the owner's stated goal first. The page proposal puts it behind a move-only split that students never see. The cost is one larger edit in the single file.
5. File split, then start screen, picker, results and Settings, then the class link.

**Owner decisions needed first:** the pause menu contents (D-145), the file split (hard constraint 1, I-13), class links (I-14), and class code survival over reload (D-139).

**Not checked:** any real phone, Safari, frame cost, contrast figures, the full test suite, and P13's measurements.