// Settings (#settingsOv).
(TT => {
'use strict';
const { $, onTap, now, sizeCanvas, S, SENS_PRESETS, sensPreset, save, SENS_KEYS, sensitivityFor, SLIDERS,
  setShotFlash, clearSaved, Snd, bindTestSound, updateRecUi, DRILLS, startRecording, saveRecording, stopRecording,
  bindMotion, axisMismatch, layout, renderStats, drawTarget, start } = TT;

// Keep copies of the same setting (e.g. Volume on the start screen and in Settings) in step.
function syncSliders(k) {
  document.querySelectorAll(`input[type=range][data-k="${k}"]`).forEach(inp => {
    if (+inp.value !== +S[k]) { inp.value = S[k]; inp.dispatchEvent(new Event('input')); }
  });
}
function applySensitivity(key) {
  if (!Object.prototype.hasOwnProperty.call(SENS_PRESETS, key)) return;
  Object.assign(S, sensPreset(key)); save();
  SENS_KEYS.forEach(syncSliders);
  $('sensitivity').value = sensitivityFor(S);
}
function buildSettings() {
  for (const [host, list] of Object.entries(SLIDERS)) {
    const el = $(host); el.innerHTML = '';
    for (const s of list) {
      const wrap = document.createElement('div'); wrap.className = 'set';
      const id = `s_${host}_${s.k}`;   // the same setting can appear in more than one place
      wrap.innerHTML = `<label for="${id}">${s.label}</label><output></output>
        <input type="range" id="${id}" data-k="${s.k}" min="${s.min}" max="${s.max}" step="${s.step}">
        ${s.help ? `<div class="help">${s.help}</div>` : ''}`;
      el.appendChild(wrap);
      const inp = wrap.querySelector('input'), out = wrap.querySelector('output');
      const dec = s.step < 1 ? (s.step < 0.1 ? 2 : 1) : 0;
      // trim: drop trailing zeros (25 °/s, 32.5 °/s, 1.95 m/s², 6.5 °) on the half-step preset sliders (D-91)
      const num = v => s.trim ? String(+v.toFixed(dec)) : v.toFixed(dec);
      const show = () => { out.textContent = s.fmt ? s.fmt(+S[s.k]) : num(+S[s.k]) + (s.unit ? ' ' + s.unit : ''); };
      inp.value = S[s.k]; show();
      inp.addEventListener('input', () => {
        S[s.k] = +inp.value; show(); if (s.k === 'volume') Snd.setVolume(S.volume); save();
        if (SENS_KEYS.includes(s.k)) $('sensitivity').value = sensitivityFor(S);   // Custom while sliding (D-91)
      });
      inp.addEventListener('change', () => syncSliders(s.k));
    }
  }
  $('hand').value = S.hand;
  $('sensitivity').value = sensitivityFor(S);
  $('axisMode').value = S.axisMode;
  ['flipH', 'flipV', 'rule180'].forEach(k => { $(k).checked = !!S[k]; });
  $('debugChk').checked = !!S.debug;
  $('shotFlashChk').checked = TT.shotFlash;
  updateRecUi();
}
let axisZero = { h: 0, v: 0 };
function bindSettings() {
  $('hand').addEventListener('change', e => { S.hand = e.target.value; save(); layout(); });
  $('sensitivity').addEventListener('change', e => applySensitivity(e.target.value));
  $('axisMode').addEventListener('change', e => { S.axisMode = e.target.value; save(); });
  ['flipH', 'flipV', 'rule180'].forEach(k => $(k).addEventListener('change', e => { S[k] = e.target.checked; save(); renderStats(); }));
  $('debugChk').addEventListener('change', e => { S.debug = e.target.checked; save(); layout(); });
  $('shotFlashChk').addEventListener('change', e => setShotFlash(e.target.checked));
  onTap($('axisZero'), () => { axisZero = { h: TT.engine.state.aimH, v: TT.engine.state.aimV }; });
  onTap($('resetStats'), () => { TT.engine.resetStats(); TT.sessionT0 = TT.running ? now() : 0; renderStats(); drawTarget(TT.engine.state); });
  onTap($('resetDefaults'), () => {
    Object.assign(S, TDT.DEFAULTS); clearSaved(); setShotFlash(true);   // the engine, the stats and downrange stay (WQ-065)
    buildSettings(); Snd.setVolume(S.volume); layout(); renderStats();
  });

  $('recLabel').innerHTML = DRILLS.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
  const showHint = () => { $('recHint').textContent = (DRILLS.find(d => d.id === $('recLabel').value) || {}).hint || ''; };
  $('recLabel').addEventListener('change', showHint); showHint();
  onTap($('recStart'), async tap => {
    if (!TT.running) await start(tap);
    if (!TT.running) { closeSettings(); $('startOv').classList.add('show'); return; }   // Start asked for one finger
    startRecording();
    closeSettings();
  });
  onTap($('recSave'), () => saveRecording(TT.lastRec));
  onTap($('recPill'), () => stopRecording(true));
}
function renderLive() {
  const s = TT.engine.state;
  TT.renderMotionSection();
  const rotOk = TDT.rotationFresh(TT.lastRotT, now()), est = axisMismatch();
  $('axisNotice').hidden = !est;
  if (est) $('axisNotice').textContent = `This phone's motion data fits another axis order (${est}) better than the mapping in use, so the 180 rule `
    + 'may miss a turn. The mapping is not changed by itself. Tell your instructor.';
  $('liveSensors').textContent = s.motionEvents
    ? `now: rotation ${rotOk ? s.rotEMA.toFixed(1) + ' °/s' : 'no data'} · linear ${s.linEMA.toFixed(2)} m/s²`
    : 'no motion data yet (start the trainer first; needs HTTPS and, on iPhone, permission)';
  $('live180').textContent = !s.refSet ? 'downrange not set — 180 check off'
    : !rotOk ? 'muzzle direction unknown — no motion data'
    : `muzzle ${s.dev180.toFixed(0)}° from downrange`;
}
function drawAxis() {
  const cv = $('axisCanvas'), W = Math.min(260, cv.parentElement.clientWidth);
  if (parseFloat(cv.style.width) !== W) sizeCanvas(cv, W);
  const ctx = cv.getContext('2d'), c = W / 2, R = c - 6, scale = R / 10; // 10° to edge
  ctx.clearRect(0, 0, W, W);
  ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(6, c); ctx.lineTo(W - 6, c); ctx.moveTo(c, 6); ctx.lineTo(c, W - 6); ctx.stroke();
  ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.font = '11px system-ui';
  ctx.fillText('UP', c + 4, 16); ctx.fillText('RIGHT', W - 44, c - 4);
  const s = TT.engine.state;
  let x = (s.aimH - axisZero.h) * scale, y = -(s.aimV - axisZero.v) * scale; const m = Math.hypot(x, y);
  if (m > R) { x *= R / m; y *= R / m; }
  ctx.fillStyle = '#3b82f6'; ctx.beginPath(); ctx.arc(c + x, c + y, 7, 0, Math.PI * 2); ctx.fill();
}
function openSettings(section) {
  Snd.init(); Snd.resume();
  if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission !== 'function') bindMotion();
  if (TT.rec) { stopRecording(false); return; }        // settings can't change mid-recording; reopens at the recorder
  buildSettings();
  $('startOv').classList.remove('show');
  $('settingsOv').classList.add('show');
  TT.renderMotionSection();
  if (section === 'recorder') $('recSection').scrollIntoView({ block: 'start' });
  if (section === 'motion') $('motionSection').scrollIntoView({ block: 'start' });
}
function closeSettings() {
  $('settingsOv').classList.remove('show');
  TT.motionNotice = false; TT.renderMotionSection();      // WQ-050: the notice belongs to this opening only
  save(); layout();
}

function bindSettingsButtons() {
  bindTestSound($('testSoundSettings'));
  onTap($('gear'), openSettings);
  onTap($('doneBtn'), () => { closeSettings(); if (!TT.running) { buildSettings(); $('startOv').classList.add('show'); } });
}

Object.assign(TT, { buildSettings, openSettings, renderLive, drawAxis, closeSettings, bindSettings,
  bindSettingsButtons });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/settings.js'] = '1.0.0';   // written by scripts/stamp.js
