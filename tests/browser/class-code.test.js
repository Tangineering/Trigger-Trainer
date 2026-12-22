// The class code: Low Ready in a room, start beeps from a shared clock (D-135 to D-139). Everything about it on the page is in
// this file, so that the feature can go with one deletion. The engine's schedule is checked in tests/replay.js.
const { test, check, at } = require('../lib/page.js');
const TDT = require('../../engine.js');
const code = { row: '#classRow', field: '#classCode', hint: '#classHint' }, KEY = 'tdt.classCode', CYCLE = TDT.DEFAULTS.classCycleMs, cycle = 'classCycleMs';

// FNV-1a (32-bit) over the trimmed lower-cased code, written here a second time.
const fnv = str => { let h = 0x811c9dc5; for (const ch of str.trim().toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0; return h >>> 0; };
const rowShown = p => p.page.$eval(code.row, e => !e.hidden && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0);
const button = p => p.text(at.start.drill);
const field = async p => { await p.openPicker(); const v = await p.value(code.field); await p.tap(at.picker.cancel, 32); return v; };
async function enter(p, text) { await p.openPicker(); await p.highlight('lowready'); await p.page.fill(code.field, text); await p.tap(at.picker.choose, 32); }
async function sharedRun(p, max = 15000) {
  await p.onFrame(1);
  for (let rep = 1; rep <= 5; rep++) { await p.live(rep, max); await p.presses(2); await p.onFrame(1); await p.until((s, rep) => (rep === 5 ? s.drillResOpen : s.drill.repsDone >= rep), 1500, rep); }
  return p.st();
}

test('the field', async p => {
  await p.openPicker(); const shown = {};
  for (const id of ['freestyle', 'box', 'bill', 'transitions', 'lowready']) { await p.highlight(id); shown[id] = await rowShown(p); }
  check('the class row is hidden for Freestyle, Box, Bill and Transitions and visible for Low Ready', JSON.stringify(shown) === '{"freestyle":false,"box":false,"bill":false,"transitions":false,"lowready":true}', shown);
  await p.highlight('bill');
  check('highlighting another drill hides the row again', !(await rowShown(p)));
  check('the field has a label and a hint; the hint explains the shared beeps', !!(await p.page.$eval(code.field, e => e.getAttribute('aria-label'))) && /same/i.test(await p.text(code.hint)));
  await p.tap(at.picker.cancel, 32);

  await enter(p, '  Room 7 '); const now = async () => (await p.st()).classCode;
  check('Choose keeps the trimmed code in memory, tdt.classCode stays absent, the drill key is in tdt.drill', await now() === 'Room 7' && await p.stored(KEY) === null && await p.stored('tdt.drill') === 'lowready', await now());
  check('the start-screen drill button names the class', /class Room 7/.test(await button(p)), await button(p));
  check('reopening the picker shows the code in the field', await field(p) === 'Room 7');
  await p.openPicker(); await p.highlight('lowready'); await p.page.fill(code.field, 'ghost'); await p.highlight('box'); await p.tap(at.picker.choose, 32);
  check('Choose with Box highlighted leaves the code untouched (only Low Ready sets it)', await now() === 'Room 7' && (await p.st()).drillSel === 'box');
  check('... and the button names Box without a class', !/class/i.test(await button(p)) && /Box/.test(await button(p)));
  await enter(p, '');
  check('Choose with the field blank clears the code', await now() === '' && await p.stored(KEY) === null);
  check('... and the button no longer names a class', !/class/i.test(await button(p)));
  await enter(p, '   ');
  check('a whitespace-only code counts as blank', await now() === '' && await p.stored(KEY) === null);
  await enter(p, 'x'.repeat(40));
  check('a very long code is capped at 24 characters (never stored)', (await now()).length === 24 && await p.stored(KEY) === null, await now());
  await enter(p, '<b>"&');
  check('a code with markup characters shows as text on the button (no injected element)', (await button(p)).includes('<b>"&') && (await p.page.$$(at.start.drill + ' b b')).length === 0);

  await p.page.evaluate(k => localStorage.setItem(k, 'Stale'), KEY); await p.reload();
  check('a reload with tdt.classCode pre-seeded starts with no code and removes the key', await now() === '' && await p.stored(KEY) === null && !/class/i.test(await button(p)));
  check('... and the picker field is empty', await field(p) === '');
});

test('the seed', async p => {
  const [a, b, c, room, none] = await p.page.evaluate(() => ['Abc ', 'abc', ' ABC', 'Room 7', ''].map(window.__tdtClassSeed));
  check('the seed ignores case and surrounding spaces', a === b && b === c, [a, b, c]);
  check('the seed equals an independent FNV-1a (32-bit): abc, room 7 and the empty string', b === fnv('abc') && room === fnv('room 7') && none === 0x811c9dc5, [b, room, none]);
  check('the FNV-1a reference value for "abc" is 0x1A47E90B (independent of both implementations)', fnv('abc') === 0x1A47E90B, fnv('abc'));
  check('different codes give different seeds', b !== room);
});

test('the cycle setting', async p => {
  await enter(p, 'Room 7'); await p.start(); await p.openSettings();
  const s = await p.page.$eval(at.slider(cycle), i => ({ v: i.value, min: i.min, max: i.max, label: i.parentElement.querySelector('label').textContent }));
  check('Settings → Other has a Class cycle slider, 6-30 s, showing "8 s" at its default', s.v === '8000' && s.min === '6000' && s.max === '30000' && await p.sliderText(cycle) === '8 s' && /class cycle/i.test(s.label), s);
  const last = await p.page.$$eval(`${at.settings.otherSliders} input[type=range]`, els => els.map(e => e.dataset.k).slice(-3).join());
  check('it is the last slider of the Other section, after the start-beep pitch and length', last === 'beepHz,beepMs,classCycleMs', last);
  await p.setSlider(cycle, 12000);
  check('moving it shows "12 s" and stores only classCycleMs (D-64)', await p.sliderText(cycle) === '12 s' && await p.stored('tdt.settings.v2') === JSON.stringify({ classCycleMs: 12000 }));
  await p.resume(); await p.onFrame(); const d = (await p.st()).drill, w = await p.page.evaluate(([seed, k]) => TDT.slotAt(seed, 12000, k) - Date.now(), [fnv('room 7'), d.slot]), jitter = TDT.slotAt(fnv('room 7'), 12000, d.slot) - d.slot * 12000;
  check('with Class cycle 12 s the pending slot is a slot of the 12 s cycle (jitter within [0, 3 s) of k*12000), 0-16.5 s ahead', Number.isInteger(d.slot) && jitter >= 0 && jitter < 3000 && w > 0 && w <= 16500, [d, w]);
  await p.liftAll(); await p.openSettings(); await p.press1(at.settings.restore);
  check('Restore defaults brings the slider back to 8 s and drops the key', await p.sliderText(cycle) === '8 s' && await p.stored('tdt.settings.v2') === null);
  check('Restore defaults keeps the class code (it is not a setting)', (await p.st()).classCode === 'Room 7');
});

test('a shared run', { settings: { classCycleMs: 6000 } }, async p => {
  await enter(p, 'Room 7'); await p.start(); let d = (await p.st()).drill;
  check('Start with a code: the run is shared, in standby, nothing scheduled before the finger is on the frame', d.id === 'lowready' && d.shared === true && d.phase === 'standby' && d.nextBeepIn === null && d.slot === null, d);
  await p.onFrame(6); d = (await p.st()).drill; const line = await p.drillLine(), secs = +(/(\d+) s$/.exec(line) || [])[1];
  check('finger on the frame: a slot is pending, at most one cycle, the jitter and 1.5 s ahead', d.dueSet && Number.isInteger(d.slot) && d.nextBeepIn > 0 && d.nextBeepIn <= 6000 + 3000 + 1500, d);
  const ahead = await p.page.evaluate(([seed, k]) => TDT.slotAt(seed, 6000, k) - Date.now(), [fnv('room 7'), d.slot]);
  check('the pending slot is a real slot of this code: its wall time is the one the page waits for', Math.abs(ahead - d.nextBeepIn) <= 17, [ahead, d.nextBeepIn]);
  check('the drill line reads "Rep 1 of 5 · next beep in N s", N from nextBeepIn', /^Rep 1 of 5 · next beep in \d+ s$/.test(line) && secs === Math.ceil(d.nextBeepIn / 1000), [line, d.nextBeepIn]);
  await p.offFrame(12);
  check('shared standby with the finger off the frame reads "Rep 1 of 5 · finger on the frame", no countdown', await p.drillLine() === 'Rep 1 of 5 · finger on the frame', await p.drillLine());
  await p.onFrame(12);
  check('finger back on the frame: the countdown line returns', /^Rep 1 of 5 · next beep in \d+ s$/.test(await p.drillLine()), await p.drillLine());
  let s = await sharedRun(p); const rows = await p.rows();
  check('all five reps ran and the results opened with the Class code row', s.drillResOpen && s.drillRuns === 1 && s.classCode === 'Room 7' && rows[0].join('|') === 'Class code|Room 7', rows);
  await p.again(); s = await p.st();
  check('Again keeps the code and starts another shared run', s.classCode === 'Room 7' && !s.drillResOpen && s.running && s.drill.id === 'lowready' && s.drill.shared === true && s.drill.phase === 'standby', s);
  await p.press1(at.results.change); s = await p.st();
  check('Change drill keeps the code (start screen, the button still names the class)', s.classCode === 'Room 7' && !s.running && await p.shown(at.start.ov) && /class Room 7/.test(await button(p)), await button(p));
  check('... and the picker field shows it', await field(p) === 'Room 7');
  await p.start();
  check('Start after Change drill is a shared run again', (await p.st()).drill.shared === true);
  await p.finish(); await p.tap(at.summary.newSession); s = await p.st();
  check('New session clears the code: none in memory, none on the button, none stored', s.classCode === '' && !/class/i.test(await button(p)) && /Low Ready/.test(await button(p)) && await p.stored(KEY) === null, await button(p));
  check('... and the picker field is empty', await field(p) === '');
  await p.start(); await p.onFrame(6); s = await p.st();
  check('Start without a code: the run is not shared, no slot, and the line says "wait for the beep"', s.drill.shared === false && s.drill.slot === null && await p.drillLine() === 'Rep 1 of 5 · wait for the beep', s.drill);
});

test('a recorded shared run', { gravity: true, init: () => { navigator.canShare = undefined; } }, async p => {
  const LABEL = 'drill-low-ready-class';
  await enter(p, 'Roundtrip Class'); await p.tap(at.start.settings);
  check(`the recorder offers the ${LABEL} label`, await p.page.$$eval(at.settings.label + ' option', (os, l) => os.some(o => o.value === l), LABEL));
  const wall = () => p.page.evaluate(() => Date.now()), before = await wall(); await p.startRecording(LABEL); const after = await wall(); let s = await p.st();
  check('recording started with a shared drill in standby', s.recording && s.drill.id === 'lowready' && s.drill.shared && s.drill.phase === 'standby' && s.drill.rep === 0, s.drill);
  await sharedRun(p); await p.still(2); s = await p.st();
  check('all five reps ran live and the results opened', s.drillResOpen && s.drillRuns === 1 && s.paused, s);
  await p.changeDrill(); await p.tap(at.start.settings);
  const { json: rec } = await p.download(() => p.page.click(at.settings.save)), r = rec.log[0], res = TDT.replay(rec), run = res.state.drillRuns[0], of = k => rec.observed.filter(o => o[1] === k);
  check("the first log row is ['r', t, 'lowready', seed, wall], the only r row, with the seed of the code", rec.label === LABEL && r[0] === 'r' && r[2] === 'lowready' && r.length === 5 && r[3] === fnv('roundtrip class') && rec.log.filter(x => x[0] === 'r').length === 1, r);
  check('its wall is an integer: the wall clock at the start of the recorder', Number.isInteger(r[4]) && r[4] >= before && r[4] <= after, [before, r[4], after]);
  check('every pause/resume of the shared run logged a w row with an integer wall (zero or more)', rec.log.filter(x => x[0] === 'w').every(x => Number.isInteger(x[2])));
  check('observed has 5 drillBeep (reps 1-5), 4 drillCue, 1 drillEnd, 0 drillCancel', of('drillBeep').map(o => o[2]).join() === '1,2,3,4,5' && of('drillCue').length === 4 && of('drillEnd').length === 1 && !of('drillCancel').length, rec.observed);
  check('replay in Node reproduces the live events exactly', JSON.stringify(rec.observed) === JSON.stringify(res.packed), { live: rec.observed, replay: res.packed });
  check('the replayed run is shared, five reps, each with a slot; every beep lands on its slot (within one frame)', !!run && run.shared && run.reps.length === 5 &&
    run.reps.every((x, i) => { const late = of('drillBeep')[i][0] + (r[4] - r[1]) - TDT.slotAt(r[3], CYCLE, x.slot); return x.shared && late >= -1 && late <= 17; }), run && run.reps);
});

test('a beep on the real clock', { real: true, settings: { classCycleMs: 6000 } }, async p => {
  await enter(p, 'Room 7'); await p.start(); await p.onFrame(1); await p.live(1, 13000);
  const { slot, now } = await p.page.evaluate(() => ({ slot: window.__tdt().drill.slot, now: Date.now() })), due = TDT.slotAt(fnv('room 7'), 6000, slot);
  check("rep 1 beeped on the shared slot (the page saw rep 1 within 250 ms after the slot's wall time, never before it)", (await p.st()).drill.rep === 1 && now >= due - 20 && now - due < 250, [now, due]);
});
