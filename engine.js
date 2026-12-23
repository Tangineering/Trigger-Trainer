/*
 * Trigger Discipline Trainer: the engine, one object `TDT` for the page and for the Node tests.
 * The logic is in the files of engine/, which index.html links before this file. In Node this file loads them.
 * No engine file reads a clock, window or the DOM. Every input carries its own timestamp, so a recorded session replays
 * deterministically.
 */
(() => {
  'use strict';

  // Bump when a change alters engine outputs for the same inputs. Recordings store this;
  // replay.js only demands live == replay for recordings made with the current version.
  const VERSION = '0.20.0';

  // The order of index.html: a file takes names only from the files before it (tests/site/scripts.test.js checks this).
  const FILES = ['settings', 'geometry', 'axis-estimate', 'grading', 'schedule', 'drills', 'view', 'core', 'recording'];
  const inNode = typeof module === 'object' && module.exports;
  if (inNode) for (const f of FILES) require(`./engine/${f}.js`);

  const E = globalThis.TDT_PARTS;                       // what the files give each other; everything outside uses TDT
  E.VERSION = VERSION;
  const { DEFAULTS, ZONES, K, zoneFor, inZone, hasRotation, rotationFresh, axisMismatch, gradeShot, createEngine, summarize,
    DRILL_DEFS, mulberry32, slotAt, nextSlotAfter, rt, r2, r4, fromDeviceMotion, fromTouch, packMotion, unpackMotion,
    packTouches, unpackTouchList, packEvent, replay } = E;
  const TDT = {
    VERSION, DEFAULTS, ZONES, K, zoneFor, inZone, hasRotation, rotationFresh, axisMismatch, gradeShot, createEngine, summarize,
    DRILL_DEFS, mulberry32, slotAt, nextSlotAfter, rt, r2, r4, fromDeviceMotion, fromTouch, packMotion, unpackMotion,
    packTouches, unpackTouchList, packEvent, replay,
  };
  if (inNode) module.exports = TDT; else globalThis.TDT = TDT;
})();
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine.js'] = '1.0.0';   // written by scripts/stamp.js
