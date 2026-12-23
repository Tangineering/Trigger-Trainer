// The settings and their storage, the slider table and the sensitivity presets. No DOM.
(TT => {
'use strict';
// Only settings that differ from DEFAULTS are stored (D-64), so a default changed in the code reaches
// every phone whose user never moved that setting. S itself is always the full merged object.
const KEY = 'tdt.settings.v2', KEY_V1 = 'tdt.settings.v1';
const REPLAY_ONLY = 'classCycleMs';           // in DEFAULTS for old recordings only (D-165): never read, never stored
const changedFrom = (o, skip) => {            // keys of DEFAULTS whose value in o differs from the default
  const d = {};
  for (const k of Object.keys(TDT.DEFAULTS)) if (k !== REPLAY_ONLY && o && k in o && o[k] !== TDT.DEFAULTS[k] && !(skip && skip(k, o[k]))) d[k] = o[k];
  return d;
};
// The v1 migration kept a stored trigger travel of 35 px, the old default, until 2026-12-22 (WQ-064). Clear it from a v2 save
// one time; the marker is set on every phone at its first load, so a 35 chosen after that stays.
const KEY_PULL = 'tdt.pull35Cleared';
const S = {};                                 // filled by loadSettings(), changed in place, never replaced: the engine holds this object
const save = () => {
  try {
    const d = changedFrom(S);
    if (Object.keys(d).length) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY);
  } catch (e) {}
};
const clearSaved = () => { try { localStorage.removeItem(KEY); localStorage.removeItem(KEY_V1); } catch (e) {} };
/* WQ-044 (D-129): Shot flash is a page-only setting, like the drill selection: kept under its own key, stored only
   when off (its default is on), removed by Restore defaults. With it off, or with prefers-reduced-motion: reduce, a
   shot outlines the trigger zone for 150 ms instead of flashing the whole screen. Sound and vibration are unchanged. */
const FLASH_KEY = 'tdt.shotFlash';
TT.shotFlash = true;
const setShotFlash = on => {
  TT.shotFlash = !!on;
  try { if (TT.shotFlash) localStorage.removeItem(FLASH_KEY); else localStorage.setItem(FLASH_KEY, 'off'); } catch (e) {}
};

/* ======================= settings UI ======================= */
const VOLUME = { k: 'volume', label: 'Volume', min: 0, max: 1, step: 0.05, fmt: v => Math.round(v * 100) + '%',
                 help: 'App volume, on top of the phone\'s own volume. Hold Test sound while adjusting.' };
const SLIDERS = {
  sliders1: [
    { k: 'moveDps', label: 'Rotation limit', min: 5, max: 90, step: 0.5, trim: true, unit: '°/s', help: 'Turning the phone faster than this with the finger off the frame trips the alarm.' },
    { k: 'moveAcc', label: 'Linear limit', min: 0.3, max: 5, step: 0.05, trim: true, unit: 'm/s²', help: 'Shoving the phone harder than this with the finger off the frame trips the alarm.' },
    { k: 'offFrameDeg', label: 'Max muzzle drift off the frame', min: 1, max: 20, step: 0.5, trim: true, unit: '°', help: 'Slow movement past this angle alarms even when the rate thresholds are not reached (D-56).' },
    { k: 'graceMs', label: 'Grace after leaving frame', min: 0, max: 1000, step: 25, unit: 'ms', help: 'Ignores the jolt of lifting the finger.' },
    { k: 'jerkMs', label: 'Jerk allowance during a press', min: 100, max: 1500, step: 50, unit: 'ms', help: 'While pressing the trigger, one short jerk is graded, not alarmed. If the phone moves for longer than this in total during the press (one long movement or several short ones), it alarms. Resting on the trigger without pulling alarms like being off the frame.' },
  ],
  sliders2: [
    { k: 'pullPx', label: 'Trigger travel to fire', min: 15, max: 100, step: 1, unit: 'px', help: 'How far back the fingertip must slide to break the shot.' },
    { k: 'steadyDeg', label: 'Clean-shot tolerance', min: 0.2, max: 3, step: 0.05, unit: '°', help: 'Muzzle drift from the start of the trigger pull to the break. Green ring = clean, amber = moved.' },
  ],
  sliders180: [
    { k: 'limit180Deg', label: 'Limit from downrange', min: 30, max: 90, step: 5, unit: '°', help: '90° is the 180 rule. Lower it for a tighter safe zone, down to 30°.' },
  ],
  sliders4: [VOLUME,
    { k: 'beepHz', label: 'Drill start beep pitch', min: 500, max: 3000, step: 50, unit: 'Hz', help: 'Pitch of the shot-timer style start beep of a drill (D-110).' },
    { k: 'beepMs', label: 'Drill start beep length', min: 100, max: 1000, step: 25, unit: 'ms', help: 'How long the start beep sounds.' },
  ],
  slidersStart: [{ ...VOLUME, bare: true }],   // the same setting on the start screen, without its label and value
};
// Overall sensitivity presets (D-91): each writes DEFAULTS × factor into the three movement sliders, rounded to the
// slider step (Low 32.5 / 1.95 / 6.5, Default 25 / 1.5 / 5, High 17.5 / 1.05 / 3.5). Nothing about the preset is
// stored: the sliders are the state, and the drop-down shows the preset they match, else Custom.
const SENS_PRESETS = { low: 1.3, default: 1, high: 0.7 };
const SENS_KEYS = ['moveDps', 'moveAcc', 'offFrameDeg'];
const sensStep = k => SLIDERS.sliders1.find(s => s.k === k).step;
const roundStep = (v, step) => +(Math.round(v / step) * step).toFixed(String(step).split('.')[1]?.length || 0);
function sensPreset(key) {
  const out = {};
  for (const k of SENS_KEYS) out[k] = roundStep(TDT.DEFAULTS[k] * SENS_PRESETS[key], sensStep(k));
  return out;
}
/** The preset whose three values the current settings hold (within half a step), else 'custom'. */
function sensitivityFor(S) {
  for (const key of Object.keys(SENS_PRESETS)) {
    const p = sensPreset(key);
    if (SENS_KEYS.every(k => Math.abs(roundStep(+S[k], sensStep(k)) - p[k]) < sensStep(k) / 2)) return key;
  }
  return 'custom';
}

function loadSettings() {
  try {                                         // one-time migration of a whole-object v1 save (D-66)
    const v1 = localStorage.getItem(KEY_V1);
    if (v1 && localStorage.getItem(KEY) === null) {
      const d = changedFrom(JSON.parse(v1), (k, v) => (k === 'jerkMs' && v === 500) || (k === 'pullPx' && v === 35));   // old defaults: 500 before D-47, 35 before D-71
      if (Object.keys(d).length) localStorage.setItem(KEY, JSON.stringify(d));
    }
    if (v1) localStorage.removeItem(KEY_V1);
  } catch (e) {}
  try {
    if (localStorage.getItem(KEY_PULL) === null) {
      localStorage.setItem(KEY_PULL, '1');
      const d = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (d && d.pullPx === 35) {
        delete d.pullPx;
        if (Object.keys(d).length) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY);
      }
    }
  } catch (e) {}
  // The class code is gone (D-165): remove what earlier releases stored for it.
  try {
    localStorage.removeItem('tdt.classCode');
    const d = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (d && REPLAY_ONLY in d) {
      delete d[REPLAY_ONLY];
      if (Object.keys(d).length) localStorage.setItem(KEY, JSON.stringify(d)); else localStorage.removeItem(KEY);
    }
  } catch (e) {}
  Object.assign(S, TDT.DEFAULTS);
  try { const raw = localStorage.getItem(KEY); if (raw) Object.assign(S, changedFrom(JSON.parse(raw))); } catch (e) {}
  try { if (localStorage.getItem(FLASH_KEY) === 'off') TT.shotFlash = false; } catch (e) {}
}

Object.assign(TT, { S, SENS_PRESETS, sensPreset, save, SENS_KEYS, sensitivityFor, SLIDERS, setShotFlash, clearSaved,
  loadSettings });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/settings.js'] = '1.0.0';   // written by scripts/stamp.js
