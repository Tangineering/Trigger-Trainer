// Pause (docs/spec/page.md): how many taps each way takes, what is kept, where Back leads, full screen, a recording across a pause.
const { test, check, at } = require('../lib/page.js');
const { audit, SIZES } = require('../lib/audit.js');
const TDT = require('../../engine.js');
const screen = async p => (await p.st()).screen;
const back = async p => { await p.page.keyboard.press('Escape'); await p.wait(50); return screen(p); };
// Counts the taps of a way through the screens.
async function taps(p, ...sels) { for (const sel of sels) await p.tap(sel); return sels.length; }
const shoot = async p => { await p.onFrame(); await p.press(); await p.liftAll(); };

test('tap counts', { drill: 'bill' }, async p => {
  await p.start(); await p.onFrame(1); await p.live(); await p.presses(2); await p.liftAll(); await p.setDownrange();
  let n = await taps(p, at.trainer.pause, at.pause.restart), s = await p.st();
  check('Restart is two taps from the trainer: a new run', n === 2 && s.screen === 'trainer' && !s.paused && s.drill.id === 'bill' && s.drill.phase === 'standby' && s.drill.shots === 0, s);
  check('... the shots of the session and downrange stay', s.shots === 2 && s.refSet, s);
  n = await taps(p, at.trainer.pause, at.pause.change, at.picker.run('box')); s = await p.st();
  check('another drill is three taps from the trainer', n === 3 && s.screen === 'trainer' && !s.paused && s.drill.id === 'box' && s.drill.phase === 'standby', s);
  check('... the shots of the session and downrange stay', s.shots === 2 && s.refSet, s);
  await p.change('freestyle'); s = await p.st();
  check('from a timed drill to Freestyle: no drill, the shots stay', s.drill === null && s.shots === 2 && s.refSet, s);
  await p.onFrame(3); check('... and SAFE TO MOVE shows', /^SAFE TO MOVE/.test(await p.sign()), await p.sign());
});

test('Freestyle', async p => {
  await p.start(); await p.setDownrange(); await shoot(p); await p.pause();
  check('the title names the drill and the shots', await p.text(at.pause.info) === '1 Freestyle, 1 shot', await p.text(at.pause.info));
  check('the engine is paused; there is Resume', (await p.st()).paused && await p.shown(at.pause.resume));
  await p.tap(at.pause.resume); let s = await p.st();
  check('Resume goes on with the shots and downrange', s.screen === 'trainer' && !s.paused && s.shots === 1 && s.refSet, s);
  await p.pause(); await p.tap(at.pause.restart); s = await p.st();
  check('Restart sets the shots to 0 and keeps downrange', s.screen === 'trainer' && s.shots === 0 && s.refSet, s);
  await p.finish(); s = await p.st(); check('Finish shows the summary', s.summaryOpen && s.running, s);
  await p.tap(at.summary.back); check('Keep training goes back to the trainer', await screen(p) === 'trainer');
});

test('the time of the summary', async p => {
  const time = async () => { await p.finish(); return (await p.text(at.summary.rows)).match(/^\s*Time(\d+:\d\d)/)[1]; };
  await p.start(); await p.wait(8000); await p.pause(); await p.tap(at.pause.restart); await p.wait(3000);
  let t = await time(); check('Restart in Freestyle starts it again', t === '0:03', t); await p.tap(at.summary.back); await p.wait(5000);
  await p.pause(); await p.tap(at.pause.next); await p.wait(4000); await p.start(); await p.wait(2000);
  t = await time(); check('Next student too, and the start screen does not count', t === '0:02', t);
});

test('the title after Settings', async p => {
  await p.start(); await shoot(p); await p.openSettings(); await p.press1('#resetStats'); await p.tap(at.settings.done);
  check('Reset stats: no shots', await p.text(at.pause.info) === '1 Freestyle, 0 shots', await p.text(at.pause.info));
  await p.tap(at.pause.settings); await p.startRecording('free'); await back(p); const was = await p.text(at.pause.info); await p.tap(at.pause.settings); await p.tap(at.settings.done);
  check('Settings ends the recording: the title no longer names it', /recording/.test(was) && !(await p.st()).recording && await p.text(at.pause.info) === '1 Freestyle, 0 shots', [was, await p.text(at.pause.info)]);
});

test('timed drill', { drill: 'lowready' }, async p => {
  await p.start(); await p.pause();
  check('the title counts zero shots; a run cannot be resumed, so there is no Resume', await p.text(at.pause.info) === '2 Low Ready, 0 shots' && !(await p.shown(at.pause.resume)), await p.text(at.pause.info));
});

test('Next student', { drill: 'bill', settings: { hand: 'left' } }, async p => {
  await p.start(); await p.setDownrange(); await p.pause(); await p.tap(at.pause.next); let s = await p.st();
  check('it leads to the start screen and stops the trainer', s.screen === 'start' && !s.running, s);
  await p.start(); s = await p.st();
  check('the next session has no shots and no downrange; the drill and the hand stay', s.shots === 0 && !s.refSet && s.drill.id === 'bill' && await p.page.$eval(at.trainer.stage, e => e.classList.contains('lh')), s);
});

test('Back at each level', async p => {
  await p.start(); const way = [];
  way.push(await back(p)); await p.tap(at.pause.change); await p.tap(at.picker.how('box')); way.push(await back(p), await back(p));
  await p.tap(at.pause.how); way.push(await back(p)); await p.tap(at.pause.settings); way.push(await back(p), await back(p));
  check('trainer to Pause; drill page to the list to Pause; How it works to Pause; Settings to Pause; Pause to the trainer', way.join() === 'pause,picker,pause,pause,pause,trainer', way);
  await p.openSettings(); await p.tap(at.settings.done); check('Done in Settings leads to Pause too', await screen(p) === 'pause');
  await p.tap(at.pause.how); for (let i = 0; i < 7; i++) await p.tap(at.tutorial.next);
  check('the last step of How it works says Done', await p.text(at.tutorial.next) === 'Done', await p.text(at.tutorial.next));
  await p.tap(at.tutorial.next); check('... and leads to Pause; the session goes on', await screen(p) === 'pause' && (await p.st()).running);
});

test('Back from the drill list on the results', { drill: 'bill' }, async p => {
  await p.start(); await p.onFrame(1); await p.live(); await p.presses(6); await p.onFrame(); await p.changeDrill();
  check('Change drill on the results opens the list, and Back returns to them', await screen(p) === 'picker' && await back(p) === 'results');
});

test('no motion data', { motion: 'none' }, async p => {
  await p.start(); await p.wait(5000); check('the trainer opens the steps by itself', await screen(p) === 'motion'); await p.tap(at.motion.back);
  check('Pause says that there is no motion data', await p.shown(at.pause.fix) && /No motion data/.test(await p.text(at.pause.fix)));
  await p.tap(at.pause.fix); check('... and a tap leads to the steps', await screen(p) === 'motion');
  check('Back returns to Pause', await back(p) === 'pause');
  await p.sensor('ok'); await p.wait(3000); check('when the data comes the button goes away', !(await p.shown(at.pause.fix)));
});

// The state that the page knows: fullscreenElement changes some moments before the event that tells the page about it.
const events = () => document.addEventListener('fullscreenchange', () => { window.__full = !!document.fullscreenElement; });
const full = p => p.page.evaluate(() => !!window.__full);
const isFull = async (p, want) => { for (let i = 0; i < 100; i++) { if (await full(p) === want) return true; await p.page.waitForTimeout(30); } return false; };   // the browser changes it in real time
const leave = async p => { await p.page.evaluate(() => document.exitFullscreen()); await isFull(p, false); await p.page.evaluate(() => __sim.realFrames(2)); await p.wait(50); };
test('full screen that ends at once', { fullscreen: true, init: events }, async p => {      // a browser that refuses it again and again
  await p.start(); const was = await isFull(p, true); await p.wait(150); await leave(p); await p.wait(300); const s = await p.st();
  check('the training goes on', was && s.screen === 'trainer' && !s.paused && !(await full(p)), [was, s.screen]);
});
test('full screen', { drill: 'bill', fullscreen: true, init: events }, async p => {
  await p.start(); check('Start asks for it', await isFull(p, true)); await p.wait(1200);
  await leave(p); let s = await p.st();
  check('leaving it during the training opens Pause', s.screen === 'pause' && s.paused, s);
  await p.page.keyboard.press('Escape'); check('a Back at the same moment does not close Pause', await screen(p) === 'pause');
  await p.tap(at.pause.restart); check('Restart asks for it again', await isFull(p, true) && await screen(p) === 'trainer');
  await p.wait(1200); await p.pause(); await leave(p); check('leaving it on Pause changes nothing', await screen(p) === 'pause' && !(await full(p)));
  await p.wait(500); await p.tap(at.pause.change); await p.tap(at.picker.run('freestyle')); check('a drill of the list asks for it', await isFull(p, true));
  await p.wait(1200); await leave(p); await p.wait(500); await p.tap(at.pause.resume); check('Resume asks for it', await isFull(p, true));
  await p.change('bill'); await p.onFrame(1); await p.live(); await p.presses(6); await p.onFrame(); await leave(p);
  check('the results stay when it ends', await screen(p) === 'results');
  await p.again(); check('Again asks for it', await isFull(p, true) && await screen(p) === 'trainer');
});

// Back opens Pause also while REC has the place of the Pause button. The recording goes on.
test('a recording across a pause', { gravity: true, drill: 'bill', init: () => { navigator.canShare = undefined; } }, async p => {
  await p.tap(at.start.settings); await p.startRecording('drill-bill'); await p.setDownrange();
  await p.onFrame(1); await p.live(); await p.presses(2); await p.liftAll(); check('Back opens Pause', await back(p) === 'pause');
  check('the title says that it records', await p.text(at.pause.info) === '4 Bill Drill, 2 shots, recording', await p.text(at.pause.info));
  await p.wobble(90, 20); await p.tap(at.pause.restart); let s = await p.st(); check('Restart keeps the recording', s.recording && s.drill.phase === 'standby', s);
  await p.onFrame(1); await p.live(); await p.presses(6); await p.onFrame(4); await p.again();
  const { json: rec } = await p.download(() => p.page.click(at.trainer.rec)), res = TDT.replay(rec);
  check('the recording replays to identical events', JSON.stringify(rec.observed) === JSON.stringify(res.packed), { live: rec.observed, replay: res.packed });
  check('it holds the cancelled run, the finished run and the shots of both', rec.observed.some(o => o[1] === 'drillCancel') && rec.observed.some(o => o[1] === 'drillEnd') && rec.observed.filter(o => o[1] === 'shot').length === 8, rec.observed);
});

test('a Freestyle recording across Resume and Restart', { gravity: true, init: () => { navigator.canShare = undefined; } }, async p => {
  await p.tap(at.start.settings); await p.startRecording('free'); await p.setDownrange(); await shoot(p); await back(p); await p.tap(at.pause.resume); await shoot(p); await back(p); await p.tap(at.pause.restart);
  await shoot(p); const s = await p.st(), { json: rec } = await p.download(() => p.page.click(at.trainer.rec)), res = TDT.replay(rec);
  check('it replays to identical events, also after the shots went back to 0', s.shots === 1 && rec.observed.filter(o => o[1] === 'shot').length === 3 && JSON.stringify(rec.observed) === JSON.stringify(res.packed), { live: rec.observed, replay: res.packed });
});

test('the 3-minute limit on Pause', { init: () => { navigator.canShare = undefined; } }, async p => {
  await p.tap(at.start.settings); await p.startRecording('free'); await back(p); await p.wait(181000); const s = await p.st();
  check('the recording ends and Pause stays', !s.recording && s.screen === 'pause', s);
  check('its title no longer says that it records', await p.text(at.pause.info) === '1 Freestyle, 0 shots', await p.text(at.pause.info));
});

test('Finish ends a recording and keeps it', async p => {
  await p.tap(at.start.settings); await p.startRecording('free'); await back(p); await p.tap(at.pause.finish); const s = await p.st();
  check('the summary shows, nothing records', s.summaryOpen && !s.recording, s);
  await p.tap(at.summary.back); await p.openSettings();
  check('Settings offer it', /ended when you tapped Finish/.test(await p.text(at.settings.recInfo)) && await p.shown(at.settings.save), await p.text(at.settings.recInfo));
});

for (const size of SIZES) for (const hand of ['right', 'left']) test(`fits ${size.name}, ${hand} hand`, { size: size.size, settings: { hand }, motion: 'none' }, async p => {
  await size.insets(p); const wide = size.size[0] > size.size[1], shot = size.shot && (hand === 'right' || size.shot === 'both');
  if (!wide) await p.turnPhone([700, 390]);
  await p.start(); await p.pause(); if (!wide) await p.turnPhone(size.size);
  const see = async (name, sels) => {
    const bad = await audit(p, at.pause.ov); check(`${name}: nothing is cut off, too small or under the notch, and nothing scrolls`, bad.length === 0, bad);
    const b = await p.page.$eval(sels, e => { const r = e.getBoundingClientRect(); return (r.left + r.right) / 2 / innerWidth; });
    if (wide) check(`${name}: the green button is at the muzzle, on the side of the support hand`, hand === 'right' ? b > .6 : b < .4, b);
    if (shot) await p.shoot('wq-074', `pause-${name}-${size.name}-${hand}`);
  };
  await see('freestyle', at.pause.resume);
  if (wide) { await p.wait(6000); check('with no motion data the amber button shows', await p.shown(at.pause.fix)); await see('no-motion', at.pause.resume); }    // the page does not look for data while it is upright
  await p.sensor('ok'); await p.tap(at.pause.change); await p.tap(at.picker.run('bill')); await p.wait(3500);
  if (!wide) await p.turnPhone([700, 390]);
  await p.wait(100); await p.pause(); if (!wide) await p.turnPhone(size.size); await see('timed', at.pause.restart);
});
