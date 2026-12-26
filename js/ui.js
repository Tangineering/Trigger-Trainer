// What every part of the page uses: elements, the page clock, buttons, small helpers.
//
// How the files in js/ work together (docs/ARCHITECTURE.md, "The page's files"):
// - Each file is one closure. It puts what other files need into the shared namespace TT, in its last line.
// - A file takes the functions and constants of the files above it in index.html by name, in its first line. It calls
//   those of the files below it as TT.name(), because they do not exist yet while it loads.
// - A variable that more than one file uses is a field of TT and is always written TT.name.
// - A file only defines things while it loads. The last script of index.html checks that all files are here and calls
//   TT.main() (js/main.js), which loads the settings and connects everything. A page with a missing or old file does nothing.
(TT => {
'use strict';
// User-agent test only (D-53): Android Chrome also exposes DeviceMotionEvent.requestPermission.
// Used for the recorder's device.ios field and the debug readout; behavior uses feature checks.
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const $ = id => document.getElementById(id);
const stage = $('stage');
const now = () => TDT.rt(performance.now());

/* ======================= buttons (WQ-060) ======================= */
// Every button of the page is bound with onTap(). A browser sends no click for a finger that taps while another finger
// touches the screen (index finger on the frame, grip fingers on the glass), so such a tap is taken from its touchend.
// A tap with one finger, the mouse, the keyboard and a screen reader keep the browser's own click: that is the event
// Safari surely accepts for the motion permission and the sound. fn gets { multi }: true for a tap beside another finger.
// Touch events and not pointer events: a touch stays with the button it started on, and Safari grants nothing on pointerup.
// A finger that only rests on a button beside another finger and is lifted later is not a tap (TAP_MAX_MS).
// hold = { on(): is it a hold button now?, fn } makes the button also react to a finger, or the mouse, that stays on it for
// HOLD_MS. A shorter press is a tap as usual. A hold does nothing when its button has gone meanwhile. The class `holding` on the button lets the style sheet show the progress.
const TAP_SLOP_PX = 15, TAP_CLICK_GUARD_MS = 500, TAP_MAX_MS = 700, HOLD_MS = 700;
const taps = new WeakMap(), presses = new Map();       // button -> its handler; touch id -> the press in progress
function onTap(el, fn, hold = null) {
  const b = { fn, firedAt: 0, hold, timer: null };
  taps.set(el, b);
  el.addEventListener('click', e => {                  // detail is 0 for the keyboard and el.click()
    if (e.detail && Date.now() - b.firedAt < TAP_CLICK_GUARD_MS) return;   // this tap was taken at its touchend, or it was a hold
    fn({ multi: false, keyboard: !e.detail });
  });
  if (!hold) return;
  el.addEventListener('mousedown', e => { if (e.button === 0 && e.isTrusted) startHold(el); });    // after a touch it comes with its mouseup
  ['mouseup', 'mouseleave'].forEach(ev => el.addEventListener(ev, () => endHold(el)));
}
function startHold(el) {
  const b = taps.get(el);
  if (!b.hold || !b.hold.on()) return;
  endHold(el); el.classList.add('holding');
  b.timer = setTimeout(() => { endHold(el); b.held = true; if (el.getClientRects().length && !el.closest('[inert]')) b.hold.fn(); }, HOLD_MS);
}
/** Ends the press of a hold button. The click that follows a complete hold is not a tap. */
function endHold(el) {
  const b = taps.get(el);
  clearTimeout(b.timer); el.classList.remove('holding');
  if (b.held) { b.held = false; b.firedAt = Date.now(); }
}
function dropPress(id) { const p = presses.get(id); if (p) { presses.delete(id); endHold(p.el); } }
const isUi = t => !!(t && t.closest && t.closest('.ui'));
// Ids of the touches that started on a button or an overlay: they never reach the engine, wherever they move and also
// when the button has left the page meanwhile (the drill list is rebuilt on each choice).
const uiTouches = new Set();
const isUiTouch = tc => uiTouches.has(tc.identifier) || isUi(tc.target);
const reducedMotion = () => { try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
function sizeCanvas(cv, css) {
  const dpr = window.devicePixelRatio || 1;
  cv.style.width = css + 'px'; cv.style.height = css + 'px';
  cv.width = Math.round(css * dpr); cv.height = Math.round(css * dpr);
  cv.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
}
const escHtml = v => String(v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

function bindTaps() {
  document.addEventListener('touchstart', e => {
    if (e.touches.length === e.changedTouches.length) { uiTouches.clear(); [...presses.keys()].forEach(dropPress); }   // no older finger is down
    for (const tc of e.changedTouches) {
      if (isUi(tc.target)) uiTouches.add(tc.identifier); else uiTouches.delete(tc.identifier);
      const el = tc.target.closest && tc.target.closest('button');
      if (el && taps.has(el)) {
        presses.set(tc.identifier, { el, x: tc.clientX, y: tc.clientY, t: Date.now(), multi: false });
        taps.get(el).firedAt = 0;                        // a new tap: its click is not the late click of the tap before it
        startHold(el);
      }
    }
    if (e.touches.length > 1) presses.forEach(p => { p.multi = true; });
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', e => {          // a slide is a scroll or a change of mind, not a tap
    for (const tc of e.changedTouches) {
      const p = presses.get(tc.identifier);
      if (p && Math.hypot(tc.clientX - p.x, tc.clientY - p.y) > TAP_SLOP_PX) dropPress(tc.identifier);
    }
  }, { capture: true, passive: true });
  document.addEventListener('touchcancel', e => { for (const tc of e.changedTouches) dropPress(tc.identifier); }, { capture: true, passive: true });
  document.addEventListener('touchend', e => {
    for (const tc of e.changedTouches) {
      const p = presses.get(tc.identifier);
      dropPress(tc.identifier);
      if (!p || !p.multi || p.el.disabled || !p.el.isConnected) continue;
      if (e.cancelable) e.preventDefault();              // no click after it
      if (Date.now() - p.t > TAP_MAX_MS) continue;
      const b = taps.get(p.el);
      if (Date.now() - b.firedAt < TAP_CLICK_GUARD_MS) continue;   // it was a complete hold
      b.firedAt = Date.now();
      b.fn({ multi: true, keyboard: false });
    }
  }, { capture: true, passive: false });
}

Object.assign(TT, { reducedMotion, $, stage, sizeCanvas, onTap, now, isIOS, isUi, isUiTouch, escHtml,
  bindTaps });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/ui.js'] = '1.1.0';   // written by scripts/stamp.js
