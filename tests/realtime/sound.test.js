// Sound when the phone stops the audio context (a call, the lock screen): nothing is scheduled while it is stopped, TAP FOR
// SOUND shows, and a tap brings the sound back with no burst (WQ-059). Web Audio has its own clock, so this runs in real time.
const { test, check, at } = require('../lib/page.js');
const { FRAME } = require('../lib/geometry.js');
const SLIDE = [FRAME[0], 20];                             // on the slide: no zone, no button

// Counts the started sources and measures the output level.
const init = () => {
  const A = window.__audio = { ctx: null, starts: 0, tap: null, refuse: false }, Real = window.AudioContext;
  window.AudioContext = class extends Real { constructor(...a) { super(...a); A.ctx = this; } };
  const start = AudioScheduledSourceNode.prototype.start, resume = AudioContext.prototype.resume, connect = AudioNode.prototype.connect;
  AudioScheduledSourceNode.prototype.start = function (...a) { A.starts++; return start.apply(this, a); };
  window.AudioContext.prototype.resume = function () { return A.refuse ? Promise.reject(new DOMException('refused', 'NotAllowedError')) : resume.call(this); };
  AudioNode.prototype.connect = function (d, ...a) {
    if (d instanceof AudioDestinationNode && !(this instanceof AudioScheduledSourceNode)) { A.tap = d.context.createAnalyser(); A.tap.fftSize = 32768; connect.call(this, A.tap); }
    return connect.call(this, d, ...a);
  };
  A.peak = () => { const b = new Float32Array(A.tap.fftSize); A.tap.getFloatTimeDomainData(b); return b.reduce((m, x) => Math.max(m, Math.abs(x)), 0); };
};

test('the audio context stops', { real: true, init }, async p => {
  const look = async () => ({ s: await p.st(), ...await p.page.evaluate(() => ({ ctx: __audio.ctx.state, starts: __audio.starts })), sign: await p.text(at.trainer.command), strip: await p.page.$eval(at.trainer.frame, e => e.className) });
  const suspend = () => p.page.evaluate(() => __audio.ctx.suspend()), peak = () => p.page.evaluate(() => __audio.peak());
  const until = (f, arg) => p.page.waitForFunction(f, arg, { polling: 20, timeout: 5000 }).catch(() => {});      // then the check itself decides
  await p.start(700); let q = await look();
  check('after Start the sound runs and there is no notice', q.ctx === 'running' && q.sign === 'FINGER ON THE FRAME' && !q.s.soundOff, q);
  await p.onFrame(); await p.wait(400); q = await look(); check('SAFE TO MOVE on the frame', q.sign === 'SAFE TO MOVE' && / on$/.test(q.strip), q);
  await suspend(); await until(() => document.querySelector('#commandText').textContent === 'TAP FOR SOUND'); const early = await p.st(); q = await look();
  check('context suspended while training: TAP FOR SOUND in place of the green command, before the 0.5 s are over', q.ctx === 'suspended' && q.sign === 'TAP FOR SOUND' && !early.soundOff && early.tone === 'hold', [early.soundOff, q]);
  await until(() => window.__tdt().soundOff); await p.wait(100); q = await look();
  check('it stays, and the strip is not green', q.sign === 'TAP FOR SOUND' && q.s.soundOff && / on demo$/.test(q.strip), q);
  await p.page.evaluate(() => { __audio.refuse = true; }); await p.liftAll(); await p.wait(400); q = await look();     // the lift is a tap for the page
  check('a refused resume leaves the notice up', q.ctx === 'suspended' && q.sign === 'TAP FOR SOUND', q);
  const n = q.starts;
  await p.page.evaluate(() => __sim.set({ alpha: 80, alternate: true })); await until(() => window.__tdt().alarmActive); await p.wait(100); q = await look();
  check('finger off, phone moving, context stopped: the alarm is active and no source is started', q.s.alarmActive && q.s.alarmSound === null && q.starts === n && /^No sound/.test(await p.text(at.trainer.info)), q);
  await p.touch('touchStart', [FRAME]); await until(() => window.__tdt().onRest); await p.wait(100); const ok = await p.st();
  await p.liftAll(); await until(() => window.__tdt().alarmActive); await p.wait(100); q = await look();
  check('back on the frame (OK tone) and a second alarm with the context stopped schedule nothing', ok.onRest && !ok.alarmActive && q.s.alarmActive && q.s.violations === 2 && q.starts === n, [ok, q]);

  await p.page.evaluate(() => { __audio.refuse = false; __sim.set({ alpha: 0, alternate: false }); });
  await p.touch('touchStart', [[...SLIDE, 5]]); await p.liftAll(); await until(() => window.__tdt().alarmSound); await p.wait(500); q = await look(); const level = await peak();
  check('a tap on the slide brings the sound back: notice gone, the alarm sounds, started once (two oscillators)', q.ctx === 'running' && !q.s.soundOff && q.s.alarmActive && q.s.alarmSound === 'move' && q.starts === n + 2, [n, q]);
  check("no burst: the output peak is the alarm's own level", level > 0.05 && level < 0.6, level);
  await suspend(); await p.wait(100); await p.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await until(() => __audio.ctx.state === 'running' && window.__tdt().alarmSound); await p.wait(100); q = await look();
  check('a return to the page (visibilitychange) also resumes; the alarm starts afresh', q.ctx === 'running' && q.s.alarmSound === 'move' && q.starts === n + 4 && !q.s.soundOff, [n, q]);
  await p.touch('touchStart', [FRAME]); await until(() => !window.__tdt().alarmActive); await p.wait(500); q = await look();
  check('finger on the frame ends it: alarm off, OK tone (two sources), no burst', !q.s.alarmActive && q.s.alarmSound === null && q.starts === n + 6 && await peak() < 0.6, [n, q]);
  await suspend(); await p.page.mouse.click(...SLIDE); await until(() => __audio.ctx.state === 'running');
  check('a mouse click resumes too', (await look()).ctx === 'running');
});
