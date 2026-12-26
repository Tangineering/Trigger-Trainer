// Advanced (#advancedOv): the settings for the instructor, the checks of the sensors and the recorder. One panel shows at a time.
(TT => {
'use strict';
const { $, onTap, now, sizeCanvas, open, S, save, clearSaved, setShotFlash, Snd, updateRecUi, DRILLS, startRecording, saveRecording,
  stopRecording, axisMismatch, layout, start, train, resetStats, buildSettings, prepareSettings, closeSettings, showChoice, bindChoice } = TT;

const SUB = { recording: 'Nothing is sent. You choose where the file goes.' }, SUB_ALL = 'For instructors. The defaults work for most classes.';
let tab = 'alarm', tips = null;
/** Shows one panel. Its last line is again the text of index.html, not the help of the slider that was used before. */
function showTab(name) {
  tab = name;
  $('advTabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
  document.querySelectorAll('#advanced > [data-panel]').forEach(p => { p.hidden = p.dataset.panel !== tab; });
  $('advSub').textContent = SUB[tab] || SUB_ALL;
  tips.forEach((html, el) => { el.innerHTML = html; el.style.minHeight = ''; });
  resetNote(''); askRestore(true);
  renderAdvanced();
}
function openAdvanced(name) {
  prepareSettings(); showTab(name);
  open('advanced'); $('advancedOv').scrollTop = 0;
}
/** After a recording: to its result, not back to the trainer. Done then leads to the screen on which it ended. */
const openRecorder = () => openAdvanced('recording');

const flip = (id, name) => { $(id).textContent = `${name}: ${S[id] ? 'on' : 'off'}`; $(id).setAttribute('aria-pressed', !!S[id]); };
function showAdvanced() {
  showChoice('setRule180', S.rule180 ? 'on' : 'off'); showChoice('setAxisMode', S.axisMode); showChoice('setDebug', S.debug ? 'on' : 'off');
  flip('flipV', 'Flip up/down'); flip('flipH', 'Flip left/right');
  updateRecUi();
}
const resetNote = done => { $('resetStats').textContent = done || 'Set shots and target to 0'; };
/** The question before Restore defaults, or the answer after it. */
function askRestore(ask) {
  $('restoreAsk').textContent = ask ? 'Restore all defaults?' : 'Defaults restored';
  $('restoreText').hidden = $('resetDefaults').hidden = !ask;
}
function restoreDefaults() {
  Object.assign(S, TDT.DEFAULTS); clearSaved(); setShotFlash(true);   // the engine, the stats and downrange stay (WQ-065)
  buildSettings(); Snd.setVolume(S.volume); layout();
  askRestore(false); $('restoreAsk').focus({ preventScroll: true });  // the button that had it has gone; a screen reader reads the answer
}

/* ======================= live values, in each frame ======================= */
let axisZero = { h: 0, v: 0 };
function renderAdvanced() {
  const s = TT.engine.view(), rotOk = TDT.rotationFresh(TT.lastRotT, now());
  if (tab === 'sensors') {
    const est = axisMismatch();
    $('axisNotice').hidden = !est; $('tipSensors').hidden = !!est;
    if (est) $('axisNotice').textContent = `This phone fits another axis order better (${est}). The 180 rule may miss a turn. The order does not change by itself.`;
    $('liveSensors').textContent = !s.motionEvents ? 'No motion data. Tap Start first.'
      : `${rotOk ? s.rotEMA.toFixed(1) + ' °/s' : 'No rotation data'}, ${s.linEMA.toFixed(2)} m/s²`;
  }
  if (tab === 'rule180') $('live180').textContent = !s.refSet ? 'Downrange is not set' : !rotOk ? 'No motion data' : `Muzzle ${s.muzzleDeg.toFixed(0)}° from downrange`;
  if (tab === 'axis') drawAxis(s);
}
function drawAxis(s) {
  const cv = $('axisCanvas'), W = 132;
  if (parseFloat(cv.style.width) !== W) sizeCanvas(cv, W);
  const ctx = cv.getContext('2d'), c = W / 2, R = c - 4, scale = R / 10; // 10° to edge
  ctx.clearRect(0, 0, W, W);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(4, c); ctx.lineTo(W - 4, c); ctx.moveTo(c, 4); ctx.lineTo(c, W - 4); ctx.stroke();
  ctx.beginPath(); ctx.arc(c, c, R, 0, Math.PI * 2); ctx.stroke();
  let x = (s.aimH - axisZero.h) * scale, y = -(s.aimV - axisZero.v) * scale; const m = Math.hypot(x, y);
  if (m > R) { x *= R / m; y *= R / m; }
  ctx.fillStyle = '#f5a524'; ctx.beginPath(); ctx.arc(c + x, c + y, 9, 0, Math.PI * 2); ctx.fill();
}

function bindAdvanced() {
  tips = new Map([...document.querySelectorAll('#tipAlarm, #tipTrigger, #tip180, #tipBeep')].map(e => [e, e.innerHTML]));
  onTap($('advDone'), closeSettings);
  $('advTabs').querySelectorAll('button').forEach(b => onTap(b, () => { if (b.dataset.tab !== tab) showTab(b.dataset.tab); }));
  bindChoice('setRule180', v => { S.rule180 = v === 'on'; save(); });
  bindChoice('setAxisMode', v => { S.axisMode = v; save(); });
  bindChoice('setDebug', v => { S.debug = v === 'on'; save(); });        // closeSettings() draws the trainer again
  const turn = k => { S[k] = !S[k]; save(); showAdvanced(); };
  onTap($('flipV'), () => turn('flipV')); onTap($('flipH'), () => turn('flipH'));
  onTap($('axisZero'), () => { axisZero = { h: TT.engine.view().aimH, v: TT.engine.view().aimV }; });
  onTap($('resetStats'), () => { resetStats(); resetNote('Shots are 0'); });
  onTap($('resetDefaults'), restoreDefaults);

  $('recLabel').innerHTML = DRILLS.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
  const showHint = () => { $('recHint').textContent = (DRILLS.find(d => d.id === $('recLabel').value) || {}).hint || ''; };
  // The text about the last recording has the same place as the hint. The choice of a drill brings the hint back.
  $('recLabel').addEventListener('change', () => { showHint(); $('recHint').hidden = false; $('recInfo').hidden = true; }); showHint();
  onTap($('recStart'), async tap => {
    if (!TT.running) await start(tap);
    save(); layout();
    if (!TT.running || TT.screen === 'motion') return; // Start asked for one finger, or motion access is refused
    startRecording(); train();
  });
  onTap($('recSave'), () => saveRecording(TT.lastRec));
  onTap($('recPill'), () => stopRecording(true));
}

Object.assign(TT, { openAdvanced, openRecorder, showAdvanced, renderAdvanced, bindAdvanced });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/advanced.js'] = '1.1.0';   // written by scripts/stamp.js
