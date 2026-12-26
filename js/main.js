// The start of the page: loads the settings, connects the parts and starts the frame loop. The last script of index.html
// calls TT.main() when all files are here.
(TT => {
'use strict';
const { $, bindTaps, go, bindRouter, loadSettings, Snd, loadDrillChoice, bindInput, axisMismatch, layout, commandNow, newEngine,
  tick, bindSession, renderVersionLine, renderStart, bindStart, bindAbout, bindPicker, bindPause, bindNext, icon, bindSettings, bindAdvanced, buildSettings,
  bindProblems, bindDetails, bindResults, bindSummary, bindTutorial } = TT;

TT.main = () => {
  loadSettings(); loadDrillChoice();
  bindTaps(); bindInput(); bindSession(); bindRouter();
  document.querySelectorAll('[data-icon]').forEach(e => e.insertAdjacentHTML('afterbegin', icon(e.dataset.icon, e.dataset.size)));
  bindStart(); bindAbout(); bindPicker(); bindNext(); bindPause(); bindTutorial(); bindProblems(); bindSettings(); bindAdvanced(); bindDetails(); bindResults(); bindSummary();

  renderVersionLine();
  newEngine(); buildSettings(); renderStart(); layout();
  go('start');
  requestAnimationFrame(tick);
  // Test hooks (read-only).
  window.__tdt = () => {
    const s = TT.engine.view(), d = TT.engine.status(), c = commandNow(TDT.rt(performance.now()));
    return { screen: TT.screen, running: TT.running, armed: s.armed, onRest: s.onRest, alarmActive: s.alarmActive, violations: s.violations,
      shots: s.shots.length, lastGrade: s.shots.length ? s.shots[s.shots.length - 1].grade : null,
      trig: s.onTrigger ? { pull: s.pull, fired: s.fired } : null, ignored: s.ignored, restContact: s.restContact, rotEMA: s.rotEMA, aimH: s.aimH, aimV: s.aimV,
      recording: !!TT.rec, motionSeen: TT.lastRotT !== null, motionBannerOpen: TT.motionBannerOpen, axisMismatch: axisMismatch(),
      motionPaused: TT.motionBannerOpen && TT.screen === 'motion', alarmSound: Snd.alarm ? Snd.alarm.kind : null, soundOff: TT.soundOff, paused: TT.enginePaused, portraitHeld: TT.portraitHeld, refSet: s.refSet, alarmReason: s.alarmReason, dev180: s.dev180, devOff: s.devOff, breaks180: s.breaks180, inPress: s.inPress, axisEst: s.axisEst ? Object.assign({}, s.axisEst) : null,
      command: c.text, tone: c.tone, info: c.info, button: c.button,    // of this moment; the screen may show the one before for SHOW_MS
      summary: TDT.summarize(s), summaryOpen: TT.screen === 'summary',
      drill: d ? { id: d.drill, phase: d.phase, shots: d.reps > 1 ? 0 : d.shots, early: d.early,
                   rep: d.phase === 'standby' ? d.rep - 1 : d.rep, repsDone: d.repsDone, curShots: d.reps > 1 ? d.shots : 0,
                   cuePending: d.step === 'keep', dueSet: d.step !== 'place', freeOnTrigger: s.drillFree,
                   nextBeepIn: d.beepAt != null && s.tickT != null ? d.beepAt - s.tickT : null,
                   result: d.result ? JSON.parse(JSON.stringify(d.result)) : null } : null,
      drillRuns: s.drillRuns.length, drillSel: TT.drillSel, drillResOpen: TT.screen === 'results',
      pickerOpen: TT.screen === 'picker', shotFlash: TT.shotFlash,
      tutorialOpen: TT.screen === 'tutorial', tutorialStep: TT.tutStep || null };
  };
  $('startBtn').disabled = false;
  PageLoad.ready();
};
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/main.js'] = '1.1.0';   // written by scripts/stamp.js
