// The pages for the two problems that stop the training: no motion data (#motionOv) and an upright phone (#rotateOv).
(TT => {
'use strict';
const { now, $, onTap, open, close, go, icon, isIOS, saveNote, endRecording, motionSeenThisRun, train, fullScreen, leaveToStart, turnPic } = TT;

/* ======================= which steps ======================= */
// The user agent chooses the words only (D-142, D-175); every behavior stays on feature checks (D-53).
const UA = navigator.userAgent || '';
const isAndroidUA = () => /Android/i.test(UA) || !!(navigator.userAgentData && navigator.userAgentData.platform === 'Android');
// Opened from the home screen: there is no address bar and no tab. Read once, at load, because display-mode says fullscreen
// also while a browser tab is in full screen.
const fromIcon = navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches);
const iosBrowser = () => (/CriOS/.test(UA) ? 'Chrome' : /FxiOS/.test(UA) ? 'Firefox' : /EdgiOS/.test(UA) ? 'Edge' : /Version\/.*Safari/.test(UA) ? 'Safari' : 'this app');
// Acceleration arrives but no rotation rates: not a permission problem, so the permission help would mislead (WQ-062).
const accelOnly = () => TT.lastAccelOnlyT !== null && now() - TT.lastAccelOnlyT < 1000;

const CLOSE = 'Swipe up from the bottom and hold, or press Home twice. Then swipe';
// WebKit keeps the answer for the site in the memory of the app, so neither a reload nor a new tab asks again; only closing
// the app does (D-175). Chrome has no question: the student changes a setting (docs/spec/platform.md, "Motion permission").
const STEPS = {
  ask: () => ['Your phone shows this message now.', ['Tap <b>Allow</b>.', 'Without it the alarm cannot work.'], 'Turn the phone sideways and train.'],
  iphone: () => { const app = iosBrowser(); return [[`Close <b>${app}</b> completely.`, `${CLOSE} ${app === 'this app' ? 'the app' : app} up.`], 'Open the link or scan the QR code again.', 'Tap <b>Start</b>, then tap <b>Allow</b>.']; },
  iphoneIcon: () => [['Close this app completely.', `${CLOSE} the app up.`], 'Open it again from its icon.', 'Tap <b>Start</b>, then tap <b>Allow</b>.'],
  android: () => [['Tap <b>⋮</b> in the browser, then <b>Site controls</b>.', 'Not there? Tap the icon beside the web address.'],
    ['Tap <b>Permissions</b>. Allow <b>Motion sensors</b>.', 'Not there? <b>⋮</b>, Settings, Site settings, Motion sensors.'],
    ['Tap <b>Reload</b> here, then <b>Start</b>.', 'GrapheneOS: also allow Sensors for the browser in Settings, Apps.']],
  androidIcon: () => ['Open <b>Chrome</b>. Tap <b>⋮</b>, then <b>Settings</b>.', ['Tap <b>Site settings</b>, then <b>Motion sensors</b>.', 'Allow it. Also allow this site if it is blocked there.'],
    'Come back. Tap <b>Reload</b> here, then <b>Start</b>.'],
  https: () => [['Open the link again. It must start with <b>https</b>.', 'Without https the phone gives no motion data.']],
  other: () => [['Open the trainer on a phone.', 'A computer has no motion sensor.'], ['Already on a phone?', 'Allow Motion sensors for this site in the settings of the browser.']],
  gyro: () => [['Use another phone.', 'This phone sends no rotation data. It may have no gyroscope.']],
  works: () => ['The phone sends motion data.'],
};
function stepsKind() {
  if (mode === 'ask') return 'ask';
  if (TDT.rotationFresh(TT.lastRotT, now())) return 'works';
  if (accelOnly()) return 'gyro';
  if (window.isSecureContext === false) return 'https';
  if (isAndroidUA()) return fromIcon ? 'androidIcon' : 'android';
  if (isIOS) return fromIcon ? 'iphoneIcon' : 'iphone';
  return 'other';
}
const WITHOUT = 'The alarm cannot work without it';
const title = kind => (kind === 'ask' ? ['Tap Allow', 'The alarm needs the motion sensor'] : kind === 'works' ? ['Motion data is here', 'You can train now']
  : kind === 'gyro' ? ['No rotation data', WITHOUT] : motionSeenThisRun() ? ['Motion data stopped', WITHOUT] : TT.motionDenied ? ['Motion access is off', WITHOUT] : ['No motion data', WITHOUT]);

/* ======================= the motion page ======================= */
let mode = 'lost', drawn = '';                         // 'ask': the question of the phone is open; 'start': refused at Start; 'lost': no data arrives
/** In each frame: the steps change as soon as the phone sends data, and when it stops again. */
function renderMotion() {
  const kind = stepsKind(), [head, sub] = title(kind), key = [kind, head].join();
  if (key === drawn) return;
  drawn = key;
  $('motionTitle').textContent = head; $('motionSub').textContent = sub;
  $('motionSteps').innerHTML = STEPS[kind]().map((s, i) => { const [text, small] = [].concat(s);
    return `<li><i>${kind === 'works' ? icon('check', 22) : i + 1}</i><span>${text}${small ? `<small>${small}</small>` : ''}</span></li>`; }).join('');
  const ask = kind === 'ask', works = kind === 'works', iphone = kind.startsWith('iphone');
  $('motionAsk').hidden = !(ask || iphone); $('motionAsk').classList.toggle('next', iphone);
  $('motionAskHead').textContent = ask ? 'The phone’s own message' : 'Next time, on the phone’s own message';
  $('motionReload').hidden = !kind.startsWith('android');
  $('motionTrain').hidden = !works; $('motionDemo').hidden = ask || works;
  const shots = TT.engine.view().tally.shots;
  $('motionReloadNote').hidden = !shots;
}
function show(m) { mode = m; drawn = ''; renderMotion(); if (TT.screen !== 'motion') { open('motion'); $('motionOv').scrollTop = 0; } }
/** While the phone asks for motion access. */
const showMotionAsk = () => show('ask');
/** Start with motion access refused. */
function motionRefused() { TT.motionPauseArmed = false; show('start'); }
/** No motion data arrives. auto: the page stops the training by itself; its Back leads to Pause then, not to the trainer. */
function openMotionHelp(auto) {
  TT.motionPauseArmed = false;
  if (TT.rec) { endRecording(); saveNote('Recording ended: no motion data. Settings, Save last recording.'); }
  if (auto === true) TT.openPause();
  // The steps for Android need the menu and the address bar of the browser.
  if (document.fullscreenElement && isAndroidUA()) document.exitFullscreen().catch(() => {});
  show('lost');
}
function motionBack() {
  if (mode === 'ask') { TT.cancelStart(); go('start'); }
  else if (mode === 'start') leaveToStart();
  else { close(); if (TT.screen === 'trainer') fullScreen(); }    // the page has ended it on Android
}

function bindProblems() {
  onTap($('rotateBack'), leaveToStart);                // the start screen can be used upright; the session is kept
  $('rotateArt').innerHTML = turnPic();
  onTap($('motionBack'), motionBack);
  onTap($('motionDemo'), train); onTap($('motionTrain'), train);
  onTap($('motionReload'), () => location.reload());
}

Object.assign(TT, { renderMotion, showMotionAsk, motionRefused, openMotionHelp, motionBack, bindProblems });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/problems.js'] = '1.0.0';   // written by scripts/stamp.js
