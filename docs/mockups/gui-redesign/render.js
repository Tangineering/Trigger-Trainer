/* Regenerates every PNG in images/. Run from the repository root: node docs/mockups/gui-redesign/render.js [filter]
   images/before/ holds screenshots of the current app; they are input for the compare sheets and are not regenerated.
   Every drawn screen is also audited (audit() in check.js); check.js covers all sizes, hands and flows. */
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const { chromium } = require(path.join(__dirname, '../../../node_modules/playwright')), { audit } = require('./check.js');
const OUT = path.join(__dirname, 'images'), only = process.argv[2];
const S = '667x331', P = '393x660', N = '892x360', C = { code: 'RANGE7', drill: 'lowready' }, down = true;
/* [name, screen, state, trainer state]; the number in the file name is the position in this list. */
const SHOTS = [
  ['home-landscape', 'home', {}], ['home-portrait', 'home', { size: P }], ['home-left-handed', 'home', { hand: 'left' }], ['home-class-link', 'home', C],
  ['join-class-no-code', 'join', { joinErr: true }], ['drill-list', 'drills', { drill: 'bill' }], ['drill-page-bill', 'drill.bill', {}], ['drill-page-low-ready-class-code', 'drill.lowready', C], ['drill-page-box', 'drill.box', {}],
  ['motion-before-iphone', 'permission', {}], ['motion-denied-iphone', 'denied.iphone', {}], ['motion-denied-android', 'denied.android', { size: N }], ['turn-the-phone', 'rotate', { size: P }],
  ['trainer-place-finger', 'trainer.place', {}], ['trainer-safe', 'trainer.safe', { down }], ['trainer-off-frame', 'trainer.off', { down }], ['trainer-on-trigger', 'trainer.trigger', { down }],
  ['trainer-shot-clean', 'trainer.shot', { down }, { shots: 1 }], ['trainer-shot-moved', 'trainer.moved', { down }, { shots: 2 }], ['trainer-shot-jerked', 'trainer.jerked', { down }, { shots: 3 }], ['trainer-movement-alarm', 'trainer.alarm', { down }],
  ['trainer-180-alarm', 'trainer.a180', { down }], ['trainer-180-alarm-finger-off', 'trainer.a180off', { down }], ['trainer-two-fingers', 'trainer.two', { down }], ['trainer-no-sound', 'trainer.nosound', { down }],
  ['trainer-no-motion-data', 'trainer.demo', { demo: true }], ['trainer-class-countdown', 'trainer.count', C, { rep: 2, n: 3 }], ['trainer-bill-live', 'trainer.again', { drill: 'bill', down }, { shots: 3 }], ['trainer-left-handed', 'trainer.trigger', { hand: 'left', down }],
  ['pause-bill', 'pause', { drill: 'bill', count: 12 }], ['pause-freestyle', 'pause', { count: 12 }], ['pause-freestyle-small-iphone', 'pause', { size: S, count: 12 }], ['pause-portrait', 'pause', { size: P, count: 12 }], ['pause-no-motion-data', 'pause', { demo: true, count: 3 }],
  ['results-bill', 'results.bill', { drill: 'bill' }], ['results-low-ready', 'results.lowready', C], ['session-finished', 'summary', { drill: 'bill' }], ['next-student', 'next', {}], ['settings', 'settings', {}], ['settings-advanced', 'advanced.alarm', {}],
  ['how-it-works-1-hold', 'how.1', {}], ['how-it-works-3-alarm', 'how.3', {}], ['how-it-works-7-pause', 'how.7', {}],
  ['instructor-join', 'instructor.join', C], ['instructor-run-freestyle', 'instructor.run', { drill: 'freestyle' }], ['instructor-run-low-ready', 'instructor.run', C], ['instructor-run-box', 'instructor.run', { drill: 'box' }], ['instructor-run-bill', 'instructor.run', { drill: 'bill' }], ['instructor-run-transitions', 'instructor.run', { drill: 'transitions' }],
  ['instructor-change-drill', 'instructor.change', { code: 'RANGE7', drill: 'box' }], ['student-card', 'card', {}], ['all-commands', 'commands', {}],
  ['box-drill-running', 'trainer.wait', { drill: 'box', down }, { rep: 1 }], ['trainer-small-iphone-alarm', 'trainer.alarm', { size: S, down }],
].map((x, i) => [String(i + 1).padStart(2, '0') + '-' + x[0], ...x.slice(1)]);
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1300, height: 1100 }, deviceScaleFactor: 2 });
  pg.on('pageerror', e => console.log('PAGE ERROR', e.message)); pg.on('request', r => { if (!r.url().startsWith('file:')) console.log('EXTERNAL REQUEST', r.url()); });
  await pg.goto(pathToFileURL(path.join(__dirname, 'index.html')).href + '?bare');
  const show = (to, A = {}, sim = {}) => pg.evaluate(o => window.__show(o), { to, A, sim });
  let bad = 0;
  if (!only) for (const f of fs.readdirSync(OUT)) if (/^\d\d-.*\.png$/.test(f)) fs.unlinkSync(path.join(OUT, f));   // names carry the order, so old ones go
  for (const [name, to, A, sim] of SHOTS) {
    if (only && !name.includes(only)) continue;
    await show(to, A, sim); await pg.locator('#phone').screenshot({ path: path.join(OUT, name + '.png') });
    for (const m of await pg.evaluate(audit)) { bad++; console.log(name, '|', m); }
  }
  console.log(bad + ' audit findings');
  if (fs.existsSync(path.join(__dirname, 'sheets.html'))) for (const [name, w] of [['compare-start-screen', 1800], ['compare-alarm', 1800], ['compare-change-drill', 1800], ['overview', 1800]]) {
    if (only && !name.includes(only)) continue;
    const s = await b.newPage({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1.5 });
    await s.goto(pathToFileURL(path.join(__dirname, 'sheets.html')).href + '?' + name); await s.locator('#sheet').screenshot({ path: path.join(OUT, name + '.png') }); await s.close();
  }
  await b.close();
})();
