// How it works (docs/spec/page.md, D-140, D-182): eight steps, opened only by its button; nothing is stored. The pictures show
// the trainer with the words of js/command.js, and every button that the text names is a button of the page.
const { test, check, at } = require('../lib/page.js');
const { audit, SIZES } = require('../lib/audit.js');
const { withFonts } = require('../lib/fonts.js');
const STEPS = ['Hold it like a pistol', 'Finger on the frame', 'Finger off? Hold still', 'Press straight back', 'Read the shot', 'Set downrange', 'Stop, restart, change drill', 'Ready'];
const T = at.tutorial;

const look = async p => Object.assign(await p.page.evaluate(T => {
  const q = s => document.querySelector(s), all = (s, r) => [...q(s).querySelectorAll(r)];
  return { of: q(T.of).textContent, title: q(T.title).textContent, next: q(T.next).textContent, text: q(T.text).textContent, names: all(T.ov, `${T.text} b, #tutMenu b`).map(e => e.textContent),
    hear: q(T.hear).hidden ? null : q(T.hear).dataset.sound, hearText: q(T.hear).textContent.trim(), noPrevious: getComputedStyle(q(T.previous)).visibility === 'hidden',
    picture: all(T.picture, 'svg text').map(e => e.textContent), pictures: all(T.picture, ':scope > svg').length, moving: q(T.ov).getAnimations({ subtree: true }).length };
}, T), { s: await p.st() });
const open = (p, n = 1) => p.tap(at.start.how, 16).then(() => to(p, n));
const to = async (p, n) => { for (let i = (await p.st()).tutorialStep; i < n; i++) await p.tap(T.next, 16); };
const allStored = p => p.page.evaluate(() => JSON.stringify({ ...localStorage }));
const steps = async (p, fn) => { const all = []; for (let i = 1; i <= 8; i++) { await to(p, i); all.push(await look(p)); if (fn) await fn(i); } return all; };

test('the eight steps', async p => {
  let s = await p.st();
  check('the start screen shows How it works; the tutorial is not open at load', s.screen === 'start' && !s.tutorialOpen && s.tutorialStep === null && (await p.text(at.start.how)).trim() === 'How it works', s);
  await p.tap(at.start.how, 32); const per = await steps(p), last = per[7];
  check('it opens at step 1, without Previous', per[0].s.screen === 'tutorial' && per[0].s.tutorialStep === 1 && per[0].noPrevious && !per[1].noPrevious && await p.text(T.done) === 'Done', per[0]);
  check('Next goes through eight steps in this order; the last one has Start', per.every((x, i) => x.of === `${i + 1} of 8` && x.title === STEPS[i] && x.next === (i < 7 ? 'Next' : 'Start')), per.map(x => [x.of, x.title, x.next]));
  check('Hold to hear: the OK tone, the alarm, the shot, the 180 alarm, and the alarm again before Start', JSON.stringify(per.map(x => x.hear)) === JSON.stringify([null, 'ok', 'move', 'shot', null, '180', null, 'move']), per.map(x => x.hear));
  check('each step has a picture; nothing moves in it', per.every(x => x.pictures > 0 && x.moving === 0), per.map(x => [x.pictures, x.moving]));
  check('no step speaks of drift (D-140 a), of a class code, or tells the student to face the screen', per.every(x => !/drift|class|facing you/i.test(x.text)) && /The screen faces your trigger finger, not your eyes/.test(per[0].text), per[0].text);
  await p.tap(T.previous, 16); const back = await look(p); check('Previous goes back', back.s.tutorialStep === 7 && back.next === 'Next' && last.s.tutorialStep === 8, back.of);
});

test('the words are those of the page', async p => {
  await open(p); const per = await steps(p), commands = await p.page.evaluate(() => Object.values(TT.COMMANDS).map(c => c[2]));
  const shown = await p.page.evaluate(() => ['safe', 'alarm', 'trigger', 'safe', 'place'].map(k => TT.COMMANDS[k][2]));
  check('the pictures of the trainer show the command of their state', JSON.stringify([1, 2, 3, 6, 7].map(i => per[i].picture[0])) === JSON.stringify(shown), per.map(x => x.picture));
  check('a command in the text is a command of js/command.js', per.flatMap(x => (x.text.match(/[A-Z]{3,}( [A-Z]+)+/g) || [])).every(c => commands.includes(c)) && /POINT DOWNRANGE/.test(per[5].text), per[5].text);
  // Every name in bold letters that is a button: a button of another screen with exactly these words shows on that screen.
  const PLAIN = ['trigger finger', 'finger on the frame', 'Clean', 'Moved low left', 'hold', ...commands], names = [...new Set(per.flatMap(x => x.names))].filter(n => !PLAIN.includes(n));
  await p.tap(T.done); const found = new Set(), collect = async () => { for (const n of await p.page.$$eval('button', bs => bs.filter(b => b.getClientRects().length && !b.closest('#tutorialOv')).flatMap(b => { const small = b.querySelector('small'); return [b.textContent.replace(small ? small.textContent : '', '').trim()]; }))) found.add(n); };
  await collect(); await p.start(); await collect(); await p.pause(); await collect();
  check(`every button that it names exists: ${names.join(', ')}`, names.length === 8 && names.every(n => found.has(n)), { names, found: [...found] });
});

test('the 180 step', { settings: { limit180Deg: 60 } }, async p => {
  await open(p, 6); let l = await look(p); check('the text and the picture have the limit of Settings', /turn more than 60° away/.test(l.text) && l.picture.join() === '60°,60°', l);
  await p.tap(T.done); await p.openAdvanced('rule180'); await p.press1(at.advanced.rule180('off')); await p.tap(at.advanced.done); await p.tap(at.settings.done); await open(p, 6); l = await look(p);
  check('with the 180 alarm off the text says where it is, and names no button that is not there', l.text === 'The 180 alarm is off now, so the trainer has no button for it.Your instructor can turn it on: Settings, Advanced, 180 rule.', l.text);
  for (const size of SIZES) { await p.turnPhone(size.size); const bad = await audit(p, T.ov); check(`... and it fits ${size.name}`, bad.length === 0, bad); if (size.name === '852x340') await p.shoot('wq-080', 'step-6-off-852x340-right'); }
  await p.turnPhone('landscape'); await p.tap(T.done); await p.start(); check('the trainer has none', !(await p.shown(at.trainer.downrange)));
});

test('sounds', async p => {
  await open(p); const sounds = {};
  for (const n of [2, 3, 4, 6, 8]) {
    await to(p, n); const b = await (await p.page.$(T.hear)).boundingBox();
    await p.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.page.mouse.down();
    await p.page.waitForFunction(() => window.__sim.audio.state === 'running', null, { polling: 20, timeout: 3000 }); await p.page.waitForTimeout(50);
    const held = (await p.st()).alarmSound; await p.page.mouse.up(); await p.wait(50); sounds[n] = [held, (await p.st()).alarmSound];
  }
  check('steps 3 and 8 play the movement alarm while the button is held', [3, 8].every(n => sounds[n].join() === 'move,'), sounds);
  check('step 6 plays the 180 alarm while the button is held', sounds[6].join() === '180,', sounds);
  check('steps 2 and 4 play one sound (no alarm left sounding)', [...sounds[2], ...sounds[4]].every(x => x === null), sounds);
  await p.tap(T.done); await p.tap(at.start.settings); await p.setSlider('volume', 0); await p.tap(at.settings.done); await open(p, 3);
  check('with the volume of the page at 0 the button says why nothing sounds', (await look(p)).hearText === 'No sound: the volume is 0', await look(p));
});

test('Done and Start', async p => {
  const before = await allStored(p);
  await p.tap(at.start.how, 32); await p.tap(T.done, 32); let s = await p.st();
  check('Done returns to the start screen with the engine untouched', s.screen === 'start' && s.tutorialStep === null && !s.running && s.paused && !s.armed && s.shots === 0 && s.violations === 0 && s.alarmSound === null, s);
  await p.reload(); await p.wait(100); s = await p.st(); check('after a reload it is not open, and nothing new is stored', s.screen === 'start' && s.tutorialStep === null && await allStored(p) === before, s);
  await open(p, 8); await p.tap(T.next, 100); s = await p.st(); check('a quick tap more on Next does not start the training', s.screen === 'tutorial' && s.tutorialStep === 8 && !s.running, s);
  await p.wait(500); await p.click(T.next); await p.started(); await p.wait(300); s = await p.st();
  check('Start starts the trainer as the button of the start screen does', s.screen === 'trainer' && s.tutorialStep === null && s.running && s.drill === null, s);
  check('still nothing new is stored', await allStored(p) === before);
  await p.pause(); await p.tap(at.pause.how); await to(p, 8); check('from Pause the last step says Done', /Tap Done\./.test(await p.text(T.text)) && await p.text(T.next) === 'Done', await p.text(T.text));
});

const SHOTS = { '852x340-right': [1, 2, 3, 4, 5, 6, 7, 8], '852x340-left': [1, 3, 4, 6, 7], '667x331-right': [3, 6, 7], '892x360-right': [1, 7], '390x700-right': [1, 3, 7] };
for (const size of SIZES) for (const hand of ['right', 'left']) test(`fits ${size.name}, ${hand} hand`, { size: size.size, settings: { hand } }, async p => {
  await size.insets(p); await open(p); const wide = size.size[0] > size.size[1];
  await steps(p, async i => {
    let bad = await audit(p, T.ov); check(`step ${i}: nothing is cut off, too small or under the notch, and nothing scrolls`, bad.length === 0, bad);
    if ((SHOTS[`${size.name}-${hand}`] || []).includes(i)) await p.shoot('wq-080', `step-${i}-${size.name}-${hand}`);
    bad = await withFonts(p, () => p.page.evaluate(([T, step, wide, hand]) => {
      TT.tutStep = step; document.querySelector(T.previous).click(); if (step > 1) document.querySelector(T.next).click();        // drawn again with this font
      const out = [], card = document.querySelector(T.card).getBoundingClientRect(), side = document.querySelector('#tutSide').getBoundingClientRect(), box = e => e.getBoundingClientRect();
      if (wide && (hand === 'left') !== side.left < card.left) out.push('the buttons are not at the muzzle');
      for (const pic of document.querySelectorAll(`${T.picture} > svg`)) {
        const r = box(pic); if (r.height < 60 || r.top < card.top || r.bottom > card.bottom) out.push(['the picture is small or leaves its card', r.height]);
        const pause = pic.querySelector('rect[x="690"]');
        for (const t of pic.querySelectorAll('text')) {
          const q = box(t), m = t.getScreenCTM(), px = parseFloat(t.getAttribute('font-size')) * Math.hypot(m.a, m.b), name = t.textContent;
          if (px < 13) out.push([name, 'letters of', px]); if (m.a < 0) out.push([name, 'mirrored']);
          if (q.left < r.left || q.right > r.right || q.top < r.top - 4 || q.bottom > r.bottom + 4) out.push([name, 'leaves the picture']);
          if (pause && t === pic.querySelector('text')) { const z = box(pause); if (q.left < z.right && z.left < q.right && q.top < z.bottom && z.top < q.bottom) out.push([name, 'over Pause']); }
        }
      }
      return out;
    }, [T, i, wide, hand])); check(`step ${i}: the letters in the picture are readable, not mirrored and not over another part`, bad.length === 0, bad);
  });
});
