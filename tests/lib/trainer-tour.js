// Leads the page through every state of the trainer, as a student does, at any screen size and for either hand. The layout
// test checks each state; with WQ_SCREENSHOTS the same tour makes the pictures.
//   await tour(p, { hand, size: [w, h], insets }, async name => { ... });   once for each state
const { ZONES, zoneFor } = require('../../engine.js');
const { at } = require('./page.js');

module.exports = async function tour(p, { hand, size: [W, H], insets }, look) {
  const flip = x => (hand === 'left' ? W - x : x), back = hand === 'left' ? 1 : -1;
  const mid = (z, id, dx = 0) => [flip((z.x + z.w / 2) * W + dx), (z.y + z.h / 2) * H, id];
  const FRAME = mid(ZONES.rest, 1), T = mid(zoneFor('trigger', W), 2), SECOND = mid(ZONES.rest, 7, 60);
  const EDGE = [FRAME[0], (ZONES.rest.y + ZONES.rest.h) * H - 4, 2];     // the trigger finger, not deep enough to count on the frame (D-193)
  const cdp = await p.ctx.newCDPSession(p.page), READ = 400;        // READ: longer than a command stays at least (SHOW_MS)
  if (insets) await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets });
  const on = async pt => { await p.liftAll(); await p.touch('touchStart', [pt]); await p.still(8); };
  const pull = async px => { await p.touch('touchMove', [[T[0] + back * px, T[1], 2]]); await p.still(1); };
  const press = async (drift = 0) => { await on(T); await pull(20); await pull(45); if (drift) await p.motion(-drift, -drift, 6); await pull(70); };
  const see = async name => { await p.wait(READ); await look(name); };
  const again = async drill => { await p.liftAll(); await p.pause(); await p.nextStudent(hand); await p.change(drill); };

  await p.press1(at.settings.hand(hand)); await p.wait(550); await p.start();
  await see('place');
  await on(FRAME); await see('safe-unset'); await p.liftAll(); await p.pause(); await p.nextStudent(hand);
  await p.setDownrange(); await see('place-set');
  await on(FRAME); await see('safe');
  await p.liftAll(); await see('off');
  await on(T); await pull(25); await see('trigger');
  await on(FRAME); await press(); await see('shot-clean'); await p.touch('touchMove', [EDGE]); await see('shot-edge');
  await on(FRAME); await press(12); await see('shot-moved');
  await on(FRAME); await press(40); await see('shot-jerked');
  await on(FRAME); await p.wait(4200); await see('safe-shots');
  await p.touch('touchStart', [FRAME, SECOND]); await see('two'); await p.touch('touchEnd', [FRAME]); await see('two-first-lifted'); await p.touch('touchEnd', [SECOND]); await p.still(3);
  await p.liftAll(); await p.wobble(80, 40); await see('alarm');
  await on(FRAME); await on(T); await p.wobble(80, 40); await see('alarm-trigger'); await p.touch('touchMove', [EDGE]); await see('alarm-edge');
  await on(FRAME); await p.swing(110, s => s.dev180 > 110); await see('turn');
  await p.liftAll(); await see('turn-finger-off');
  await p.page.evaluate(() => __sim.audio.suspend()); await p.page.waitForFunction(() => __sim.audio.state !== 'running'); await p.wait(700); await look('turn-no-sound');
  await p.page.evaluate(() => __sim.audio.resume()); await p.page.waitForFunction(() => __sim.audio.state === 'running');
  await on(FRAME); await p.swing(-110, s => s.dev180 < 20);
  await p.setSlider('volume', 0); await see('volume-0'); await p.setSlider('volume', 0.8);
  await p.page.evaluate(() => __sim.audio.suspend()); await p.page.waitForFunction(() => __sim.audio.state !== 'running'); await p.wait(700); await look('no-sound');
  await p.page.evaluate(() => __sim.audio.resume()); await p.page.waitForFunction(() => __sim.audio.state === 'running');
  await p.sensor('none'); await p.wait(700); await look('motion-late');
  await p.wait(5200); await p.resume(); await on(FRAME); await see('demo');
  await press(); await see('demo-shot');
  await p.sensor('ok');

  await again('bill'); await see('bill-place'); await on(FRAME); await see('bill-wait');
  await p.live(); await see('bill-go');
  for (let i = 0; i < 3; i++) { await press(); await p.liftAll(); } await on(T); await pull(10); await see('bill-again');
  for (let i = 0; i < 3; i++) { await press(); if (i < 2) await p.liftAll(); } await see('bill-back');
  await on(FRAME); await p.liftAll(); await p.wait(400); await p.openPicker(at.results.change); await p.tap(at.picker.run('lowready')); await see('low-place'); await on(FRAME); await see('low-wait'); await p.live(); await see('low-go');
  await press(); await press(); await on(FRAME); await see('low-keep');
  await p.until(s => s.drill.repsDone === 1, 2000); await see('low-cue');
  await again('box'); await on(FRAME); await p.live(); await see('box-go');
  await press(); await press(); await on(FRAME); await see('box-move');
  await again('transitions'); await on(FRAME); await p.live(); await press(); await press(); await see('transitions-target');
  await p.liftAll(); await p.openAdvanced('recording'); await p.press1(at.advanced.debug('on')); await p.tap(at.advanced.record); await p.started(); await see('recording');
};
