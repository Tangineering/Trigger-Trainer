// The 3 s hold of an upright phone (D-60) once on the real clock. The variations are in tests/browser/rotate.test.js.
const { test, check, at } = require('../lib/page.js');

test('portrait hold', { real: true }, async p => {
  await p.start(); await p.onFrame();
  // The page notes the times itself: a busy computer delays the test's own looks, not these.
  await p.page.evaluate(() => {
    const h = window.__hold = { upright: null, paused: null };
    const f = () => { const s = window.__tdt(), n = performance.now(); if (h.upright === null && innerHeight > innerWidth) h.upright = n; if (h.paused === null && s.paused) h.paused = n; requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  await p.turnPhone('portrait'); await p.page.waitForFunction(() => window.__hold.paused !== null, null, { polling: 50, timeout: 10000 }).catch(() => {});
  const ms = await p.page.evaluate(() => __hold.paused - __hold.upright), s = await p.st();
  check('the trainer pauses, disarms and shows the rotate page 3 s after the phone is upright, not before', s.paused && !s.armed && s.portraitHeld && await p.shown(at.rotate.ov) && ms > 2900 && ms < 3500, ms);
});
