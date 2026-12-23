// Missing or unusable motion data: DEMO: NO ALARMS, the page with the steps, Not measured shots, the axis notice (docs/spec/platform.md, page.md).
const { test, check, at } = require('../lib/page.js');
const { FRAME, TRIGGER } = require('../lib/geometry.js');

const DEMO = 'DEMO: NO ALARMS', SAFE = 'SAFE TO MOVE', FRAME_FIRST = 'FINGER ON THE FRAME', WITHOUT = 'The alarm cannot work without it';
const GREEN = 'rgb(47, 191, 113)', WHITE = 'rgb(255, 255, 255)';
// help: the page with the steps (#motionOv, WQ-076); steps: its text.
const look = async p => Object.assign(await p.page.evaluate(at => {
  __sim.settle();
  const q = s => document.querySelector(s), vis = e => !e.hidden && getComputedStyle(e).display !== 'none', s = __tdt();
  return { sign: s.command, tone: s.tone, info: q(at.trainer.info).textContent, fixBtn: vis(q(at.trainer.motionFix)), setBtn: vis(q(at.trainer.downrange)),
    help: vis(q(at.motion.ov)), title: q(at.motion.title).textContent, sub: q(at.motion.sub).textContent, steps: [...document.querySelectorAll(at.motion.step)].map(e => e.lastChild.textContent).join(' | '),
    buttons: ['demo', 'reload', 'train'].filter(b => vis(q(at.motion[b]))).join(),
    strip: getComputedStyle(q(at.trainer.frame)).borderTopColor };
}, { trainer: at.trainer, motion: at.motion }), { s: await p.st() });

test('no motion after Start, then a gap', { motion: 'none', drill: 'bill' }, async p => {
  await p.start(800); let l = await look(p);
  check('just after Start with no motion yet: no demo, no help, engine running', l.s.running && !l.s.motionSeen && !l.s.motionBannerOpen && !l.fixBtn && !l.help && !l.s.paused && !l.s.motionPaused, l);
  await p.wait(1700); l = await look(p);
  check('2 s after Start with no motion the page with the steps opens, the engine is paused and the trainer is a demo', l.help && l.s.running && l.s.paused && l.s.motionPaused && l.s.motionBannerOpen && l.title === 'No motion data' && l.sub === WITHOUT && l.buttons === 'demo', l);
  await p.tap(at.motion.demo); l = await look(p);
  check('Go on without alarms leads to the trainer and the engine runs; the button under the muzzle says No motion data', l.s.screen === 'trainer' && !l.s.paused && !l.s.motionPaused && l.s.motionBannerOpen && l.fixBtn && !l.setBtn && l.sign === 'FINGER ON THE FRAME' && l.tone === 'steel', l);
  await p.tap(at.trainer.motionFix); l = await look(p);
  check('that button opens the steps again', l.help && l.s.paused && l.title === 'No motion data', l);
  await p.tap(at.motion.back); check('Back returns to the trainer, where the button was', (await p.st()).screen === 'trainer');
  await p.wait(10000); l = await look(p);
  check('with motion still absent, the help does not reopen (once per episode)', !l.help && !l.s.paused && l.s.motionBannerOpen, l);
  await p.onFrame(5); l = await look(p);
  check('in the demo a finger on the frame arms and the drill goes on, but nothing is green', l.s.armed && l.s.onRest && l.sign === 'WAIT FOR THE BEEP' && l.tone === 'steel' && l.strip === WHITE && l.fixBtn, l);
  await p.page.evaluate(() => __sim.send('ok')); await p.liftAll(); await p.wait(50); l = await look(p);
  check('one sample ends the demo', l.s.motionSeen && !l.s.motionBannerOpen && !l.fixBtn && !/DEMO/.test(l.sign), l);
  check('a Bill Drill run is in a started standby (delay drawn, no beep yet)', l.s.drill.id === 'bill' && l.s.drill.phase === 'standby' && l.s.drill.dueSet, l.s.drill);
  await p.wait(4700); l = await look(p);
  check('a 4.7 s gap after samples arrived: still no demo (gap limit 5 s)', !l.s.motionBannerOpen && !l.help, l);
  await p.wait(500); l = await look(p);
  check('samples stopped for more than 5 s: a demo again; one sample re-armed the stop, so the help reopens and pauses', l.s.motionBannerOpen && l.help && l.title === 'Motion data stopped' && l.s.paused && l.s.motionPaused, l);
  check('the drill run in standby was cancelled (fresh standby), no completion tone (no run kept, no results screen)', l.s.drill.phase === 'standby' && !l.s.drill.dueSet && l.s.drillRuns === 0 && !l.s.drillResOpen, l.s.drill);
  await p.sensor('ok'); await p.wait(100); l = await look(p);
  check('when samples arrive the page says so and offers Train', !l.s.motionBannerOpen && l.help && l.title === 'Motion data is here' && l.steps === 'The phone sends motion data.' && l.buttons === 'train' && !l.s.motionPaused, l);
  await p.sensor('none'); await p.wait(5200); l = await look(p);
  check('when they stop again it goes back to the steps', l.title === 'Motion data stopped' && l.buttons === 'demo', l);
  await p.page.keyboard.press('Escape'); await p.wait(50); l = await look(p);
  check('the page opened by itself: Back leads to Pause, not to a trainer without alarms', l.s.screen === 'pause' && l.s.paused && await p.shown(at.pause.fix), l);
});

test('a recording with no motion data', { init: () => { navigator.canShare = undefined; } }, async p => {
  await p.startRecording('free'); await p.wait(500); await p.sensor('none'); await p.wait(5500); const l = await look(p);
  check('stale motion ends the recording and opens the steps', !l.s.recording && l.help && l.s.paused && l.s.motionPaused, l);
  await p.tap(at.motion.back); await p.openAdvanced('recording');
  check('the recording is kept (Save last recording), and Settings says why it ended', /Last recording.*Recording ended: no motion data/.test(await p.text(at.advanced.recInfo)) && await p.shown(at.advanced.save), await p.text(at.advanced.recInfo));
});

// The wait for the first sample starts again whenever the trainer comes back on the screen, however long it was away.
test('a new wait after Next student', { motion: 'none' }, async p => {
  await p.page.evaluate(() => __sim.set({ kind: 'ok' })); await p.start(500); await p.finish(); await p.tap(at.summary.next);
  await p.sensor('none'); await p.wait(6500); await p.click(at.next.right); await p.started(); await p.wait(500); let l = await look(p);
  check('6.5 s on Next student, then a hand: 0.5 s later no demo, no help, not paused', l.s.running && !l.s.motionBannerOpen && !l.fixBtn && !l.help && !l.s.paused, l);
  await p.sensor('ok'); await p.wait(300); l = await look(p);
  check('and the trainer runs when the samples come', l.s.running && !l.s.motionBannerOpen && !l.help && !l.s.paused, l);
});
test('a new wait after the upright phone', async p => {
  await p.start(500); let l;
  await p.turnPhone('portrait'); await p.sensor('none'); await p.wait(6500); await p.turnPhone('landscape'); await p.wait(500); l = await look(p);
  check('6.5 s upright without samples, then sideways: no demo, no help, not paused', !l.s.motionBannerOpen && !l.help && !l.s.paused, l);
  await p.sensor('ok'); await p.wait(300); await p.onFrame(); l = await look(p);
  check('and the frame arms as usual', l.s.armed && l.sign === SAFE && !l.help, l);
});

test('trigger before the frame', async p => {              // WQ-061, D-149
  await p.start(); await p.onTrigger(6); let l = await look(p);
  check('right after Start, finger on the trigger first, phone still: move alarm sounds, the command names the frame', l.s.alarmActive && l.s.alarmReason === 'move' && l.s.alarmSound === 'move' && !l.s.armed && l.s.violations === 1 && l.sign === FRAME_FIRST && l.tone === 'bad' && /^The frame comes first/.test(l.info), l);
  await p.press(); l = await look(p);
  check('a full pull in this state gives no shot; the alarm holds, counted once', l.s.shots === 0 && l.s.summary.shots === 0 && l.s.alarmActive && l.s.violations === 1, l);
  await p.onFrame(); l = await look(p);
  check('finger on the frame: alarm off, armed, SAFE TO MOVE', !l.s.alarmActive && l.s.alarmSound === null && l.s.armed && l.sign === SAFE, l);
  await p.press(); l = await look(p);
  check('the next press is a normal Clean shot', l.s.shots === 1 && l.s.lastGrade === 'Clean' && !l.s.alarmActive, l);
  await p.openSettings(); await p.resume(); await p.press(); l = await look(p);
  check('after Resume from Settings: trigger first alarms again, no shot added', l.s.alarmActive && l.s.shots === 1 && l.s.violations === 2, l);
});

test('the stream stalls', { gravity: true }, async p => {  // WQ-062, D-151
  await p.start(); await p.onFrame(); await p.press(); await p.onFrame(); await p.wait(4000); await p.setDownrange(); let l = await look(p);
  check('with rotation data Set downrange works', l.s.refSet && l.s.dev180 < 1, l);
  await p.sensor('none'); await p.wait(1200); l = await look(p);
  check('stream stalled 1.2 s, finger on the frame: not SAFE TO MOVE, nothing green, the text says what it waits for', l.sign === DEMO && l.tone === 'hold' && l.strip === WHITE && l.info === 'Waiting for motion data.' && !l.s.motionBannerOpen, l);
  await p.press(); l = await look(p);
  check('a press during the stall is Not measured, not Clean', l.s.shots === 2 && l.s.lastGrade === 'Not measured' && l.s.info.word === 'Shot' && l.s.info.note === 'Not graded' && l.s.summary.clean === 1 && l.s.summary.unmeasured === 1 && l.s.summary.graded === 1, l);
  await p.sensor('ok'); await p.onFrame(); l = await look(p);
  check('recovery: SAFE TO MOVE again; the long gap cleared downrange', l.sign === SAFE && l.strip === GREEN && !l.s.refSet, l);
  await p.liftAll(); await p.finish(); const rows = await p.rows(at.summary.details), said = [await p.text(at.summary.verdict), await p.text(at.summary.tip)];
  check('Finished grades the measured shot only and says why, and Details count the other one', said.join('|') === '1 of 1 clean|One shot is not graded: no motion data.' && rows.of('Not graded, no motion data') === '1' && rows.of('Clean') === '1 (100%)', [rows, said]);
});

test('the stream stops in a 180 alarm', { gravity: true }, async p => {
  await p.start(); await p.onFrame(); await p.setDownrange(); await p.swing(150, s => s.alarmReason === '180'); const was = await p.st();
  await p.sensor('none'); await p.wait(1300); const l = await look(p);
  check('after 1 s downrange is lost and the alarm ends with the finger on the frame', was.alarmReason === '180' && was.onRest && !l.s.refSet && !l.s.alarmActive && l.s.alarmSound === null && l.sign === DEMO, [was, l]);
});

test('a phone with no gyroscope', { motion: 'null' }, async p => {
  await p.start(); await p.onFrame(); let l = await look(p);
  check('null rates with live gravity, right after Start: not SAFE TO MOVE', l.s.armed && l.sign === DEMO && l.tone !== 'safe', l);
  await p.liftAll(); await p.wait(2300); l = await look(p);
  check('2 s after Start the page names the missing rotation data', l.s.motionPaused && l.help && l.title === 'No rotation data' && /^Use another phone/.test(l.steps) && /gyroscope/.test(l.steps) && !/Allow/.test(l.steps), l);
  await p.resume(); await p.onFrame(); l = await look(p);
  check('after Go on without alarms: DEMO: NO ALARMS on the frame, command and strip not green; the help stays closed', l.sign === DEMO && l.tone === 'hold' && l.info === 'The alarm cannot sound.' && l.strip === WHITE && !l.help, l);
  check('there is no Set downrange, but the way to the help', !l.s.refSet && l.fixBtn && !l.setBtn, l);
  await p.press(); l = await look(p);
  check('a press is Not measured', l.s.lastGrade === 'Not measured' && l.s.summary.clean === 0, l);
  await p.sensor('ok'); await p.onFrame(); l = await look(p);
  check('rates arrive: no demo, SAFE TO MOVE, strip green', l.sign === SAFE && l.strip === GREEN && !l.s.motionBannerOpen, l);
});

test('laptop demo', { motion: 'none' }, async p => {        // Chrome without a sensor sends one all-null event; mouse only
  const mouse = p.page.mouse;
  await p.start(); await p.page.evaluate(() => __sim.send('allnull')); await p.wait(2300); let l = await look(p);
  check('a single all-null event is no data: the help opens, and sends a computer to a phone', l.s.motionPaused && !l.s.motionSeen && l.title === 'No motion data' && /^Open the trainer on a phone/.test(l.steps), l);
  await p.resume(); await mouse.move(FRAME[0], FRAME[1]); await mouse.down(); await p.wait(150); l = await look(p);
  check('mouse on the frame arms, DEMO: NO ALARMS', l.s.armed && l.s.onRest && l.sign === DEMO, l);
  await mouse.up(); await p.wait(150); await mouse.move(TRIGGER[0], TRIGGER[1]); await mouse.down(); await p.wait(80); l = await look(p);
  check('the commands go on in the demo, and the button still names the missing data', l.sign === 'PRESS STRAIGHT BACK' && l.fixBtn, l);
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
  check('a spec-order phone under Auto: the trainer shows the axis notice', l.s.axisMismatch === 'spec' && /^The 180 rule may miss a turn/.test(l.info), l);
  await p.openAdvanced('sensors');
  check('Advanced shows it at the axis mapping, which stays on Auto', await p.shown(at.advanced.axisNotice) && await p.chosen(at.advanced.axisMode) === 'auto');
});

// ---- The steps for each phone (WQ-076). The user agent chooses the words only (D-142, D-175). ----
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1';
const answers = a => `DeviceMotionEvent.requestPermission = () => Promise.resolve('${a}');`, ICON = 'Object.defineProperty(navigator, "standalone", { value: true });';
const refused = async p => { await p.start(50); return look(p); };

test('refused on an iPhone', { motion: 'none', userAgent: IPHONE, init: answers('denied') }, async p => {
  let l = await refused(p);
  check('the steps show at once, not after 2 s', l.help && l.s.running && l.s.paused && l.title === 'Motion access is off' && l.sub === WITHOUT && l.buttons === 'demo', l);
  check('they close Safari, because a new tab does not ask again; then Start and Allow', /^Close Safari completely.*swipe Safari up\. \| Open the link or scan the QR code again\. \| Tap Start, then tap Allow\.$/.test(l.steps) && await p.shown(at.motion.message), l.steps);
  await p.tap(at.motion.back); l = await look(p); check('Back leads to the start screen', l.s.screen === 'start' && !l.s.running, l);
  l = await refused(p); check('Start again: the steps again', l.help && l.title === 'Motion access is off', l);
  await p.tap(at.motion.demo); await p.onFrame(); l = await look(p);
  check('Go on without alarms: DEMO: NO ALARMS at once, never green, and the way to the steps', l.sign === DEMO && l.tone === 'hold' && l.strip === WHITE && l.fixBtn && !l.help, l);
  await p.wait(8000); check('and the steps do not come back by themselves', !(await look(p)).help);
  await p.liftAll(); await p.pause(); await p.tap(at.pause.fix); l = await look(p); check('Pause leads to the steps', l.help, l);
  await p.tap(at.motion.back); check('... and Back to Pause', (await p.st()).screen === 'pause'); await p.tap(at.pause.fix);
  await p.sensor('ok'); await p.wait(100); l = await look(p); check('data arrives: the page notices it', l.title === 'Motion data is here' && l.buttons === 'train' && !(await p.shown(at.motion.message)), l);
  await p.tap(at.motion.train); await p.onFrame(); l = await look(p); check('Train: SAFE TO MOVE, green', l.sign === SAFE && l.strip === GREEN && !l.fixBtn, l);
});
test('allowed after a refusal', { motion: 'none', userAgent: IPHONE, init: answers('denied') }, async p => {
  await refused(p); await p.tap(at.motion.back); await p.sensor('ok'); await p.page.evaluate(answers('granted')); await p.start(300); await p.onFrame(); const l = await look(p);
  check('the next Start with Allow trains as usual', l.s.screen === 'trainer' && l.sign === SAFE && !l.s.motionBannerOpen, l);
});
test('refused, upright, with a recording asked for', { motion: 'none', portrait: true, userAgent: IPHONE, init: answers('denied') }, async p => {
  let l = await refused(p); check('the steps come before the rotate page', l.help, l); await p.wait(4000); check('and stay', (await look(p)).help);
  await p.tap(at.motion.demo); check('Go on without alarms, upright: the rotate page', (await p.st()).screen === 'rotate'); await p.tap(at.rotate.back);
  await p.openAdvanced('recording'); await p.page.click(at.advanced.record); await p.started(); await p.wait(100); l = await look(p);
  check('Start recording: the steps, and nothing records', l.help && !l.s.recording, l);
});
test('an iPhone icon', { motion: 'none', userAgent: IPHONE, init: answers('denied') + ICON }, async p => {
  const l = await refused(p); check('there is no tab: close the app, open it from its icon', /^Close this app completely.*\| Open it again from its icon\. \| Tap Start, then tap Allow\.$/.test(l.steps) && !/Safari|QR/.test(l.steps), l.steps);
});
test('blocked on Android', { motion: 'none', userAgent: ANDROID, init: answers('denied') }, async p => {
  let l = await refused(p);
  check('the menu of the browser, Site controls, Permissions, Motion sensors; then Reload', l.title === 'Motion access is off' && /⋮.*Site controls.*Permissions.*Motion sensors.*Reload here, then Start/.test(l.steps) && /GrapheneOS/.test(l.steps) && !/Safari|https/.test(l.steps) && l.buttons === 'demo,reload' && !(await p.shown(at.motion.message)), l);
  await Promise.all([p.page.waitForEvent('load'), p.page.click(at.motion.reload)]); await p.wait(100);
  check('Reload loads the page: the start screen', (await p.st()).screen === 'start');
});
test('Android without an answer, in full screen', { motion: 'none', userAgent: ANDROID, fullscreen: true }, async p => {
  const full = () => p.page.evaluate(() => !!document.fullscreenElement);
  await p.start(500); const was = await full(); await p.wait(2000); for (let i = 0; i < 100 && await full(); i++) await p.page.waitForTimeout(30);
  const l = await look(p); check('2 s after Start: the steps, and full screen ends, because they need the menu of the browser', was && l.help && l.title === 'No motion data' && !(await full()), [was, l]);
});
test('Back from the steps to the trainer, on Android', { motion: 'none', userAgent: ANDROID, fullscreen: true }, async p => {
  const full = async want => { for (let i = 0; i < 100; i++) { if (await p.page.evaluate(() => !!document.fullscreenElement) === want) return true; await p.page.waitForTimeout(30); } return false; };
  await p.start(2500); await full(false); await p.tap(at.motion.demo); const demo = await full(true); await p.wait(1200);
  await p.tap(at.trainer.motionFix); const steps = await full(false) && (await p.st()).screen; await p.tap(at.motion.back);
  check('the steps end full screen, and Back asks for it again', demo && steps === 'motion' && await full(true) && (await p.st()).screen === 'trainer', [demo, steps, await p.st()]);
});
test('refused on Android: no full screen', { motion: 'none', userAgent: ANDROID, fullscreen: true, init: answers('denied') + 'window.asked = 0; const rf = Element.prototype.requestFullscreen; Element.prototype.requestFullscreen = function (o) { window.asked++; return rf.call(this, o); };' }, async p => {
  const l = await refused(p), asked = () => p.page.evaluate(() => window.asked), n = await asked(); await p.tap(at.motion.demo);
  check('the steps need the menu of the browser, so Start does not ask for it; the trainer does', l.help && n === 0 && await asked() === 1, [n, await asked()]);
});
test('an Android icon', { motion: 'none', userAgent: ANDROID, init: answers('denied') + 'const mm = window.matchMedia.bind(window); window.matchMedia = q => (/display-mode/.test(q) ? { matches: true } : mm(q));' }, async p => {
  const l = await refused(p); check('there is no menu: the way through Chrome', /^Open Chrome\. Tap ⋮, then Settings\. \| Tap Site settings, then Motion sensors/.test(l.steps) && l.buttons === 'demo,reload', l);
});
test('no https', { motion: 'none', userAgent: ANDROID, init: 'Object.defineProperty(window, "isSecureContext", { value: false });' }, async p => {
  await p.start(2500); const l = await look(p); check('the address comes first', /start with https/.test(l.steps) && l.buttons === 'demo', l);
});

// The question of the iPhone stays open until the student answers.
const question = 'DeviceMotionEvent.requestPermission = () => new Promise(ok => { window.answer = ok; });';
// The rule of WebKit for the wake lock: only within 5 s of a tap, or after an earlier grant on the same page.
const wakeRule = () => {
  let tapT = -Infinity, granted = false; const asked = window.asked = []; window.locks = [];
  addEventListener('click', () => { tapT = performance.now(); }, true);
  Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => {
    if (!granted && performance.now() - tapT > 5000) { asked.push('refused'); throw new DOMException('', 'NotAllowedError'); }
    granted = true; asked.push('granted'); const lock = { released: false }; window.locks.push(lock); return lock;
  } } });
};
test('the screen stays on after a slow answer to the question', { init: `${question} (${wakeRule})();` }, async p => {
  const asked = () => p.page.evaluate(() => window.asked.join()), answer = () => p.page.evaluate(() => window.answer('granted'));
  await p.tap(at.start.go, 6000); check('the wake lock is requested in the tap on Start, before the answer', await asked() === 'granted', await asked());
  await answer(); await p.started(); await p.wait(100); check('a lock that is held is not requested again', (await p.st()).running && await asked() === 'granted', await asked());
  await p.page.evaluate(() => { window.locks[0].released = true; document.dispatchEvent(new Event('visibilitychange')); }); await p.wait(50);
  check('the phone has released it: the page asks again when it returns', await asked() === 'granted,granted', await asked());
});
test('while the phone asks', { motion: 'none', userAgent: IPHONE, init: question }, async p => {
  const open = async () => { await p.ready(); await p.click(at.start.go); await p.wait(400); return look(p); }, answer = async a => { await p.page.evaluate(a => window.answer(a), a); await p.page.waitForTimeout(50); await p.wait(100); return look(p); };
  let l = await open(); check('the page behind the question says Tap Allow', l.help && !l.s.running && l.title === 'Tap Allow' && /Tap Allow/.test(l.steps) && l.buttons === '' && await p.shown(at.motion.message), l);
  await p.tap(at.motion.back); l = await answer('granted'); check('Back: the answer that comes later starts nothing', l.s.screen === 'start' && !l.s.running, l);
  await open(); l = await answer('denied'); check('refused: the steps', l.title === 'Motion access is off', l); await p.tap(at.motion.back);
  await p.sensor('ok'); await open(); l = await answer('granted'); check('allowed: the trainer', l.s.screen === 'trainer' && l.s.running, l);
});

// ---- Does it fit? Every kind of steps at every size. ----
const { audit, SIZES } = require('../lib/audit.js');
const KINDS = { iphone: [IPHONE, answers('denied')], 'iphone-icon': [IPHONE, answers('denied') + ICON], 'iphone-asks': [IPHONE, question], android: [ANDROID, answers('denied')],
  'android-icon': [ANDROID, answers('denied') + 'const mm = window.matchMedia.bind(window); window.matchMedia = q => (/display-mode/.test(q) ? { matches: true } : mm(q));'], other: [undefined, answers('denied')] };
const PICTURES = ['iphone', 'iphone-asks', 'android', 'android-ready'];
for (const [kind, [userAgent, init]] of Object.entries(KINDS)) test(`fits: ${kind}`, { motion: 'none', userAgent, init }, async p => {
  for (const size of SIZES) for (const hand of ['right', 'left']) {
    await p.turnPhone(size.size); await size.insets(p); if (!size.name.startsWith('667')) await p.wait(20); else await (await p.ctx.newCDPSession(p.page)).send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
    await p.page.click(hand === 'left' ? at.start.left : at.start.right); await p.wait(600);
    await p.page.click(at.start.go); if (kind !== 'iphone-asks') await p.started(); await p.wait(400);
    const see = async name => {
      const bad = await audit(p, at.motion.ov); check(`${name}, ${size.name}, ${hand}: nothing is cut off, too small or under the notch, and nothing scrolls`, bad.length === 0, bad);
      const shot = PICTURES.includes(name) && (hand === 'right' ? size.name !== '892x360' || name === 'android' : size.name === '852x340' && name === 'iphone');
      if (shot) await p.shoot('wq-076', `motion-${name}-${size.name}-${hand}`);
    };
    await see(kind);
    if (kind === 'android') { await p.sensor('ok'); await p.wait(100); await see('android-ready'); await p.sensor('none'); await p.wait(1200); }
    if (kind === 'other') { await p.sensor('null'); await p.wait(100); await see('no-gyroscope'); await p.sensor('none'); }
    await p.tap(at.motion.back);
  }
});
