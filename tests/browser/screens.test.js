// The screen table (js/router.js, WQ-071): which screen shows, when the engine runs, where Back leads, the focus.
const { test, check, at } = require('../lib/page.js');

// The way to each screen from a fresh page, and the screen that Back gives there.
const WAYS = {
  start: [async () => {}, 'start'],
  about: [p => p.tap(at.start.about), 'start'],
  picker: [p => p.openPicker(), 'start'],
  tutorial: [p => p.tap(at.start.how), 'start'],
  'settings before Start': [p => p.tap(at.start.settings), 'start'],
  drill: [async p => { await p.openPicker(); await p.tap(at.picker.how('box')); }, 'picker'],
  trainer: [p => p.start(), 'pause'],
  pause: [async p => { await p.start(); await p.pause(); }, 'trainer'],
  'picker from Pause': [async p => { await p.start(); await p.pause(); await p.tap(at.pause.change); }, 'pause'],
  'tutorial from Pause': [async p => { await p.start(); await p.pause(); await p.tap(at.pause.how); }, 'pause'],
  next: [async p => { await p.start(); await p.pause(); await p.tap(at.pause.next); }, 'pause'],
  'next from Finished': [async p => { await p.start(); await p.finish(); await p.tap(at.summary.next); }, 'summary'],
  settings: [async p => { await p.start(); await p.openSettings(); }, 'pause'],
  advanced: [async p => { await p.start(); await p.openAdvanced(); }, 'settings'],
  'advanced after a recording': [async p => { await p.start(); await p.startRecording('free'); await p.page.evaluate(() => { navigator.canShare = undefined; }); await p.tap(at.trainer.rec); }, 'trainer'],
  summary: [async p => { await p.start(); await p.finish(); }, 'trainer'],
  'details of the session': [async p => { await p.start(); await p.finish(); await p.tap(at.summary.details); }, 'summary'],
  rotate: [async p => { await p.start(); await p.turnPhone('portrait'); await p.wait(3300); }, 'start'],
  motion: [async p => { await p.start(); await p.sensor('none'); await p.wait(5500); }, 'pause'],
  'motion from the trainer': [async p => { await p.start(); await p.sensor('none'); await p.wait(5500); await p.tap(at.motion.demo); await p.tap(at.trainer.motionFix); }, 'trainer'],
  results: [async p => { await p.start(); await p.onFrame(1); await p.live(); await p.presses(6); await p.onFrame(); await p.wait(500); await p.offFrame(5); }, 'trainer'],
  details: [async p => { await WAYS.results[0](p); await p.tap(at.results.details); }, 'results'],
};
// What the page shows: the screens with a box, those that can be used, and whether the focus is where it should be.
const look = p => p.page.evaluate(els => {
  const e = Object.entries(els).map(([n, s]) => [n, document.querySelector(s)]), a = document.activeElement;
  return { state: __tdt(), usable: e.filter(([, x]) => !x.inert && getComputedStyle(x).display !== 'none').map(x => x[0]).join(),
    shown: e.filter(([n, x]) => n !== 'trainer' && getComputedStyle(x).display !== 'none').map(x => x[0]).join(),
    focus: a === document.body ? 'nothing' : a.closest('[inert]') ? 'a covered control' : e.filter(([, x]) => x.contains(a)).map(x => x[0]).join() };
}, Object.fromEntries([...at.OVERLAYS.map(n => [n, at[n].ov]), ['trainer', at.trainer.stage]]));

for (const [title, [way, back]] of Object.entries(WAYS)) test(title, { drill: 'bill' }, async p => {
  await way(p); await p.wait(50); let s = await look(p); const name = title.split(' ')[0];
  check('the page is on this screen, and only this screen can be used', s.state.screen === name && s.usable === name && s.shown === (name === 'trainer' ? '' : name), s);
  check('the engine runs on the trainer only', s.state.paused === (name !== 'trainer'), s);
  check('the focus is on this screen', s.focus === name || (['start', 'trainer'].includes(name) && s.focus === 'nothing'), s.focus);
  const runs = s.state.drillSel && s.state.drill;
  await p.page.keyboard.press('Escape'); await p.wait(50); s = await look(p);
  check(`Escape leads to: ${back}`, s.state.screen === back && s.usable === back, s);
  check('the session goes on unless Back leads to the start screen', s.state.running === !['start', 'picker'].includes(back), s.state);
  if (name === 'results') check('... with a new run, as with Restart', runs.phase === 'ended' && s.state.drill.phase === 'standby', [runs, s.state.drill]);
});

// On Android, Back closes a CloseWatcher. Chromium on a computer does the same for Escape when the page does not handle the key.
const system = 'addEventListener("keydown", e => e.stopImmediatePropagation(), true);';
test('Back of the system', { init: system }, async p => {
  const back = async () => { await p.page.keyboard.press('Escape'); await p.wait(50); return (await p.st()).screen; };
  if (!check('this browser has CloseWatcher', await p.page.evaluate(() => typeof CloseWatcher === 'function'))) return;
  check('the start screen does not take it', await back() === 'start');
  await p.openPicker(); check('it closes the picker', await back() === 'start');
  await p.start(); const depth = await p.page.evaluate(() => history.length);
  check('it opens Pause from the trainer, which pauses', await back() === 'pause' && (await p.st()).paused);
  check('the next one goes back to the trainer', await back() === 'trainer' && !(await p.st()).paused);
  check('and again Pause', await back() === 'pause');
  check('the page adds nothing to the history (no swipe back on an iPhone)', await p.page.evaluate(() => history.length) === depth);
});

test('a held Escape acts once', async p => {
  await p.start(); const hold = () => p.page.evaluate(() => { for (let i = 0; i < 3; i++) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', repeat: true, bubbles: true, cancelable: true })); });
  await hold(); await p.wait(50); check('the repeats change nothing', (await p.st()).screen === 'trainer', (await p.st()).screen);
  await p.page.keyboard.press('Escape'); await hold(); await p.wait(50); check('Pause opens and stays', (await p.st()).screen === 'pause', (await p.st()).screen);
});

test('the focus returns', async p => {
  const id = () => p.page.evaluate(() => '#' + document.activeElement.id);
  await p.page.focus(at.start.drill); await p.page.keyboard.press('Enter'); await p.wait(50);
  check('Enter on the Drill button opens the picker, which takes the focus', await id() === at.picker.ov, await id());
  await p.page.keyboard.press('Escape'); check('back on the start screen the Drill button has it again', await id() === at.start.drill, await id());
  await p.start(); await p.page.focus(at.trainer.pause); await p.page.keyboard.press('Enter'); await p.wait(50);
  check('Pause takes it', await id() === at.pause.ov, await id());
  await p.page.keyboard.press('Escape'); check('back on the trainer Pause has it', await id() === at.trainer.pause, await id());
});

// A finger that stays on the glass while another screen opens: its lift must still reach the engine, although the trainer is inert.
test('a finger on the trainer while another screen opens', async p => {
  await p.start(); await p.onFrame(); await p.page.evaluate(() => TT.openSettings()); await p.wait(100);
  const fingers = () => p.page.evaluate(() => TT.fed.list.length);          // what the engine was given last
  check('the engine still has the finger, and is paused', await fingers() === 1 && (await p.st()).paused);
  await p.liftAll(); await p.wait(100);
  check('its lift reaches the engine behind Settings', await fingers() === 0);
  await p.resume(); const s = await p.st();
  check('back on the trainer no finger is on the frame', !s.onRest && !s.armed, s);
});

test('the trainer is drawn only when it shows', async p => {
  await p.page.evaluate(() => { const f = TT.engine.status; window.__drawn = 0; TT.engine.status = () => { window.__drawn++; return f(); }; });       // drawing a frame asks for the state
  const frames = async () => { await p.wait(100); const n = await p.page.evaluate(() => window.__drawn); await p.wait(320); return await p.page.evaluate(() => window.__drawn) - n; };
  check('not behind the start screen', await frames() === 0);
  await p.start(); const n = await frames(); check('in each frame of the training', n === 20, n);
  await p.openSettings(); check('not behind Settings', await frames() === 0);
  await p.press1(at.settings.hand('left')); await p.tap(at.settings.done); await p.click(at.pause.resume); await p.wait(16);
  check('its first frame after Settings and Pause is complete', (await p.text(at.trainer.command)) === 'FINGER ON THE FRAME' && await p.page.$eval(at.trainer.stage, e => e.classList.contains('lh')) && await frames() === 20);
});
