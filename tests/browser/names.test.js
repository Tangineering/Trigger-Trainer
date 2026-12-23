// The names in the documents for the class exist on the screens: every bold text and every name in capitals in docs/CLASS_USE.md, and every
// <b> and every name in capitals on the student card (card.html). A renamed button fails here until the documents have the new name.
const fs = require('fs'), path = require('path');
const { test, check, at } = require('../lib/page.js');
const { ROOT } = require('../lib/server.js');
const { PUBLIC, openAt, becomes } = require('../lib/public.js');
const tour = require('../lib/trainer-tour.js'), words = require('../lib/words.js');

const plain = s => s.replace(/\s+/g, ' ').trim().replace(/[.:,]+$/, '');
const known = new Set();
/** Notes a text of a screen: as a whole, and each of its sentences. */
const note = s => { known.add(plain(s)); for (const part of s.replace(/\s+/g, ' ').split(/(?<=[.?!])\s/)) known.add(plain(part)); };
/** Notes the text of every element, and of every piece of text, inside `sel`. */
const collect = async (p, sel = 'body') => { for (const s of await p.page.$$eval(sel, roots => roots.flatMap(r => {
  const out = [], walk = document.createTreeWalker(r, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, n => (/^(SCRIPT|STYLE)$/.test(n.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
  while (walk.nextNode()) out.push(walk.currentNode.textContent); return [...new Set(out)].filter(s => s.trim() && s.length < 200); }))) note(s); };

const NOT_NAMES = new Set(['QR', 'US']);
/** The names in capitals: words of two letters or more, one after another. */
const capitals = text => [...text.matchAll(/\b[A-Z]{2,}(?::? [A-Z]{2,})*\b/g)].map(m => m[0]).filter(s => !NOT_NAMES.has(s));
const inGuide = md => [...[...md.matchAll(/\*\*([^*]+)\*\*/g)].map(m => m[1]), ...capitals(md)].map(plain);
const missing = names => [...new Set(names.filter(n => !known.has(n)))];

test('the screens', async p => {
  await collect(p);
  await p.openPicker(); await collect(p, at.picker.ov); await p.tap(at.picker.back);
  await p.tap(at.start.how); for (let i = 0; i < 8; i++) { await collect(p, at.tutorial.ov); for (const n of [...known]) if (n.startsWith('Hold to hear: ')) known.add('Hold to hear'); if (i < 7) await p.tap(at.tutorial.next); } await p.tap(at.tutorial.done);
  await tour(p, { hand: 'right', size: [852, 393] }, async () => { const s = await p.st(); note(s.command); note(words(s.info)); await collect(p, at.trainer.panel); });
  await collect(p);                                        // every other screen has been drawn at least once
});
test('a drill that an upright phone cancels', { drill: 'bill' }, async p => {
  const see = async () => note((await p.st()).info.small || '');
  await p.start(); await p.onFrame(); await p.wait(300); await p.liftAll(); await p.turnPhone('portrait'); await p.wait(3300); await p.turnPhone('landscape'); await p.wait(400); await see();
  await p.onFrame(); await p.wait(400); await see(); check('the trainer says so', known.has('Cancelled. Start again') && known.has('Cancelled. New run'), [...known].filter(k => /^Cancelled/.test(k)));
});
test('downrange', async p => {
  await p.start(); await p.setDownrange(); await p.wait(1500); await collect(p, at.trainer.panel); await p.tap(at.trainer.downrange); await collect(p, at.trainer.panel); await p.page.focus(at.trainer.downrange); await p.page.keyboard.press('Enter'); await p.wait(48); await collect(p, at.trainer.panel);
  check('the button for setting it again', known.has('Downrange set') && known.has('Set again') && known.has('Hold it longer'));
});
test('Restore defaults', async p => {
  await p.openAdvanced('restore'); await collect(p, at.advanced.ov); await p.tap(at.advanced.restore); await collect(p, at.advanced.ov); check('its answer', known.has('Defaults restored'));
});
test('the question of an iPhone', { motion: 'none', init: 'DeviceMotionEvent.requestPermission = () => new Promise(() => {});' }, async p => {
  await p.click(at.start.go); await p.wait(400); await collect(p, at.motion.ov); check('the page behind it', known.has('Tap Allow'));
});
const denied = "DeviceMotionEvent.requestPermission = () => Promise.resolve('denied');";
for (const [name, userAgent] of [['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1'], ['Android', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/155.0.0.0 Mobile Safari/537.36']]) test(`no motion data on ${name}`, { motion: 'none', userAgent, init: denied }, async p => {
  await p.click(at.start.go); await p.wait(400); await collect(p, at.motion.ov); check('the steps show', await p.shown(at.motion.ov) && known.has('Motion access is off'));
});
test('motion data stops, comes back, and has no rotation', async p => {
  await p.start(); await p.wait(300); await p.sensor('none'); await p.wait(5500); await collect(p, at.motion.ov); await p.sensor('ok'); await p.wait(100); await collect(p, at.motion.ov);
  await p.sensor('null'); await p.wait(1500); await collect(p, at.motion.ov); check('three titles', ['Motion data stopped', 'Motion data is here', 'No rotation data'].every(t => known.has(t)));
});
test('the axis notice', async p => {                       // motion-data.test.js checks when it shows
  await p.start(); await p.page.evaluate(() => { TDT.axisMismatch = () => 'spec'; }); await p.onFrame(); await p.wait(100); note(await p.text(at.trainer.info));
  check('the trainer sends the student to the instructor', known.has('The 180 rule may miss a turn on this phone') && known.has('Tell your instructor'), await p.text(at.trainer.info));
});
test('a part of the page is missing', { site: () => ({}) }, async p => {
  p.site.fault = f => (f === 'js/icons.js' ? 404 : 0); await p.page.reload(); await p.page.waitForSelector(at.load.ov); await collect(p, at.load.ov); p.errors.length = 0; check('its message', known.has('The page did not load completely'));
});
test('the pages for instructors', async p => {
  await p.page.goto(p.base + 'instructor.html#join'); await collect(p);
  await openAt(p, PUBLIC + 'instructor.html'); for (const id of ['overview', 'join', 'freestyle', 'lowready', 'bill', 'box', 'transitions', 'change']) { await p.page.evaluate(n => { location.hash = n; }, id); await becomes(p, id); await collect(p); }
  await openAt(p, PUBLIC + 'card.html'); await collect(p, at.card.bar);
});

test('docs/CLASS_USE.md', async () => {
  const guide = fs.readFileSync(path.join(ROOT, 'docs', 'CLASS_USE.md'), 'utf8'), names = inGuide(guide);
  check('it names many', names.length > 100 && known.size > 300, [names.length, known.size]);
  check('every name is on a screen', missing(names).length === 0, missing(names));
  check('a wrong name is found, bold or in capitals', missing(inGuide(guide.replace('**Restart**', '**Run it again**').replace('**SAFE TO MOVE**', 'SAFE TO WALK'))).join() === 'Run it again,SAFE TO WALK');
});
test('docs/PHONE_CHECK.md', async () => {
  const doc = fs.readFileSync(path.join(ROOT, 'docs', 'PHONE_CHECK.md'), 'utf8'), [head, full] = doc.split('\n## Full check\n'), release = head.split('\n## Release check\n')[1];
  const inSteps = md => inGuide(md.replace(/`[^`]*`|WQ-\d+/g, '')).filter(n => !['Both', 'iPhone', 'Android', 'One'].includes(n));      // the column Phone
  const names = inSteps(doc); check('every name is on a screen', names.length > 100 && missing(names).length === 0, missing(names));
  check('the release check names many, and a wrong name in it is found', inSteps(release).length > 15 && missing(inSteps(release.replace('**Set downrange**', '**Set the range**'))).join() === 'Set the range', inSteps(release));
  // The numbers that the document states about itself.
  const rows = md => [...md.matchAll(/^\| (\d+) \| (Both|iPhone|Android|One) \|(.*)\|$/gm)].map(m => ({ n: +m[1], phone: m[2], cells: m[3].split(' | ').length }));
  const on = (list, phone) => list.filter(r => r.phone === phone || (r.phone === 'Both' && phone !== 'One')).length, a = rows(release), b = rows(full), all = [...a, ...b];
  check('the steps are numbered from 1 without a gap or a duplicate', all.length > 100 && all.every((r, i) => r.n === i + 1), all.map(r => r.n).join());
  check('the release check has at most 20 steps for each phone, and each one says what a failure means', on(a, 'iPhone') <= 20 && on(a, 'Android') <= 20 && a.every(r => r.cells === 3), a);
  check('the introduction has the right numbers', [`It has ${all.length} steps`, `has steps 1 to ${a.length}: ${on(a, 'iPhone')} on the iPhone and ${on(a, 'Android')} on the Android phone`, `has steps ${a.length + 1} to ${all.length}`].every(t => head.includes(t)));
  const table = [...full.matchAll(/^\| (\d+) \| ([^|]+) \| (\d+) \| (\d+) \| (\d+) \|$/gm)].map(m => m.slice(1).join()), parts = full.split(/^### Part /m).slice(1).map(t => { const r = rows(t), [, n, name] = /^(\d+)\. (.*)/.exec(t); return [n, name, on(r, 'iPhone'), on(r, 'Android'), on(r, 'One')].join(); });
  check('so has the table of the parts', parts.length > 10 && table.join('\n') === parts.join('\n'), [table, parts]);
});
test('the student card', async p => {
  await openAt(p, PUBLIC + 'card.html');
  const read = async () => (await p.page.$eval(at.card.card, e => { const c = e.cloneNode(true); c.querySelectorAll('.chip').forEach(x => x.remove()); return [[...c.querySelectorAll('b')].map(b => b.textContent), c.textContent]; })), all = ([bold, text]) => [...bold, ...capitals(text)].map(plain);
  const names = all(await read()); check('every name is on a screen', names.length > 20 && missing(names).length === 0, missing(names));
  await p.page.evaluate(() => { document.querySelector('#pause li b').textContent = 'Go on'; document.querySelector('#help li').append(' TAP THE BELL'); });
  check('a wrong name is found, bold or in capitals', missing(all(await read())).join() === 'Go on,TAP THE BELL');
});
