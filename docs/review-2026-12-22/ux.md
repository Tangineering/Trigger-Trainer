## ux
I walked every screen as an unaided student (iPhone 393x660 / 852x340, Android 412x780 / 892x360) and saved about 150 PNGs. The trainer loop works, but the app is not ready for a room without a guide. The gap is navigation, not logic.

Keep:
- The gun layout and the green strip.
- The alarm and OK sounds.
- The drill diagrams and the one-line drill prompts.
- The How it works pictures and Hold to hear.
- The automatic no-motion stop.
- Large primary buttons, and no accounts.

Taps per task:

| Task | Taps |
|---|---|
| Start | 1, plus Allow on iPhone; needs scrolling on iPhone portrait and in all landscape |
| Exit a running drill | 3 (gear, Finish, New session); no control is named Exit |
| Restart mid-run | 2 (gear, Resume); nothing says so |
| Change drill mid-run | 7; also erases stats and the class code |
| Change drill from results | 5 |
| Left-handed | 4 before Start |
| Join a class code | 5 plus typing |
| Set downrange | 1, but only with no other finger on the glass |

Likely raised hands, in order:
1. Buttons do nothing while a finger is on the frame or grip (Chromium emulation; needs a phone check).
2. "Rotate to landscape" is a dead end with rotation lock on, and it covers results.
3. No visible way to exit, restart or change drill.
4. Start is below the fold under a long warning.
5. The alarm text does not say what to do.
6. A partner gets a 180 wail on first touch.
7. Denied motion permission.
8. Possible silence after a phone call.

An instructor has no link or QR that presets drill, code and settings.

### U-01 [bug/high/S] On-screen buttons ignore a tap while any other finger touches the screen
EV: Reproduced in Chromium with real multi-touch over CDP (ux/p5.js), iPhone and Android profiles. With one finger on the frame strip or on the grip, a second finger tapping #downrangeBtn or #gear produces pointerdown, touchstart, pointerup and touchend but no click. With no other finger down, click fires. Both controls listen only for click (index.html:1473, 1694), and #recPill does too. The smoke suite uses page.click (mouse), so it cannot see this (tests/smoke.js:192, 800, 1801). Not verified on a real iPhone or Pixel, but both platforms normally synthesize click only from a single-finger tap.
IMP: The student holds the phone like a pistol, finger on the frame and grip fingers on the glass, and is told to tap Set downrange. Nothing happens. The gear, which is the only way to pause, exit or silence an alarm, is dead in the same grip. Tutorial step 6 draws the finger on the frame while pointing at Set downrange. If phones behave like the emulation, this is the most common raised hand.
REC: Bind every trainer-screen control (pause, Set downrange, REC) to pointerup inside the element, with pointer capture and a small movement tolerance, and suppress the duplicate click. Add a CDP two-finger smoke test for each control. Do the phone check first; it takes one minute.
VERDICT: confirmed (high) Reproduced in Chromium: with a finger on the frame or grip, a second-finger tap on #downrangeBtn or #gear did nothing, while the same tap alone worked. No phone evidence exists either way. In all 13 real recordings that contain a Set downrange row, no trainer touch was down when it was pressed. The scope is wider than stated: with the finger still on the frame when a drill ends, Again on the results screen also ignores a second-finger tap (reproduced). The fix must therefore cover every overlay button, not only trainer controls. Check on both phones first.

### U-02 [ux/high/M] Rotate overlay is a dead end when the phone's rotation lock is on
EV: index.html:456 says only 'Rotate to landscape / Turn the phone sideways to continue.' It has no button and no mention of rotation lock. It appears 3 s after a portrait Start (ios-P-11-rotate-overlay.png) and has z-index 20 over everything (index.html:256-258). iPhone cannot lock orientation from a page. On Android, fullscreen and the orientation lock are requested only in start() (index.html:1425-1428), so leaving fullscreen by the back gesture or an app switch drops them.
IMP: Many people keep portrait lock on. They turn the phone, nothing changes, and there is no control on screen. In a class of 20 this probably stops several students in the first minute; that count is an estimate, not a measurement.
REC: Show per-platform help on the overlay: 'Still upright? Turn off rotation lock' with a picture of the Control Center or Quick Settings icon, plus a Back to start button. The larger fix is to let the stage render rotated by CSS when the page stays portrait, with touch coordinates and screen angle mapped before they reach the engine, so rotation lock no longer matters.
ASK: Is help text enough, or should the trainer also work on a phone locked to portrait by drawing the gun rotated 90 degrees (more work, needs both phones tested)?
VERDICT: confirmed (high) Same defect as P2; count it once. Help text plus a Back button is enough. The CSS-rotated stage is much larger than size M: at portrait angle the engine's trace sign depends on angle 90 or 270 (engine.js:371), touches and viewport must be mapped, and it conflicts with the portrait hold of D-60 and D-68.

### U-03 [bug/high/S] Rotate overlay covers the summary, drill results and Settings in portrait
EV: The overlay is shown whenever running and portrait has lasted 3 s, whatever else is open (index.html:1139-1142, 256-258). Reproduced: the summary is readable for 3 s (ios-P-21-summary-first3s.png) and is then blanked (ios-P-22-summary-covered-by-rotate.png). Bill Drill results do the same (ios-P-46-bill-results-covered.png). elementFromPoint returns rotateOv.
IMP: The natural move after a drill is to turn the phone upright to read, screenshot or show the result, which the page itself suggests ('Take a screenshot'). Three seconds later the result disappears. Settings disappears too.
REC: Show the overlay only when the trainer screen is the top screen. All menus and results already lay out correctly in portrait. Also show it at once when Start is tapped in portrait instead of 3 s of a live, squashed gun (ios-P-10-just-started-portrait.png); D-60's hold is only needed once landscape has been seen.
VERDICT: confirmed (high) Reproduced: 1 s after rotating to portrait only the summary is shown; at 3.6 s rotateOv covers it, including New session. D-60 decides when the engine pauses. It does not decide that the overlay should cover results.

### U-04 [ux/high/M] No visible way to exit, restart or change drill from the trainer screen
EV: The only control is a 40 px gear (index.html:109) that opens Settings with Resume and Finish. Exit is gear, Finish, New session. Changing drill mid-run is 7 taps: gear, Finish, New session, Drill, item, Choose, Start. New session also clears stats and the class code (index.html:1737-1743); reproduced, the code reads '' afterwards. How it works never mentions the gear or how to leave (index.html tutSteps); step 7 says only 'Pausing cancels the run'. Restarting by gear then Resume is not stated anywhere before the student has done it.
IMP: This is exactly the task Ricky named. A student in the wrong drill has to guess that Settings leads to the exit, and in a class-code round loses the code on the way.
REC: Replace the gear with one labelled Pause button (at least 48x48 px, icon plus word). The pause sheet holds Resume, Restart drill, Change drill (opens the picker directly, then runs), Finish and see results, How it works, Settings. Change drill must keep stats and the class code. This widens WQ-058 Pause Menu, whose four buttons lack Change drill and Help; fold that item into this one.
ASK: D-145 fixed the pause menu to four buttons with the gear beside it. May the gear move inside the pause menu, with Change drill and How it works added?
VERDICT: confirmed (high) The 7-tap count matches the handlers, and the code is empty after New session. The tutorial never mentions the gear or leaving. The proposed fix conflicts with Ricky's own D-145: exactly four buttons, no descriptions, minimal, and the gear stays beside it. It needs an explicit decision, not a silent rewrite of WQ-058.

### U-05 [ux/high/M] Start is below the fold, under a long warning and settings text
EV: Measured tops: Start is at 702 px in a 660 px iPhone portrait view, and at 584 px in 340 px (iPhone) and 360 px (Android) landscape views. On Android portrait it is visible at 702 of 780 px. In landscape the first screen shows only the volume box and one and a half rules (ios-L-01-start-top.png). Start is 73 px wide, the same visual size as Settings. The first warning paragraph includes 'Settings → Other → Shot flash' and reduced-motion detail (index.html:299-305).
IMP: First-time iPhone students see no Start button and no hint to scroll. The safety text is long enough that few will read it, so the loud-sound warning is weakened.
REC: Rebuild the start screen as one non-scrolling screen in both orientations: title, one-line warning with Test sound and volume, selected drill card, hand toggle, full-width Start pinned at the bottom, and a How it works link. Move the disclaimer, privacy, Ko-fi and GitHub lines to an About page, keeping one short safety line.
ASK: May the disclaimer, privacy and Ko-fi text move off the start screen to an About page, with one safety line left behind?
VERDICT: confirmed (high) Measured the same positions: Start at 702 px in 393x660, 584 px in 852x340 and in 892x360, and 73 px wide. The 660 and 340 heights are estimates of Safari's visible area. Moving text is constrained by D-129 (flash named in the warning) and D-122 (disclaimer and privacy lines, already below Start, so they do not push it down). The warning block and rules do.

### U-06 [bug/high/S] New session keeps the previous student's downrange, so a partner gets an instant 180 wail
EV: Reproduced: student 1 sets downrange, then Finish, New session; the phone turns; the partner taps Start. State reads refSet true, dev180 137, and the first touch on the frame starts the 180 alarm (ios-L-80-partner-first-touch-180.png). resetStats (engine.js:880-882) clears shots and counters but not refSet, and leaveToStart (index.html:807-814) does not either. Motion keeps being integrated on the start screen, so the motion-gap rule that clears downrange never fires.
IMP: In paired practice the second person's first contact with the app is a loud wail they did nothing to cause, and the button already reads 'Reset downrange', so the setup step looks done.
REC: Clear downrange on New session and on a new 'Next shooter' action, through a small engine input with its own recording row so replays stay deterministic. Keep it for Restart and Change drill. Next shooter should also ask for the hand, which today persists silently.
VERDICT: partly (medium) State persistence reproduced: refSet stays true through New session, and a turn to 172 degrees gives a 180 alarm on first touch. Without a turn there is no alarm. The severity claim is conditional: downrange belongs to the range, not the student, so if the partner faces the same line the reference is still right, and if the muzzle points away the alarm is correct. The real problems are accumulated gyro drift during handover and the button reading as already set. Simpler fix: create a new engine on New session after stopping any recording. No new recording row is needed.

### U-07 [ux/high/S] Alarm text says what went wrong, not how to stop it
EV: The pill reads 'ALARM — MOVED, FINGER OFF FRAME' (index.html:1164). Nothing points at the strip, and the red wash dims the strip with everything else (ios-L-17-alarm-move.png). '180 — TURN BACK DOWNRANGE' omits that the finger must also be on the frame for it to clear (engine.js:814). Calculated contrast during the pulse falls from 4.93 to 2.84 for the pill and from 5.12 to 2.84 for the strip label at the wash peak.
IMP: A startled student with a loud phone needs one instruction. The current text is diagnostic, 15 px, and least readable while the alarm sounds. Students will cover the speaker or raise a hand.
REC: Use commands: 'PUT YOUR FINGER ON THE FRAME' and 'POINT DOWNRANGE, FINGER ON FRAME', at 28 px or more on an opaque bar above the wash. Pulse only the frame strip in white and red. Put the cause in a small second line.
VERDICT: confirmed (medium) The text at 1164 is diagnostic, and the alarm wash (#stage.alarm::after) is painted over everything on the stage. The 180 clear condition does require the finger on the frame (engine.js:814-815). Mitigated by start-screen rule 3 and tutorial step 3, which state the cure. I did not recompute the contrast. Changing the text also means changing the tutorial pictures (D-143), CLASS_USE.md and smoke checks.

### U-08 [ux/high/M] Denied motion permission has no in-app retry, and the screen still says SAFE
EV: start() discards the result of requestPermission (index.html:1421-1423) and starts anyway. In portrait the student sees the rotate overlay first; the message appears only 2 s after landscape, inside the full Settings page (ios-L-33-denied-settings.png). After Resume the pill can read a green 'NO MOTION · SAFE' (ios-L-35-denied-looks-safe.png) with 11 px help text. Opening the gear again hides the Motion data section (ios-L-36-denied-gear-again.png), because motionNotice is cleared in closeSettings. On Android the banner text is clipped at the top and bottom (and-L-34-nomotion-banner.png).
IMP: Students who tap Don't Allow by reflex land on a settings page of sliders. If they tap the green Resume they train with no alarms and a green SAFE.
REC: Handle the 'denied' result at once with a dedicated full-screen page: what is missing, numbered steps for this phone, a Reload button, and a small 'Continue without alarms (demo)' link. Never show SAFE in green while motion is missing; show 'NO MOTION' in amber. Explain the prompt before it appears: 'Your phone will ask for motion access. Tap Allow.'
VERDICT: partly (medium) Reproduced: with no motion, Settings opens; after Resume the pill reads 'NO MOTION · SAFE' in green, and reopening the gear hides the Motion data section. These are logged choices: D-124 (keep the state's text and colour, proposed), D-134 and D-141 (a, d). start() does discard the permission result (1422). The recommended Reload button may not work on iPhone, because Safari can remember a denial for the session; the current text says to close the tab. Verify before building.

### U-09 [ux/high/L] No link or QR that presets the drill, class code and settings
EV: index.html reads no location.search or location.hash anywhere. docs/CLASS_USE.md tells the instructor to read threshold numbers aloud and announce the code, and it warns that phones with a different Class cycle never agree. I-14 Settings Sharing is parked and I-29 Class Code overlaps it. Joining a class code takes 5 taps plus typing, and in iPhone portrait the Low Ready item sits below the code field and Choose is at 828 px in a 660 px view.
IMP: With 20 phones, every drill change costs a round of instructions, and a few phones end up on the wrong drill, code or cycle with no way to tell from outside.
REC: Add a class link such as '#drill=lowready&code=RANGE7&cycle=8&sens=default&hand=ask'. The fragment never reaches a server, so the no-network rule holds. The page shows 'Class setup: Low Ready, code RANGE7' with one Start button. Add an instructor page (static, same site) that builds the link, draws its QR locally, and shows the current drill in large type for a projector. Class settings must be session-only so they do not stay on students' phones.
ASK: Promote I-14 Settings Sharing: may a class link override drill, code, cycle and sensitivity for that session, and do you want an instructor/projector page?
VERDICT: confirmed (high) No code reads location.search or location.hash. This is a missing feature, not a defect, and is already parked as I-14 Settings Sharing. It is probably the highest-value addition for large classes. Hidden costs: a local QR encoder must be written, and session-only class settings would leak into storage because closeSettings() always calls save() (1451-1452), which stores every difference from DEFAULTS.

### U-10 [bug/high/S] The page never resumes audio when it returns to the foreground
EV: The visibilitychange handler re-requests only the wake lock (index.html:1464-1468). Snd.resume is called only from start, openSettings, Set downrange and the test-sound buttons (index.html:1420, 1439, 1474, 1488, 1496). Reproduced by suspending the AudioContext: after a visible event and a finger on the frame it stayed suspended while the engine reported an active alarm; tapping the gear restored it. Whether iOS leaves the context interrupted after a real call or lock was not tested.
IMP: After a phone call, Siri or a screen lock the student could train with a silent alarm and no start beeps and conclude the app is broken or that they are doing well.
REC: Call Snd.resume on visibility return and on every touchend and pointerup in the trainer while the context is not running. If it is still not running, show 'Tap to turn sound back on'. After any return, open the pause sheet with 'Paused while you were away. Set downrange again.' Verify on the iPhone 15 with a real call.
VERDICT: confirmed (high) Duplicate of P1; same evidence and same caveats. Count once.

### U-11 [docs/medium/S] Tutorial step 1 tells the student to hold the phone with the screen facing them
EV: The picture caption reads 'Landscape, screen facing you, top edge = top of the slide.' (index.html:1610, ios-L-03-how-1.png). docs/CLASS_USE.md Student setup step 3 says the screen faces the trigger-finger side with the muzzle end pointing forward. With the screen facing the student, the muzzle end points sideways, not 'away from you' as the same step's text says.
IMP: The one instruction about how to hold the phone is wrong in the tutorial. A student who follows it sets downrange sideways and presses with the wrong finger motion.
REC: Redraw step 1 as a view from behind the shooter: phone held like a pistol, screen facing the trigger-finger side, muzzle end pointing at the target. Repeat that picture on the rotate overlay.
VERDICT: confirmed (medium) index.html:1610 says 'Landscape, screen facing you'; CLASS_USE.md student setup step 3 says the screen faces the trigger-finger side. The caption was in the mockup Ricky reviewed (docs/mockups/tutorial/index.html:213, D-140), so he should confirm the correction. The contradiction itself is real.

### U-12 [ux/medium/M] During a drill the large pill contradicts the small drill prompt
EV: setStatus (index.html:1161-1168) ignores the drill. Seen: 'SHOT — RESET OR RETURN TO FRAME' above 'Next target · finger may stay on the trigger' (ios-L-72-trans-shot2.png); 'ON TRIGGER — HOLD STILL' above 'Finger back on the frame' (ios-L-44-bill-finishing.png); 'SAFE' above 'Go' (ios-L-42-bill-go.png). The pill is 15 px and the drill line 12 px.
IMP: The student reads the larger line, which in Transitions tells them to return to the frame when the drill wants them to swing. The step that matters is the smallest text.
REC: Use one instruction line chosen by a single function of engine state and drill phase, at 26 to 32 px, with rep or shot progress beside it. Show state by colouring the whole slide. Put that mapping in one pure, testable function.
VERDICT: confirmed (medium) render() picks the pill text from engine state only (1161-1168). The Transitions conflict is real: 'RESET OR RETURN TO FRAME' above 'finger may stay on the trigger'. The Bill 'finishing' example is weaker, because after the last shot holding still until the finger is on the frame is the actual rule.

### U-13 [bug/medium/S] 'Cancelled · finger on the frame to restart' stays up while the new run is already counting
EV: drillCancelled is cleared only in beginDrillRun and on drillBeep (index.html:805, 942), and drillLineText returns the cancelled text for the whole standby (index.html:886). Reproduced with a class code: finger on the frame, beep pending, and the countdown is replaced by the cancelled line (ios-L-51-class-cancelled.png).
IMP: A student who paused in a class round sees 'Cancelled' for up to about 11 s and loses the 'next beep in N s' countdown exactly when they need to rejoin. Some will back out again.
REC: Clear the flag as soon as the new standby draws its delay (dueAt set) with the finger on the frame, then show 'Restarted: wait for the beep' or the countdown.
VERDICT: partly (medium) Reproduced: with a class code the line read 'Cancelled · finger on the frame to restart' while dueAt was set and the beep was 9.2 s away. D-102 (Claude, proposed) specifies that this text stays until the next start beep. It predates the class-code countdown of WQ-051, so the decision should be revised.

### U-14 [ux/medium/S] Change drill goes to the start screen, not to the drill list
EV: index.html:1752 calls leaveToStart, so the student sees the start screen with the old drill still selected (ios-L-47-after-change-drill.png) and needs Drill, item, Choose, Start: 5 taps in all. The results screen also has no route to the session summary; the student must tap Again, then gear, then Finish.
IMP: The button does not do what it says. Students will tap Start again and get the same drill.
REC: Change drill opens the picker. Tapping a drill shows its diagram and a pinned 'Start Bill Drill' button that runs it at once: 3 taps. Add 'Finish' to the results screen.
VERDICT: confirmed (medium) The handler calls leaveToStart (1752), which shows the start screen; five taps to another running drill. D-98 (f) names the button but does not define its target. CLASS_USE.md documents the current behaviour and must change with it.

### U-15 [ux/medium/M] Settings mixes four student controls with developer tools
EV: The page is 4.3 screens long in iPhone portrait and 7.6 in landscape (2859 and 2578 px). It includes the axis check, gyro mapping, flips, a red Start recording button, beep pitch in Hz and live sensor text (ios-P-08-settings-scroll1..4.png). Help text shows decision IDs 'D-56' and 'D-110' to users (index.html:1271, 1283). Restore defaults has no confirmation and builds a new engine, which also wipes the session stats and downrange (index.html:1363). Opened from the start screen the page still says '(training paused)', 'Resume' and 'Finish', and Finish shows an all-zero summary (ios-P-09-finish-before-start.png).
IMP: A student looking for left-handed or volume can flip an axis, start a recording or loosen the alarm without knowing it, and the instructor then debugs one phone during class.
REC: Student settings: hand, volume with test, sensitivity (3 levels), shot flash. Put everything else on an Advanced / Instructor page. Label the exit 'Done' in every context and hide Finish when nothing has run. Confirm Restore defaults. Remove decision IDs from UI text.
VERDICT: confirmed (medium) D-56 and D-110 appear in help text (1271, 1283). Axis, flips and the recorder share the page with hand and volume, and Restore defaults replaces the engine with no confirmation. I did not re-measure the page length.

### U-16 [accessibility/medium/M] Text and status are too small to read at arm's length or across a room
EV: Computed sizes on the trainer: status 15 px, drill line 12, stats 12, shot result 13, 180 line 12, zone labels and MUZZLE 11, no-motion banner 11. At about 160 CSS px per inch (the CLAUDE.md figure) 11 px is about 1.7 mm of font size. Touch targets: gear 40x40, Choose 41 px high in landscape, below the usual 44 to 48. The stats row (Shots, Clean, Alarms, 180s) occupies the slide at all times.
IMP: Students over about 45 without reading glasses cannot read any instruction while holding the phone extended, and the instructor cannot see from two metres which phone is alarming or waiting.
REC: Set a floor of 16 px for all trainer text and 26 to 32 px for the instruction. Colour the full slide by state (green, amber, blue, red). Move the counters to the pause sheet and results. Make every target at least 48 px.
VERDICT: confirmed (medium) The sizes I could see in the CSS match: stats 12 px, warnings and banner 11 px, drill line 12 px, gear 40x40. The effect on students is judgement; no student data exists. The floor of 16 px and 26-32 px instruction text must fit a slide that D-21 made about 30 percent thinner.

### U-17 [ux/medium/S] Left-handed setup is a grey 12 px tip and four taps in Settings
EV: index.html start screen: 'Left-handed? Settings → Shooting hand.' in .tip style at 12 px (index.html:130-140). The path is Settings, select, option, Resume, then Start. Tutorial pictures are always right-handed. The choice persists on the phone, so a partner inherits it.
IMP: In a class of 20, about two students are left-handed on average. They will first hold a gun drawn for the other hand and ask for help.
REC: Put a two-button hand toggle ('Right hand' / 'Left hand') on the start screen with a small mirrored picture, and ask again in Next shooter. Mirror the tutorial pictures to match.
VERDICT: confirmed (low) The tip is 12 px muted text and the setting is in Settings. The four taps match the controls. Affects a minority, and the fix is inexpensive when the start screen is rebuilt.

### U-18 [ux/medium/M] Swipe-back or an accidental reload drops the session without warning
EV: index.html has no history, popstate, pagehide or beforeunload handling. Reproduced: leaving and returning by history gives the start screen with running false and 0 shots; in-memory stats and class code are gone. The frame strip begins 31% in from the grip edge, and the iPhone back gesture starts at the screen edge, where the hand grips. Real edge-swipe behaviour was not tested.
IMP: One stray swipe during a class round loses results and the class code, and the student does not know the code any more.
REC: Push one history entry on Start and treat back as Pause. Keep the current session (drill, class code, stats, start time) in sessionStorage and offer 'Continue session'. This stays on the phone and disappears with the tab.
ASK: D-139 makes the class code session-only. Is keeping it in sessionStorage (survives a reload, gone when the tab closes) acceptable?
VERDICT: partly (medium) No history or unload handling exists, so a reload does lose the session. The history reproduction does not represent Safari, which may restore the page from its back/forward cache, and a QR-opened tab has nothing to swipe back to. Losing the class code on reload is deliberate (D-139 a). Merge with P6.

### U-19 [ux/medium/M] Drill picker hides its confirm button and moves the list under the finger in portrait
EV: iPhone portrait: Choose is at 828 px in a 660 px view, and Transitions starts at 749 px (measured with Low Ready highlighted). Highlighting Low Ready inserts the class-code row above the list and pushes every item down (compare ios-P-04-picker-freestyle.png with ios-P-05-picker-classcode.png). The diagram is above the list, so a student who scrolled to the lower items does not see it change. 'Today’s trainer — no timer' (index.html:742) means nothing to a new student.
IMP: Students tap a drill, see only a green border, and go back believing it is chosen. Cancel then reverts it.
REC: Make it list first, then a detail page with the diagram, the optional class code and a pinned Start button. Describe Freestyle as 'Free practice, no timer'. Move class code to its own 'Join class' entry on the start screen.
VERDICT: confirmed (medium) Measured at 393x660: Choose at 828 px and Transitions at 749 px with Low Ready highlighted. The portrait grid places the class row above the list. At landscape sizes Choose is visible, so the problem is portrait only. The order and diagram-first picker come from D-93 and WQ-027.

### U-20 [ux/low/S] Same action has different names, and different actions share one
EV: Leaving a screen is Resume (Settings), Keep training (summary), Skip or Close (tutorial), Cancel (picker). Restarting is Again (results) or Resume (Settings, which restarts a cancelled run). Ending is Finish, New session or Change drill. The alarm also has two vocabularies: 'strip' and 'frame', '180 check', '180 rule', '180 violations', '180s'.
IMP: Instructors cannot give one instruction to a room ('tap X') that works from every screen.
REC: Fix a small vocabulary and use it everywhere: Start, Pause, Resume, Restart, Change drill, Finish, Next shooter, Done, Back. Say 'frame' only. Say 'pointing past 90°' in student text and keep '180 rule' as the taught term.
VERDICT: confirmed (low) The different labels are in the markup: Resume, Keep training, Skip/Close, Cancel, Again, Finish, New session, Change drill. Some differ for a reason, for example Cancel discards a choice. D-145 also fixes 'Reset drill' and 'New session' as Ricky's words, so a new vocabulary needs his agreement.

### U-21 [ux/low/M] Results and summary are data tables with no takeaway
EV: The Session summary has 11 rows with qualifiers such as 'Clean, of 1 shot with no alarm' and needs scrolling in landscape (544 px in 340). Low Ready results need 633 px in 340 and wrap each rep onto two lines (ios-L-55-class-results.png). WQ-057 removes the qualifier notes only.
IMP: A beginner cannot tell whether the run was good, and the instructor cannot compare 20 phones held up at once.
REC: Lead with one large verdict line, for example '9 of 10 clean, 1 alarm, 1.70 s', and one tip ('Most misses low-left'). Put the table behind Details. Do this together with WQ-057.
VERDICT: confirmed (low) The summary has 11 rows with qualifiers when the 180 rule is on. The qualifiers are already handled by D-144 and WQ-057. The verdict line is a feature proposal and taste.

### U-22 [ux/low/S] Tutorial needs scrolling in iPhone Safari landscape and omits exit and recovery
EV: At 852x340 all eight steps overflow: 343 px, and 353 px for steps 4 and 6, where the Next button is cut off at the bottom (ios-L-03-how-4.png, ios-L-03-how-6.png). The no-scroll check was made at 844x390, which is taller than my Safari-with-toolbar estimate. SVG text inside pictures renders at roughly 6 to 9 px at that size. No step covers pausing, exiting or changing drill, and the tutorial is not reachable from the trainer screen.
IMP: Minor clipping, but the student with a question is on the trainer screen, where help is not available.
REC: Size the picture from the available height, test at 852x340, replace the text inside pictures with HTML captions, swap one step for 'Pause, restart, change drill', and open it from the pause sheet.
VERDICT: confirmed (low) Measured at 852x340: 343 px for six steps and 353 px for steps 4 and 6. No overflow at 892x360 or 852x393. So this is 3-13 px at one estimated Safari height. The missing exit step is the useful part; D-140 (e) caps the tutorial at eight steps.

PROPOSAL
**Target structure**

One screen is visible at a time, chosen by a single page state instead of six independently toggled overlays. That also removes U-03 and the 'Finish before Start' case.

1. **Home** (portrait or landscape, no scrolling): one-line sound warning with volume and Test sound; hand toggle; drill card; Join class; How it works; full-width Start. Small links: Settings, About.
2. **Drills**: list, then a drill page with its diagram, three steps and a pinned 'Start <drill>'.
3. **Class setup**: opened by a class link or Join class. Shows drill, code and sensitivity as one card with Start. Session-only.
4. **Get ready** (between Start and the trainer):
   - motion permission, with its own failure page
   - rotate, with rotation-lock help
   - how to hold the phone
   - point and Set downrange, with 'Skip for now'

   Each step closes itself when satisfied, and a returning student passes through in a second or two.
5. **Trainer**: the slide carries one large instruction, is coloured by state, and shows small progress text. The only persistent controls are Pause (icon and word, muzzle end) and Set downrange. Counters move out.
6. **Pause sheet**: Resume, Restart drill, Change drill, Finish, Next shooter, How it works, Settings. It opens by itself after a phone call, an app switch, a back gesture or lost motion data, with the reason on top.
7. **Results**: verdict line, one tip, Again, Change drill, Finish, Details. The session summary uses the same layout with Next shooter.
8. **Settings**: four student controls, then Advanced / Instructor.
9. **Instructor page** (separate static page): choose drill, code, cycle and sensitivity; shows a QR, the class link and large text for a projector. It can also show the shared countdown, since `slotAt` in `engine.js` is a pure function.

**Navigation rules**
- Back or swipe-back means Pause while training and 'previous screen' elsewhere.
- Restart and Change drill keep stats, downrange and class code. Next shooter clears stats and downrange, asks for the hand, and keeps drill and class code. Finish shows the summary.
- At most 3 taps from any trainer state to another running drill.

**Order**
1. Safe fixes first, no redesign: U-01, U-03, U-06, U-07, U-10, U-11, U-13.
2. Page state and pause sheet: U-04, U-14, U-18, U-20. Absorbs WQ-058 Pause Menu.
3. Home, Get ready and permission page: U-02, U-05, U-08, U-17, U-19.
4. Trainer readability and results: U-12, U-16, U-21, U-22. Absorbs WQ-057 Summary Qualifier Notes.
5. Settings split, then class link and instructor page: U-15, U-09.

**Risks**
- Smoke tests click many current ids and texts, so each step needs matching test changes.
- Clearing downrange needs a new recording row; old recordings are unaffected.
- The trainer zones in `ZONES` should not move in this work, so recordings stay valid.
- Pointer handling and the return from a phone call need both real phones.

**Screenshots** (folder <scratch>/ux/; prefix `ios-` or `and-`, then `P-` portrait or `L-` landscape)
- Start: 01-start-top, 02-start-bottom, 06-start-with-code
- How it works: 03-how-1 to 03-how-8 (all in landscape; 1, 2, 3, 7, 8 in portrait)
- Picker: 04-picker-freestyle, -lowready, -box, -bill, -transitions; 05-picker-classcode
- Settings: 07-settings-top-from-start; ios-P-08-settings-scroll1 to 4; ios-L-08-settings-scroll1 to 7; L-20-settings-running
- Finish before start: 09-finish-before-start
- Portrait start and rotate: P-10-just-started-portrait, P-11-rotate-overlay
- Freestyle (L): 12-not-armed, 13-safe, 14-off-frame, 15-on-trigger, 16-shot, 17-alarm-move, 18-downrange-set, 19-alarm-180
- Summary: L-21-summary, P-21-summary-first3s, P-22-summary-covered-by-rotate, L-23-after-new-session
- Left hand: L-24-left-safe (the file name says safe, but it shows the inherited 180 alarm of U-06)
- Partner: ios-L-80-partner-first-touch-180
- Motion denied: ios-P-30-denied-portrait-2.6s, ios-P-31-denied-portrait-rotate, ios-L-32-denied-1.2s-gun, ios-L-33-denied-settings, ios-L-34-denied-after-resume, ios-L-35-denied-looks-safe, ios-L-36-denied-gear-again
- No motion on Android: and-L-33-nomotion-settings, and-L-34-nomotion-banner
- Bill (L): 40-bill-start, 41-bill-standby, 42-bill-go, 43-bill-shot3, 44-bill-finishing, 45-bill-results, 47-after-change-drill; ios-P-45-bill-results, ios-P-46-bill-results-covered
- Low Ready with class code (L): 50-class-standby, 51-class-cancelled, 52-class-go, 53-class-hold, 54-class-next, 55-class-results; ios-P-55-class-results
- Box (L): 60-box-spot1, 60-box-spot2, 60-box-spot5, 61-box-shot1of2, 62-box-finger-to-move, 63-box-results
- Transitions (L): 70-trans-standby, 71-trans-go, 72-trans-shot1, 72-trans-shot2, 73-trans-results
- Contact sheets: sheets/s1.png to sheets/s10.png

I looked at these through the contact sheets, which are mostly iPhone; most Android landscape images were saved but not individually reviewed. Probe scripts are in the same folder: lib.js, p1.js to p5.js, sheet.js. These are screenshots of the current app; I did not draw mockups of the proposed screens.

NOTCHECKED
- No real phone was used. All results come from Chromium emulation with iPhone and Android user agents. WebKit is not installed here, so Safari rendering and fonts are approximated.
- U-01 (second-finger taps) and U-10 (audio after a call) are reproduced or simulated only in Chromium. Both need a check on the iPhone 15 and the Pixel 11 before anyone calls them confirmed on phones.
- Viewport heights for Safari with its toolbar (340 px landscape, 660 px portrait) are my estimates from the brief's ranges.
- Android trainer screenshots use the 892x360 size with fullscreen stubbed. Real fullscreen would be taller.
- I did not test the on-screen keyboard over the class-code field, the Dynamic Island cutout, or the real iPhone back-swipe gesture. In the CSS, the drill picker and drill results have 32 px of left margin at 852 px width and no left or right safe-area inset, so the cutout may cover the left edge.
- I did not test the real iOS permission dialog or whether Safari asks again after a denial, nor class-code sync between two phones.
- I did not test screen readers, colour-blind views, sound levels in a noisy room, or the recorder flow. I did not run the full test suite.
- The raised-hand ranking is my judgement; no student data exists for it.
