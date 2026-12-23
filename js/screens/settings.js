// Settings (#settingsOv): the four settings of a student. Everything else is on Advanced (js/screens/advanced.js).
(TT => {
'use strict';
const { $, onTap, now, open, close, S, sensPreset, save, SENS_KEYS, sensitivityFor, advancedChanged, SLIDERS, setShotFlash, Snd,
  bindTestSound, bindMotion, layout, renderStart, fullScreen, stopRecording } = TT;

/* ======================= controls of both screens ======================= */
// Keep copies of the same setting (e.g. Volume on the start screen and in Settings) in step.
function syncSliders(k) {
  document.querySelectorAll(`input[type=range][data-k="${k}"]`).forEach(inp => {
    if (+inp.value !== +S[k]) { inp.value = S[k]; inp.dispatchEvent(new Event('input')); }
  });
}
function buildSliders() {
  for (const [host, list] of Object.entries(SLIDERS)) {
    const el = $(host), tip = el.parentElement.querySelector('.tip'); el.innerHTML = '';
    for (const s of list) {
      const wrap = document.createElement('div'); wrap.className = s.bare ? 'bare' : 'slider';
      const id = `s_${host}_${s.k}`;   // the same setting can appear in more than one place
      wrap.innerHTML = `${s.bare ? '' : `<label for="${id}">${s.label}</label>`}<input type="range" id="${id}" ${s.bare ? `aria-label="${s.label}"` : `aria-describedby="${tip.id}"`} data-k="${s.k}" min="${s.min}" max="${s.max}" step="${s.step}">${s.bare ? '' : '<output></output>'}`;
      el.appendChild(wrap);
      const inp = wrap.querySelector('input'), out = wrap.querySelector('output');
      const dec = s.step < 1 ? (s.step < 0.1 ? 2 : 1) : 0;
      // trim: drop trailing zeros (25 °/s, 32.5 °/s, 1.95 m/s², 6.5°) on the half-step preset sliders (D-91)
      const num = v => s.trim ? String(+v.toFixed(dec)) : v.toFixed(dec);
      const show = () => { if (out) out.textContent = num(+S[s.k]) + s.unit; };
      // The text keeps at least the height of the one before it: the slider must not move under the finger.
      const help = () => { if (s.help && tip.textContent !== s.help) { tip.style.minHeight = tip.offsetHeight + 'px'; tip.textContent = s.help; } };
      inp.value = S[s.k]; show();
      inp.addEventListener('input', e => {
        S[s.k] = +inp.value; show(); save();
        if (s.k === 'volume') { Snd.setVolume(S.volume); showVolume(); }
        if (SENS_KEYS.includes(s.k)) showSensitivity();                  // Custom while sliding (D-91)
        if (e.isTrusted) help();
      });
      inp.addEventListener('focus', help);
      inp.addEventListener('change', () => syncSliders(s.k));
    }
  }
}
// A row of buttons of which one is chosen: <div class="seg"> with a data-v on each button. In the first moment after a screen
// has opened it takes no tap: the second tap of a double tap on the button that led here must not change a setting.
const TAP_GUARD_MS = 500;
let guardT = -Infinity;
const guard = () => { guardT = now(); };
const showChoice = (id, v) => $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
function bindChoice(id, choose) {
  $(id).querySelectorAll('button').forEach(b => onTap(b, tap => { if (tap.keyboard || now() - guardT >= TAP_GUARD_MS) { choose(b.dataset.v); showSettings(); } }));
}

/* ======================= the four settings ======================= */
const showVolume = () => { $('setVolumeOut').textContent = Math.round(S.volume * 100) + '%'; };
function showSensitivity() {
  const key = sensitivityFor(S);
  showChoice('setSens', key); $('setSens').lastElementChild.hidden = key !== 'custom';
}
/** Everything on both screens that shows a setting, except the sliders. */
function showSettings() {
  showChoice('setHand', S.hand); showVolume(); showSensitivity(); showChoice('setFlash', TT.shotFlash ? 'on' : 'off');
  $('advChanged').hidden = !advancedChanged();
  TT.showAdvanced();
}
function buildSettings() { buildSliders(); showSettings(); }
function chooseSensitivity(key) {
  if (key === 'custom') { TT.openAdvanced('alarm'); return; }     // its values are on Advanced
  Object.assign(S, sensPreset(key)); save();
  SENS_KEYS.forEach(syncSliders);
}

/** What both screens need when they open: the sound for Test sound, and motion data for the live values. */
function prepareSettings() {
  Snd.init(); Snd.resume();
  if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission !== 'function') bindMotion();
  buildSettings(); guard();
}
function openSettings() {
  if (TT.rec) { stopRecording(false); return; }        // settings can't change mid-recording; it opens the recorder
  prepareSettings();
  open('settings'); $('settingsOv').scrollTop = 0;
}
/** Done on both screens, and Back: to the screen that opened this one. */
function closeSettings() {
  close(); save(); layout();
  if (TT.screen === 'settings') { showSettings(); guard(); }
  else if (TT.screen === 'trainer') fullScreen(); else if (!TT.running) { buildSettings(); renderStart(); }
}
function bindSettings() {
  bindTestSound($('testSoundSettings'));
  onTap($('doneBtn'), closeSettings);
  onTap($('advancedBtn'), () => TT.openAdvanced('alarm'));
  bindChoice('setHand', hand => TT.setHand(hand));
  bindChoice('setSens', chooseSensitivity);
  bindChoice('setFlash', v => setShotFlash(v === 'on'));
}

Object.assign(TT, { buildSettings, showSettings, prepareSettings, openSettings, closeSettings, bindSettings, showChoice, bindChoice });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/settings.js'] = '1.0.0';   // written by scripts/stamp.js
