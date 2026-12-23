// Missing or unusable motion data: the DEMO pill, the stop at Settings, Not measured shots, the axis notice (docs/spec/platform.md, page.md).
const { test, check, at } = require('../lib/page.js');
const { FRAME, TRIGGER } = require('../lib/geometry.js');

const NO_DATA = 'No motion data. The alarms cannot work.', DEMO = 'DEMO: NO ALARMS';
const look = async p => Object.assign(await p.page.evaluate(at => {
  __sim.settle();
  const q = s => document.querySelector(s), vis = e => !e.hidden && getComputedStyle(e).display !== 'none';
  return { pill: q(at.trainer.status).textContent, cls: q(at.trainer.status).className, dir: q(at.trainer.dirLine).textContent, last: q(at.trainer.lastShot).textContent,
    banner: vis(q(at.trainer.banner)), text: q(at.trainer.banner).textContent, head: q(at.trainer.bannerHead).textContent, fix: q(at.trainer.bannerFix).textContent, warn: q(at.trainer.warning).textContent,
    settings: vis(q(at.settings.ov)), section: vis(q(at.settings.motion)), sectionText: q(at.settings.motion).textContent,
    sectionFirst: q(at.settings.motion).getBoundingClientRect().top < q(at.settings.firstSliders).getBoundingClientRect().top,
    strip: getComputedStyle(q(at.trainer.frame)).borderTopColor, asks: typeof DeviceMotionEvent.requestPermission === 'function' && isSecureContext };
}, { trainer: at.trainer, settings: at.settings }), { s: await p.st() });
const helps = l => (l.asks ? /tap Allow/.test(l.fix) && /Motion & Orientation Access/.test(l.fix) : /over HTTPS on a phone/.test(l.fix));

test('no motion after Start, then a gap', { motion: 'none', drill: 'bill' }, async p => {
  await p.start(800); let l = await look(p);
  check('just after Start with no motion yet: no banner, Settings not open, engine running', l.s.running && !l.s.motionSeen && !l.s.motionBannerOpen && !l.banner && !l.settings && !l.s.paused && !l.s.motionPaused, l);
  await p.wait(1700); l = await look(p);
  check('2 s after Start with no motion: banner shown, pill marked DEMO', l.s.motionBannerOpen && l.banner && /^DEMO · /.test(l.pill) && l.head === NO_DATA, l);
  check('the fix line follows the feature check (D-53)', helps(l), l);
  check('Settings opens and the engine is paused; the Motion data section is at the top with the banner text and the fix line', l.settings && l.s.running && l.s.paused && l.s.motionPaused && l.section && l.sectionFirst && /Motion data/.test(l.sectionText) && l.sectionText.includes(NO_DATA) && l.sectionText.includes(l.fix.trim()), l);
  await p.resume(); l = await look(p);
  check('Resume closes Settings and the engine runs again; banner and DEMO pill stay', !l.settings && !l.s.paused && !l.s.motionPaused && l.s.motionBannerOpen && l.banner && /^DEMO · /.test(l.pill), l);
  await p.wait(10000); l = await look(p);
  check('with motion still absent, Settings does not reopen (once per episode)', !l.settings && !l.s.paused && l.s.motionBannerOpen, l);
  await p.onFrame(5); l = await look(p);
  check('with the banner up, a finger on the frame arms; the pill reads DEMO: NO ALARMS, not SAFE', l.s.armed && l.s.onRest && l.pill === DEMO, l);
  await p.page.evaluate(() => __sim.send('ok')); await p.liftAll(); await p.wait(50); l = await look(p);
  check('one sample clears the banner and the pill', l.s.motionSeen && !l.s.motionBannerOpen && !l.banner && !/DEMO/.test(l.pill), l);
  check('a Bill Drill run is in a started standby (delay drawn, no beep yet)', l.s.drill.id === 'bill' && l.s.drill.phase === 'standby' && l.s.drill.dueSet, l.s.drill);
  await p.wait(4700); l = await look(p);
  check('a 4.7 s gap after samples arrived: still no banner (gap limit 5 s)', !l.s.motionBannerOpen && !l.settings, l);
  await p.wait(500); l = await look(p);
  check('samples stopped for more than 5 s: banner and pill again; one sample re-armed the stop, so Settings reopens and pauses', l.banner && /^DEMO · /.test(l.pill) && l.settings && l.section && l.s.paused && l.s.motionPaused, l);
  check('the drill run in standby was cancelled (fresh standby), no completion tone (no run kept, no results screen)', l.s.drill.phase === 'standby' && !l.s.drill.dueSet && l.s.drillRuns === 0 && !l.s.drillResOpen, l.s.drill);
  await p.page.evaluate(() => __sim.send('ok')); await p.wait(48); l = await look(p);
  check('the next sample hides it again; the open section reads Motion data OK', !l.s.motionBannerOpen && !l.banner && l.settings && l.section && /Motion data OK/.test(l.sectionText) && !l.s.motionPaused, l);
  await p.tap(at.settings.record); l = await look(p);
  check('recording started, Settings closed, section hidden; the pill no longer reads DEMO', l.s.recording && !l.settings && !l.section && !l.s.paused && !/DEMO/.test(l.pill), l);       // the pill is drawn only while the trainer shows (WQ-071)
  await p.wait(5500); l = await look(p);
  check('stale motion during a recording stops it and opens Settings at Motion data', !l.s.recording && l.settings && l.section && l.s.paused && l.s.motionPaused, l);
  check('the stopped recording is kept (Save last recording available)', /Last recording/.test(await p.text(at.settings.recInfo)) && await p.shown(at.settings.save));
});

// The wait for the first sample starts again whenever the trainer comes back on the screen, however long it was away.
test('a new wait after the start screen', { motion: 'none' }, async p => {
  await p.page.evaluate(() => __sim.set({ kind: 'ok' })); await p.start(500); await p.finish(); await p.tap(at.summary.newSession);
  await p.sensor('none'); await p.wait(6500); await p.start(500); let l = await look(p);
  check('6.5 s on the start screen, then Start: 0.5 s later no banner, Settings closed, not paused', l.s.running && !l.s.motionBannerOpen && !l.banner && !l.settings && !l.s.paused, l);
  await p.sensor('ok'); await p.wait(300); l = await look(p);
  check('and the trainer runs when the samples come', l.s.running && !l.s.motionBannerOpen && !l.settings && !l.s.paused, l);
});
test('a new wait after the upright phone', async p => {
  await p.start(500); let l;
  await p.turnPhone('portrait'); await p.sensor('none'); await p.wait(6500); await p.turnPhone('landscape'); await p.wait(500); l = await look(p);
  check('6.5 s upright without samples, then sideways: no banner, Settings closed, not paused', !l.s.motionBannerOpen && !l.settings && !l.s.paused, l);
  await p.sensor('ok'); await p.wait(300); await p.onFrame(); l = await look(p);
  check('and the frame arms as usual', l.s.armed && l.pill === 'SAFE' && !l.settings, l);
});

test('trigger before the frame', async p => {              // WQ-061, D-149
  await p.start(); await p.onTrigger(6); let l = await look(p);
  check('right after Start, finger on the trigger first, phone still: move alarm sounds, pill names the frame', l.s.alarmActive && l.s.alarmReason === 'move' && l.s.alarmSound === 'move' && !l.s.armed && l.s.violations === 1 && l.pill === 'ALARM — FINGER ON FRAME FIRST' && /bad/.test(l.cls), l);
  await p.shoot('wq-061', 'trigger-first-alarm-844x390');
  await p.press(); l = await look(p);
  check('a full pull in this state gives no shot; the alarm holds, counted once', l.s.shots === 0 && l.s.summary.shots === 0 && l.s.alarmActive && l.s.violations === 1, l);
  await p.onFrame(); l = await look(p);
  check('finger on the frame: alarm off, armed, SAFE', !l.s.alarmActive && l.s.alarmSound === null && l.s.armed && l.pill === 'SAFE', l);
  await p.press(); l = await look(p);
  check('the next press is a normal Clean shot', l.s.shots === 1 && l.s.lastGrade === 'Clean' && !l.s.alarmActive, l);
  await p.openSettings(); await p.resume(); await p.press(); l = await look(p);
  check('after Resume from Settings: trigger first alarms again, no shot added', l.s.alarmActive && l.s.shots === 1 && l.s.violations === 2, l);
});

test('the stream stalls', { gravity: true }, async p => {  // WQ-062, D-151
  await p.start(); await p.onFrame(); await p.press(); await p.onFrame(); await p.setDownrange(); let l = await look(p);
  check('with rotation data Set downrange works', l.s.refSet && /^Muzzle 0° from downrange/.test(l.dir), l);
  await p.sensor('none'); await p.wait(1200); l = await look(p);
  check('stream stalled 1.2 s, finger on the frame: not SAFE, not green, the 180 line does not claim a direction', l.pill === 'WAITING FOR MOTION DATA' && !/safe/.test(l.cls) && !/Muzzle \d/.test(l.dir) && !l.s.motionBannerOpen, l);
  await p.press(); l = await look(p);
  check('a press during the stall is Not measured, not Clean', l.s.shots === 2 && l.s.lastGrade === 'Not measured' && l.last === 'Last: Not measured' && l.s.summary.clean === 1 && l.s.summary.unmeasured === 1 && l.s.summary.graded === 1, l);
  await p.sensor('ok'); await p.onFrame(); l = await look(p);
  check('recovery: SAFE again; the long gap cleared downrange', l.pill === 'SAFE' && !l.s.refSet, l);
  await p.liftAll(); await p.finish(); const rows = await p.text(at.summary.rows), note = await p.text(at.summary.plotNote);
  check('the summary has a row for the shot that was not measured, and the plot says so', /not measured, no motion data \(not graded below\)1/.test(rows) && /1 of the last 2 shots/.test(note), [rows, note]);
});

test('the stream stops in a 180 alarm', { gravity: true }, async p => {
  await p.start(); await p.onFrame(); await p.setDownrange(); await p.swing(150, s => s.alarmReason === '180'); const was = await p.st();
  await p.sensor('none'); await p.wait(1300); const l = await look(p);
  check('after 1 s downrange is lost and the alarm ends with the finger on the frame', was.alarmReason === '180' && was.onRest && !l.s.refSet && !l.s.alarmActive && l.s.alarmSound === null && l.pill === 'WAITING FOR MOTION DATA', [was, l]);
});

test('a phone with no gyroscope', { motion: 'null' }, async p => {
  await p.start(); await p.onFrame(); let l = await look(p);
  check('null rates with live gravity, right after Start: not SAFE', l.s.armed && l.pill !== 'SAFE' && !/safe/.test(l.cls), l);
  await p.liftAll(); await p.wait(2300); l = await look(p);
  check('2 s after Start the trainer stops at Settings and names the missing rotation data', l.s.motionPaused && l.settings && l.head === 'No rotation data. The alarms cannot work.' && /gyroscope/.test(l.fix) && !/Allow/.test(l.fix), l);
  await p.resume(); await p.onFrame(); l = await look(p);
  check('after Resume: DEMO: NO ALARMS on the frame, pill and strip not green; Settings stays closed', l.pill === DEMO && !/safe/.test(l.cls) && l.strip === 'rgb(240, 160, 32)' && !l.settings, l);
  await p.shoot('wq-062', 'demo-no-rotation-844x390');
  await p.setDownrange(); l = await look(p);
  check('Set downrange is refused and the line says why', !l.s.refSet && l.dir === '180 check off — no motion data', l);
  await p.press(); l = await look(p);
  check('a press is Not measured', l.s.lastGrade === 'Not measured' && l.s.summary.clean === 0, l);
  await p.sensor('ok'); await p.onFrame(); l = await look(p);
  check('rates arrive: banner gone, SAFE, strip green', l.pill === 'SAFE' && l.strip === 'rgb(47, 191, 113)' && !l.s.motionBannerOpen, l);
});

test('laptop demo', { motion: 'none' }, async p => {        // Chrome without a sensor sends one all-null event; mouse only
  const mouse = p.page.mouse;
  await p.start(); await p.page.evaluate(() => __sim.send('allnull')); await p.wait(2300); let l = await look(p);
  check('a single all-null event is no data: Settings opens at Motion data', l.s.motionPaused && !l.s.motionSeen && l.head === NO_DATA, l);
  await p.resume(); await mouse.move(FRAME[0], FRAME[1]); await mouse.down(); await p.wait(150); l = await look(p);
  check('mouse on the frame arms, DEMO: NO ALARMS', l.s.armed && l.s.onRest && l.pill === DEMO, l);
  await mouse.up(); await p.wait(150); await mouse.move(TRIGGER[0], TRIGGER[1]); await mouse.down(); await p.wait(80); l = await look(p);
  check('the trigger state stays readable after the DEMO mark', /^DEMO · ON TRIGGER/.test(l.pill), l);
  await mouse.move(TRIGGER[0] - 75, TRIGGER[1], { steps: 4 }); await p.wait(100); await mouse.up(); await p.wait(100); l = await look(p);
  check('the shot counts and is Not measured', l.s.shots === 1 && l.s.lastGrade === 'Not measured', l);
});

test('axis notice', async p => {
  await p.start(); await p.onFrame();
  await p.page.evaluate(() => {                            // turns about x, y and z in spec order (alpha = z), with the gravity that belongs to them
    const D = Math.PI / 180, dt = 0.016; let g = [0, 0, 9.8], k = 0;
    const turn = ([x, y, z], ax, a) => { const c = Math.cos(a), n = Math.sin(a); return ax === 'x' ? [x, c * y + n * z, -n * y + c * z] : ax === 'y' ? [c * x - n * z, y, n * x + c * z] : [c * x + n * y, -n * x + c * y, z]; };
    __sim.onStep = () => {
      const ax = 'xyz'[Math.floor(k / 30) % 3], w = Math.floor(k / 90) % 2 ? -90 : 90; k++;
      g = turn(g, ax, w * D * dt);
      dispatchEvent(new DeviceMotionEvent('devicemotion', { rotationRate: { alpha: ax === 'z' ? w : 0, beta: ax === 'x' ? w : 0, gamma: ax === 'y' ? w : 0 },
        acceleration: { x: 0, y: 0, z: 0 }, accelerationIncludingGravity: { x: g[0], y: g[1], z: g[2] }, interval: 16 }));
    };
  });
  await p.wait(8000); const l = await look(p);
  check('a spec-order phone under Auto: the trainer shows the axis notice', l.s.axisMismatch === 'spec' && /another order/.test(l.warn), l);
  await p.shoot('wq-062', 'axis-notice-844x390'); await p.openSettings();
  check('Settings shows it at the axis mapping, which stays on Auto', await p.shown(at.settings.axisNotice) && await p.value(at.settings.axisMode) === 'auto');
});

const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Mobile Safari/537.36', line = /Allow Motion sensors for this site/;
test('help on Android', { motion: 'none', userAgent: ANDROID }, async p => {   // WQ-054, D-142: the user agent chooses the wording only
  await p.start(2500); const l = await look(p);
  check('2 s after Start with no motion: the banner names Motion sensors, not Safari', l.banner && line.test(l.text) && /Site settings → Motion sensors/.test(l.text) && /reload/.test(l.text) && /Permissions → Sensors/.test(l.text) && !/Safari|over HTTPS/.test(l.text), l);
  check('the Motion data section in Settings shows the same Android line', l.settings && line.test(l.sectionText) && !/Safari/.test(l.sectionText), l);
  await p.shoot('wq-054', 'settings-motion-android-844x390'); await p.resume(); await p.shoot('wq-054', 'banner-android-844x390');
});
test('help elsewhere', { motion: 'none' }, async p => {
  await p.start(2500); const l = await look(p), ua = await p.page.evaluate(() => navigator.userAgent);
  check('default user agent (no "Android"): the fix line keeps the feature-check branch', !/Android/i.test(ua) && l.banner && !line.test(l.text) && helps(l), [ua, l]);
});
