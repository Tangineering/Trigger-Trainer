// The drill picker: its list, the diagrams, what Choose and Cancel do, and that everything fits (docs/spec/drills.md).
const { test, check, at } = require('../lib/page.js');
const IDS = ['freestyle', 'lowready', 'box', 'bill', 'transitions'], NAMES = ['Freestyle', 'Low Ready', 'Box Drill', 'Bill Drill', 'Transitions'];

test('list and diagrams', async p => {
  check('Drill button reads Freestyle by default', /Freestyle/.test(await p.text(at.start.drill)));
  await p.openPicker();
  check('tapping Drill opens the picker', (await p.st()).pickerOpen === true);
  const list = await p.page.$$eval(at.picker.option, els => els.map(e => ({ id: e.dataset.id, text: e.textContent, off: e.disabled || e.classList.contains('disabled') })));
  check("picker lists exactly ['freestyle','lowready','box','bill','transitions'], all selectable", list.map(x => x.id).join() === IDS.join() && list.every(x => !x.off), list);
  check('every entry carries its name; subtitles: Five reps, Four corners, Five pairs target to target', list.every((x, i) => x.text.includes(NAMES[i])) && /Five reps/.test(list[1].text) && /Four corners/.test(list[2].text) && /Five pairs, target to target/.test(list[4].text), list);
  check('the picker highlights the current selection (Freestyle) and shows an <svg> diagram', await p.highlighted() === 'freestyle' && await p.page.$eval(at.picker.diagram, e => !!e.querySelector('svg')));
  const svg = {}, how = {};
  for (const id of IDS) {
    await p.highlight(id);
    svg[id] = await p.page.$eval(at.picker.diagram, e => e.innerHTML.trim()); how[id] = await p.text(at.picker.how);
    check(`highlighting ${id} moves .sel`, await p.highlighted() === id);
  }
  check('each drill has its own <svg> diagram', new Set(Object.values(svg)).size === 5 && IDS.every(id => svg[id].startsWith('<svg')));
  check('the how-to lines: Bill names the beep; Low Ready the three beeps and five reps; Box the four spots, three beeps and spot 1; Transitions the trigger, five pairs and the frame',
    /beep/i.test(how.bill) && /three beeps/i.test(how.lowready) && /five reps/i.test(how.lowready) && /four spots/i.test(how.box) && /three beeps/i.test(how.box) && /spot 1/i.test(how.box) &&
    /trigger/i.test(how.transitions) && /five pairs/i.test(how.transitions) && /finger back on the frame/i.test(how.transitions), how);
  check('the diagrams say what to do: Box "fire 2 or more", Transitions the trigger', /fire 2 or more/.test(svg.box) && /trigger/i.test(svg.transitions));
  await p.highlight('box');                               // D-133: 1·5 is the lower left spot
  const spots = await p.page.$$eval(at.picker.diagram + ' circle[r="15"]', els => els.map(e => ({ cx: +e.getAttribute('cx'), cy: +e.getAttribute('cy'), label: e.nextElementSibling.textContent })));
  const s15 = spots.find(s => s.label === '1·5');
  check('the Box diagram has four spots and 1·5 sits at the largest cy and the smallest cx (lower left; 2, 3, 4 follow clockwise)', spots.length === 4 && !!s15 && spots.every(s => s.cy <= s15.cy && s.cx >= s15.cx), spots);
});

test('choice', async p => {
  const drill = () => p.stored('tdt.drill'), button = () => p.text(at.start.drill);
  check('no tdt.drill stored yet', await drill() === null);
  await p.openPicker(); await p.highlight('bill'); await p.tap(at.picker.cancel);
  let s = await p.st();
  check('Cancel closes the picker, stores nothing and keeps Freestyle', !s.pickerOpen && await drill() === null && /Freestyle/.test(await button()) && s.drillSel === 'freestyle', s);
  await p.start(); await p.onFrame(5); s = await p.st();
  check('Freestyle run: drill is null, the drill line is empty and the page still arms', s.drill === null && s.armed && await p.drillLine() === '', s);
  await p.reload(); await p.openPicker();
  check('reopening the picker after a reload highlights Freestyle', await p.highlighted() === 'freestyle');
  await p.tap(at.picker.cancel);
  for (const [i, id] of IDS.entries()) {
    await p.choose(id); s = await p.st();
    check(`Choose ${id} stores it and the button names ${NAMES[i]}`, await drill() === id && (await button()).includes(NAMES[i]) && !s.pickerOpen && s.drillSel === id, [await drill(), await button()]);
    await p.reload(); await p.openPicker();
    check(`the ${id} choice survives a reload, and the picker highlights it`, (await p.st()).drillSel === id && (await button()).includes(NAMES[i]) && await p.highlighted() === id);
    await p.tap(at.picker.cancel);
  }
});

test('stored unknown drill', { drill: 'nope' }, async p => {
  check('a stored unknown drill id falls back to Freestyle', (await p.st()).drillSel === 'freestyle' && /Freestyle/.test(await p.text(at.start.drill)));
  await p.openPicker();
  check('the picker then lists all five with Freestyle highlighted', (await p.page.$$(at.picker.option)).length === 5 && await p.highlighted() === 'freestyle');
});

for (const portrait of [false, true]) test(portrait ? 'fits 390x844' : 'fits 844x390', { portrait, drill: 'bill' }, async p => {
  const name = portrait ? 'portrait' : 'landscape', v = p.page.viewportSize();
  await p.shoot('wq-027', 'start-' + name);
  const go = await p.reach(at.start.go), pick = await p.reach(at.start.drill);
  check('the Start and Drill buttons are fully inside the viewport', go === true && pick === true, [go, pick]);
  await p.openPicker();
  for (const id of ['bill', 'lowready', 'box', 'transitions']) {
    await p.highlight(id);
    await p.shoot({ bill: 'wq-027', lowready: 'wq-028', box: 'wq-029', transitions: 'wq-030' }[id], 'picker-' + name);
    if (!portrait) {                                       // the compact landscape rule: no scrolling at all
      const fit = await p.page.$eval(at.picker.ov, o => ({ sh: o.scrollHeight, ch: o.clientHeight, top: o.scrollTop }));
      const inside = await p.page.$$eval(at.picker.option, (els, v) => els.map(e => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= v.height + 0.5 && b.left >= 0 && b.right <= v.width + 0.5; }), v);
      check(`${id}: the picker needs no scrolling${id === 'lowready' ? ', with the extra field row' : ''}; all five entries are inside`, fit.sh === fit.ch && fit.top === 0 && inside.every(Boolean), { fit, inside });
    }
    const reach = [await p.reach(at.picker.choose), await p.reach(at.picker.cancel), await p.reach(`${at.picker.option}[data-id="transitions"]`)];
    check(`${id}: Choose, Cancel and the last list entry are reachable and not clipped`, reach.every(r => r === true), reach);
    check(`${id}: the picker has no horizontal overflow`, !(await p.overflowsSideways(at.picker.ov)));
    const b = await p.page.$eval(at.picker.diagram + ' svg', e => { const b = e.getBoundingClientRect(); return { x: b.x, r: b.right, w: b.width, h: b.height }; });
    check(`${id}: the diagram is inside the width of the viewport and has a size`, b.x >= 0 && b.r <= v.width + 0.5 && b.w > 100 && b.h > 50, b);
  }
});
