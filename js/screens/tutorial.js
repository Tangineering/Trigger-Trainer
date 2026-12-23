// How it works (#tutorialOv).
(TT => {
'use strict';
const { reducedMotion, $, onTap, open, close, S, Snd, bindTestSound, start, tutPics } = TT;

// Opened only from How it works on the start screen and on Pause: never by itself, nothing stored (D-140 b, c). The engine
// is paused while it is open. Eight steps at most (D-140 e). Pictures are inline SVG
// of the right-handed trainer screen, ported from docs/mockups/tutorial/index.html (screen(), hold(), drillPic()).
// Animation classes are added only when reducedMotion() is false; every picture reads correctly without them.
const TUT_N = 8;
TT.tutStep = 0;                                     // 1-based while open, 0 when closed
// The steps, built at render time so the colours, Shot flash, reduced motion and the 180 limit are current.
function tutSteps() {
  const { screenPic, holdPic, drillPic, C } = tutPics();
  const chip = (c, t) => `<span class="chip"><i style="background:${c}"></i>${t}</span>`;
  const flashOn = TT.shotFlash && !reducedMotion();
  return [
    { t: 'Hold the phone like the side of a pistol', pic: holdPic(),
      body: `<p>The screen is the side of the gun: the slide on top, the grip at the rear, the muzzle pointing away from you.</p>
             <p>Your shooting hand holds the phone the way it would hold the grip.</p>` },
    { t: 'Finger flat on the frame = safe', pic: screenPic({ hl: ['frame'], finger: 'frame', frameOn: true, status: 'SAFE', stc: 'safe', move: 'safe', sway: true }),
      body: `<p>Lay your index finger flat along the frame strip. The strip turns green and you hear the OK tone.</p>
             <p>With the finger there you can move, turn and walk as much as you like.</p>${chip(C.safe, 'OK tone')}`, sound: 'ok', label: 'OK tone' },
    { t: 'Finger off the frame: hold still', pic: screenPic({ hl: ['frame'], ringC: C.bad, finger: 'off', status: 'ALARM — MOVED, FINGER OFF FRAME', stc: 'bad', move: 'bad', alarm: true, alarms: 1 }),
      body: `<p>Once the finger leaves the frame, the phone must stay still. If it moves, the alarm sounds and <b>keeps going until the finger is back flat on the frame</b>.</p>${chip(C.bad, 'Alarm beeps')}`, sound: 'move', label: 'Alarm' },
    { t: 'Press the trigger straight back', pic: screenPic({ hl: ['trigger'], finger: 'pull', trigOn: true, status: 'ON TRIGGER — HOLD STILL', stc: 'trig', bang: true }),
      body: `<p>Put your fingertip on the trigger and pull it straight back toward the grip. When it breaks you hear the shot click and ${flashOn ? 'the screen flashes' : 'the trigger is outlined'}.</p>
             <p>Keep the phone still while you press. Resting on the trigger without pulling counts as off the frame.</p>${chip(C.ink, flashOn ? 'Shot click + flash' : 'Shot click')}`, sound: 'shot', label: 'Shot' },
    { t: 'Read the shot', pic: screenPic({ hl: ['radar'], finger: 'trigger', trigOn: true, trace: true, status: 'SHOT — RESET OR RETURN TO FRAME', stc: 'trig', shots: 1, clean: 1 }),
      body: `<p>The circle under the muzzle shows how far the muzzle moved during the press. Inside the green ring is <b>Clean</b>.</p>
             <p>Ease the trigger forward until it resets to fire again. Then finger back on the frame.</p>` },
    { t: 'Set downrange: the 180 rule', pic: screenPic({ hl: ['down'], ringC: C.warn, finger: 'frame', frameOn: true, status: 'SAFE', stc: 'safe' }),
      body: `<p>Point the muzzle downrange and tap <b>Set downrange</b>.</p>
             <p>From then on, pointing more than ${S.limit180Deg}° away (left, right, up or down) sounds a wailing alarm, even with the finger on the frame. Turn back downrange to clear it.</p>${chip(C.warn, '180 wail')}`, sound: '180', label: '180 wail' },
    { t: 'Drills', pic: drillPic(),
      body: `<p>Freestyle has no timer. The timed drills start with a beep, time your shots and show your results at the end.</p>
             <p>Tap <b>Change drill</b> on the start screen to pick one. <b>How</b> beside a drill shows its steps.</p>` },
    { t: 'Ready', pic: screenPic({ hl: ['frame'], finger: 'frame', short: true, frameOn: true, status: 'SAFE', stc: 'safe', noRing: true }),
      body: `<ul><li>Hold <b>Test sound</b> and set the volume, phone away from your ears.</li>
             <li>Turn the phone to landscape.</li>
             <li>Tap <b>Start</b>, finger on the frame.</li></ul>
             <p class="note">You can open this again from the start screen at any time.</p>` },
  ].slice(0, TUT_N);
}
function stopHearSound() { if (Snd.want && !TT.engine.view().alarmActive) Snd.stopAlarm(); $('tutHear').classList.remove('down'); }
function renderTutorial() {
  const steps = tutSteps(), i = TT.tutStep - 1, s = steps[i], last = TT.tutStep === steps.length;
  $('tutOf').textContent = `${TT.tutStep} of ${steps.length}`;
  $('tutSkip').textContent = last ? 'Close' : 'Skip';
  $('tutPic').innerHTML = s.pic;
  $('tutStepTitle').textContent = s.t;
  $('tutBody').innerHTML = s.body;
  const h = $('tutHear');
  h.hidden = !s.sound; h.dataset.sound = s.sound || '';
  h.textContent = s.sound ? `🔊 Hold to hear: ${s.label}` : '';
  $('tutBack').classList.toggle('off', i === 0);
  $('tutBack').disabled = i === 0;
  $('tutNext').textContent = !last ? 'Next' : TT.running ? 'Done' : 'Start';
  $('tutDots').innerHTML = steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
  $('tutorialOv').scrollTop = 0;
}
function openTutorial() { TT.tutStep = 1; open('tutorial'); renderTutorial(); }
function closeTutorial() { stopHearSound(); TT.tutStep = 0; close(); }
function tutGo(d) { stopHearSound(); TT.tutStep = Math.max(1, Math.min(TUT_N, TT.tutStep + d)); renderTutorial(); }

function bindTutorial() {
  onTap($('tutSkip'), closeTutorial);
  onTap($('tutBack'), () => tutGo(-1));
  onTap($('tutNext'), tap => {
    if (TT.tutStep < TUT_N) return tutGo(1);
    closeTutorial();                                  // first: a refused start shows its note on the start screen
    if (!TT.running) start(tap);                                       // same as #startBtn: audio unlock and motion permission in this tap
  });
  bindTestSound($('tutHear'));
}

Object.assign(TT, { openTutorial, closeTutorial, bindTutorial });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/tutorial.js'] = '1.0.0';   // written by scripts/stamp.js
