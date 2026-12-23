// How it works (D-140, D-143): eight steps over the start screen, opened only by its button; nothing is stored.
const { test, check, at } = require('../lib/page.js');
const TITLES = ['Hold the phone like the side of a pistol', 'Finger flat on the frame = safe', 'Finger off the frame: hold still', 'Press the trigger straight back',
  'Read the shot', 'Set downrange: the 180 rule', 'Drills', 'Ready'];

const look = async p => Object.assign(await p.page.evaluate(at => {
  const q = s => document.querySelector(s), o = q(at.tutorial.ov), vis = e => !e.hidden && getComputedStyle(e).display !== 'none';
  return { open: vis(o), start: vis(q(at.start.ov)), of: q(at.tutorial.of).textContent, next: q(at.tutorial.next).textContent, skip: q(at.tutorial.skip).textContent,
    dots: q(at.tutorial.dots).children.length, text: o.textContent, title: q(at.tutorial.title).textContent, scrollV: o.scrollHeight - o.clientHeight, scrollH: o.scrollWidth - o.clientWidth,
    hear: q(at.tutorial.hear).hidden ? null : q(at.tutorial.hear).dataset.sound, moving: q(at.tutorial.picture).querySelectorAll('[class^="tu-"]').length, bang: q(at.tutorial.picture).querySelectorAll('.tu-bang').length,
    noBack: getComputedStyle(q(at.tutorial.back)).visibility === 'hidden', above: q(at.tutorial.picture).getBoundingClientRect().bottom <= q(at.tutorial.title).getBoundingClientRect().top,
    small: [...o.querySelectorAll('button')].filter(b => vis(b) && getComputedStyle(b).visibility !== 'hidden').map(b => b.getBoundingClientRect()).filter(r => r.height < 44 || r.width < 44).length };
}, { tutorial: at.tutorial, start: at.start }), { s: await p.st() });
const next = (p, n = 1) => p.page.evaluate(([s, n]) => { for (let i = 0; i < n; i++) document.querySelector(s).click(); }, [at.tutorial.next, n]);
const allStored = p => p.page.evaluate(() => JSON.stringify({ ...localStorage }));

test('the eight steps', async p => {
  let l = await look(p);
  check('the start screen shows How it works; no tutorial is open at load', l.start && !l.open && !l.s.tutorialOpen && l.s.tutorialStep === null && (await p.text(at.start.how)).trim() === 'How it works', l);
  check('How it works sits above the Drill button', await p.page.evaluate(([a, b]) => document.querySelector(a).getBoundingClientRect().bottom <= document.querySelector(b).getBoundingClientRect().top, [at.start.how, at.start.drill]));
  await p.tap(at.start.how, 32); l = await look(p);
  check('clicking it opens the tutorial at step 1 (Back hidden, Skip, Next); the start screen is hidden', l.open && !l.start && l.s.tutorialOpen && l.s.tutorialStep === 1 && l.of === '1 of 8' && l.noBack && l.skip === 'Skip' && l.next === 'Next', l);
  const per = [];
  for (let i = 1; i <= 8; i++) { l = await look(p); per.push(l); await p.shoot('wq-056', 'built-step-' + i); if (i < 8) await p.tap(at.tutorial.next, 16); }
  check('Next x7 walks steps 1..8, eight dots each, and step 8 is the last (Start, Close)', per.every((x, i) => x.s.tutorialStep === i + 1 && x.of === `${i + 1} of 8` && x.dots === 8) && l.next === 'Start' && l.skip === 'Close', per.map(x => x.of));
  check('the steps are the eight of the mockup, in order', per.map(x => x.title).join('|') === TITLES.join('|'), per.map(x => x.title));
  check('Hold to hear on steps 2 (ok), 3 (move), 4 (shot) and 6 (180) only', JSON.stringify(per.map(x => x.hear)) === JSON.stringify([null, 'ok', 'move', 'shot', null, '180', null, null]), per.map(x => x.hear));
  check('no step\'s text contains "drift" (D-140 a)', per.every(x => !/drift/i.test(x.text)));
  check('at 844x390 the tutorial does not scroll on any step', per.every(x => x.scrollV <= 1 && x.scrollH <= 1), per.map(x => [x.scrollV, x.scrollH]));
  check('every visible tutorial button is at least 44 px', per.every(x => x.small === 0), per.map(x => x.small));
  await p.tap(at.tutorial.back, 16); l = await look(p);
  check('Back goes back (8 -> 7, Next again)', l.s.tutorialStep === 7 && l.next === 'Next', l.of);
});

test('sounds', async p => {
  await p.tap(at.start.how, 32);
  const sounds = [];
  for (const steps of [1, 1, 1, 2]) {                      // steps 2, 3, 4 and 6
    await next(p, steps); const b = await (await p.page.$(at.tutorial.hear)).boundingBox();
    await p.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.page.mouse.down();
    await p.page.waitForFunction(() => window.__sim.audio.state === 'running', null, { polling: 20, timeout: 3000 }); await p.page.waitForTimeout(50);
    const held = (await p.st()).alarmSound; await p.page.mouse.up(); await p.wait(50); sounds.push([held, (await p.st()).alarmSound]);
  }
  check('holding the step 3 button plays the move alarm; releasing clears it', sounds[1][0] === 'move' && sounds[1][1] === null, sounds);
  check('holding the step 6 button plays the 180 wail; releasing clears it', sounds[3][0] === '180' && sounds[3][1] === null, sounds);
  check('steps 2 and 4 play a one-shot sound (no alarm left sounding)', [...sounds[0], ...sounds[2]].every(x => x === null), sounds);
});

test('pictures', async p => {
  await p.tap(at.start.how, 32); await next(p, 3); let l = await look(p);
  check('defaults: step 4 animates the pull and flashes inside the picture only', l.moving > 0 && l.bang === 1, l);
  await p.page.emulateMedia({ reducedMotion: 'reduce' }); await p.tap(at.tutorial.back, 16); await next(p); l = await look(p);
  check('reduced motion: step 4 has no animation and no flash', l.s.tutorialStep === 4 && l.moving === 0 && l.bang === 0, l);
  await p.page.emulateMedia({ reducedMotion: 'no-preference' }); await p.turnPhone('portrait'); l = await look(p);
  check('portrait 390x844: picture above the text, no horizontal overflow', l.scrollH <= 1 && l.above, l);
  await p.shoot('wq-056', 'built-portrait-step-4');
});

test('Skip and Start', async p => {
  const before = await allStored(p);
  await p.tap(at.start.how, 32); await p.tap(at.tutorial.skip, 32); let l = await look(p);
  check('Skip returns to the start screen with the engine untouched', !l.open && l.start && !l.s.tutorialOpen && l.s.tutorialStep === null && !l.s.running && l.s.paused && !l.s.armed && l.s.shots === 0 && l.s.violations === 0 && l.s.alarmSound === null, l.s);
  await p.reload(); await p.wait(100); l = await look(p);
  check('after a reload the tutorial is not open', !l.open && l.start && l.s.tutorialStep === null);
  check('nothing new in localStorage', await allStored(p) === before);
  await p.tap(at.start.how, 32); await next(p, 7); await p.page.click(at.tutorial.next); await p.started(); await p.wait(300); l = await look(p);
  check('step 8 Start closes the tutorial and starts the trainer as the Start button does', !l.open && !l.start && l.s.tutorialStep === null && l.s.running && l.s.drill === null, l.s);
  await p.wait(300);
  check('after Start the tutorial does not open; still nothing new in localStorage', !(await p.st()).tutorialOpen && await allStored(p) === before);
});
