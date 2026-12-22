## queue
The queue is accurate about what shipped, but nearly everything left in it is owner phone work. `wq.py check` passes. 12 of the 14 items are blocked:owner-machine, and only WQ-057 Summary Qualifier Notes and WQ-058 Pause Menu are buildable. The live page is byte-identical to main for index.html, engine.js, sw.js and the manifest, so every phone check can run today without a deploy.

**Keep:** the item format, the replay-identical rule, the release branch, and the once-per-episode stale-motion pause.

**What changes the plan:**
1. WQ-023 Android Shot Vibration has a probable cause: Chrome before 162 drops web pulses up to 1000 ms when Android touch feedback is off.
2. Phones that saved settings before 2026-10-21 are stuck at 35 px trigger travel (reproduced). Ricky's iPhone 15 is probably one. The 60 px feel checks mean nothing until Restore defaults.
3. WQ-058 Pause Menu as decided has no Change drill, which is the owner's main complaint. It should be absorbed into the screen restructure.
4. WQ-045, WQ-050 and WQ-054 are now one test, because Settings covers the banner.
5. About half of the WQ-006 checklist is stale or already answered by recordings.
6. WQ-042 and most of WQ-047 can be done from this machine with `gh` once Ricky approves.
7. The browser CI job still flakes, so it should not be a required check.

Do sensor, engine and platform checks now. Hold layout feel, re-recordings, tutorial content and pause-menu checks until the GUI restructure is on `release`.

### Q-01 [process/high/S] WQ-051 Class Code Beeps
EV: docs/WORK_QUEUE.md WQ-051 says 'Not on `release` yet' and describes a 10 s cycle. Both are stale: live engine.js hash equals main (0.18.1) and DEFAULTS.classCycleMs is 8000 (engine.js:41, D-138). The code is session-only (D-139; index.html:1741 clears it in New session). The owner half has never been run.
IMP: This is the only feature built for a whole room at once. Its central claim, that phones beep together, has no real-phone evidence. If a phone's clock is off by a second, the class hears it.
REC: KEEP. The code is done; only the owner half remains. On iPhone 15 and Pixel 11 side by side: tap Drill, highlight Low Ready, type the same code, tap Choose, tap Start. Put fingers on the frame right after a beep, and listen for five beeps that sound as one. Lift one finger before a beep: that phone stays silent and rejoins later. Then check that both results show five reps and a Class code row. Run this NOW: the schedule is engine code and survives any page split. Correct the stale 'not on release' and '10 s' text. In the restructure, the class code becomes the core of instructor mode (see Q-25 and Q-30), and a drill change must not clear it.
VERDICT: -

### Q-02 [process/medium/S] WQ-031 One Finger Control
EV: The engine half shipped in 0.17.0: `resolveControl`, `st.ctrl` and `st.ignored`, with five smoke scenarios and synthetic/two-finger.json. `window.__tdt()` reports `ignored` (index.html:1765). Live = main.
IMP: Only synthetic multi-touch has been tested. Real iOS and Android touch-id behaviour with two fingers is unverified.
REC: KEEP. Four phone checks remain on Pixel 11 (or S20+) and iPhone 15. (1) One finger on the frame and a second pulls the trigger three times: no shot. (2) Lift the first and pull again with the second: still no shot. Lift that and press normally: it fires. (3) Hold the trigger and put a second finger on the strip: no OK tone, and moving alarms. (4) Two fingers on the frame, lift the first: contact is lost. Run NOW. It is independent of the page restructure and only needs repeating if ZONES or touches() change. The proposed `two-finger` recorder label is optional; drop it.
VERDICT: -

### Q-03 [process/high/M] WQ-006 Second Phone Recordings
EV: Checked line by line against the code and recordings.
- WQ-009 line: no flat-finger section exists in index.html.
- WQ-002 line: expects an 'Android note' and 'iPhone note' on the start screen; #startOv (index.html:296-322) has neither. pixel-11/tdt-free-2026-10-21-19-43-01.json already has ios:false at 918x411, against 852x331 before the fullscreen fix.
- WQ-015 line: the same file shows jerkMs 300.
- WQ-011 and WQ-017 lines mention 3 degrees; the default is 5 (engine.js:22, D-81).
- WQ-012 line: replay already reports the axis estimate per recording.
- WQ-021 line is a slider minimum covered by tests/smoke.js.
- No recording exists with pullPx 60 or on engine 0.12.0 layout, except two S20+ axis files at pullPx 35.
IMP: The item is an unreadable pile of 13 checks plus a two-phone re-recording. Several checks cannot pass as written, so the owner will never clear it. Meanwhile no real recording covers the current layout, 60 px travel, or any timed drill.
REC: MERGE INTO two new items, then close WQ-006.
(A) 'Phone Sensor Checks', NOW: iPhone 15 3-minute jig drift run (Q10); portrait flip and 4 s portrait hold on iPhone (WQ-013); slow 10 degree sweep, still hold and barrel twist on both phones (WQ-011).
(B) 'New Layout Recordings' (D-76), AFTER the GUI restructure freezes ZONES: the 12-drill set plus one recording per timed drill on both phones, then the agent half (`legacy/` folder rule, tighten the D-67 expectations).
Close without phone work: the WQ-009, WQ-012, WQ-015, WQ-017 and WQ-021 lines and the note-text part of WQ-002. The remaining S20+ drills are optional.
ASK: Is the full 12-drill re-recording on both phones still wanted, or is a reduced set enough (axis pair, clean-press, off-frame-move, 180-break, one timed drill, free)?
VERDICT: -

### Q-04 [process/medium/S] WQ-045 No-Motion Banner
EV: Reproduced at 844x390 with no motion: 2.6 s after Start the topmost element over #motionBanner is #settingsOv, with paused true and motionPaused true. updateMotionBanner opens Settings in the same frame as the banner (index.html:1100-1121). The WQ-045 owner step 'after about 2 s the banner' therefore cannot be seen as written until Resume is tapped.
IMP: The owner would follow a check whose expected screen no longer appears.
REC: MERGE INTO WQ-050 Stale Motion Pause. One iPhone test covers both, with one Android normal-use observation. In the restructure this becomes a 'Motion blocked' screen state with its own fix page, replacing the banner plus a Settings section. Its iPhone text says 'Close this tab' (index.html:1097), which does not fit the home-screen app; add a standalone wording.
VERDICT: -

### Q-05 [process/high/S] WQ-050 Stale Motion Pause
EV: index.html:1113-1119 and 1438-1448. Reproduced: Settings opens paused, with the Safari text for a non-Android user agent. overlayOpen() (index.html:1088) is a hard-coded list of six overlay ids.
IMP: In a large class, a student who taps Don't Allow has a trainer that cannot work and must recover alone. Any new overlay not added to overlayOpen() will have Settings pop over it.
REC: KEEP, absorbing the owner halves of WQ-045 and WQ-054.
- iPhone 15, in a fresh private tab: Start, Don't Allow. After about 2 s Settings opens at Motion data. Follow the steps: the trainer runs and Settings does not reopen.
- Pixel 11: normal use plus one trip to the background never opens Settings.
The permission behaviour is worth testing NOW because it decides the recovery wording. The screen itself will be redesigned, so repeat the visual check AFTER. A screen state machine should replace the overlayOpen() list.
VERDICT: -

### Q-06 [process/medium/S] WQ-054 Android Motion Setting Hint
EV: motionFixText() Android branch at index.html:1094-1095. The owner half asks for the line on Pixel 11 with Motion sensors blocked, plus a report from the student's Pixel 9. It is shown in the same Motion data section as WQ-050.
IMP: It is a separate queue item for one extra minute of the same test.
REC: MERGE INTO WQ-050 Stale Motion Pause. On Pixel 11 block Motion sensors in Chrome's Site settings, Start, read the Android line, allow, reload, and confirm it works. The student's Pixel 9 report is a nice-to-have and must not hold the item open.
VERDICT: -

### Q-07 [bug/medium/S] WQ-023 Android Shot Vibration
EV: The page asks for pulses of 45 ms (shot), 300 and 600 ms (alarms), 80 ms and shorter (index.html:931-947).

I read Chromium's public repo. Commit d66ea4aaa561 (2026-12-17, chrome/VERSION 162 at that commit) says Android 13+ reclassifies unknown-usage effects of up to 1000 ms as touch feedback and ignores them when touch feedback is off. navigator.vibrate() then silently drops every such pulse; the fix tags them as media. The same file also skips vibration when the ringer mode is silent. The observed phones ran Chrome 155.

Side note: docs/CLASS_USE.md:137 says the trigger reset vibrates, but onEvent has no 'reset' case.
IMP: This probably explains why nobody felt a shot, and it is not a page bug. It also predicts that alarm vibrations are dropped on the same phones. A class of silenced phones would feel nothing on any Chrome version.
REC: KEEP, with the owner test replaced by a two-minute one. On Pixel 11 with the ringer on, fire a shot and trip an alarm with Settings > Sound & vibration > Vibration & haptics > Touch feedback OFF, then ON. Expect nothing with OFF and a buzz with ON. The debug line should read `vib: true` in both. If so, record the fact in CLAUDE.md and README, fix the CLASS_USE sentence, and close with no code change; Chrome 162 fixes it. Never build a cue that relies on vibration. Run NOW; the restructure does not affect it.
VERDICT: -

### Q-08 [process/low/S] WQ-037 PNG Home Icons
EV: The four PNGs, the apple-touch-icon link and the manifest entries are live (live manifest hash = main). The item still says 'Blocks: WQ-043', which has shipped.
IMP: Only two looks at a home screen remain.
REC: KEEP. iPhone 15 Safari: Share > Add to Home Screen shows the pistol icon. Pixel 11 Chrome: menu > Add to Home screen or Install shows the icon uncropped. Run NOW, and use the same installed iPhone icon for the WQ-043 test. The GUI restructure does not touch it. If Q21 Custom Domain is accepted, icons must be added again from the new address.
VERDICT: -

### Q-09 [process/low/S] WQ-042 GitHub Repo Metadata
EV: `gh api` on 2026-12-22: description null, homepage null, topics []. usesCustomOpenGraphImage is false. The local gh login has admin permission on the repo with `repo` scope, so the item's claim that no agent tool can write these is no longer true.
IMP: Link previews and search show a bare name. The item has sat since 2026-10-25 for a five-minute job.
REC: KEEP, but reclassify. After a yes from Ricky, an agent sets description, homepage and topics with one `gh repo edit`. Only the social preview image needs the owner in the browser (Settings > General > Social preview). Take that image AFTER the GUI restructure so it shows the new start screen. If Q21 Custom Domain is accepted, set the homepage after it.
ASK: May an agent set the description, website and topics listed in WQ-042 with `gh repo edit`?
VERDICT: -

### Q-10 [architecture/high/M] WQ-043 Offline Service Worker
EV: sw.js:9 hard-codes PAGES as './', index.html, engine.js and the manifest. sw.js:59 passes every unlisted file through uncached. The cache name is only the engine VERSION (sw.js:6-8). networkFirst decides per file (sw.js:29-41).
IMP: If index.html is split and a new file is missed in PAGES, the page works online and breaks offline at a range. With many files, network-first per file can also serve a mix of new and cached old files on weak signal. Page-only releases do not change the cache name.
REC: KEEP the owner half, and add a sw.js change to the file-split item.
- Owner, NOW: on iPhone 15 (Safari tab and home-screen app separately, since each must be opened and Started once online) and Pixel 11, load, Start, close, flight mode, reopen, Start, run a drill.
- Step 3 (a new version arrives within two loads) can only be tested at the next deploy, so do it AFTER, with the restructure release.
- Agent work in the split: one file list shared by sw.js and a test that compares it with the page's own script and link tags; a site version separate from the engine VERSION; all shell files from one version together.
VERDICT: -

### Q-11 [process/medium/S] WQ-047 Main Branch Protection
EV: `gh api`: main 'Branch not protected' (404), rulesets []. The last 100 runs are 95 success, 3 failure, 2 cancelled; all three failures are in the `browser` job. Run 41543865627 failed on release at a70f46d while the same commit passed on main. Local main is 9 commits ahead of origin/main.
IMP: Anyone with push access, including an agent session, can force-push or delete main or release. Making `browser` required today would block merges at random.
REC: KEEP. Require only `replay`, block force pushes and deletion, and give the admin a bypass so queue commits still land. Add the no-force-push and no-deletion rule to `release` too. The gh login can create the ruleset once Ricky says yes. Do it after the 9 local commits are pushed and before the restructure rounds. Add `browser` only after Q-34 is fixed.
ASK: May an agent create the ruleset with `gh api` (require `replay`, admin bypass, no force push or deletion on main and release)?
VERDICT: -

### Q-12 [ux/medium/M] WQ-056 How It Works Tutorial
EV: tutSteps() (index.html:1632-1662) covers holding, frame, alarm, press, reading the shot, 180, drills and ready. No step tells the student how to pause, restart, change drill or leave. D-140 fixes a maximum of eight steps and forbids auto-opening. In landscape the How it works button sits at y=445-492 at 390 px height, below the fold (measured).
IMP: The first thing a new student sees in a large class hides the only self-teaching material. That material also omits exactly the questions the owner keeps answering by hand.
REC: MERGE INTO new-student onboarding.
- Owner, NOW: only the audio half. iPhone with the silent switch on and Android: hold each Hold to hear button, and Start from step 8 has sound. This tests platform behaviour that survives.
- AFTER: the content, picture and Reduce Motion checks, since the pictures draw the current screen and the pause menu must be added.
- Keep the SVG helpers and bindTestSound. Replace or combine a step to stay within eight.
ASK: D-140 c says the tutorial never opens by itself. For larger lessons, should it be offered once on a phone's first visit, or at least be the most prominent choice on the start screen?
VERDICT: -

### Q-13 [ux/low/S] WQ-057 Summary Qualifier Notes
EV: The qualifiers are still in the code: index.html:1704-1715 (summary), 836 ('runs with no alarm'), 843ff (Low Ready rows). The item's anchors are stale (it cites 1407, 1414-1425, 763, 784-785) and it names engine 0.18.0 (now 0.18.1). Its Verification line points at docs/screenshots/wq-054/, which holds WQ-054's banner images.
IMP: Built alone, this rewords two tables that the restructure will redraw. An agent following the brief would also mix its screenshots into another item's folder.
REC: MERGE INTO the results and summary screen redesign. Carry over D-144 word for word: short labels, one line stating the D-45 rule, no drill-name row on the summary. If the restructure is delayed by more than one round, ship it alone with fixed anchors and docs/screenshots/wq-057/.
VERDICT: -

### Q-14 [ux/high/L] WQ-058 Pause Menu
EV: D-145 fixes four buttons: Resume, Reset drill, Finish, New session. There is no Change drill.
- Today's mid-session path was reproduced at 7 taps: gear, Finish, New session, Drill, entry, Choose, Start. New session also clears the stats and the class code (index.html:1737-1743). With WQ-058 as written the path is still 6 taps.
- setPaused(true) cancels an active run, so for a timed drill Resume and Reset drill both give a fresh run; only the stats differ.
- The brief never mentions overlayOpen() (index.html:1088), so stale motion would open Settings over the menu.
- It lets a recording continue while the menu is open, but leaveToStart() (index.html:808-814) never stops one.
- Its screenshots folder (wq-055/) and engine version are stale.
IMP: The owner's stated pain is that students cannot exit, change drill or restart alone. Building this as written would leave 'change drill' unlabelled and buried.
REC: SUPERSEDE by a pause menu built as a state of the new screen state machine: Resume (or 'Restart run' when a timed run was cancelled), Restart, Change drill (opens the picker directly and keeps the class code), Finish, Exit to start. Keep from WQ-058: the button beside the gear, no descriptions, the reset pieces, `pauseOpen` in `__tdt()`, dialog labelling, and the two-hand reach check. Stop or block recordings when leaving. The owner check runs AFTER.
ASK: Amend D-145 to add Change drill, which keeps the class code and session stats and goes straight to the picker? And should Settings lose its Finish button once the pause menu has it?
VERDICT: -

### Q-15 [ux/high/M] Parking lot: Compact Landscape Start Screen
EV: Measured with Playwright: the Start button spans y=584-631 at 844x390, 852x321, 667x375 and 918x411. The parking-lot entry says 500 px, so WQ-056's button pushed it further. Total content height is 786 px. In portrait 390x844 it spans 702-749.
IMP: On every phone held the way the app requires, Start, the drill picker and How it works are all below the fold. A new student sees only a warning box and part of a list, and needs an instructor to say 'scroll down'.
REC: MERGE INTO the start-screen redesign in the GUI restructure, as a first-priority acceptance line: Start, the drill choice and How it works visible without scrolling at 667x375 and 852x321.
VERDICT: -

### Q-16 [architecture/low/S] Parking lot: Axis Auto-Switch
EV: D-52 makes 'auto' mean x/y/z on every platform. All three measured phones fit it (D-40, D-58, D-80), and the advisory estimate agrees. No phone has been seen that needs a switch.
IMP: Building it would let the mapping change mid-session for no known phone, at a risk to replay determinism.
REC: CLOSE. The condition it waited for, a second phone's recordings, has arrived and says it is not needed. Keep the advisory readout. Reopen only if a phone's axis recordings disagree with `auto`.
VERDICT: -

### Q-17 [test/low/S] Parking lot: Synthetic Axis Recordings
EV: The entry is about test data for tests/axis-estimate.js, a research harness for the axis question. Real recordings from three phones now answer that question.
IMP: The value is only in an offline tool whose question is closed.
REC: CLOSE together with the axis auto-switch. If tests/make-synthetic.js is touched in the restructure, emitting gravity is a small bonus, not an item.
VERDICT: -

### Q-18 [process/low/S] Parking lot: Q2 Thresholds Entry
EV: The parking-lot entry repeats OPEN_QUESTIONS Q2 with two data points (0.70 and 0.96 degrees).
IMP: Two places hold the same question.
REC: MERGE INTO Q2 Beginner Thresholds (Q-28 below). Move the two data points there and delete the parking-lot entry.
VERDICT: -

### Q-19 [process/low/S] Parking lot: Q3 and Q4 Class Observation Entry
EV: The entry repeats OPEN_QUESTIONS Q3 and Q4 and names I-01 as the fallback.
IMP: Duplicate bookkeeping.
REC: MERGE INTO Q3 Zone Layout Fit and Q4 Stray Palm Contact, and delete the parking-lot entry.
VERDICT: -

### Q-20 [process/low/S] Parking lot: Re-record Safe-Move
EV: The three pixel-11 safe-move files are engine 0.6.0. D-76 already asks for a full new drill set that includes safe-move.
IMP: Redundant with a larger ordered task.
REC: MERGE INTO the 'New Layout Recordings' item split out of WQ-006.
VERDICT: -

### Q-21 [maintainability/low/S] Parking lot: Dial Cap From Guard Edge
EV: index.html:630-632 reserves a fixed 160 px beside the dial, already changed once (140 to 160) when the guard grew.
IMP: The next guard or trigger shift, or a longer button label, can overlap Set downrange again.
REC: MERGE INTO the trainer-screen layout work of the GUI restructure. It is an implementation detail of a layout being redrawn and does not need its own Ricky decision.
VERDICT: -

### Q-22 [process/low/S] Parking lot: Custom Domain Entry
EV: The entry says 'sequenced before WQ-037 and WQ-043 and after Q19'. Q19 is resolved and both items have shipped, so the sequencing no longer holds. The Pages API shows cname null.
IMP: The entry gives wrong ordering advice.
REC: MERGE INTO Q21 Custom Domain and delete this entry.
VERDICT: -

### Q-23 [process/low/S] Parking lot: Move Planning Files Entry
EV: The entry repeats Q20.
IMP: Duplicate bookkeeping.
REC: MERGE INTO Q20 Planning Files Location and delete this entry.
VERDICT: -

### Q-24 [docs/low/S] Parking lot: Recordings Folder Note
EV: The entry itself says 'nothing left to do unless a second Pixel appears'. tests/recordings/ has pixel-11, iphone-15 and samsung-s20.
IMP: Noise.
REC: CLOSE. Delete the line.
VERDICT: -

### Q-25 [ux/high/M] I-14 Settings Sharing
EV: docs/CLASS_USE.md tells the instructor to 'tell students the same numbers' and warns that phones with different Class cycle values never agree. Settings are already stored as a small diff (changedFrom, index.html:468-472), which fits in a URL fragment. The class already uses a QR code for the site URL.
IMP: In a large room, one phone with a different class cycle or drill is a separate support visit. Drill choice, class code and settings are each entered by hand today.
REC: MERGE INTO a class / instructor mode. The instructor makes one link such as `#class=ABC&drill=lowready&...`. The page reads it once at load, shows 'Class setup applied' and strips it. The fragment never leaves the phone, so constraint 3 holds. Any outside QR tool can print it, so an in-page QR generator is optional and can come later. This gives the largest reduction in per-student help of any idea on the list.
ASK: Promote I-14 Settings Sharing as a class link carrying drill, class code and settings? If so, may it override a student's own saved settings for that session only?
VERDICT: -

### Q-26 [architecture/high/L] I-13 Index File Split
EV: index.html was 105 KB when the idea was logged. It is now 144 KB and 1782 lines, with one IIFE from line 460 to the end. engine.js is 947 lines and tests/smoke.js 2611.

Probe: a native `<script type=module>` import from a file:// page is blocked by CORS in Chromium, while a plain `<script src>` loads. tests/smoke.js:24 and tests/roundtrip.js:27 open the page over file://.
IMP: Every UI item serialises on one file; six queue items carry 'do not run in parallel' lines. The pause menu, onboarding and class mode would all be written into the same IIFE.
REC: SUPERSEDE by the restructure itself: promote it now and do it first. Hard constraint 1 names the files, so it needs a logged Ricky decision. If native modules are chosen, the suites must first move to a small local HTTP server (the WQ-043 block already runs one). Plain scripts need no test change. Also update the sw.js list, the CLAUDE.md constraint and layout, and the 'never in parallel' rule per file. The other listed objection, stale line anchors, disappears if the queue is rewritten at the same time.
ASK: Relax hard constraint 1 to 'a small set of static files with no build step', replacing the named two-file list?
VERDICT: -

### Q-27 [docs/low/S] Closed questions: Q1 Aim Trace Directions, Q5 Shots During Alarm, Q6 Session Summary, Q7 Hosting Location, Q8 Finger Resting on Trigger, Q9 Cant in 180 Check, Q12 Default Change Propagation, Q13 Run-Time Axis Estimate, Q14 iPhone Clean-Press Failure, Q15 False Portrait Reports, Q16 Motion Gap Bridging, Q17 Layout Replay Changes, Q18 Transitions Muzzle Guard, Q19 Release Deployment, Q22 Class Low Ready
EV: Every row in docs/OPEN_QUESTIONS.md is struck through and names its decision. For Q19 the Pages API confirms source branch `release`, HTTPS enforced. Q12's text 'Until WQ-015 ships' is stale, but its answer has a migration hole (see Q-33).
IMP: 15 of 22 rows in the open-questions file are not open.
REC: CLOSE all fifteen. Move them to a 'Resolved' section below the open ones so the file shows at a glance what waits on Ricky.
VERDICT: -

### Q-28 [process/medium/S] Q2 Beginner Thresholds
EV: The question still quotes 'pull 35 px'; the default is 60 (engine.js:29). Every recording in tests/recordings with a real phone was made at pullPx 35, by the owner. No labelled student data exists.
IMP: False alarms from tight defaults scale with class size and nobody is free to retune each phone.
REC: KEEP. Correct the 35 px text. Answer it from a class rather than by more analysis: note which preset (Low, Default or High) the room ends up on, and collect recordings from two or three volunteers. The class link (Q-25) then sets the chosen preset for everyone. Not blocked by the restructure.
VERDICT: -

### Q-29 [process/medium/S] Q3 Zone Layout Fit and Q4 Stray Palm Contact
EV: Both need class observation. The layout has changed since they were asked (WQ-016, WQ-020, WQ-024) and WQ-031 now ignores later fingers. A finger first resting on the grip does not control the engine unless it enters a zone.
IMP: A palm or finger that lands first inside the frame strip or trigger zone would take control and lock out the index finger until it lifts. That is my reading of the rule, not something observed.
REC: DEFER to the first class after the GUI restructure freezes ZONES. The owner watches five to ten students and notes who cannot reach or who sees no response. Add a visible 'another finger is touching' hint to the restructure backlog, since `st.ignored` already exposes it.
VERDICT: -

### Q-30 [ux/medium/M] I-29 Class Code
EV: WQ-051 delivers this for Low Ready with wall-clock slots, which is better than the idea's tap-together start. Only `DRILL_DEFS.lowready` is `shareable: true`. The other timed drills still draw a private random delay per phone.
IMP: With a whole room on Bill, Box or Transitions, every phone beeps at a different time. This is the same problem that motivated WQ-051.
REC: SUPERSEDE by WQ-051 Class Code Beeps for Low Ready. MERGE the remainder (a class-timed first beep for Bill, Box and Transitions) into class / instructor mode; the slot functions are already generic. Do it after the owner confirms WQ-051 on two phones. It changes engine outputs, so it needs a VERSION bump.
ASK: Should a class code also synchronise the start beep of Bill Drill, Box Drill and Transitions?
VERDICT: -

### Q-31 [docs/low/S] Promoted and finished ideas: I-03 Operating Modes, I-04 Portrait Hold, I-05 iPhone Orientation Error, I-06 Phone Slide Detection, I-07 Shot Timer, I-08 Box Drill, I-09 Bill Drill, I-10 Low Ready Cycles, I-11 Offline Use, I-12 Accessibility Pass, I-34 Visual Tutorial
EV: Each row carries a promotion, and docs/WORK_COMPLETED.md has the matching entries (WQ-013, WQ-014, WQ-017 and WQ-019, WQ-027 to WQ-030, WQ-044). WQ-043 and WQ-056 have only owner halves left. I-07's par time is the one unbuilt part and lives on in I-22.
IMP: None beyond clutter.
REC: CLOSE all eleven as delivered. Move the rows to a 'Promoted' section. I-06's long evaluation stays as the record of why slide detection was not built.
VERDICT: -

### Q-32 [architecture/medium/L] New drill ideas: I-15 Shoot No-Shoot Drill, I-16 Slow Press Drill, I-17 Hold Test, I-18 Reset Drill, I-19 Follow-Through Drill, I-20 Ready Positions Drill, I-21 Turn to Downrange, I-22 Par-Time Reps, I-23 Pace Ladder, I-24 Failure Drill, I-25 Simulated Reload Strings, I-26 Surprise Stoppage, I-27 Dry Dot Torture, I-28 Randomized Break Point, I-32 Mixed Bag
EV: Drill logic is spread over DRILL_DEFS, drillShot and tickDrill in the engine closure, plus DRILL_SVG, DRILL_MODES, showDrillResult branches, drillLineText and DRILLS labels in index.html. The ideas need fields that do not exist: cue types (I-15, I-23, I-32), par events (I-22), pull position after the break (I-18), dud outcomes (I-26), and a D-24 exception (I-17). I-20 and I-21 rely on things the phone cannot sense.
IMP: Each new drill today touches about seven places in two shared files. A picker with more entries also makes the choice harder for new students.
REC: DEFER all fifteen until after the restructure. Let them shape it: one drill descriptor per drill (definition, diagram, status text, result rows, recorder label). When Ricky picks one, start with I-15 Shoot No-Shoot Drill, which uses what this app senses best, then I-16 Slow Press Drill, the simplest for beginners. I-21 and I-27 are weakest because the app cannot check most of what they ask.
VERDICT: -

### Q-33 [bug/high/S] Settings v1 migration keeps the old 35 px trigger travel (new; affects WQ-006, WQ-015, WQ-016 checks)
EV: index.html:473-480 drops only `jerkMs === 500` when migrating a v1 save. WQ-015 (22f253c, 12:15) landed 39 minutes before WQ-016 changed pullPx from 35 to 60 (191ef2d, 12:54, 2026-10-21), and D-66's exemption list was not updated.

Reproduced: a v1 save with pullPx 35 loads as stored v2 `{"pullPx":35}` and slider 35.

Both samsung-s20 recordings (engine 0.12.1, default 60) carry pullPx 35 with volume 0.4, which fits this. The iPhone 15 file (0.9.0) shows volume 0.1, so that phone had a v1 save too.
IMP: Any phone where a slider was moved before 2026-10-21 and that first loads a newer page fires at 35 px instead of 60, permanently, and looks user-chosen. Students from earlier classes get an easier trigger than the rest of the room. The owner's '60 px pull' checks would silently test 35.
REC: KEEP as a new small P1 item. Drop pullPx 35 in the v1 migration, and clear a stored v2 pullPx of exactly 35 once. A student who truly chose 35 loses it once, the same trade as D-66. Until then the owner script starts with Restore defaults.
VERDICT: -

### Q-34 [test/medium/S] Flaky deferred-beep smoke check blocks a required browser check (new; affects WQ-047)
EV: Run 41543865627 failed only on 'WQ-027: deferred beep' with 461 ms. tests/smoke.js:783-788 allows 350 +100 ms of wall time, and that section does not use WQ-036's held clock. The same commit passed on main two seconds earlier. The other two failures were the recorder scroll check, already fixed in 066b0e5.
IMP: The latest CI run on the deployed branch is red for no product reason. A red badge that means nothing trains people to ignore it, just before a large refactor that depends on this suite.
REC: MERGE INTO the test work that precedes the restructure. Judge the hold from engine event timestamps, or run this block on the held clock. Then collect about 20 green runs before requiring `browser`.
VERDICT: -

### Q-35 [bug/medium/S] Recording keeps running when leaving by Change drill (new; affects WQ-058 and D-76 recordings)
EV: Probe with a recording active: I showed the results overlay by adding its class (a stand-in for drillEnd), and it covers the REC pill. Tapping the real Change drill then gives recording true, running false, the start screen shown, and the start screen covering REC. leaveToStart() (index.html:808-814) never stops `rec`; only the 3-minute cap or the gear does.
IMP: When recording a timed drill, the stop button disappears at the moment the drill ends. The owner must tap Again to reach it, which adds a second `r` row to the file. This will bite exactly when timed-drill recordings are made.
REC: KEEP as a requirement of the screen state machine: leaving the trainer or finishing a recorded drill ends the recording and offers Save. If the re-recordings happen before that, tell the owner to tap Again and then REC.
VERDICT: -

### Q-36 [process/medium/S] Q10 Long-Drill Gyro Drift
EV: Pixel 11 is resolved. The iPhone 15 reads 1.6 degrees at the last rest after WQ-014 when the 93 s file is replayed (CLAUDE.md), but no 3-minute iPhone run exists.
IMP: The 180 rule is the safety-relevant alarm. A long class session on iPhones has no measured drift.
REC: KEEP. One 3-minute jig recording on iPhone 15, NOW: label `free`, set downrange on the jig, swing about 90 s, rest 10 s on the jig, swing, end resting 10 s, and stop before 3:00 because the recorder cuts off there. The restructure does not affect it. Under 5 degrees at each rest closes both Q10 and I-02.
VERDICT: -

### Q-37 [process/low/S] Q11 iOS Detection
EV: Marked resolved but 'pending a phone check'. The Pixel 11 file of 2026-10-21 (0.11.0) and both S20+ files already carry ios:false. The Pixel viewport grew from 852x331 to 918x411, consistent with fullscreen working. The 'note text' it wants checked no longer exists.
IMP: A question stays open for evidence that is already in the repo.
REC: CLOSE, citing those recordings. The first step of the phone script (Start goes fullscreen in landscape) confirms it in passing.
VERDICT: -

### Q-38 [process/low/S] Q20 Planning Files Location
EV: Only CLAUDE.md and .claude/ are in the root; the other planning files are already under docs/. CLAUDE.md must stay where Claude Code reads it, and scripts/wq.py and three skills cite the current paths.
IMP: Cosmetic only; moving would rewrite paths across skills in the middle of a restructure.
REC: CLOSE as not worth doing. If the owner wants a cleaner root, the better change is trimming CLAUDE.md, whose per-item WQ blocks could move to docs/ARCHITECTURE.md when the files are split.
ASK: Close Q20 Planning Files Location as 'leave where they are'?
VERDICT: -

### Q-39 [process/medium/S] Q21 Custom Domain
EV: Pages API: cname null, serving tangineering.github.io/Trigger-Trainer over HTTPS from `release`. Storage, service worker, icons and iPhone motion permission are all per origin.
IMP: Moving later resets settings, icons and offline caches on every student's phone and changes the printed address. The cost grows with each larger class.
REC: KEEP and decide before the next large class and before the phone script's icon and offline steps. If yes: DNS CNAME, `CNAME` file on `release`, Pages setting, new QR code. If no, close it for good. A class link (Q-25) should be printed only after this is settled.
ASK: Custom domain: give a hostname (for example trainer.tangineering.com) or decline for good?
VERDICT: -

### Q-40 [ux/low/L] I-01 Per-Student Layout Calibration
EV: It is the named fallback for Q3. There is no class evidence yet that the fixed layout fails.
IMP: A calibration step adds one more thing each student must do before starting, which works against the goal.
REC: DEFER until Q3 Zone Layout Fit is answered in class. If needed, prefer two or three size presets that a class link could set.
VERDICT: -

### Q-41 [architecture/low/M] I-02 180 Gravity Correction
EV: D-49 sets the trigger at more than 10 degrees in the jig drill. Pixel 11 stays under 2.5; the iPhone error was a motion gap, fixed by WQ-014.
IMP: None unless the iPhone run shows drift.
REC: DEFER to the result of Q10 Long-Drill Gyro Drift, then close it if the iPhone 15 stays under 10 degrees.
VERDICT: -

### Q-42 [ux/low/L] I-30 Clean Streak Ladder, I-31 Levels, I-33 Quiet Feedback
EV: All parked. I-31 depends on I-15 and I-22. I-30 and I-31 want history, but results are session-only by D-98. I-33 cites weak evidence in its own notes.
IMP: None is needed for running a larger class, though I-31's ordered path overlaps with onboarding ('what should I do next?').
REC: DEFER all three. Reconsider I-31 Levels once the new screens and at least I-15 exist. I-33 could later be one line in a class link.
VERDICT: -

### Q-43 [process/medium/S] Unratified decisions and missing version tags (new)
EV: I counted 37 rows in docs/DECISIONS.md with status exactly `proposed` (D-51 to D-128), plus D-129 and D-130 with no status cell, and partial leftovers in D-25, D-27 and D-114. The last ratification was WQ-008. CHANGELOG.md says versions are tagged `vX.Y.Z`, but `git tag` and the GitHub tags API both return nothing.
IMP: The restructure will move code governed by 40 or so choices the owner never confirmed. Without a tag there is also no named point to return to if the restructured release fails in class.
REC: KEEP as one new item before the restructure. Ratify in bulk, listing only the few a student would notice for individual review: D-101, D-102, D-105, D-107, D-123, D-129. The owner tags the current release `v0.18.1` as the rollback point.
ASK: Ratify all proposed decisions in bulk except any you name, and tag the current release v0.18.1?
VERDICT: -

PROPOSAL
**Owner phone-test script.** Phones: iPhone 15 (Safari) and Pixel 11 (Chrome). The S20+ is optional everywhere. The page is the deployed one, which is currently identical to main. Decide Q21 Custom Domain first, because a new address would repeat steps 5 and 6.

## Session A: run now (survives the restructure)

**0. Both phones.** Open the page. Settings > Restore defaults. Check that Trigger travel reads 60 px. If it read 35 before the reset, note it, since that confirms the migration bug. Turn the sensor readout on.

**1. Both, one finger (WQ-031).**
- Finger on the frame, second finger pulls the trigger three times: no shot.
- Lift the first finger, pull again with the second: no shot.
- Lift, then press normally with one finger: it fires.
- Hold the trigger, put a second finger on the strip: no OK tone, and moving alarms.
- Two fingers on the frame, lift the first: contact is lost.

**2. Both, drift (WQ-011).** With the finger off the frame: hold still for 10 s, no alarm. Twist about the barrel, no alarm. Sweep slowly about 10 degrees, alarm.

**3. Both together, class code (WQ-051).** Drill > Low Ready, same code, Choose, Start. Fingers on the frame right after a beep. Five beeps should sound as one. During the run, lift one finger before a beep: that phone stays silent and rejoins later. Both results show five reps and a Class code row.

**4. Pixel, vibration (WQ-023).** Ringer on. Fire a shot and trip an alarm with Android's Touch feedback setting off, then on. Report felt or not felt, and the `vib:` line, for each.

**5. Both, home icon (WQ-037).** Add to Home Screen. The pistol icon shows and is not cropped.

**6. Both, offline (WQ-043 steps 1 and 2).** Open online, Start, close. Flight mode on, reopen, Start, run a drill. On the iPhone do this once in Safari and once from the home-screen icon.

**7. Both, tutorial sound (audio half of WQ-056).** How it works: hold each Hold to hear button, then Start from step 8. The iPhone's silent switch is on.

**8. iPhone, portrait (WQ-013).** Finger on the frame, swing hard through vertical: no overlay and no repeated OK tone. Then hold portrait for 4 s: the Rotate overlay appears.

**9. iPhone, 3-minute drift (Q10, WQ-014).** Settings > Record test data > Free. On a jig: Set downrange, swing about 90 s, rest 10 s on the jig, swing, end resting 10 s. Stop just before 3:00 and send the file.

**10. Motion blocked (WQ-045, WQ-050, WQ-054).**
- iPhone, fresh private tab: Start, Don't Allow. Settings opens at Motion data after about 2 s. Follow the steps: it works and Settings does not reopen.
- Pixel: block Motion sensors in Chrome Site settings. The Android text appears. Allow, reload: it works.
- Pixel: confirm Settings never opened by itself in steps 1 to 6, including one trip to the background.

Session A closes WQ-031, WQ-051, WQ-037, WQ-023, Q10, and the behaviour halves of WQ-043, WQ-045, WQ-050, WQ-054 and WQ-056.

## Session B: wait for the GUI restructure on `release`

These would be invalidated by new screens or moved zones.
- **Update delivery (WQ-043 step 3):** the next online open shows the new version within two loads. This needs a real deploy. Repeat step 6 briefly, because the cached file list will have changed.
- **Pause menu (WQ-058):** reach it with the off hand in both hand settings. Each button does what it says, and changing drill keeps the class code.
- **Onboarding and tutorial content (WQ-056):** pictures match the new screen and are still with Reduce Motion on.
- **Motion-blocked screen:** repeat step 10 for appearance only.
- **Layout feel (WQ-016, WQ-018, WQ-020, WQ-024):** both hands, a 60 px pull breaks without the finger running off the trigger.
- **New drill recordings (D-76):** both phones, plus one per timed drill. Until Q-35 is fixed, tap Again and then REC to stop a drill recording.
- **Best final check:** hand each phone to someone who has never seen the app. Without help they must start, pause, restart, change drill and exit.

If the restructure only splits files and leaves ZONES alone, layout feel and recordings could move to Session A. I would still wait, because they are the slowest part and the owner should do them once.

## How the backlog maps onto the restructure

1. **Before any refactor (small):** settings migration fix (Q-33), flaky smoke check (Q-34), push the 9 local commits, tag v0.18.1, ruleset, bulk ratification, Session A.
2. **File split (I-13):** no behaviour change, 47 recordings identical, sw.js list and site version included (Q-10).
3. **Screen state machine:** replaces overlayOpen() and the per-overlay `show` classes. It absorbs WQ-058, WQ-057, the compact start screen, the dial cap and the recording-on-exit fix (Q-35).
4. **Onboarding:** absorbs WQ-056 content and the motion-blocked screen.
5. **Class mode:** I-14 class link, the I-29 remainder and the WQ-051 code.
6. **Session B, then new drills,** starting with I-15 Shoot No-Shoot Drill.

**Main risks**
- Native ES modules break the two browser suites, which open the page over file://.
- A file missing from sw.js breaks offline use only.
- Changing ZONES or touches() voids Session A steps 1 and 2.

**Queue effect.** Of 14 items: 4 close after Session A (WQ-031, WQ-051, WQ-037, WQ-023). 3 collapse into one (WQ-045, WQ-050, WQ-054). 3 are absorbed by the restructure (WQ-056, WQ-057, WQ-058). WQ-006 splits in two. WQ-042 and WQ-047 need only a yes from Ricky, plus a social preview image he uploads himself. WQ-043 closes at the next deploy.

NOTCHECKED
- Nothing was run on a real phone. The iPhone permission behaviour in a private tab, and separate offline storage for the home-screen app, are assumptions behind the script.
- The WQ-023 cause comes from reading Chromium's public source and commit message. It is not confirmed on the Pixel 11 or S20+, and I did not check whether the fix was backported before Chrome 162.
- That the iPhone 15 and S20+ are stuck at 35 px is inferred from their recordings. Only the migration itself was reproduced, in headless Chromium.
- Q-35 used a stand-in: I added the results overlay's class rather than finishing a drill. The Change drill button and recorder state were real.
- npm test was not run, per the brief. I did not re-verify the suites or the axis estimates; I relied on CLAUDE.md for those figures.
- I read the newest entries of docs/WORK_COMPLETED.md and all headings, not every entry. For DECISIONS.md I read D-98 to D-145, some of those rows truncated, plus D-64, D-66, D-71 and D-72. For earlier rows I read only the ID, name and status cells.
- The drill-research web sources cited in IDEAS.md were not opened.
- The WQ-058 path of 6 taps is counted from its brief, not measured, because it is not built.
- I did not test whether a github.io redirect to a custom domain keeps a class link's fragment on phones.
