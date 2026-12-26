// The screens: which one shows, whether the engine runs on it, and where Back leads. Only go() shows or hides a screen.
// To add a screen: its dialog in index.html, its row here, its files in js/screens/ and css/, its bind call in js/main.js.
(TT => {
'use strict';
const { $, now } = TT;

/* ======================= screen table ======================= */
// el      the element. While another screen shows, it is inert: no focus, no tap, not read by a screen reader.
// engine  true: the engine runs while this screen shows. On every other screen it is paused (setEnginePaused in tick()).
// back    what Escape and the Back key or gesture of Android do: the same function as the button that leaves the screen.
//         null: the page does not take Back, so it leaves the page as usual.
// keep    true: when the user returns, the control that had the focus gets it again. Other screens take the focus themselves.
const SCREENS = {
  start:    { el: 'startOv',    back: null, keep: true },
  about:    { el: 'aboutOv',    back: () => go('start') },
  picker:   { el: 'drillOv',    back: () => close() },
  drill:    { el: 'drillPageOv', back: () => go('picker') },
  tutorial: { el: 'tutorialOv', back: () => TT.closeTutorial() },
  trainer:  { el: 'stage',      back: () => TT.openPause(), keep: true, engine: true },
  rotate:   { el: 'rotateOv',   back: () => TT.leaveToStart() },      // tick() changes between trainer and rotate
  motion:   { el: 'motionOv',   back: () => TT.motionBack() },
  pause:    { el: 'pauseOv',    back: () => TT.pauseGo() },
  next:     { el: 'nextOv',     back: () => close() },
  settings: { el: 'settingsOv', back: () => TT.closeSettings() },
  advanced: { el: 'advancedOv', back: () => TT.closeSettings() },
  results:  { el: 'drillResOv', back: () => TT.drillAgain() },
  summary:  { el: 'summaryOv',  back: () => TT.pauseGo() },
  details:  { el: 'detailsOv',  back: () => close() },
};
TT.screen = null;                                    // the name of the screen that shows
const focused = {};                                  // screen -> the control that had the focus when it was left

function go(name) {
  const from = TT.screen;
  if (name === from) return;
  if (from && SCREENS[from].keep) focused[from] = $(SCREENS[from].el).contains(document.activeElement) ? document.activeElement : null;
  TT.screen = name; if (from) guardTaps();             // at load no tap has opened the start screen
  for (const [n, s] of Object.entries(SCREENS)) {
    $(s.el).classList.toggle('show', n === name);
    $(s.el).inert = n !== name;
  }
  const target = SCREENS[name].keep ? focused[name] : $(SCREENS[name].el);
  if (from && target) target.focus({ preventScroll: true });       // not at load: nobody has done anything yet
  watchBack();
}
const opener = {};                                   // screen -> the screen that it was opened from
/** Opens a screen that more than one screen leads to; close() returns to the one that it was opened from. */
function open(name) { if (name !== TT.screen) opener[name] = TT.screen; go(name); }
function close() { go(opener[TT.screen]); }
const engineRuns = () => !!SCREENS[TT.screen].engine && document.visibilityState === 'visible';

/* ======================= the second tap of a double tap ======================= */
// A new screen comes under the finger that has tapped. In its first moment a button bound with settled() and a link take no tap, so
// that the second tap of a double tap starts, clears, sets or opens nothing (D-183, D-190). A keyboard and a screen reader never tap twice by accident.
const TAP_GUARD_MS = 500;
let guardT = -Infinity;
/** Starts that moment. go() does it; a screen calls it when its buttons have moved. */
const guardTaps = () => { guardT = now(); };
const tapGuarded = tap => !(tap && tap.keyboard) && now() - guardT < TAP_GUARD_MS;
const settled = fn => tap => { if (!tapGuarded(tap)) fn(tap); };

/* ======================= Back ======================= */
// CloseWatcher is how Chrome on Android gives Back to a page. The page adds no entry to the history (D-167): on an iPhone an
// entry could switch on the swipe from the screen edge, where the hand holds the phone. In full screen, Chrome is expected to
// use the first Back to leave full screen (not checked on a phone). A browser without CloseWatcher leaves the page, as before.
let watcher = null;
function watchBack() {
  const wanted = !!SCREENS[TT.screen].back;
  if (!wanted && watcher) { watcher.destroy(); watcher = null; }
  if (!wanted || watcher || typeof CloseWatcher === 'undefined') return;
  try { watcher = new CloseWatcher(); } catch (e) { return; }
  watcher.onclose = () => { watcher = null; goBack(); watchBack(); };    // each one serves a single Back
}
// The Back that leaves full screen has opened Pause already (js/session.js); it must not close it again.
function goBack() { const b = SCREENS[TT.screen].back; if (b && now() - TT.fullLeftT > 400) b(); }
function bindRouter() {
  // A link of the new screen can lie there too: the second tap must not open another site (D-190).
  document.addEventListener('click', e => { if (e.detail && tapGuarded() && e.target.closest('a[href]')) e.preventDefault(); }, true);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !SCREENS[TT.screen].back) return;
    e.preventDefault();                                // Chrome would also close the watcher
    if (!e.repeat) goBack();
  });
}

Object.assign(TT, { go, open, close, engineRuns, guardTaps, tapGuarded, settled, bindRouter });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/router.js'] = '1.1.0';   // written by scripts/stamp.js
