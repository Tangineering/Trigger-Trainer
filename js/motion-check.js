// Notices that rotation data is missing and stops the training then.
(TT => {
'use strict';
const { S, isPortrait } = TT;

/* No motion data (WQ-045, D-123; needs rotation data since WQ-062, D-151). While motionBannerOpen is true the trainer is a
   demo: no command is green, and the button under the muzzle leads to the page with the steps (#motionOv, js/screens/problems.js).
   Page clock only (now()), never fed to the engine and never logged. The wait restarts whenever the page becomes running,
   visible and landscape again (watchT0), so a return from the background or from portrait gets a fresh wait instead of a
   flash of the notice before the first new sample. After a refusal there is nothing to wait for (D-175). */
const NO_MOTION_START_MS = 2000, NO_MOTION_GAP_MS = 5000;
let watchT0 = null; TT.lastRotT = null; TT.lastAccelOnlyT = null; TT.motionBannerOpen = false;
TT.motionDenied = false;                             // the answer to the last request for motion access was a refusal
const motionSeenThisRun = () => TT.lastRotT !== null && TT.lastRotT >= TT.startedAt;
/* Stale motion pauses the trainer (WQ-050, D-134): when the trainer becomes a demo and nothing else is on screen, the page with
   the steps opens, on which the engine is paused (router.js). Armed once per no-motion episode: after Go on without alarms it
   stays closed until a sample has arrived (onMotion re-arms) and the data has gone stale again, so a laptop demo keeps working. */
TT.motionPauseArmed = true;
function updateMotionBanner(t) {
  const watch = TT.running && document.visibilityState === 'visible' && !isPortrait(), seen = motionSeenThisRun();
  if (!watch) watchT0 = null;
  else if (watchT0 === null) watchT0 = t;
  // startedAt too: Next student starts again without a frame in which nothing runs.
  let open = TT.running && TT.motionDenied && !seen;
  if (watch && !open) open = t - Math.max(watchT0, TT.startedAt, seen ? TT.lastRotT : -Infinity) > (seen ? NO_MOTION_GAP_MS : NO_MOTION_START_MS);
  TT.motionBannerOpen = open;
  if (open && TT.motionPauseArmed && TT.screen === 'trainer') {   // WQ-050 (D-134)
    TT.openMotionHelp(true);
    TT.setEnginePaused(true, t);                       // now, not at the next frame
  }
}
const axisMismatch = () => TDT.axisMismatch(TT.engine.view().axisEst, S.axisMode);

Object.assign(TT, { updateMotionBanner, motionSeenThisRun, axisMismatch });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/motion-check.js'] = '1.0.0';   // written by scripts/stamp.js
