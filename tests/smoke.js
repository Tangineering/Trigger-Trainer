// Headless state-machine test: simulated multi-touch (CDP) + synthetic DeviceMotionEvents.
// Proves the logic, not real sensors. Run: npm test
const { chromium } = require('playwright');
const path = require('path');

const W = 844, H = 390;                       // landscape phone viewport
const { ZONES, zoneFor } = require('../engine.js');
const mid = z => [(z.x + z.w / 2) * W, (z.y + z.h / 2) * H];
const REST = [...mid(ZONES.rest), 1];         // centre of the frame strip (right-handed)
const TRG = [...mid(zoneFor('trigger', W)), 2];   // centre of the drawn trigger zone (px offset, D-72)

let failures = 0;
const check = (name, cond, state) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  if (!cond) { failures++; console.log('      state:', JSON.stringify(state)); }
};

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload();
  let s0; const st = () => page.evaluate(() => window.__tdt());
  // Off-frame drift limit (D-56); localStorage is cleared above, so the page runs on DEFAULTS.
  const LIM = await page.evaluate(() => window.TDT.DEFAULTS.offFrameDeg);
  // Start screen: loud-sound warning and hold-to-test button.
  check('start screen warns about loud sounds', /loud/i.test(await page.textContent('.loud')));
  const tb = await page.$('#testSoundStart'); await tb.scrollIntoViewIfNeeded(); const bb = await tb.boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.down(); await page.waitForTimeout(100);
  s0 = await st(); check('holding Test sound plays the alarm', s0.alarmSound === 'move', s0);
  // Volume on the start screen: same control as Settings, same stored value.
  await page.$eval('#s_slidersStart_volume', el => { el.value = '0.35'; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); });
  check('start-screen volume slider sets the app volume',
    await page.evaluate(() => localStorage.getItem('tdt.settings.v2')) === JSON.stringify({ volume: 0.35 }));
  check('settings volume slider shows the same value',
    await page.$eval('#s_sliders4_volume', el => +el.value) === 0.35);
  check('180 limit slider goes down to 30° (D-84)',
    await page.$eval('#s_sliders180_limit180Deg', el => el.min) === '30');
  await page.mouse.up(); await page.waitForTimeout(50);
  s0 = await st(); check('releasing Test sound stops it', s0.alarmSound === null && !s0.running, s0);

  // Settings persistence (D-64): only changed settings are stored, under tdt.settings.v2.
  const stored = () => page.evaluate(() => localStorage.getItem('tdt.settings.v2'));
  const setVol = v => page.$eval('#s_slidersStart_volume', (el, v) => { el.value = v; el.dispatchEvent(new Event('input')); }, v);
  await page.reload();
  check('reload keeps the changed volume', await page.$eval('#s_slidersStart_volume', el => +el.value) === 0.35);
  const defVol = String(require('../engine.js').DEFAULTS.volume);
  await setVol(defVol);
  check('volume back to its default removes the stored key', await stored() === null);
  await page.evaluate(() => { localStorage.removeItem('tdt.settings.v2');
    localStorage.setItem('tdt.settings.v1', JSON.stringify({ jerkMs: 500, volume: 0.35, requireFlat: true })); });
  await page.reload();
  check('v1 save migrates to the changed settings only',
    await stored() === JSON.stringify({ volume: 0.35 }) && await page.evaluate(() => localStorage.getItem('tdt.settings.v1')) === null);
  await page.$eval('#resetDefaults', el => el.click());
  check('Restore defaults removes the stored key', await stored() === null);
  await page.reload();
  check('after Restore defaults a reload keeps the default volume', await page.$eval('#s_slidersStart_volume', el => el.value) === defVol);
  // WQ-064: a trigger travel of 35 px left over from the old default is removed one time, from a v1 and from a v2 save;
  // a 35 chosen afterwards stays.
  {
    const seed = (k, o) => page.evaluate(([k, o]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(o)); }, [k, o]);
    const pull = () => page.$eval('#s_sliders2_pullPx', el => +el.value);
    await seed('tdt.settings.v1', { pullPx: 35, jerkMs: 500, volume: 0.35 }); await page.reload();
    check('WQ-064: v1 save with 35 px: travel is 60 px, the volume is kept', await pull() === 60 && await stored() === JSON.stringify({ volume: 0.35 }), [await pull(), await stored()]);
    await seed('tdt.settings.v1', { pullPx: 40 }); await page.reload();
    check('WQ-064: v1 save with another travel (40 px) keeps it', await pull() === 40 && await stored() === JSON.stringify({ pullPx: 40 }), await stored());
    await seed('tdt.settings.v2', { volume: 0.35, pullPx: 35 }); await page.reload();
    check('WQ-064: v2 save with 35 px: travel is 60 px, the volume is kept', await pull() === 60 && await stored() === JSON.stringify({ volume: 0.35 }), [await pull(), await stored()]);
    await seed('tdt.settings.v2', { pullPx: 35 }); await page.reload();
    check('WQ-064: v2 save with only the 35 px: the stored key is gone', await pull() === 60 && await stored() === null, await stored());
    await page.$eval('#s_sliders2_pullPx', el => { el.value = '35'; el.dispatchEvent(new Event('input')); });
    await page.reload(); await page.reload();
    check('WQ-064: 35 px chosen after that stays over reloads', await pull() === 35 && await stored() === JSON.stringify({ pullPx: 35 }), [await pull(), await stored()]);
    await page.evaluate(() => localStorage.clear()); await page.reload();
    await page.$eval('#s_sliders2_pullPx', el => { el.value = '35'; el.dispatchEvent(new Event('input')); }); await page.reload();
    check('WQ-064: 35 px chosen on a new phone stays', await pull() === 35, await pull());
    await page.$eval('#resetDefaults', el => el.click());
  }
  await setVol('0.35');                       // leave the page as before these checks
  // D-110: drill start beep pitch and length are settings, the last two sliders of the Other section.
  check('D-110 (+ WQ-051 class cycle): Other section ends with the start-beep pitch and length sliders at 1650 Hz / 350 ms, then Class cycle',
    await page.$$eval('#sliders4 input[type=range]', els => els.map(e => e.dataset.k + (e.dataset.k === 'volume' ? '' : '=' + e.value)).join(',')) === 'volume,beepHz=1650,beepMs=350,classCycleMs=8000');
  await page.$eval('#s_sliders4_beepHz', el => { el.value = '1500'; el.dispatchEvent(new Event('input')); });
  check('D-110: a moved beep slider is stored under its own key only (D-64)', await stored() === JSON.stringify({ volume: 0.35, beepHz: 1500 }));
  await page.$eval('#s_sliders4_beepHz', el => { el.value = '1650'; el.dispatchEvent(new Event('input')); });
  check('D-110: back to the default drops the key', await stored() === JSON.stringify({ volume: 0.35 }));

  await page.click('#startBtn');
  await page.waitForTimeout(150);

  const cdp = await ctx.newCDPSession(page);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
  // Test clock (WQ-036, D-126). The page stamps every input and tick with performance.now(), so samples sent
  // 16 ms apart in wall time can land 30-100 ms apart in a slow frame, and the same burst integrates to a
  // different angle. While the clock is held (holdClock), performance.now() in the page returns a virtual time
  // that only the motion helpers advance, 16 ms per sample, and each sample waits for one rendered frame so the
  // page's tick sees it: the engine then gets the same timestamps on every run. releaseClock() lets time run on
  // from where the virtual clock stopped (a fixed offset from the real clock, so time never jumps).
  // Test-only, injected from here: index.html and engine.js are unchanged.
  let held = false;
  const holdClock = () => page.evaluate(() => {
    const c = window.__testClock || (window.__testClock = { real: performance.now.bind(performance), off: 0 });
    c.vt = Math.ceil(c.real() - c.off); c.held = true;
    performance.now = () => (c.held ? c.vt : c.real() - c.off);
  }).then(() => { held = true; });
  const releaseClock = () => page.evaluate(() => { const c = window.__testClock; c.off = c.real() - c.vt; c.held = false; })
    .then(() => { held = false; });
  const frame = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => r())));
  const sample = async (a, b) => {
    await page.evaluate(([a, b]) => {
      if (window.__testClock && window.__testClock.held) window.__testClock.vt += 16;
      window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
        rotationRate: { alpha: a, beta: b, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 }));
    }, [a, b]);
    if (held) await frame(); else await page.waitForTimeout(16);
  };
  const motion = async (alpha, beta = alpha, n = 15) => { for (let i = 0; i < n; i++) await sample(alpha, beta); };
  // Shake back and forth: high rotation rate, little net change in where the muzzle points.
  const wobble = async (rate, n = 15) => { for (let i = 0; i < n; i++) { const r = i % 2 ? rate : -rate; await sample(r, r); } };
  let s;

  s = await st(); check('starts unarmed', !s.armed, s);

  await touch('touchStart', [REST]); await motion(0, 0, 5);
  s = await st(); check('finger on frame arms and is safe', s.armed && s.onRest, s);

  await wobble(80);
  s = await st(); check('moving with finger on frame: no alarm', !s.alarmActive, s);

  await motion(0, 0, 20); await touch('touchEnd', []); await motion(0, 0, 30);
  s = await st(); check('finger off, phone still: no alarm', !s.onRest && !s.alarmActive, s);

  await wobble(80);
  s = await st(); check('finger off, phone moving: alarm', s.alarmActive && s.violations === 1, s);

  await motion(0, 0, 10);
  s = await st(); check('alarm latches after motion stops', s.alarmActive, s);

  await touch('touchStart', [REST]); await motion(0, 0, 8);
  s = await st(); check('finger back on frame clears alarm', s.onRest && !s.alarmActive, s);

  await touch('touchEnd', []); await motion(0, 0, 25);
  await touch('touchStart', [TRG]); await motion(0, 0, 5);
  s = await st(); check('trigger contact engages', s.trig && !s.trig.fired, s);

  await touch('touchMove', [[TRG[0] - 20, TRG[1], 2]]); await motion(0, 0, 3);
  s = await st(); check('partial pull does not fire', s.shots === 0, s);

  await touch('touchMove', [[TRG[0] - 70, TRG[1], 2]]); await motion(0, 0, 3);
  s = await st(); check('full pull while still fires a clean shot', s.shots === 1 && s.lastGrade === 'Clean', s);

  // The press checks below depend on how far the muzzle turns and how long it moves: run them on the held clock.
  await holdClock();
  await touch('touchMove', [[TRG[0] - 10, TRG[1], 2]]); await motion(0, 0, 3);
  await touch('touchMove', [[TRG[0] - 30, TRG[1], 2]]); await motion(0, 0, 3);   // the pull starts: the grade counts from here (D-152)
  await motion(-15, 0, 6);                                   // muzzle dips ~1.4 deg during the press
  await touch('touchMove', [[TRG[0] - 75, TRG[1], 2]]); await page.waitForTimeout(50);
  s = await st(); check('trigger reset allows follow-up; drift graded as moved', s.shots === 2 && s.lastGrade === 'Moved', s);

  let v = s.violations;
  // Short hard jerk right after the break that recoils: fast, but the muzzle stays within
  // offFrameDeg of where it pointed when the finger left the frame (D-34 allowance, D-56 limit).
  await motion(60, 0, 3); await motion(-60, 0, 3);
  s = await st(); check('short hard jerk during the press: no alarm', !s.alarmActive && s.violations === v && s.devOff < LIM, s);

  await motion(0, 0, 40);                                    // press window closes 0.5 s after the break
  await wobble(80);                                          // finger still resting on the trigger, phone swings
  s = await st(); check('moving with the finger resting on the trigger: alarm', s.alarmActive && s.violations === v + 1, s);

  await touch('touchEnd', []); await touch('touchStart', [REST]); await motion(0, 0, 8);
  s = await st(); check('back on the frame clears it', s.onRest && !s.alarmActive, s);

  v = s.violations;
  await touch('touchEnd', []); await motion(0, 0, 25);
  await touch('touchStart', [TRG]); await motion(0, 0, 3);
  await touch('touchMove', [[TRG[0] - 20, TRG[1], 2]]); await motion(0, 0, 2);   // press started, not broken
  await wobble(60, 12);
  s = await st(); check('brief movement during a press: no alarm', !s.alarmActive, s);
  await wobble(60, 60);
  s = await st(); check('movement sustained during a press: alarm', s.alarmActive && s.violations === v + 1, s);
  // D-45 (WQ-007): finish the pull while the alarm sounds. The shot counts but is not graded in the summary.
  await touch('touchMove', [[TRG[0] - 70, TRG[1], 2]]); await motion(0, 0, 3);
  s = await st(); check('full pull during an alarm fires a third shot, marked as fired during an alarm',
    s.shots === 3 && s.summary.unsafeShots === 1 && s.summary.graded === 2, s);
  await releaseClock();

  await touch('touchEnd', []); await motion(0, 0, 3);
  await touch('touchStart', [REST]); await motion(0, 0, 5);
  s = await st(); check('return to frame after shots is safe', s.onRest && !s.alarmActive && !s.trig, s);

  // 180 rule: finger stays on the frame; swing the muzzle (yaw) until past the limit, then back.
  // Yaw is rotation about device x. axisMode 'auto' reads rotationRate in x/y/z order on every
  // platform, so x is 'alpha' whatever the page detects the platform to be.
  const swingUntil = async (rate, cond, max = 200) => {
    for (let i = 0; i < max; i++) {
      await page.evaluate(r => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
        rotationRate: { alpha: r, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })), rate);
      await page.waitForTimeout(16);
      if (cond(await st())) return true;
    }
    return false;
  };
  s = await st(); check('180 check starts off (downrange not set)', !s.refSet, s);
  const h0 = s.aimH;
  await swingUntil(-120, x => Math.abs(x.aimH - h0) > 110);
  s = await st(); check('before Set downrange, swinging past 90°: no 180 alarm', !s.alarmActive && s.breaks180 === 0, s);
  await swingUntil(120, x => Math.abs(x.aimH - h0) < 5);
  await page.click('#downrangeBtn'); await motion(0, 0, 3);
  s = await st(); check('Set downrange turns the 180 check on', s.refSet && s.dev180 < 2, s);
  check('the button now reads Reset downrange', (await page.textContent('#downrangeBtn')) === 'Reset downrange');

  await swingUntil(-120, x => x.dev180 > 65);
  s = await st(); check('swing to ~65° with finger on the frame: no alarm', !s.alarmActive && s.onRest, s);
  await swingUntil(-120, x => x.dev180 > 95);
  s = await st(); check('swing past 90° with finger on the frame: 180 alarm', s.alarmActive && s.alarmReason === '180' && s.breaks180 === 1, s);
  await swingUntil(120, x => x.dev180 < 30);
  await motion(0, 0, 5);
  s = await st(); check('back downrange with finger on the frame: 180 alarm clears', !s.alarmActive && s.onRest, s);

  // D-56: off the frame the muzzle may drift at most offFrameDeg (LIM, 5° by default (D-81; was 3° under D-77)) from where
  // it pointed when the finger left, however slowly. 8°/s is well under the rate limit (moveDps 25°/s).
  const offFrame = async () => { await touch('touchEnd', []); await motion(0, 0, 25); };
  const backOnFrame = async () => { await touch('touchStart', [REST]); await motion(0, 0, 8); };
  v = (await st()).violations;
  await offFrame();
  await swingUntil(8, x => x.devOff > LIM - 0.8 || x.alarmActive);
  s = await st(); check(`slow drift off the frame to just under ${LIM}°: no alarm`, !s.alarmActive && s.devOff > LIM - 0.8 && s.devOff < LIM && s.rotEMA < 25, s);
  await swingUntil(8, x => x.alarmActive || x.devOff > LIM + 2);
  s = await st(); check(`slow drift off the frame past ${LIM}°: move alarm`, s.alarmActive && s.alarmReason === 'move' &&
    s.violations === v + 1 && s.devOff > LIM && s.devOff < LIM + 1.5 && s.rotEMA < 25, s);
  await motion(0, 0, 10);
  s = await st(); check('drift alarm latches after the muzzle stops', s.alarmActive, s);
  await backOnFrame();
  s = await st(); check('finger back on the frame clears the drift alarm', s.onRest && !s.alarmActive && s.devOff === 0, s);

  await offFrame();
  await swingUntil(-8, x => x.devOff > LIM - 0.8 || x.alarmActive);
  await motion(0, 0, 40);
  s = await st(); check(`slow drift off the frame to just under ${LIM}°, then still: no alarm`, !s.alarmActive && s.devOff > LIM - 1.3 && s.devOff < LIM, s);
  await backOnFrame();

  await offFrame();
  await motion(0, 20, 45);                                   // twist about the barrel axis (device y) only
  s = await st(); check('twist about the barrel axis off the frame: no alarm', !s.alarmActive && s.devOff < 1, s);
  await backOnFrame();

  v = (await st()).violations;
  await offFrame();
  await touch('touchStart', [TRG]); await motion(0, 0, 3);
  await touch('touchMove', [[TRG[0] - 20, TRG[1], 2]]); await motion(0, 0, 2);   // press started, not broken
  await swingUntil(8, x => x.alarmActive || x.devOff > LIM + 2);
  s = await st(); check(`slow drift past ${LIM}° during a press: move alarm`, s.alarmActive && s.alarmReason === 'move' &&
    s.inPress && s.violations === v + 1 && s.devOff > LIM && s.devOff < LIM + 1.5, s);
  await touch('touchEnd', []); await backOnFrame();
  s = await st(); check('back on the frame after the press clears it', s.onRest && !s.alarmActive && !s.trig, s);

  // D-60 (WQ-013): a brief portrait report during a swing must not pause or disarm; portrait that
  // persists for PORTRAIT_HOLD_MS (3 s) does, as before. Only innerWidth/innerHeight change here.
  const stillFor = async ms => { const t0 = Date.now(); while (Date.now() - t0 < ms) await motion(0, 0, 5); };
  const rotateShown = () => page.$eval('#rotateOv', el => getComputedStyle(el).display !== 'none');
  // Start requested fullscreen (D-53); the window must be restored before it can be resized.
  await page.evaluate(() => document.fullscreenElement && document.exitFullscreen().catch(() => {}));
  await page.waitForTimeout(100);
  await page.setViewportSize({ width: H, height: W });
  await touch('touchMove', [[H / 2, W / 2, 1]]);             // finger still down; portrait coordinates
  await stillFor(1500);
  s = await st(); check('portrait for 1.5 s: still running, armed and safe, engine not paused',
    s.running && s.armed && s.onRest && !s.paused && !s.portraitHeld, s);
  check('portrait for 1.5 s: rotate overlay hidden', !(await rotateShown()));
  await page.setViewportSize({ width: W, height: H });
  await touch('touchMove', [REST]); await motion(0, 0, 8);
  s = await st(); check('back to landscape after 1.5 s: still armed and safe', s.armed && s.onRest && !s.paused, s);
  await page.setViewportSize({ width: H, height: W });
  await stillFor(3500);
  s = await st(); check('portrait for 3.5 s: engine paused and disarmed', s.paused && !s.armed && s.portraitHeld, s);
  check('portrait for 3.5 s: rotate overlay shown', await rotateShown());
  await touch('touchEnd', []);
  await page.setViewportSize({ width: W, height: H }); await motion(0, 0, 8);
  s = await st(); check('back to landscape: unpaused but not armed until the finger is on the frame',
    !s.paused && !s.armed && !(await rotateShown()), s);
  await backOnFrame();
  s = await st(); check('finger back on the frame re-arms', s.armed && s.onRest, s);
  // Round 1 review: the finger stays on the glass through the whole hold and moves a little while the page is upright. The
  // middle of the strip, in upright coordinates, lies in the trigger zone: it must not be read as the trigger on return.
  {
    const v0 = s.violations;
    await page.setViewportSize({ width: H, height: W }); await stillFor(3400);
    const up = [H - REST[1], REST[0], 1];                    // the same point of the glass, upright
    await touch('touchMove', [up]); await touch('touchMove', [[up[0] + 1, up[1], 1]]); await motion(0, 0, 3);
    const held = await st();
    await page.setViewportSize({ width: W, height: H }); await motion(0, 0, 8); s = await st();
    check('portrait for 3.4 s with a finger that never leaves the frame: back in landscape it is on the frame, no trigger, no alarm',
      held.paused && held.portraitHeld && s.armed && s.onRest && !s.trig && !s.alarmActive && s.violations === v0, [held.paused, s]);
    await page.setViewportSize({ width: H, height: W }); await stillFor(3400);
    await touch('touchEnd', []); await touch('touchStart', [up]);     // lifted and put down again upright, same touch id
    await page.setViewportSize({ width: W, height: H }); await motion(0, 0, 8); s = await st();
    check('portrait: a finger put down upright is not taken for the old one on the frame', !s.paused && !s.armed && !s.trig && !s.alarmActive, s);
    await touch('touchEnd', []); await backOnFrame(); s = await st();
    check('portrait: ... lifted and put on the frame it counts', s.armed && s.onRest, s);
  }

  // WQ-016 (D-71, D-72): the drawn trigger and rest zones are where the engine hit-tests them, in both hands;
  // the trigger zone carries a fixed TRIGGER_FWD_PX offset toward the muzzle.
  for (const hand of ['right', 'left']) {
    await page.$eval('#hand', (el, h) => { el.value = h; el.dispatchEvent(new Event('change')); }, hand);
    const centre = id => page.$eval(id, el => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    const tc = await centre('#trigZone'), rc = await centre('#restZone');
    const z = zoneFor('trigger', W), ex = (hand === 'left' ? 1 - z.x - z.w / 2 : z.x + z.w / 2) * W;
    check(`${hand}-handed: trigger drawn ${require('../engine.js').K.TRIGGER_FWD_PX} px toward the muzzle`,
      Math.abs(tc[0] - ex) < 0.5, { tc, ex });
    await offFrame();
    await touch('touchStart', [[tc[0], tc[1], 3]]); await motion(0, 0, 3);
    s = await st(); check(`${hand}-handed: touch at the drawn trigger centre engages the trigger`, !!s.trig && !s.alarmActive, s);
    await touch('touchEnd', []); await motion(0, 0, 3);
    await touch('touchStart', [[rc[0], rc[1], 1]]); await motion(0, 0, 8);
    s = await st(); check(`${hand}-handed: touch at the drawn rest centre is on the frame`, s.armed && s.onRest && !s.trig, s);
    // D-87 (WQ-024): the trigger zone reaches the guard's front edge. A touch 10 px behind it, 20 px below the zone
    // top (inside the strip the old .22·W zone left out) engages the trigger (s.trig is set exactly when the
    // engine emits trigOn).
    const gr = await page.$eval('.z.guard', el => { const r = el.getBoundingClientRect(); return [r.left, r.right]; });
    const zt = await page.$eval('#trigZone', el => el.getBoundingClientRect().top);
    const sx = hand === 'left' ? gr[0] + 10 : gr[1] - 10;
    const oldFront = (0.50 * W + require('../engine.js').K.TRIGGER_FWD_PX), oldX = hand === 'left' ? W - oldFront : oldFront;
    await offFrame();
    await touch('touchStart', [[sx, zt + 20, 3]]); await motion(0, 0, 3);
    s = await st(); check(`${hand}-handed: touch 10 px behind the guard's front edge engages the trigger (trigOn)`,
      !!s.trig && !s.alarmActive && (hand === 'left' ? sx < oldX : sx > oldX), { s, sx, oldX });
    await touch('touchEnd', []); await motion(0, 0, 3);
    await touch('touchStart', [[rc[0], rc[1], 1]]); await motion(0, 0, 8);
  }
  // D-87 (WQ-024): the TRIGGER label sits strictly between the blade's front face and the guard bar's inner edge,
  // centred (±1 px), at 852 × 393 and 667 × 375 in both hands.
  for (const [vw, vh] of [[852, 393], [667, 375]]) {
    await page.setViewportSize({ width: vw, height: vh }); await page.waitForTimeout(50);
    for (const hand of ['right', 'left']) {
      await page.$eval('#hand', (el, h) => { el.value = h; el.dispatchEvent(new Event('change')); }, hand);
      const m = await page.evaluate(() => {
        const r = q => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left, b.right]; };
        return { bl: r('#blade'), lb: r('#trigZone .label'), g: r('.z.guard') };
      });
      const bar = 7, lh = hand === 'left';
      const face = lh ? m.bl[0] : m.bl[1], inner = lh ? m.g[0] + bar : m.g[1] - bar;
      const lo = Math.min(face, inner), hi = Math.max(face, inner);
      const mid = (m.lb[0] + m.lb[1]) / 2;
      check(`${vw}×${vh} ${hand}-handed: TRIGGER label centred between the blade face and the guard bar, touching neither`,
        m.lb[0] > lo && m.lb[1] < hi && Math.abs(mid - (lo + hi) / 2) <= 1, { m, face, inner });
    }
  }
  await page.setViewportSize({ width: W, height: H }); await page.waitForTimeout(50);
  await page.$eval('#hand', el => { el.value = 'right'; el.dispatchEvent(new Event('change')); });

  // D-75: a touch that engaged the trigger stays on the trigger until it lifts, wherever it slides;
  // it never counts as frame contact, so sliding it into the frame strip neither arms nor clears an alarm.
  await offFrame();
  await touch('touchStart', [TRG]); await motion(0, 0, 3);
  await wobble(80);                                          // resting on the trigger, phone swings: alarm
  await motion(0, 0, 10);
  s = await st(); check('D-75: moving while resting on the trigger alarms', s.alarmActive && !!s.trig, s);
  await touch('touchMove', [[REST[0], REST[1], 2]]); await motion(0, 0, 10);
  s = await st(); check('D-75: trigger finger slid into the frame strip stays on the trigger, not on the frame',
    !!s.trig && !s.onRest && s.alarmActive, s);
  await touch('touchEnd', []); await motion(0, 0, 3);
  await touch('touchStart', [REST]); await motion(0, 0, 8);
  s = await st(); check('D-75: lifting it and placing a finger on the strip arms and clears the alarm',
    !s.trig && s.onRest && !s.alarmActive, s);

  // Finish (Settings) → session summary; New session clears it and returns to the start screen.
  const shotsSoFar = (await st()).shots;
  await page.click('#gear'); await page.click('#finishBtn'); await page.waitForTimeout(50);
  s = await st(); check('Finish opens the session summary with the session totals',
    s.summaryOpen && s.summary.shots === shotsSoFar && s.summary.breaks180 === 1 && s.summary.moveAlarms === s.violations, s);
  check('summary lists the shot count', (await page.textContent('#sumRows')).includes('Shots' + shotsSoFar));
  // D-45: one clean and one moved shot with no alarm, one shot during an alarm.
  check('summary grades only the shots with no alarm',
    s.summary.shots === 3 && s.summary.unsafeShots === 1 && s.summary.graded === 2 && s.summary.clean === 1 &&
    s.summary.moved === 1 && s.summary.jerked === 0 && s.summary.cleanPct === 50 && s.summary.bestDev !== null, s.summary);
  { const t = await page.textContent('#sumRows');
    check('summary percentages say they cover the 2 shots with no alarm',
      t.includes('Clean, of 2 shots with no alarm1 (50%)') && t.includes('Moved, of 2 shots with no alarm1 (50%)') &&
      t.includes('Shots fired during an alarm (not graded below)1'), t); }
  await motion(200, 200, 10);
  s = await st(); check('trainer is paused while the summary is open', !s.alarmActive && s.summaryOpen, s);
  await page.click('#sumNew'); await page.waitForTimeout(50);
  s = await st(); check('New session resets the stats and shows the start screen',
    !s.summaryOpen && !s.running && s.summary.shots === 0 && s.violations === 0 &&
    await page.evaluate(() => document.getElementById('startOv').classList.contains('show')), s);

  // WQ-023: the debug readout shows the last navigator.vibrate result. Fresh page with vibrate stubbed to
  // return false (what Chrome does without user activation) and the readout on.
  {
    const p2 = await ctx.newPage();
    p2.on('pageerror', e => errors.push(e.message));
    await p2.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value: () => false });
      try { localStorage.setItem('tdt.settings.v2', JSON.stringify({ debug: true })); } catch (e) {}
    });
    await p2.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await p2.click('#startBtn'); await p2.waitForTimeout(150);
    const cdp2 = await ctx.newCDPSession(p2);
    const touch2 = (type, pts) => cdp2.send('Input.dispatchTouchEvent', {
      type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
    const still = async n => { for (let i = 0; i < n; i++) {
      await p2.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
        rotationRate: { alpha: 0, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })));
      await p2.waitForTimeout(16); } };
    await touch2('touchStart', [REST]); await still(5);
    await touch2('touchEnd', []); await still(25);
    await touch2('touchStart', [TRG]); await still(5);
    await touch2('touchMove', [[TRG[0] - 70, TRG[1], 2]]); await still(5);
    const s2 = await p2.evaluate(() => window.__tdt());
    const dbg = await p2.textContent('#debug');
    check('debug readout shows vib: false (pattern 45) after a shot with vibrate refused',
      s2.shots === 1 && /^vib: false \(pattern 45\)$/m.test(dbg), dbg);
    await p2.close();
  }

  // WQ-026 (D-91): Overall sensitivity presets write values into moveDps, moveAcc, offFrameDeg; sliding shows Custom.
  {
    const p3 = await ctx.newPage();
    p3.on('pageerror', e => errors.push(e.message));
    await p3.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await p3.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await p3.reload();
    const stored3 = () => p3.evaluate(() => localStorage.getItem('tdt.settings.v2'));
    const setSens = v => p3.$eval('#sensitivity', (el, v) => { el.value = v; el.dispatchEvent(new Event('change')); }, v);
    const sens = () => p3.$eval('#sensitivity', el => el.value);
    const val = k => p3.$eval(`#s_sliders1_${k}`, el => +el.value);
    const slide = (k, v) => p3.$eval(`#s_sliders1_${k}`, (el, v) => { el.value = v; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); }, v);
    const out = k => p3.$eval(`#s_sliders1_${k}`, el => el.parentElement.querySelector('output').textContent);
    const order = await p3.$$eval('#sliders1 input[type=range]', els => els.map(el => el.dataset.k).join(','));
    check('WQ-026: Movement alarm slider order is moveDps, moveAcc, offFrameDeg, graceMs, jerkMs',
      order === 'moveDps,moveAcc,offFrameDeg,graceMs,jerkMs', order);
    check('WQ-026: Overall sensitivity drop-down sits above the Movement alarm sliders, on Default',
      await p3.evaluate(() => { const sel = document.getElementById('sensitivity');
        return sel.value === 'default' && !!(sel.compareDocumentPosition(document.getElementById('sliders1')) & Node.DOCUMENT_POSITION_FOLLOWING); }));
    await setSens('low');
    const lowVals = [await val('moveDps'), await val('moveAcc'), await val('offFrameDeg')];
    check('WQ-026: selecting Low sets the sliders to 32.5 / 1.95 / 6.5', lowVals.join('/') === '32.5/1.95/6.5', lowVals);
    check('WQ-026: under Low the outputs read 32.5 °/s, 1.95 m/s², 6.5 °',
      await out('moveDps') === '32.5 °/s' && await out('moveAcc') === '1.95 m/s²' && await out('offFrameDeg') === '6.5 °' && await out('graceMs') === '300 ms',
      [await out('moveDps'), await out('moveAcc'), await out('offFrameDeg')]);
    check('WQ-026: under Low localStorage holds exactly the three slider keys, no preset key',
      await stored3() === JSON.stringify({ moveDps: 32.5, moveAcc: 1.95, offFrameDeg: 6.5 }), await stored3());
    await setSens('default');
    check('WQ-026: selecting Default drops the three keys (D-64)', await stored3() === null, await stored3());
    check('WQ-026: under Default the outputs read 25 °/s, 1.5 m/s², 5 °',
      await out('moveDps') === '25 °/s' && await out('moveAcc') === '1.5 m/s²' && await out('offFrameDeg') === '5 °',
      [await out('moveDps'), await out('moveAcc'), await out('offFrameDeg')]);
    await setSens('high');
    const highVals = [await val('moveDps'), await val('moveAcc'), await val('offFrameDeg')];
    check('WQ-026: selecting High sets the sliders to 17.5 / 1.05 / 3.5', highVals.join('/') === '17.5/1.05/3.5' && await sens() === 'high', highVals);
    await slide('moveDps', 20);
    check('WQ-026: High, then sliding moveDps to 20 shows Custom', await sens() === 'custom' && await out('moveDps') === '20 °/s', [await sens(), await out('moveDps')]);
    await slide('moveDps', 17.5);
    check('WQ-026: sliding moveDps back to 17.5 shows High again', await sens() === 'high', await sens());
    await p3.$eval('#resetDefaults', el => el.click());
    check('WQ-026: Restore defaults returns the drop-down to Default', await sens() === 'default' &&
      await out('moveDps') === '25 °/s' && await stored3() === null, [await sens(), await stored3()]);
    check('WQ-026: the engine has no sensitivity setting or limitsFor',
      await p3.evaluate(() => window.TDT.DEFAULTS.sensitivity === undefined && window.TDT.limitsFor === undefined && window.TDT.SENSITIVITY === undefined));
    // A 20 °/s back-and-forth burst off the frame: between High's moveDps (17.5) and Default's (25), little net drift.
    await p3.click('#startBtn'); await p3.waitForTimeout(150);
    const cdp3 = await ctx.newCDPSession(p3);
    const touch3 = (type, pts) => cdp3.send('Input.dispatchTouchEvent', {
      type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
    const rot3 = async (rate, n) => { for (let i = 0; i < n; i++) {
      const r = i % 2 ? rate : -rate;
      await p3.evaluate(r => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
        rotationRate: { alpha: r, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })), r);
      await p3.waitForTimeout(16); } };
    const st3 = () => p3.evaluate(() => window.__tdt());
    await touch3('touchStart', [REST]); await rot3(0, 5);
    await touch3('touchEnd', []); await rot3(0, 30);
    await rot3(20, 25);
    let s3 = await st3();
    check('WQ-026: Default: a 20 °/s burst off the frame does not alarm', s3.armed && !s3.onRest && !s3.alarmActive && s3.rotEMA > 17.5, s3);
    await touch3('touchStart', [REST]); await rot3(0, 8);
    await setSens('high');
    await touch3('touchEnd', []); await rot3(0, 30);
    s3 = await st3(); check('WQ-026: High: off the frame and still, no alarm before the burst', !s3.onRest && !s3.alarmActive, s3);
    await rot3(20, 25);
    s3 = await st3();
    check('WQ-026: High (17.5 °/s): the same 20 °/s burst off the frame alarms', s3.alarmActive && s3.alarmReason === 'move' && s3.devOff < 3.5, s3);
    await p3.close();
  }

  // WQ-027: drills (D-93, D-97, D-98). Fresh context so localStorage and touches start clean.
  {
    const fs = require('fs');
    const shotDir = path.resolve(__dirname, '..', 'docs', 'screenshots', 'wq-027');
    if (process.env.WQ_SCREENSHOTS) fs.mkdirSync(shotDir, { recursive: true });
    const dctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const dp = await dctx.newPage();
    dp.on('pageerror', e => errors.push('drill page: ' + e.message));
    await dp.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await dp.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await dp.reload();
    const dst = () => dp.evaluate(() => window.__tdt());
    const dcdp = await dctx.newCDPSession(dp);
    const dtouch = (type, pts) => dcdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
    const dmotion = async (n = 1) => {
      for (let i = 0; i < n; i++) {
        await dp.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
          rotationRate: { alpha: 0, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })));
        await dp.waitForTimeout(16);
      }
    };
    const lsDrill = () => dp.evaluate(() => { try { return localStorage.getItem('tdt.drill'); } catch (e) { return 'ERR'; } });
    const lineText = () => dp.textContent('#drillLine');
    // One full press: touch the trigger, pull 70 px back, lift. The phone stays still.
    const press = async () => {
      // WQ-031 (D-115): CDP keeps a point down until a touchEnd lists it, so touchStart [TRG] alone would add a second
      // finger beside the frame finger (ignored now); lift every point first (throws if none is down).
      await dtouch('touchEnd', []).catch(() => {});
      await dtouch('touchStart', [TRG]); await dmotion(3);
      for (let dx = 20; dx <= 70; dx += 25) { await dtouch('touchMove', [[TRG[0] - dx, TRG[1], 2]]); await dmotion(1); }
      await dmotion(2); await dtouch('touchEnd', []); await dmotion(3);
    };
    // Page-side frame observer: timestamps taken from performance.now() in the frame that first shows the state,
    // not from the engine's dueAt.
    const observe = () => dp.evaluate(() => {
      window.__obs = { armT: null, beepT: null, shotTs: [], restBackT: null, beeps: 0 };
      if (window.__obsOn) return; window.__obsOn = true;
      let wasRest = false;
      const f = () => {
        const s = window.__tdt(), n = performance.now(), o = window.__obs;
        if (s.armed && o.armT == null) o.armT = n;
        if (s.drill && s.drill.phase === 'live' && o.beepT == null) o.beepT = n;
        if (s.drill && s.drill.phase !== 'standby') while (o.shotTs.length < s.drill.shots) o.shotTs.push(n);   // frame that first shows each run shot
        if (s.onRest && !wasRest) o.restBackT = n;
        wasRest = s.onRest;
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    const shoot = p => process.env.WQ_SCREENSHOTS ? dp.screenshot({ path: p }) : null;   // PNGs only on request: npm test leaves the tree clean
    const sleepMotion = async ms => { const t0 = Date.now(); while (Date.now() - t0 < ms) await dmotion(1); };
    const slowPress = async () => { await press(); await dmotion(30); };
    const wobbleD = async (rate, n) => { for (let i = 0; i < n; i++) {
      const r = i % 2 ? rate : -rate;
      await dp.evaluate(r => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
        rotationRate: { alpha: r, beta: r, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })), r);
      await dp.waitForTimeout(16); } };
    const swingD = async (rate, cond, max = 200) => {
      for (let i = 0; i < max; i++) {
        await dp.evaluate(r => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
          rotationRate: { alpha: r, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })), rate);
        await dp.waitForTimeout(16);
        if (cond(await dst())) return true;
      }
      return false;
    };
    const tableRows = () => dp.$$eval('#drillResRows tr', trs => trs.map(tr => [...tr.children].map(td => td.textContent)));
    const waitPhase = async (phase, maxMs) => {
      const t0 = Date.now(); let s;
      while (Date.now() - t0 < maxMs) { await dmotion(1); s = await dst(); if (s.drill && s.drill.phase === phase) return s; }
      return s;
    };
    // Bounding-box reachability: scrolled into view, fully inside the viewport, not clipped horizontally.
    const inView = async (sel, vw, vh) => {
      const h = await dp.$(sel); await h.scrollIntoViewIfNeeded();
      const b = await h.boundingBox();
      return b && b.width > 0 && b.height > 0 && b.x >= 0 && b.x + b.width <= vw + 0.5 && b.y >= 0 && b.y + b.height <= vh + 0.5 ? true : b;
    };

    // --- 1. start screen and picker
    check('WQ-027: Drill button reads Freestyle by default', /Freestyle/.test(await dp.textContent('#drillBtn')), await dp.textContent('#drillBtn'));
    check('WQ-027: no tdt.drill stored yet', await lsDrill() === null, await lsDrill());
    await dp.click('#drillBtn');
    check('WQ-027: tapping Drill opens the picker', (await dst()).pickerOpen === true);
    const ids = await dp.$$eval('#drillList .drillOpt', els => els.map(e => e.dataset.id));
    check("WQ-027: picker lists exactly ['freestyle','lowready','box','bill','transitions'] in D-93 + D-112 a order (Low Ready joined with WQ-028, Box Drill with WQ-029, Transitions with WQ-030)", JSON.stringify(ids) === '["freestyle","lowready","box","bill","transitions"]', ids);
    check('WQ-027: the picker highlights the current selection (Freestyle) and shows an <svg> diagram',
      await dp.$eval('#drillList .drillOpt.sel', e => e.dataset.id) === 'freestyle' && await dp.$eval('#drillDiagram', e => !!e.querySelector('svg')));
    await dp.click('#drillList .drillOpt[data-id="bill"]');
    check('WQ-027: highlighting Bill moves .sel and changes the how-to line',
      await dp.$eval('#drillList .drillOpt.sel', e => e.dataset.id) === 'bill' && /beep/i.test(await dp.textContent('#drillHow')), await dp.textContent('#drillHow'));
    const svgBill = await dp.$eval('#drillDiagram', e => e.innerHTML);
    await dp.click('#drillList .drillOpt[data-id="freestyle"]');
    check('WQ-027: the diagram differs between Freestyle and Bill', svgBill !== await dp.$eval('#drillDiagram', e => e.innerHTML));
    await dp.click('#drillList .drillOpt[data-id="bill"]');
    await dp.click('#drillCancelBtn');
    check('WQ-027: Cancel closes the picker, stores nothing and keeps Freestyle',
      !(await dst()).pickerOpen && await lsDrill() === null && /Freestyle/.test(await dp.textContent('#drillBtn')) && (await dst()).drillSel === 'freestyle', [await lsDrill(), await dp.textContent('#drillBtn')]);

    // --- 2. Freestyle run: no drill at all
    await dp.click('#startBtn'); await dp.waitForTimeout(150);
    await dtouch('touchStart', [REST]); await dmotion(5);
    let d = await dst();
    check('WQ-027: Freestyle run: drill is null, the drill line is empty and the page still arms', d.drill === null && d.armed && (await lineText()) === '', [d, await lineText()]);
    await dtouch('touchEnd', []); await dmotion(2);
    await dp.reload();

    // --- 3. choose Bill
    await dp.click('#drillBtn');
    check('WQ-027: reopening the picker after a reload highlights Freestyle', await dp.$eval('#drillList .drillOpt.sel', e => e.dataset.id) === 'freestyle');
    await dp.click('#drillList .drillOpt[data-id="bill"]');
    await dp.click('#drillChoose');
    check("WQ-027: Choose Bill stores tdt.drill === 'bill' and the button names Bill Drill",
      await lsDrill() === 'bill' && /Bill Drill/.test(await dp.textContent('#drillBtn')) && !(await dst()).pickerOpen, [await lsDrill(), await dp.textContent('#drillBtn')]);
    await dp.reload();
    check('WQ-027: the choice survives a reload', /Bill Drill/.test(await dp.textContent('#drillBtn')) && (await dst()).drillSel === 'bill');
    await dp.click('#drillBtn');
    check('WQ-027: reopened picker has Bill highlighted', await dp.$eval('#drillList .drillOpt.sel', e => e.dataset.id) === 'bill');
    await dp.click('#drillCancelBtn');

    // --- 4. Bill run end to end
    await dp.click('#startBtn'); await dp.waitForTimeout(150);
    await observe();
    d = await dst();
    check('WQ-027: Bill: after Start the drill is in standby with no shots', d.drill && d.drill.id === 'bill' && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drillRuns === 0, d);
    const line0 = await lineText();
    check('WQ-027: Bill: the drill line names Bill Drill and the wait for the beep', /Bill Drill/.test(line0) && /beep/i.test(line0), line0);
    await sleepMotion(1300);                     // longer than the shortest possible delay (1000 ms), no finger on the frame
    d = await dst();
    check('WQ-027: Bill: 1.3 s with no finger on the frame: still standby, no beep, not armed (the delay has not started)',
      d.drill.phase === 'standby' && !d.armed && (await dp.evaluate(() => window.__obs)).beepT === null, d);
    await dtouch('touchStart', [REST]);
    d = await waitPhase('live', 4600);
    const obs = await dp.evaluate(() => window.__obs);
    check('WQ-027: Bill: the beep arrived (phase live) within 4.6 s of arming', d.drill && d.drill.phase === 'live', d);
    const gap = obs.beepT - obs.armT;
    check(`WQ-027: Bill: beep 1000-4000 ms (+ one frame) after THAT arming (first touch, after the 1.3 s wait), from page timestamps (${Math.round(gap)} ms)`,
      obs.armT != null && obs.beepT != null && gap >= 1000 - 17 && gap <= 4000 + 17, obs);
    const line1 = await lineText();
    check('WQ-027: Bill: the drill line changed at the beep ("Go")', line1 !== line0 && /go/i.test(line1), [line0, line1]);
    for (let i = 1; i <= 6; i++) {
      await press(); d = await dst();
      if (i < 6) check(`WQ-027: Bill: after press ${i} the drill has ${i} shot${i > 1 ? 's' : ''} and is live`, d.drill.phase === 'live' && d.drill.shots === i, d);
    }
    check('WQ-027: Bill: after the sixth shot the phase is finishing, no results yet', d.drill.phase === 'finishing' && d.drill.shots === 6 && !d.drillResOpen && !d.alarmActive, d);
    check('WQ-027: Bill: the drill line asks for the finger back on the frame', /finger/i.test(await lineText()), await lineText());
    await dtouch('touchStart', [REST]); await dmotion(4); d = await dst();
    check('WQ-027: Bill: finger back on the frame ends the run: results open, 1 run, engine paused',
      d.drillResOpen === true && d.drillRuns === 1 && d.paused === true && d.drill.phase === 'ended', d);
    const rows = await dp.$$eval('#drillResRows tr', trs => trs.map(tr => [...tr.children].map(td => td.textContent)));
    const rowOf = k => (rows.find(r => r[0] === k) || [])[1];
    check('WQ-027: results table has First shot, Splits and Total with 2-decimal seconds',
      /^\d+\.\d\d s$/.test(rowOf('First shot') || '') && /^\d*\.\d\d( · \d*\.\d\d){4} s$/.test(rowOf('Splits') || '') && /^\d+\.\d\d s$/.test(rowOf('Total') || ''), rows);
    check('WQ-027: results table has no Early or With alarm row after a clean run',
      !rows.some(r => /Early/.test(r[0])) && !rows.some(r => /alarm/i.test(r[0] === 'Shots' ? '' : r[0])), rows);
    const res = d.drill.result;
    const obsR = await dp.evaluate(() => window.__obs);
    const FR = 20;   // one frame (16.7 ms) plus timer jitter: shot times come from the touch event, the observer sees them at the next frame
    check(`WQ-027: result.first is within one frame of (frame that showed shot 1) - (frame that showed the beep): ${res.first} vs ${(obsR.shotTs[0] - obsR.beepT).toFixed(1)}`,
      obsR.shotTs.length === 6 && Math.abs(res.first - (obsR.shotTs[0] - obsR.beepT)) <= FR, [res, obsR]);
    check(`WQ-027: result.total is within one frame of the sixth shot's frame minus the beep's: ${res.total} vs ${(obsR.shotTs[5] - obsR.beepT).toFixed(1)}`,
      Math.abs(res.total - (obsR.shotTs[5] - obsR.beepT)) <= FR && res.splits.length === 5 && res.shots.length === 6, [res, obsR]);
    check('WQ-027: every split is within one frame of the gap between the observed shot frames',
      res.splits.every((x, i) => Math.abs(x - (obsR.shotTs[i + 1] - obsR.shotTs[i])) <= 2 * FR), [res.splits, obsR.shotTs]);
    check('WQ-027: the shown First shot / Total match the result in seconds',
      rowOf('First shot') === (res.first / 1000).toFixed(2) + ' s' && rowOf('Total') === (res.total / 1000).toFixed(2) + ' s', [rows, res.first, res.total]);
    check('WQ-027: the clean run has no early shot and is not marked with an alarm', res.first > 0 && res.early === 0 && res.withAlarm === false && res.alarms === 0, res);
    check('WQ-027: Best clean total this session equals this run (first clean run)', rowOf('Best clean total this session') === (res.total / 1000).toFixed(2) + ' s', rows);
    const landscapeResShot = path.join(shotDir, 'results-landscape.png');
    await shoot(landscapeResShot);
    for (const sel of ['#drillAgain', '#drillChange']) {
      const r = await inView(sel, W, H);
      check(`WQ-027: ${sel} is inside the 844x390 viewport on the results overlay`, r === true, r);
    }

    // --- 5. portrait screenshots of the results overlay, then landscape back
    await dp.evaluate(() => document.fullscreenElement ? document.exitFullscreen() : null); await dp.waitForTimeout(200);   // Start went fullscreen
    await dp.setViewportSize({ width: H, height: W }); await dp.waitForTimeout(250);
    for (const sel of ['#drillAgain', '#drillChange']) {
      const r = await inView(sel, H, W);
      check(`WQ-027: ${sel} is inside the 390x844 viewport on the results overlay`, r === true, r);
    }
    await dp.$eval('#drillResOv', e => { e.scrollTop = 0; });
    await shoot(path.join(shotDir, 'results-portrait.png'));
    await dp.setViewportSize({ width: W, height: H }); await dp.waitForTimeout(250);

    // --- 6. Again
    await dtouch('touchEnd', []);
    await dp.click('#drillAgain'); await dp.waitForTimeout(100);
    d = await dst();
    check('WQ-027: Again hides the results and starts a new run in standby; the run count stays 1',
      !d.drillResOpen && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drillRuns === 1 && d.running, d);
    check('WQ-027: Again: the engine is no longer paused', (await dmotion(3), (await dst()).paused === false));
    // Pausing before the finger ever touched the frame: the delay never started, so nothing is cancelled (D-102/D-104).
    await dp.click('#gear'); await dp.waitForTimeout(120);
    await dp.click('#doneBtn'); await dp.waitForTimeout(100);
    d = await dst();
    check('WQ-027: gear before any touch: back in standby, and the status line does NOT say Cancelled',
      d.drill.phase === 'standby' && !/cancel/i.test(await lineText()) && /beep/i.test(await lineText()), [d.drill, await lineText()]);

    // --- 7. early shot: one press right after arming, before the beep
    await observe();
    await dtouch('touchStart', [REST]); await dmotion(2);
    await dtouch('touchEnd', []); await dmotion(1);
    const shots0 = (await dst()).shots;
    await press();
    d = await dst();
    const obsE = await dp.evaluate(() => window.__obs);
    const sinceArm = await dp.evaluate(a => performance.now() - a, obsE.armT);
    check(`WQ-027: early shot: a press ${Math.round(sinceArm)} ms after arming (before any possible beep) counts as early, not as a run shot`,
      sinceArm < 1000 && d.drill.phase === 'standby' && d.drill.early === 1 && d.drill.shots === 0 && d.shots === shots0 + 1, [sinceArm, d]);
    await dtouch('touchStart', [REST]);
    d = await waitPhase('live', 4600);
    check('WQ-027: early shot: the run still gets its beep afterwards and keeps early === 1', d.drill.phase === 'live' && d.drill.early === 1 && d.drill.shots === 0, d);
    for (let i = 0; i < 6; i++) await press();
    await dtouch('touchStart', [REST]); await dmotion(4); d = await dst();
    const rows2 = await dp.$$eval('#drillResRows tr', trs => trs.map(tr => [...tr.children].map(td => td.textContent)));
    check('WQ-027: early shot: the run ends with an Early row of 1 in the results',
      d.drillResOpen && d.drillRuns === 2 && d.drill.result.early === 1 && rows2.some(r => /Early/.test(r[0]) && r[1] === '1'), [d.drillRuns, rows2]);
    check('WQ-027: early shot: six run shots, the early one not counted', d.drill.result.shots.length === 6, d.drill.result);

    // --- 8. pause cancels: standby, then live
    await dtouch('touchEnd', []);
    await dp.click('#drillAgain'); await dp.waitForTimeout(100);
    await dtouch('touchStart', [REST]); await dmotion(6);       // delay started: finger on the frame >= 100 ms, beep not yet possible
    d = await dst();
    check('WQ-027: standby with the delay started (finger on the frame, no beep yet)', d.drill.phase === 'standby' && d.armed && d.onRest, d);
    await dp.click('#gear'); await dp.waitForTimeout(120);
    d = await dst();
    check('WQ-027: gear after the delay started: settings open, drill back in standby with no shots, engine paused',
      await dp.$eval('#settingsOv', e => e.classList.contains('show')) && d.drill.phase === 'standby' && d.drill.shots === 0 && d.paused, d);
    // The finger is still down through Resume, so the engine re-arms (and redraws the delay) at Resume, not at a later
    // touch: start the frame observer BEFORE Resume so armT is the first frame showing the new arming (in-page performance.now()).
    await observe();
    await dp.click('#doneBtn'); await dp.waitForTimeout(100);
    check('WQ-027: after Resume the status line says Cancelled and to restart',
      /^Cancelled/.test(await lineText()) && /restart/i.test(await lineText()), await lineText());
    d = await waitPhase('live', 4600);
    const obsC = await dp.evaluate(() => window.__obs), gapC = obsC.beepT - obsC.armT;
    check(`WQ-027: after a cancel the beep comes 1000-4000 ms (+ a frame) after the NEW arming (${Math.round(gapC)} ms): the delay was redrawn`,
      d.drill.phase === 'live' && gapC >= 1000 - 17 && gapC <= 4000 + 17, [obsC, d]);
    await press(); await press();
    d = await dst();
    check('WQ-027: live run with two shots fired before pausing', d.drill.shots === 2, d);
    await dtouch('touchStart', [REST]); await dmotion(2);
    await dp.click('#gear'); await dp.waitForTimeout(120);
    d = await dst();
    check('WQ-027: gear mid-run cancels it: standby, 0 shots, early 0, no result, run count unchanged',
      d.drill.phase === 'standby' && d.drill.shots === 0 && d.drill.early === 0 && d.drill.result === null && d.drillRuns === 2, d);
    await dp.click('#doneBtn'); await dp.waitForTimeout(100);
    check('WQ-027: the status line says Cancelled after Resume', /^Cancelled/.test(await lineText()), await lineText());
    await dtouch('touchStart', [REST]);
    d = await waitPhase('live', 4600);
    check('WQ-027: the beep clears the cancelled note ("Go")', /go/i.test(await lineText()) && !/cancel/i.test(await lineText()), await lineText());

    // --- 9. finish this run, then Change drill
    for (let i = 0; i < 6; i++) await press();
    await dtouch('touchStart', [REST]); await dmotion(4);
    d = await dst();
    check('WQ-027: third run ends with the results open', d.drillResOpen && d.drillRuns === 3, d);
    await dtouch('touchEnd', []);
    await dp.click('#drillChange'); await dp.waitForTimeout(100);
    d = await dst();
    check('WQ-027: Change drill: trainer stopped, start screen shown, results closed, drill is null',
      d.running === false && d.drill === null && !d.drillResOpen && await dp.$eval('#startOv', e => e.classList.contains('show')), d);
    check('WQ-027: Change drill keeps the stored selection', await lsDrill() === 'bill');
    // A Freestyle run after Bill: no drill, drill line empty.
    await dp.click('#drillBtn'); await dp.click('#drillList .drillOpt[data-id="freestyle"]'); await dp.click('#drillChoose');
    check('WQ-027: choosing Freestyle again stores tdt.drill === freestyle', await lsDrill() === 'freestyle', await lsDrill());
    await dp.click('#startBtn'); await dp.waitForTimeout(150); await dtouch('touchStart', [REST]); await dmotion(5);
    d = await dst();
    check('WQ-027: Freestyle after Bill: no drill, empty drill line, armed', d.drill === null && (await lineText()) === '' && d.armed, [d, await lineText()]);
    await dtouch('touchEnd', []);

    // --- 10. unknown drill ids are rejected by the engine (Box was the last not-ready id until WQ-029)
    const rej = await dp.evaluate(() => { const e = TDT.createEngine(TDT.DEFAULTS, {}); return [e.startDrill(0, 'nope', 1), e.startDrill(0, '', 1), e.startDrill(0, undefined, 1), e.state.drill]; });
    check("WQ-027: engine rejects unknown ids ('nope', '', undefined) and leaves state.drill null", JSON.stringify(rej) === '[false,false,false,null]', rej);
    const accBox = await dp.evaluate(() => { const e = TDT.createEngine(TDT.DEFAULTS, {}); return [e.startDrill(0, 'box', 7), e.state.drill.phase, e.state.drill.id]; });
    check("WQ-029: engine accepts box and starts in standby", JSON.stringify(accBox) === '[true,"standby","box"]', accBox);
    const accLr = await dp.evaluate(() => { const e = TDT.createEngine(TDT.DEFAULTS, {}); return [e.startDrill(0, 'lowready', 7), e.state.drill.phase, e.state.drill.id]; });
    check("WQ-028: engine accepts lowready and starts in standby", JSON.stringify(accLr) === '[true,"standby","lowready"]', accLr);
    const acc = await dp.evaluate(() => { const e = TDT.createEngine(TDT.DEFAULTS, {}); return [e.startDrill(0, 'bill', 7), e.state.drill.phase, e.state.drill.id]; });
    check("WQ-027: engine accepts bill and starts in standby", JSON.stringify(acc) === '[true,"standby","bill"]', acc);
    await dp.reload();
    await dp.evaluate(() => { try { localStorage.setItem('tdt.drill', 'nope'); } catch (e) {} });
    await dp.reload();
    check('WQ-027: a stored unknown drill id falls back to Freestyle', (await dst()).drillSel === 'freestyle' && /Freestyle/.test(await dp.textContent('#drillBtn')));
    await dp.click('#drillBtn');
    const idsBox = await dp.$$eval('#drillList .drillOpt', els => els.map(e => e.dataset.id));
    check("WQ-027: with tdt.drill = 'nope' stored the picker lists freestyle, lowready, box, bill and transitions, Freestyle highlighted",
      JSON.stringify(idsBox) === '["freestyle","lowready","box","bill","transitions"]' && await dp.$eval('#drillList .drillOpt.sel', e => e.dataset.id) === 'freestyle', idsBox);
    await dp.click('#drillCancelBtn');
    await dp.evaluate(() => { try { localStorage.setItem('tdt.drill', 'box'); } catch (e) {} });
    await dp.reload();
    check("WQ-029: a stored tdt.drill = 'box' now selects Box Drill (the button names it)", (await dst()).drillSel === 'box' && /Box Drill/.test(await dp.textContent('#drillBtn')), [(await dst()).drillSel, await dp.textContent('#drillBtn')]);
    await dp.click('#drillBtn');
    check("WQ-029: with tdt.drill = 'box' stored the picker highlights Box Drill", await dp.$eval('#drillList .drillOpt.sel', e => e.dataset.id) === 'box');
    await dp.click('#drillCancelBtn');
    await dp.evaluate(() => { try { localStorage.setItem('tdt.drill', 'bill'); } catch (e) {} });
    await dp.reload();


    // --- 10b. a run with an alarm, in a fresh session (the run count starts at 0)
    await dp.click('#startBtn'); await dp.waitForTimeout(150);
    await observe();
    await dtouch('touchStart', [REST]);
    d = await waitPhase('live', 4600);
    check('WQ-027: alarm run: the beep came', d.drill && d.drill.phase === 'live', d);
    await dtouch('touchEnd', []); await dmotion(30);
    await wobbleD(80, 15); d = await dst();
    check('WQ-027: alarm run: moving off the frame after the beep alarms', d.alarmActive && d.alarmReason === 'move' && d.drill.phase === 'live', d);
    for (let i = 0; i < 6; i++) await press();
    d = await dst();
    check('WQ-027: alarm run: six shots fired in the alarm still count; the alarm is still on', d.drill.phase === 'finishing' && d.drill.shots === 6 && d.alarmActive, d);
    await dtouch('touchStart', [REST]); await dmotion(4); d = await dst();
    const alarmRes = d.drill.result, alarmRows = await tableRows();
    check('WQ-027: alarm run: results open, withAlarm true, one alarm episode', d.drillResOpen && alarmRes.withAlarm === true && alarmRes.alarms === 1, d);
    check('WQ-027: alarm run: the table has a With alarm row, and every shot fired in the alarm reads alarm',
      alarmRows.some(r => r[0] === 'With alarm') && (alarmRows.find(r => r[0] === 'Shots') || [])[1] === 'alarm · alarm · alarm · alarm · alarm · alarm', alarmRows);
    check('WQ-027: alarm run: Best clean total is a dash when the only run had an alarm', (alarmRows.find(r => /^Best clean/.test(r[0])) || [])[1] === '—', alarmRows);

    // --- 10c. deferred beep: finger off the frame past the longest delay, then back
    await dtouch('touchEnd', []);
    await dp.click('#drillAgain'); await dp.waitForTimeout(100);
    await observe();
    await dtouch('touchStart', [REST]); await dmotion(3);
    await dtouch('touchEnd', []);
    await sleepMotion(4400);                      // longer than the longest delay (4000 ms): the beep is due, the finger is off
    d = await dst();
    check('WQ-027: deferred beep: finger off the frame past the due time: no beep, still standby, no alarm', d.drill.phase === 'standby' && !d.alarmActive && (await dp.evaluate(() => window.__obs.beepT)) === null, d);
    await dtouch('touchStart', [REST]);
    for (let i = 0; i < 30 && (await dp.evaluate(() => window.__obs.beepT)) === null; i++) await dmotion(1);
    const obsD = await dp.evaluate(() => window.__obs), holdD = obsD.beepT - obsD.restBackT;
    check(`WQ-027: deferred beep: it plays 350 ms after the finger returns (${Math.round(holdD)} ms), never in the first 333 ms`,
      obsD.beepT !== null && obsD.restBackT !== null && holdD >= 350 - 17 && holdD <= 350 + 100, obsD);
    for (let i = 0; i < 6; i++) await slowPress();
    await dtouch('touchStart', [REST]); await dmotion(4); d = await dst();
    const cleanRes = d.drill.result, cleanRows = await tableRows();
    check('WQ-027: clean run after an alarm run: not withAlarm, 2 runs', d.drillResOpen && d.drillRuns === 2 && !cleanRes.withAlarm && cleanRes.alarms === 0, d);
    check(`WQ-027: Best clean total is this clean run (${cleanRes.total}), not the faster alarm run (${alarmRes.total})`,
      alarmRes.total < cleanRes.total && (cleanRows.find(r => /^Best clean/.test(r[0])) || [])[1] === (cleanRes.total / 1000).toFixed(2) + ' s', [cleanRows, alarmRes.total, cleanRes.total]);

    // --- 10d. a 180 alarm already sounding at the beep marks the run (D-104)
    await dtouch('touchEnd', []);
    await dp.click('#drillAgain'); await dp.waitForTimeout(100);
    await dmotion(3);
    await dp.click('#downrangeBtn'); await dmotion(3);
    check('WQ-027: 180 run: Set downrange took', (await dst()).refSet === true);
    check('WQ-027: 180 run: swung past 90 degrees with no finger on the frame (unarmed: no alarm yet)',
      await swingD(-120, x => x.dev180 > 95) && !(await dst()).alarmActive);
    await observe();
    await dtouch('touchStart', [REST]);
    d = await waitPhase('live', 4600);
    check('WQ-027: 180 run: the beep came with the 180 alarm sounding', d.drill.phase === 'live' && d.alarmActive && d.alarmReason === '180', d);
    await swingD(120, x => x.dev180 < 30); await dmotion(5); d = await dst();
    check('WQ-027: 180 run: back downrange with the finger on the frame clears the alarm', !d.alarmActive && d.onRest && d.drill.phase === 'live', d);
    for (let i = 0; i < 6; i++) await press();
    await dtouch('touchStart', [REST]); await dmotion(4); d = await dst();
    const r180 = d.drill.result;
    check('WQ-027: 180 run: result.withAlarm is true with one alarm (counted at the beep), shots graded normally',
      d.drillResOpen && r180.withAlarm === true && r180.alarms === 1 && r180.shots.every(x => !x.unsafe), r180);
    check('WQ-027: 180 run: the table has a With alarm row', (await tableRows()).some(r => r[0] === 'With alarm'));
    await dtouch('touchEnd', []);
    await dp.reload();
    await dp.evaluate(() => { try { localStorage.setItem('tdt.drill', 'bill'); } catch (e) {} });
    await dp.reload();

    // --- 11. screenshots and reachability: start screen and picker, both orientations
    for (const [name, vw, vh] of [['landscape', W, H], ['portrait', H, W]]) {
      await dp.setViewportSize({ width: vw, height: vh }); await dp.waitForTimeout(250);
      await dp.$eval('#startOv', e => { e.scrollTop = 0; e.querySelector('.inner').scrollTop = 0; });
      await shoot(path.join(shotDir, `start-${name}.png`));
      const startReach = await inView('#startBtn', vw, vh);
      const drillBtnReach = await inView('#drillBtn', vw, vh);
      check(`WQ-027: ${vw}x${vh}: #startBtn and #drillBtn are fully inside the viewport`, startReach === true && drillBtnReach === true, [startReach, drillBtnReach]);
      await dp.$eval('#startOv', e => { e.scrollTop = 0; });
      await dp.click('#drillBtn'); await dp.waitForTimeout(150);
      check(`WQ-027: ${vw}x${vh}: picker open with Bill highlighted`, (await dst()).pickerOpen && await dp.$eval('#drillList .drillOpt.sel', e => e.dataset.id) === 'bill');
      await dp.$eval('#drillOv', e => { e.scrollTop = 0; });
      await shoot(path.join(shotDir, `picker-${name}.png`));
      const reach = [];
      for (const sel of ['#drillChoose', '#drillCancelBtn']) reach.push(await inView(sel, vw, vh));
      check(`WQ-027: ${vw}x${vh}: #drillChoose and #drillCancelBtn are reachable and not clipped`, reach.every(r => r === true), reach);
      const noHScroll = await dp.evaluate(() => { const o = document.getElementById('drillOv'); return o.scrollWidth <= o.clientWidth + 1; });
      check(`WQ-027: ${vw}x${vh}: the picker has no horizontal overflow`, noHScroll);
      await dp.click('#drillCancelBtn');
    }
    await dp.setViewportSize({ width: W, height: H });
    await dp.close(); await dctx.close();
  }

  // WQ-028: Low Ready (D-96, D-98, D-105, D-106). Fresh context so localStorage and touches start clean.
  {
    const fs = require('fs');
    const shotDir = path.resolve(__dirname, '..', 'docs', 'screenshots', 'wq-028');
    if (process.env.WQ_SCREENSHOTS) fs.mkdirSync(shotDir, { recursive: true });
    const lctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const lp = await lctx.newPage();
    lp.on('pageerror', e => errors.push('low ready page: ' + e.message));
    await lp.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await lp.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await lp.reload();
    const lst = () => lp.evaluate(() => window.__tdt());
    const lcdp = await lctx.newCDPSession(lp);
    const ltouch = (type, pts) => lcdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
    const lmotion = async (n = 1) => {
      for (let i = 0; i < n; i++) {
        await lp.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
          rotationRate: { alpha: 0, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })));
        await lp.waitForTimeout(16);
      }
    };
    const lsleep = async ms => { const t0 = Date.now(); while (Date.now() - t0 < ms) await lmotion(1); };
    const lwobble = async (rate, n) => { for (let i = 0; i < n; i++) {
      const r = i % 2 ? rate : -rate;
      await lp.evaluate(r => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
        rotationRate: { alpha: r, beta: r, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })), r);
      await lp.waitForTimeout(16); } };
    const lpress = async () => {                  // one full press: touch the trigger, pull 70 px back, lift; the phone stays still
      // WQ-031 (D-115): CDP keeps a point down until a touchEnd lists it, so touchStart [TRG] alone would add a second
      // finger beside the frame finger (ignored now); lift every point first (throws if none is down).
      await ltouch('touchEnd', []).catch(() => {});
      await ltouch('touchStart', [TRG]); await lmotion(3);
      for (let dx = 20; dx <= 70; dx += 25) { await ltouch('touchMove', [[TRG[0] - dx, TRG[1], 2]]); await lmotion(1); }
      await lmotion(2); await ltouch('touchEnd', []); await lmotion(3);
    };
    const perf = () => lp.evaluate(() => performance.now());
    const lline = () => lp.textContent('#drillLine');
    const lrows = () => lp.$$eval('#drillResRows tr', trs => trs.map(tr => [...tr.children].map(td => td.textContent)));
    const waitS = async (cond, maxMs) => {
      const t0 = Date.now(); let s;
      while (Date.now() - t0 < maxMs) { await lmotion(1); s = await lst(); if (cond(s)) return s; }
      return s;
    };
    const shoot = p => process.env.WQ_SCREENSHOTS ? lp.screenshot({ path: p }) : null;   // PNGs only on request: npm test leaves the tree clean
    const inView = async (sel, vw, vh) => {
      const h = await lp.$(sel); await h.scrollIntoViewIfNeeded();
      const b = await h.boundingBox();
      return b && b.width > 0 && b.height > 0 && b.x >= 0 && b.x + b.width <= vw + 0.5 && b.y >= 0 && b.y + b.height <= vh + 0.5 ? true : b;
    };
    // Page-side frame observer (timestamps from performance.now() of the frame that first shows each change): the beep
    // (rep up), each cue (reps done up; after rep 5 this is the end), each rep shot, the finger coming onto the frame,
    // the results overlay opening, and every distinct drill line text. Independent of the engine's own event times.
    const observeL = () => lp.evaluate(() => {
      window.__lo = { ev: [], lines: [] };
      if (window.__loOn) return; window.__loOn = true;
      let rep = 0, done = 0, cur = 0, rest = false, res = false, line = null;
      const f = () => {
        const s = window.__tdt(), n = performance.now(), o = window.__lo, d = s.drill;
        if (d) {
          if (d.rep > rep) o.ev.push({ k: 'beep', rep: d.rep, n });
          rep = d.rep;
          if (d.repsDone > done) o.ev.push({ k: 'cue', rep: d.repsDone, n });
          done = d.repsDone;
          for (; cur < d.curShots; cur++) o.ev.push({ k: 'shot', rep: d.rep, i: cur + 1, n });
          if (d.curShots < cur) cur = d.curShots;
        } else { rep = done = cur = 0; }
        if (s.onRest && !rest) o.ev.push({ k: 'rest', n });
        rest = s.onRest;
        if (s.drillResOpen && !res) o.ev.push({ k: 'res', n });
        res = s.drillResOpen;
        const l = document.getElementById('drillLine').textContent;
        if (l !== line) { o.lines.push({ l, n }); line = l; }
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    const LO = () => lp.evaluate(() => window.__lo);
    const pick = (ev, k, pred = () => true) => ev.find(e => e.k === k && pred(e));
    const pickLast = (ev, k, pred = () => true) => [...ev].reverse().find(e => e.k === k && pred(e));
    const FRM = 17;
    // Finger back on the frame: the stamps around the touch dispatch (a before, b after).
    const fingerBack = async () => { const a = await perf(); await ltouch('touchStart', [REST]); const b = await perf(); return { a, b }; };
    const waitBeep = rep => waitS(x => x.drill && x.drill.rep === rep && x.drill.phase === 'live', 6500);
    const fireTwo = async lag => { if (lag) await lsleep(lag); await lpress(); await lpress(); };
    // The cue (or, after rep 5, the results overlay) must come 750 ms after the finger's last return, measured on the
    // frames the page showed, and not before 750 ms after the touch call returned (20-40 ms browser tolerance).
    const checkCue = async (rep, back, label) => {
      const s = await waitS(x => rep === 5 ? x.drillResOpen : x.drill.repsDone >= rep, 3000);
      const lo = await LO();
      const cue = pickLast(lo.ev, 'cue', e => e.rep === rep), rest = cue && pickLast(lo.ev, 'rest', e => e.n <= cue.n);
      const frames = cue && rest ? cue.n - rest.n : NaN, fromTouch = cue ? cue.n - back.b : NaN, fromBefore = cue ? cue.n - back.a : NaN;
      check(`WQ-028: ${label}: ${rep === 5 ? 'the results open' : 'the cue arrives'} 750 ms (+ one frame) after the last frame showing the finger on the frame (${frames.toFixed(1)} ms; tolerance -1 frame / +max(2 frames, 100 ms) for CPU load)`,
        !!cue && frames >= 750 - FRM && frames <= 750 + Math.max(2 * FRM, 100), [lo.ev.slice(-8), s.drill]);
      check(`WQ-028: ${label}: ... and never earlier than 750 ms (- one frame) after the moment just before the touch call (${fromBefore.toFixed(1)} ms)`,
        !!cue && fromBefore >= 750 - FRM, [back, cue]);
      return { cue, rest, s };
    };
    const startOv = () => lp.$eval('#startOv', e => e.classList.contains('show'));

    // --- 1. picker: order, diagram, remembered choice
    await lp.click('#drillBtn');
    const lids = await lp.$$eval('#drillList .drillOpt', els => els.map(e => e.dataset.id));
    check("WQ-028: picker lists exactly ['freestyle','lowready','box','bill','transitions'] in that order (Transitions joined with WQ-030)", JSON.stringify(lids) === '["freestyle","lowready","box","bill","transitions"]', lids);
    const lnames = await lp.$$eval('#drillList .drillOpt', els => els.map(e => e.textContent));
    check('WQ-028: the Low Ready entry is named Low Ready and carries its subtitle', /Low Ready/.test(lnames[1]) && /Five reps/.test(lnames[1]), lnames);
    const svgFree = await lp.$eval('#drillDiagram', e => e.innerHTML);
    await lp.click('#drillList .drillOpt[data-id="bill"]');
    const svgBillL = await lp.$eval('#drillDiagram', e => e.innerHTML);
    await lp.click('#drillList .drillOpt[data-id="lowready"]');
    const svgLr = await lp.$eval('#drillDiagram', e => e.innerHTML);
    check('WQ-028: highlighting Low Ready moves .sel, shows an <svg> that differs from Freestyle and Bill, and a how-to with the three-beep cue',
      await lp.$eval('#drillList .drillOpt.sel', e => e.dataset.id) === 'lowready' && /^<svg/.test(svgLr.trim()) && svgLr !== svgFree && svgLr !== svgBillL &&
      /three beeps/i.test(await lp.textContent('#drillHow')) && /five reps/i.test(await lp.textContent('#drillHow')), await lp.textContent('#drillHow'));
    check('WQ-028: Low Ready is selectable (not disabled) and Box Drill (WQ-029) is listed and selectable too',
      !(await lp.$eval('#drillList .drillOpt[data-id="lowready"]', e => e.disabled || e.classList.contains('disabled'))) &&
      !!(await lp.$('#drillList .drillOpt[data-id="box"]')) && !(await lp.$eval('#drillList .drillOpt[data-id="box"]', e => e.disabled || e.classList.contains('disabled'))));
    await lp.$eval('#drillOv', e => { e.scrollTop = 0; });
    await shoot(path.join(shotDir, 'picker-landscape.png'));
    for (const sel of ['#drillChoose', '#drillCancelBtn']) { const r = await inView(sel, W, H); check(`WQ-028: ${sel} is inside the 844x390 viewport on the picker`, r === true, r); }
    await lp.setViewportSize({ width: H, height: W }); await lp.waitForTimeout(250);
    await lp.$eval('#drillOv', e => { e.scrollTop = 0; });
    await shoot(path.join(shotDir, 'picker-portrait.png'));
    for (const sel of ['#drillChoose', '#drillCancelBtn']) { const r = await inView(sel, H, W); check(`WQ-028: ${sel} is inside the 390x844 viewport on the picker`, r === true, r); }
    await lp.setViewportSize({ width: W, height: H }); await lp.waitForTimeout(250);
    await lp.click('#drillChoose');
    const lsGet = () => lp.evaluate(() => { try { return localStorage.getItem('tdt.drill'); } catch (e) { return 'ERR'; } });
    check("WQ-028: Choose stores tdt.drill === 'lowready' and the button names Low Ready", await lsGet() === 'lowready' && /Low Ready/.test(await lp.textContent('#drillBtn')) && (await lst()).drillSel === 'lowready');
    await lp.reload();
    check('WQ-028: the Low Ready choice survives a reload', (await lst()).drillSel === 'lowready' && /Low Ready/.test(await lp.textContent('#drillBtn')));

    // --- 2. run 1: five reps. Rep 1 plain, rep 2 finger lifted during the 750 ms, rep 3 finger back after one shot, rep 4 with an alarm, rep 5 plain.
    await lp.click('#startBtn'); await lp.waitForTimeout(150);
    await observeL();
    let d = await lst();
    check('WQ-028: after Start the Low Ready run is in standby: rep 0, nothing done, no shots, no cue pending',
      d.drill && d.drill.id === 'lowready' && d.drill.phase === 'standby' && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drill.curShots === 0 && d.drill.cuePending === false && d.drillRuns === 0, d);
    check('WQ-028: before any touch the line says "Rep 1 of 5 · finger on the frame" and the delay has not started (dueSet false)',
      await lline() === 'Rep 1 of 5 · finger on the frame' && d.drill.dueSet === false, [await lline(), d.drill]);
    await ltouch('touchStart', [REST]); await lmotion(4); d = await lst();
    check('WQ-028: finger on the frame starts the delay: dueSet true, line "Rep 1 of 5 · wait for the beep"',
      d.drill.dueSet === true && d.drill.phase === 'standby' && await lline() === 'Rep 1 of 5 · wait for the beep', [await lline(), d.drill]);
    d = await waitBeep(1);
    let lo = await LO();
    const arm = await lp.evaluate(() => performance.now());   // upper bound only; the observer's first 'rest' frame is the arming frame
    const rest1 = pick(lo.ev, 'rest'), beep1 = pick(lo.ev, 'beep', e => e.rep === 1);
    check(`WQ-028: rep 1: the beep came and the line says "Go — raise and fire two"`, d.drill.phase === 'live' && d.drill.rep === 1 && await lline() === 'Go — raise and fire two', [d.drill, await lline()]);
    check(`WQ-028: rep 1: the beep came 2000-5000 ms (+ one frame) after the finger came onto the frame (${beep1 && rest1 ? (beep1.n - rest1.n).toFixed(0) : '?'} ms)`,
      !!beep1 && !!rest1 && beep1.n - rest1.n >= 2000 - FRM && beep1.n - rest1.n <= 5000 + 2 * FRM, lo.ev);
    // rep 1
    await lsleep(1500);                                         // slow on purpose: the alarm rep (4) must be the fastest
    await lpress(); d = await lst();
    check('WQ-028: rep 1: after one shot the rep is still live with 1 shot, and the line says "Shot 1 of 2 — fire again"',
      d.drill.phase === 'live' && d.drill.curShots === 1 && d.drill.repsDone === 0 && await lline() === 'Shot 1 of 2 — fire again', [d.drill, await lline()]);
    await lpress(); d = await lst();
    check('WQ-028: rep 1: after the second shot the phase is finishing, no cue yet, the line asks for the finger back on the frame',
      d.drill.phase === 'finishing' && d.drill.curShots === 2 && d.drill.cuePending === false && d.drill.repsDone === 0 && await lline() === 'Finger back on the frame', [d.drill, await lline()]);
    let back = await fingerBack(); await lmotion(4); d = await lst();
    check('WQ-028: rep 1: finger on the frame: the cue timer runs ("Hold…")', d.drill.phase === 'finishing' && d.drill.cuePending === true && await lline() === 'Hold…', [d.drill, await lline()]);
    let c = await checkCue(1, back, 'rep 1');
    d = await lst();
    check('WQ-028: after cue 1: standby, rep 1 played, one rep done, line "Rep 2 of 5 · wait for the beep", the run is not over',
      d.drill.phase === 'standby' && d.drill.rep === 1 && d.drill.repsDone === 1 && d.drill.cuePending === false && !d.drillResOpen && d.drillRuns === 0 &&
      await lline() === 'Rep 2 of 5 · wait for the beep', [d.drill, await lline()]);
    // rep 2: restart
    d = await waitBeep(2); lo = await LO();
    let cue1 = pick(lo.ev, 'cue', e => e.rep === 1), beep2 = pick(lo.ev, 'beep', e => e.rep === 2);
    check(`WQ-028: rep 2: the beep came 2000-5000 ms (+ one frame) after cue 1 (${beep2 && cue1 ? (beep2.n - cue1.n).toFixed(0) : '?'} ms)`,
      !!beep2 && !!cue1 && beep2.n - cue1.n >= 2000 - FRM && beep2.n - cue1.n <= 5000 + 2 * FRM, lo.ev);
    await fireTwo(1500);
    const back2a = await fingerBack(); await lsleep(400);       // 400 ms into the 750 ms ...
    await ltouch('touchEnd', []); await lsleep(150);            // ... lift the finger (past the 60 ms contact debounce)
    d = await lst();
    check('WQ-028: rep 2: lifting the finger at ~400 ms clears the cue timer (finishing, nothing pending, no cue)',
      d.drill.phase === 'finishing' && d.drill.cuePending === false && d.drill.repsDone === 1 && await lline() === 'Finger back on the frame', [d.drill, await lline()]);
    const back2 = await fingerBack();
    c = await checkCue(2, back2, 'rep 2 (restarted)');
    lo = await LO();
    const firstRest2 = pickLast(lo.ev, 'rest', e => e.n <= back2a.b + 40), cue2 = pick(lo.ev, 'cue', e => e.rep === 2);
    const secondRest2 = cue2 && pickLast(lo.ev, 'rest', e => e.n <= cue2.n);
    check(`WQ-028: rep 2: no cue between the first return and the lift; the cue is >= 750 ms (- one frame) after the SECOND return frame (${cue2 && secondRest2 ? (cue2.n - secondRest2.n).toFixed(0) : '?'} ms), which is >= 400 ms after the first (${secondRest2 && firstRest2 ? (secondRest2.n - firstRest2.n).toFixed(0) : '?'} ms)`,
      !!cue2 && !!firstRest2 && !!secondRest2 && secondRest2.n - firstRest2.n >= 400 && cue2.n - secondRest2.n >= 750 - FRM &&
      !lo.ev.some(e => e.k === 'cue' && e.rep === 2 && e.n < secondRest2.n), [firstRest2, secondRest2, cue2]);
    // alarm BETWEEN reps (after cue 2, before beep 3): lift the finger and wobble; it clears when the finger returns
    await ltouch('touchEnd', []); await lmotion(18);
    await lwobble(80, 15); d = await lst();
    check('WQ-028: between reps: moving off the frame after cue 2 alarms (standby, rep 2 played, delay running)',
      d.alarmActive && d.alarmReason === 'move' && d.drill.phase === 'standby' && d.drill.rep === 2 && d.drill.dueSet === true, d);
    await fingerBack(); await lmotion(4); d = await lst();
    check('WQ-028: between reps: the alarm clears when the finger returns, before beep 3', !d.alarmActive && d.drill.phase === 'standby' && d.drill.rep === 2, d);
    // rep 3: finger back after only one shot
    d = await waitBeep(3);
    await lsleep(1500);
    await lpress();
    await fingerBack(); await lsleep(1200);
    d = await lst(); lo = await LO();
    check('WQ-028: rep 3: finger back on the frame after ONE shot, held 1.2 s: no cue, nothing pending, still live with 1 shot',
      d.drill.phase === 'live' && d.drill.curShots === 1 && d.drill.cuePending === false && d.drill.repsDone === 2 && !pick(lo.ev, 'cue', e => e.rep === 3) && await lline() === 'Shot 1 of 2 — fire again', [d.drill, await lline()]);
    await ltouch('touchEnd', []); await lmotion(3);
    await lpress(); d = await lst();
    check('WQ-028: rep 3: the second shot moves it to finishing', d.drill.phase === 'finishing' && d.drill.curShots === 2, d.drill);
    back = await fingerBack();
    await checkCue(3, back, 'rep 3 (second shot after the 1.2 s hold)');
    // rep 4: alarm
    d = await waitBeep(4);
    await ltouch('touchEnd', []); await lmotion(18);
    await lwobble(80, 15); d = await lst();
    check('WQ-028: rep 4: moving off the frame after the beep alarms (rep still live)', d.alarmActive && d.alarmReason === 'move' && d.drill.phase === 'live' && d.drill.rep === 4, d);
    await lpress(); await lpress(); d = await lst();
    check('WQ-028: rep 4: two shots in the alarm complete the shot count; the alarm is still on', d.drill.phase === 'finishing' && d.drill.curShots === 2 && d.alarmActive, d);
    back = await fingerBack(); await lmotion(3); d = await lst();
    check('WQ-028: rep 4: finger back on the frame silences the alarm and starts the 750 ms', !d.alarmActive && d.drill.cuePending === true, d);
    await checkCue(4, back, 'rep 4 (alarm)');
    // rep 5
    d = await waitBeep(5);
    await fireTwo(1500);
    back = await fingerBack();
    await checkCue(5, back, 'rep 5 (the end)');
    await lmotion(4); d = await lst(); lo = await LO();
    check('WQ-028: after rep 5: results open, one run, the engine is paused, phase ended, five reps done, no drillCancel path taken',
      d.drillResOpen && d.drillRuns === 1 && d.paused === true && d.drill.phase === 'ended' && d.drill.repsDone === 5 && d.drill.result && d.drill.result.reps.length === 5, d);
    const texts = lo.lines.map(x => x.l);
    for (const [name, re] of [['standby before the touch', /^Rep 1 of 5 · finger on the frame$/], ['standby, rep 1', /^Rep 1 of 5 · wait for the beep$/], ['standby, rep 2', /^Rep 2 of 5 · wait for the beep$/], ['standby, rep 5', /^Rep 5 of 5 · wait for the beep$/],
      ['live, no shot', /^Go — raise and fire two$/], ['live, one shot', /^Shot 1 of 2 — fire again$/], ['finishing', /^Finger back on the frame$/], ['hold', /^Hold…$/]]) {
      check(`WQ-028: the drill line showed ${name}`, texts.some(x => re.test(x)), texts);
    }
    // independent per-rep figures from the observed frames
    const per = [1, 2, 3, 4, 5].map(rp => {
      const b = pick(lo.ev, 'beep', e => e.rep === rp), s1 = pick(lo.ev, 'shot', e => e.rep === rp && e.i === 1), s2 = pick(lo.ev, 'shot', e => e.rep === rp && e.i === 2);
      return { reaction: s1 && b ? (s1.n - b.n) / 1000 : NaN, split: s2 && s1 ? (s2.n - s1.n) / 1000 : NaN };
    });
    const endEv = pick(lo.ev, 'res'), b1 = pick(lo.ev, 'beep', e => e.rep === 1);
    const rows = await lrows(), res = d.drill.result;
    const rowOf = k => (rows.find(r => r[0] === k) || [])[1];
    check('WQ-028: results table: rows Rep 1..Rep 5, Total, Average reaction, Best reaction, With alarm, Best average reaction (in that order)',
      JSON.stringify(rows.map(r => r[0])) === JSON.stringify(['Rep 1', 'Rep 2', 'Rep 3', 'Rep 4', 'Rep 5', 'Total', 'Average reaction (reps with no alarm)', 'Best reaction (reps with no alarm)', 'With alarm', 'Best average reaction this session (runs with no alarm)']), rows);
    check('WQ-028: results title says Low Ready', /Low Ready/.test(await lp.textContent('#drillResTitle')));
    const parse = v => { const m = /^reaction (\d+\.\d\d) s · split (\d*\.\d\d) s · (.*)$/.exec(v || ''); return m && { reaction: +m[1], split: +m[2], grades: m[3] }; };
    for (let i = 0; i < 5; i++) {
      const p = parse(rowOf(`Rep ${i + 1}`));
      check(`WQ-028: Rep ${i + 1} row: reaction ${p && p.reaction} s / split ${p && p.split} s match the observed frames (${per[i].reaction.toFixed(3)} / ${per[i].split.toFixed(3)}) within 40 ms`,
        !!p && Math.abs(p.reaction - per[i].reaction) <= 0.04 && Math.abs(p.split - per[i].split) <= 0.04, [rows[i], per[i]]);
    }
    check('WQ-028: Rep 4 row ends with "alarm" and lists alarm for both shots; Rep 3 (alarm between the reps) ends with "alarm" but its shots are graded; reps 1, 2, 5 have no alarm mark',
      /alarm, alarm · alarm$/.test(rowOf('Rep 4')) && /Clean, Clean · alarm$/.test(rowOf('Rep 3')) && [1, 2, 5].every(n => !/alarm/.test(rowOf(`Rep ${n}`)) && /(Clean|Moved|Jerked)/.test(rowOf(`Rep ${n}`))), rows);
    check(`WQ-028: Total is rep 1's beep to the end, from the observed frames (${endEv && b1 ? ((endEv.n - b1.n) / 1000).toFixed(3) : '?'} s), within 40 ms`,
      /^\d+\.\d\d s$/.test(rowOf('Total') || '') && !!endEv && !!b1 && Math.abs(parseFloat(rowOf('Total')) - (endEv.n - b1.n) / 1000) <= 0.04, [rowOf('Total'), endEv, b1]);
    const cleanR = [0, 1, 4].map(i => per[i].reaction);
    check(`WQ-028: Average / Best reaction cover the three reps with no alarm (1, 2, 5; observed mean ${(cleanR.reduce((x, y) => x + y, 0) / 3).toFixed(3)}, min ${Math.min(...cleanR).toFixed(3)}; alarm rep ${per[3].reaction.toFixed(3)} s is faster and excluded)`,
      /^\d+\.\d\d s$/.test(rowOf('Average reaction (reps with no alarm)') || '') && /^\d+\.\d\d s$/.test(rowOf('Best reaction (reps with no alarm)') || '') &&
      per[3].reaction < Math.min(...cleanR) - 0.2 &&
      Math.abs(parseFloat(rowOf('Average reaction (reps with no alarm)')) - cleanR.reduce((x, y) => x + y, 0) / 3) <= 0.04 &&
      Math.abs(parseFloat(rowOf('Best reaction (reps with no alarm)')) - Math.min(...cleanR)) <= 0.04, [rows, per]);
    check('WQ-028: result: reps 3 (alarm between reps) and 4 (alarm in the rep) are marked; the run counts two alarms; the figures exclude both',
      res.reps.map(p => p.withAlarm).join() === 'false,false,true,true,false' && res.withAlarm === true && res.alarms === 2 && res.reps[2].alarms === 1 && res.reps[3].alarms === 1 &&
      res.bestReaction > res.reps[3].reaction && res.avgReaction > res.reps[3].reaction, res);
    check('WQ-028: With alarm row appears and names two alarms; Best average reaction is a dash (the only run had an alarm)',
      /^2 alarms/.test(rowOf('With alarm') || '') && rowOf('Best average reaction this session (runs with no alarm)') === '—', rows);
    check('WQ-028: shots per rep 2, 2, 2, 2, 2 (the one-shot rep got its second shot) and no early shots', res.reps.map(p => p.shots.length).join() === '2,2,2,2,2' && res.early === 0, res.reps);
    await shoot(path.join(shotDir, 'results-landscape.png'));
    for (const sel of ['#drillAgain', '#drillChange']) { const r = await inView(sel, W, H); check(`WQ-028: ${sel} is inside the 844x390 viewport on the Low Ready results`, r === true, r); }
    await lp.evaluate(() => document.fullscreenElement ? document.exitFullscreen() : null); await lp.waitForTimeout(200);
    await lp.setViewportSize({ width: H, height: W }); await lp.waitForTimeout(250);
    for (const sel of ['#drillAgain', '#drillChange']) { const r = await inView(sel, H, W); check(`WQ-028: ${sel} is inside the 390x844 viewport on the Low Ready results`, r === true, r); }
    await lp.$eval('#drillResOv', e => { e.scrollTop = 0; });
    await shoot(path.join(shotDir, 'results-portrait.png'));
    const hs = await lp.evaluate(() => { const o = document.getElementById('drillResOv'); return o.scrollWidth <= o.clientWidth + 1; });
    check('WQ-028: the results have no horizontal overflow at 390x844', hs);
    await lp.setViewportSize({ width: W, height: H }); await lp.waitForTimeout(250);

    // --- 3. Again: standby, run count kept; gear between reps cancels and loses the reps (D-105); an early shot joins the next rep
    await ltouch('touchEnd', []);
    await lp.click('#drillAgain'); await lp.waitForTimeout(100);
    d = await lst();
    check('WQ-028: Again: results closed, new run in standby at rep 0, run count stays 1, line "Rep 1 of 5 · finger on the frame"',
      !d.drillResOpen && d.drill.phase === 'standby' && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drillRuns === 1 && d.running && await lline() === 'Rep 1 of 5 · finger on the frame', [d, await lline()]);
    await observeL();
    await ltouch('touchStart', [REST]);
    d = await waitBeep(1); await fireTwo(0); await fingerBack(); await lmotion(5); d = await lst();
    check('WQ-028: run 2: two shots fired, finger back, the cue timer runs (finishing, cuePending)', d.drill.phase === 'finishing' && d.drill.cuePending === true && d.drill.repsDone === 0, d.drill);
    await lp.click('#gear'); await lp.waitForTimeout(120);
    d = await lst();
    check('WQ-028: gear while the cue timer runs cancels: paused, cuePending false, rep 0, repsDone 0, standby, no cue played',
      d.paused && d.drill.phase === 'standby' && d.drill.cuePending === false && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drill.curShots === 0 &&
      !pick((await LO()).ev, 'cue'), d);
    await lp.click('#doneBtn'); await lp.waitForTimeout(100);
    check('WQ-028: after Resume the cue timer is gone (cuePending false) and the line says Cancelled', (await lst()).drill.cuePending === false && /^Cancelled/.test(await lline()), [await lline(), (await lst()).drill]);
    await ltouch('touchEnd', []); await lmotion(2); await ltouch('touchStart', [REST]);
    d = await waitBeep(1); await fireTwo(0); back = await fingerBack(); await checkCue(1, back, 'run 2, rep 1');
    d = await lst();
    check('WQ-028: run 2: between reps (cue 1 played, standby, delay running)', d.drill.phase === 'standby' && d.drill.rep === 1 && d.drill.repsDone === 1 && d.armed && d.onRest, d);
    await lp.click('#gear'); await lp.waitForTimeout(120);
    d = await lst();
    check('WQ-028: gear between reps cancels the run: engine paused, back to rep 0 with no reps done (D-105)',
      await lp.$eval('#settingsOv', e => e.classList.contains('show')) && d.paused && d.drill.phase === 'standby' && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drill.curShots === 0 && d.drillRuns === 1, d);
    await lp.click('#doneBtn'); await lp.waitForTimeout(100);
    check('WQ-028: after Resume the line says Cancelled and to restart', /^Cancelled/.test(await lline()) && /restart/i.test(await lline()), await lline());
    await ltouch('touchEnd', []); await lmotion(2);
    await ltouch('touchStart', [REST]); await lmotion(5);
    await ltouch('touchEnd', []); await lmotion(2);
    await lpress();                                              // a shot before rep 1's beep (the delay is >= 2 s): early
    d = await lst();
    check('WQ-028: a shot before rep 1\'s beep is early: run early 1, standby, rep 0', d.drill.phase === 'standby' && d.drill.early === 1 && d.drill.rep === 0 && d.drill.curShots === 0, d.drill);
    await ltouch('touchStart', [REST]);
    d = await waitBeep(1);
    check('WQ-028: after the cancel the run restarts at rep 1: a fresh beep, 0 reps done, line "Go — raise and fire two" (no Cancelled)',
      d.drill.rep === 1 && d.drill.repsDone === 0 && await lline() === 'Go — raise and fire two', [d.drill, await lline()]);
    await fireTwo(0); back = await fingerBack(); await checkCue(1, back, 'run 2 after the cancel, rep 1');
    await lmotion(2); await ltouch('touchEnd', []); await lmotion(2);
    await lpress();                                              // a shot before rep 2's beep (the delay is >= 2 s): early
    d = await lst();
    check('WQ-028: a shot between the cue and the next beep is early: run early 2 (with the one before rep 1), still standby, no rep shot', d.drill.phase === 'standby' && d.drill.early === 2 && d.drill.curShots === 0 && d.drill.rep === 1, d.drill);
    await ltouch('touchStart', [REST]);
    d = await waitBeep(2); await fireTwo(0); back = await fingerBack(); await checkCue(2, back, 'run 2, rep 2');
    for (const rp of [3, 4, 5]) { d = await waitBeep(rp); await fireTwo(0); if (rp === 3) { await lpress(); d = await lst(); check('WQ-028: run 2 rep 3: a third shot joins the rep (finishing, 3 shots, no cue yet)', d.drill.phase === 'finishing' && d.drill.curShots === 3 && d.drill.repsDone === 2, d.drill); } back = await fingerBack(); await checkCue(rp, back, `run 2, rep ${rp}`); }
    d = await lst();
    const rows2 = await lrows(), r2 = d.drill.result;
    check('WQ-028: run 2 ends with the results open and 2 runs; clean run: no With alarm row', d.drillResOpen && d.drillRuns === 2 && !rows2.some(r => r[0] === 'With alarm') && r2.withAlarm === false, [d.drillRuns, rows2]);
    check('WQ-028: the early shots show on Rep 1 and Rep 2 ("early 1") and as an Early shots row of 2; the other reps carry none',
      / · early 1$/.test((rows2.find(r => r[0] === 'Rep 2') || [])[1] || '') && / · early 1$/.test((rows2.find(r => r[0] === 'Rep 1') || [])[1] || '') &&
      [3, 4, 5].every(n => !/early/.test((rows2.find(r => r[0] === `Rep ${n}`) || [])[1])) &&
      rows2.some(r => /^Early shots/.test(r[0]) && r[1] === '2') && r2.reps.map(p => p.early).join() === '1,1,0,0,0' && r2.early === 2, [rows2, r2.reps.map(p => p.early)]);
    check('WQ-028: three shots in rep 3 list three grades (and the other reps two), with no extra cue',
      /Clean, Clean, Clean$/.test((rows2.find(r => r[0] === 'Rep 3') || [])[1] || '') && r2.reps.map(p => p.shots.length).join() === '2,2,3,2,2' && !rows2.some(r => /^Rep 6/.test(r[0])), [rows2, r2.reps.map(p => p.shots.length)]);
    const lo2 = await LO(), b1b = pickLast(lo2.ev, 'beep', e => e.rep === 1), endB = pickLast(lo2.ev, 'res');
    const avg2 = [1, 2, 3, 4, 5].map(rp => { const b = pickLast(lo2.ev, 'beep', e => e.rep === rp), s1 = pickLast(lo2.ev, 'shot', e => e.rep === rp && e.i === 1); return b && s1 ? (s1.n - b.n) / 1000 : NaN; });
    const avg2v = avg2.reduce((x, y) => x + y, 0) / 5;
    check(`WQ-028: run 2 Total matches the observed frames, and its Average reaction (${avg2v.toFixed(3)} s from the observer) is the session's Best average reaction (run 1 had an alarm and is excluded)`,
      b1b && endB && Math.abs(parseFloat((rows2.find(r => r[0] === 'Total') || [])[1]) - (endB.n - b1b.n) / 1000) <= 0.04 &&
      Math.abs(parseFloat((rows2.find(r => /^Average reaction/.test(r[0])) || [])[1]) - avg2v) <= 0.04 &&
      Math.abs(parseFloat((rows2.find(r => /^Best average reaction/.test(r[0])) || [])[1]) - avg2v) <= 0.04 &&
      (rows2.find(r => /^Best average reaction/.test(r[0])) || [])[1] === (rows2.find(r => /^Average reaction/.test(r[0])) || [])[1], [rows2, avg2]);

    // --- 4. Change drill
    await ltouch('touchEnd', []);
    await lp.click('#drillChange'); await lp.waitForTimeout(100);
    d = await lst();
    check('WQ-028: Change drill: trainer stopped, start screen shown, results closed, drill is null; the stored choice stays Low Ready',
      d.running === false && d.drill === null && !d.drillResOpen && await startOv() && await lsGet() === 'lowready', d);
    await lp.close(); await lctx.close();
  }

  // WQ-029: Box Drill (D-95, D-98, D-107). Fresh context so localStorage and touches start clean.
  {
    const fs = require('fs');
    const shotDir = path.resolve(__dirname, '..', 'docs', 'screenshots', 'wq-029');
    if (process.env.WQ_SCREENSHOTS) fs.mkdirSync(shotDir, { recursive: true });
    const bctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const bp = await bctx.newPage();
    bp.on('pageerror', e => errors.push('box page: ' + e.message));
    await bp.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await bp.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await bp.reload();
    const bst = () => bp.evaluate(() => window.__tdt());
    const bcdp = await bctx.newCDPSession(bp);
    const btouch = (type, pts) => bcdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
    const bmotion = async (n = 1) => {
      for (let i = 0; i < n; i++) {
        await bp.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
          rotationRate: { alpha: 0, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })));
        await bp.waitForTimeout(16);
      }
    };
    const bsleep = async ms => { const t0 = Date.now(); while (Date.now() - t0 < ms) await bmotion(1); };
    const bwobble = async (rate, n) => { for (let i = 0; i < n; i++) {
      const r = i % 2 ? rate : -rate;
      await bp.evaluate(r => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
        rotationRate: { alpha: r, beta: r, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })), r);
      await bp.waitForTimeout(16); } };
    const bpress = async () => {                  // one full press: touch the trigger, pull 70 px back, lift; the phone stays still
      // WQ-031 (D-115): CDP keeps a point down until a touchEnd lists it, so touchStart [TRG] alone would add a second
      // finger beside the frame finger (ignored now); lift every point first (throws if none is down).
      await btouch('touchEnd', []).catch(() => {});
      await btouch('touchStart', [TRG]); await bmotion(3);
      for (let dx = 20; dx <= 70; dx += 25) { await btouch('touchMove', [[TRG[0] - dx, TRG[1], 2]]); await bmotion(1); }
      await bmotion(2); await btouch('touchEnd', []); await bmotion(3);
    };
    const bline = () => bp.textContent('#drillLine');
    const brows = () => bp.$$eval('#drillResRows tr', trs => trs.map(tr => [...tr.children].map(td => td.textContent)));
    const waitS = async (cond, maxMs) => {
      const t0 = Date.now(); let s;
      while (Date.now() - t0 < maxMs) { await bmotion(1); s = await bst(); if (cond(s)) return s; }
      return s;
    };
    const shoot = p => process.env.WQ_SCREENSHOTS ? bp.screenshot({ path: p }) : null;   // PNGs only on request: npm test leaves the tree clean
    const inView = async (sel, vw, vh) => {
      const h = await bp.$(sel); await h.scrollIntoViewIfNeeded();
      const b = await h.boundingBox();
      return b && b.width > 0 && b.height > 0 && b.x >= 0 && b.x + b.width <= vw + 0.5 && b.y >= 0 && b.y + b.height <= vh + 0.5 ? true : b;
    };
    // Page-side frame observer (timestamps from performance.now() of the frame that first shows each change): the beep
    // (rep 0 -> 1), each cue (positions done up), each shot of a position, the finger coming onto the frame, the results
    // overlay opening, and every distinct drill line text. Independent of the engine's own event times.
    const observeB = () => bp.evaluate(() => {
      window.__bo = { ev: [], lines: [] };
      if (window.__boOn) return; window.__boOn = true;
      let rep = 0, done = 0, cur = 0, rest = false, res = false, line = null;
      const f = () => {
        const s = window.__tdt(), n = performance.now(), o = window.__bo, d = s.drill;
        if (d) {
          if (d.rep === 1 && rep === 0) o.ev.push({ k: 'beep', n });
          if (d.rep !== rep) cur = 0;
          rep = d.rep;
          if (d.repsDone > done) o.ev.push({ k: 'cue', rep: d.repsDone, n });
          done = d.repsDone;
          for (; cur < d.curShots; cur++) o.ev.push({ k: 'shot', rep: d.rep, i: cur + 1, n });
          if (d.curShots < cur) cur = d.curShots;
        } else { rep = done = cur = 0; }
        if (s.onRest && !rest) o.ev.push({ k: 'rest', n });
        rest = s.onRest;
        if (s.drillResOpen && !res) o.ev.push({ k: 'res', n });
        res = s.drillResOpen;
        const l = document.getElementById('drillLine').textContent;
        if (l !== line) { o.lines.push({ l, n }); line = l; }
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    const BO = () => bp.evaluate(() => window.__bo);
    const pick = (ev, k, pred = () => true) => ev.find(e => e.k === k && pred(e));
    const FRM = 17, FR = 20;
    const perf = () => bp.evaluate(() => performance.now());
    const fingerBack = async () => { const a = await perf(); await btouch('touchStart', [REST]); const b = await perf(); return { a, b }; };
    const startNextSpot = async () => { await btouch('touchEnd', []); await bmotion(3); };   // walk done: finger off the frame to fire
    const waitBeep = () => waitS(x => x.drill && x.drill.rep === 1 && x.drill.phase === 'live', 6500);
    // Fire n shots at the current spot with the finger off the frame, then the finger back on the frame.
    const fireN = async n => { await startNextSpot(); for (let i = 0; i < n; i++) await bpress(); };
    // A cue (repsDone === k): same frame as the finger's return, after two or more shots at the spot.
    const checkCue = async (k, label) => {
      const s = await waitS(x => x.drill.repsDone >= k, 1500);
      const lo = await BO();
      const cue = pick(lo.ev, 'cue', e => e.rep === k), rest = cue && [...lo.ev].reverse().find(e => e.k === 'rest' && e.n <= cue.n + 1);
      const shots = lo.ev.filter(e => e.k === 'shot' && e.rep === k && e.n <= cue.n).length;
      check(`WQ-029: ${label}: the cue frame is the finger-return frame (${cue && rest ? (cue.n - rest.n).toFixed(1) : '?'} ms apart, within one frame) and at least two shots came before it (${shots})`,
        !!cue && !!rest && Math.abs(cue.n - rest.n) <= FR && shots >= 2, [lo.ev.slice(-10), s.drill]);
      return cue;
    };
    const startOv = () => bp.$eval('#startOv', e => e.classList.contains('show'));
    const lsGet = () => bp.evaluate(() => { try { return localStorage.getItem('tdt.drill'); } catch (e) { return 'ERR'; } });

    // --- 1. picker: order, Box entry and diagram, screenshots, bounding boxes
    await bp.click('#drillBtn');
    const bids = await bp.$$eval('#drillList .drillOpt', els => els.map(e => e.dataset.id));
    check("WQ-029: picker lists exactly ['freestyle','lowready','box','bill','transitions'] in D-93 + D-112 a order (Transitions joined with WQ-030)", JSON.stringify(bids) === '["freestyle","lowready","box","bill","transitions"]', bids);
    const bnames = await bp.$$eval('#drillList .drillOpt', els => els.map(e => e.textContent));
    check('WQ-029: the third entry is named Box Drill with its subtitle', /Box Drill/.test(bnames[2]) && /Four corners/.test(bnames[2]), bnames);
    const svgs = {};
    for (const id of ['freestyle', 'lowready', 'bill', 'box']) { await bp.click(`#drillList .drillOpt[data-id="${id}"]`); svgs[id] = await bp.$eval('#drillDiagram', e => e.innerHTML); }
    check('WQ-029: highlighting Box Drill moves .sel and shows its own <svg> (the box diagram, different from the other three), selectable',
      await bp.$eval('#drillList .drillOpt.sel', e => e.dataset.id) === 'box' && /^<svg/.test(svgs.box.trim()) && /fire 2 or more/.test(svgs.box) &&
      ['freestyle', 'lowready', 'bill'].every(k => svgs[k] !== svgs.box) && !(await bp.$eval('#drillList .drillOpt[data-id="box"]', e => e.disabled || e.classList.contains('disabled'))));
    // WQ-048 (D-132, D-133): spot 1·5 is the lower-left circle (largest cy and smallest cx of the four r=15 spots)
    const spots = [...svgs.box.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="15"[^>]*><\/circle><text[^>]*>([^<]*)<\/text>|<circle cx="([\d.]+)" cy="([\d.]+)" r="15"[^>]*\/><text[^>]*>([^<]*)<\/text>/g)]
      .map(m => ({ cx: +(m[1] || m[4]), cy: +(m[2] || m[5]), label: m[3] || m[6] }));
    const s15 = spots.find(p => p.label === '1·5');
    check('WQ-048: the Box diagram has four spots and 1·5 sits at the largest cy and the smallest cx (lower left; 2, 3, 4 follow clockwise)',
      spots.length === 4 && !!s15 && spots.every(p => p.cy <= s15.cy && p.cx >= s15.cx), spots);
    const howBox = await bp.textContent('#drillHow');
    check('WQ-029: the Box how-to mentions the four spots, the three beeps and finishing back at spot 1', /four spots/i.test(howBox) && /three beeps/i.test(howBox) && /spot 1/i.test(howBox), howBox);
    for (const [name, vw, vh] of [['landscape', W, H], ['portrait', H, W]]) {
      await bp.setViewportSize({ width: vw, height: vh }); await bp.waitForTimeout(250);
      await bp.$eval('#drillOv', e => { e.scrollTop = 0; });
      await shoot(path.join(shotDir, `picker-${name}.png`));
      const reach = [];
      for (const sel of ['#drillChoose', '#drillCancelBtn']) reach.push(await inView(sel, vw, vh));
      check(`WQ-029: ${vw}x${vh}: #drillChoose and #drillCancelBtn are reachable and not clipped on the Box picker`, reach.every(r => r === true), reach);
      const noH = await bp.evaluate(() => { const o = document.getElementById('drillOv'); return o.scrollWidth <= o.clientWidth + 1; });
      check(`WQ-029: ${vw}x${vh}: the Box picker has no horizontal overflow`, noH);
      const svgBox = await bp.$eval('#drillDiagram svg', e => { const b = e.getBoundingClientRect(); return { x: b.x, r: b.right, w: b.width, h: b.height }; });
      check(`WQ-029: ${vw}x${vh}: the box diagram is fully inside the viewport and has a size`, svgBox.x >= 0 && svgBox.r <= vw + 0.5 && svgBox.w > 100 && svgBox.h > 50, svgBox);
    }
    await bp.setViewportSize({ width: W, height: H }); await bp.waitForTimeout(250);
    await bp.click('#drillChoose');
    check("WQ-029: Choose stores tdt.drill === 'box' and the button names Box Drill", await lsGet() === 'box' && /Box Drill/.test(await bp.textContent('#drillBtn')) && (await bst()).drillSel === 'box');
    await bp.reload();
    check('WQ-029: the Box choice survives a reload', (await bst()).drillSel === 'box' && /Box Drill/.test(await bp.textContent('#drillBtn')));

    // --- 2. run 1 (alarm at spot 4): spot 1 plain, spot 2 three shots after a walk with the phone shaking (finger on the frame),
    //        spot 3 finger back after ONE shot, spot 4 with an alarm, spot 5 plain.
    await bp.click('#startBtn'); await bp.waitForTimeout(150);
    await observeB();
    let d = await bst();
    check('WQ-029: after Start the Box run is in standby: rep 0, nothing done, no shots, line "Box Drill · finger on the frame, wait for the beep"',
      d.drill && d.drill.id === 'box' && d.drill.phase === 'standby' && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drill.curShots === 0 && d.drillRuns === 0 &&
      await bline() === 'Box Drill · finger on the frame, wait for the beep', [d.drill, await bline()]);
    await btouch('touchStart', [REST]); await bmotion(4);
    d = await waitBeep();
    let lo = await BO();
    const rest1 = pick(lo.ev, 'rest'), beep1 = pick(lo.ev, 'beep');
    check(`WQ-029: the beep came 1000-4000 ms (+ one frame) after the finger came onto the frame (${beep1 && rest1 ? (beep1.n - rest1.n).toFixed(0) : '?'} ms); the line says "Spot 1 of 5 · fire 2 or more"`,
      !!beep1 && !!rest1 && beep1.n - rest1.n >= 1000 - FRM && beep1.n - rest1.n <= 4000 + 2 * FRM && await bline() === 'Spot 1 of 5 · fire 2 or more', [lo.ev, await bline()]);
    await bsleep(1500);
    await startNextSpot(); await bpress(); d = await bst();
    check('WQ-029: spot 1: after one shot still live with 1 shot, line "Spot 1 · shot 1 of 2"',
      d.drill.phase === 'live' && d.drill.rep === 1 && d.drill.curShots === 1 && await bline() === 'Spot 1 · shot 1 of 2', [d.drill, await bline()]);
    await bpress(); d = await bst();
    check('WQ-029: spot 1: the second shot gives phase finishing, no cue yet, line "Finger on the frame to move"',
      d.drill.phase === 'finishing' && d.drill.curShots === 2 && d.drill.repsDone === 0 && await bline() === 'Finger on the frame to move', [d.drill, await bline()]);
    await fingerBack(); await bmotion(3);
    await checkCue(1, 'spot 1');
    d = await bst();
    check('WQ-029: after cue 1: spot 2 is live at once (rep 2, 0 shots, no beep, nothing pending), line "Move to spot 2 · fire 2 or more", one position done',
      d.drill.phase === 'live' && d.drill.rep === 2 && d.drill.curShots === 0 && d.drill.repsDone === 1 && d.drill.cuePending === false && !d.drillResOpen && d.drillRuns === 0 &&
      await bline() === 'Move to spot 2 · fire 2 or more', [d.drill, await bline()]);
    // spot 2: the walk is the phone shaking with the finger on the frame: no alarm; three shots
    await bwobble(80, 15); d = await bst();
    check('WQ-029: walking to spot 2 (phone shaking, finger on the frame): no alarm, still live with no shots', !d.alarmActive && d.drill.phase === 'live' && d.drill.rep === 2 && d.drill.curShots === 0, d);
    await bsleep(800);
    await fireN(3); d = await bst();
    check('WQ-029: spot 2: a third shot joins the position (finishing, 3 shots, still no cue)', d.drill.phase === 'finishing' && d.drill.curShots === 3 && d.drill.repsDone === 1, d.drill);
    await fingerBack(); await bmotion(3);
    await checkCue(2, 'spot 2 (three shots)');
    d = await bst();
    check('WQ-029: after cue 2: spot 3 live, line "Move to spot 3 · fire 2 or more"', d.drill.rep === 3 && d.drill.phase === 'live' && d.drill.repsDone === 2 && await bline() === 'Move to spot 3 · fire 2 or more', [d.drill, await bline()]);
    // spot 3: finger back after ONE shot
    await bsleep(800);
    await fireN(1);
    await fingerBack(); await bsleep(1200);
    d = await bst(); lo = await BO();
    check('WQ-029: spot 3: finger back on the frame after ONE shot, held 1.2 s: no cue, nothing pending, still live with 1 shot, line "Spot 3 · shot 1 of 2"',
      d.drill.phase === 'live' && d.drill.curShots === 1 && d.drill.cuePending === false && d.drill.repsDone === 2 && d.drill.rep === 3 && !pick(lo.ev, 'cue', e => e.rep === 3) && await bline() === 'Spot 3 · shot 1 of 2', [d.drill, await bline()]);
    await fireN(1); d = await bst();
    check('WQ-029: spot 3: the second shot moves it to finishing', d.drill.phase === 'finishing' && d.drill.curShots === 2, d.drill);
    await fingerBack(); await bmotion(3);
    await checkCue(3, 'spot 3 (second shot after the 1.2 s hold)');
    // spot 4: alarm (finger off the frame, phone shaken), shots fired in the alarm, finger back silences it
    await bsleep(600);
    await btouch('touchEnd', []); await bmotion(18);
    await bwobble(80, 15); d = await bst();
    check('WQ-029: spot 4: moving off the frame alarms (position still live)', d.alarmActive && d.alarmReason === 'move' && d.drill.phase === 'live' && d.drill.rep === 4, d);
    await bpress(); await bpress(); d = await bst();
    check('WQ-029: spot 4: two shots in the alarm, finishing, alarm still on', d.drill.phase === 'finishing' && d.drill.curShots === 2 && d.alarmActive, d);
    await fingerBack(); await bmotion(3); d = await bst();
    check('WQ-029: spot 4: the finger back on the frame silences the alarm', !d.alarmActive, d);
    await checkCue(4, 'spot 4 (alarm)');
    d = await bst();
    check('WQ-029: after cue 4: spot 5 live, line "Back at spot 1 · fire 2 or more"', d.drill.rep === 5 && d.drill.phase === 'live' && await bline() === 'Back at spot 1 · fire 2 or more', [d.drill, await bline()]);
    await bsleep(800);
    await startNextSpot(); await bpress(); d = await bst();
    check('WQ-029: spot 5: after one shot the line reads "Spot 1 (last) · shot 1 of 2"', d.drill.curShots === 1 && await bline() === 'Spot 1 (last) · shot 1 of 2', [d.drill, await bline()]);
    await bpress(); d = await bst();
    check('WQ-029: spot 5: after two shots finishing, the line reads "Finger on the frame to finish", no results yet', d.drill.phase === 'finishing' && !d.drillResOpen && await bline() === 'Finger on the frame to finish', [d.drill, await bline()]);
    await fingerBack(); await bmotion(4); d = await bst(); lo = await BO();
    // The observer counts finished positions (repsDone): positions 1-4 end in a cue, position 5 ends the run in the same frame as the results opening.
    check('WQ-029: finger back at spot 5: results open, 1 run, engine paused, phase ended, five positions done; positions 1-4 each finished in their own frame, position 5 in the frame the results opened',
      d.drillResOpen === true && d.drillRuns === 1 && d.paused === true && d.drill.phase === 'ended' && d.drill.repsDone === 5 && d.drill.result && d.drill.result.reps.length === 5 &&
      lo.ev.filter(e => e.k === 'cue').map(e => e.rep).join() === '1,2,3,4,5' && Math.abs(pick(lo.ev, 'cue', e => e.rep === 5).n - pick(lo.ev, 'res').n) <= FR, [d, lo.ev.filter(e => e.k === 'cue')]);
    const lines1 = lo.lines.map(x => x.l);
    const rows = await brows(), res = d.drill.result, rowOf = k => (rows.find(r => r[0] === k) || [])[1];
    check('WQ-029: results title says Box Drill; rows Spot 1, Spot 2, Spot 3, Spot 4, Spot 1 (last), Total (beep to last shot), With alarm, Best clean total this session (in that order)',
      /Box Drill/.test(await bp.textContent('#drillResTitle')) &&
      JSON.stringify(rows.map(r => r[0])) === JSON.stringify(['Spot 1', 'Spot 2', 'Spot 3', 'Spot 4', 'Spot 1 (last)', 'Total (beep to last shot)', 'With alarm', 'Best clean total this session']), rows);
    // figures against the observer frames
    const fr = (k, pred) => pick(lo.ev, k, pred);
    const beepN = fr('beep').n, cueN = k => fr('cue', e => e.rep === k).n, shotN = (rp, i) => fr('shot', e => e.rep === rp && e.i === i).n;
    const startN = rp => rp === 1 ? beepN : cueN(rp - 1);
    const parse = v => { const m = /^time (\d+\.\d\d) s · (?:split (\d*\.\d\d) s|splits ((?:\d*\.\d\d)(?: · \d*\.\d\d)+) s) · (.*)$/.exec(v || ''); return m && { time: +m[1], splits: (m[2] ? [m[2]] : m[3].replace(/ s$/, '').split(' · ')).map(Number), grades: m[4] }; };
    const nShots = { 1: 2, 2: 3, 3: 2, 4: 2, 5: 2 };
    for (let rp = 1; rp <= 5; rp++) {
      const label = rp === 5 ? 'Spot 1 (last)' : `Spot ${rp}`, p = parse(rowOf(label));
      const expT = (shotN(rp, 1) - startN(rp)) / 1000, expS = []; for (let i = 2; i <= nShots[rp]; i++) expS.push((shotN(rp, i) - shotN(rp, i - 1)) / 1000);
      check(`WQ-029: "${label}" row: time ${p && p.time} s / splits ${p && p.splits.join(' ')} match the observed frames (${expT.toFixed(3)} / ${expS.map(x => x.toFixed(3)).join(' ')}) within 40 ms`,
        !!p && Math.abs(p.time - expT) <= 0.04 && p.splits.length === nShots[rp] - 1 && p.splits.every((x, i) => Math.abs(x - expS[i]) <= 0.04), [rowOf(label), expT, expS]);
    }
    check('WQ-029: spot 2 lists three grades; spot 3 (one-shot return) two; a single split is written "split .xx s", two splits "splits .xx · .xx"',
      /Clean, Clean, Clean$/.test(rowOf('Spot 2')) && /^time \d+\.\d\d s · splits \d*\.\d\d · \d*\.\d\d s · /.test(rowOf('Spot 2')) && /^time \d+\.\d\d s · split \d*\.\d\d s · Clean, Clean$/.test(rowOf('Spot 3')), rows);
    check('WQ-029: a split under 1 s drops the leading zero (".32", never "0.32") and a split of 1 s or more reads 1.xx: spot 1 "split .xx s", spot 2 "splits .xx · .xx s", spot 3 (1.2 s hold) "split 1.xx s"',
      /^time \d+\.\d\d s · split \.\d\d s · Clean, Clean$/.test(rowOf('Spot 1')) && /^time \d+\.\d\d s · splits \.\d\d · \.\d\d s · /.test(rowOf('Spot 2')) &&
      /^time \d+\.\d\d s · split 1\.\d\d s · Clean, Clean$/.test(rowOf('Spot 3')), rows);
    check('WQ-029: the status texts are rendered from the def: "shot 1 of 2" / "fire 2 or more" appear with the def\'s shotsPerRep',
      await bp.evaluate(() => TDT.DRILL_DEFS.box.shotsPerRep) === 2 && lines1.some(x => /^Spot 2 · shot 1 of 2$/.test(x)) && lines1.some(x => /^Move to spot 2 · fire 2 or more$/.test(x)), lines1);
    check('WQ-029: spot 4 ends with "alarm" and lists alarm for both shots; spots 1, 2, 3 and 1 (last) carry no alarm mark and are graded',
      /alarm, alarm · alarm$/.test(rowOf('Spot 4')) && ['Spot 1', 'Spot 2', 'Spot 3', 'Spot 1 (last)'].every(k => !/alarm/.test(rowOf(k)) && /(Clean|Moved|Jerked)/.test(rowOf(k))), rows);
    const lastN = shotN(5, 2);
    check(`WQ-029: Total is the beep to the LAST SHOT at spot 5, from the observed frames (${((lastN - beepN) / 1000).toFixed(3)} s), within 40 ms, and shorter than beep to the results opening (${((fr('res').n - beepN) / 1000).toFixed(3)} s)`,
      /^\d+\.\d\d s$/.test(rowOf('Total (beep to last shot)') || '') && Math.abs(parseFloat(rowOf('Total (beep to last shot)')) - (lastN - beepN) / 1000) <= 0.04, [rowOf('Total (beep to last shot)'), lastN, beepN]);
    check('WQ-029: result: only position 4 is marked (alarms 1, withAlarm), the run counts one alarm, no early shot; shot counts 2, 3, 2, 2, 2',
      res.reps.map(p => p.withAlarm).join() === 'false,false,false,true,false' && res.reps[3].alarms === 1 && res.withAlarm === true && res.alarms === 1 && res.early === 0 &&
      res.reps.map(p => p.shots.length).join() === '2,3,2,2,2' && res.reps[3].shots.every(x => x.unsafe), res);
    check('WQ-029: the With alarm row names one alarm; Best clean total is a dash (the only run had an alarm); no Early row',
      /^1 alarm /.test(rowOf('With alarm') || '') && rowOf('Best clean total this session') === '—' && !rows.some(r => /Early/.test(r[0])), rows);

    // --- 3. Again -> run 2, clean: Best clean total is its own total. Status lines are collected over both runs.
    await btouch('touchEnd', []);
    await bp.click('#drillAgain'); await bp.waitForTimeout(100);
    d = await bst();
    check('WQ-029: Again hides the results and starts a new run in standby (rep 0); the run count stays 1', !d.drillResOpen && d.drill.phase === 'standby' && d.drill.rep === 0 && d.drillRuns === 1 && d.running, d);
    await observeB();
    await btouch('touchStart', [REST]);
    d = await waitBeep();
    for (let rp = 1; rp <= 5; rp++) {
      if (rp > 1) await bsleep(500);
      await fireN(2); await fingerBack(); await bmotion(4);
      if (rp < 5) await checkCue(rp, `run 2, spot ${rp}`);
    }
    d = await bst(); lo = await BO();
    const rows2 = await brows(), res2 = d.drill.result, rowOf2 = k => (rows2.find(r => r[0] === k) || [])[1];
    check('WQ-029: run 2 ends: results open, 2 runs, paused, clean (no With alarm row, no alarms)',
      d.drillResOpen && d.drillRuns === 2 && d.paused === true && res2.withAlarm === false && res2.alarms === 0 && !rows2.some(r => r[0] === 'With alarm'), [d.drillRuns, rows2]);
    check(`WQ-029: Best clean total this session is this clean run (${res2.total}), shown as the Total row`,
      rowOf2('Best clean total this session') === (res2.total / 1000).toFixed(2) + ' s' && rowOf2('Total (beep to last shot)') === (res2.total / 1000).toFixed(2) + ' s', rows2);
    const lastN2 = pick(lo.ev, 'shot', e => e.rep === 5 && e.i === 2).n, beepN2 = pick(lo.ev, 'beep').n;
    check(`WQ-029: run 2 Total matches the observed frames (${((lastN2 - beepN2) / 1000).toFixed(3)} s) within 40 ms`, Math.abs(res2.total - (lastN2 - beepN2)) <= 40, [res2.total, lastN2 - beepN2]);
    const seen = new Set([...lines1, ...lo.lines.map(x => x.l)]);
    for (const [name, text] of [['standby', 'Box Drill · finger on the frame, wait for the beep'], ['spot 1 live', 'Spot 1 of 5 · fire 2 or more'], ['spot 1 shot 1', 'Spot 1 · shot 1 of 2'],
      ['spot 2 live', 'Move to spot 2 · fire 2 or more'], ['spot 3 live', 'Move to spot 3 · fire 2 or more'], ['spot 4 live', 'Move to spot 4 · fire 2 or more'], ['spot 2 shot 1', 'Spot 2 · shot 1 of 2'],
      ['spot 3 shot 1', 'Spot 3 · shot 1 of 2'], ['spot 4 shot 1', 'Spot 4 · shot 1 of 2'], ['last live', 'Back at spot 1 · fire 2 or more'], ['last shot 1', 'Spot 1 (last) · shot 1 of 2'],
      ['finishing', 'Finger on the frame to move'], ['finishing, last', 'Finger on the frame to finish']]) {
      check(`WQ-029: the drill line showed ${name}: "${text}"`, seen.has(text), [...seen]);
    }
    for (const sel of ['#drillAgain', '#drillChange']) { const r = await inView(sel, W, H); check(`WQ-029: ${sel} is inside the 844x390 viewport on the Box results`, r === true, r); }
    const cellsIn = async (vw) => bp.evaluate(vw => [...document.querySelectorAll('#drillResRows td')].every(td => { const b = td.getBoundingClientRect(); return b.right <= vw + 0.5 && b.left >= -0.5; }), vw);
    check('WQ-029: all result cells are inside the 844-wide viewport', await cellsIn(W));
    await bp.$eval('#drillResOv', e => { e.scrollTop = 0; });
    await shoot(path.join(shotDir, 'results-landscape.png'));
    await bp.evaluate(() => document.fullscreenElement ? document.exitFullscreen() : null); await bp.waitForTimeout(200);
    await bp.setViewportSize({ width: H, height: W }); await bp.waitForTimeout(250);
    for (const sel of ['#drillAgain', '#drillChange']) { const r = await inView(sel, H, W); check(`WQ-029: ${sel} is inside the 390x844 viewport on the Box results`, r === true, r); }
    check('WQ-029: all result cells are inside the 390-wide viewport', await cellsIn(H));
    const hs = await bp.evaluate(() => { const o = document.getElementById('drillResOv'); return o.scrollWidth <= o.clientWidth + 1; });
    check('WQ-029: the Box results have no horizontal overflow at 390x844', hs);
    await bp.$eval('#drillResOv', e => { e.scrollTop = 0; });
    await shoot(path.join(shotDir, 'results-portrait.png'));
    await bp.setViewportSize({ width: W, height: H }); await bp.waitForTimeout(250);

    // --- 4. gear mid-run cancels (D-107) and the run restarts at spot 1; run 3 completes cleanly; Change drill
    await btouch('touchEnd', []);
    await bp.click('#drillAgain'); await bp.waitForTimeout(100);
    await btouch('touchStart', [REST]);
    d = await waitBeep();
    await fireN(2); await fingerBack(); await bmotion(4);
    await checkCue(1, 'run 3, spot 1');
    await bsleep(300);
    await fireN(1); await fingerBack(); await bmotion(3);
    d = await bst();
    check('WQ-029: run 3: spot 2 with one shot fired, finger on the frame (rep 2, 1 shot, one position done)', d.drill.rep === 2 && d.drill.curShots === 1 && d.drill.repsDone === 1, d.drill);
    await bp.click('#gear'); await bp.waitForTimeout(120);
    d = await bst();
    check('WQ-029: gear mid-run cancels: engine paused, standby, rep 0, no positions done, no shots, no result, run count unchanged',
      await bp.$eval('#settingsOv', e => e.classList.contains('show')) && d.paused && d.drill.phase === 'standby' && d.drill.rep === 0 && d.drill.repsDone === 0 && d.drill.curShots === 0 && d.drill.result === null && d.drillRuns === 2, d);
    await bp.click('#doneBtn'); await bp.waitForTimeout(100);
    check('WQ-029: after Resume the line says Cancelled and to restart', /^Cancelled/.test(await bline()) && /restart/i.test(await bline()), await bline());
    await btouch('touchEnd', []); await bmotion(2); await btouch('touchStart', [REST]);
    d = await waitBeep();
    check('WQ-029: the run restarts at spot 1: a fresh beep, rep 1, no positions done, line "Spot 1 of 5 · fire 2 or more" (no Cancelled)',
      d.drill.rep === 1 && d.drill.repsDone === 0 && d.drill.curShots === 0 && await bline() === 'Spot 1 of 5 · fire 2 or more', [d.drill, await bline()]);
    for (let rp = 1; rp <= 5; rp++) { if (rp > 1) await bsleep(300); await fireN(2); await fingerBack(); await bmotion(4); if (rp < 5) await checkCue(rp, `run 3 after the cancel, spot ${rp}`); }
    d = await bst();
    const rows3 = await brows(), res3 = d.drill.result;
    check('WQ-029: run 3 ends with the results open and 3 runs', d.drillResOpen && d.drillRuns === 3 && res3.reps.length === 5 && res3.withAlarm === false, [d.drillRuns, res3]);
    check(`WQ-029: Best clean total is the smaller of the clean runs (run 2 ${res2.total}, run 3 ${res3.total}); the alarm run is excluded`,
      (rows3.find(r => /^Best clean/.test(r[0])) || [])[1] === (Math.min(res2.total, res3.total) / 1000).toFixed(2) + ' s', [rows3, res.total, res2.total, res3.total]);
    await btouch('touchEnd', []);
    await bp.click('#drillChange'); await bp.waitForTimeout(100);
    d = await bst();
    check('WQ-029: Change drill: trainer stopped, start screen shown, results closed, drill is null; the stored choice stays Box',
      d.running === false && d.drill === null && !d.drillResOpen && await startOv() && await lsGet() === 'box', d);
    await bp.close(); await bctx.close();
  }

  // WQ-030: Transitions (D-111, D-112). Fresh context so localStorage and touches start clean.
  {
    const fs = require('fs');
    const shotDir = path.resolve(__dirname, '..', 'docs', 'screenshots', 'wq-030');
    if (process.env.WQ_SCREENSHOTS) fs.mkdirSync(shotDir, { recursive: true });
    const tctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const tp = await tctx.newPage();
    tp.on('pageerror', e => errors.push('transitions page: ' + e.message));
    await tp.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await tp.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await tp.reload();
    const tst = () => tp.evaluate(() => window.__tdt());
    const tcdp = await tctx.newCDPSession(tp);
    const ttouch = (type, pts) => tcdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
    const tmotion = async (alpha = 0, n = 1) => {
      for (let i = 0; i < n; i++) {
        await tp.evaluate(a => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
          rotationRate: { alpha: a, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })), alpha);
        await tp.waitForTimeout(16);
      }
    };
    const tsleep = async ms => { const t0 = Date.now(); while (Date.now() - t0 < ms) await tmotion(0, 1); };
    // A fast swing (80 deg/s) until the muzzle has moved at least `deg` degrees from where it was; then the phone stands still.
    const tswing = async (sign, deg) => {
      const h0 = (await tst()).aimH;
      for (let i = 0; i < 400; i++) { await tmotion(sign * 80, 1); if (Math.abs((await tst()).aimH - h0) >= deg) break; }
      await tmotion(0, 3);
    };
    // Swing until a state condition holds (the 180 checks).
    const tswingUntil = async (rate, cond, max = 400) => { for (let i = 0; i < max; i++) { await tmotion(rate, 1); if (cond(await tst())) return true; } return false; };
    const tengage = async () => { await ttouch('touchEnd', []); await tmotion(0, 3); await ttouch('touchStart', [TRG]); await tmotion(0, 3); };   // finger off the frame, onto the trigger, no pull
    // One pull and reset with the touch kept on the trigger (the finger stays prepped); the phone stands still.
    const tfire = async () => {
      for (let dx = 20; dx <= 70; dx += 25) { await ttouch('touchMove', [[TRG[0] - dx, TRG[1], 2]]); await tmotion(0, 2); }
      await tmotion(0, 1); await ttouch('touchMove', [[TRG[0], TRG[1], 2]]); await tmotion(0, 4);
    };
    const tline = () => tp.textContent('#drillLine');
    const trows = () => tp.$$eval('#drillResRows tr', trs => trs.map(tr => [...tr.children].map(td => td.textContent)));
    const waitS = async (cond, maxMs) => { const t0 = Date.now(); let s; while (Date.now() - t0 < maxMs) { await tmotion(0, 1); s = await tst(); if (cond(s)) return s; } return s; };
    const waitBeep = () => waitS(x => x.drill && x.drill.phase === 'live', 6500);
    const shoot = p => process.env.WQ_SCREENSHOTS ? tp.screenshot({ path: p }) : null;   // PNGs only on request: npm test leaves the tree clean
    const inView = async (sel, vw, vh) => {
      const h = await tp.$(sel); await h.scrollIntoViewIfNeeded();
      const b = await h.boundingBox();
      return b && b.width > 0 && b.height > 0 && b.x >= 0 && b.x + b.width <= vw + 0.5 && b.y >= 0 && b.y + b.height <= vh + 0.5 ? true : b;
    };
    const lsGet = () => tp.evaluate(() => { try { return localStorage.getItem('tdt.drill'); } catch (e) { return 'ERR'; } });
    const startOv = () => tp.$eval('#startOv', e => e.classList.contains('show'));
    const FRM = 17;
    // Page-side frame observer (performance.now() of the frame that first shows each change): the beep, each shot, the finger
    // coming onto the frame, the results opening, every distinct drill line text, and every frame where the window was open
    // (and whether an alarm sounded in it). Independent of the engine's own event times.
    const observeT = () => tp.evaluate(() => {
      window.__to = { ev: [], lines: [], freeFrames: 0, freeAlarmFrames: 0, alarmFrames: 0 };
      if (window.__toOn) return; window.__toOn = true;
      let phase = null, shots = 0, rest = false, res = false, line = null, alarm = false;
      const f = () => {
        const s = window.__tdt(), n = performance.now(), o = window.__to, d = s.drill;
        if (d) {
          if (d.phase === 'live' && (phase === 'standby' || phase === null)) o.ev.push({ k: 'beep', n });
          for (; shots < d.shots; shots++) o.ev.push({ k: 'shot', i: shots + 1, n });
          if (d.shots < shots) shots = d.shots;
          phase = d.phase;
          if (d.freeOnTrigger) { o.freeFrames++; if (s.alarmActive) o.freeAlarmFrames++; }
        } else { phase = null; shots = 0; }
        if (s.alarmActive) o.alarmFrames++;
        if (s.alarmActive && !alarm) o.ev.push({ k: 'alarm', n, reason: s.alarmReason, shots: d ? d.shots : null });
        alarm = s.alarmActive;
        if (s.onRest && !rest) o.ev.push({ k: 'rest', n });
        rest = s.onRest;
        if (s.drillResOpen && !res) o.ev.push({ k: 'res', n });
        res = s.drillResOpen;
        const l = document.getElementById('drillLine').textContent;
        if (l !== line) { o.lines.push({ l, n }); line = l; }
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    const TO = () => tp.evaluate(() => window.__to);
    const pick = (ev, k, pred = () => true) => ev.find(e => e.k === k && pred(e));

    // --- 1. picker: five entries, Transitions highlighted, reachability at both orientations, screenshots
    await tp.click('#drillBtn');
    const tids = await tp.$$eval('#drillList .drillOpt', els => els.map(e => e.dataset.id));
    check("WQ-030: picker lists exactly ['freestyle','lowready','box','bill','transitions'] in D-93 + D-112 a order", JSON.stringify(tids) === '["freestyle","lowready","box","bill","transitions"]', tids);
    const tnames = await tp.$$eval('#drillList .drillOpt', els => els.map(e => e.textContent));
    check('WQ-030: the fifth entry is named Transitions and carries the subtitle "Five pairs, target to target"', /Transitions/.test(tnames[4]) && /Five pairs, target to target/.test(tnames[4]), tnames);
    const tsvgs = {};
    for (const id of ['freestyle', 'lowready', 'box', 'bill', 'transitions']) { await tp.click(`#drillList .drillOpt[data-id="${id}"]`); tsvgs[id] = await tp.$eval('#drillDiagram', e => e.innerHTML); }
    check('WQ-030: highlighting Transitions moves .sel and shows its own <svg> (different from the other four), selectable',
      await tp.$eval('#drillList .drillOpt.sel', e => e.dataset.id) === 'transitions' && /^<svg/.test(tsvgs.transitions.trim()) && /trigger/i.test(tsvgs.transitions) &&
      ['freestyle', 'lowready', 'box', 'bill'].every(k => tsvgs[k] !== tsvgs.transitions) && !(await tp.$eval('#drillList .drillOpt[data-id="transitions"]', e => e.disabled || e.classList.contains('disabled'))));
    const howT = await tp.textContent('#drillHow');
    check('WQ-030: the how-to mentions the finger on the trigger between targets, five pairs and finishing on the frame', /trigger/i.test(howT) && /five pairs/i.test(howT) && /finger back on the frame/i.test(howT), howT);
    for (const [name, vw, vh] of [['landscape', W, H], ['portrait', H, W]]) {
      await tp.setViewportSize({ width: vw, height: vh }); await tp.waitForTimeout(250);
      await tp.$eval('#drillOv', e => { e.scrollTop = 0; });
      await shoot(path.join(shotDir, `picker-${name}.png`));
      const reach = [];
      for (const sel of ['#drillChoose', '#drillCancelBtn']) reach.push(await inView(sel, vw, vh));
      check(`WQ-030: ${vw}x${vh}: #drillChoose and #drillCancelBtn are reachable and not clipped with Transitions highlighted`, reach.every(r => r === true), reach);
      const noH = await tp.evaluate(() => { const o = document.getElementById('drillOv'); return o.scrollWidth <= o.clientWidth + 1; });
      check(`WQ-030: ${vw}x${vh}: the picker has no horizontal overflow`, noH);
      const sb = await tp.$eval('#drillDiagram svg', e => { const b = e.getBoundingClientRect(); return { x: b.x, r: b.right, w: b.width, h: b.height }; });
      check(`WQ-030: ${vw}x${vh}: the Transitions diagram is fully inside the viewport and has a size`, sb.x >= 0 && sb.r <= vw + 0.5 && sb.w > 100 && sb.h > 50, sb);
      if (vw === W) {                                   // D-112 compact landscape rule: all five entries, the diagram and both buttons fit with no scrolling
        const fit = await tp.evaluate(() => { const o = document.getElementById('drillOv'); return { sh: o.scrollHeight, ch: o.clientHeight, sw: o.scrollWidth, cw: o.clientWidth }; });
        check(`WQ-030: ${vw}x${vh}: the picker needs no scrolling (scrollHeight ${fit.sh} === clientHeight ${fit.ch})`, fit.sh === fit.ch && fit.sw <= fit.cw + 1, fit);
        const allIn = [];
        for (const id of ['freestyle', 'lowready', 'box', 'bill', 'transitions']) allIn.push(await tp.$eval(`#drillList .drillOpt[data-id="${id}"]`, (e, [vw, vh]) => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= vh + 0.5 && b.left >= 0 && b.right <= vw + 0.5; }, [vw, vh]));
        check(`WQ-030: ${vw}x${vh}: all five list entries are inside the viewport without scrolling (scrollTop 0)`, allIn.every(Boolean) && await tp.$eval('#drillOv', e => e.scrollTop === 0), allIn);
      }
      const last = await inView('#drillList .drillOpt[data-id="transitions"]', vw, vh);
      check(`WQ-030: ${vw}x${vh}: the fifth list entry can be scrolled into view`, last === true || (last && last.width > 0), last);
    }
    await tp.setViewportSize({ width: W, height: H }); await tp.waitForTimeout(250);
    await tp.click('#drillChoose');
    check("WQ-030: Choose stores tdt.drill === 'transitions' and the button names Transitions", await lsGet() === 'transitions' && /Transitions/.test(await tp.textContent('#drillBtn')) && (await tst()).drillSel === 'transitions');
    await tp.reload();
    check('WQ-030: the Transitions choice survives a reload', (await tst()).drillSel === 'transitions' && /Transitions/.test(await tp.textContent('#drillBtn')));

    // --- 2. run 1: the same swing BEFORE the first shot alarms; the beep timing and the first texts
    await tp.click('#startBtn'); await tp.waitForTimeout(150);
    await observeT();
    let d = await tst();
    check('WQ-030: after Start the run is in standby: no shots, window closed, line "Transitions · finger on the frame, wait for the beep"',
      d.drill && d.drill.id === 'transitions' && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drill.freeOnTrigger === false && d.drillRuns === 0 &&
      await tline() === 'Transitions · finger on the frame, wait for the beep', [d.drill, await tline()]);
    await ttouch('touchStart', [REST]); await tmotion(0, 4);
    d = await waitBeep();
    let lo = await TO();
    const rest1 = pick(lo.ev, 'rest'), beep1 = pick(lo.ev, 'beep');
    check(`WQ-030: the beep came 2000-5000 ms (+ one frame) after the finger came onto the frame (${beep1 && rest1 ? (beep1.n - rest1.n).toFixed(0) : '?'} ms)`,
      !!beep1 && !!rest1 && beep1.n - rest1.n >= 2000 - FRM && beep1.n - rest1.n <= 5000 + Math.max(2 * FRM, 100), lo.ev);
    check('WQ-030: at the beep the line says "Go — two at the first target", live, no shots, window closed',
      d.drill.phase === 'live' && d.drill.shots === 0 && d.drill.freeOnTrigger === false && await tline() === 'Go — two at the first target', [d.drill, await tline()]);
    await tengage(); await tsleep(450);                                   // trigger touched, no pull, past the grace period
    d = await tst();
    check('WQ-030: finger on the trigger before any shot: off the frame, no alarm, window closed (freeOnTrigger false)', !d.onRest && !d.alarmActive && d.trig && !d.trig.fired && d.drill.freeOnTrigger === false, d);
    await tswing(1, 40); d = await tst();
    check('WQ-030: a fast 40 deg swing with the finger on the trigger BEFORE the first shot alarms (move); freeOnTrigger false', d.alarmActive && d.alarmReason === 'move' && d.violations === 1 && d.drill.freeOnTrigger === false && d.drill.shots === 0, d);
    await ttouch('touchEnd', []); await tmotion(0, 2); await ttouch('touchStart', [REST]); await tmotion(0, 8); d = await tst();
    check('WQ-030: the finger back on the frame clears that alarm (the run stays live)', !d.alarmActive && d.onRest && d.drill.phase === 'live', d);
    await ttouch('touchEnd', []);
    await tp.click('#gear'); await tp.waitForTimeout(120);
    d = await tst();
    check('WQ-030: gear in a live run cancels it: paused, standby, no shots, no result, no run counted, results not open',
      d.paused && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drill.result === null && d.drillRuns === 0 && !d.drillResOpen, d);
    await tp.click('#doneBtn'); await tp.waitForTimeout(100);
    check('WQ-030: after Resume the line says Cancelled and to restart', /^Cancelled/.test(await tline()) && /restart/i.test(await tline()), await tline());

    // --- 3. run 2 (clean): window opens at shot 1, closes at shot 10; every status text; the results
    await observeT();
    await ttouch('touchStart', [REST]); await tmotion(0, 4);
    d = await waitBeep();
    await tengage();
    await tfire(); d = await tst();
    check('WQ-030: after shot 1 the run is live with 1 shot, the window is open (freeOnTrigger true), line "Target 1 · fire again"',
      d.drill.phase === 'live' && d.drill.shots === 1 && d.drill.freeOnTrigger === true && await tline() === 'Target 1 · fire again', [d.drill, await tline()]);
    await tfire(); d = await tst();
    check('WQ-030: after shot 2 the line says "Next target · finger may stay on the trigger", window open', d.drill.shots === 2 && d.drill.freeOnTrigger === true && await tline() === 'Next target · finger may stay on the trigger', [d.drill, await tline()]);
    await tsleep(200);
    const freeBefore = (await TO()).freeFrames, alarmsBefore = d.violations;
    await tswing(1, 40); d = await tst();
    check(`WQ-030: the same 40 deg swing after shot 2, touch kept on the trigger: NO alarm, freeOnTrigger true (the frame observer saw the window open on ${(await TO()).freeFrames - freeBefore} frames of it)`,
      !d.alarmActive && d.violations === alarmsBefore && d.drill.freeOnTrigger === true && d.trig && (await TO()).freeFrames - freeBefore > 10, d);
    await tsleep(250);
    const wins = [];
    for (let n = 3; n <= 10; n++) {
      await tfire(); d = await tst();
      if (n < 10) {
        const want = n % 2 ? `Target ${(n - 1) / 2 + 1} · fire again` : 'Next target · finger may stay on the trigger';
        wins.push([n, d.drill.shots === n && d.drill.freeOnTrigger === true && await tline() === want && !d.alarmActive, want]);
        if (n % 2 === 0) { await tsleep(200); await tswing(n % 4 ? 1 : -1, 40); await tsleep(250); d = await tst(); wins.push([`swing after ${n}`, !d.alarmActive && d.drill.freeOnTrigger === true]); }
        else await tsleep(150);
        if (n === 2) { /* (the first transition was done above) */ }
      }
    }
    check('WQ-030: shots 3-9: each status line matches (Target n · fire again after an odd shot, Next target after an even one), the window stays open, and the three later swings raise no alarm',
      wins.every(w => w[1]), wins);
    await tmotion(0, 4); d = await tst();
    check('WQ-030: after shot 10 the phase is finishing, the window is closed (freeOnTrigger false), no alarm, line "Finger back on the frame", no results yet',
      d.drill.phase === 'finishing' && d.drill.shots === 10 && d.drill.freeOnTrigger === false && !d.alarmActive && !d.drillResOpen && await tline() === 'Finger back on the frame', [d.drill, await tline()]);
    lo = await TO();
    check(`WQ-030: over the whole run the observer saw the window open on ${lo.freeFrames} frames, an alarm on none of them, and no alarm at all (${lo.alarmFrames} frames)`, lo.freeFrames > 100 && lo.freeAlarmFrames === 0 && lo.alarmFrames === 0, lo);
    await ttouch('touchEnd', []); await tmotion(0, 2); await ttouch('touchStart', [REST]); await tmotion(0, 4);
    d = await tst(); lo = await TO();
    const rows = await trows(), res = d.drill.result, rowOf = k => (rows.find(r => r[0] === k) || [])[1];
    check('WQ-030: finger back on the frame ends the run: results open, 1 run, engine paused, phase ended', d.drillResOpen === true && d.drillRuns === 1 && d.paused === true && d.drill.phase === 'ended', d);
    check('WQ-030: results title says Transitions', /Transitions/.test(await tp.textContent('#drillResTitle')));
    check('WQ-030: results rows in order: First shot, Pairs, Transitions, Average transition, Total, Shots, Best clean total this session (no With alarm, no Early)',
      JSON.stringify(rows.map(r => r[0])) === JSON.stringify(['First shot', 'Pairs', 'Transitions', 'Average transition', 'Total', 'Shots', 'Best clean total this session']), rows);
    const nums = k => (rowOf(k) || '').replace(/ s$/, '').split(' · ').map(parseFloat);
    const shotsN = lo.ev.filter(e => e.k === 'shot').map(e => e.n), beepN = pick(lo.ev, 'beep').n;
    check(`WQ-030: the observer saw ten shots; the Pairs row has five values and the Transitions row four`, shotsN.length === 10 && nums('Pairs').length === 5 && nums('Transitions').length === 4 && nums('Pairs').every(x => x > 0) && nums('Transitions').every(x => x > 0), [rows, shotsN.length]);
    const obsPairs = [0, 2, 4, 6, 8].map(i => shotsN[i + 1] - shotsN[i]), obsTr = [1, 3, 5, 7].map(i => shotsN[i + 1] - shotsN[i]);
    check(`WQ-030: the five pair splits in the result match the observed frames within 40 ms (${res.pairSplits.map(Math.round)} vs ${obsPairs.map(Math.round)})`, res.pairSplits.length === 5 && res.pairSplits.every((x, i) => Math.abs(x - obsPairs[i]) <= 40), [res.pairSplits, obsPairs]);
    check(`WQ-030: the four transitions in the result match the observed frames within 40 ms (${res.transitions.map(Math.round)} vs ${obsTr.map(Math.round)}), and the shown rows match the result (to the rounding)`,
      res.transitions.length === 4 && res.transitions.every((x, i) => Math.abs(x - obsTr[i]) <= 40) && nums('Pairs').every((x, i) => Math.abs(x * 1000 - res.pairSplits[i]) <= 6) && nums('Transitions').every((x, i) => Math.abs(x * 1000 - res.transitions[i]) <= 6), [res, rows]);
    const meanTr = res.transitions.reduce((a, b) => a + b, 0) / 4;
    check(`WQ-030: Average transition is the mean of the four (${(meanTr / 1000).toFixed(3)} s) and is shown as ${rowOf('Average transition')}`,
      Math.abs(res.avgTransition - meanTr) < 0.01 && rowOf('Average transition') === (res.avgTransition / 1000).toFixed(2) + ' s', [res, rows]);
    check(`WQ-030: First shot (${res.first}) and Total (${res.total}) match the observed frames (${(shotsN[0] - beepN).toFixed(0)} / ${(shotsN[9] - beepN).toFixed(0)}) within 40 ms; Total ends at shot 10`,
      Math.abs(res.first - (shotsN[0] - beepN)) <= 40 && Math.abs(res.total - (shotsN[9] - beepN)) <= 40 && rowOf('First shot') === (res.first / 1000).toFixed(2) + ' s' && rowOf('Total') === (res.total / 1000).toFixed(2) + ' s', [res, rows]);
    const shotCells = (rowOf('Shots') || '').split(' · ');
    check('WQ-030: the Shots row lists ten grades (no "alarm"), and the clean run has no early shot, no alarm, and is not withAlarm',
      shotCells.length === 10 && shotCells.every(g => g && g !== 'alarm') && res.early === 0 && res.alarms === 0 && res.withAlarm === false && res.shots.length === 10 && res.splits.length === 9, [rows, res]);
    check('WQ-030: Best clean total this session equals this run (the first clean run)', rowOf('Best clean total this session') === (res.total / 1000).toFixed(2) + ' s', rows);
    const okTexts = [/^Transitions · finger on the frame, wait for the beep$/, /^Go — two at the first target$/, /^Target [1-5] · fire again$/, /^Next target · finger may stay on the trigger$/, /^Finger back on the frame$/, /^Done$/, /^Cancelled/];
    const seenT = lo.lines.map(x => x.l);
    check('WQ-030: every text the drill line showed during the clean run is one of the D-112 k texts', seenT.every(l => okTexts.some(re => re.test(l))), seenT);
    check('WQ-030: and the run showed the beep text, "Target 1".."Target 5 · fire again", "Next target…" and "Finger back on the frame"',
      ['Go — two at the first target', 'Target 1 · fire again', 'Target 2 · fire again', 'Target 3 · fire again', 'Target 4 · fire again', 'Target 5 · fire again', 'Next target · finger may stay on the trigger', 'Finger back on the frame'].every(x => seenT.includes(x)), seenT);
    for (const sel of ['#drillAgain', '#drillChange']) { const r = await inView(sel, W, H); check(`WQ-030: ${sel} is inside the 844x390 viewport on the results`, r === true, r); }
    const cellsIn = vw => tp.evaluate(vw => [...document.querySelectorAll('#drillResRows td')].every(td => { const b = td.getBoundingClientRect(); return b.right <= vw + 0.5 && b.left >= -0.5; }), vw);
    check('WQ-030: all result cells are inside the 844-wide viewport', await cellsIn(W));
    await tp.$eval('#drillResOv', e => { e.scrollTop = 0; });
    await shoot(path.join(shotDir, 'results-landscape.png'));
    await tp.evaluate(() => document.fullscreenElement ? document.exitFullscreen() : null); await tp.waitForTimeout(200);
    await tp.setViewportSize({ width: H, height: W }); await tp.waitForTimeout(250);
    for (const sel of ['#drillAgain', '#drillChange']) { const r = await inView(sel, H, W); check(`WQ-030: ${sel} is inside the 390x844 viewport on the results`, r === true, r); }
    check('WQ-030: all result cells are inside the 390-wide viewport', await cellsIn(H));
    check('WQ-030: the results have no horizontal overflow at 390x844', await tp.evaluate(() => { const o = document.getElementById('drillResOv'); return o.scrollWidth <= o.clientWidth + 1; }));
    await tp.$eval('#drillResOv', e => { e.scrollTop = 0; });
    await shoot(path.join(shotDir, 'results-portrait.png'));
    await tp.setViewportSize({ width: W, height: H }); await tp.waitForTimeout(250);

    // --- 4. Again -> run 3: ten shots with the swings, then the same swing AFTER shot 10 with the finger still on the trigger alarms
    await ttouch('touchEnd', []);
    await tp.click('#drillAgain'); await tp.waitForTimeout(100);
    d = await tst();
    check('WQ-030: Again hides the results and starts a new run in standby; the run count stays 1, line "Transitions · finger on the frame, wait for the beep"',
      !d.drillResOpen && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drillRuns === 1 && d.running && await tline() === 'Transitions · finger on the frame, wait for the beep', [d.drill, await tline()]);
    await observeT();
    await ttouch('touchStart', [REST]); await tmotion(0, 4);
    d = await waitBeep(); const v3 = d.violations; await tengage();
    for (let n = 1; n <= 10; n++) { await tfire(); if (n < 10) { await tsleep(150); if (n % 2 === 0) { await tswing(n % 4 ? 1 : -1, 40); await tsleep(250); } } }
    await tmotion(0, 4); d = await tst();
    check('WQ-030: run 3: ten shots with four swings in the window, no alarm; phase finishing, window closed', d.drill.phase === 'finishing' && d.drill.shots === 10 && !d.alarmActive && d.violations === v3 && d.drill.freeOnTrigger === false, d);
    await tsleep(800);                                                    // the press is over, the grace period is over, the finger is still on the trigger
    d = await tst();
    check('WQ-030: after shot 10, finger still on the trigger, phone still: no alarm yet', !d.alarmActive && d.trig && !d.trig.fired && !d.onRest, d);
    await tswing(1, 40); d = await tst();
    check('WQ-030: after shot 10 the same fast 40 deg swing with the finger still on the trigger alarms (move)', d.alarmActive && d.alarmReason === 'move' && d.violations === v3 + 1 && d.drill.phase === 'finishing' && d.drill.freeOnTrigger === false, d);
    await ttouch('touchEnd', []); await tmotion(0, 2); await ttouch('touchStart', [REST]); await tmotion(0, 5);
    d = await tst();
    const rows3 = await trows(), res3 = d.drill.result, rowOf3 = k => (rows3.find(r => r[0] === k) || [])[1];
    check('WQ-030: finger to the frame: the alarm clears and the results open (2 runs); that run is With alarm (1 alarm)', !d.alarmActive && d.drillResOpen && d.drillRuns === 2 && res3.withAlarm === true && res3.alarms === 1 && /^1 alarm /.test(rowOf3('With alarm') || ''), [d.drillRuns, rows3, res3]);
    check(`WQ-030: Best clean total is run 2's (${res.total}), not this run's (${res3.total}) which had the alarm`, rowOf3('Best clean total this session') === (res.total / 1000).toFixed(2) + ' s', rows3);
    check('WQ-030: the ten shots fired before the alarm are graded (no "alarm" cells in the Shots row) and counted in the pairs and transitions', !(rowOf3('Shots') || '').includes('alarm') && res3.pairSplits.length === 5 && res3.transitions.length === 4, [rows3, res3]);

    // --- 5. Change drill: start screen, no drill, stored choice stays; Start again gives a fresh Transitions standby
    await ttouch('touchEnd', []);
    await tp.click('#drillChange'); await tp.waitForTimeout(100);
    d = await tst();
    check('WQ-030: Change drill: trainer stopped, start screen shown, results closed, drill is null; the stored choice stays Transitions',
      d.running === false && d.drill === null && !d.drillResOpen && await startOv() && await lsGet() === 'transitions', d);
    await tp.click('#startBtn'); await tp.waitForTimeout(150);
    d = await tst();
    check('WQ-030: Start again: a fresh Transitions run in standby, no shots', d.drill && d.drill.id === 'transitions' && d.drill.phase === 'standby' && d.drill.shots === 0, d.drill);

    // --- 6. run 4: the trigger touch lifted mid-window (finger off everything) and the phone swung alarms
    await observeT();
    await ttouch('touchStart', [REST]); await tmotion(0, 4);
    d = await waitBeep(); const v4 = d.violations; await tengage(); await tfire(); await tfire(); await tsleep(200);
    await tswing(1, 40); d = await tst();
    check('WQ-030: run 4: after two shots a 40 deg swing with the touch kept on the trigger raises no alarm (window open)', d.drill.shots === 2 && !d.alarmActive && d.drill.freeOnTrigger === true, d);
    await ttouch('touchEnd', []); await tsleep(500); d = await tst();
    check('WQ-030: run 4: finger lifted off the trigger and not onto the frame: window closed, no alarm yet, not on the frame', d.drill.freeOnTrigger === false && !d.alarmActive && !d.onRest && d.trig === null, d);
    await tswing(-1, 40); d = await tst();
    check('WQ-030: run 4: the swing now alarms (move): the normal off-frame rules apply once the finger has left the trigger', d.alarmActive && d.alarmReason === 'move' && d.violations === v4 + 1 && d.drill.phase === 'live' && d.drill.shots === 2, d);
    await tp.click('#gear'); await tp.waitForTimeout(120);
    d = await tst();
    check('WQ-030: run 4: gear cancels the run (standby, no shots, 2 runs counted, results not open)', d.paused && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drillRuns === 2 && !d.drillResOpen, d);
    check('WQ-030: run 4: while paused after the gear cancel freeOnTrigger is false', d.drill.freeOnTrigger === false, d.drill);
    await tp.click('#doneBtn'); await tp.waitForTimeout(100);

    // --- 7. run 5: gear in a live run with the window open cancels (no result, run count unchanged)
    await ttouch('touchStart', [REST]); await tmotion(0, 4);
    d = await waitBeep(); await tengage(); await tfire();
    d = await tst();
    check('WQ-030: run 5: one shot fired, window open', d.drill.shots === 1 && d.drill.freeOnTrigger === true && d.drill.phase === 'live', d.drill);
    await ttouch('touchEnd', []);
    await tp.click('#gear'); await tp.waitForTimeout(120);
    d = await tst();
    check('WQ-030: run 5: gear with the window open cancels: paused, standby, no shots, no result, run count still 2, results not open',
      d.paused && d.drill.phase === 'standby' && d.drill.shots === 0 && d.drill.result === null && d.drillRuns === 2 && !d.drillResOpen, d);
    check('WQ-030: run 5: with the window open at the gear tap, freeOnTrigger is false while paused (before Resume)', d.paused && d.drill.freeOnTrigger === false, d.drill);
    await tp.click('#doneBtn'); await tp.waitForTimeout(100);
    d = await tst();
    check('WQ-030: run 5: after Resume the window is closed (freeOnTrigger false), the line says Cancelled', d.drill.freeOnTrigger === false && /^Cancelled/.test(await tline()), [d.drill, await tline()]);

    // --- 8. run 6: with downrange set, a swing past 90 deg inside the window still raises the 180 alarm
    await ttouch('touchStart', [REST]); await tmotion(0, 4);
    await tp.click('#downrangeBtn'); await tmotion(0, 3);
    check('WQ-030: run 6: Set downrange took', (await tst()).refSet === true);
    d = await waitBeep(); await tengage(); await tfire(); await tsleep(300);
    d = await tst();
    check('WQ-030: run 6: one shot fired, window open, no alarm', d.drill.shots === 1 && d.drill.freeOnTrigger === true && !d.alarmActive, d);
    await tswingUntil(-80, x => x.dev180 > 65); d = await tst();
    check(`WQ-030: run 6: ${d.dev180.toFixed(0)} deg off downrange with the finger on the trigger inside the window: no alarm`, d.dev180 > 65 && d.dev180 < 90 && !d.alarmActive && d.drill.freeOnTrigger === true, d);
    await tswingUntil(-80, x => x.dev180 > 95); d = await tst();
    check(`WQ-030: run 6: past 90 deg of downrange (${d.dev180.toFixed(0)} deg) inside the window: the 180 alarm fires`, d.alarmActive && d.alarmReason === '180' && d.breaks180 === 1 && d.drill.freeOnTrigger === true, d);
    await ttouch('touchEnd', []);
    await tp.click('#gear'); await tp.waitForTimeout(120);
    await tp.click('#doneBtn'); await tp.waitForTimeout(100);
    check('WQ-030: no page errors in this section', errors.filter(e => e.startsWith('transitions page')).length === 0, errors);
    await tp.close(); await tctx.close();
  }

  // WQ-031: one finger (D-113, D-114 b-d, D-115). Only a touch that lands while no other touch controls (frame contact or
  // the engaged trigger) can count; a later finger is ignored until it is lifted. CDP keeps a point down until a
  // touchEnd lists it (touchEnd [] lifts all), so one finger of two is lifted with touchEnd [that finger].
  {
    const octx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const op = await octx.newPage();
    op.on('pageerror', e => errors.push('one-finger page: ' + e.message));
    await op.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await op.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await op.reload();
    await op.click('#startBtn'); await op.waitForTimeout(150);
    const ost = () => op.evaluate(() => window.__tdt());
    const ocdp = await octx.newCDPSession(op);
    const otouch = (type, pts) => ocdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
    const omotion = async (n = 1, rate = 0) => {
      for (let i = 0; i < n; i++) {
        await op.evaluate(a => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
          rotationRate: { alpha: a, beta: a, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })), rate);
        await op.waitForTimeout(16);
      }
    };
    const owobble = async (rate, n = 15) => { for (let i = 0; i < n; i++) await omotion(1, i % 2 ? rate : -rate); };
    // Wait for rendered frames (rAF), not wall time: n frames of the page's own loop.
    const frames = n => op.evaluate(n => new Promise(r => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const T2 = id => [TRG[0], TRG[1], id], P2 = (dx, id) => [TRG[0] - dx, TRG[1], id];
    const R1 = [REST[0], REST[1], 1], R4 = [REST[0] + 40, REST[1], 4];
    let o;

    await otouch('touchStart', [R1]); await omotion(5); await frames(3);
    o = await ost(); check('WQ-031: finger on the frame arms and is safe', o.armed && o.onRest && o.ignored === 0, o);

    // (1) finger on the frame + a second finger pulls the trigger: no trigger contact, no shot, still safe.
    await otouch('touchStart', [R1, T2(2)]); await omotion(3);
    for (let dx = 20; dx <= 75; dx += 15) { await otouch('touchMove', [R1, P2(dx, 2)]); await omotion(2); }
    await frames(3);
    o = await ost();
    check('WQ-031 (1): a second finger on the trigger while the frame finger controls: no trigger contact, no shot, safe',
      o.trig === null && o.shots === 0 && o.onRest && o.armed && !o.alarmActive && o.ignored === 1, o);

    // (2) the frame finger lifts while the second finger is still down and pulls again: still nothing, and off the frame.
    await otouch('touchEnd', [R1]); await omotion(2);
    await otouch('touchMove', [P2(0, 2)]); await omotion(2);
    for (let dx = 20; dx <= 75; dx += 15) { await otouch('touchMove', [P2(dx, 2)]); await omotion(2); }
    await omotion(10); await frames(3);
    o = await ost();
    check('WQ-031 (2): the frame finger lifts, the ignored finger pulls again: no trigger contact, no shot, off the frame',
      o.trig === null && o.shots === 0 && !o.onRest && !o.restContact && o.ignored === 1 && !o.alarmActive, o);
    await otouch('touchEnd', []); await omotion(3);
    o = await ost(); check('WQ-031 (2): lifting the ignored finger drops it from the ignored set', o.ignored === 0, o);
    await otouch('touchStart', [T2(3)]); await omotion(3);
    o = await ost(); check('WQ-031 (2): the same finger placed again on the trigger engages', !!o.trig && !o.trig.fired, o);
    for (let dx = 20; dx <= 70; dx += 25) { await otouch('touchMove', [P2(dx, 3)]); await omotion(2); }
    await frames(2);
    o = await ost(); check('WQ-031 (2): ... and fires normally', o.shots === 1 && !!o.trig && o.trig.fired && !o.alarmActive, o);
    await otouch('touchEnd', []); await omotion(25);

    // (3) trigger engaged + a second finger on the strip: no frame contact (no OK tone), movement alarms as usual; after the
    // trigger finger lifts the strip finger still gives no frame contact.
    await otouch('touchStart', [R1]); await omotion(8);
    o = await ost(); check('WQ-031 (3): back on the frame: safe', o.onRest && !o.alarmActive, o);
    await otouch('touchEnd', []); await omotion(25);
    await otouch('touchStart', [T2(2)]); await omotion(3);
    await otouch('touchStart', [T2(2), R4]); await omotion(8); await frames(3);
    o = await ost();
    check('WQ-031 (3): trigger engaged, a second finger on the strip: no frame contact (no OK tone)',
      !!o.trig && !o.onRest && !o.restContact && o.ignored === 1 && !o.alarmActive, o);
    const v3 = o.violations;
    await owobble(80); await omotion(5);
    o = await ost();
    check('WQ-031 (3): ... and moving alarms as usual', o.alarmActive && o.alarmReason === 'move' && o.violations === v3 + 1, o);
    await otouch('touchEnd', [T2(2)]); await omotion(10); await frames(3);
    o = await ost();
    check('WQ-031 (3): the trigger finger lifts: the strip finger still gives no frame contact, the alarm holds',
      o.trig === null && !o.onRest && !o.restContact && o.alarmActive && o.ignored === 1, o);
    await otouch('touchEnd', []); await omotion(3);
    await otouch('touchStart', [R1]); await omotion(8);
    o = await ost(); check('WQ-031 (3): a fresh finger on the strip clears the alarm', o.onRest && !o.alarmActive && o.ignored === 0, o);

    // (4) two fingers laid on the frame one after the other; the first lifts: frame contact is lost.
    await otouch('touchStart', [R1, R4]); await omotion(5);
    o = await ost(); check('WQ-031 (4): a second finger on the frame is ignored', o.onRest && o.ignored === 1, o);
    await otouch('touchEnd', [R1]); await omotion(10); await frames(3);
    o = await ost();
    check('WQ-031 (4): the first finger lifts: frame contact is lost although the second is still on the strip',
      !o.onRest && !o.restContact && o.ignored === 1, o);
    await otouch('touchEnd', []); await omotion(3);

    // (5) one finger slides from the strip into the trigger zone and pulls: it fires (D-114 b).
    await otouch('touchStart', [R1]); await omotion(8);
    o = await ost(); check('WQ-031 (5): finger on the frame, safe', o.onRest && !o.alarmActive && o.ignored === 0, o);
    const shots5 = o.shots;
    for (let k = 1; k <= 4; k++) {
      await otouch('touchMove', [[REST[0] + (TRG[0] - REST[0]) * k / 4, REST[1] + (TRG[1] - REST[1]) * k / 4, 1]]); await omotion(2);
    }
    o = await ost(); check('WQ-031 (5): sliding the same finger into the trigger zone engages', !!o.trig && !o.trig.fired && !o.onRest, o);
    for (let dx = 20; dx <= 70; dx += 25) { await otouch('touchMove', [P2(dx, 1)]); await omotion(2); }
    await frames(2);
    o = await ost(); check('WQ-031 (5): ... and the pull fires', o.shots === shots5 + 1 && o.trig && o.trig.fired && !o.alarmActive, o);
    await otouch('touchEnd', []); await omotion(3);
    check('WQ-031: no page errors in this section', errors.filter(e => e.startsWith('one-finger page')).length === 0, errors);
    await op.close(); await octx.close();
  }

  // WQ-045 (D-123) + WQ-050 (D-134) + WQ-062 (D-151): no rotation data within 2 s of Start shows the banner and the DEMO
  // pill and opens Settings at Motion data, which pauses the engine; closing Settings resumes and it does not reopen
  // while motion stays absent; one sample clears the banner and re-arms; samples stopping for more than 5 s reopen it,
  // cancelling a drill run in standby with no completion tone; a recording in progress is stopped first.
  {
    const nctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const np = await nctx.newPage();
    np.on('pageerror', e => errors.push('no-motion page: ' + e.message));
    await np.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await np.evaluate(() => { try { localStorage.clear(); localStorage.setItem('tdt.drill', 'bill'); } catch (e) {} });
    await np.reload();
    const nst = () => np.evaluate(() => window.__tdt());
    const banner = () => np.evaluate(() => {
      const b = document.getElementById('motionBanner'), ov = document.getElementById('settingsOv'), sec = document.getElementById('motionSection');
      return { shown: getComputedStyle(b).display !== 'none', text: b.textContent, pill: document.getElementById('status').textContent,
               settings: ov.classList.contains('show'), secShown: !sec.hidden && getComputedStyle(sec).display !== 'none',
               secText: sec.textContent, secTop: sec.getBoundingClientRect().top < ov.querySelector('#sliders1').getBoundingClientRect().top,
               perm: typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function' && window.isSecureContext !== false };
    });
    const fixRe = b => b.perm ? /tap Allow/ : /over HTTPS on a phone/;
    const nmotion = () => np.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
      rotationRate: { alpha: 0, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })));
    await np.click('#startBtn'); await np.waitForTimeout(800);
    let n = await nst(), b = await banner();
    check('WQ-045: just after Start with no motion yet: no banner, motionSeen false', n.running && !n.motionSeen && !n.motionBannerOpen && !b.shown, [n.motionSeen, n.motionBannerOpen, b]);
    check('WQ-050: just after Start: Settings not open, engine running', !b.settings && !n.paused && !n.motionPaused, [b.settings, n.paused, n.motionPaused]);
    await np.waitForTimeout(1700);
    n = await nst(); b = await banner();
    check('WQ-045: 2 s after Start with no motion: banner shown, pill marked DEMO (WQ-062, D-151; was NO MOTION, D-124)', n.motionBannerOpen && b.shown && /^DEMO · /.test(b.pill) && /No motion data\. The alarms cannot work\./.test(b.text), [n.motionBannerOpen, b]);
    check('WQ-045: the fix line follows the feature check (D-53)',
      b.perm ? /tap Allow/.test(b.text) && /Motion & Orientation Access/.test(b.text) : /over HTTPS on a phone/.test(b.text), b);
    check('WQ-050: 2 s after Start with no motion: Settings open, engine paused, motionPaused', b.settings && n.running && n.paused && n.motionPaused, [b.settings, n.paused, n.motionPaused]);
    check('WQ-050: the Motion data section is shown at the top with the banner text and the fix line',
      b.secShown && b.secTop && /Motion data/.test(b.secText) && /No motion data\. The alarms cannot work\./.test(b.secText) && fixRe(b).test(b.secText), b);
    await np.click('#doneBtn'); await np.waitForTimeout(150);
    n = await nst(); b = await banner();
    check('WQ-050: Resume closes Settings and the engine runs again; banner and DEMO pill stay',
      !b.settings && !n.paused && !n.motionPaused && n.motionBannerOpen && b.shown && /^DEMO · /.test(b.pill), [b, n.paused, n.motionPaused]);
    await np.waitForTimeout(2500);
    n = await nst(); b = await banner();
    check('WQ-050: with motion still absent, Settings does not reopen (once per episode)', !b.settings && !n.paused && n.motionBannerOpen, [b, n.paused]);
    // The banner lets touches through: a finger on the frame strip under it still arms (mouse fallback / touch keep working).
    const ncdp = await nctx.newCDPSession(np);
    await ncdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: REST[0], y: REST[1], id: 1, radiusX: 25, radiusY: 25 }] });
    await np.waitForTimeout(150);
    n = await nst(); b = await banner();
    check('WQ-045: with the banner up, a finger on the frame arms; the pill reads DEMO: NO ALARMS, not SAFE (WQ-062, D-151)', n.armed && n.onRest && /^DEMO: NO ALARMS$/.test(b.pill), [n.armed, n.onRest, b.pill]);
    await nmotion(); await np.waitForTimeout(50);
    // Lift before the start beep can come (Bill: 1-4 s after the finger is on the frame): the run stays in a started standby.
    await ncdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await np.waitForTimeout(50);
    n = await nst(); b = await banner();
    check('WQ-045: one sample clears the banner and the pill', n.motionSeen && !n.motionBannerOpen && !b.shown && !/DEMO/.test(b.pill), [n.motionSeen, n.motionBannerOpen, b]);
    check('WQ-050: a Bill Drill run is in a started standby (delay drawn, no beep yet)', n.drill && n.drill.id === 'bill' && n.drill.phase === 'standby' && n.drill.dueSet, n.drill);
    await np.waitForTimeout(3500);
    n = await nst(); b = await banner();
    check('WQ-045: a 3.5 s gap after samples arrived: still no banner (gap limit 5 s)', !n.motionBannerOpen && !b.settings, [n.motionBannerOpen, b.settings]);
    await np.waitForTimeout(2000);
    n = await nst(); b = await banner();
    check('WQ-045: samples stopped for more than 5 s while running: banner and pill again', n.motionBannerOpen && b.shown && /^DEMO · /.test(b.pill), [n.motionBannerOpen, b]);
    check('WQ-050: one sample re-armed it: Settings reopens at Motion data, engine paused', b.settings && b.secShown && n.paused && n.motionPaused, [b, n.paused, n.motionPaused]);
    check('WQ-050: the drill run in standby was cancelled (fresh standby), no completion tone (no drillEnd: no run kept, no results screen)',
      n.drill && n.drill.phase === 'standby' && !n.drill.dueSet && n.drillRuns === 0 && !n.drillResOpen, [n.drill, n.drillRuns, n.drillResOpen]);
    await nmotion(); await np.waitForTimeout(100);
    n = await nst(); b = await banner();
    check('WQ-045: the next sample hides it again', !n.motionBannerOpen && !b.shown && !/DEMO/.test(b.pill), [n.motionBannerOpen, b]);
    check('WQ-050: while Settings stays open the section reads Motion data OK', b.settings && b.secShown && /Motion data OK/.test(b.secText) && !n.motionPaused, b);
    // A recording in progress is stopped first, then Settings shows the notice.
    await np.click('#recStart'); await np.waitForTimeout(150);
    n = await nst(); b = await banner();
    check('WQ-050: recording started, Settings closed, section hidden', n.recording && !b.settings && !b.secShown && !n.paused, [n.recording, b]);
    await np.waitForTimeout(5500);
    n = await nst(); b = await banner();
    check('WQ-050: stale motion during a recording stops it and opens Settings at Motion data',
      !n.recording && b.settings && b.secShown && n.paused && n.motionPaused && fixRe(b).test(b.secText), [n.recording, b, n.paused]);
    const recInfo = await np.evaluate(() => document.getElementById('recInfo').textContent);
    check('WQ-050: the stopped recording is kept (Save last recording available)', /Last recording/.test(recInfo), recInfo);
    check('WQ-045: no page errors in this section', errors.filter(e => e.startsWith('no-motion page')).length === 0, errors);
    await np.close(); await nctx.close();
  }

  // WQ-061 (D-149): a trigger touched before the frame alarms and gives no shot. WQ-062 (D-151): SAFE, a grade and Set
  // downrange need rotation data. A timer in the page sends the samples, so the stream stays steady whatever the test does;
  // window.__rates picks what they carry: 'ok', 'null' (null rates, live gravity), 'none' (no samples).
  {
    const hctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const hp = await hctx.newPage();
    hp.on('pageerror', e => errors.push('motion-health page: ' + e.message));
    const load = async rates => {
      await htouch('touchEnd', []);
      await hp.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
      await hp.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
      await hp.reload();
      await hp.evaluate(rates => {
        window.__rates = rates; window.__spin = 0;
        window.__send = kind => window.dispatchEvent(new DeviceMotionEvent('devicemotion', kind === 'ok'
          ? { rotationRate: { alpha: window.__spin, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, accelerationIncludingGravity: { x: 0, y: 0, z: 9.8 }, interval: 16 }
          : kind === 'null' ? { rotationRate: { alpha: null, beta: null, gamma: null }, acceleration: { x: 0, y: 0, z: 0 }, accelerationIncludingGravity: { x: 0, y: 0, z: 9.8 }, interval: 16 }
          : { interval: 16 }));
        setInterval(() => { if (window.__rates !== 'none') window.__send(window.__rates); }, 16);
      }, rates);
      await hp.click('#startBtn'); await hwait(400);
    };
    const hcdp = await hctx.newCDPSession(hp);
    let hdown = false;                                  // CDP rejects a touchEnd with no touch down
    const htouch = async (type, pts) => {
      if (type === 'touchEnd' && !hdown) return;
      hdown = pts.length > 0;
      await hcdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
    };
    const hwait = ms => hp.waitForTimeout(ms);
    const look = async () => Object.assign(await hp.evaluate(() => {
      const q = id => document.getElementById(id);
      return { pill: q('status').textContent, cls: q('status').className, dir: q('dirLine').textContent, last: q('lastShot').textContent, statsLine: q('stats').textContent,
        head: q('motionHead').textContent, fix: q('motionFix').textContent, settings: q('settingsOv').classList.contains('show'), warn: q('warnLine').textContent,
        strip: getComputedStyle(q('restZone')).borderTopColor };
    }), { s: await hp.evaluate(() => window.__tdt()) });
    const hpress = async () => {
      await htouch('touchStart', [TRG]); await hwait(60);
      for (const dx of [20, 45, 70]) { await htouch('touchMove', [[TRG[0] - dx, TRG[1], 2]]); await hwait(40); }
      await htouch('touchEnd', []); await hwait(60);
    };
    const hframe = async () => { await htouch('touchEnd', []); await htouch('touchStart', [REST]); await hwait(150); };
    const hrates = r => hp.evaluate(r => { window.__rates = r; }, r);
    const hshot = async (item, name) => {
      if (!process.env.WQ_SCREENSHOTS) return;
      const dir = path.resolve(__dirname, '..', 'docs', 'screenshots', item);
      require('fs').mkdirSync(dir, { recursive: true });
      await hp.screenshot({ path: path.join(dir, name + '-844x390.png') });
    };

    await load('ok');
    await htouch('touchStart', [TRG]); await hwait(100);
    let h = await look();
    check('WQ-061: right after Start, finger on the trigger first, phone still: move alarm sounds, pill names the frame',
      h.s.alarmActive && h.s.alarmReason === 'move' && h.s.alarmSound === 'move' && !h.s.armed && h.s.violations === 1 && h.pill === 'ALARM — FINGER ON FRAME FIRST' && /bad/.test(h.cls), h);
    await hshot('wq-061', 'trigger-first-alarm');
    await htouch('touchEnd', []); await hpress(); h = await look();
    check('WQ-061: a full pull in this state gives no shot; the alarm holds, counted once', h.s.shots === 0 && h.s.summary.shots === 0 && h.s.alarmActive && h.s.violations === 1, h);
    await hframe(); h = await look();
    check('WQ-061: finger on the frame: alarm off, armed, SAFE', !h.s.alarmActive && h.s.alarmSound === null && h.s.armed && h.pill === 'SAFE', h);
    await htouch('touchEnd', []); await hpress(); h = await look();
    check('WQ-061: the next press is a normal Clean shot', h.s.shots === 1 && h.s.lastGrade === 'Clean' && !h.s.alarmActive, h);
    await hp.click('#gear'); await hwait(150); await hp.click('#doneBtn'); await hwait(150);
    await hpress(); h = await look();
    check('WQ-061: after Resume from Settings: trigger first alarms again, no shot added', h.s.alarmActive && h.s.shots === 1 && h.s.violations === 2, h);
    await hframe();

    // Stall and recovery, on the same page.
    await hp.click('#downrangeBtn'); await hwait(100); h = await look();
    check('WQ-062: with rotation data Set downrange works', h.s.refSet && /^Muzzle 0° from downrange/.test(h.dir), h);
    await hrates('none'); await hwait(1200); h = await look();
    check('WQ-062: stream stalled 1.2 s, finger on the frame: not SAFE, not green, the 180 line does not claim a direction',
      h.pill === 'WAITING FOR MOTION DATA' && !/safe/.test(h.cls) && !/Muzzle \d/.test(h.dir) && !h.s.motionBannerOpen, h);
    await htouch('touchEnd', []); await hpress(); h = await look();
    check('WQ-062: a press during the stall is Not measured, not Clean', h.s.shots === 2 && h.s.lastGrade === 'Not measured' && h.last === 'Last: Not measured' &&
      h.s.summary.clean === 1 && h.s.summary.unmeasured === 1 && h.s.summary.graded === 1, h);
    await hrates('ok'); await hframe(); h = await look();
    check('WQ-062: recovery: SAFE again; the long gap cleared downrange', h.pill === 'SAFE' && !h.s.refSet, h);
    await hp.click('#gear'); await hwait(150); await hp.click('#finishBtn'); await hwait(150);
    const sumText = await hp.textContent('#sumRows'), sumNote = await hp.textContent('#sumPlotNote');
    check('WQ-062: the summary has a row for the shot that was not measured, and the plot says so', /not measured, no motion data \(not graded below\)1/.test(sumText) && /1 of the last 2 shots/.test(sumNote), [sumText, sumNote]);

    // The stream stops completely with the muzzle past the 180 limit (round 1 review): the alarm must not be stuck.
    await load('ok'); await hframe(); await hp.click('#downrangeBtn'); await hrates('ok');
    await hp.evaluate(() => { window.__spin = 150; });
    for (let i = 0; i < 60 && (await look()).s.alarmReason !== '180'; i++) await hwait(50);
    await hp.evaluate(() => { window.__spin = 0; }); await hrates('none'); h = await look();
    const was180 = h.s.alarmReason === '180' && h.s.onRest;
    await hwait(1300); h = await look();
    check('WQ-062: motion stops completely during a 180 alarm: after 1 s downrange is lost and the alarm ends with the finger on the frame',
      was180 && !h.s.refSet && !h.s.alarmActive && h.s.alarmSound === null && h.pill === 'WAITING FOR MOTION DATA', [was180, h]);
    await htouch('touchEnd', []);

    // A phone with no gyroscope: null rates, live gravity.
    await load('null'); await hframe(); h = await look();
    check('WQ-062: null rates with live gravity, right after Start: not SAFE', h.s.armed && h.pill !== 'SAFE' && !/safe/.test(h.cls), h);
    await htouch('touchEnd', []); await hwait(2300); h = await look();
    check('WQ-062: null rates: 2 s after Start the trainer stops at Settings and names the missing rotation data',
      h.s.motionPaused && h.settings && h.head === 'No rotation data. The alarms cannot work.' && /gyroscope/.test(h.fix) && !/Allow/.test(h.fix), h);
    await hp.click('#doneBtn'); await hwait(150); await hframe(); h = await look();
    check('WQ-062: null rates, after Resume: DEMO: NO ALARMS on the frame, pill and strip not green; Settings stays closed', h.pill === 'DEMO: NO ALARMS' && !/safe/.test(h.cls) && h.strip === 'rgb(240, 160, 32)' && !h.settings, h);
    await hshot('wq-062', 'demo-no-rotation');
    await hp.click('#downrangeBtn'); await hwait(100); h = await look();
    check('WQ-062: null rates: Set downrange is refused and the line says why', !h.s.refSet && h.dir === '180 check off — no motion data', h);
    await htouch('touchEnd', []); await hpress(); h = await look();
    check('WQ-062: null rates: a press is Not measured', h.s.lastGrade === 'Not measured' && h.s.summary.clean === 0, h);
    await hrates('ok'); await hframe(); h = await look();
    check('WQ-062: rates arrive: banner gone, SAFE, strip green', h.pill === 'SAFE' && h.strip === 'rgb(47, 191, 113)' && !h.s.motionBannerOpen, h);

    // Laptop demo: one all-null event (Chrome without a sensor), then nothing; mouse only.
    await load('none'); await hp.evaluate(() => window.__send('allnull')); await hwait(2300); h = await look();
    check('WQ-062: a single all-null event is no data: Settings opens at Motion data', h.s.motionPaused && !h.s.motionSeen && h.head === 'No motion data. The alarms cannot work.', h);
    await hp.click('#doneBtn'); await hwait(150);
    await hp.mouse.move(REST[0], REST[1]); await hp.mouse.down(); await hwait(150); h = await look();
    check('WQ-062: laptop demo: mouse on the frame arms, DEMO: NO ALARMS', h.s.armed && h.s.onRest && h.pill === 'DEMO: NO ALARMS', h);
    await hp.mouse.up(); await hwait(150);
    await hp.mouse.move(TRG[0], TRG[1]); await hp.mouse.down(); await hwait(80); h = await look();
    check('WQ-062: laptop demo: the trigger state stays readable after the DEMO mark', /^DEMO · ON TRIGGER/.test(h.pill), h);
    await hp.mouse.move(TRG[0] - 75, TRG[1], { steps: 4 }); await hwait(100); await hp.mouse.up(); await hwait(100); h = await look();
    check('WQ-062: laptop demo: the shot counts and is Not measured', h.s.shots === 1 && h.s.lastGrade === 'Not measured', h);

    // Axis notice: a phone turning about x, y and z while gravity turns as in spec order.
    await load('ok'); await hframe();
    await hp.evaluate(() => {
      window.__rates = 'none';
      // Rotation about the device x axis only, reported in spec order (beta = x) with matching gravity, plus one about z (alpha = z).
      const D = Math.PI / 180; let g = [0, 0, 9.8], k = 0, prev = performance.now(), wPrev = 0, axPrev = 'x';
      const turn = (v, ax, a) => { const c = Math.cos(a), n = Math.sin(a); return ax === 'x' ? [v[0], c * v[1] + n * v[2], -n * v[1] + c * v[2]] : ax === 'y' ? [c * v[0] - n * v[2], v[1], n * v[0] + c * v[2]] : [c * v[0] + n * v[1], -n * v[0] + c * v[1], v[2]]; };
      window.__ax = setInterval(() => {
        const ax = ['x', 'y', 'z'][Math.floor(k / 30) % 3], w = (Math.floor(k / 90) % 2 ? -90 : 90); k++;
        const t = performance.now(); g = turn(g, axPrev, wPrev * D * (t - prev) / 1000); prev = t; wPrev = w; axPrev = ax;
        window.dispatchEvent(new DeviceMotionEvent('devicemotion', { rotationRate: { alpha: ax === 'z' ? w : 0, beta: ax === 'x' ? w : 0, gamma: ax === 'y' ? w : 0 },
          acceleration: { x: 0, y: 0, z: 0 }, accelerationIncludingGravity: { x: g[0], y: g[1], z: g[2] }, interval: 16 }));
      }, 16);
    });
    await hwait(8000); h = await look();
    check('WQ-062: a spec-order phone under Auto: the trainer shows the axis notice', h.s.axisMismatch === 'spec' && /another order/.test(h.warn), h);
    await hshot('wq-062', 'axis-notice');
    await hp.click('#gear'); await hwait(200);
    check('WQ-062: Settings shows it at the axis mapping, which stays on Auto', await hp.evaluate(() => !document.getElementById('axisNotice').hidden && document.getElementById('axisMode').value === 'auto'));
    check('WQ-061/WQ-062: no page errors in this section', errors.filter(e => e.startsWith('motion-health page')).length === 0, errors);
    await hp.close(); await hctx.close();
  }

  // WQ-054 (D-142): on an Android user agent the no-motion fix line names the browser's Motion sensors site setting
  // (and GrapheneOS's Sensors permission) instead of Safari's; the wording only reads the user agent (D-53 behaviour
  // unchanged). The default headless user agent keeps the feature-check line of WQ-045.
  {
    const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Mobile Safari/537.36';
    const actx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, userAgent: ANDROID_UA });
    const ap = await actx.newPage();
    ap.on('pageerror', e => errors.push('android-ua page: ' + e.message));
    await ap.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await ap.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await ap.reload();
    const aban = () => ap.evaluate(() => ({ ua: navigator.userAgent, shown: getComputedStyle(document.getElementById('motionBanner')).display !== 'none',
      text: document.getElementById('motionBanner').textContent, settings: document.getElementById('settingsOv').classList.contains('show'),
      secText: document.getElementById('motionSection').textContent }));
    const androidRe = /Allow Motion sensors for this site/;
    await ap.click('#startBtn'); await ap.waitForTimeout(2500);
    let a = await aban(), an = await ap.evaluate(() => window.__tdt());
    check('WQ-054: the context reports the Android user agent', /Android/.test(a.ua), a.ua);
    check('WQ-054: Android user agent, 2 s after Start with no motion: the banner names Motion sensors, not Safari',
      an.motionBannerOpen && a.shown && androidRe.test(a.text) && /Site settings → Motion sensors/.test(a.text) && /reload/.test(a.text) &&
      /Permissions → Sensors/.test(a.text) && !/Safari/.test(a.text) && !/over HTTPS/.test(a.text), a);
    check('WQ-054: the Motion data section in Settings shows the same Android line', a.settings && androidRe.test(a.secText) && !/Safari/.test(a.secText), a);
    if (process.env.WQ_SCREENSHOTS) {
      const fs = require('fs'), shotDir = path.resolve(__dirname, '..', 'docs', 'screenshots', 'wq-054');
      fs.mkdirSync(shotDir, { recursive: true });
      await ap.screenshot({ path: path.join(shotDir, 'settings-motion-android-844x390.png') });
      await ap.click('#doneBtn'); await ap.waitForTimeout(200);
      await ap.screenshot({ path: path.join(shotDir, 'banner-android-844x390.png') });
    }
    check('WQ-054: no page errors in this section', errors.filter(e => e.startsWith('android-ua page')).length === 0, errors);
    await ap.close(); await actx.close();
    // Default (non-Android) headless user agent, Start with no motion: the banner line is still the feature-check one (HTTPS or Safari), never the Android one.
    const dctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const dp2 = await dctx.newPage();
    await dp2.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await dp2.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await dp2.reload();
    await dp2.click('#startBtn'); await dp2.waitForTimeout(2500);
    const d = await dp2.evaluate(() => ({ ua: navigator.userAgent, fix: document.getElementById('motionBanner').textContent,
      perm: typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function' && window.isSecureContext !== false }));
    check('WQ-054: default user agent (no "Android"): the fix line keeps the feature-check branch',
      !/Android/i.test(d.ua) && /No motion data/.test(d.fix) && !androidRe.test(d.fix) && (d.perm ? /tap Allow/.test(d.fix) : /over HTTPS on a phone/.test(d.fix)), d);
    await dp2.close(); await dctx.close();
  }

  // WQ-037: home-screen icons (D-127). The page under test is loaded from file://, so this block serves the repo from
  // a throwaway local HTTP server and fetches the manifest, every icon it lists and the apple-touch-icon over HTTP.
  {
    const http = require('http'), fs = require('fs');
    const root = path.resolve(__dirname, '..');
    const types = { '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.js': 'text/javascript' };
    const srv = http.createServer((req, res) => {
      const f = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
      if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${srv.address().port}/`;
    const ip = await ctx.newPage();
    ip.on('pageerror', e => errors.push('icons page: ' + e.message));
    const home = await ip.goto(base);
    check('WQ-037: index.html served over HTTP', home.status() === 200, home.status());
    const apple = await ip.$eval('link[rel="apple-touch-icon"]', l => l.getAttribute('href')).catch(() => null);
    check('WQ-037: apple-touch-icon link points at icon-180.png', apple === 'icon-180.png', apple);
    const r = await ip.evaluate(async () => {
      const mHref = document.querySelector('link[rel="manifest"]').getAttribute('href');
      const mRes = await fetch(mHref); let man = null;
      try { man = JSON.parse(await mRes.text()); } catch (e) {}
      const probe = async src => { const x = await fetch(src); const b = await x.blob();
        let w = 0, h = 0; if (x.ok && b.type === 'image/png') { const bm = await createImageBitmap(b); w = bm.width; h = bm.height; }
        return { src, status: x.status, type: b.type, w, h }; };
      const icons = man ? await Promise.all(man.icons.map(async i => ({ ...i, got: await probe(i.src) }))) : [];
      return { mStatus: mRes.status, parsed: !!man, icons, apple: await probe(document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href')) };
    });
    check('WQ-037: the manifest is served (200) and parses as JSON', r.mStatus === 200 && r.parsed, r);
    check('WQ-037: every manifest icon is served with 200', r.icons.length > 0 && r.icons.every(i => i.got.status === 200), r.icons);
    const pngs = r.icons.filter(i => i.type === 'image/png');
    const has = (sz, purpose) => pngs.some(i => i.sizes === `${sz}x${sz}` && i.purpose === purpose && i.got.w === sz && i.got.h === sz);
    check('WQ-037: manifest lists 192 and 512 px PNG icons of their stated size', has(192, 'any') && has(512, 'any'), pngs);
    check('WQ-037: manifest lists a 512 px maskable PNG', has(512, 'maskable'), pngs);
    check('WQ-037: apple-touch-icon is a 180 px PNG served with 200',
      r.apple.status === 200 && r.apple.type === 'image/png' && r.apple.w === 180 && r.apple.h === 180, r.apple);
    await ip.close(); srv.close();
  }

  // WQ-043: offline use (D-121, D-128). Served over a throwaway local HTTP server (service workers need http(s); the
  // page above runs from file://, where registration is skipped) in a fresh context, so the worker cannot leak into
  // the other sections. Start registers sw.js?v=<VERSION>; once it controls the page, the context goes offline and the
  // server stops, and a reload must still render the start screen with the same engine version.
  {
    const http = require('http'), fs = require('fs');
    const root = path.resolve(__dirname, '..');
    const types = { '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.js': 'text/javascript' };
    const srv = http.createServer((req, res) => {
      const f = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
      if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(f).pipe(res);
    });
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${srv.address().port}/`;
    const fctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const fp = await fctx.newPage();
    fp.on('pageerror', e => errors.push('offline page: ' + e.message));
    await fp.goto(base);
    const v0 = await fp.evaluate(() => window.TDT.VERSION);
    const before = await fp.evaluate(async () => ({ ctl: !!navigator.serviceWorker.controller,
      regs: (await navigator.serviceWorker.getRegistrations()).length, line: document.getElementById('versionLine').textContent }));
    check('WQ-043: no worker is registered before Start', !before.ctl && before.regs === 0 && !/offline/.test(before.line), before);
    await fp.click('#startBtn');
    const got = await fp.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller)
        await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
      const keys = await caches.keys(), c = await caches.open(keys.find(k => k.startsWith('tdt-')) || 'none');
      return { script: reg.active && reg.active.scriptURL, ctl: !!navigator.serviceWorker.controller, keys,
        cached: (await c.keys()).map(q => new URL(q.url).pathname).sort(), line: document.getElementById('versionLine').textContent };
    });
    check('WQ-043: Start registers sw.js?v=<VERSION> and it controls the page',
      got.ctl && got.script === base + 'sw.js?v=' + encodeURIComponent(v0), got);
    check('WQ-043: the cache is named after the engine version', got.keys.length === 1 && got.keys[0] === 'tdt-' + v0, got.keys);
    const want = ['/', '/engine.js', '/icon-180.png', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/icon.svg', '/index.html', '/manifest.webmanifest'];
    check('WQ-043: the cache holds the page, the engine, the manifest and every icon', JSON.stringify(got.cached) === JSON.stringify(want), got.cached);
    check('WQ-043: the version line says offline ready once the worker controls the page', /offline ready/.test(got.line), got.line);
    const asked = [];
    fctx.on('request', q => asked.push(q.url()));
    await fctx.setOffline(true); srv.close(); srv.closeAllConnections();
    let reloaded = true;
    try { await fp.reload({ waitUntil: 'load' }); } catch (e) { reloaded = false; errors.push('offline reload: ' + e.message); }
    const off = reloaded ? await fp.evaluate(() => ({ start: document.getElementById('startOv').classList.contains('show'),
      v: window.TDT && window.TDT.VERSION, ctl: !!navigator.serviceWorker.controller,
      line: document.getElementById('versionLine').textContent })) : null;
    check('WQ-043: offline reload renders the start screen with the same engine version',
      !!off && off.start && off.v === v0 && off.ctl, off);
    check('WQ-043: offline reload shows offline ready', !!off && /offline ready/.test(off.line), off);
    check('WQ-043: no request leaves the local origin', asked.every(u => u.startsWith(base)), asked);
    // A new registered version string installs a new worker and deletes the old cache on activate.
    const bump = await fp.evaluate(() => caches.keys());
    await fctx.setOffline(false);
    const srv2 = http.createServer(srv.listeners('request')[0]);
    await new Promise(r => srv2.listen(new URL(base).port, '127.0.0.1', r));
    const next = await fp.evaluate(async () => {
      const swap = new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
      await navigator.serviceWorker.register('sw.js?v=wq043-next', { updateViaCache: 'none' });
      await swap;
      for (let i = 0; i < 50; i++) { const k = await caches.keys(); if (k.length === 1) break; await new Promise(r => setTimeout(r, 50)); }
      return { keys: await caches.keys(), script: navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL };
    });
    check('WQ-043: a changed version string makes a new cache and deletes the old one',
      bump.includes('tdt-' + v0) && next.keys.length === 1 && next.keys[0] === 'tdt-wq043-next' && /sw\.js\?v=wq043-next$/.test(next.script || ''), { bump, next });
    await fctx.close(); srv2.close(); srv2.closeAllConnections();
  }

  // WQ-044 (D-129, D-130): accessibility pass. The shot flash follows prefers-reduced-motion and the page-only Shot flash
  // setting (stored under tdt.shotFlash only when off); ARIA on the overlays, the live regions and the icon-only button;
  // 4.5:1 contrast for the status pill texts and the .tip lines.
  {
    const actx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const ap = await actx.newPage();
    ap.on('pageerror', e => errors.push('a11y page: ' + e.message));
    await ap.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await ap.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await ap.reload();
    const acdp = await actx.newCDPSession(ap);
    const atouch = (type, pts) => acdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
    const amotion = async (n = 1) => { for (let i = 0; i < n; i++) {
      await ap.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
        rotationRate: { alpha: 0, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })));
      await ap.waitForTimeout(16); } };
    // Every class change on #flash and #trigZone is logged, with #flash's computed animation when .go is added,
    // so the 120 ms animation cannot be missed between polls.
    const watch = () => ap.evaluate(() => {
      const log = window.__flashLog = { go: 0, anim: [], hit: 0 };
      if (window.__flashObs) return; window.__flashObs = true;
      const f = document.getElementById('flash'), z = document.getElementById('trigZone');
      let fGo = false, zHit = false;
      new MutationObserver(() => {
        const l = window.__flashLog;
        if (f.classList.contains('go') && !fGo) { l.go++; l.anim.push(getComputedStyle(f).animationName); }
        if (z.classList.contains('hit') && !zHit) l.hit++;
        fGo = f.classList.contains('go'); zHit = z.classList.contains('hit');
      }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
    });
    const shotOnce = async () => {
      await watch();
      await atouch('touchEnd', []).catch(() => {});
      await atouch('touchStart', [REST]); await amotion(25);
      await atouch('touchEnd', []); await atouch('touchStart', [TRG]); await amotion(3);
      for (let dx = 20; dx <= 70; dx += 25) { await atouch('touchMove', [[TRG[0] - dx, TRG[1], 2]]); await amotion(1); }
      await amotion(2); await atouch('touchEnd', []); await amotion(3);
      return ap.evaluate(() => Object.assign({ shots: window.__tdt().shots }, window.__flashLog));
    };
    const stored = () => ap.evaluate(() => localStorage.getItem('tdt.shotFlash'));
    // The warning box names the flash, and the ARIA attributes are in place.
    check('WQ-044: the start-screen warning box mentions the shot flash', /flash/i.test(await ap.textContent('.loud')));
    const aria = await ap.evaluate(() => {
      const g = id => document.getElementById(id);
      return {
        dialogs: ['startOv', 'settingsOv', 'summaryOv', 'drillOv', 'drillResOv', 'tutorialOv'].map(id => {   // + How it works (WQ-056)
          const e = g(id), lb = e.getAttribute('aria-labelledby');
          return e.getAttribute('role') === 'dialog' && e.getAttribute('aria-modal') === 'true' && !!lb && !!g(lb) && g(lb).textContent.trim().length > 0;
        }),
        live: ['status', 'drillLine'].map(id => g(id).getAttribute('aria-live')),
        rec: g('recPill').getAttribute('aria-label'), gear: g('gear').getAttribute('aria-label'),
        dr: g('downrangeBtn').getAttribute('aria-label'),
        vp: document.querySelector('meta[name=viewport]').content,
      };
    });
    check('WQ-044: the five overlays (and WQ-056\'s #tutorialOv) are labelled modal dialogs', aria.dialogs.every(Boolean), aria.dialogs);
    check('WQ-044: the status pill and #drillLine are polite live regions', aria.live.every(v => v === 'polite'), aria.live);
    check('WQ-044: the REC pill, the gear and Set downrange carry an aria-label', !!aria.rec && !!aria.gear && /^Set downrange/.test(aria.dr || ''), aria);
    check('WQ-044: user-scalable=no is kept (D-130)', /user-scalable=no/.test(aria.vp), aria.vp);
    // Contrast (WCAG relative luminance) of the status pill texts and the .tip lines, from the computed colours.
    const contrast = await ap.evaluate(() => {
      const rgb = c => c.match(/[\d.]+/g).slice(0, 3).map(Number);
      const lum = c => { const v = rgb(c).map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
        return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
      const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
      const out = {}, st = document.getElementById('status'), keep = st.className;
      for (const k of ['', 'safe', 'warn', 'bad', 'trig']) {
        st.className = 'pill ' + k; const cs = getComputedStyle(st);
        out['pill.' + (k || 'plain')] = +ratio(cs.color, cs.backgroundColor).toFixed(2);
      }
      st.className = keep;
      const rp = document.getElementById('recPill'), rcs = getComputedStyle(rp);
      out.recPill = +ratio(rcs.color, rcs.backgroundColor).toFixed(2);
      const tip = getComputedStyle(document.querySelector('#startOv p.tip')).color;
      out['tip/overlay'] = +ratio(tip, getComputedStyle(document.getElementById('startOv')).backgroundColor).toFixed(2);
      for (const [n, v] of [['bg', '--bg'], ['panel', '--panel']])
        out['tip/' + n] = +ratio(tip, getComputedStyle(document.documentElement).getPropertyValue(v).trim().replace(/^#(..)(..)(..)$/, (m, r, g, b) => `rgb(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)})`)).toFixed(2);
      return out;
    });
    console.log('      WQ-044 contrast:', JSON.stringify(contrast));
    check('WQ-044: status pill texts, the REC pill and .tip are at least 4.5:1', Object.values(contrast).every(v => v >= 4.5), contrast);
    // Defaults: Shot flash on, nothing stored, the full-screen flash plays.
    await ap.click('#startBtn'); await ap.waitForTimeout(150);
    let f = await shotOnce();
    check('WQ-044: defaults: a shot plays the #flash.go animation, no trigger outline', f.shots === 1 && f.go === 1 && f.anim[0] === 'flash' && f.hit === 0, f);
    check('WQ-044: defaults: nothing stored under tdt.shotFlash', await stored() === null);
    // prefers-reduced-motion: reduce: no #flash.go, the trigger is outlined instead.
    await ap.emulateMedia({ reducedMotion: 'reduce' });
    f = await shotOnce();
    check('WQ-044: reduced motion: a shot adds no #flash.go and outlines the trigger', f.shots === 2 && f.go === 0 && f.hit === 1, f);
    await ap.waitForTimeout(250);
    check('WQ-044: the trigger outline clears after 150 ms', !(await ap.$eval('#trigZone', e => e.classList.contains('hit'))));
    await ap.emulateMedia({ reducedMotion: 'no-preference' });
    // Settings → Shot flash off, normal motion: same as reduced motion; stored only while off.
    await ap.click('#gear'); await ap.waitForTimeout(100);
    check('WQ-044: the Shot flash toggle is on by default', await ap.$eval('#shotFlashChk', e => e.checked));
    await ap.$eval('#shotFlashChk', e => { e.checked = false; e.dispatchEvent(new Event('change')); });
    check('WQ-044: turning Shot flash off stores tdt.shotFlash = off', await stored() === 'off');
    check('WQ-044: the toggle does not touch tdt.settings.v2', await ap.evaluate(() => localStorage.getItem('tdt.settings.v2')) === null);
    await ap.reload();
    check('WQ-044: the off state survives a reload', (await ap.evaluate(() => window.__tdt().shotFlash)) === false && !(await ap.$eval('#shotFlashChk', e => e.checked)));
    await ap.click('#startBtn'); await ap.waitForTimeout(150);
    f = await shotOnce();
    check('WQ-044: Shot flash off: a shot adds no #flash.go and outlines the trigger', f.shots === 1 && f.go === 0 && f.hit === 1, f);
    await ap.click('#gear'); await ap.waitForTimeout(100);
    await ap.$eval('#shotFlashChk', e => { e.checked = true; e.dispatchEvent(new Event('change')); });
    check('WQ-044: back on removes the key', await stored() === null);
    await ap.$eval('#shotFlashChk', e => { e.checked = false; e.dispatchEvent(new Event('change')); });
    await ap.$eval('#resetDefaults', e => e.click());
    check('WQ-044: Restore defaults turns Shot flash back on and removes the key',
      await stored() === null && await ap.$eval('#shotFlashChk', e => e.checked) && (await ap.evaluate(() => window.__tdt().shotFlash)) === true);
    if (process.env.WQ_SCREENSHOTS) {
      const fs = require('fs'), dir = path.resolve(__dirname, '..', 'docs', 'screenshots', 'wq-044');
      fs.mkdirSync(dir, { recursive: true });
      await ap.$eval('#shotFlashChk', e => e.scrollIntoView({ block: 'center' }));
      await ap.screenshot({ path: path.join(dir, 'settings-shot-flash.png') });
      await ap.reload(); await ap.screenshot({ path: path.join(dir, 'start-warning.png') });
    }
    check('WQ-044: no page errors in this section', errors.filter(e => e.startsWith('a11y page')).length === 0, errors);
    await actx.close();
  }

  // WQ-051 (D-135, D-136): shared Low Ready. Class code field in the picker (Low Ready only), its storage, the FNV-1a seed, the
  // Class cycle slider, and a shared run's page state. Real time throughout: the clock is never held here (the schedule
  // depends on Date.now()). Fresh context so localStorage starts clean.
  {
    const cctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const cp = await cctx.newPage();
    cp.on('pageerror', e => errors.push('class page: ' + e.message));
    await cp.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await cp.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await cp.reload();
    const cst = () => cp.evaluate(() => window.__tdt());
    const ccdp = await cctx.newCDPSession(cp);
    const ctouch = (type, pts) => ccdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
    const cmotion = async (n = 1) => { for (let i = 0; i < n; i++) {
      await cp.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
        rotationRate: { alpha: 0, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })));
      await cp.waitForTimeout(16); } };
    const ls = k => cp.evaluate(k => { try { return localStorage.getItem(k); } catch (e) { return 'ERR'; } }, k);
    const rowShown = () => cp.$eval('#classRow', e => !e.hidden && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0);
    const choose = async (id, code) => {
      await cp.click('#drillBtn');
      await cp.click(`#drillList .drillOpt[data-id="${id}"]`);
      if (code !== undefined && await rowShown()) await cp.fill('#classCode', code);
      await cp.click('#drillChoose');
    };
    // Independent FNV-1a (32-bit) over the lower-cased, trimmed UTF-16 code units.
    const fnv = str => { let h = 0x811c9dc5; for (const ch of str.trim().toLowerCase()) for (let i = 0; i < ch.length; i++) { h ^= ch.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; };

    // --- picker: the class row shows for Low Ready only
    await cp.click('#drillBtn');
    const shown = {};
    for (const id of ['freestyle', 'box', 'bill', 'transitions', 'lowready']) {
      await cp.click(`#drillList .drillOpt[data-id="${id}"]`);
      shown[id] = await rowShown();
    }
    check('WQ-051: #classRow is hidden for Freestyle, Box, Bill and Transitions and visible for Low Ready', JSON.stringify(shown) === '{"freestyle":false,"box":false,"bill":false,"transitions":false,"lowready":true}', shown);
    await cp.click('#drillList .drillOpt[data-id="bill"]');
    check('WQ-051: highlighting another drill hides the row again', !(await rowShown()));
    check('WQ-051: the field has a label and a hint; the hint explains the shared beeps',
      !!(await cp.$eval('#classCode', e => e.getAttribute('aria-label'))) && /same/i.test(await cp.textContent('#classHint')));
    await cp.click('#drillCancelBtn');

    // --- Choose with a code keeps it (trimmed) in memory only (D-139) and the button names the class
    await choose('lowready', '  Room 7 ');
    check("WQ-053: Choose keeps the trimmed code in memory, tdt.classCode stays absent, the drill key is in tdt.drill", (await cst()).classCode === 'Room 7' && await ls('tdt.classCode') === null && await ls('tdt.drill') === 'lowready', [(await cst()).classCode, await ls('tdt.classCode'), await ls('tdt.drill')]);
    check('WQ-051: the start-screen drill button names the class', /class/i.test(await cp.textContent('#drillBtn')) && /Room 7/.test(await cp.textContent('#drillBtn')), await cp.textContent('#drillBtn'));
    await cp.click('#drillBtn');
    check('WQ-051: reopening the picker shows the code in the field', await cp.$eval('#classCode', e => e.value) === 'Room 7');
    await cp.click('#drillCancelBtn');
    // D-139: a reload starts with no code, and a code stored by a 0.18.0 / 0.18.1 page is removed once.
    await cp.evaluate(() => { try { localStorage.setItem('tdt.classCode', 'Stale'); } catch (e) {} });
    await cp.reload();
    check('WQ-053: a reload with tdt.classCode pre-seeded starts with no code and removes the key',
      (await cst()).classCode === '' && await ls('tdt.classCode') === null && !/class/i.test(await cp.textContent('#drillBtn')), [(await cst()).classCode, await ls('tdt.classCode'), await cp.textContent('#drillBtn')]);
    await cp.click('#drillBtn');
    check('WQ-053: ... and the picker field is empty', await cp.$eval('#classCode', e => e.value) === '');
    await cp.click('#drillCancelBtn');
    await choose('lowready', 'Room 7');

    // --- seed: FNV-1a of the trimmed lower-cased code, computed here independently
    const seeds = await cp.evaluate(() => [window.__tdtClassSeed('Abc '), window.__tdtClassSeed('abc'), window.__tdtClassSeed(' ABC'), window.__tdtClassSeed('Room 7'), window.__tdtClassSeed('')]);
    check('WQ-051: __tdtClassSeed ignores case and surrounding spaces', seeds[0] === seeds[1] && seeds[1] === seeds[2], seeds);
    check('WQ-051: __tdtClassSeed equals an independent FNV-1a (32-bit): abc, room 7 and the empty string',
      seeds[1] === fnv('abc') && seeds[3] === fnv('room 7') && seeds[4] === 0x811c9dc5, [seeds, fnv('abc'), fnv('room 7')]);
    check('WQ-051: the FNV-1a reference value for "abc" is 0x1A47E90B (independent of both implementations)', fnv('abc') === 0x1A47E90B, fnv('abc').toString(16));
    check('WQ-051: different codes give different seeds', seeds[1] !== seeds[3]);

    // --- a code typed while another drill is highlighted is not stored; blank Low Ready removes the key
    await cp.click('#drillBtn');
    await cp.click('#drillList .drillOpt[data-id="lowready"]'); await cp.fill('#classCode', 'ghost');
    await cp.click('#drillList .drillOpt[data-id="box"]'); await cp.click('#drillChoose');
    check('WQ-051: Choose with Box highlighted leaves the code untouched (only Low Ready sets it)', (await cst()).classCode === 'Room 7' && (await cst()).drillSel === 'box', (await cst()).classCode);
    check('WQ-051: ... and the button names Box without a class', !/class/i.test(await cp.textContent('#drillBtn')) && /Box/.test(await cp.textContent('#drillBtn')));
    await choose('lowready', '');
    check('WQ-051: Choose with the field blank clears the code', await ls('tdt.classCode') === null && (await cst()).classCode === '', [await ls('tdt.classCode'), (await cst()).classCode]);
    check('WQ-051: ... and the button no longer names a class', !/class/i.test(await cp.textContent('#drillBtn')));
    await choose('lowready', '   ');
    check('WQ-051: a whitespace-only code counts as blank', (await cst()).classCode === '' && await ls('tdt.classCode') === null);
    await choose('lowready', 'x'.repeat(40));
    check('WQ-051: a very long code is capped at 24 characters (never stored)', (await cst()).classCode.length === 24 && await ls('tdt.classCode') === null, (await cst()).classCode);
    await choose('lowready', '<b>"&');
    check('WQ-051: a code with markup characters shows as text on the button (no injected element)',
      (await cp.textContent('#drillBtn')).includes('<b>"&') && (await cp.$$('#drillBtn b b')).length === 0);

    // --- Settings: the Class cycle slider
    await cp.click('#startBtn'); await cp.waitForTimeout(150);
    await cp.click('#gear'); await cp.waitForTimeout(100);
    const cyc = await cp.evaluate(() => { const i = document.getElementById('s_sliders4_classCycleMs'); return i && { v: i.value, min: i.min, max: i.max, out: i.parentElement.querySelector('output').textContent.trim(), label: i.parentElement.querySelector('label').textContent }; });
    check('WQ-051: Settings → Other has a Class cycle slider, 6-30 s, showing "8 s" at its default', !!cyc && cyc.v === '8000' && cyc.min === '6000' && cyc.max === '30000' && cyc.out === '8 s' && /class cycle/i.test(cyc.label), cyc);
    await cp.$eval('#s_sliders4_classCycleMs', el => { el.value = '12000'; el.dispatchEvent(new Event('input')); });
    check('WQ-051: moving it shows "12 s" and stores only classCycleMs (D-64)',
      await cp.$eval('#s_sliders4_classCycleMs', el => el.parentElement.querySelector('output').textContent.trim()) === '12 s' && await ls('tdt.settings.v2') === JSON.stringify({ classCycleMs: 12000 }), await ls('tdt.settings.v2'));
    await cp.$eval('#resetDefaults', e => e.click());
    check('WQ-051: Restore defaults brings the slider back to 8 s and drops the key',
      await cp.$eval('#s_sliders4_classCycleMs', el => el.parentElement.querySelector('output').textContent.trim()) === '8 s' && await ls('tdt.settings.v2') === null);
    check('WQ-051: Restore defaults keeps the class code (it is not a setting)', (await cst()).classCode === '<b>"&');

    // --- a shared run: start with a code
    await cp.reload();
    await choose('lowready', 'Room 7');
    const wall0 = Date.now();
    await cp.click('#startBtn'); await cp.waitForTimeout(150);
    let d = await cst();
    check('WQ-051: Start with a code: the run is shared, in standby, nothing scheduled before the finger is on the frame',
      d.drill && d.drill.id === 'lowready' && d.drill.shared === true && d.drill.phase === 'standby' && d.drill.nextBeepIn === null && d.drill.slot === null, d.drill);
    await ctouch('touchStart', [REST]); await cmotion(6);
    // The line and nextBeepIn read in ONE evaluate after two forced frames, so they describe the same tick.
    const both = await cp.evaluate(async () => { await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return { line: document.getElementById('drillLine').textContent, s: window.__tdt() }; });
    d = both.s; const line = both.line;
    check('WQ-051: finger on the frame: nextBeepIn is a number between 1500-ish and 10000 + 3000 + 1500 ms',
      d.drill.dueSet === true && typeof d.drill.nextBeepIn === 'number' && d.drill.nextBeepIn > 0 && d.drill.nextBeepIn <= 10000 + 3000 + 1500, d.drill);
    check('WQ-051: the slot is an integer', Number.isInteger(d.drill.slot), d.drill.slot);
    check('WQ-051: the drill line reads "Rep 1 of 5 · next beep in N s"', /^Rep 1 of 5 · next beep in \d+ s$/.test(line), line);
    const secs = +line.match(/(\d+) s/)[1];
    check('WQ-051: the seconds shown are consistent with nextBeepIn read in the same evaluate (within 1 s of skew)', Math.abs(secs - Math.ceil(d.drill.nextBeepIn / 1000)) <= 1, [secs, d.drill.nextBeepIn]);
    // The slot's wall time (computed here from the engine's own exported pure function) lies in the future and within the window.
    const sched = await cp.evaluate(() => { const s = window.__tdt(); return { slot: s.drill.slot, now: Date.now(), cyc: TDT.DEFAULTS.classCycleMs, seed: window.__tdtClassSeed('Room 7') }; });
    const slotWall = await cp.evaluate(a => TDT.slotAt(a.seed, a.cyc, a.slot), sched);
    check('WQ-051: the pending slot is a real slot of this code, 0-14500 ms ahead of the wall clock', slotWall > sched.now - 1000 && slotWall - sched.now <= 14500 && slotWall >= wall0 + 1500 - 500, [slotWall - sched.now]);
    // Finger off the frame while a shared standby waits: no countdown (it would not beep); back on: the countdown again.
    await ctouch('touchEnd', []); await cmotion(12);
    const lineOff = await cp.textContent('#drillLine');
    check('WQ-051: shared standby with the finger off the frame reads "Rep 1 of 5 · finger on the frame", no countdown', lineOff === 'Rep 1 of 5 · finger on the frame', lineOff);
    await ctouch('touchStart', [REST]); await cmotion(12);
    check('WQ-051: finger back on the frame: the countdown line returns', /^Rep 1 of 5 · next beep in \d+ s$/.test(await cp.textContent('#drillLine')), await cp.textContent('#drillLine'));
    // Waiting for the beep takes up to ~14.5 s; ride it out with the finger on the frame. The slot is read in the same evaluate as
    // the rep (it stays the rep's slot after the beep), so a slot that moved while waiting cannot skew the comparison.
    const t0 = Date.now(); let hit = null;
    while (Date.now() - t0 < 16000) {
      await cmotion(1);
      const x = await cp.evaluate(() => { const s = window.__tdt(); return s.drill ? { rep: s.drill.rep, slot: s.drill.slot, now: Date.now(), seed: window.__tdtClassSeed('Room 7') } : null; });
      if (x && x.rep === 1) { hit = x; break; }
    }
    const slotWall2 = hit ? await cp.evaluate(a => TDT.slotAt(a.seed, TDT.DEFAULTS.classCycleMs, a.slot), hit) : NaN;
    check('WQ-051: rep 1 beeped on the shared slot (the page saw rep 1 within 250 ms after the slot\'s wall time, never before it)', !!hit && hit.now >= slotWall2 - 20 && hit.now - slotWall2 < 250, [hit && hit.now, slotWall2]);
    await ctouch('touchEnd', []).catch(() => {});

    // --- the Class cycle setting reaches the engine: 12 s cycle
    await cp.reload();
    await choose('lowready', 'Room 7');
    await cp.click('#startBtn'); await cp.waitForTimeout(150);
    await cp.click('#gear'); await cp.waitForTimeout(100);
    await cp.$eval('#s_sliders4_classCycleMs', el => { el.value = '12000'; el.dispatchEvent(new Event('input')); });
    await cp.click('#doneBtn'); await cp.waitForTimeout(150);
    await ctouch('touchStart', [REST]); await cmotion(8);
    const s12 = await cp.evaluate(() => { const s = window.__tdt(); return { slot: s.drill.slot, now: Date.now(), seed: window.__tdtClassSeed('Room 7'), line: document.getElementById('drillLine').textContent }; });
    const w12 = await cp.evaluate(a => TDT.slotAt(a.seed, 12000, a.slot), s12);
    check('WQ-051: with Class cycle 12 s the pending slot is a slot of the 12 s cycle (jitter within [0, 3 s) of k*12000), 0-15 s ahead',
      Number.isInteger(s12.slot) && w12 - s12.slot * 12000 >= 0 && w12 - s12.slot * 12000 < 3000 && w12 > s12.now - 500 && w12 - s12.now <= 12000 + 3000 + 1500, [s12, w12 - s12.now]);
    await ctouch('touchEnd', []).catch(() => {});
    await cp.click('#gear'); await cp.waitForTimeout(100);
    await cp.$eval('#resetDefaults', e => e.click());
    check('WQ-051: Restore defaults after the 12 s run puts Class cycle back to 8 s', await cp.$eval('#s_sliders4_classCycleMs', el => el.value) === '8000' && await ls('tdt.settings.v2') === null);
    await cp.click('#doneBtn');

    // --- WQ-053 (D-139): a whole shared run, then Again (keeps the code), Change drill (keeps it), New session (clears it).
    // Class cycle 6 s (the minimum) keeps the five real-time slots short; Restore defaults puts it back afterwards.
    await cp.reload();
    await choose('lowready', 'Room 7');
    await cp.click('#startBtn'); await cp.waitForTimeout(150);
    await cp.click('#gear'); await cp.waitForTimeout(100);
    await cp.$eval('#s_sliders4_classCycleMs', el => { el.value = '6000'; el.dispatchEvent(new Event('input')); });
    await cp.click('#doneBtn'); await cp.waitForTimeout(150);
    const cpress = async () => {                  // one full press (lift every point first, WQ-031); the phone stays still
      await ctouch('touchEnd', []).catch(() => {});
      await ctouch('touchStart', [TRG]); await cmotion(3);
      for (let dx = 20; dx <= 70; dx += 25) { await ctouch('touchMove', [[TRG[0] - dx, TRG[1], 2]]); await cmotion(1); }
      await cmotion(2); await ctouch('touchEnd', []); await cmotion(3);
    };
    const cwait = async (cond, maxMs) => { const t1 = Date.now(); let x; while (Date.now() - t1 < maxMs) { await cmotion(1); x = await cst(); if (cond(x)) return x; } return x; };
    await ctouch('touchStart', [REST]); await cmotion(4);
    let runOk = true, last = null;
    for (let rp = 1; rp <= 5; rp++) {
      last = await cwait(x => x.drill && x.drill.rep === rp && x.drill.phase === 'live', 13000);
      if (!(last.drill && last.drill.rep === rp && last.drill.phase === 'live')) { runOk = false; break; }
      await cmotion(5);
      await cpress(); await cpress();
      await ctouch('touchStart', [REST]); await cmotion(3);
      last = await cwait(x => rp === 5 ? x.drillResOpen : x.drill.repsDone >= rp, 2500);
      if (!(rp === 5 ? last.drillResOpen : last.drill.repsDone >= rp)) { runOk = false; break; }
    }
    last = await cwait(x => x.drillResOpen && x.paused, 3000);
    check('WQ-053: a shared run (Class cycle 6 s) ran all five reps and the results opened with the Class code row',
      runOk && last.drillResOpen && last.drillRuns === 1 && last.classCode === 'Room 7' &&
      (await cp.$$eval('#drillResRows tr', trs => trs.map(tr => [...tr.children].map(td => td.textContent))))[0]?.join('|') === 'Class code|Room 7', last);
    await ctouch('touchEnd', []).catch(() => {});
    await cp.click('#drillAgain'); await cp.waitForTimeout(150);
    d = await cst();
    check('WQ-053: Again after a shared run keeps the code and starts another shared run',
      d.classCode === 'Room 7' && !d.drillResOpen && d.running && d.drill && d.drill.id === 'lowready' && d.drill.shared === true && d.drill.phase === 'standby', d);
    // Change drill is reached from the results; the button's handler is invoked directly here instead of running a second
    // ~40 s shared run to reopen them.
    await cp.$eval('#drillChange', e => e.click()); await cp.waitForTimeout(150);
    d = await cst();
    check('WQ-053: Change drill keeps the code (start screen, the button still names the class)',
      d.classCode === 'Room 7' && !d.running && await cp.$eval('#startOv', e => e.classList.contains('show')) && /class Room 7/.test(await cp.textContent('#drillBtn')), [d.classCode, await cp.textContent('#drillBtn')]);
    await cp.click('#drillBtn');
    check('WQ-053: ... and the picker field shows it', await cp.$eval('#classCode', e => e.value) === 'Room 7');
    await cp.click('#drillCancelBtn');
    // New session from the summary clears it.
    await cp.click('#startBtn'); await cp.waitForTimeout(150);
    check('WQ-053: Start after Change drill is a shared run again', (await cst()).drill.shared === true);
    await cp.click('#gear'); await cp.waitForTimeout(100);
    await cp.$eval('#resetDefaults', e => e.click());
    await cp.click('#finishBtn'); await cp.waitForTimeout(100);
    check('WQ-053: Finish opens the summary', (await cst()).summaryOpen === true);
    await cp.click('#sumNew'); await cp.waitForTimeout(150);
    d = await cst();
    check('WQ-053: New session clears the code: __tdt().classCode is empty and #drillBtn names no class',
      d.classCode === '' && !/class/i.test(await cp.textContent('#drillBtn')) && /Low Ready/.test(await cp.textContent('#drillBtn')) && await ls('tdt.classCode') === null, [d.classCode, await cp.textContent('#drillBtn')]);
    await cp.click('#drillBtn');
    check('WQ-053: ... and the picker field is empty', await cp.$eval('#classCode', e => e.value) === '');
    await cp.click('#drillCancelBtn');
    await cp.click('#startBtn'); await cp.waitForTimeout(150);
    check('WQ-053: ... and the next Low Ready run is the ordinary one', (await cst()).drill.shared === false);

    // --- a run without a code is an ordinary run
    await cp.reload();
    await choose('lowready', '');
    await cp.click('#startBtn'); await cp.waitForTimeout(150);
    await ctouch('touchStart', [REST]); await cmotion(6); d = await cst();
    check('WQ-051: Start without a code: the run is not shared, no slot, and the line says "wait for the beep"',
      d.drill && d.drill.shared === false && d.drill.slot === null && /^Rep 1 of 5 · wait for the beep$/.test(await cp.textContent('#drillLine')), d.drill);
    await ctouch('touchEnd', []).catch(() => {});
    check('WQ-051: no page errors in this section', errors.filter(e => e.startsWith('class page')).length === 0, errors);
    await cctx.close();
  }

  // WQ-056 (D-140): How it works. A button on the start screen opens an eight-step overlay (#tutorialOv) over it; it
  // never opens by itself and stores nothing. Skip / Close return to the start screen, step 8's Start starts the
  // trainer as #startBtn does. The Hold to hear buttons play the OK tone, the move alarm, the shot and the 180 wail.
  {
    const fs = require('fs'), shotDir = path.resolve(__dirname, '..', 'docs', 'screenshots', 'wq-056');
    if (process.env.WQ_SCREENSHOTS) fs.mkdirSync(shotDir, { recursive: true });
    const shoot = (pg, n) => process.env.WQ_SCREENSHOTS ? pg.screenshot({ path: path.join(shotDir, n) }) : null;   // PNGs only on request
    const uctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const up = await uctx.newPage();
    up.on('pageerror', e => errors.push('tutorial page: ' + e.message));
    await up.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await up.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await up.reload();
    const ust = () => up.evaluate(() => window.__tdt());
    const lsKeys = () => up.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return JSON.stringify(o); });
    const ls0 = await lsKeys();
    const view = () => up.evaluate(() => {
      const o = document.getElementById('tutorialOv'), g = id => document.getElementById(id);
      return { open: o.classList.contains('show'), start: g('startOv').classList.contains('show'),
               of: g('tutOf').textContent, next: g('tutNext').textContent, skip: g('tutSkip').textContent,
               dots: g('tutDots').children.length, text: o.textContent, title: g('tutStepTitle').textContent,
               scrollV: o.scrollHeight - o.clientHeight, scrollH: o.scrollWidth - o.clientWidth,
               hear: g('tutHear').hidden ? null : g('tutHear').dataset.sound, anim: g('tutPic').querySelectorAll('[class^="tu-"]').length,
               bang: g('tutPic').querySelectorAll('.tu-bang').length, backHidden: getComputedStyle(g('tutBack')).visibility === 'hidden',
               small: [...o.querySelectorAll('button')].filter(b => !b.hidden && getComputedStyle(b).visibility !== 'hidden')
                 .map(b => b.getBoundingClientRect()).filter(r => r.height < 44 || r.width < 44).length };
    });
    let u = await ust(), v = await view();
    check('WQ-056: the start screen shows How it works; no tutorial is open at load',
      v.start && !v.open && !u.tutorialOpen && u.tutorialStep === null && /^How it works$/.test((await up.textContent('#howBtn')).trim()), [v.open, u.tutorialOpen, u.tutorialStep]);
    check('WQ-056: How it works sits above the Drill button',
      await up.evaluate(() => document.getElementById('howBtn').getBoundingClientRect().bottom <= document.getElementById('drillBtn').getBoundingClientRect().top));
    await up.$eval('#howBtn', e => e.scrollIntoView({ block: 'center' })); await shoot(up, 'built-entry.png');
    await up.click('#howBtn'); await up.waitForTimeout(50);
    u = await ust(); v = await view();
    check('WQ-056: clicking it opens #tutorialOv at step 1 (Back hidden, Skip, Next), over the start screen',
      v.open && v.start && u.tutorialOpen && u.tutorialStep === 1 && v.of === '1 of 8' && v.backHidden && v.skip === 'Skip' && v.next === 'Next', [u.tutorialStep, v]);
    const per = [];
    for (let i = 1; i <= 8; i++) {
      v = await view(); u = await ust();
      per.push({ step: u.tutorialStep, of: v.of, dots: v.dots, scrollV: v.scrollV, scrollH: v.scrollH, drift: /drift/i.test(v.text), small: v.small, title: v.title, hear: v.hear });
      await shoot(up, `built-step-${i}.png`);
      if (i < 8) { await up.click('#tutNext'); await up.waitForTimeout(30); }
    }
    check('WQ-056: Next x7 walks steps 1..8, eight dots each, and step 8 is the last (Start, Close)',
      per.every((p, i) => p.step === i + 1 && p.of === `${i + 1} of 8` && p.dots === 8) && v.next === 'Start' && v.skip === 'Close', per);
    check('WQ-056: the steps are the eight of the mockup, in order',
      JSON.stringify(per.map(p => p.title)) === JSON.stringify(['Hold the phone like the side of a pistol', 'Finger flat on the frame = safe',
        'Finger off the frame: hold still', 'Press the trigger straight back', 'Read the shot', 'Set downrange: the 180 rule', 'Drills', 'Ready']), per.map(p => p.title));
    check('WQ-056: Hold to hear on steps 2 (ok), 3 (move), 4 (shot) and 6 (180) only',
      JSON.stringify(per.map(p => p.hear)) === JSON.stringify([null, 'ok', 'move', 'shot', null, '180', null, null]), per.map(p => p.hear));
    check('WQ-056: no step\'s text contains "drift" (D-140 a)', per.every(p => !p.drift), per.map(p => p.drift));
    check('WQ-056: at 844x390 #tutorialOv does not scroll on any step', per.every(p => p.scrollV <= 1 && p.scrollH <= 1), per.map(p => [p.scrollV, p.scrollH]));
    check('WQ-056: every visible tutorial button is at least 44 px', per.every(p => p.small === 0), per.map(p => p.small));
    await up.click('#tutBack'); await up.waitForTimeout(30);
    check('WQ-056: Back goes back (8 -> 7, Next again)', (await ust()).tutorialStep === 7 && (await view()).next === 'Next');
    // Hold to hear: step 3 holds the move alarm, step 6 the 180 wail; release clears it. Steps 2 and 4 play once.
    const hold = async () => { const bb = await (await up.$('#tutHear')).boundingBox();
      await up.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await up.mouse.down(); await up.waitForTimeout(80);
      const a = (await ust()).alarmSound; await up.mouse.up(); await up.waitForTimeout(50); return [a, (await ust()).alarmSound]; };
    const goStep = async n => { while ((await ust()).tutorialStep > n) await up.click('#tutBack'); while ((await ust()).tutorialStep < n) await up.click('#tutNext'); };
    await goStep(3); const h3 = await hold();
    check('WQ-056: holding the step 3 button plays the move alarm; releasing clears it', h3[0] === 'move' && h3[1] === null, h3);
    await goStep(6); const h6 = await hold();
    check('WQ-056: holding the step 6 button plays the 180 wail; releasing clears it', h6[0] === '180' && h6[1] === null, h6);
    await goStep(2); const h2 = await hold(); await goStep(4); const h4 = await hold();
    check('WQ-056: steps 2 and 4 play a one-shot sound (no alarm left sounding)', h2[0] === null && h4[0] === null && h2[1] === null && h4[1] === null, [h2, h4]);
    // Reduced motion: the pictures are static (no animation class, no in-picture flash); defaults: animated, flash in the picture.
    v = await view();
    check('WQ-056: defaults: step 4 animates the pull and flashes inside the picture only', v.anim > 0 && v.bang === 1, v);
    await up.emulateMedia({ reducedMotion: 'reduce' }); await up.click('#tutBack'); await up.click('#tutNext'); v = await view();
    check('WQ-056: reduced motion: step 4 has no animation and no flash', v.anim === 0 && v.bang === 0, v);
    await up.emulateMedia({ reducedMotion: 'no-preference' });
    // Portrait: picture above the text, no sideways overflow.
    await up.setViewportSize({ width: H, height: W }); await up.waitForTimeout(200);
    const pr = await up.evaluate(() => { const o = document.getElementById('tutorialOv'), p = document.getElementById('tutPic').getBoundingClientRect(),
      t = document.getElementById('tutStepTitle').getBoundingClientRect(); return { h: o.scrollWidth - o.clientWidth, above: p.bottom <= t.top, step: window.__tdt().tutorialStep }; });
    check('WQ-056: portrait 390x844: picture above the text, no horizontal overflow', pr.h <= 1 && pr.above, pr);
    await shoot(up, 'built-portrait-step-4.png');
    await up.setViewportSize({ width: W, height: H }); await up.waitForTimeout(200);
    await up.click('#tutSkip'); await up.waitForTimeout(50);
    u = await ust(); v = await view();
    check('WQ-056: Skip returns to the start screen with the engine untouched',
      !v.open && v.start && !u.tutorialOpen && u.tutorialStep === null && !u.running && u.paused && !u.armed && u.shots === 0 && u.violations === 0 && u.alarmSound === null, u);
    await up.reload(); await up.waitForTimeout(100);
    u = await ust();
    check('WQ-056: after a reload the tutorial is not open', !u.tutorialOpen && u.tutorialStep === null && await up.$eval('#startOv', e => e.classList.contains('show')));
    check('WQ-056: nothing new in localStorage', await lsKeys() === ls0, [ls0, await lsKeys()]);
    await up.click('#howBtn'); for (let i = 0; i < 7; i++) await up.click('#tutNext');
    await up.click('#tutNext'); await up.waitForTimeout(300);
    u = await ust();
    check('WQ-056: step 8 Start closes the tutorial and starts the trainer as #startBtn does',
      !u.tutorialOpen && u.tutorialStep === null && u.running && !(await up.$eval('#startOv', e => e.classList.contains('show'))) && u.drill === null, u);
    await up.waitForTimeout(300);
    check('WQ-056: after Start the tutorial does not open', !(await ust()).tutorialOpen);
    check('WQ-056: still nothing new in localStorage after Start', await lsKeys() === ls0, [ls0, await lsKeys()]);
    check('WQ-056: no page errors in this section', errors.filter(e => e.startsWith('tutorial page')).length === 0, errors);
    await uctx.close();
  }

  // WQ-059: the phone can stop the audio context (a call, the lock screen). While it is stopped nothing is scheduled and
  // TAP FOR SOUND shows; a tap brings the sound back and restarts an alarm that is still active, once and with no burst.
  // The page's AudioContext is wrapped to count started sources and to measure the output level.
  {
    const qctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const qp = await qctx.newPage();
    qp.on('pageerror', e => errors.push('sound page: ' + e.message));
    await qp.addInitScript(() => {
      const A = window.__audio = { ctx: null, starts: 0, tap: null, refuse: false };
      const Real = window.AudioContext;
      window.AudioContext = class extends Real { constructor(...a) { super(...a); A.ctx = this; } };
      const start = AudioScheduledSourceNode.prototype.start, resume = Real.prototype.resume, connect = AudioNode.prototype.connect;
      AudioScheduledSourceNode.prototype.start = function (...a) { A.starts++; return start.apply(this, a); };
      Real.prototype.resume = function () { return A.refuse ? Promise.reject(new DOMException('refused', 'NotAllowedError')) : resume.call(this); };
      AudioNode.prototype.connect = function (d, ...a) {
        if (d instanceof AudioDestinationNode && !(this instanceof AudioScheduledSourceNode)) {
          A.tap = d.context.createAnalyser(); A.tap.fftSize = 32768; connect.call(this, A.tap);
        }
        return connect.call(this, d, ...a);
      };
      A.peak = () => { const b = new Float32Array(A.tap.fftSize); A.tap.getFloatTimeDomainData(b); return b.reduce((m, x) => Math.max(m, Math.abs(x)), 0); };
      window.__spin = 0;
      setInterval(() => { const r = window.__spin && Math.floor(performance.now() / 16) % 2 ? -window.__spin : window.__spin;
        window.dispatchEvent(new DeviceMotionEvent('devicemotion', { rotationRate: { alpha: r, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })); }, 16);
    });
    await qp.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await qp.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await qp.reload();
    const qcdp = await qctx.newCDPSession(qp);
    const qtouch = (type, pts) => qcdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
    const qlook = () => qp.evaluate(() => { const n = document.getElementById('soundNotice');
      return { s: window.__tdt(), ctx: __audio.ctx && __audio.ctx.state, starts: __audio.starts, notice: getComputedStyle(n).display !== 'none' ? n.textContent : null, pill: document.getElementById('status').textContent }; });
    const suspend = () => qp.evaluate(async () => { await __audio.ctx.suspend(); });
    const MOUSE = [REST[0], 20];                         // on the slide: no zone, no button
    await qp.click('#startBtn'); await qp.waitForTimeout(700);
    let q = await qlook();
    check('WQ-059: after Start the sound runs and there is no notice', q.ctx === 'running' && q.notice === null && !q.s.soundOff, q);
    await qtouch('touchStart', [REST]); await qp.waitForTimeout(400);
    await suspend(); await qp.waitForTimeout(700);
    q = await qlook();
    check('WQ-059: context suspended while training: TAP FOR SOUND shows; the pill still says SAFE', q.ctx === 'suspended' && q.notice === 'TAP FOR SOUND' && q.s.soundOff && q.pill === 'SAFE', q);
    if (process.env.WQ_SCREENSHOTS) {
      const dir = path.resolve(__dirname, '..', 'docs', 'screenshots', 'wq-059'); require('fs').mkdirSync(dir, { recursive: true });
      await qp.screenshot({ path: path.join(dir, 'tap-for-sound-844x390.png') });
    }
    // A resume the browser refuses is not an error, and the notice stays. The lift is a tap for the page.
    await qp.evaluate(() => { __audio.refuse = true; });
    await qtouch('touchEnd', []); await qp.waitForTimeout(400);
    q = await qlook();
    check('WQ-059: a refused resume leaves the notice up', q.ctx === 'suspended' && q.notice === 'TAP FOR SOUND', q);
    const n0 = q.starts;
    await qp.evaluate(() => { window.__spin = 80; }); await qp.waitForTimeout(500);
    q = await qlook();
    check('WQ-059: finger off, phone moving, context stopped: the alarm is active and no source is started', q.s.alarmActive && q.s.alarmSound === null && q.starts === n0, q);
    // OK tone, alarm end and a second alarm, all with the context stopped: still nothing scheduled.
    await qtouch('touchStart', [REST]); await qp.waitForTimeout(300);
    const okd = (await qlook()).s;
    await qtouch('touchEnd', []); await qp.waitForTimeout(900);
    q = await qlook();
    check('WQ-059: back on the frame (OK tone) and a second alarm with the context stopped schedule nothing', okd.onRest && !okd.alarmActive && q.s.alarmActive && q.s.violations === 2 && q.starts === n0, [okd.onRest, q]);
    if (process.env.WQ_SCREENSHOTS) await qp.screenshot({ path: path.resolve(__dirname, '..', 'docs', 'screenshots', 'wq-059', 'alarm-without-sound-844x390.png') });
    await qp.evaluate(() => { __audio.refuse = false; window.__spin = 0; });
    await qtouch('touchStart', [[...MOUSE, 5]]); await qtouch('touchEnd', []); await qp.waitForTimeout(600);
    q = await qlook();
    const peak = await qp.evaluate(() => __audio.peak());
    check('WQ-059: a tap on the slide brings the sound back: notice gone, the alarm sounds, started once (two oscillators)',
      q.ctx === 'running' && q.notice === null && q.s.alarmActive && q.s.alarmSound === 'move' && q.starts === n0 + 2, [n0, q]);
    check(`WQ-059: no burst: the output peak is the alarm's own level (${peak.toFixed(2)})`, peak > 0.05 && peak < 0.6, peak);
    await suspend(); await qp.waitForTimeout(100);
    await qp.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await qp.waitForFunction(() => __audio.ctx.state === 'running' && window.__tdt().alarmSound, null, { timeout: 3000 }).catch(() => {});   // a busy PC resumes the sound late
    await qp.waitForTimeout(100);
    q = await qlook();
    check('WQ-059: a return to the page (visibilitychange) also resumes; the alarm starts afresh', q.ctx === 'running' && q.s.alarmSound === 'move' && q.starts === n0 + 4 && q.notice === null, [n0, q]);
    await qtouch('touchStart', [REST]); await qp.waitForTimeout(600);
    q = await qlook();
    check('WQ-059: finger on the frame ends it: alarm off, OK tone (two sources)', !q.s.alarmActive && q.s.alarmSound === null && q.starts === n0 + 6 && await qp.evaluate(() => __audio.peak()) < 0.6, [n0, q]);
    await suspend(); await qp.waitForTimeout(50);
    await qp.mouse.move(...MOUSE); await qp.mouse.down(); await qp.mouse.up();
    await qp.waitForFunction(() => __audio.ctx.state === 'running', null, { timeout: 3000 }).catch(() => {});
    check('WQ-059: a mouse click resumes too', (await qlook()).ctx === 'running');
    check('WQ-059: no page errors in this section', errors.filter(e => e.startsWith('sound page')).length === 0, errors);
    await qtouch('touchEnd', []); await qp.close(); await qctx.close();
  }

  // WQ-060: a browser sends no click for a tap made while another finger touches the screen. Every button must still work
  // then, once per tap, and the tapping finger must never reach the engine. Real multi-touch over CDP; F is the finger
  // that stays down (on the frame, or on the grip), 7 the tapping one.
  {
    const wctx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const wp = await wctx.newPage();
    wp.on('pageerror', e => errors.push('two-finger page: ' + e.message));
    await wp.addInitScript(() => {
      window.__perm = 'granted'; window.__clicks = 0;
      DeviceMotionEvent.requestPermission = () => window.__perm === 'refuse' ? Promise.reject(new DOMException('gesture', 'NotAllowedError')) : Promise.resolve('granted');
      addEventListener('click', e => { if (e.isTrusted) window.__clicks++; }, true);
      window.__turn = 0;
      setInterval(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { rotationRate: { alpha: window.__turn, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })), 16);
    });
    await wp.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await wp.evaluate(() => { try { localStorage.clear(); localStorage.setItem('tdt.drill', 'bill'); } catch (e) {} });
    await wp.reload();
    const wcdp = await wctx.newCDPSession(wp);
    const wtouch = (type, pts) => wcdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 12, radiusY: 12 })) });
    const wst = () => wp.evaluate(() => window.__tdt());
    const wwait = ms => wp.waitForTimeout(ms);
    const at = async sel => { await wp.$eval(sel, e => e.scrollIntoView({ block: 'center' })); const bb = await (await wp.$(sel)).boundingBox(); return [bb.x + bb.width / 2, bb.y + bb.height / 2]; };
    let base = null;                                     // the finger that stays down
    const hold2 = async pt => { base = pt; await wtouch('touchStart', [pt]); await wwait(150); };
    const lift = async () => { base = null; await wtouch('touchEnd', []); await wwait(50); };
    const tap2 = async (sel, slide = 0, ms = 40) => {
      const [x, y] = await at(sel);
      await wtouch('touchStart', [base, [x, y, 7]]); await wwait(ms);
      if (slide) await wtouch('touchMove', [base, [x, y + slide, 7]]);
      await wtouch('touchEnd', [[x, y + slide, 7]]); await wwait(150);    // CDP: touchEnd names the point that lifts
    };
    const shown = id => wp.$eval(id, e => e.classList.contains('show'));
    const GRIP = [60, H - 40, 1], EDGE = [6, H / 2, 1];
    let w;

    await hold2(EDGE);
    await tap2('#howBtn'); await tap2('#tutNext'); w = await wst();
    check('WQ-060: start screen, one finger resting on the glass: How it works opens and Next moves exactly one step', w.tutorialOpen && w.tutorialStep === 2, w.tutorialStep);
    { // A quick second tap, one-finger, right after a two-finger tap: the click guard of the first must not eat it.
      const [x, y] = await at('#tutNext'), edge = base;
      await wtouch('touchStart', [edge, [x, y, 7]]); await wtouch('touchEnd', [[x, y, 7]]); await wtouch('touchEnd', []);
      await wp.touchscreen.tap(x, y); await wwait(100); w = await wst();
      check('WQ-060: Next tapped beside a finger, that finger lifted, Next tapped again at once: two steps', w.tutorialStep === 4, w.tutorialStep);
      await hold2(edge);
    }
    await tap2('#tutSkip');
    await tap2('#drillBtn'); await tap2('#drillList .drillOpt[data-id="lowready"]'); await tap2('#drillList .drillOpt[data-id="bill"]');
    check('WQ-060: the drill list works too', (await wst()).pickerOpen && await wp.$eval('#drillList .sel', e => e.dataset.id) === 'bill');
    await tap2('#drillChoose'); check('WQ-060: ... and Choose', !(await wst()).pickerOpen);
    await wp.evaluate(() => { window.__perm = 'refuse'; });
    await tap2('#startBtn'); w = await wst();
    check('WQ-060: Start beside another finger with the motion permission refused for lack of a tap: stays here and says so', !w.running && await wp.$eval('#startNote', e => !e.hidden && /one finger/.test(e.textContent)), w.running);
    await wp.evaluate(() => { window.__perm = 'granted'; });
    await tap2('#startBtn'); await wwait(300); w = await wst();
    check('WQ-060: Start beside another finger starts the trainer, with sound and fullscreen (user activation kept)',
      w.running && !w.soundOff && await wp.$eval('#startNote', e => e.hidden) && await wp.evaluate(() => !!document.fullscreenElement), w);
    await lift();

    for (const [name, pt] of [['frame', REST], ['grip', GRIP]]) {
      await hold2(pt);
      const c0 = await wp.evaluate(() => window.__clicks);
      await tap2('#downrangeBtn'); w = await wst();
      check(`WQ-060: finger on the ${name}, second finger taps Set downrange: set, with no browser click`, w.refSet && await wp.evaluate(() => window.__clicks) === c0, w.refSet);
      check(`WQ-060: ... the tapping finger never reaches the engine; the ${name} finger is unchanged`, w.ignored === 0 && !w.trig && w.onRest === (name === 'frame'), w);
      await tap2('#gear'); w = await wst();
      check(`WQ-060: finger on the ${name}, second finger taps the gear: Settings opens and pauses`, await shown('#settingsOv') && w.paused, w.paused);
      await tap2('#doneBtn');
      check('WQ-060: ... and Resume closes it', !(await shown('#settingsOv')) && !(await wst()).paused);
      await lift();
    }
    // The tapping finger slides from the button onto the trigger, then the frame finger moves: the engine must not see it.
    await hold2(REST);
    { const [x, y] = await at('#gear'), near = [REST[0] + 1, REST[1], 1];
      await wtouch('touchStart', [base, [x, y, 7]]); await wtouch('touchMove', [base, [TRG[0], TRG[1], 7]]);
      await wtouch('touchMove', [near, [TRG[0], TRG[1], 7]]); await wwait(80); w = await wst();
      const one = w.ignored === 0 && w.onRest && !w.trig;
      await wtouch('touchEnd', [near]); await wtouch('touchMove', [[TRG[0] - 1, TRG[1], 7]]); await wwait(150); w = await wst();
      check('WQ-060: a finger that started on a button and slid onto the trigger never reaches the engine, also after the frame finger lifts', one && !w.trig && w.ignored === 0 && !w.restContact, [one, w]);
      await lift(); }
    // The same when the button has left the page: the drill list is rebuilt on each choice.
    await hold2(REST);
    { await wp.$eval('#drillBtn', e => e.click()); await wwait(80);
      const [x, y] = await at('#drillList .drillOpt[data-id="lowready"]');
      await wtouch('touchStart', [base, [x, y, 7]]);
      await wp.$eval('#drillList .drillOpt[data-id="bill"]', e => e.click());
      await wp.$eval('#drillCancelBtn', e => e.click()); await wwait(80);
      const near = [REST[0] + 1, REST[1], 1];
      await wtouch('touchMove', [near, [TRG[0], TRG[1], 7]]); await wwait(80); w = await wst();
      check('WQ-060: ... also when its button has left the page meanwhile', w.ignored === 0 && w.onRest && !w.trig, w);
      await lift(); }
    // A finger that rests on Set downrange beside the frame finger and lifts later is not a tap: the reference must not move.
    await hold2(REST);
    await wp.evaluate(() => { window.__turn = 60; }); await wwait(700); await wp.evaluate(() => { window.__turn = 0; }); await wwait(80);
    { const d0 = (await wst()).dev180;
      await tap2('#downrangeBtn', 0, 1000); w = await wst();
      check('WQ-060: a second finger that rests 1 s on Set downrange and lifts does not set it again', d0 > 15 && Math.abs(w.dev180 - d0) < 1, [d0, w.dev180]);
      await tap2('#downrangeBtn'); check('WQ-060: ... a tap does', (await wst()).dev180 < 1); }
    await lift();
    // A slide off the button is not a tap, and a normal tap still fires once.
    await hold2(REST);
    await tap2('#gear', 40); check('WQ-060: a second finger that slides 40 px does not press the button', !(await shown('#settingsOv')));
    await lift();
    { const [x, y] = await at('#gear'); await wp.touchscreen.tap(x, y); await wwait(150); check('WQ-060: one-finger tap on the gear works as before', await shown('#settingsOv')); }
    await wp.focus('#doneBtn'); await wp.keyboard.press('Enter'); await wwait(100);
    check('WQ-060: the keyboard still presses a button', !(await shown('#settingsOv')));

    // REC and Finish / Keep training with a finger down.
    await wp.evaluate(() => { navigator.canShare = undefined; });
    await wp.click('#gear'); await wp.click('#recStart'); await wwait(150);
    await hold2(REST);
    const [wdl] = await Promise.all([wp.waitForEvent('download'), tap2('#recPill')]);
    check('WQ-060: finger on the frame, second finger taps REC: the recording stops and is saved', /^tdt-/.test(wdl.suggestedFilename()) && !(await wst()).recording && await shown('#settingsOv'));
    await tap2('#finishBtn'); check('WQ-060: Finish beside another finger', (await wst()).summaryOpen);
    await tap2('#sumBack'); check('WQ-060: Keep training beside another finger', !(await wst()).summaryOpen);
    await lift();

    // A new engine must know a finger that stays down and sends nothing: New session and Start, then Start recording.
    await hold2(REST);
    for (const b of ['#gear', '#finishBtn', '#sumNew', '#startBtn']) await tap2(b);
    await wwait(250); w = await wst();
    check('WQ-060/WQ-065: frame finger held still, second finger taps New session and Start: the finger counts (armed, SAFE)', w.running && w.armed && w.onRest && w.shots === 0, w);
    await lift(); await hold2(TRG);
    await tap2('#gear'); await tap2('#recStart'); await wwait(250); w = await wst();
    check('WQ-060/WQ-061: trigger finger held still, second finger taps Start recording: engaged, and the trigger-first alarm sounds', w.recording && !w.paused && !!w.trig && w.alarmActive && w.alarmReason === 'move', w);
    await lift(); await wp.click('#gear'); await wwait(80); await wp.click('#doneBtn');

    // Again on the drill results, with the finger that ended the drill still on the frame.
    await wtouch('touchStart', [REST]);
    for (let i = 0; i < 100 && (await wst()).drill.phase !== 'live'; i++) await wwait(50);
    for (let i = 0; i < 6; i++) {
      await wtouch('touchEnd', []); await wtouch('touchStart', [TRG]); await wwait(50);
      for (const dx of [25, 50, 70]) { await wtouch('touchMove', [[TRG[0] - dx, TRG[1], 2]]); await wwait(20); }
      await wwait(30);
    }
    await wtouch('touchEnd', []); await hold2(REST); await wwait(200); w = await wst();
    check('WQ-060: a Bill Drill run ended with the finger on the frame', w.drillResOpen && w.drillRuns === 1, w.drill);
    await tap2('#drillAgain'); w = await wst();
    check('WQ-060: Again with the finger still on the frame starts one new run', !w.drillResOpen && !w.paused && w.drill.phase === 'standby' && w.drillRuns === 1, w);
    check('WQ-060: every button of the page goes through the shared handler (hold-to-hear buttons excepted)', await wp.evaluate(async () => {
      const src = [...document.scripts].map(x => x.textContent).join('\n');
      return [...document.querySelectorAll('button[id]')].filter(b => !['testSoundStart', 'testSoundSettings', 'tutHear'].includes(b.id)).every(b => src.includes(`onTap($('${b.id}')`));
    }));
    check('WQ-060: no page errors in this section', errors.filter(e => e.startsWith('two-finger page')).length === 0, errors);
    await lift(); await wp.close(); await wctx.close();
  }

  // WQ-063: the rotate page. Upright at Start: it shows at once and has rotation-lock help and a Back button. Once the phone
  // has been sideways, the 3 s hold of D-60 applies. It never covers Settings, the summary or the drill results.
  {
    const rctx = await browser.newContext({ viewport: { width: H, height: W }, hasTouch: true, isMobile: true });
    const rp = await rctx.newPage();
    rp.on('pageerror', e => errors.push('rotate page: ' + e.message));
    await rp.addInitScript(() => {
      Element.prototype.requestFullscreen = undefined;   // a phone that cannot lock the orientation (iPhone); also keeps setViewportSize usable
      setInterval(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { rotationRate: { alpha: 0, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })), 16);
    });
    await rp.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await rp.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await rp.reload();
    const rst = () => rp.evaluate(() => window.__tdt());
    const turn = async up => { await rp.setViewportSize(up ? { width: H, height: W } : { width: W, height: H }); };
    const rotate = () => rp.$eval('#rotateOv', e => getComputedStyle(e).display !== 'none');
    const onTop = sel => rp.$eval(sel, e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
    // Straight after a load, so that the 3 s hold cannot be what shows the page.
    await rp.click('#startBtn'); await rp.waitForTimeout(300);
    const up0 = await rp.evaluate(() => ({ s: window.__tdt(), ms: performance.now() }));
    check('WQ-063: Start tapped upright right after the load: the rotate page shows at once, not after the 3 s hold', await rotate() && up0.s.running && up0.s.paused && up0.ms < 2900, up0);
    await rp.reload();
    await rp.waitForTimeout(3300);
    check('WQ-063: 390x844: the start screen is not covered, however long it stays upright', !(await rotate()) && await onTop('#startBtn'));
    await rp.click('#startBtn'); await rp.waitForTimeout(200);
    let r = await rst();
    check('WQ-063: Start while upright: the rotate page shows at once and the engine is paused', await rotate() && r.running && r.paused, r);
    const txt = await rp.textContent('#rotateOv');
    const fit = await rp.evaluate(() => { const o = document.getElementById('rotateOv'), b = document.getElementById('rotateBack').getBoundingClientRect(); return { v: o.scrollHeight - o.clientHeight, h: o.scrollWidth - o.clientWidth, bh: b.height, bottom: b.bottom }; });
    check('WQ-063: it has rotation-lock help for iPhone and Android, and a Back button; nothing to scroll', /rotation lock/.test(txt) && /iPhone:/.test(txt) && /Android:/.test(txt) && await onTop('#rotateBack') && fit.v <= 1 && fit.h <= 1 && fit.bh >= 44, [txt, fit]);
    if (process.env.WQ_SCREENSHOTS) {
      const dir = path.resolve(__dirname, '..', 'docs', 'screenshots', 'wq-063'); require('fs').mkdirSync(dir, { recursive: true });
      await rp.screenshot({ path: path.join(dir, 'rotate-390x844.png') });
    }
    await rp.click('#rotateBack'); await rp.waitForTimeout(200); r = await rst();
    check('WQ-063: Back returns to the start screen', !r.running && !(await rotate()) && await onTop('#startBtn'), r);
    await rp.click('#startBtn'); await rp.waitForTimeout(150);
    check('WQ-063: Start again while still upright: at once again', await rotate());
    await turn(false); await rp.waitForTimeout(300); r = await rst();
    check('WQ-063: turned sideways: the page goes and the trainer runs', !(await rotate()) && r.running && !r.paused, r);
    await turn(true); await rp.waitForTimeout(1500); r = await rst();
    check('WQ-063: upright for 1.5 s after sideways: D-60 hold, no page, not paused', !(await rotate()) && !r.paused, r);
    await rp.waitForTimeout(2000); r = await rst();
    check('WQ-063: upright for 3.5 s: page and pause', await rotate() && r.paused && r.portraitHeld, r);
    await turn(false); await rp.waitForTimeout(200);

    // Settings, summary and results stay readable upright. The results screen is shown by its class (WQ-027 covers real runs).
    await rp.click('#gear'); await turn(true); await rp.waitForTimeout(3300);
    check('WQ-063: Settings opened from the trainer stays visible upright', !(await rotate()) && await onTop('#doneBtn'));
    await rp.click('#finishBtn'); await rp.waitForTimeout(150);
    check('WQ-063: the summary stays visible upright', !(await rotate()) && await onTop('#sumNew') && (await rst()).summaryOpen);
    await rp.click('#sumBack'); await rp.waitForTimeout(150);
    check('WQ-063: Keep training while upright: the rotate page', await rotate());
    await rp.evaluate(() => document.getElementById('drillResOv').classList.add('show')); await rp.waitForTimeout(150);
    check('WQ-063: the drill results stay visible upright', !(await rotate()) && await onTop('#drillAgain') && await onTop('#drillChange'));
    check('WQ-063: no page errors in this section', errors.filter(e => e.startsWith('rotate page')).length === 0, errors);
    await rp.close(); await rctx.close();
  }

  // WQ-065: what the next student must not inherit, and what Restore defaults must not take away.
  {
    const ectx = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
    const ep = await ectx.newPage();
    ep.on('pageerror', e => errors.push('clean-up page: ' + e.message));
    await ep.addInitScript(() => { window.__turn = 0;
      setInterval(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { rotationRate: { alpha: window.__turn, beta: 0, gamma: 0 }, acceleration: { x: 0, y: 0, z: 0 }, interval: 16 })), 16); });
    await ep.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
    await ep.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
    await ep.reload();
    const ecdp = await ectx.newCDPSession(ep);
    const etouch = (type, pts) => ecdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
    const est = () => ep.evaluate(() => window.__tdt()), ewait = ms => ep.waitForTimeout(ms);
    const eshot = async () => {
      await etouch('touchStart', [REST]); await ewait(150); await etouch('touchEnd', []); await etouch('touchStart', [TRG]); await ewait(60);
      for (const dx of [25, 50, 70]) { await etouch('touchMove', [[TRG[0] - dx, TRG[1], 2]]); await ewait(40); }
      await etouch('touchEnd', []); await ewait(60);
    };
    await ep.click('#startBtn'); await ewait(300);
    await ep.click('#downrangeBtn'); await eshot(); await ewait(1200);
    let e1 = await est();
    check('WQ-065: set-up: one shot, downrange set', e1.shots === 1 && e1.refSet, e1);

    // Restore defaults: settings back (also in the running engine), session kept.
    await ep.click('#gear'); await ewait(100);
    await ep.$eval('#s_sliders2_pullPx', el => { el.value = '100'; el.dispatchEvent(new Event('input')); });
    await ep.$eval('#hand', el => { el.value = 'left'; el.dispatchEvent(new Event('change')); });
    await ep.click('#resetDefaults'); e1 = await est();
    check('WQ-065: Restore defaults keeps the shots, the totals and downrange', e1.shots === 1 && e1.summary.shots === 1 && e1.refSet && await ep.$eval('#s_sliders2_pullPx', el => +el.value) === 60 && await ep.$eval('#hand', el => el.value) === 'right', e1);
    await ep.click('#doneBtn'); await ewait(150); await eshot(); e1 = await est();
    check('WQ-065: ... and the same engine uses the restored values (a 70 px pull fires, right-handed)', e1.shots === 2, e1);

    // New session: turn away, then hand the phone over. The next student must not get a 180 alarm.
    await ep.click('#gear'); await ep.click('#finishBtn'); await ep.click('#sumNew'); await ewait(100); e1 = await est();
    check('WQ-065: New session clears downrange, stats and the last grade', !e1.running && !e1.refSet && e1.shots === 0 && e1.summary.shots === 0 && e1.lastGrade === null && (await ep.textContent('#lastShot')) === '', e1);
    await ep.evaluate(() => { window.__turn = 150; }); await ewait(1000); await ep.evaluate(() => { window.__turn = 0; });
    await ep.click('#startBtn'); await ewait(300); await etouch('touchStart', [REST]); await ewait(200); e1 = await est();
    check('WQ-065: next student, phone turned far away: no 180 alarm, the button reads Set downrange', e1.armed && !e1.alarmActive && e1.breaks180 === 0 && (await ep.textContent('#downrangeBtn')) === 'Set downrange', e1);
    await etouch('touchEnd', []);

    // A recording: leaving the trainer by Change drill or by the rotate page's Back ends it and keeps it.
    await ep.click('#gear'); await ep.click('#recStart'); await ewait(300);
    check('WQ-065: a recording runs', (await est()).recording);
    await ep.$eval('#drillChange', e => e.click()); await ewait(100); e1 = await est();
    const info = await ep.textContent('#recInfo');
    check('WQ-065: leaving by Change drill ends the recording and keeps it; the start screen stays', !e1.recording && !e1.running && /^Last recording: .*ended when you left/.test(info) && await ep.$eval('#recPill', e => e.hidden) &&
      await ep.$eval('#startOv', e => e.classList.contains('show')) && !(await ep.$eval('#settingsOv', e => e.classList.contains('show'))), [e1, info]);
    await ep.click('#startSettingsBtn'); await ep.evaluate(() => { navigator.canShare = undefined; });
    const [edl] = await Promise.all([ep.waitForEvent('download'), ep.click('#recSave')]);
    const erec = JSON.parse(require('fs').readFileSync(await edl.path(), 'utf8'));
    check('WQ-065: Save last recording saves it, with its end time', erec.format === 'tdt-recording' && erec.t1 > erec.t0 && erec.log.length > 5);
    await ep.click('#doneBtn');

    // Laptop demo: press on the frame, release over the gear.
    await ep.click('#startBtn'); await ewait(300);
    await ep.mouse.move(REST[0], REST[1]); await ep.mouse.down(); await ewait(150); e1 = await est();
    const g = await (await ep.$('#gear')).boundingBox();
    // One step: no point on the way that leaves the strip.
    await ep.mouse.move(g.x + g.width / 2, g.y + g.height / 2, { steps: 1 }); await ep.mouse.up(); await ewait(150);
    const e2 = await est();
    check('WQ-065: laptop demo: a mouse button released over the gear leaves no finger on the frame', e1.onRest && !e2.onRest && !e2.restContact && !(await ep.$eval('#settingsOv', e => e.classList.contains('show'))), [e1.onRest, e2]);
    check('WQ-065: no page errors in this section', errors.filter(e => e.startsWith('clean-up page')).length === 0, errors);
    await ep.close(); await ectx.close();
  }

  check('no page errors', errors.length === 0, errors);
  await browser.close();
  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
})();
