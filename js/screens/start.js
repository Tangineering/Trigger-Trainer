// Start screen (#startOv).
(TT => {
'use strict';
const { $, onTap, bindTestSound, drillMode, DRILL_MODES, start, S, save, icon, layout, reducedMotion } = TT;

/** Everything on the start screen that can change: the drill, the hand, the warning, the text of the update button. */
function renderStart() {
  const m = drillMode(TT.drillSel) || DRILL_MODES[0], flash = TT.shotFlash && !reducedMotion();
  $('drillBtn').innerHTML = `<b><span class="num">${DRILL_MODES.indexOf(m) + 1}</span>${m.name}</b><span class="sub">${m.sub}</span><span class="change">Change drill${icon('next', 20)}</span>`;
  $('handLeft').setAttribute('aria-pressed', S.hand === 'left'); $('handRight').setAttribute('aria-pressed', S.hand !== 'left');
  $('loudText').lastChild.data = flash ? 'Loud alarm. Shots flash the screen.' : 'Loud alarm. Set the volume.';
  $('updateText').textContent = TT.engine.view().shots.length ? 'Shots go to 0' : 'Tap to load it';
}
// In landscape a change of hand mirrors the screen, so Start can come under the finger. The second tap of a double tap
// must not press it.
const HAND_GUARD_MS = 500;
let handT = -Infinity;
function setHand(hand) {
  if (hand === S.hand) return;
  S.hand = hand; handT = TT.now(); save(); layout(); TT.buildSettings(); renderStart();
}
const settled = fn => tap => { if (TT.now() - handT >= HAND_GUARD_MS) fn(tap); };
// True when the worker of WQ-068 controls the page; the worker of an older release has "?v=" in its address.
function offlineReady() { try { return navigator.serviceWorker.controller.scriptURL.endsWith('/sw.js'); } catch (e) { return false; } }
function renderVersionLine() {
  $('aboutVersion').textContent = `Version ${PageLoad.release}`;
  $('versionLine').textContent = `Version ${PageLoad.release} · engine ${TDT.VERSION}` + (offlineReady() ? ' · offline ready' : '');
}

function bindStart() {
  onTap($('startBtn'), settled(start));
  onTap($('handLeft'), () => setHand('left')); onTap($('handRight'), () => setHand('right'));
  onTap($('updateBtn'), () => location.reload());
  bindTestSound($('testSoundStart'));
  onTap($('howBtn'), TT.openTutorial);
  onTap($('startSettingsBtn'), TT.openSettings);
  onTap($('drillBtn'), settled(TT.openPicker));
  try { if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', renderVersionLine); } catch (e) {}
}

Object.assign(TT, { renderStart, setHand, renderVersionLine, bindStart });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/start.js'] = '1.0.0';   // written by scripts/stamp.js
