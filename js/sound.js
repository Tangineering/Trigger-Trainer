// Every sound, the vibration, and the buttons that sound while they are held.
(TT => {
'use strict';
const { S } = TT;

// The phone can take the sound away (a call, Siri, the lock screen): the context is then 'suspended' or 'interrupted'
// (WQ-059). Nothing is scheduled while it is not running, because everything scheduled on a stopped clock plays at once on
// resume. An alarm is remembered (`want`) and starts fresh when the context runs again; other sounds are dropped, except
// the last one asked for by a button (`play`), which may wait a moment for the context that the same tap started.
// All sounds go through `bus`; it is replaced when the context stops, so no old sound is left over.
const Snd = {
  ctx: null, master: null, bus: null, alarm: null, want: null, pending: null,
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} // iOS 17+: ignore silent switch
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = S.volume;
    this.master.connect(this.ctx.destination);
    this.newBus();
    this.ctx.addEventListener('statechange', () => this.onState());
    const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource();  // iOS unlock
    s.buffer = b; s.connect(this.ctx.destination); s.start(0);
  },
  on() { return !!this.ctx && this.ctx.state === 'running'; },
  resume() {                                        // may be refused outside a tap; every later tap tries again
    if (!this.ctx || this.on()) return;
    try { const p = this.ctx.resume(); if (p && p.then) p.then(() => this.onState(), () => {}); } catch (e) {}
  },
  newBus() {
    if (this.bus) this.bus.disconnect();
    this.bus = this.ctx.createGain(); this.bus.connect(this.master);
    this.alarm = null;
  },
  onState() {
    if (!this.on()) { this.newBus(); return; }
    const p = this.pending; this.pending = null;
    if (p && Date.now() < p.until) p.fn();
    if (this.want) this.startAlarm(this.want);
  },
  /** A sound that answers a tap: now, or as soon as the context runs (within 3 s; only the last one is kept). */
  play(fn) { if (this.on()) fn(); else this.pending = { fn, until: Date.now() + 3000 }; },
  setVolume(v) { if (this.master) this.master.gain.value = v; },
  tone(freq, delay, dur, type = 'sine', peak = 0.5) {
    if (!this.on()) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.bus);
    o.start(t); o.stop(t + dur + 0.05);
  },
  ok() { this.tone(660, 0, 0.12); this.tone(990, 0.11, 0.22); },
  // Drill sounds (D-94, D-98 g), through the master gain, never the alarm node. Start beep (D-109, D-110): one
  // sustained tone at S.beepHz (1650 Hz) for S.beepMs (350 ms) at full level (10 ms attack, 20 ms release), like a
  // shot timer; tone()'s decaying envelope is not used for it. Completion: a rising C5-E5-G5-C6 arpeggio, about 0.9 s.
  // Cue (Low Ready: back to low ready; Box Drill: move to the next spot): three 70 ms beeps at 1.76 kHz, 120 ms apart.
  timerBeep(delay = 0) {
    if (!this.on()) return;
    const t = this.ctx.currentTime + delay, dur = Math.max(0.05, S.beepMs / 1000), peak = 0.6;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'square'; o.frequency.value = S.beepHz;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
    g.gain.setValueAtTime(peak, t + dur - 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.bus);
    o.start(t); o.stop(t + dur + 0.05);
  },
  cue3(delay = 0) { [0, 0.12, 0.24].forEach(o => this.tone(1760, delay + o, 0.07, 'square', 0.6)); },
  complete(delay = 0) { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, delay + i * 0.18, 0.32)); },
  shot() {
    if (!this.on()) return;
    const c = this.ctx, t = c.currentTime, n = Math.floor(c.sampleRate * 0.06);
    const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.8; g.gain.value = 1.2;
    src.connect(bp); bp.connect(g); g.connect(this.bus); src.start(t);
    this.tone(110, 0, 0.08, 'square', 0.4);
  },
  // kind 'move': fast high beeps. kind '180': slow low wail, so the instructor can tell them apart.
  startAlarm(kind) {
    this.want = kind;                               // not running: onState() starts it
    if (!this.on()) return;
    if (this.alarm && this.alarm.kind === kind) return;
    this.stopAlarm(); this.want = kind;
    const c = this.ctx, o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain();
    if (kind === '180') {
      o.type = 'sawtooth'; o.frequency.value = 560;
      lfo.type = 'sine'; lfo.frequency.value = 1.6; lg.gain.value = 220;
    } else {
      o.type = 'square'; o.frequency.value = 850;
      lfo.type = 'square'; lfo.frequency.value = 4; lg.gain.value = 250;
    }
    lfo.connect(lg); lg.connect(o.frequency);
    g.gain.value = 0.35; o.connect(g); g.connect(this.bus);
    o.start(); lfo.start();
    this.alarm = { o, lfo, g, kind };
  },
  stopAlarm() {
    this.want = null;
    if (!this.alarm) return;
    const { o, lfo, g } = this.alarm, t = this.ctx.currentTime;
    g.gain.setTargetAtTime(0, t, 0.015);
    o.stop(t + 0.1); lfo.stop(t + 0.1);
    this.alarm = null;
  },
};
// WQ-023: keep the last navigator.vibrate result for the debug readout ('-' = not called yet).
TT.vibLast = '-'; TT.vibPat = '';
const buzz = p => {
  TT.vibPat = String(p);
  try { TT.vibLast = navigator.vibrate ? String(navigator.vibrate(p)) : 'n/a'; } catch (e) { TT.vibLast = 'threw'; }
};

// Hold-to-test: the movement alarm plays while the button is held, at the current Volume setting. A button with
// data-sound (How it works, WQ-056) plays that sound instead: 'move' / '180' while held, 'ok' / 'shot' once on press.
function bindTestSound(btn) {
  let held = false;
  const down = e => {
    e.preventDefault();
    if (held) return;
    held = true; btn.classList.add('down');
    Snd.init(); Snd.resume();
    const k = btn.dataset.sound || 'move';
    if (k === 'ok') Snd.play(() => Snd.ok()); else if (k === 'shot') Snd.play(() => Snd.shot()); else Snd.startAlarm(k);
    try { btn.setPointerCapture(e.pointerId); } catch (err) {}
  };
  const up = () => {
    if (!held) return;
    held = false; btn.classList.remove('down');
    Snd.resume();                                   // iOS may only unlock audio on release; harmless otherwise
    if (!TT.engine.view().alarmActive) Snd.stopAlarm();
  };
  btn.addEventListener('pointerdown', down);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => btn.addEventListener(ev, up));
  btn.addEventListener('contextmenu', e => e.preventDefault());
}

Object.assign(TT, { Snd, buzz, bindTestSound });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/sound.js'] = '1.1.0';   // written by scripts/stamp.js
