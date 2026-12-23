// How it works (#tutorialOv): eight steps, which is the maximum (D-140 e). It opens only from How it works on the start screen
// and on Pause, never by itself, and nothing is stored (D-140 b, c). The engine is paused while it is open.
(TT => {
'use strict';
const { $, onTap, open, close, guardTaps, tapGuarded, S, Snd, bindTestSound, start, stepText, tutPics } = TT;

TT.tutStep = 0;                                     // 1-based while open, 0 when closed
const says = key => `<b>${stepText(null, key)}</b>`;        // the words of the trainer
/** The steps: title, picture, its class, sentences, and the sound of Hold to hear with its name. Built at each display, because
 *  the hand, the 180 limit and the session can change. */
const steps = () => [
  { t: 'Hold it like a pistol', cls: 'views', pic: `${tutPics.side()}<span>From your ${S.hand} side</span>${tutPics.above()}<span>From above</span>`,
    p: ['The screen faces your <b>trigger finger</b>, not your eyes.', 'The muzzle end points at the targets.'] },
  { t: 'Finger on the frame', pic: tutPics.trainer('safe', 'frame'), sound: 'ok', name: 'two rising tones',
    p: ['Lay your index finger flat along the frame.', 'The top turns green and you hear a tone. Now you may move, turn and walk.'] },
  { t: 'Finger off? Hold still', pic: tutPics.moving(), sound: 'move', name: 'alarm',
    p: ['If the phone moves while the finger is off the frame, the alarm sounds.', 'To stop it, put the <b>finger on the frame</b>.'] },
  { t: 'Press straight back', pic: tutPics.trainer('trigger', 'trigger'), sound: 'shot', name: 'shot',
    p: ['Put your fingertip on the trigger. Slide it straight back to the dashed line.', 'The phone clicks: that is a shot.'] },
  { t: 'Read the shot', cls: 'dials', pic: `${tutPics.clean()}${tutPics.moved()}<b>Clean</b><b>Moved low left</b>`,
    p: ['The line shows how the muzzle moved while you pressed.', 'Inside the green ring is <b>Clean</b>.', 'Then finger on the frame, or press again.'] },
  { t: 'Set downrange', pic: tutPics.rule180(), sound: '180', name: '180 alarm',
    p: S.rule180 ? ['Point at the targets. Tap <b>Set downrange</b>.', `If you turn more than ${S.limit180Deg}° away, the alarm sounds. ${says('turn')}: turn back.`, 'To set it again, <b>hold</b> the button.']
      : ['The 180 alarm is off now, so the trainer has no button for it.', 'Your instructor can turn it on: <b>Settings</b>, <b>Advanced</b>, <b>180 rule</b>.'] },
  { t: 'Stop, restart, change drill', cls: 'menu', pic: `${tutPics.menu()}<span>Tap Pause, then:</span><div id="tutMenu" class="mirror"><b class="tall">Change drill</b><b>Finish</b><b class="go">Restart</b><b>Next student</b></div>`,
    p: ['Everything is behind <b>Pause</b>.', '<b>Restart</b> runs the drill again. <b>Change drill</b> keeps your shots.', 'In Freestyle, <b>Resume</b> goes on.'] },
  { t: 'Ready', pic: tutPics.trainer('place', 'frame'), sound: 'move', name: 'alarm',
    p: ['Test the sound. Keep the phone away from your ears.', `Tap <b>${TT.running ? 'Done' : 'Start'}</b>. Then do what the top bar says.`] },
];
const TUT_N = 8;

function stopHearSound() { if (Snd.want && !TT.engine.view().alarmActive) Snd.stopAlarm(); $('tutHear').classList.remove('down'); }
function renderTutorial() {
  const n = TT.tutStep, s = steps()[n - 1], last = n === TUT_N;
  $('tutOf').textContent = `${n} of ${TUT_N}`;
  $('tutPic').className = s.cls || ''; $('tutPic').innerHTML = s.pic;
  $('tutStepTitle').textContent = s.t;
  $('tutBody').innerHTML = s.p.map(x => `<p>${x}</p>`).join('');
  $('tutHear').hidden = !s.sound; $('tutHear').dataset.sound = s.sound || '';
  $('tutHearText').textContent = !s.sound ? '' : S.volume > 0 ? `Hold to hear: ${s.name}` : 'No sound: the volume is 0';
  $('tutPrev').classList.toggle('off', n === 1); $('tutPrev').disabled = n === 1;
  $('tutNext').textContent = !last ? 'Next' : TT.running ? 'Done' : 'Start';
  guardTaps(); $('tutorialOv').scrollTop = 0;
}
function openTutorial() { TT.tutStep = 1; renderTutorial(); open('tutorial'); }
function closeTutorial() { stopHearSound(); TT.tutStep = 0; close(); }
function tutGo(d) { stopHearSound(); TT.tutStep = Math.max(1, Math.min(TUT_N, TT.tutStep + d)); renderTutorial(); }

function bindTutorial() {
  onTap($('tutDone'), closeTutorial);
  onTap($('tutPrev'), () => tutGo(-1));
  onTap($('tutNext'), tap => {
    if (TT.tutStep < TUT_N) return tutGo(1);
    if (tapGuarded()) return;                         // a quick tap on Next must not also start the training, nor a key that is held
    closeTutorial();                                  // first: a refused start shows its note on the start screen
    if (!TT.running) start(tap);                      // as the Start button: sound and motion permission in this tap
  });
  bindTestSound($('tutHear'));
}

Object.assign(TT, { openTutorial, closeTutorial, bindTutorial });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/tutorial.js'] = '1.0.0';   // written by scripts/stamp.js
