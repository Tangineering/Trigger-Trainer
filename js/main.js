// The start of the page: loads the settings, connects the parts and starts the frame loop. The last script of index.html
// calls TT.main() when all files are here.
(TT => {
'use strict';
const { $, bindTaps, loadSettings, Snd, loadDrillChoice, bindInput, axisMismatch, layout, renderStats, newEngine,
  tick, bindSession, renderVersionLine, renderDrillBtn, bindStart, bindPicker, bindSettings, buildSettings,
  bindSettingsButtons, bindProblems, bindResults, bindSummary, bindTutorial } = TT;

TT.main = () => {
  loadSettings(); loadDrillChoice();
  bindTaps(); bindInput(); bindSession();
  bindStart(); bindProblems(); bindSettingsButtons(); bindTutorial(); bindSummary(); bindPicker(); bindResults();

  renderVersionLine();
  newEngine(); bindSettings(); buildSettings(); renderDrillBtn(); layout(); renderStats();
  requestAnimationFrame(tick);
  // Test hooks (read-only).
  window.__tdt = () => {
    const s = TT.engine.state;
    return { running: TT.running, armed: s.armed, onRest: s.onRest, alarmActive: s.alarmActive, violations: s.violations,
      shots: s.shots.length, lastGrade: s.shots.length ? s.shots[s.shots.length - 1].grade : null,
      trig: s.trig ? { pull: s.trig.pull, fired: s.trig.fired } : null, ignored: s.ignored.size, restContact: s.restContact, rotEMA: s.rotEMA, aimH: s.aimH, aimV: s.aimV,
      recording: !!TT.rec, motionSeen: TT.lastRotT !== null, motionBannerOpen: TT.motionBannerOpen, axisMismatch: axisMismatch(),
      motionPaused: TT.motionNotice && TT.motionBannerOpen && $('settingsOv').classList.contains('show'), alarmSound: Snd.alarm ? Snd.alarm.kind : null, soundOff: TT.soundOff, paused: TT.enginePaused, portraitHeld: TT.portraitHeld, refSet: s.refSet, alarmReason: s.alarmReason, dev180: s.dev180, devOff: s.devOff, breaks180: s.breaks180, inPress: s.inPress, axisEst: s.axisEst ? Object.assign({}, s.axisEst) : null,
      summary: TDT.summarize(s), summaryOpen: $('summaryOv').classList.contains('show'),
      drill: s.drill ? { id: s.drill.id, phase: s.drill.phase, shots: s.drill.shots.length, early: s.drill.early,
                         rep: s.drill.rep, repsDone: s.drill.reps.length, curShots: s.drill.cur ? s.drill.cur.shots.length : 0,
                         cuePending: s.drill.cueDueAt != null, dueSet: s.drill.dueAt != null, freeOnTrigger: !!s.drillFree,
                         nextBeepIn: s.drill.phase === 'standby' && s.drill.dueAt != null && s.lastTickT != null ? s.drill.dueAt - s.lastTickT : null,
                         result: s.drill.result ? JSON.parse(JSON.stringify(s.drill.result)) : null } : null,
      drillRuns: s.drillRuns.length, drillSel: TT.drillSel, drillResOpen: $('drillResOv').classList.contains('show'),
      pickerOpen: $('drillOv').classList.contains('show'), shotFlash: TT.shotFlash,
      tutorialOpen: $('tutorialOv').classList.contains('show'), tutorialStep: TT.tutStep || null };
  };
  $('startBtn').disabled = false;
  PageLoad.ready();
};
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/main.js'] = '1.0.0';   // written by scripts/stamp.js
