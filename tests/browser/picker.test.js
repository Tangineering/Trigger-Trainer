// The drill list and the page of each drill: what they say, that a tap starts the drill, and that everything fits (docs/spec/drills.md).
const { test, check, at } = require('../lib/page.js');
const { audit, SIZES } = require('../lib/audit.js');
const IDS = ['freestyle', 'lowready', 'box', 'bill', 'transitions'], NAMES = ['Freestyle', 'Low Ready', 'Box Drill', 'Bill Drill', 'Transitions'];

test('list', async p => {
  check('Drill button reads Freestyle by default', /Freestyle/.test(await p.text(at.start.drill)));
  await p.openPicker();
  check('tapping Drill opens the drill list', (await p.st()).pickerOpen === true);
  const list = await p.page.$$eval(at.picker.option, els => els.map(e => ({ id: e.dataset.id, text: e.textContent, off: e.disabled, now: e.getAttribute('aria-current') })));
  check('the list has the five drills in order, all selectable', list.map(x => x.id).join() === IDS.join() && list.every(x => !x.off), list);
  check('every entry carries its number, its name and one short line', list.every((x, i) => x.text.startsWith(`${i + 1}${NAMES[i]}`) && x.text.length > NAMES[i].length + 8), list);
  check('the current drill is marked, for a screen reader too', await p.highlighted() === 'freestyle' && list.map(x => x.now).join() === 'true,,,,', list);
});

// The page of a drill says the same words as the trainer (js/command.js).
const STEPS = {
  freestyle: ['SAFE TO MOVE', 'PRESS STRAIGHT BACK', 'FINGER ON THE FRAME'], lowready: ['WAIT FOR THE BEEP', 'RAISE, FIRE TWO', 'FINGER ON THE FRAME'],
  box: ['FIRE TWO OR MORE', 'FINGER ON THE FRAME', 'MOVE TO SPOT 2'], bill: ['WAIT FOR THE BEEP', 'FIRE SIX', 'FINGER ON THE FRAME'],
  transitions: ['WAIT FOR THE BEEP', 'RAISE, FIRE TWO', 'NEXT TARGET'] };
test('drill pages', async p => {
  await p.openPicker(); const text = {}, pics = {};
  for (const [i, id] of IDS.entries()) {
    await p.tap(at.picker.how(id));
    const page = await p.page.evaluate(([steps, title, note, go]) => { const q = s => document.querySelector(s).textContent; return {
      heads: [...document.querySelectorAll(steps + ' h2')].map(e => e.textContent), pics: [...document.querySelectorAll(steps + ' svg')].map(e => e.innerHTML),
      title: q(title), go: q(go), all: [...document.querySelectorAll(steps + ' p')].map(e => e.textContent).join(' ') + ' ' + q(note) }; }, [at.drill.steps, at.drill.title, at.drill.note, at.drill.go]);
    text[id] = page.all; pics[id] = page.pics.join();
    check(`How of ${id}: its name, three numbered steps in the words of the trainer, Start`, page.title === NAMES[i] && page.go === 'Start' + NAMES[i] && page.heads.join() === STEPS[id].map((s, n) => `${n + 1}. ${s}`).join() && page.pics.length === 3, page);
    await p.tap(at.drill.back, 550); check('... Back leads to the list, and nothing has started', (await p.st()).pickerOpen && !(await p.st()).running && await p.stored('tdt.drill') === null);
  }
  check('the pictures of the drills differ', new Set(Object.values(pics)).size === 5);
  check('the pages say what a student must know: three beeps, the spots, five times, the timer, the free finger and its end',
    /three beeps/i.test(text.lowready) && /five times/i.test(text.lowready) && /four spots/i.test(text.box) && /three beeps/i.test(text.box) && /spot 1/i.test(text.box) && /face the targets/i.test(text.box) &&
    /shot six/i.test(text.bill) && /stay on the trigger/i.test(text.transitions) && /five pairs/i.test(text.transitions) && /after shot ten, put your finger on the frame/i.test(text.transitions), text);
  await p.tap(at.picker.how('box'));                       // D-133: spot 1 is the lower left one, then clockwise
  const spots = await p.page.$$eval(at.drill.steps + ' svg text', es => es.map(e => [+e.textContent, +e.getAttribute('x'), +e.getAttribute('y')]).sort((a, b) => a[0] - b[0]));
  const [s1, s2, s3, s4] = spots;
  check('the Box picture has spot 1 at the lower left; 2, 3 and 4 follow clockwise', spots.length === 4 && s1[1] === s2[1] && s2[2] < s1[2] && s3[1] > s2[1] && s3[2] === s2[2] && s4[1] === s3[1] && s4[2] === s1[2], spots);
  await p.ready(); await p.click(at.drill.go); await p.started(); await p.wait(150);
  check('Start on the drill page starts that drill', (await p.st()).screen === 'trainer' && (await p.st()).drill.id === 'box' && await p.stored('tdt.drill') === 'box', await p.st());
});

test('a tap starts the drill', async p => {
  const drill = () => p.stored('tdt.drill'), button = () => p.text(at.start.drill);
  await p.openPicker(); await p.tap(at.picker.back); let s = await p.st();
  check('Back closes the list, stores nothing and keeps Freestyle', s.screen === 'start' && await drill() === null && /Freestyle/.test(await button()) && s.drillSel === 'freestyle', s);
  await p.start(); await p.onFrame(5); s = await p.st();
  check('Freestyle run: drill is null, the trainer still arms and asks for downrange, then names Freestyle', s.drill === null && s.armed && / \| Point at the targets, then tap:$/.test(await p.sign()) && (await p.setDownrange(), / \| 1 Freestyle$/.test(await p.sign())), s);
  for (const [i, id] of IDS.entries()) {
    await p.reload(); await p.choose(id); s = await p.st();
    check(`a tap on ${id} stores it and starts it`, await drill() === id && s.screen === 'trainer' && s.running && !s.paused && (s.drill ? s.drill.id : 'freestyle') === id, s);
    await p.reload(); await p.openPicker();
    check(`the ${id} choice survives a reload: the button and the list show it`, (await p.st()).drillSel === id && (await button()).includes(NAMES[i]) && await p.highlighted() === id);
  }
});

test('stored unknown drill', { drill: 'nope' }, async p => {
  check('a stored unknown drill id falls back to Freestyle', (await p.st()).drillSel === 'freestyle' && /Freestyle/.test(await p.text(at.start.drill)));
  await p.openPicker();
  check('the list then has all five with Freestyle marked', (await p.page.$$(at.picker.option)).length === 5 && await p.highlighted() === 'freestyle');
});

for (const size of SIZES) for (const hand of ['right', 'left']) test(`fits ${size.name}, ${hand} hand`, { size: size.size, settings: { hand }, drill: 'lowready' }, async p => {
  await size.insets(p); const shot = size.shot && (hand === 'right' || size.shot === 'both');
  const go = await p.reach(at.start.go), pick = await p.reach(at.start.drill);
  check('the Start and Drill buttons are fully inside the viewport', go === true && pick === true, [go, pick]);
  await p.openPicker(); await p.page.evaluate(() => { TT.drillSel = 'transitions'; TT.openPicker(); }); let bad = await audit(p, at.picker.ov); check('... with the longest name marked', bad.length === 0, bad);
  await p.page.evaluate(() => { TT.drillSel = 'lowready'; TT.openPicker(); }); await p.ready(); bad = await audit(p, at.picker.ov); check('the drill list: nothing is cut off, too small or under the notch, and nothing scrolls', bad.length === 0, bad);
  if (shot) await p.shoot('wq-074', `drills-${size.name}-${hand}`);
  for (const id of IDS) {
    await p.tap(at.picker.how(id)); bad = await audit(p, at.drill.ov); check(`${id}: the same for its page`, bad.length === 0, bad);
    if (shot && id === 'lowready') await p.shoot('wq-074', `drill-${size.name}-${hand}`);
    await p.tap(at.drill.back, 550);
  }
});
