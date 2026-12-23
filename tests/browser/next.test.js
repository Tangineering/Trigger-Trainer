// Next student (docs/spec/page.md, D-180): 3 taps from the trainer, what is cleared and what is kept, the volume, a recording.
const { test, check, at } = require('../lib/page.js');
const { audit, SIZES } = require('../lib/audit.js');
const TDT = require('../../engine.js');
const lh = p => p.page.$eval(at.trainer.stage, e => e.classList.contains('lh'));
const stored = async p => JSON.parse(await p.stored('tdt.settings.v2') || '{}');
const noShare = () => { navigator.canShare = undefined; };
// Taps a hand. The answer of the phone and full screen come in real time.
const hand = async (p, which = 'right') => { await p.click(at.next[which]); await p.started(); await p.wait(100); };

test('what is cleared and what is kept', { drill: 'bill', settings: { moveDps: 30, volume: 0.6 } }, async p => {
  await p.start(); await p.setDownrange(); await p.onFrame(1); await p.live(); await p.offFrame(30); await p.wobble(80); await p.presses(6); await p.onFrame(); await p.offFrame(5);
  await p.restart(); await p.wait(3000); const was = await p.st();
  check('the last student has shots, alarms, a drill result and downrange', was.shots === 6 && was.violations > 0 && was.drillRuns === 1 && was.refSet, was);
  let taps = 0; for (const b of [at.trainer.pause, at.pause.next]) { await p.tap(b, 550); taps++; } let s = await p.st();
  check('the page asks for the hand; nothing is cleared yet', s.screen === 'next' && s.running && s.shots === 6 && s.refSet, s);
  check('it names the drill and what goes', await p.text(at.next.text) === 'Tap a hand to start Bill Drill. The last student’s shots and downrange are cleared.' && !(await p.shown(at.next.sound)) && !(await p.shown(at.next.rec)), await p.text(at.next.text));
  await hand(p, 'left'); taps++; s = await p.st();
  check('three taps from the trainer: a new run of the same drill', taps === 3 && s.screen === 'trainer' && s.running && !s.paused && s.drill.id === 'bill' && s.drill.phase === 'standby', s);
  check('cleared: shots, alarms, drill results, downrange', s.shots === 0 && s.summary.shots === 0 && s.violations === 0 && s.drillRuns === 0 && !s.refSet && s.lastGrade === null, s);
  check('the hand is set and stored; the trainer is mirrored', await lh(p) && (await stored(p)).hand === 'left');
  const kept = await stored(p); check('kept: the drill, the volume and the other settings', kept.volume === 0.6 && kept.moveDps === 30 && await p.stored('tdt.drill') === 'bill', kept);
  await p.finish(); const t = (await p.rows(at.summary.details)).of('Time');
  check('Finished starts from zero: no alarm, a new time', (await p.page.$$(at.summary.alarms)).length === 0 && await p.text(at.summary.verdict) === 'No shots yet' && t === '0:00', t);
});

test('Back clears nothing', async p => {
  await p.start(); await p.setDownrange(); await p.onFrame(); await p.press(); await p.liftAll(); await p.pause(); await p.tap(at.pause.next); await p.tap(at.next.back);
  let s = await p.st(); check('it leads to Pause', s.screen === 'pause' && s.shots === 1 && s.refSet, s);
  await p.tap(at.pause.finish, 550); await p.tap(at.summary.next); await p.tap(at.next.back); s = await p.st();
  check('and to Finished, when it was opened there', s.screen === 'summary' && s.shots === 1 && s.refSet, s);
});

test('a double tap on Next student', async p => {
  await p.start(); await p.onFrame(); await p.press(); await p.liftAll(); await p.pause(); await p.tap(at.pause.next, 100);
  await p.tap(at.next.left); let s = await p.st(); check('the second tap does not choose a hand', s.screen === 'next' && s.shots === 1 && !(await stored(p)).hand, s);
  await p.wait(500); await hand(p, 'left'); s = await p.st(); check('a later one does', s.screen === 'trainer' && s.shots === 0 && await lh(p), s);
});

test('the volume is 0', { settings: { volume: 0 } }, async p => {
  await p.start(); await p.pause(); await p.tap(at.pause.next, 550);
  check('the page says so', await p.shown(at.next.sound) && await p.text(at.next.sound) === 'The volume is 0: tap for sound', await p.text(at.next.sound));
  await hand(p); await p.onFrame(); check('a student who goes on sees no green', (await p.st()).tone !== 'safe' && /^DEMO: NO ALARMS .*volume is 0/.test(await p.sign()), await p.sign());
  await p.liftAll(); await p.pause(); await p.tap(at.pause.next, 550); await p.page.focus(at.next.sound); await p.page.keyboard.press('Enter'); await p.wait(100);
  check('the focus stays on the page when the button goes', await p.page.evaluate(ov => document.activeElement === document.querySelector(ov), at.next.ov));
  const gain = await p.page.evaluate(() => TT.Snd.master.gain.value);
  check('a tap sets the default volume, also in Settings', Math.abs(gain - TDT.DEFAULTS.volume) < 1e-6 && !('volume' in await stored(p)) && await p.value(at.slider('volume')) === TDT.DEFAULTS.volume && !(await p.shown(at.next.sound)), gain);
  await p.tap(at.next.right); check('the cards have moved: a second tap at once does nothing', (await p.st()).screen === 'next');
  await p.wait(500); await hand(p); await p.onFrame(); check('then SAFE TO MOVE shows', /^SAFE TO MOVE/.test(await p.sign()), await p.sign());
});

test('a recording', { gravity: true, drill: 'bill', init: noShare }, async p => {
  await p.startRecording('drill-bill'); await p.onFrame(1); await p.live(); await p.presses(2); await p.liftAll();
  await p.page.keyboard.press('Escape'); await p.wait(50); await p.tap(at.pause.next, 550);
  check('the page says that a recording is not saved; it still runs', await p.text(at.next.rec) === 'A recording is not saved. It stays in Settings, Advanced.' && await p.shown(at.next.rec) && (await p.st()).recording);
  await hand(p); check('it ends with the last student', !(await p.st()).recording && !(await p.shown(at.trainer.rec)) && await p.shown(at.trainer.pause));
  await p.openAdvanced('recording'); check('Advanced gives the reason and offer it', /ended when the next student started/.test(await p.text(at.advanced.recInfo)) && await p.shown(at.advanced.save), await p.text(at.advanced.recInfo));
  await p.tap(at.advanced.done); await p.tap(at.settings.done); await p.tap(at.pause.next, 550); check('the student after that is told too', await p.shown(at.next.rec));
  await hand(p); await p.openAdvanced('recording'); const { json: rec } = await p.download(() => p.page.click(at.advanced.save)), res = TDT.replay(rec);
  check('it holds the last student only, with the cancelled run, and replays to identical events', rec.observed.filter(o => o[1] === 'shot').length === 2 && rec.log.filter(r => r[0] === 'r').length === 1 && rec.log.some(r => r[0] === 'x') && JSON.stringify(rec.observed) === JSON.stringify(res.packed), rec.observed);
  check('... which the page says on Advanced', /Downloaded/.test(await p.text(at.advanced.recInfo)));
  await p.tap(at.advanced.done); await p.tap(at.settings.done); await p.tap(at.pause.next); check('after it is saved the page says nothing', !(await p.shown(at.next.rec)));
  await p.ready().then(() => hand(p)); check('nor does the trainer of the next student speak of that file', await p.sign() === 'FINGER ON THE FRAME | Point at the targets, then tap:', await p.sign());
  await p.startRecording('drill-bill'); await p.wait(300); await p.page.keyboard.press('Escape'); await p.wait(50); await p.tap(at.pause.next, 550); await p.ready().then(() => hand(p)); await p.pause(); await p.tap(at.pause.next, 550); check('a second recording that is not saved is said again', await p.shown(at.next.rec));
});

test('a share that is cancelled', { init: () => { navigator.canShare = () => true; navigator.share = () => (window.__shared ? Promise.resolve() : Promise.reject(new DOMException('no', 'AbortError'))); } }, async p => {
  await p.startRecording('free'); await p.tap(at.trainer.rec); await p.tap(at.advanced.done); if (await p.shown(at.trainer.pause)) await p.pause();
  await p.tap(at.pause.next); check('is not saved', await p.shown(at.next.rec)); await p.tap(at.next.back); await p.openAdvanced('recording');
  await p.page.evaluate(() => { window.__shared = true; }); await p.tap(at.advanced.save); await p.tap(at.advanced.done); await p.tap(at.settings.done); await p.tap(at.pause.next);
  check('a share that ends well is', !(await p.shown(at.next.rec)));
});

test('motion data', async p => {
  await p.start(); await p.wait(6000); await p.pause(); await p.nextStudent(); await p.wait(500);
  check('the steps do not flash up while the data arrives', (await p.st()).screen === 'trainer', (await p.st()).screen);
  await p.pause(); await p.sensor('none'); await p.nextStudent(); await p.wait(1500);
  check('also when the sensor starts late', (await p.st()).screen === 'trainer', (await p.st()).screen); await p.sensor('ok'); await p.wait(300);
  await p.sensor('none'); await p.wait(5500); await p.tap(at.motion.demo); await p.wait(3000); check('the last student went on without alarms', (await p.st()).screen === 'trainer');
  await p.pause(); await p.nextStudent(); await p.wait(3000); check('the next student gets the steps', (await p.st()).screen === 'motion', (await p.st()).screen);
});

test('motion access that is refused', { init: () => { window.__answer = 'granted'; DeviceMotionEvent.requestPermission = () => Promise.resolve(window.__answer); } }, async p => {
  await p.start(); await p.onFrame(); await p.press(); await p.liftAll(); await p.page.evaluate(() => { window.__answer = 'denied'; }); await p.pause(); await p.sensor('none'); await p.wait(1500); await p.tap(at.pause.next, 550); await hand(p);
  check('the steps show', (await p.st()).screen === 'motion' && await p.text(at.motion.title) === 'Motion access is off'); await p.tap(at.motion.back);
  const s = await p.st(); check('Back leads to the start screen, and the last student is cleared', s.screen === 'start' && s.shots === 0 && !s.running, s);
});

test('upright', { drill: 'bill' }, async p => {
  await p.start(); await p.pause(); await p.turnPhone('portrait'); await p.nextStudent('left');
  check('it asks at once to turn the phone', (await p.st()).screen === 'rotate'); await p.turnPhone('landscape'); await p.wait(100);
  check('then the drill waits for the finger', (await p.st()).screen === 'trainer' && await lh(p));
});

for (const size of SIZES) for (const hand of ['right', 'left']) test(`fits ${size.name}, ${hand} hand`, { size: size.size, settings: { hand }, drill: 'transitions', init: noShare }, async p => {
  await size.insets(p); const wide = size.size[0] > size.size[1], shot = hand === 'right' || size.name === '852x340';
  if (!wide) await p.turnPhone([700, 390]);
  const see = async name => {
    const bad = await audit(p, at.next.ov); check(`${name}: nothing is cut off, too small or under the notch, and nothing scrolls`, bad.length === 0, bad);
    const [l, r] = await Promise.all([at.next.left, at.next.right].map(x => p.page.$eval(x, e => { const c = e.getBoundingClientRect(), v = e.querySelector('svg').getBoundingClientRect(); return { x: c.left, y: c.top, pic: v.height, inside: v.top >= c.top && v.bottom <= c.bottom }; })));
    check(`${name}: Left hand is ${wide ? 'on the left' : 'above'}, and each card shows its picture`, (wide ? l.x < r.x : l.y < r.y) && [l, r].every(c => c.inside && c.pic > 40), [l, r]);
    if (shot) await p.shoot('wq-078', `next-${name}-${size.name}-${hand}`);
  };
  const next = async () => { await p.pause(); if (!wide) await p.turnPhone(size.size); await p.tap(at.pause.next); };
  await p.start(); await next(); await see('plain'); await p.tap(at.next.back); await p.openAdvanced('recording');
  await p.setSlider('volume', 0); await p.startRecording('free'); if (!wide) await p.turnPhone([700, 390]);
  await p.page.keyboard.press('Escape'); await p.wait(50); if (!wide) await p.turnPhone(size.size); await p.tap(at.pause.next); await see('volume-0-recording');
});
