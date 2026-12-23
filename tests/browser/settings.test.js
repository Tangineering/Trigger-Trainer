// Settings and Advanced: which setting is where, what is stored, what a reload keeps, the sensitivity presets, Restore defaults
// (docs/spec/page.md, D-181).
const { test, check, at } = require('../lib/page.js');
const { audit, SIZES } = require('../lib/audit.js');
const { DEFAULTS } = require('../../engine.js');
const KEY = 'tdt.settings.v2', json = JSON.stringify;

test('start screen', async p => {
  check('start screen warns about loud sounds', /loud/i.test(await p.text(at.start.warning)));
  await (await p.page.$(at.start.testSound)).scrollIntoViewIfNeeded();
  const b = await (await p.page.$(at.start.testSound)).boundingBox();
  await p.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.page.mouse.down();
  await p.page.waitForFunction(() => window.__tdt().alarmSound, null, { polling: 20, timeout: 3000 }).catch(() => {});   // the sound starts in real time
  let s = await p.st();
  check('holding Test sound plays the alarm', s.alarmSound === 'move', s);
  await p.set(at.start.volume, '0.35');
  check('start-screen volume slider sets the app volume', await p.stored(KEY) === json({ volume: 0.35 }));
  check('settings volume slider shows the same value', await p.value(at.slider('volume')) === 0.35);
  await p.page.mouse.up(); await p.wait(50); s = await p.st();
  check('releasing Test sound stops it', s.alarmSound === null && !s.running, s);
});

test('storage', async p => {                              // D-64: only changed settings are stored
  await p.set(at.start.volume, '0.35'); await p.reload();
  check('reload keeps the changed volume', await p.value(at.start.volume) === 0.35);
  await p.set(at.start.volume, String(DEFAULTS.volume));
  check('volume back to its default removes the stored key', await p.stored(KEY) === null);
  await p.setSlider('beepHz', 1500);
  check('a moved beep slider is stored under its own key only (D-64)', await p.stored(KEY) === json({ beepHz: 1500 }));
  await p.setSlider('beepHz', 1650);
  check('the beep slider back at its default drops the key', await p.stored(KEY) === null);
  await p.setSlider('beepHz', 1500); await p.restoreDefaults();
  check('Restore defaults removes the stored key', await p.stored(KEY) === null);
  await p.set(at.start.volume, '0.35'); await p.restoreDefaults(); await p.reload();
  check('after Restore defaults a reload keeps the default volume', await p.value(at.start.volume) === DEFAULTS.volume);
  check('180 limit slider goes down to 30° (D-84)', await p.page.$eval(at.slider('limit180Deg'), e => e.min) === '30');
  const beeps = await p.page.$$eval(at.advanced.panel('beeps') + ' input[type=range]', els => els.map(e => e.dataset.k + '=' + e.value));
  check('Drill beeps has the pitch and the length of the start beep, at 1650 Hz and 350 ms', beeps.join() === 'beepHz=1650,beepMs=350', beeps);
});

test('old saves', async p => {                            // the stored forms of earlier versions, D-66 and WQ-064
  const seed = async (k, o) => { await p.page.evaluate(([k, o]) => { localStorage.clear(); if (k) localStorage.setItem(k, JSON.stringify(o)); }, [k, o]); await p.reload(); };
  const pull = () => p.value(at.slider('pullPx'));
  await seed('tdt.settings.v1', { jerkMs: 500, volume: 0.35, requireFlat: true });
  check('v1 save migrates to the changed settings only', await p.stored(KEY) === json({ volume: 0.35 }) && await p.stored('tdt.settings.v1') === null);
  await seed('tdt.settings.v1', { pullPx: 35, jerkMs: 500, volume: 0.35 });
  check('v1 save with 35 px: travel is 60 px, the volume is kept', await pull() === 60 && await p.stored(KEY) === json({ volume: 0.35 }), [await pull(), await p.stored(KEY)]);
  await seed('tdt.settings.v1', { pullPx: 40 });
  check('v1 save with another travel (40 px) keeps it', await pull() === 40 && await p.stored(KEY) === json({ pullPx: 40 }), await p.stored(KEY));
  await seed(KEY, { volume: 0.35, pullPx: 35 });
  check('v2 save with 35 px: travel is 60 px, the volume is kept', await pull() === 60 && await p.stored(KEY) === json({ volume: 0.35 }), [await pull(), await p.stored(KEY)]);
  await seed(KEY, { pullPx: 35 });
  check('v2 save with only the 35 px: the stored key is gone', await pull() === 60 && await p.stored(KEY) === null, await p.stored(KEY));
  await p.setSlider('pullPx', 35); await p.reload(); await p.reload();
  check('35 px chosen after that stays over reloads', await pull() === 35 && await p.stored(KEY) === json({ pullPx: 35 }), [await pull(), await p.stored(KEY)]);
  await seed(); await p.setSlider('pullPx', 35); await p.reload();
  check('35 px chosen on a new phone stays', await pull() === 35, await pull());
  await seed('tdt.settings.v1', { classCycleMs: 12000, volume: 0.35 });
  check('v1 save with a class cycle (D-165): only the volume is kept', await p.stored(KEY) === json({ volume: 0.35 }), await p.stored(KEY));
});

// A damaged save must not reach the engine or the sound: a text as the volume made Start fail (AudioParam).
test('damaged saves', { settings: { volume: 'loud', moveDps: { a: 1 }, hand: 'both', beepHz: 1500 } }, async p => {
  const load = o => p.page.evaluate(([k, o]) => { localStorage.setItem(k, JSON.stringify(o)); TT.loadSettings(); return { ...TT.S }; }, [KEY, o]);
  await p.start(); await p.onFrame(6);
  check('Start works, and the trainer runs with its alarms', await p.sign().then(s => s.startsWith('SAFE TO MOVE')), await p.sign());
  const NUMBERS = { moveDps: [5, 90], moveAcc: [0.3, 5], offFrameDeg: [1, 20], graceMs: [0, 1000], jerkMs: [100, 1500], limit180Deg: [30, 90], pullPx: [15, 100], steadyDeg: [0.2, 3], volume: [0, 1], beepHz: [500, 3000], beepMs: [100, 1000] };
  const CHOICES = { hand: ['left', 'right'], axisMode: ['auto', 'spec', 'ios'], rule180: [true, false], debug: [true, false], flipH: [true, false], flipV: [true, false] };
  check('every setting is in one of the two lists', Object.keys({ ...NUMBERS, ...CHOICES }).sort().join() === Object.keys(DEFAULTS).filter(k => k !== 'classCycleMs').sort().join());
  const wrong = [], lost = [];
  const see = async (k, v, ok, list) => { const s = await load({ [k]: v, flipH: k !== 'flipH' || v }), want = { ...DEFAULTS, flipH: true, [k]: ok ? v : DEFAULTS[k] }; if (json(s) !== json(want)) list.push([k, v, s[k]]); };
  for (const k of Object.keys({ ...NUMBERS, ...CHOICES })) for (const v of ['loud', '', '25', null, {}, [], [1], ...(CHOICES[k] ? [0, 1] : [true, false])]) await see(k, v, false, wrong);
  for (const [k, [min, max]] of Object.entries(NUMBERS)) { for (const v of [min - 1, max + 1, -1e9, 1e300]) await see(k, v, false, wrong); for (const v of [min, max, (min + max) / 2 + .013]) await see(k, v, true, lost); }
  for (const [k, vs] of Object.entries(CHOICES)) for (const v of vs) await see(k, v, true, lost);
  check('a wrong type or a value out of range gives the default of that setting only', wrong.length === 0, wrong);
  check('every value that the page of 0.18.1 could store stays exactly the same', lost.length === 0, lost);
  for (const o of ['text', 5, null, [], [1]]) check(`a save that is ${json(o)} gives the defaults`, json(await load(o)) === json(DEFAULTS));
  await p.page.evaluate(k => localStorage.setItem(k, '{"volume":'), KEY); check('and so does one that is cut off', json(await p.page.evaluate(() => { TT.loadSettings(); return { ...TT.S }; })) === json(DEFAULTS));
});

// D-165: the class code is gone. A phone that used it starts normally, and nothing of it comes back.
const CLASS = /class ?code|class ?cycle|· class |same code/i;
test('stored class settings', { drill: 'lowready', settings: { volume: 0.35, classCycleMs: 12000 }, storage: { 'tdt.classCode': 'Room 7' } }, async p => {
  const old = () => p.page.evaluate(() => Object.entries(localStorage).filter(([k, v]) => /class/i.test(k + v)));
  check('load removes the code and the cycle, and keeps the volume and the drill', !(await old()).length && await p.stored(KEY) === json({ volume: 0.35 }) && await p.value(at.start.volume) === 0.35 && (await p.st()).drillSel === 'lowready', await old());
  await p.setSlider('beepHz', 1500); await p.reload();
  check('a later change does not store the cycle again', !(await old()).length && await p.stored(KEY) === json({ volume: 0.35, beepHz: 1500 }), await p.stored(KEY));
  await p.start(); await p.onFrame(6); const s = await p.st();
  check('Low Ready runs as the ordinary drill', s.drill.phase === 'standby' && s.drill.dueSet && await p.sign() === 'WAIT FOR THE BEEP | 2 Low Ready, Muzzle low', s.drill);
  await p.liftAll(); await p.openSettings(); await p.page.evaluate(() => { navigator.canShare = undefined; });
  await p.startRecording('drill-low-ready'); await p.onFrame(6);
  const { json: rec } = await p.download(() => p.page.click(at.trainer.rec)), r = rec.log.filter(x => x[0] === 'r');
  check('a new recording has no class data: four values in the r row, no w row, the default cycle', r.length === 1 && r[0].length === 4 && !rec.log.some(x => x[0] === 'w') && rec.settings.classCycleMs === DEFAULTS.classCycleMs, r);
  await p.page.evaluate(k => localStorage.setItem(k, JSON.stringify({ classCycleMs: 6000 })), KEY); await p.reload();
  check('a save with only the cycle: the stored key is gone', await p.stored(KEY) === null, await p.stored(KEY));
});

test('no text or control names a class code', { drill: 'lowready' }, async p => {
  // Everything a person or a screen reader can get: text, attributes and options of the whole page, hidden screens too.
  const found = () => p.page.evaluate(re => [...document.body.querySelectorAll('*')].filter(e => !/^(SCRIPT|STYLE)$/i.test(e.tagName))
    .flatMap(e => [...e.attributes].map(a => a.value).concat([...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data))).filter(v => new RegExp(re, 'i').test(v)), CLASS.source + '|ready-class');
  let hits = await found();
  await p.openPicker(); hits = hits.concat(await found());
  for (const id of ['freestyle', 'lowready', 'box', 'bill', 'transitions']) { await p.tap(at.picker.how(id)); hits = hits.concat(await found()); await p.tap(at.drill.back, 550); }
  check('the drill list and the drill page have no input field', !(await p.page.$$(`${at.picker.ov} input, ${at.drill.ov} input`)).length); await p.tap(at.picker.back);
  await p.tap(at.start.how); for (let i = 0; i < 7; i++) { hits = hits.concat(await found()); await p.tap(at.tutorial.next); }
  hits = hits.concat(await found()); await p.tap(at.tutorial.done);
  await p.openAdvanced('recording');
  const labels = await p.page.$$eval(at.advanced.label + ' option', os => os.map(o => o.value));
  for (const l of labels) { await p.page.selectOption(at.advanced.label, l); hits = hits.concat(await found()); }
  check('no class code and no Class cycle on any screen, picker entry, tutorial step or recorder label', !hits.length && labels.includes('drill-low-ready'), hits);
});

test('the angle from downrange is live', async p => {       // the engine is paused in Settings, but the instructor turns the phone there
  await p.start(); await p.setDownrange(); await p.openAdvanced('rule180'); const angle = async () => +((await p.text(at.advanced.live180)).match(/^Muzzle (\d+)° from downrange$/) || [])[1], was = await angle();
  await p.motion(60, 0, 62); const turned = await angle(); await p.resume(); const s = await p.st();
  check('it follows the phone, and agrees with the trainer', was === 0 && turned > 50 && turned < 70 && Math.abs(s.dev180 - turned) < 2, [was, turned, s.dev180]);
});

test('sensitivity', async p => {                          // D-91: a preset writes three sliders
  const keys = ['moveDps', 'moveAcc', 'offFrameDeg'], sens = () => p.chosen(at.settings.sensitivity), choose = v => p.press1(at.settings.sensitivity(v));
  const values = async () => (await Promise.all(keys.map(k => p.value(at.slider(k))))).join('/'), texts = async () => (await Promise.all(keys.map(k => p.sliderText(k)))).join(' ');
  const order = async t => (await p.page.$$eval(at.advanced.panel(t) + ' input[type=range]', els => els.map(e => e.dataset.k))).join();
  check('Alarm limits: moveDps, moveAcc, offFrameDeg, graceMs; Trigger: pullPx, steadyDeg, jerkMs', await order('alarm') === 'moveDps,moveAcc,offFrameDeg,graceMs' && await order('trigger') === 'pullPx,steadyDeg,jerkMs', [await order('alarm'), await order('trigger')]);
  check('on Default; Custom does not show', await sens() === 'default' && !(await p.shown(at.settings.sensitivity('custom'))));
  await choose('low');
  check('selecting Low sets the sliders to 32.5 / 1.95 / 6.5', await values() === '32.5/1.95/6.5', await values());
  check('under Low the outputs read 32.5 °/s, 1.95 m/s², 6.5°', await texts() === '32.5 °/s 1.95 m/s² 6.5°' && await p.sliderText('graceMs') === '300 ms', await texts());
  check('under Low localStorage holds exactly the three slider keys, no preset key', await p.stored(KEY) === json({ moveDps: 32.5, moveAcc: 1.95, offFrameDeg: 6.5 }), await p.stored(KEY));
  await choose('default');
  check('selecting Default drops the three keys (D-64)', await p.stored(KEY) === null, await p.stored(KEY));
  check('under Default the outputs read 25 °/s, 1.5 m/s², 5°', await texts() === '25 °/s 1.5 m/s² 5°', await texts());
  await choose('high');
  check('selecting High sets the sliders to 17.5 / 1.05 / 3.5', await values() === '17.5/1.05/3.5' && await sens() === 'high', await values());
  await p.setSlider('moveDps', 20);
  check('High, then sliding moveDps to 20 shows Custom', await sens() === 'custom' && await p.shown(at.settings.sensitivity('custom')) && await p.sliderText('moveDps') === '20 °/s', await sens());
  await p.setSlider('moveDps', 17.5);
  check('sliding moveDps back to 17.5 shows High again', await sens() === 'high', await sens());
  await p.press1(at.settings.sensitivity('default')); check('no change in Advanced', !(await p.shown(at.settings.changed)));
  await p.setSlider('moveDps', 20); await choose('high'); check('nor with High', !(await p.shown(at.settings.changed)));
  await p.setSlider('moveDps', 20); await p.press1(at.settings.flash('on')); check('Custom limits are a change in Advanced', await p.shown(at.settings.changed));
  await p.restoreDefaults();
  check('Restore defaults returns it to Default', await sens() === 'default' && await p.sliderText('moveDps') === '25 °/s' && await p.stored(KEY) === null, await sens());
  // The running engine takes a preset over at once.
  await p.start(); await p.onFrame(); await choose('high'); await p.offFrame(30);
  const quiet = !(await p.st()).alarmActive; await p.wobble(20, 25, 0); const s = await p.st();
  check('High reaches the running engine: a 20 °/s burst off the frame alarms', quiet && s.alarmActive && s.alarmReason === 'move' && s.devOff < 3.5, s);
});

test('Restore defaults while training', async p => {
  await p.start(); await p.setDownrange(); await p.onFrame(); await p.offFrame(); await p.press();
  let s = await p.st();
  check('set-up: one shot, downrange set', s.shots === 1 && s.refSet, s);
  await p.openSettings(); await p.setSlider('pullPx', 100); await p.press1(at.settings.hand('left')); await p.tap(at.settings.advanced);
  await p.restoreDefaults(); s = await p.st();
  check('Restore defaults keeps the shots, the totals and downrange', s.shots === 1 && s.summary.shots === 1 && s.refSet && await p.value(at.slider('pullPx')) === 60 && await p.chosen(at.settings.hand) === 'right', s);
  await p.resume(); await p.onFrame(); await p.offFrame(); await p.press(); s = await p.st();
  check('... and the same engine uses the restored values (a 70 px pull fires, right-handed)', s.shots === 2, s);
});

// D-181: four settings for the student, the rest on Advanced.
test('the four settings', async p => {
  await p.tap(at.start.settings, 550); const heads = await p.page.$$eval(at.settings.ov + ' h2', es => es.map(e => e.textContent));
  check('hand, volume, sensitivity and flash, and no other control', heads.join() === 'Shooting hand,Volume 80%,Movement alarm sensitivity,Screen flash on each shot' && (await p.page.$$(at.settings.ov + ' :is(input, select)')).length === 1, heads);
  await p.tap(at.settings.hand('left')); await p.tap(at.settings.sensitivity('low')); await p.tap(at.settings.flash('off')); await p.set(at.slider('volume'), '0.5');
  check('a tap changes each of them', await p.stored(KEY) === json({ hand: 'left', moveDps: 32.5, moveAcc: 1.95, offFrameDeg: 6.5, volume: 0.5 }) && await p.stored('tdt.shotFlash') === 'off' && await p.text(at.settings.volumeText) === '50%', await p.stored(KEY));
  check('these are not a change in Advanced', !(await p.shown(at.settings.changed)));
  await p.tap(at.settings.advanced); await p.tap(at.advanced.tab('rule180')); await p.setSlider('limit180Deg', 70); await p.tap(at.advanced.done);
  check('Done leads back to Settings, which says that Advanced has a change', (await p.st()).screen === 'settings' && await p.shown(at.settings.changed));
  await p.tap(at.settings.advanced); await p.setSlider('moveDps', 40); await p.tap(at.advanced.done, 50); await p.tap(at.settings.flash('on'), 20);
  check('it shows a limit that was moved there, and takes no tap in the first half second', await p.chosen(at.settings.sensitivity) === 'custom' && await p.chosen(at.settings.flash) === 'off');
  await p.wait(500); await p.tap(at.settings.sensitivity('low'));
  await p.tap(at.settings.done); await p.reload();
  check('all is there after a reload', await p.chosen(at.settings.hand) === 'left' && await p.chosen(at.settings.sensitivity) === 'low' && await p.chosen(at.settings.flash) === 'off' && await p.value(at.slider('limit180Deg')) === 70 && await p.value(at.slider('volume')) === 0.5);
});

test('a double tap on Settings changes nothing', async p => {
  await p.tap(at.start.settings, 50); for (const b of [at.settings.sensitivity('low'), at.settings.hand('left'), at.settings.flash('off')]) await p.tap(b, 20);
  check('the choices take no tap in the first half second', await p.stored(KEY) === null && await p.stored('tdt.shotFlash') === null, await p.stored(KEY));
  await p.wait(500); await p.tap(at.settings.sensitivity('low')); check('then they do', await p.chosen(at.settings.sensitivity) === 'low');
});

test('Advanced', async p => {
  await p.openAdvanced('alarm'); await p.wait(550); const all = await p.page.$$eval(`${at.settings.ov} input, ${at.advanced.ov} input[type=range]`, es => es.map(e => e.dataset.k));
  for (const [t, b, k, v] of [['rule180', at.advanced.rule180('off'), 'rule180', false], ['sensors', at.advanced.axisMode('spec'), 'axisMode', 'spec'], ['sensors', at.advanced.debug('on'), 'debug', true], ['axis', at.advanced.flipV, 'flipV', true], ['axis', at.advanced.flipH, 'flipH', true]]) {
    await p.tap(at.advanced.tab(t)); await p.tap(b); all.push(k); const o = JSON.parse(await p.stored(KEY));
    check(`${t}: a tap sets ${k}`, o[k] === v && await p.page.getAttribute(b, 'aria-pressed') === 'true', o);
  }
  await p.tap(at.advanced.done); await p.tap(at.settings.done); await p.start(); check('Values on the trainer: they show there', await p.shown(at.trainer.debug) && /^rot /.test(await p.text(at.trainer.debug))); await p.openAdvanced('sensors');
  all.push('hand'); const missing = Object.keys(DEFAULTS).filter(k => k !== 'classCycleMs' && !all.includes(k));
  check('every stored setting has a control', missing.length === 0 && all.length === Object.keys(DEFAULTS).length - 1, [missing, all]);
  await p.tap(at.advanced.tab('alarm')); await p.page.focus(at.slider('graceMs')); const tip = at.advanced.panel('alarm') + ' .tip', help = await p.text(tip);
  await p.tap(at.advanced.tab('trigger')); await p.tap(at.advanced.tab('alarm'));
  check('a slider in use has its help; another panel and back brings the first text', /leaves the frame/.test(help) && /^Low, Default and High/.test(await p.text(tip)), [help, await p.text(tip)]);
  const panels = await p.page.$$eval(at.advanced.ov + ' [data-panel]', es => es.filter(e => e.getClientRects().length).map(e => e.dataset.panel)); check('one panel shows', panels.join() === 'alarm', panels);
  await p.setSlider('moveDps', 30); await p.tap(at.advanced.done, 550); await p.tap(at.settings.sensitivity('custom'));
  check('Custom leads to its values', (await p.st()).screen === 'advanced' && await p.shown(at.advanced.panel('alarm')) && await p.value(at.slider('moveDps')) === 30);
});

test('the question before Restore defaults', { settings: { pullPx: 40, volume: 0.35 } }, async p => {
  const was = await p.stored(KEY); await p.openAdvanced('restore');
  check('the first tap only asks, and says what else changes', await p.stored(KEY) === was && await p.text(at.advanced.question) === 'Restore all defaults?' && /the hand, the volume/.test(await p.text(at.advanced.panel('restore'))));
  const under = await p.page.evaluate(([a, b]) => { const r = document.querySelector(a).getBoundingClientRect(); return !document.querySelector(b).contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }, [at.advanced.tab('restore'), at.advanced.restore]);
  check('a double tap does not answer it', under); await p.tap(at.advanced.done); check('Done leaves everything', await p.stored(KEY) === was);
  await p.openAdvanced('restore'); await p.tap(at.advanced.restore);
  check('a screen reader hears the answer: it has the focus', await p.page.evaluate(q => document.activeElement === document.querySelector(q), at.advanced.question));
  const gain = await p.page.evaluate(() => TT.Snd.master.gain.value); check('the sound has the default volume at once', Math.abs(gain - DEFAULTS.volume) < 1e-6, gain);
  check('the second tap restores, and the page says so', await p.stored(KEY) === null && await p.text(at.advanced.question) === 'Defaults restored' && !(await p.shown(at.advanced.restore)));
  await p.tap(at.advanced.tab('alarm')); await p.tap(at.advanced.tab('restore')); check('later it asks again', await p.shown(at.advanced.restore));
});

// What the pages of 0.18.1 and of 2026-12-22 stored when every setting was changed by hand; both wrote the same text.
const EVERY = { hand: 'left', moveDps: 31.5, moveAcc: 2.05, graceMs: 425, offFrameDeg: 7.5, jerkMs: 550, rule180: false, limit180Deg: 65, pullPx: 47, steadyDeg: 1.15, volume: 0.35, debug: true,
  axisMode: 'ios', flipH: true, flipV: true, beepHz: 1900, beepMs: 500 };
test('a save of an earlier release', { settings: EVERY, storage: { 'tdt.shotFlash': 'off', 'tdt.drill': 'box' } }, async p => {
  const text = await p.stored(KEY), S = await p.page.evaluate(() => ({ ...TT.S })); check('every value loads', Object.entries(EVERY).every(([k, v]) => S[k] === v) && Object.keys(EVERY).length === Object.keys(DEFAULTS).length - 1, S);
  const shown = [await p.chosen(at.settings.hand), await p.chosen(at.settings.sensitivity), await p.chosen(at.settings.flash), await p.chosen(at.advanced.rule180), await p.chosen(at.advanced.axisMode), await p.chosen(at.advanced.debug), await p.text(at.advanced.flipV), await p.text(at.advanced.flipH)].join();
  check('the screens show them', shown === 'left,custom,off,off,ios,on,Flip up/down: on,Flip left/right: on' && await p.sliderText('limit180Deg') === '65°' && await p.sliderText('jerkMs') === '550 ms', shown);
  await p.openAdvanced('alarm'); for (const t of ['trigger', 'rule180', 'beeps', 'sensors', 'axis', 'recording', 'restore']) await p.tap(at.advanced.tab(t)); await p.tap(at.advanced.done); await p.tap(at.settings.done); await p.reload();
  check('a look at every panel stores nothing else', await p.stored(KEY) === text && (await p.st()).drillSel === 'box', await p.stored(KEY));
});

test('no decision number in a text', async p => {
  const found = async () => p.page.evaluate(() => [...document.body.querySelectorAll('*')].filter(e => !/^(SCRIPT|STYLE)$/i.test(e.tagName)).flatMap(e => [...e.attributes].map(a => a.value).concat([...e.childNodes].filter(n => n.nodeType === 3).map(n => n.data))).filter(v => /\b(D|WQ|Q|I)-\d/.test(v)));
  await p.openAdvanced('alarm'); const hits = await found();
  for (const s of await p.page.$$(at.advanced.ov + ' input[type=range]')) { await s.evaluate(e => e.dispatchEvent(new Event('focus'))); hits.push(...await found()); }
  check('on any screen, and in the help of any slider', !hits.length, hits);
});

const share = () => { navigator.canShare = () => true; navigator.share = () => Promise.reject(new DOMException('no', 'AbortError')); };
for (const size of SIZES) for (const hand of ['right', 'left']) test(`fits ${size.name}, ${hand} hand`, { size: size.size, settings: { hand }, init: share }, async p => {
  await size.insets(p); const pictures = { '852x340': hand === 'right' ? ['settings', 'custom', 'alarm', 'rule180', 'recording'] : ['settings', 'rule180'], '667x331': ['settings', 'alarm', 'rule180', 'sensors', 'axis', 'restore'], '390x700': ['settings', 'rule180'] }[size.name] || [];
  const see = async (name, ov = at.advanced.ov) => { const bad = await audit(p, ov); check(`${name}: nothing is cut off, too small or under the notch, and nothing scrolls`, bad.length === 0, bad); if (size.shot && (hand === 'right' || size.shot === 'both') && pictures.includes(name)) await p.shoot('wq-079', `${name}-${size.name}-${hand}`); };
  await p.tap(at.start.settings); await see('settings', at.settings.ov); const done = await p.page.$eval(at.settings.done, e => { const r = e.getBoundingClientRect(); return (r.left + r.right) / 2 / innerWidth; });
  check('Done is at the muzzle', size.size[0] < size.size[1] || (hand === 'right' ? done > .75 : done < .25), done);
  await p.tap(at.settings.advanced);
  for (const t of await p.page.$$eval(at.advanced.tabs, es => es.map(e => e.dataset.tab))) {
    await p.tap(at.advanced.tab(t)); await see(t);
    for (const s of await p.page.$$(at.advanced.panel(t) + ' input[type=range]')) { await s.focus(); await see(`${t}, help`); }
  }
  await p.setSlider('moveDps', 32.5); await p.setSlider('limit180Deg', 60); await p.tap(at.advanced.done); await see('custom', at.settings.ov); await p.tap(at.settings.done);
  await p.turnPhone([852, 340]); await p.startRecording('drill-transitions'); await p.wait(300); await p.tap(at.trainer.rec); await p.turnPhone(size.size); await see('last recording');
  for (const id of await p.page.$$eval(at.advanced.label + ' option', os => os.map(o => o.value))) { await p.page.selectOption(at.advanced.label, id); await see(`hint ${id}`); }
  await p.page.evaluate(() => { TDT.axisMismatch = () => 'y/z/x'; }); await p.tap(at.advanced.tab('sensors')); await see('the notice about the axis order');
});

// Private mode or a blocked site: every access to the storage throws.
test('storage blocked', { init: 'Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } });' }, async p => {
  check('the page starts with the default settings', await p.value(at.slider('pullPx')) === DEFAULTS.pullPx && (await p.st()).drillSel === 'freestyle');
  await p.choose('bill'); await p.openSettings(); await p.setSlider('pullPx', 60); await p.press1(at.settings.flash('off')); await p.resume();
  const s = await p.st(); check('a drill and a setting can still be chosen', s.running && s.drill.id === 'bill' && !s.shotFlash && await p.value(at.slider('pullPx')) === 60, s);
  await p.openAdvanced(); await p.restoreDefaults(); check('Restore defaults works', await p.value(at.slider('pullPx')) === DEFAULTS.pullPx && (await p.st()).shotFlash);
});
