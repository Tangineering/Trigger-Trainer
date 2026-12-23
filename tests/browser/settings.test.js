// Settings: what is stored, what a reload keeps, the sensitivity presets, Restore defaults (docs/spec/page.md).
const { test, check, at } = require('../lib/page.js');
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
  await p.setSlider('beepHz', 1500); await p.press1(at.settings.restore);
  check('Restore defaults removes the stored key', await p.stored(KEY) === null);
  await p.set(at.start.volume, '0.35'); await p.press1(at.settings.restore); await p.reload();
  check('after Restore defaults a reload keeps the default volume', await p.value(at.start.volume) === DEFAULTS.volume);
  check('180 limit slider goes down to 30° (D-84)', await p.page.$eval(at.slider('limit180Deg'), e => e.min) === '30');
  const others = await p.page.$$eval(at.settings.otherSliders + ' input[type=range]', els => els.map(e => e.dataset.k + (e.dataset.k === 'volume' ? '' : '=' + e.value)));
  check('Other section starts with volume and the start-beep pitch and length at 1650 Hz / 350 ms', others.slice(0, 3).join() === 'volume,beepHz=1650,beepMs=350', others);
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

// D-165: the class code is gone. A phone that used it starts normally, and nothing of it comes back.
const CLASS = /class ?code|class ?cycle|· class |same code/i;
test('stored class settings', { drill: 'lowready', settings: { volume: 0.35, classCycleMs: 12000 }, storage: { 'tdt.classCode': 'Room 7' } }, async p => {
  const old = () => p.page.evaluate(() => Object.entries(localStorage).filter(([k, v]) => /class/i.test(k + v)));
  check('load removes the code and the cycle, and keeps the volume and the drill', !(await old()).length && await p.stored(KEY) === json({ volume: 0.35 }) && await p.value(at.start.volume) === 0.35 && (await p.st()).drillSel === 'lowready', await old());
  await p.setSlider('beepHz', 1500); await p.reload();
  check('a later change does not store the cycle again', !(await old()).length && await p.stored(KEY) === json({ volume: 0.35, beepHz: 1500 }), await p.stored(KEY));
  await p.start(); await p.onFrame(6); const s = await p.st();
  check('Low Ready runs as the ordinary drill', s.drill.phase === 'standby' && s.drill.dueSet && await p.sign() === 'WAIT FOR THE BEEP | 2 Low Ready, Rep 1 of 5', s.drill);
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
  for (const id of ['freestyle', 'lowready', 'box', 'bill', 'transitions']) { await p.tap(at.picker.how(id)); hits = hits.concat(await found()); await p.tap(at.drill.back); }
  check('the drill list and the drill page have no input field', !(await p.page.$$(`${at.picker.ov} input, ${at.drill.ov} input`)).length); await p.tap(at.picker.back);
  await p.tap(at.start.how); for (let i = 0; i < 7; i++) { hits = hits.concat(await found()); await p.tap(at.tutorial.next); }
  hits = hits.concat(await found()); await p.tap(at.tutorial.skip);
  await p.tap(at.start.settings);
  const labels = await p.page.$$eval(at.settings.label + ' option', os => os.map(o => o.value));
  for (const l of labels) { await p.page.selectOption(at.settings.label, l); hits = hits.concat(await found()); }
  check('no class code and no Class cycle on any screen, picker entry, tutorial step or recorder label', !hits.length && labels.includes('drill-low-ready'), hits);
  const keys = await p.page.$$eval(at.settings.otherSliders + ' input[type=range]', els => els.map(e => e.dataset.k).join());
  check('the Other section ends with the start-beep length', keys === 'volume,beepHz,beepMs', keys);
});

test('the angle from downrange is live', async p => {       // the engine is paused in Settings, but the instructor turns the phone there
  await p.start(); await p.setDownrange(); await p.openSettings(); const angle = async () => +((await p.text(at.settings.live180)).match(/^muzzle (\d+)° from downrange$/) || [])[1], was = await angle();
  await p.motion(60, 0, 62); const turned = await angle(); await p.resume(); const s = await p.st();
  check('it follows the phone, and agrees with the trainer', was === 0 && turned > 50 && turned < 70 && Math.abs(s.dev180 - turned) < 2, [was, turned, s.dev180]);
});

test('sensitivity', async p => {                          // D-91: a preset writes three sliders
  const keys = ['moveDps', 'moveAcc', 'offFrameDeg'], sens = () => p.value(at.settings.sensitivity);
  const values = async () => (await Promise.all(keys.map(k => p.value(at.slider(k))))).join('/'), texts = async () => (await Promise.all(keys.map(k => p.sliderText(k)))).join(' ');
  const order = await p.page.$$eval(at.settings.firstSliders + ' input[type=range]', els => els.map(e => e.dataset.k).join());
  check('Movement alarm slider order is moveDps, moveAcc, offFrameDeg, graceMs, jerkMs', order === 'moveDps,moveAcc,offFrameDeg,graceMs,jerkMs', order);
  check('Overall sensitivity drop-down sits above the Movement alarm sliders, on Default', await sens() === 'default' &&
    await p.page.evaluate(([a, b]) => !!(document.querySelector(a).compareDocumentPosition(document.querySelector(b)) & Node.DOCUMENT_POSITION_FOLLOWING), [at.settings.sensitivity, at.settings.firstSliders]));
  await p.set(at.settings.sensitivity, 'low');
  check('selecting Low sets the sliders to 32.5 / 1.95 / 6.5', await values() === '32.5/1.95/6.5', await values());
  check('under Low the outputs read 32.5 °/s, 1.95 m/s², 6.5 °', await texts() === '32.5 °/s 1.95 m/s² 6.5 °' && await p.sliderText('graceMs') === '300 ms', await texts());
  check('under Low localStorage holds exactly the three slider keys, no preset key', await p.stored(KEY) === json({ moveDps: 32.5, moveAcc: 1.95, offFrameDeg: 6.5 }), await p.stored(KEY));
  await p.set(at.settings.sensitivity, 'default');
  check('selecting Default drops the three keys (D-64)', await p.stored(KEY) === null, await p.stored(KEY));
  check('under Default the outputs read 25 °/s, 1.5 m/s², 5 °', await texts() === '25 °/s 1.5 m/s² 5 °', await texts());
  await p.set(at.settings.sensitivity, 'high');
  check('selecting High sets the sliders to 17.5 / 1.05 / 3.5', await values() === '17.5/1.05/3.5' && await sens() === 'high', await values());
  await p.setSlider('moveDps', 20);
  check('High, then sliding moveDps to 20 shows Custom', await sens() === 'custom' && await p.sliderText('moveDps') === '20 °/s', await sens());
  await p.setSlider('moveDps', 17.5);
  check('sliding moveDps back to 17.5 shows High again', await sens() === 'high', await sens());
  await p.press1(at.settings.restore);
  check('Restore defaults returns the drop-down to Default', await sens() === 'default' && await p.sliderText('moveDps') === '25 °/s' && await p.stored(KEY) === null, await sens());
  // The running engine takes a preset over at once.
  await p.start(); await p.onFrame(); await p.set(at.settings.sensitivity, 'high'); await p.offFrame(30);
  const quiet = !(await p.st()).alarmActive; await p.wobble(20, 25, 0); const s = await p.st();
  check('High reaches the running engine: a 20 °/s burst off the frame alarms', quiet && s.alarmActive && s.alarmReason === 'move' && s.devOff < 3.5, s);
});

test('Restore defaults while training', async p => {
  await p.start(); await p.setDownrange(); await p.onFrame(); await p.offFrame(); await p.press();
  let s = await p.st();
  check('set-up: one shot, downrange set', s.shots === 1 && s.refSet, s);
  await p.openSettings(); await p.setSlider('pullPx', 100); await p.set(at.settings.hand, 'left');
  await p.page.click(at.settings.restore); s = await p.st();
  check('Restore defaults keeps the shots, the totals and downrange', s.shots === 1 && s.summary.shots === 1 && s.refSet && await p.value(at.slider('pullPx')) === 60 && await p.value(at.settings.hand) === 'right', s);
  await p.resume(); await p.onFrame(); await p.offFrame(); await p.press(); s = await p.st();
  check('... and the same engine uses the restored values (a 70 px pull fires, right-handed)', s.shots === 2, s);
});

// Private mode or a blocked site: every access to the storage throws.
test('storage blocked', { init: 'Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } });' }, async p => {
  check('the page starts with the default settings', await p.value(at.slider('pullPx')) === DEFAULTS.pullPx && (await p.st()).drillSel === 'freestyle');
  await p.choose('bill'); await p.openSettings(); await p.setSlider('pullPx', 60); await p.set(at.settings.shotFlash, false); await p.resume();
  const s = await p.st(); check('a drill and a setting can still be chosen', s.running && s.drill.id === 'bill' && !s.shotFlash && await p.value(at.slider('pullPx')) === 60, s);
  await p.openSettings(); await p.press1(at.settings.restore); check('Restore defaults works', await p.value(at.slider('pullPx')) === DEFAULTS.pullPx && (await p.st()).shotFlash);
});
