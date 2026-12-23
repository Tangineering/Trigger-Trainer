// Start screen (#startOv).
(TT => {
'use strict';
const { $, onTap, bindTestSound, drillMode, DRILL_MODES, start } = TT;

function renderDrillBtn() {
  const m = drillMode(TT.drillSel) || DRILL_MODES[0];
  $('drillBtn').innerHTML = `<b>Drill: ${m.name}</b><br><small>${m.sub}</small>`;
}
// True when the worker of WQ-068 controls the page; the worker of an older release has "?v=" in its address.
function offlineReady() { try { return navigator.serviceWorker.controller.scriptURL.endsWith('/sw.js'); } catch (e) { return false; } }
function renderVersionLine() {
  $('startVersion').textContent = `Version ${PageLoad.release}`;
  $('versionLine').textContent = `Version ${PageLoad.release} · engine ${TDT.VERSION}` + (offlineReady() ? ' · offline ready' : '');
}

function bindStart() {
  onTap($('startBtn'), start);
  onTap($('updateBtn'), () => location.reload());
  bindTestSound($('testSoundStart'));
  onTap($('howBtn'), TT.openTutorial);
  onTap($('startSettingsBtn'), TT.openSettings);
  onTap($('drillBtn'), TT.openPicker);
  try { if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', renderVersionLine); } catch (e) {}
}

Object.assign(TT, { renderDrillBtn, renderVersionLine, bindStart });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/start.js'] = '1.0.0';   // written by scripts/stamp.js
