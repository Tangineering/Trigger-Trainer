// Turns motion events, touches and the mouse into engine inputs, and holds a short upright moment back.
(TT => {
'use strict';
const { now, isUi, isUiTouch, logRow } = TT;

function screenAngle() {
  const a = (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle
          : (typeof window.orientation === 'number' ? window.orientation : 90);
  return ((a % 360) + 360) % 360;
}
const isPortrait = () => innerHeight > innerWidth;
// D-60: a phone swung hard can report portrait for 1.5-4 s. Pause only once portrait has lasted this long;
// until then the engine keeps running on the last landscape screen angle (D-68) and on the last landscape touches that are still down (D-189).
const PORTRAIT_HOLD_MS = 3000;
// The hold is for a phone that was sideways: with no landscape frame since Start, portrait counts at once (WQ-063).
TT.portraitT0 = null; TT.portraitHeld = false;          // first portrait frame time; true once the hold expired
TT.landSeen = false;                                 // a landscape frame has been seen since Start
let landAngle = null;                                // last landscape screen angle
const portraitPending = () => isPortrait() && !TT.portraitHeld;

/* ======================= inputs ======================= */
function onMotion(e) {
  let angle = screenAngle();
  if (!isPortrait()) landAngle = angle;
  else if (portraitPending() && landAngle !== null) angle = landAngle;
  const t = now();
  const m = TDT.fromDeviceMotion(e, t, angle);
  // Page state for the no-motion check (WQ-045, D-123 e; WQ-062), not an engine input. Only a sample with rotation rates
  // counts: Chrome with no sensor sends one all-null event, and a phone with no gyroscope sends null rates for ever.
  if (TDT.hasRotation(m)) { TT.lastRotT = t; TT.motionPauseArmed = true; }   // WQ-050: re-arm
  else if (m.gx != null || m.ax != null) TT.lastAccelOnlyT = t;
  TT.engine.motion(m);
  logRow(TDT.packMotion(m));
}
let curTouches = [], mousePt = null, mouseDown = false;
TT.fed = { list: [], vw: innerWidth, vh: innerHeight };   // what the engine was given last: never portrait coordinates
function feedTouches() {
  const list = mousePt ? curTouches.concat([mousePt]) : curTouches;
  if (!isPortrait()) TT.fed = { list, vw: innerWidth, vh: innerHeight };
  // Upright, for a moment or for longer: only lifts count, and each finger for itself. A finger that touches the grip must not
  // stand in for the one that has left the frame (D-189). A place on the upright screen means nothing for the zones, and the
  // engine goes on with this list when the phone turns back, before any new touch event (the frame strip would read as the
  // trigger). A finger put down upright counts from the first touch event in landscape.
  else TT.fed = { ...TT.fed, list: TT.fed.list.filter(p => list.some(q => q.id === p.id)) };
  applyTouches(TT.fed);
}
function applyTouches({ list, vw, vh }) {
  const t = now();
  TT.engine.touches(t, list, vw, vh);
  logRow(TDT.packTouches(t, list, vw, vh));
}
function onTouch(e) {
  if (isUi(e.target) || Array.from(e.changedTouches).every(isUiTouch)) return;
  e.preventDefault();
  curTouches = Array.from(e.touches).filter(tc => !isUiTouch(tc)).map(TDT.fromTouch);
  feedTouches();
}
// Mouse fallback so the page can be demonstrated on a laptop (no motion sensors there).
function onMouse(e) {
  if (e.type === 'mouseup') {                       // before the UI check: a release over a button also lifts the finger (WQ-065)
    if (mouseDown) { mouseDown = false; mousePt = null; feedTouches(); }
    return;
  }
  if (isUi(e.target)) return;
  if (e.type === 'mousedown') mouseDown = true;
  if (!mouseDown) return;
  mousePt = { id: 'mouse', cx: TDT.r2(e.clientX), cy: TDT.r2(e.clientY), rx: 0, ry: 0 };
  feedTouches();
}
let motionBound = false;
function bindMotion() { if (!motionBound) { window.addEventListener('devicemotion', onMotion); motionBound = true; } }

function bindInput() {
  document.addEventListener('touchstart', onTouch, { passive: false });
  document.addEventListener('touchmove', onTouch, { passive: false });
  document.addEventListener('touchend', onTouch, { passive: false });
  document.addEventListener('touchcancel', onTouch, { passive: false });
  document.addEventListener('mousedown', onMouse);
  document.addEventListener('mousemove', onMouse);
  document.addEventListener('mouseup', onMouse);
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('contextmenu', e => e.preventDefault());
}

Object.assign(TT, { applyTouches, isPortrait, PORTRAIT_HOLD_MS, screenAngle, bindMotion, bindInput });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/input.js'] = '1.0.0';   // written by scripts/stamp.js
