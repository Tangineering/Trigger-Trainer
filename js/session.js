// Owns the engine: start and end of a run, engine events, the pause rule, the frame loop.
(TT => {
'use strict';
const { now, $, onTap, go, engineRuns, S, Snd, buzz, logRow, endRecording, REC_MAX_MS, stopRecording, saveNote,
  applyTouches, isPortrait, PORTRAIT_HOLD_MS, bindMotion, updateMotionBanner, openMotionHelp, flash, updateSoundNotice, render,
  buttonNote, layout } = TT;

TT.drillCancelled = false;
TT.engine = null; TT.enginePaused = true;
/** Start a run of the selected drill on the current engine (no-op for Freestyle); the 'r' row makes it replayable. */
function beginDrillRun(t) {
  if (TT.drillSel !== 'freestyle') {
    const seed = (Math.random() * 2 ** 32) >>> 0;
    if (TT.engine.startDrill(t, TT.drillSel, seed)) logRow(['r', t, TT.drillSel, seed]);
  }
  TT.drillCancelled = false;                        // after startDrill: its drillCancel (a run in progress) sets it
}
/** Leaving the trainer for the start screen: the run is dropped ('x' row), a recording ends and is kept, the trainer stops. */
function leaveToStart() {
  const t = now();
  if (TT.engine.status()) { TT.engine.cancelDrill(t); logRow(['x', t]); }   // Freestyle logs no 'x' row
  endRecording('It ended when you left the trainer. Tap Save last recording.');
  TT.running = false;
  TT.buildSettings(); TT.renderDrillBtn(); go('start');
}

function newEngine() {
  TT.engine = TDT.createEngine(S, { onEvent });
  TT.enginePaused = true;
  Snd.stopAlarm();
  applyTouches(TT.fed);                               // a finger that stays down sends nothing until it moves
}
function onEvent(e) {
  if (TT.rec) TT.rec.observed.push(TDT.packEvent(e));
  switch (e.type) {
    case 'armed': case 'ok': Snd.ok(); break;
    case 'alarmStart': Snd.startAlarm(e.reason); buzz(e.reason === '180' ? [600, 150, 600] : [300, 120, 300]); break;
    case 'alarmStop': Snd.stopAlarm(); break;
    case 'shot': Snd.shot(); buzz(45); flash(); break;
    case 'downrange': Snd.play(() => { Snd.tone(1320, 0, 0.07); Snd.tone(1320, 0.1, 0.07); }); buzz(30); break;
    case 'downrangeLost': Snd.tone(330, 0, 0.25, 'triangle'); break;
    case 'drillBeep': TT.drillCancelled = false; Snd.timerBeep(); buzz(80); break;
    // Low Ready's cue comes 750 ms after the finger is back on the frame, clear of the OK tone, so it plays at once;
    // Box's move cue comes in the same tick as the OK tone, so it starts as the OK tone ends (D-98 g, D-107).
    case 'drillCue': Snd.cue3(e.cue === 'move' ? 0.35 : 0); buzz([50, 50, 50, 50, 50]); break;
    // Bill and Box: the completion tone starts as the OK tone of the same tick ends (D-98 g). Low Ready's end, like
    // its cue, comes 750 ms after the OK tone, so it plays at once.
    case 'drillEnd': Snd.complete(e.drill === 'lowready' ? 0 : 0.35); buzz([60, 60, 60]); TT.showDrillResult(e.result); break;
    case 'drillCancel': TT.drillCancelled = true; break;                          // no sound: the text under the muzzle says it
  }
}
function setEnginePaused(p, t) {
  if (p === TT.enginePaused) return;
  TT.enginePaused = p;
  TT.engine.setPaused(p, t);
  logRow(['p', t, p ? 1 : 0]);
}

/* ======================= main loop ======================= */
TT.running = false; TT.startedAt = 0; TT.sessionT0 = 0;   // sessionT0: start of the stats shown in the summary
function tick() {
  requestAnimationFrame(tick);
  const t = now();
  const training = TT.screen === 'trainer';
  if (TT.screen === 'settings') { TT.renderLive(); TT.drawAxis(); }
  if (!isPortrait()) { TT.portraitT0 = null; TT.portraitHeld = false; if (TT.running) TT.landSeen = true; }
  else {
    if (TT.portraitT0 === null) TT.portraitT0 = t;
    if (t - TT.portraitT0 >= PORTRAIT_HOLD_MS || (TT.running && !TT.landSeen)) TT.portraitHeld = true;
  }
  // The rotate page covers the trainer only: results, summary and Settings can be read upright (WQ-063).
  if (TT.screen === 'trainer' || TT.screen === 'rotate') go(TT.portraitHeld ? 'rotate' : 'trainer');
  setEnginePaused(!engineRuns(), t);
  logRow(['f', t]);
  TT.engine.tick(t);
  if (TT.rec) {
    const el = t - TT.rec.t0;
    if (el > REC_MAX_MS) {
      // Settings would replace the results for good, with a finished drill behind it: the results stay (D-170).
      if (TT.screen === 'results') endRecording(); else stopRecording(false);
      saveNote('Recording hit the 3-minute limit. Tap Save last recording.');
    }
    else $('recTime').textContent = `REC ${Math.floor(el / 60000)}:${String(Math.floor(el / 1000) % 60).padStart(2, '0')}`;
  }
  updateMotionBanner(t);
  updateSoundNotice(t);
  // Nothing is drawn behind another screen. The frame that opens one still draws, so that the trainer shows its last state.
  if (training || TT.screen === 'trainer') render(t);
}

/* ======================= lifecycle ======================= */
async function requestWakeLock() {
  try { if ('wakeLock' in navigator && document.visibilityState === 'visible') await navigator.wakeLock.request('screen'); } catch (e) {}
}
async function start(tap) {
  Snd.init(); Snd.resume();                         // must happen inside the tap
  $('startNote').hidden = true;
  if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
    try { await DeviceMotionEvent.requestPermission(); } catch (e) {
      // Safari may not accept a tap beside another finger as a tap for the permission (not checked on a phone). Training
      // would then run with no motion data, so stay here and ask for a tap with one finger (WQ-060).
      if (tap && tap.multi && e && e.name === 'NotAllowedError') { $('startNote').hidden = false; return; }
    }
  }
  bindMotion();
  if (document.documentElement.requestFullscreen) {
    try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) {}
    try { await screen.orientation.lock('landscape'); } catch (e) {}
  }
  requestWakeLock();
  TT.running = true; TT.startedAt = now(); TT.landSeen = !isPortrait();
  beginDrillRun(TT.startedAt);
  if (!TT.sessionT0) TT.sessionT0 = TT.startedAt;
  go('trainer');
  layout();
}

function bindSession() {
  document.addEventListener('visibilitychange', () => {
    // rAF stops while hidden, so pause here rather than in tick().
    if (document.visibilityState !== 'visible') setEnginePaused(true, now());
    else { Snd.resume(); if (TT.running) requestWakeLock(); }
  });
  // Any tap brings lost sound back (WQ-059). touchend and click are the events Safari accepts for it; pointerup serves the mouse.
  ['touchend', 'pointerup', 'click'].forEach(ev => document.addEventListener(ev, () => Snd.resume(), { capture: true, passive: true }));
  addEventListener('resize', layout);
  if (screen.orientation) screen.orientation.addEventListener('change', layout);
  onTap($('motionFixBtn'), openMotionHelp);
  // Set downrange needs a tap. Once it is set, a hold sets it again (D-151), so that a touch in passing does not turn the 180
  // rule. A keyboard and a screen reader cannot hold: their press sets it at once.
  const setDownrange = () => {
    Snd.init(); Snd.resume();
    const t = now(), again = TT.engine.view().refSet;
    const done = TT.engine.setDownrange(t) !== false;
    if (!done) Snd.play(() => Snd.tone(330, 0, 0.25, 'triangle'));   // refused: no rotation data
    logRow(['d', t]);
    if (!done || again) buttonNote(done ? 'Set again' : 'No motion data');
  };
  const isSet = () => TT.engine.view().refSet;
  onTap($('downrangeBtn'), tap => (isSet() && !tap.keyboard ? buttonNote('Hold it longer') : setDownrange()), { on: isSet, fn: setDownrange });
}

Object.assign(TT, { newEngine, beginDrillRun, setEnginePaused, start, leaveToStart, tick, bindSession });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/session.js'] = '1.0.0';   // written by scripts/stamp.js
