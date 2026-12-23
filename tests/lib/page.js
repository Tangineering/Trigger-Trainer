// The page in a browser, as a person uses it. A test speaks of screens and actions (openSettings, choose, press); the
// selectors are in screens.js and the hand is in finger.js.
//   const { test, check } = require('../lib/page.js');
//   test('title', { drill: 'bill' }, async p => { await p.start(); ... });
// Every test gets a fresh browser context with empty storage and the simulated clock of sim.js, unless it asks for { real: true }.
// { site: () => ({ root, ... }) } gives it a server of its own (server.js).
const fs = require('fs'), path = require('path'), playwright = require('playwright');
const T = require('./test.js'), sim = require('./sim.js'), observer = require('./observer.js'), finger = require('./finger.js'), words = require('./words.js'), fonts = require('./fonts.js');
const { serve, ROOT } = require('./server.js');
const { W, H, STEP_MS } = require('./geometry.js');
const at = require('./screens.js');

const WALL = Date.UTC(2026, 0, 5, 10, 0, 0);
let browser = null, server = null;

class PageBase {
  constructor(page, ctx, opts) { Object.assign(this, { page, ctx, opts, errors: [], lost: [], fingers: new Set() }); }

  static async open(opts = {}) {
    const own = opts.site ? await serve(0, opts.site()) : null, srv = own || (server = server || await serve());
    browser = browser || await playwright[opts.engine || 'chromium'].launch();
    const [width, height] = opts.portrait ? [H, W] : opts.size || [W, H];
    const storage = Object.assign({}, opts.drill && { 'tdt.drill': opts.drill }, opts.settings && { 'tdt.settings.v2': JSON.stringify(opts.settings) }, opts.storage);
    const ctx = await browser.newContext({
      viewport: { width, height }, hasTouch: true, isMobile: true, acceptDownloads: true,
      serviceWorkers: opts.serviceWorkers || 'block', ...(opts.userAgent && { userAgent: opts.userAgent }),
      storageState: { cookies: [], origins: [{ origin: srv.base.slice(0, -1), localStorage: Object.entries(storage).map(([name, value]) => ({ name, value })) }] } });
    ctx.setDefaultTimeout(15000);
    await ctx.addInitScript(fonts.install, fonts.args(opts.font || fonts.fontFor(width), opts.engine));
    if (opts.sim !== false) await ctx.addInitScript(sim, { stepMs: STEP_MS, real: !!opts.real, seed: opts.seed || 1, wall: opts.wall || WALL,
      motion: opts.motion || 'ok', gravity: !!opts.gravity, fullscreen: !!opts.fullscreen });
    if (opts.init) await ctx.addInitScript(opts.init);
    const p = new Page(await ctx.newPage(), ctx, opts);
    p.base = srv.base; p.server = srv; p.own = own; p.site = srv.site;
    p.page.on('pageerror', e => p.errors.push(e.message));
    // Not an error by itself: some tests drop requests on purpose. saveFailure() shows them, because a file that does not arrive leaves Start off.
    p.page.on('requestfailed', r => p.lost.push(`${r.url()} ${(r.failure() || {}).errorText}`));
    await p.load();
    const wrong = await p.page.evaluate(() => __fonts.right()); if (wrong) p.errors.push(wrong);
    return p;
  }
  // Windows answers ERR_NO_BUFFER_SPACE when the computer has no free port or buffer for a connection. The page never saw the request, so
  // it is opened again, before the test begins, and the output says so. Every other error stays an error, and so does this one later.
  async load() {
    const NO_ROOM = 'net::ERR_NO_BUFFER_SPACE';
    for (let left = 5; ; left--) {
      let error = null; this.lost.length = 0;
      try { await this.page.goto(this.base); } catch (e) { error = e; }
      const noRoom = error ? error.message.includes(NO_ROOM) : !this.opts.site && this.lost.some(l => l.endsWith(NO_ROOM));
      if (noRoom && left) { console.log(`      the computer had no room for a connection (${NO_ROOM}): opened again`); await new Promise(ok => setTimeout(ok, 2000)); continue; }
      if (error) throw error;
      return;
    }
  }
  get atScreen() { return at; }

  /* ---- time and motion ---- */
  wait(ms) { return this.page.evaluate(ms => __sim.run(ms), ms); }
  // A burst of n samples at these rates (deg/s, x and y axis), then the phone is still again.
  burst(set, n) {
    return this.page.evaluate(async ([set, n]) => { __sim.set(set); await __sim.steps(n); __sim.set({ alpha: 0, beta: 0, alternate: false }); }, [set, n]);
  }
  motion(alpha, beta = alpha, n = 15) { return this.burst({ alpha, beta }, n); }
  wobble(rate, n = 15, beta = 1) { return this.burst({ alpha: rate, beta: rate * beta, alternate: true }, n); }   // fast, but little net turn
  // Turn at `rate` until test(state, arg) holds. The test runs in the page: it sees only its two arguments.
  swing(rate, test, arg, max = 400) {
    return this.page.evaluate(async ([rate, f, arg, max]) => {
      __sim.set({ alpha: rate, beta: 0, alternate: false });
      const ok = await __sim.until((0, eval)(`(${f})`), arg, max);
      __sim.set({ alpha: 0 }); return ok;
    }, [rate, String(test), arg, max]);
  }
  // Wait with the phone still until test(state, arg) holds, at most ms. Returns the state then.
  async until(test, ms, arg) { await this.swing(0, test, arg, Math.ceil(ms / STEP_MS)); return this.st(); }
  live(rep, ms = 6000) { return this.until((s, rep) => !!s.drill && s.drill.phase === 'live' && (!rep || s.drill.rep === rep), ms, rep); }
  useFont(name, wide = false) { return this.page.evaluate(a => __fonts.use(...a), [name, wide]); }     // fonts.js
  sensor(kind) { return this.page.evaluate(kind => __sim.set({ kind }), kind); }          // 'ok', 'null' or 'none' (sim.js)

  /* ---- fingers ---- */
  async touch(type, pts) {
    if (type === 'touchEnd') { if (pts.length) pts.forEach(p => this.fingers.delete(p[2])); else this.fingers.clear(); } else pts.forEach(p => this.fingers.add(p[2]));
    if (this.opts.engine === 'webkit') {                  // no multi-touch there: one finger, as the mouse of the laptop demo
      if (type === 'touchEnd') return this.page.mouse.up();
      await this.page.mouse.move(pts[0][0], pts[0][1]);
      return type === 'touchStart' ? this.page.mouse.down() : undefined;
    }
    this.cdp = this.cdp || await this.ctx.newCDPSession(this.page);
    await this.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id, radiusX: 25, radiusY: 25 })) });
  }

  /* ---- the offline copy; needs { real: true, serviceWorkers: 'allow' } ---- */
  workerControls(ms = 10000) { return this.page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: ms, polling: 50 }).then(() => true, () => false); }

  /* ---- reading the page ---- */
  st() { return this.page.evaluate(() => window.__tdt()); }
  text(sel) { return this.page.textContent(sel); }
  value(sel) { return this.page.$eval(sel, e => (e.type === 'range' ? +e.value : e.type === 'checkbox' ? e.checked : e.value)); }
  shown(sel) { return this.page.$eval(sel, e => !e.hidden && getComputedStyle(e).display !== 'none'); }
  stored(key) { return this.page.evaluate(k => localStorage.getItem(k), key); }
  // What the trainer tells the student at this moment, as one line: COMMAND | text under the muzzle. The screen may still show
  // the command before it for SHOW_MS (js/command.js).
  async sign() { const s = await this.st(); return `${s.command} | ${words(s.info)}`; }
  // Details of the drill results or of Finished, opened and closed again: [label, value] pairs, and by label.
  async rows(sel = at.results.details) {
    await this.press1(sel); const list = await this.page.$$eval(at.details.rows, es => es.map(e => [...e.children].map(c => c.textContent))); await this.press1(at.details.back);
    list.of = k => (list.find(r => (k instanceof RegExp ? k.test(r[0]) : r[0] === k)) || [])[1];
    return list;
  }
  // The marks of the drill results: { label, lines, state, says }.
  marks() { return this.page.$$eval(at.results.mark, es => es.map(e => ({ label: e.querySelector('b').textContent, lines: [...e.querySelectorAll('span')].map(x => x.textContent), state: e.className.split(' ')[1], says: e.getAttribute('aria-label') }))); }
  // true when the control can be scrolled into view and is then completely inside the screen; otherwise its box.
  reach(sel) {
    return this.page.$eval(sel, e => {
      e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const b = e.getBoundingClientRect(), box = { x: b.x, y: b.y, width: b.width, height: b.height };
      return b.width > 0 && b.height > 0 && b.left >= 0 && b.right <= innerWidth + 0.5 && b.top >= -0.5 && b.bottom <= innerHeight + 0.5 ? true : box;
    });
  }
  overflowsSideways(sel) { return this.page.$eval(sel, e => e.scrollWidth > e.clientWidth + 1); }
  // Is the control what a tap in its middle would hit?
  onTop(sel) { return this.page.$eval(sel, e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }); }
  async observe() { await this.page.evaluate(observer); }                                 // see observer.js
  async seen() { return observer.query(await this.page.evaluate(() => window.__seen)); }

  /* ---- using the page ---- */
  // Playwright's click waits for animation frames to see that the control stands still. WebKit on Windows sometimes stops
  // its frames for good, so there the control is looked up, checked to be on top, and clicked with the mouse.
  async click(sel) {
    if (this.opts.engine !== 'webkit') return this.page.click(sel);
    const at = await this.page.$eval(sel, e => {
      e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
      return e.contains(document.elementFromPoint(x, y)) && !e.disabled ? [x, y] : null;
    });
    if (!at) throw new Error(`${sel} cannot be clicked: hidden, covered or disabled`);
    await this.page.mouse.click(...at);
  }
  async tap(sel, settleMs = 100) { await this.click(sel); await this.wait(settleMs); }
  // Past the first 500 ms of a screen, in which some buttons take no tap (settled() in js/router.js). Release 0.18.1 has no such rule (release.test.js).
  ready() { return this.page.evaluate(() => !!(window.TT && TT.tapGuarded && TT.tapGuarded()) && __sim.until(() => !TT.tapGuarded(), null, 60)); }
  async press1(sel) { await this.page.$eval(sel, e => e.click()); await this.wait(32); }  // for a control that is not on screen
  async set(sel, v) {
    await this.page.$eval(sel, (e, v) => { if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); }, v);
  }
  setSlider(k, v) { return this.set(at.slider(k), String(v)); }
  sliderText(k) { return this.page.$eval(at.slider(k), e => e.parentElement.querySelector('output').textContent.trim()); }
  async started() {                                       // Start and the sound finish in real time
    for (let i = 0; i < 300; i++) {
      if (await this.page.evaluate(() => window.__tdt().running && (!__sim.audio || __sim.audio.state === 'running'))) return;
      await this.page.waitForTimeout(10);
    }
  }
  async start(settleMs = 150) { await this.ready(); await this.click(at.start.go); await this.started(); await this.wait(settleMs); }
  pause() { return this.tap(at.trainer.pause); }
  async openSettings() { await this.pause(); await this.tap(at.pause.settings); }
  // A panel of Advanced: from the start screen, the trainer, Pause, Settings, or another panel.
  async openAdvanced(tab = 'alarm') {
    if (await this.shown(at.start.ov)) await this.tap(at.start.settings);
    else if (await this.shown(at.pause.ov)) await this.tap(at.pause.settings);
    else if (!(await this.shown(at.settings.ov)) && !(await this.shown(at.advanced.ov))) await this.openSettings();
    if (await this.shown(at.settings.ov)) await this.tap(at.settings.advanced);
    await this.tap(at.advanced.tab(tab));
  }
  // The chosen button of a row such as at.settings.hand.
  chosen(row) { return this.page.$$eval(row('x').split(' ')[0] + ' button', bs => bs.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.v).join()); }
  async restoreDefaults() { await this.press1(at.advanced.tab('restore')); await this.press1(at.advanced.restore); }
  // Back to the trainer: Go on without alarms, or Done in Advanced and in Settings and then the green button of Pause, which is Restart in a timed drill.
  async resume() {
    if (await this.shown(at.motion.ov)) await this.tap(await this.shown(at.motion.train) ? at.motion.train : at.motion.demo);
    if (await this.shown(at.advanced.ov)) await this.tap(at.advanced.done);
    if (await this.shown(at.settings.ov)) await this.tap(at.settings.done);
    if (await this.shown(at.pause.ov)) await this.tap(await this.shown(at.pause.resume) ? at.pause.resume : at.pause.restart);
  }
  async finish() { await this.pause(); await this.tap(at.pause.finish); await this.ready(); }
  // Next student, on Pause or on Finished, and then a hand.
  async nextStudent(hand = 'right', from = at.pause.next) { await this.ready(); await this.tap(from); await this.ready(); await this.click(at.next[hand]); await this.started(); await this.wait(150); }
  async setDownrange() { await this.ready(); await this.tap(at.trainer.downrange, 48); }
  async openPicker(from = at.start.drill) { await this.ready(); await this.tap(from, 32); await this.ready(); }
  highlighted() { return this.page.$eval(at.picker.selected, e => e.dataset.id); }
  async choose(id, settleMs = 150) { await this.openPicker(); await this.click(at.picker.run(id)); await this.started(); await this.wait(settleMs); }    // on the start screen: it starts the drill
  // Another drill during a session, from the trainer.
  async change(id) { await this.pause(); await this.openPicker(at.pause.change); await this.tap(at.picker.run(id)); }
  async restart() { await this.offFrame(5); await this.tap(at.results.restart); }    // on the drill results
  async changeDrill() { await this.offFrame(5); await this.openPicker(at.results.change); }
  async startRecording(label, notes = 'test') {                  // from the start screen, the trainer, Settings or Advanced
    await this.openAdvanced('recording');
    await this.page.selectOption(at.advanced.label, label); await this.page.fill(at.advanced.notes, notes);
    await this.click(at.advanced.record); await this.started(); await this.wait(100);
  }
  async download(action) {                                // the file that the action saves
    const [d] = await Promise.all([this.page.waitForEvent('download'), action()]);
    return { name: d.suggestedFilename(), json: JSON.parse(fs.readFileSync(await d.path(), 'utf8')) };
  }
  async reload() { await this.liftAll(); await this.page.reload(); }
  // 'portrait', 'landscape' or [width, height]. Resize events come with a real frame.
  async turnPhone(to) {
    const [width, height] = to === 'portrait' ? [H, W] : to === 'landscape' ? [W, H] : to;
    await this.page.setViewportSize({ width, height });
    await this.page.evaluate(async w => { for (let i = 0; i < 100 && innerWidth !== w; i++) await __sim.realFrames(1); await __sim.realFrames(2); }, width);
    await this.wait(32);
  }
  // Written to docs/screenshots/<folder>/ only when WQ_SCREENSHOTS is set, so that a normal run leaves the working tree clean.
  async shoot(folder, name) {
    if (!process.env.WQ_SCREENSHOTS) return;
    const dir = path.join(ROOT, 'docs', 'screenshots', folder); fs.mkdirSync(dir, { recursive: true });
    await this.page.screenshot({ path: path.join(dir, name + '.png') });
  }
}
const Page = finger(PageBase);

// What the page looked like when a check failed: test-results/<file>-<test>.png and .json (CI keeps them). There is no state on a page
// that did not start, on instructor.html and on card.html.
async function saveFailure(p, title) {
  const dir = path.join(ROOT, 'test-results'), name = (path.basename(process.argv[1], '.test.js') + '-' + title).replace(/[^\w-]+/g, '_').slice(0, 80);
  if (p.lost.length) console.log('      requests that failed:', p.lost.join(', '));
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify({ state: await p.st().catch(() => null), errors: p.errors, lost: p.lost }, null, 1));
    await p.page.screenshot({ path: path.join(dir, name + '.png'), timeout: 5000 });
  } catch (e) { console.log('      no picture of the failure:', e.message.split('\n')[0]); }
}

function test(title, opts, fn) {
  if (typeof opts === 'function') [opts, fn] = [{}, opts];
  T.test(title, async () => {
    const before = T.failed(), p = await Page.open(opts);
    try { await fn(p); T.check('no page errors', p.errors.length === 0, p.errors); }
    catch (e) { T.check('ran to its end', false, String(e && e.stack || e)); }
    if (T.failed() > before) await saveFailure(p, title);
    await p.ctx.close(); if (p.own) p.own.close();
  });
}
T.atEnd(async () => { if (browser) await browser.close(); if (server) server.close(); });

module.exports = { test, check: T.check, at };
