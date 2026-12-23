// The screens: which one shows, whether the engine runs on it, and where Back leads. Only go() shows or hides a screen.
// To add a screen: its dialog in index.html, its row here, its files in js/screens/ and css/, its bind call in js/main.js.
(TT => {
'use strict';
const { $ } = TT;

/* ======================= screen table ======================= */
// el      the element. While another screen shows, it is inert: no focus, no tap, not read by a screen reader.
// engine  true: the engine runs while this screen shows. On every other screen it is paused (setEnginePaused in tick()).
// back    what Escape and the Back key or gesture of Android do: the same function as the button that leaves the screen.
//         null: the page does not take Back, so it leaves the page as usual.
// over    a screen that stays visible under this one, inert and in its place; this one covers it (z-index in its style sheet).
// keep    true: when the user returns, the control that had the focus gets it again. Other screens take the focus themselves.
const SCREENS = {
  start:    { el: 'startOv',    back: null, keep: true },
  picker:   { el: 'drillOv',    back: () => TT.closePicker(), over: 'start' },
  tutorial: { el: 'tutorialOv', back: () => TT.closeTutorial(), over: 'start' },
  trainer:  { el: 'stage',      back: () => TT.openSettings(), keep: true, engine: true },
  rotate:   { el: 'rotateOv',   back: () => TT.leaveToStart() },      // tick() changes between trainer and rotate
  settings: { el: 'settingsOv', back: () => TT.resume() },
  results:  { el: 'drillResOv', back: () => TT.drillAgain() },
  summary:  { el: 'summaryOv',  back: () => TT.home() },
};
TT.screen = null;                                    // the name of the screen that shows
const focused = {};                                  // screen -> the control that had the focus when it was left

function go(name) {
  const from = TT.screen;
  if (name === from) return;
  if (from && SCREENS[from].keep) focused[from] = $(SCREENS[from].el).contains(document.activeElement) ? document.activeElement : null;
  TT.screen = name;
  for (const [n, s] of Object.entries(SCREENS)) {
    $(s.el).classList.toggle('show', n === name || n === SCREENS[name].over);
    $(s.el).inert = n !== name;
  }
  const target = SCREENS[name].keep ? focused[name] : $(SCREENS[name].el);
  if (from && target) target.focus({ preventScroll: true });       // not at load: nobody has done anything yet
  watchBack();
}
/** The screen to return to: the trainer, or the start screen when no session runs. */
function home() { go(TT.running ? 'trainer' : 'start'); }
const engineRuns = () => !!SCREENS[TT.screen].engine && document.visibilityState === 'visible';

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
function goBack() { const b = SCREENS[TT.screen].back; if (b) b(); }
function bindRouter() {
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !SCREENS[TT.screen].back) return;
    e.preventDefault();                                // Chrome would also close the watcher
    if (!e.repeat) goBack();
  });
}

Object.assign(TT, { go, home, engineRuns, bindRouter });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/router.js'] = '1.0.0';   // written by scripts/stamp.js
