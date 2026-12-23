// What to do when the phone is upright (#rotateOv) or sends no motion data (a section of Settings).
(TT => {
'use strict';
const { now, $, escHtml, onTap, leaveToStart } = TT;

const needsMotionPermission = () => typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function';
// The Android line reads the user agent to choose wording only (D-142); every behavior stays on feature checks (D-53).
const isAndroidUA = () => /Android/i.test(navigator.userAgent || '') ||
  !!(navigator.userAgentData && navigator.userAgentData.platform === 'Android');
// Acceleration arrives but no rotation rates: not a permission problem, so the permission help would mislead (WQ-062).
const accelOnly = () => TT.lastAccelOnlyT !== null && now() - TT.lastAccelOnlyT < 1000;
const motionHeadText = () => (accelOnly() ? 'No rotation data.' : 'No motion data.') + ' The alarms cannot work.';
function motionFixText() {
  if (accelOnly()) return 'This phone may have no gyroscope. Use another phone.';
  if (window.isSecureContext !== false && isAndroidUA())
    return 'Allow Motion sensors for this site (padlock → Permissions, or the browser\'s Settings → Site settings → Motion sensors), then reload. On Vanadium (GrapheneOS) also check Settings → Apps → the browser → Permissions → Sensors.';
  if (window.isSecureContext !== false && needsMotionPermission())
    return 'Close this tab, reopen the link and tap Allow; or Settings → Safari → Motion & Orientation Access.';
  return 'Open the page over HTTPS on a phone.';
}
let motionStateHtml = '';
function renderMotionSection() {
  $('motionSection').hidden = !TT.motionNotice;
  if (!TT.motionNotice) return;
  const html = TT.motionBannerOpen
    ? `<b>${motionHeadText()}</b> ` + escHtml(motionFixText())
    : '<b>Motion data OK.</b> Tap Resume to train.';
  if (html !== motionStateHtml) $('motionState').innerHTML = motionStateHtml = html;
}

function bindProblems() {
  onTap($('rotateBack'), leaveToStart);                // the start screen can be used upright; the session is kept
}

Object.assign(TT, { motionHeadText, motionFixText, renderMotionSection, bindProblems });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/problems.js'] = '1.0.0';   // written by scripts/stamp.js
