# Phone check

This list holds the checks that only a real phone can make. Do the steps in the order of the list. It is written for the iPhone 15 and the
Pixel 11.

- **Both** in the column Phone: do the step on each phone. **iPhone** or **Android**: only on that phone. **One**: one time, with either phone
  or without one.
- Parts 1 to 3 decide about a release. If a step of Parts 1 to 3 fails, do not release.
- Parts 12 to 15 use the public page, so do them after the release.
- If a step of Parts 4 to 15 fails, write down the number of the step and what you saw. Then go on.
- The parts are in this order so that the settings of a phone change as seldom as possible. The start of each part gives the setup.
- Finish one part on one phone, then do it on the other phone.
- Before the release, open the page at a test address. "Test address" in `docs/RELEASE.md` describes how to make one.
- After each change of the page with the same release number, open the page, wait 10 seconds, close it and open it again. Then go on. The
  first load can still mix new and old files.
- To go to the start screen during a session, load the page again. Android: if the bars of the browser are hidden, use Back first.

The list has 176 steps. The iPhone has 148 of them, 55 in Parts 1 to 3. The Android phone has 150, 54 in Parts 1 to 3. 12 steps are
done one time.

| Part | Name | iPhone | Android | One time |
|---|---|---|---|---|
| 1 | First start and motion access | 10 | 9 | 0 |
| 2 | Alarms and sound | 27 | 27 | 0 |
| 3 | Drills and results | 18 | 18 | 0 |
| 4 | Next student | 8 | 8 | 0 |
| 5 | Trainer and Pause, right hand | 11 | 11 | 0 |
| 6 | Start screen, How it works, Settings, right hand | 21 | 21 | 0 |
| 7 | Left hand | 11 | 11 | 0 |
| 8 | Back button and edges | 1 | 7 | 0 |
| 9 | Upright phone and rotation lock | 7 | 7 | 0 |
| 10 | Settings of the phone | 2 | 3 | 0 |
| 11 | Home-screen icon | 5 | 4 | 0 |
| 12 | After the release | 4 | 4 | 0 |
| 13 | Class room | 2 | 2 | 6 |
| 14 | Other people | 0 | 0 | 6 |
| 15 | Recordings | 21 | 18 | 0 |

## Part 1. First start and motion access

Use the browser with its bars. Hold the phone sideways. Switch the rotation lock off, turn the volume to one half, and switch iPhone
Silent mode off. iPhone: close Safari completely first. Android: remove the permissions of the page first, if the phone knows the page.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 1 | Both | Open the public page with release 0.18.1. Change the hand, the volume and the sensitivity. | Write down the three values. Part 12 needs them. |
| 2 | Both | Open the page that you check, at the test address. | **Start**, the two hands and the drill show without scrolling. The camera cutout covers nothing. |
| 3 | iPhone | Tap **Start**. | The question of the phone shows. The page behind it says **Tap Allow**. |
| 4 | iPhone | Tap **Cancel** in the question. | The steps show at once. |
| 5 | Android | In Chrome, open the menu, Settings, Site settings, Motion sensors, and block them. Open the page again and tap **Start**. | The steps show. |
| 6 | Android | Open the menu of the browser. | The menu can be reached. |
| 7 | Both | Tap **Go on without alarms** and put the finger on the frame. | **DEMO: NO ALARMS** shows, and nothing is green. |
| 8 | Both | Tap **Pause**, then **No motion data: tap to fix**. | The steps show again. |
| 9 | iPhone | Close only the tab. Open the link again and tap **Start**. | Write down if the question comes back. |
| 10 | iPhone | Follow the steps on the page. | The question comes back. |
| 11 | iPhone | Wait 10 seconds. Tap **Allow** and put the finger on the frame. | **SAFE TO MOVE** shows on green. |
| 12 | iPhone | Tap **Pause**. Do not touch the phone for one minute longer than the time of Auto-Lock in the settings of the phone. | The screen stays on. |
| 13 | Android | Follow the steps on the page word by word. | Each name in the steps is the same on the phone. Write down each one that is different. |
| 14 | Android | Tap **Reload**, then **Start**. | The page is in full screen and stays sideways. |
| 15 | Android | Put the finger on the frame. | **SAFE TO MOVE** shows on green. |

## Part 2. Alarms and sound

Go on from Part 1: browser, right hand, **Freestyle**, sound on.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 16 | Both | Tap **Pause**, then **Restart**. Put the finger on the trigger before the frame. | The alarm sounds, and the shot count stays at 0. |
| 17 | Both | Slide the finger up to the frame. | The text says **Lift your finger. Then lay it on the frame.** |
| 18 | Both | Lift the finger and lay it on the frame. | The alarm stops. |
| 19 | Both | Walk and move the phone for one minute with the finger on the frame. | No alarm sounds, and **DEMO: NO ALARMS** does not show. |
| 20 | Both | Lift the finger and hold the phone still for 10 seconds. | No alarm sounds. |
| 21 | Both | With the finger off the frame, turn the phone only about the line of the barrel. | No alarm sounds. |
| 22 | Both | With the finger off the frame, turn the muzzle slowly by about 10°. | The alarm sounds within one second after about 5°. |
| 23 | Both | Put the finger on the frame, lift it, then move the phone fast. | The screen is red at once, and the alarm sounds. |
| 24 | Both | Put the finger on the trigger. Let the muzzle settle slowly for two seconds, hold still, then press straight back. | The shot is **Clean**. The finger does not leave the trigger. |
| 25 | Both | Press again and move the muzzle a little during the pull. | The shot is **Moved** or **Jerked**. |
| 26 | Both | Put the index finger on the frame. Pull the trigger with a second finger. | No shot counts, and **LIFT EXTRA FINGER** shows. |
| 27 | Both | Lift the index finger and hold the phone still. The second finger stays on the glass. | The second finger does nothing. **LIFT EXTRA FINGER** shows until you lift it. |
| 28 | Both | Put the index finger on the frame, then on the trigger. Lay a second finger on the frame and press. | The shot counts, and **LIFT EXTRA FINGER** shows. |
| 29 | Both | Lift all fingers. Lay two fingers on the frame and lift the first one. | **SAFE TO MOVE** does not show. |
| 30 | Both | Keep the index finger on the frame. Tap **Set downrange** with another finger. | The button reads **Downrange set**. |
| 31 | Both | Keep the index finger on the frame. Turn the muzzle past 90°. | **POINT DOWNRANGE** shows, and the slow wail sounds. |
| 32 | Both | Lift the finger, then turn back. | **FINGER ON THE FRAME** shows on red. |
| 33 | Both | Put the finger on the frame. Swing the phone through the vertical, so that the page turns for a moment. | Training goes on. There is no second tone and no upright page. |
| 34 | Both | Keep the finger on the frame and hold the phone upright for more than 3 seconds. | The page asks you to turn the phone. The picture shows the phone for your hand. |
| 35 | Both | Turn the phone back. | No alarm sounds. |
| 36 | Both | Lock the phone, or take a call. Return to the page. | The trainer or **Pause** shows. The steps for motion data do not show. |
| 37 | Both | Move the phone with the finger off the frame. | The alarm can be heard. |
| 38 | Both | Train for one minute, put the browser in the background, then return. | The steps for motion data do not show. |
| 39 | Both | Set the volume in the page to 0 and put the finger on the frame. Then set the volume back. | **DEMO: NO ALARMS** shows while the volume is 0. |
| 40 | Both | Load the page again. Rest a grip finger on the glass and tap **Start** with another finger. | Training starts, or the page asks for one finger. |
| 41 | Both | Load the page again. Tap **Start** two times quickly. | The button under the muzzle reads **Set downrange**. |
| 42 | Both | Tap **Pause**. Tap **Resume** two times quickly. | The button under the muzzle reads **Set downrange**. |

## Part 3. Drills and results

Go on from Part 2. Hold the phone at arm's length and read each text there.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 43 | Both | Fire some shots. Tap **Pause**, **Change drill**, **Bill Drill**. | The Bill Drill starts, and the number of shots stays. |
| 44 | Both | Do one clean run of the Bill Drill. | You can read each command before the next one replaces it. |
| 45 | Both | Read the results. | You can read the verdict and the tip. Nothing scrolls. |
| 46 | Both | Tap **Restart** two times quickly. | The button under the muzzle reads **Set downrange**. |
| 47 | Both | Do a clean run, and keep the finger on the frame until the results show. Lift it and tap **Restart**. | The trainer asks for the finger on the frame. |
| 48 | Both | Tap **Pause**, then **Restart**. | A new run waits for the finger. |
| 49 | Both | Do a run. Push the muzzle down on one shot. | The tip names that shot and its direction. The arrow on the amber box points the same way. |
| 50 | Both | Do a run. Move the phone with the finger off the frame. | The verdict is "1 alarm", and the tip is about the finger on the frame. |
| 51 | Both | Do a run. Move the phone for one second while the trigger is half pressed. | The tip says to hold still while you press. |
| 52 | Both | Set downrange and do a run. Turn past 90° with the finger on the frame. | The tip is about the muzzle. |
| 53 | Both | Do a run and fire six shots. Keep the finger off the frame and turn past 90°. Put the finger on the frame. | The alarm sounds. The results show only after you turn back. |
| 54 | Both | Start a run. Fire one shot, slide the finger up to the frame and wait. | The text says **Lift your finger. Then lay it on the frame.** |
| 55 | Both | Do two fast runs and one run with slow presses. | That text does not show before shot six. |
| 56 | Both | Do one clean run of **Low Ready**. | You can read each command in time. The results fit the run, and nothing scrolls. |
| 57 | Both | Do one clean run of **Box Drill**. | You can read each command in time. The results fit the run, and nothing scrolls. |
| 58 | Both | Do one clean run of **Transitions**. | No alarm sounds between the shots. The results fit the run, and nothing scrolls. |
| 59 | Both | Tap **Details**, then **Back**. | The results show again. |
| 60 | Both | Tap **Finish** and take a screenshot. | The picture has the verdict, the tip and the target. |

## Part 4. Next student

Browser, right hand. Select **Freestyle** and start.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 61 | Both | Fire some shots and set downrange. Tap **Pause**, **Next student**, **Left hand**. | The trainer starts at once, mirrored, with 0 shots. iPhone: no question for motion access comes. Android: the page is in full screen. |
| 62 | Both | Read the button under the muzzle. | It reads **Set downrange**. |
| 63 | Both | Keep the index finger on the frame. Hold **Set downrange** for one second with another finger. | It reads **Downrange set**. |
| 64 | Both | Tap **Pause**. Tap **Next student** two times quickly. | The page with the two hands stays. |
| 65 | Both | Tap **Right hand**. | The trainer starts, for the right hand, with 0 shots. The button reads **Set downrange**. |
| 66 | Both | Set the volume in the page to 0. Tap **Pause**, **Next student**, then the amber line. | A short tone plays. |
| 67 | Both | Tap a hand and put the finger on the frame. | **SAFE TO MOVE** shows. |
| 68 | Both | Tap **Pause**, turn the phone upright, and tap **Next student** and a hand. | The page asks you to turn the phone. |

## Part 5. Trainer and Pause, right hand

Browser, right hand, **Freestyle**.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 69 | Both | Hold the phone at arm's length. Go through **FINGER ON THE FRAME**, **SAFE TO MOVE**, **HOLD STILL**, **PRESS STRAIGHT BACK**. | Each one is on one line. The camera cutout covers nothing. |
| 70 | Both | Feel for the frame and for the trigger without looking. | They lie where the finger expects them. You can read the label of the trigger. |
| 71 | Both | Fire one shot. | You can read the text under the muzzle. The target goes after 4 seconds. |
| 72 | Both | Tap **Set downrange**. Tap the button again. | It reads **Hold it longer**. |
| 73 | Both | Hold the button for one second. | It reads **Set again**. |
| 74 | Both | Hold the grip with the support hand near the muzzle for one minute. | Write down if the hand sets downrange again. |
| 75 | Both | Train for one minute with the finger on the frame and on the trigger. | The grip hand and the trigger finger never tap **Pause**. |
| 76 | Both | Keep the index finger on the frame. Tap **Pause** with the thumb of the support hand. | **Pause** opens, and the grip does not change. |
| 77 | Both | Tap the green button with the same thumb. | Training goes on. |
| 78 | Both | End a run of the Bill Drill. Tap **Restart** with the same thumb. | A new run waits for the finger. |
| 79 | Both | Open the drill list and one drill page. | You can read both at arm's length. The camera cutout covers nothing. |

## Part 6. Start screen, How it works, Settings, right hand

Browser, right hand. Load the page again and select **Freestyle**. That starts the trainer, so load the page once more.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 80 | Both | Hold **Test sound** and move the volume slider. | The alarm becomes louder and quieter. |
| 81 | Both | Tap **Left hand**, then **Right hand**. | **Start** changes sides. |
| 82 | Both | Tap **Left hand** two times quickly. Then tap **Right hand**. | The training does not start. |
| 83 | Both | Tap **Change drill** two times quickly. | The drill list shows, and no drill starts. |
| 84 | Both | Tap **Settings** two times quickly. | No setting changes. |
| 85 | Both | Open **About** and read it at arm's length. | You can read all of it. |
| 86 | Both | Tap **Buy Ricky a coffee**. | The Ko-fi page opens in a new tab. |
| 87 | Both | Tap **How it works** and go through the eight steps at arm's length. | You can read each picture. The camera cutout covers nothing, and nothing scrolls. |
| 88 | Both | Hold each **Hold to hear** button (steps 2, 3, 4, 6 and 8). | Each one sounds at the volume of the page. The two alarms stop when you lift the finger. |
| 89 | Both | Compare step 2 with the trainer. | The finger, the frame and the trigger lie on the same side. |
| 90 | Both | Tap **Start** on step 8 and put the finger on the frame. | The trainer starts, and **SAFE TO MOVE** comes with its tone. |
| 91 | Both | Tap **Pause**, then **How it works**. Go to the last step and tap **Done**. | **Pause** shows again. |
| 92 | Both | Open **Settings**, then each panel of **Advanced**. | You can read each one. The camera cutout covers nothing, and nothing scrolls. |
| 93 | Both | Move one slider in each panel that has one. | The slider follows the finger, and the page does not scroll. |
| 94 | Both | Set downrange. Open **Advanced**, **180 rule** and turn the phone. | The angle follows. |
| 95 | Both | Set **Limit** to 30°, tap **Done** and train. Turn the muzzle past 30° with the finger on the frame. | The 180 alarm sounds. It stops below about 25°. |
| 96 | Both | Set **Movement alarm sensitivity** to **High** and train. Move a little with the finger off the frame. | The alarm sounds. |
| 97 | Both | In **Settings**, hold **Test sound** and move the volume slider with another finger. | The alarm becomes louder and quieter. |
| 98 | Both | Tap **Advanced**, **Restore defaults**, then **Done**. | Nothing has changed. |
| 99 | Both | Tap **Restore defaults** again, then **Yes, restore**. | The page says **Defaults restored**. |
| 100 | Both | Open every screen that you have not seen yet, and leave it. | Each one opens, nothing is cut off, and **Back** or **Done** returns. |

## Part 7. Left hand

Tap **Left hand** and start **Freestyle**. Hold the phone in the left hand.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 101 | Both | Go through the four commands of Part 5 at arm's length. | Each one is on one line. The camera cutout covers nothing. |
| 102 | Both | Feel for the frame and for the trigger, then press one shot. | They lie where the finger expects them. The finger does not leave the trigger. |
| 103 | Both | Tap **Pause** with the thumb of the support hand. | **Pause** opens, and the grip does not change. |
| 104 | Both | Tap the green button with the same thumb. | Training goes on. |
| 105 | Both | Tap **Pause**, **Change drill** and **Bill Drill**. | That drill starts, and the number of shots stays. |
| 106 | Both | Tap **Pause**, then **Restart**. | A new run waits for the finger. |
| 107 | Both | Do the run. Tap **Restart** on the results with the same thumb. | A new run waits for the finger. |
| 108 | Both | Go through **How it works** at arm's length and compare step 2 with the trainer. | You can read each picture, and nothing scrolls. The picture has the same sides as the trainer. |
| 109 | Both | Open **Settings**, then each panel of **Advanced**. Move one slider in each. | You can read each one. The page does not scroll. |
| 110 | Both | Set **Movement alarm sensitivity** to **High** and move a little with the finger off the frame. Then set **Default**. | The alarm sounds. |
| 111 | Both | Tap **Settings** on the start screen two times quickly. | No setting changes. Select **Right hand** again. |

## Part 8. Back button and edges

Browser, right hand. If the first Back of the phone only brings back the bars of the browser, use Back once more and write it down.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 112 | iPhone | During training, swipe from the left and from the right edge of the screen. | The page stays. |
| 113 | Android | During training, use Back once. | **Pause** opens. Write down if the bars of the browser show. |
| 114 | Android | Tap **Resume**. | The page is in full screen again. |
| 115 | Android | Open **Pause**, **Settings** and use Back. | **Pause** shows. |
| 116 | Android | Use Back again. | The training goes on. |
| 117 | Android | Open **Pause**, **Change drill**, **How** and use Back two times. | **Pause** shows. |
| 118 | Android | On the results of a drill, open **Details** and use Back. | The results show. |
| 119 | Android | On the start screen, use Back. | The phone leaves the page. |

## Part 9. Upright phone and rotation lock

Browser, right hand. Load the page again, so that the start screen shows.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 120 | Both | Hold the phone upright. | **Start**, the hand and the drill show without scrolling. The camera cutout covers nothing. |
| 121 | Both | Hold **Test sound** and move the volume slider. | The alarm becomes louder and quieter. |
| 122 | Both | Tap **Left hand**, two times quickly, then **Right hand**. | The hand changes, and the training does not start. |
| 123 | Both | Open **How it works**. | The picture is above the text. |
| 124 | Both | Switch the rotation lock on. Tap **Start** with the phone upright. | The page explains the lock. |
| 125 | Both | Tap **Back**. | The start screen shows. |
| 126 | Both | Tap **Start** again and follow the text on the page. | The lock is off, and the trainer turns sideways. |

## Part 10. Settings of the phone

Browser, right hand, **Freestyle**. Change one setting of the phone at a time and set it back after its step. Android: switch the ringer on, and set
**Values on the trainer** to **On** (**Advanced**, **Sensors**). Set it to **Off** again after the last step.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 127 | Both | Switch on reduced motion. Train and fire some shots. | The trainer has no flash, and only the trigger moves. |
| 128 | iPhone | Switch on Silent mode. Hold each **Hold to hear** button of **How it works**. | Write down if the sounds play. |
| 129 | Android | Switch on touch feedback. Fire a shot, then cause an alarm. | Write down what you feel and the line `vib:` after the shot and during the alarm. |
| 130 | Android | Switch off touch feedback. Fire a shot, then cause an alarm. | Write down what you feel and the line `vib:` after the shot and during the alarm. |

## Part 11. Home-screen icon

Add the page to the home screen and open it from the icon. iPhone: close the page completely first.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 131 | iPhone | Read the start screen. | Everything is above the home bar. |
| 132 | iPhone | Tap **Start**, then **Cancel** in the question. | The steps show. |
| 133 | iPhone | Follow the steps, tap **Allow**, and put the finger on the frame. | **SAFE TO MOVE** shows. |
| 134 | Android | Block the motion sensors as in Part 1. Open the page from the icon and tap **Start**. | The steps show. |
| 135 | Android | Follow the steps. Tap **Start** and put the finger on the frame. | The names are the same on the phone, and **SAFE TO MOVE** shows. |
| 136 | Both | Tap **About**, then **Instructor page**. | You can read every sign. |
| 137 | Both | Tap **Trainer** on the overview. | The trainer opens. |

## Part 12. After the release

Use the public page. Open it from the home-screen icon on one phone and from the browser on the other. The checks need the three values of
step 1.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 138 | Both | After the release, open the page. Close it and open it again. | **About** shows `Version 1.0.0` at the first or the second load. |
| 139 | Both | Open **Settings**. | The hand, the volume and the sensitivity are as before. **Changed in Advanced** shows only if you had changed another setting. |
| 140 | Both | Switch on airplane mode, close the page and open it again. | The page opens. |
| 141 | Both | Tap **Start**. | The trainer starts. |

## Part 13. Class room

Use the public page, the laptop, the projector and the presenter remote of the class, and a printer. The QR code leads to the address at
which the page is open.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 142 | One | On the phone, in the browser, tap **About**, then **Instructor page**. | You can read every sign, and **Trainer** leads back. |
| 143 | One | On the laptop, open the public page, **About**, **Instructor page**, **Student card**. Tap **Print**. | One page comes out of the printer. Nothing is cut off, and the colors are there. |
| 144 | One | Print the card once without color. | You can tell the six commands apart. |
| 145 | Both | Scan the QR code on the paper. | The trainer opens. |
| 146 | One | Show **Start the trainer** on the projector. | The sign fills the picture. |
| 147 | Both | Scan the QR code from the back of the room. | The trainer opens. Write down the distance and the width of the picture on the wall. |
| 148 | One | From the same place, read the address under the code and the notes at the right side of **Low Ready**. | You can read them. |
| 149 | One | Go through all signs with the presenter remote. Then press its button that starts a slide show, if it has one. | Each press of the first two buttons changes the sign. The last button does not load the page again. If a key does nothing, write down which remote it is. |

## Part 14. Other people

You need a person who has never seen the trainer. Do not help. Use either phone. For the last two steps you need an instructor.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 150 | One | Tap **Next student** and give the phone to the person. Say only: "Tap your hand." | Write down if the person hesitates. |
| 151 | One | Let the person read step 1 of **How it works**. Ask the person to hold the phone. | Write down if the screen faces the trigger finger. |
| 152 | One | Let the person do a drill and read the results. Ask: "What would you work on next?" | Write down the answer. |
| 153 | One | Ask an instructor to find the 180 limit without help. | Write down the time. |
| 154 | One | Give an instructor `docs/CLASS_USE.md`. Name three problems from section 1. | The instructor finds each answer in 10 seconds. Write down the times. |
| 155 | One | Ask the student with the Pixel 9 (GrapheneOS, Vanadium) to block motion access. The student then follows the steps on the page. | Write down if the steps work and which names are different. |

## Part 15. Recordings

`docs/RECORDINGS.md` tells how to make a recording and what to do for each label. Use the public page and the default settings. Write the phone model in the
notes, and no names. Save the files in `tests/recordings/`, in the folder of the phone.

| Step | Phone | Do this | Expected result |
|---|---|---|---|
| 156 | Both | In **Advanced**, **Sensors**, set **Values on the trainer** to **On**. Handle the phone for some seconds. | The line `axis est` reads `xyz` with a number above 1.5. Set it to **Off** again. |
| 157 | Both | Record `axis-up`. Stop with **REC**. | The recorder shows where the file went. |
| 158 | Both | Tap **Done**. | The trainer shows. Android: the page is in full screen again. |
| 159 | Both | Record `axis-right`. | The file is saved. |
| 160 | Both | Record `safe-move`. | The file is saved. |
| 161 | Both | Record `off-frame-still`. | The file is saved. |
| 162 | Both | Record `off-frame-move`. | The file is saved. |
| 163 | Both | Record `clean-press`. | The file is saved. |
| 164 | Both | Record `jerked-press`. | The file is saved. |
| 165 | Both | Record `press-wobble`. | The file is saved. |
| 166 | Both | Record `trigger-sweep`. | The file is saved. |
| 167 | Both | Record `180-safe`. | The file is saved. |
| 168 | Both | Record `180-break`. | The file is saved. |
| 169 | Both | Record `free`. | The file is saved. |
| 170 | Both | Record `drill-bill`. | The file is saved. |
| 171 | Both | Record `drill-low-ready`. | The file is saved. |
| 172 | Both | Record `drill-box`. | The file is saved. |
| 173 | Both | Record `drill-transitions`. | The file is saved. |
| 174 | iPhone | Drift run on a jig (WQ-006 Second Phone Recordings): in **Advanced**, **Sensors**, set **Values on the trainer** to **On**. Start a recording of `free`. Put the phone on the jig and tap **Set downrange**. | The line `180` shows an angle near 0°. |
| 175 | iPhone | Swing the phone hard, put it back on the jig, and hold it still for 10 seconds. Do this until **REC** shows 2:40. | At each rest, the line `180` is below 5°. |
| 176 | iPhone | Tap **REC** before it shows 3:00. Then set **Values on the trainer** to **Off**. | The file is saved. |
