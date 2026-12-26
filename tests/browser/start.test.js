// The start screen and About (docs/spec/page.md, D-146, D-174): what is there without scrolling, the hand, the links.
const { test, check, at } = require('../lib/page.js');
const { audit, SIZES } = require('../lib/audit.js');
const box = (p, sel) => p.page.$eval(sel, e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, x: (r.left + r.right) / 2 / innerWidth }; });
const pressed = async p => (await Promise.all([at.start.left, at.start.right].map(s => p.page.getAttribute(s, 'aria-pressed')))).join();
const show = (p, sel) => p.page.$eval(sel, e => { e.hidden = false; });

for (const size of SIZES) for (const hand of ['right', 'left']) test(`fits ${size.name}, ${hand} hand`, { size: size.size, settings: { hand } }, async p => {
  await size.insets(p); const wide = size.size[0] > size.size[1], shot = size.shot && (hand === 'right' || size.shot === 'both');
  const pictures = { '667x331': ['home', 'home-volume-0', 'home-update', 'home-one-finger'], '390x700': ['home', 'about', 'home-update'], '852x340': hand === 'right' ? ['home', 'about'] : ['home'] }[size.name] || [];
  const see = async (name, ov = at.start.ov) => {
    const bad = await audit(p, ov); check(`${name}: nothing is cut off, too small or under the notch, and nothing scrolls`, bad.length === 0, bad);
    if (shot && pictures.includes(name)) await p.shoot('wq-075', `${name}-${size.name}-${hand}`);
  };
  await see('home'); const go = await box(p, at.start.go), drill = await box(p, at.start.drill);
  if (wide) check('Start is at the muzzle, on the side of the support hand', hand === 'right' ? go.x > .6 : go.x < .4, go);
  else check('Start is the last thing on the screen, below the drill', go.t > drill.b && go.b > size.size[1] - 40, [go, drill]);
  await p.tap(at.start.about); await see('about', at.about.ov); await p.tap(at.about.back);
  await p.set(at.start.volume, '0'); await see('home-volume-0'); await p.set(at.start.volume, '0.8');
  await show(p, at.start.update); await see('home-update');
  await p.page.$eval(at.start.update, e => { e.hidden = true; }); await show(p, at.start.note); await see('home-one-finger');
  // The longest drill name and its text.
  await p.page.$eval(at.start.note, e => { e.hidden = true; }); await p.page.evaluate(() => { TT.drillSel = 'transitions'; TT.renderStart(); });
  const bad = await audit(p, at.start.ov); check('the longest drill fits too', bad.length === 0, bad);
});

test('what the start screen says', async p => {
  check('the safety rule', await p.text(at.start.safety) === 'Dry, phone-only practice. Never with a real firearm.', await p.text(at.start.safety));
  check('the drill with its number', /^1Freestyle.*Practice, no timer.*Change drill$/.test((await p.text(at.start.drill)).trim()), await p.text(at.start.drill));
  check('it warns about the sound and the flash', /^Loud alarm\. Shots flash the screen\.$/.test(await p.page.$eval(at.start.warning + ' p', e => e.textContent)));
  await p.page.emulateMedia({ reducedMotion: 'reduce' }); await p.reload();
  await p.set(at.start.volume, '0'); await p.reload(); check('a volume of 0 that was stored: the line says so', await p.text(at.start.warning + ' p') === 'The volume is 0. Move the slider.', await p.text(at.start.warning + ' p'));
  await p.set(at.start.volume, '0.5'); check('the slider brings the warning back', /^Loud alarm/.test(await p.text(at.start.warning + ' p')), await p.text(at.start.warning + ' p'));
  check('it does not name a flash that will not come', !/flash/.test(await p.text(at.start.warning)), await p.text(at.start.warning));
});

test('About', async p => {
  await p.tap(at.start.about);
  check('the full disclaimer', /Not firearms training; use it with a qualified instructor and never with a real firearm\. Provided as is, no warranty/.test(await p.text(at.about.disclaimer)));
  check('the privacy line and the release', /^Nothing leaves the phone/.test(await p.text(at.about.privacy)) && await p.text(at.about.release) === 'Version ' + require('../../package.json').version, await p.text(at.about.release));
  for (const list of [at.start.links, at.about.links]) {
    const a = await p.page.$$eval(list, as => as.map(x => [x.getAttribute('href'), x.target, x.rel, x.children.length]));
    check('Ko-fi and the source are plain links without a referrer (D-63)', a.length === 2 && /ko-fi\.com\/rickytan4$/.test(a[0][0]) && /github\.com\/Tangineering\/Trigger-Trainer$/.test(a[1][0]) && a.every(x => x[1] === '_blank' && x[2] === 'noopener noreferrer' && x[3] === 0), a);
  }
});

test('the hand', async p => {
  const hand = () => p.page.evaluate(() => (JSON.parse(localStorage.getItem('tdt.settings.v2') || '{}').hand || 'right') + (document.body.classList.contains('left') ? ' mirrored' : ''));
  check('right at first', await pressed(p) === 'false,true' && await hand() === 'right');
  const spot = await box(p, at.start.left), x = (spot.l + spot.r) / 2, y = (spot.t + spot.b) / 2;
  await p.page.mouse.click(x, y); await p.page.mouse.click(x, y); await p.wait(100);
  check('a tap on Left hand stores it and mirrors the screen', await pressed(p) === 'true,false' && await hand() === 'left mirrored', await hand());
  const under = await p.page.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('button').id, [x, y]);
  check('Start is now under the finger; the second tap of a double tap did not press it', '#' + under === at.start.go && !(await p.st()).running, under);
  await p.wait(500); await p.start(); check('later Start works, and the trainer is mirrored', (await p.st()).running && await p.page.$eval(at.trainer.stage, e => e.classList.contains('lh')));
  await p.turnPhone('portrait'); await p.wait(3300); await p.tap(at.rotate.back); await p.turnPhone('landscape'); check('back on the start screen the hand is still left', await pressed(p) === 'true,false');
  await p.tap(at.start.settings); check('Settings has the same hand', await p.chosen(at.settings.hand) === 'left');
  await p.press1(at.settings.hand('right')); await p.tap(at.settings.done);
  check('a change in Settings shows on the start screen', await pressed(p) === 'false,true' && await hand() === 'right', await hand());
  await p.reload(); check('it stays after a reload', await pressed(p) === 'false,true');
});

test('the text of a new version', { drill: 'freestyle' }, async p => {
  const text = () => p.text(at.start.updateNow);
  check('without shots', /New version ready.*Tap to load it/.test(await text()), await text());
  await p.start(); await p.onFrame(); await p.press(); await p.liftAll(); await p.turnPhone('portrait'); await p.wait(3300); await p.tap(at.rotate.back);
  check('with the shots of a session it says that they go', /Shots go to 0/.test(await text()) && (await p.st()).shots === 1, await text());
});
