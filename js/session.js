// Owns the engine: start and end of a run, engine events, the pause rule, the frame loop.
(TT => {
'use strict';
const { now, $, onTap, go, settled, tapGuarded, engineRuns, alarmKind, S, Snd, buzz, logRow, endRecording, REC_MAX_MS, stopRecording, saveNote,
  applyTouches, isPortrait, PORTRAIT_HOLD_MS, bindMotion, updateMotionBanner, flash, updateSoundNotice, render,
  buttonNote, layout, DRILL_KEY } = TT;

TT.drillCancelled = false;
TT.engine = null; TT.enginePaused = true;
/** Start a run of the selected drill on the current engine (no-op for Freestyle); the 'r' row makes it replayable. */
function beginDrillRun(t) {
  if (TT.drillSel === 'freestyle') { if (TT.engine.status()) { TT.engine.cancelDrill(t); logRow(['x', t]); } }     // Change drill
  else {
    const seed = (Math.random() * 2 ** 32) >>> 0;
    if (TT.engine.startDrill(t, TT.drillSel, seed)) logRow(['r', t, TT.drillSel, seed]);
  }
  TT.drillCancelled = false;                        // after startDrill: its drillCancel (a run in progress) sets it
}
/** The run is dropped ('x' row), a recording ends and is kept with this note, the trainer stops. */
function stopTraining(note) {
  const t = now();
  if (TT.engine.status()) { TT.engine.cancelDrill(t); logRow(['x', t]); }   // Freestyle logs no 'x' row
  endRecording(note);
  TT.running = false;
}
/** Leaving the trainer for the start screen. The session stays. */
function leaveToStart() {
  stopTraining('It ended when you left the trainer. Tap Save last recording.');
  TT.buildSettings(); TT.renderStart(); go('start');
}

/** Next student (js/screens/next.js): clears what belongs to the last student and starts the drill for this hand. A new engine has
 *  no shots, no alarms, no drill results, no downrange and no collected gyro drift (WQ-065). The drill, the settings with the volume,
 *  and the last recording stay. */
function nextStudent(hand, tap) {
  stopTraining('It ended when the next student started. Tap Save last recording.');   // first: a recording belongs to the old engine
  TT.setHand(hand); newEngine(); TT.sessionT0 = 0; TT.warnMsg = '';
  TT.motionPauseArmed = true;                          // Go on without alarms was the choice of the last student
  TT.renderStart();
  return start(tap);
}
/** Starts a drill of the drill list. During a session the shots and downrange stay. */
function runDrill(id, tap) {
  if (TT.rec && id !== TT.drillSel) endRecording('It ended when you changed the drill. Tap Save last recording.');   // its label names one drill
  TT.drillSel = id;
  try { localStorage.setItem(DRILL_KEY, id); } catch (e) {}
  TT.renderStart();
  if (!TT.running) return start(tap);
  train(); beginDrillRun(now());
}

function newEngine() {
  TT.engine = TDT.createEngine(S, { onEvent });
  TT.enginePaused = true; TT.alarms = [];
  Snd.stopAlarm();
  applyTouches(TT.fed);                               // a finger that stays down sends nothing until it moves
}
/** The shots back to 0: the totals of the engine, the alarms, and the time of the session. */
function resetStats() { TT.engine.resetStats(); TT.alarms = []; TT.sessionT0 = TT.running ? now() : 0; }
// Every alarm of the session, for the results: { t, end: null while it sounds, kind: alarmKind() in js/verdict.js }. An alarm that
// changes from movement to 180 is one 180 alarm, as in the count of a drill.
TT.alarms = [];
function noteAlarm(e) {
  const last = TT.alarms[TT.alarms.length - 1], on = !!last && last.end === null;
  if (e.type === 'alarmStop') { if (on) last.end = e.t; return; }
  const kind = alarmKind(e, TT.engine.view(), TT.engine.status());
  if (on) last.kind = kind; else TT.alarms.push({ t: e.t, end: null, kind });
}
function onEvent(e) {
  if (e.type === 'alarmStart' || e.type === 'alarmStop') noteAlarm(e);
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
  if (TT.screen === 'advanced') TT.renderAdvanced();
  if (TT.screen === 'pause') TT.renderPause();
  if (TT.screen === 'motion') TT.renderMotion();
  if (!isPortrait()) { TT.portraitT0 = null; TT.portraitHeld = false; if (TT.running) TT.landSeen = true; }
  else {
    if (TT.portraitT0 === null) TT.portraitT0 = t;
    if (t - TT.portraitT0 >= PORTRAIT_HOLD_MS || (TT.running && !TT.landSeen)) TT.portraitHeld = true;
  }
  // The rotate page covers the trainer only: results, summary, Settings and the steps for motion access can be read upright (WQ-063).
  if (TT.screen === 'trainer' || TT.screen === 'rotate') go(TT.portraitHeld ? 'rotate' : 'trainer');
  setEnginePaused(!engineRuns(), t);
  logRow(['f', t]);
  TT.engine.tick(t);
  if (TT.rec) {
    const el = t - TT.rec.t0;
    if (el > REC_MAX_MS) {
      // The recorder opens over the trainer only. Every other screen stays, for example the results of the drill (D-170).
      if (TT.screen === 'trainer' || TT.screen === 'rotate') stopRecording(false); else endRecording();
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
// Keeps the screen on. WebKit grants it only within 5 s of a tap, or after an earlier grant on the same page, so start() asks before
// the question for motion access. The phone releases the lock when the page is hidden.
let wakeLock = null;
async function requestWakeLock() {
  if (wakeLock && !wakeLock.released) return;
  try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {}
}
/** Full screen and the landscape lock, where the browser has them. It needs a tap; without one the browser refuses. */
async function fullScreen() {
  const page = document.documentElement;
  if (page.requestFullscreen && !document.fullscreenElement) try { await page.requestFullscreen({ navigationUI: 'hide' }); } catch (e) {}
  if (page.requestFullscreen) try { await screen.orientation.lock('landscape'); } catch (e) {}
}
/** To the trainer from another screen of the session. */
function train() { go('trainer'); fullScreen(); }
// Leaving full screen during the training opens Pause (D-173): on Android the first Back does only that, and the bars of the
// browser would move the zones under the finger. Not in the first second: a browser that refuses full screen again and again
// must not make the training impossible.
const FULL_MIN_MS = 1000;
let fullT = 0; TT.fullLeftT = -Infinity;
function onFullScreen() {
  if (document.fullscreenElement) { fullT = now(); return; }
  if (TT.screen !== 'trainer' || now() - fullT < FULL_MIN_MS) return;
  TT.fullLeftT = now(); TT.openPause();
}
// The phone asks for motion access and answers when the student has tapped. Most answers come at once: Android asks nothing, and
// an iPhone remembers its answer. Only a real question takes longer than ASK_PAGE_MS, and the page behind it says: tap Allow.
const ASK_PAGE_MS = 250;
let starts = 0;                                      // counts the taps on Start: only the last one goes on after its answer
const cancelStart = () => { starts++; };
async function askMotion() {
  if (typeof DeviceMotionEvent === 'undefined' || typeof DeviceMotionEvent.requestPermission !== 'function') return '';
  const page = setTimeout(TT.showMotionAsk, ASK_PAGE_MS);
  try { return await DeviceMotionEvent.requestPermission(); } catch (e) { return e && e.name; } finally { clearTimeout(page); }
}
async function start(tap) {
  Snd.init(); Snd.resume(); requestWakeLock();      // must happen inside the tap
  $('startNote').hidden = true;
  const mine = ++starts, answer = await askMotion();
  if (mine !== starts) return;                         // Back on the page behind the question, or a second tap on Start
  // Safari may not accept a tap beside another finger as a tap for the permission (not checked on a phone). Training
  // would then run with no motion data, so stay here and ask for a tap with one finger (WQ-060).
  if (answer === 'NotAllowedError' && tap && tap.multi) { $('startNote').hidden = false; go('start'); return; }
  TT.motionDenied = answer === 'denied';
  bindMotion();
  if (!TT.motionDenied) await fullScreen();            // the steps for Android need the menu of the browser
  requestWakeLock();                                   // again, if the first request was refused
  TT.running = true; TT.startedAt = now(); TT.landSeen = !isPortrait();
  beginDrillRun(TT.startedAt);
  if (!TT.sessionT0) TT.sessionT0 = TT.startedAt;
  if (TT.motionDenied) TT.motionRefused(); else go('trainer');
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
  document.addEventListener('fullscreenchange', onFullScreen);
  addEventListener('resize', layout);
  if (screen.orientation) screen.orientation.addEventListener('change', layout);
  onTap($('motionFixBtn'), () => TT.openMotionHelp());
  // A tap or a hold sets downrange. Once it is set, only a hold sets it again (D-151), so that a touch in passing does not turn
  // the 180 rule. A keyboard and a screen reader cannot hold: their press sets it at once.
  const setDownrange = () => {
    Snd.init(); Snd.resume();
    const t = now(), again = TT.engine.view().refSet;
    const done = TT.engine.setDownrange(t) !== false;
    if (!done) Snd.play(() => Snd.tone(330, 0, 0.25, 'triangle'));   // refused: no rotation data
    logRow(['d', t]);
    if (!done || again) buttonNote(done ? 'Set again' : 'No motion data');
  };
  const isSet = () => TT.engine.view().refSet;
  // Start, Resume and Restart can lie under this button: the second tap of a double tap must not set a wrong direction (D-183).
  onTap($('downrangeBtn'), settled(tap => (isSet() && !tap.keyboard ? buttonNote('Hold it longer') : setDownrange())), { on: () => !tapGuarded(), fn: setDownrange });
}

Object.assign(TT, { newEngine, resetStats, beginDrillRun, setEnginePaused, start, cancelStart, train, runDrill, leaveToStart, nextStudent, fullScreen, tick, bindSession });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/session.js'] = '1.0.0';   // written by scripts/stamp.js
