// Finished (#summaryOv): the verdict and the tip of the session, and all its shots on one target.
(TT => {
'use strict';
const { now, $, onTap, go, settled, S, drawTarget, endRecording, openNext, sessionResult, drawVerdict, openDetails, openPicker, pauseGo } = TT;

let res = null;
function showSummary() {
  const v = TT.engine.view(), m = TDT.summarize(v), plotted = v.shots.filter(x => x.motion).length;
  res = sessionResult(m, { ms: TT.sessionT0 ? now() - TT.sessionT0 : 0, alarms: TT.alarms, rule180: S.rule180 });
  const free = TT.drillSel === 'freestyle';
  // The engine keeps the last 200 shots for drawing.
  drawVerdict($('sumVerdict'), { ...res, second: res.alarms, alarm: 'second', soft: res.length + (m.shots > v.shots.length && plotted ? `. The target shows the last ${v.shots.length} shots.` : '') });
  $('sumResume').hidden = !free; $('sumRestart').hidden = free;           // as on Pause: there is nothing to resume in a timed drill
  $('sumTarget').hidden = !plotted;
  go('summary'); $('summaryOv').scrollTop = 0;
  if (plotted) drawTarget(v, $('sumTarget'), innerWidth < 700 && innerWidth > innerHeight ? 140 : 156);
}

/** Finish on Pause and on the drill results. It also ends a recording. */
function finish() {
  endRecording('It ended when you tapped Finish. Tap Save last recording.');
  showSummary();
}

function bindSummary() {
  onTap($('sumDetails'), () => openDetails('This session', res.rows));
  onTap($('sumChange'), settled(openPicker));          // Finish can lie under each of them
  onTap($('sumNext'), settled(openNext));
  onTap($('sumRestart'), settled(pauseGo));
  onTap($('sumResume'), settled(pauseGo));
}

Object.assign(TT, { finish, bindSummary });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/summary.js'] = '1.0.0';   // written by scripts/stamp.js
