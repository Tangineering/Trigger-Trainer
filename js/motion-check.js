// Notices that rotation data is missing and stops the training then.
(TT => {
'use strict';
const { $, S, stopRecording, isPortrait } = TT;

/* No-motion banner (WQ-045, D-123; needs rotation data since WQ-062, D-151). While it is open the trainer is a demo: the
   pill never reads SAFE (render). Page clock only (now()), never fed to the engine and never logged. The wait
   restarts whenever the page becomes running, visible and landscape again (watchT0), so a return from the background
   or from portrait gets a fresh wait instead of a flash of the banner before the first new sample. */
const NO_MOTION_START_MS = 2000, NO_MOTION_GAP_MS = 5000;
let watchT0 = null; TT.lastRotT = null; TT.lastAccelOnlyT = null; TT.motionBannerOpen = false;
/* Stale motion pauses the trainer (WQ-050, D-134): when the banner is up and nothing else is on screen, Settings opens at
   its Motion data section, which pauses and disarms the engine through the settingsOpen path (a recording is stopped
   first). Armed once per no-motion episode: after the user closes Settings with motion still absent it stays closed
   until a sample has arrived (onMotion re-arms) and the data has gone stale again, so a laptop demo keeps working. */
TT.motionPauseArmed = true; TT.motionNotice = false;   // motionNotice: Settings was opened by this path and is still open
function updateMotionBanner(t) {
  const watch = TT.running && document.visibilityState === 'visible' && !isPortrait();
  if (!watch) watchT0 = null;
  else if (watchT0 === null) watchT0 = t;
  let open = false;
  if (watch) {
    const seenThisRun = TT.lastRotT !== null && TT.lastRotT >= TT.startedAt;
    const since = Math.max(watchT0, seenThisRun ? TT.lastRotT : -Infinity);
    open = t - since > (seenThisRun ? NO_MOTION_GAP_MS : NO_MOTION_START_MS);
  }
  if (open !== TT.motionBannerOpen) {
    TT.motionBannerOpen = open;
    if (open) { $('motionHead').textContent = TT.motionHeadText(); $('motionFix').textContent = ' ' + TT.motionFixText(); }
    $('motionBanner').classList.toggle('show', open);
  }
  if (TT.motionBannerOpen && TT.motionPauseArmed && !TT.overlayOpen()) {   // WQ-050 (D-134)
    TT.motionPauseArmed = false;
    TT.motionNotice = true;
    if (TT.rec) stopRecording(false);                  // the recording ends here; Settings then opens at Motion data
    TT.openSettings('motion');
    TT.setEnginePaused(true, t);                       // now, not at the next frame
  }
}
const axisMismatch = () => TDT.axisMismatch(TT.engine.state.axisEst, S.axisMode);

Object.assign(TT, { updateMotionBanner, axisMismatch });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/motion-check.js'] = '1.0.0';   // written by scripts/stamp.js
