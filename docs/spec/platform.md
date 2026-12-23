# Motion and platform facts

This document describes how the engine processes motion data and what has been measured on phones. The measured phones
are a Pixel 11 (Chrome 155), an iPhone 15 (iOS 18.7, Safari) and a left-handed Samsung Galaxy S20+ (Chrome 155). A
statement about any other phone is a report or an assumption, and the text says so.

## 1. Motion processing

`motion(m)` receives one sample with its timestamp.

- **Smoothing.** The rotation-rate magnitude and the linear acceleration each pass an exponential filter with a time
  constant of about 80 ms (`K.EMA_TAU_S`). The movement alarm uses the filtered values.
- **Missing acceleration.** When a phone reports only acceleration with gravity, the engine estimates gravity with a
  slow filter and subtracts it.
- **Rotation data.** A sample has rotation data only when all three rates are present (`hasRotation(m)`, D-156). A
  sample without them is not a rate of zero: it updates the linear acceleration only. The intervals of the rotation run
  from the last sample with rates, whose time is `st.lastRotT`.
- **Stalled data.** `rotationFresh(lastRotT, t)` is true for `K.STALE_MOTION_MS` (250 ms) after a sample with rates.
  After that, `tick()` sets the filtered rate to zero. The filtered acceleration goes to zero 250 ms after the last
  sample of any kind.
- **Muzzle trace.** `aimH` and `aimV` integrate the yaw and pitch rates in degrees. The interval of each sample is
  limited to `K.MAX_DT_S` (100 ms).
- **180 orientation.** The quaternion `st.q` integrates the mean of the previous and the current rates over the full
  interval. The credited interval is limited to `K.ORIENT_BRIDGE_MS` (300 ms, D-62).
- **First sample.** The first sample after `setDownrange()`, or after downrange was lost, adds no rotation, because no
  previous rate exists (D-65).

The muzzle lies along the device y axis in both landscape directions and for both hands. The deviation from downrange
is therefore the angle between R·ŷ and ŷ. This angle does not depend on the sign of the axis or on roll.

## 2. Gyro axis order

The specification maps `rotationRate` alpha, beta and gamma to the device axes z, x and y. All three measured phones
deliver the order x, y, z instead. `axisMode: 'auto'` therefore means x/y/z order (the value `ios`) on every platform
and does not depend on `isIOS` (D-52). `spec` is a manual override.

The evidence is the `axis-up` and `axis-right` recordings of the Pixel 11 (D-40, D-52), the iPhone 15 (D-58) and the
S20+ (D-80). Q1 Aim Trace Directions is closed. `npm run test:replay` prints the mapping that fits both recordings of
each phone.

The movement alarm uses the magnitude of the rate, and the axis order does not affect it. The order affects the trace
direction, the labels such as "low-left" and the 180 orientation.

The engine also estimates the axis order at run time from gravity (estimator E-2 with fused gravity, D-57, D-70). The
result `state.axisEst` = `{cand, margin, motionS, windows}` is `null` until the first 0.5 s window counts. A motion gap
longer than `K.ORIENT_GAP_MS` restarts the estimate. The estimate is advisory: the debug readout shows it as `axis est`,
it reads raw rates only, and it never changes the mapping. Each recording of the three phones that is longer than 5 s
ends with `xyz`.

`axisMismatch(est, axisMode)` returns the estimated order when it clearly contradicts the mapping in use, and `null`
otherwise. It needs at least 8 windows and a margin of 10 (`AXIS_EST`, D-156 f). The page then shows a notice under the
muzzle and under **Sensors** on Advanced. No recording of a real phone gives the notice.

## 3. Motion rate and data fields

- All three phones deliver `devicemotion` at about 60 Hz, with a median interval of 17 ms. The longest gap on the S20+
  was 48 ms.
- The iPhone 15 and the S20+ report `acceleration` in addition to `accelerationIncludingGravity`. The fused gravity
  source (D-55) therefore works on them.
- Chrome on both Android phones reports rates and accelerations in steps of 0.1. The iPhone gives full precision.

## 4. Screen orientation

The sign of the yaw depends on `screen.orientation.angle`, or on `window.orientation` on iOS: 90° against 270°.

A web page cannot lock the orientation on iOS. **Start** and every return to the trainer request fullscreen and
`orientation.lock('landscape')` wherever `requestFullscreen` exists (D-53, D-173). See "Full screen" in `page.md`.

During a hard swing, iPhone Safari reports portrait for 1.5–4 s. The Pixel 11 did this once. The page therefore pauses
only after portrait has persisted for `PORTRAIT_HOLD_MS` (3 s, D-60). Until then, `onMotion` and `feedTouches` give the
engine the last landscape screen angle (D-68) and the last landscape touches whose fingers are still on the glass (D-189).
The touch ids do not change, so the one-finger rule is not affected. A finger that lifts during this time is reported as
lifted at once, also when another finger stays on the glass or touches it. A touch that starts during this time is not seen
until the next touch event in landscape. A finger that returns to the frame while the phone still reports portrait therefore
stops an alarm only after that event.

After the 3 s, the same rule for the touches applies (D-155 b). A position on the upright screen has no meaning for the zones. A finger that is put down upright does not
count until it is lifted.

`devicemotion` stops for 98–123 ms at each change of orientation on the iPhone. Without the gap bridge of section 1, a
gap in a fast swing lost up to about 9° of the 180 orientation. With the bridge, the iPhone 15 drift recording ends
at 1.6° instead of 8.6°.

## 5. Drift of the 180 orientation

The 180 orientation comes from the gyro only, so it drifts slowly. The Pixel 11 drifted less than 2.5° in 3 minutes
(D-49). The iPhone 15 showed about 9° after a run of 93 s before the gap bridge existed (D-61). A run of 3 minutes on
the iPhone is outstanding (Q10 Long-Drill Gyro Drift).

## 6. Touch data

iPhone 15 Safari reports a non-zero `radiusX` and `radiusY` for every touch. Chrome 155 reports 0 on the Pixel 11 and a
constant 0.8–0.9 px on the S20+, which carries no information about the contact size. The engine does not read these
values (D-46). The recorder keeps them as `rx` and `ry` (D-18).

## 7. Vibration

`navigator.vibrate` does not exist in iOS Safari. Do not build workarounds for it; iPhone vibration is not required.

The function exists on Android. However, nobody has felt the shot vibration on a phone observed so far (Pixel 11, S20+;
Ricky, 2026-10-24). WQ-023 Android Shot Vibration covers the cause. A probable cause comes from the source of Chromium and is not
confirmed on a phone: from Android 13 on, Chrome before version 162 loses each vibration of up to 1 s when touch feedback is off, which covers the
shots and the alarms (commit d66ea4aaa561). There is also no vibration while the ringer is silent. Until it is closed, no text on the page promises a
vibration.

To check it, set **Values on the trainer** to **On** (Settings → **Advanced** → **Sensors**). The readout then has the line
`vib: <result> (pattern <ms>)` for the last request of the page. Read it directly after a shot, whose pattern is `45`, because an alarm
asks for a longer pattern.

| Result | Meaning |
|---|---|
| `vib: true` | Chrome accepted the request. If nothing was felt, a setting of the phone stopped it: touch or haptic vibration, Do not disturb, or the battery saver |
| `vib: false` | Chrome refused it, for example because the page had no tap yet or was not in the foreground |
| `vib: n/a` | The browser has no vibration, as on every iPhone |
| `vib: threw` | The call gave an error |
| `vib: -` | The page has not asked yet |

## 8. Platform detection

Behavior uses feature checks, never the platform (D-53). Android Chrome also provides
`DeviceMotionEvent.requestPermission`, and for this reason an earlier check took a Pixel 11 for an iPhone. Recordings
made before D-53 carry `device.ios: true` on that phone. The S20+ recordings carry `ios: false`.

These values read the user agent, and none of them changes the training:

- `isIOS` supplies the field `device.ios` of a recording and the debug readout, and selects the steps for an iPhone.
- `isAndroidUA()` selects the steps for Android (D-142). The motion page ends full screen only then.
- `iosBrowser()` supplies the name of the browser in the steps for an iPhone.

Chrome sends the same reduced user agent (`Linux; Android 10; K`) on the Pixel 11 and the S20+. The user agent cannot
distinguish Android phones, so `tests/replay.js` identifies a phone by its recordings folder and user agent (D-80).

## 9. Motion permission

- **HTTPS.** iOS delivers motion data only to a page that was loaded over HTTPS. On every platform, the help text of the
  page names HTTPS first when the context is not secure.
- **iPhone.** Safari asks for permission after **Start**, with the buttons **Cancel** and **Allow**. After **Cancel**, no motion
  data arrives, and `requestPermission()` answers `denied` without a question. The source of WebKit keeps the answer for each
  site in the memory of the app (`WebDeviceOrientationAndMotionAccessController`, read 2026-12-22). A reload or a new tab
  therefore does not ask again, and the steps close the whole app. This has not been checked on a phone. The older switch
  Settings → Safari → Motion & Orientation Access is no longer named, because no current source for it was found.
- **Android.** The browser has a site setting named **Motion sensors**. Stock Chrome and Samsung Internet allow it by default
  and show no prompt. `requestPermission()` answers `denied` when the setting blocks the site. The source of Chromium also has
  the choice "Sites can ask", so a prompt is possible in a later version.
- **Way to the setting.** The help of Chrome gives **⋮ → Site controls → Permissions**, and **⋮ → Settings → Site settings** for
  all sites. The icon beside the web address is the older way (read 2026-12-22; not checked on a phone or in Samsung Internet).
- **Home-screen icon.** An installed page has no menu of the browser. On Android its permissions are those of Chrome. This comes
  from a forum of Chrome and has not been checked.
- **Vanadium on GrapheneOS.** This browser blocks **Motion sensors** by default. A switch for each site exists since
  Vanadium 144. The operating system has a second switch at Settings → Apps → the browser → Permissions → Sensors. A
  student's Pixel 9 delivered no motion data for this reason (2026-11-02).
- **Other privacy browsers.** Brave, Cromite and DuckDuckGo may also block the sensors. This has not been checked.
- **No sensor.** Chrome on a computer without a sensor sends one event in which every field is null.
- **No gyroscope.** A phone without a gyroscope can send acceleration with null rotation rates for the whole session.
  This comes from the review of the code (D-151); no such phone has been measured.
- **Permission and several fingers.** The page assumes that Safari can refuse the permission for a tap beside another
  finger. This has not been checked on a phone.

## 10. Sound

The phone can stop the audio of a page, for example for a call, for Siri or on the lock screen. The audio context is
then `suspended` or `interrupted`. Sounds that are scheduled while the clock of the context stands still would all play
at once later. "Sound, vibration and flash" in `page.md` describes how the page prevents this (D-157 a).

`page.md` also describes the reaction of the page to missing rotation data.
