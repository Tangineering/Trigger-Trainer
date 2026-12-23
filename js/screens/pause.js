// Pause (#pauseOv): everything that a student can do between two runs.
(TT => {
'use strict';
const { $, onTap, now, open, icon, drillMode, DRILL_MODES, train, beginDrillRun, nextStudent } = TT;

const freestyle = () => TT.drillSel === 'freestyle';
function openPause() {
  const free = freestyle();
  $('pauseOv').classList.toggle('timed', !free);
  $('pauseRestart').innerHTML = icon('restart', free ? 26 : 44) + `<span>Restart${free ? '<small>Shots back to 0</small>' : ''}</span>`;
  $('pauseRestart').className = free ? 'btn' : 'btn go';
  $('pauseResume').hidden = !free;
  renderPause();
  open('pause'); $('pauseOv').scrollTop = 0;
}
/** In each frame: motion data can stop and come back while the menu is open, a recording can end, and Settings can reset the shots. */
function renderPause() {
  const m = drillMode(TT.drillSel), n = TT.engine.view().tally.shots, info = `${DRILL_MODES.indexOf(m) + 1} ${m.name}, ${n} ${n === 1 ? 'shot' : 'shots'}${TT.rec ? ', recording' : ''}`;
  if ($('pauseInfo').textContent !== info) $('pauseInfo').textContent = info;
  if ($('pauseFix').hidden === TT.motionBannerOpen) $('pauseFix').hidden = !TT.motionBannerOpen;
}

/** Restart: a new run of the drill, which keeps the shots of the session; in Freestyle the count starts again. Downrange stays. */
function restart() {
  if (freestyle()) { TT.engine.resetStats(); TT.sessionT0 = now(); }
  train(); beginDrillRun(now());
}
/** The green button, and Back. A pause cancels the run of a drill, so there is nothing to resume there. */
function pauseGo() { if (freestyle()) train(); else restart(); }

function bindPause() {
  onTap($('pauseBtn'), openPause);
  onTap($('pauseResume'), pauseGo);
  onTap($('pauseRestart'), restart);
  onTap($('pauseChange'), TT.openPicker);
  onTap($('pauseFinish'), TT.finish);
  onTap($('pauseNext'), nextStudent);
  onTap($('pauseHow'), TT.openTutorial);
  onTap($('pauseSettings'), () => TT.openSettings());
  onTap($('pauseFix'), () => TT.openMotionHelp());
}

Object.assign(TT, { openPause, renderPause, pauseGo, bindPause });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/pause.js'] = '1.0.0';   // written by scripts/stamp.js
