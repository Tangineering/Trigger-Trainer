/* Measured checks of the draft. Run from the repository root: node docs/mockups/gui-redesign/check.js
   Part 1 audits every phone screen at every size, for both hands. Part 2 clicks through the flows.
   Headless Chromium with this computer's fonts: it does not replace a check on a real phone. Exit code 1 on any failure. */
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '../../..');
const DRILLS = ['freestyle', 'lowready', 'box', 'bill', 'transitions'];
const L = '852x340', S = '667x331', N = '892x360', P = '393x660', LONG = 'WWWWWWWW';

/* Runs in the page. Returns one line per finding. */
const audit = () => {
  const ph = document.getElementById('phone'), R = ph.getBoundingClientRect(), out = [], fixed = !!ph.querySelector('.ins,.scard,.cmds'), W = R.width, H = R.height;
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, nm = e => (typeof e.className === 'string' && e.className ? e.className : e.tagName) + ' "' + (e.textContent || '').trim().slice(0, 28) + '"';
  const lum = c => { const f = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }, rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
  const slide = ph.querySelector('.tr .slide'), v = n => parseFloat(getComputedStyle(ph).getPropertyValue(n)), sl = v('--sl'), sr = v('--sr');
  const bgOf = e => { for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c.length === 3 || c[3] === 1) return c; if (x.classList.contains('cmdrow')) return rgb(getComputedStyle(slide).backgroundColor); } return [14, 16, 19]; };
  for (const t of ph.querySelectorAll('svg text')) { const px = parseFloat(getComputedStyle(t).fontSize) * t.getScreenCTM().a; if (px < 16) out.push(`picture text ${px.toFixed(1)}px: ${t.textContent}`); }
  if (ph.scrollWidth > ph.clientWidth || ph.scrollHeight > ph.clientHeight) out.push('page scrolls');
  for (const e of ph.querySelectorAll('*')) {
    if (e.closest('svg') || !vis(e)) continue;
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e), own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (r.right > R.right + 1 || r.bottom > R.bottom + 1 || r.left < R.left - 1 || r.top < R.top - 1) out.push('outside: ' + nm(e));
    if (e.scrollWidth > e.clientWidth + 1 && cs.display !== 'inline' && own) out.push('text wider than box: ' + nm(e));
    if (e.matches('.card,.step,.info,.top,.col,.side,.txt,.verdict,.mk,.main,.scr,.body,.stage,aside,.left,.right,.scard,.cmds,.tile,.run,.b,.duo,.bar,.art,.rest,.pick,.h,.sum') && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) out.push(`content ${e.scrollWidth}x${e.scrollHeight} in box ${e.clientWidth}x${e.clientHeight}: ` + nm(e));
    if (own) {
      const fs = parseFloat(cs.fontSize); if (fs < 16) out.push(`text ${fs}px: ` + nm(e));
      const a = lum(rgb(cs.color).slice(0, 3)), b = lum(bgOf(e).slice(0, 3)), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); if (k < 4.5) out.push(`contrast ${k.toFixed(2)}: ` + nm(e));
      const range = document.createRange(); range.selectNodeContents(e);
      for (const q of range.getClientRects()) { if (q.right > R.right + .5 || q.bottom > R.bottom + .5) out.push('text cut: ' + nm(e)); if (!fixed && (q.right > R.right - sr + 1 || q.left < R.left + sl - 1)) out.push('text in the side inset: ' + nm(e)); }
      const p = e.closest('.b,.tile,.card,.pick,.info,.mk,.bar'); if (p && !e.matches('.n'))   /* .n is cropped to its digits on purpose */ { const q = p.getBoundingClientRect(); for (const c of range.getClientRects()) if (c.right > q.right + 1 || c.left < q.left - 1 || c.bottom > q.bottom + 1 || c.top < q.top - 1) out.push('text leaves its box: ' + nm(e)); }
    }
    if (e.matches('button,a,input') && !fixed && (r.height < 47.5 || r.width < 47.5)) out.push(`target ${r.width.toFixed(0)}x${r.height.toFixed(0)}: ` + nm(e));
  }
  const bs = [...ph.querySelectorAll('button,a,input')].filter(vis).map(e => [e, e.getBoundingClientRect()]);
  bs.forEach(([a, p], i) => bs.slice(i + 1).forEach(([b, q]) => { if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(`buttons overlap: ${nm(a)} and ${nm(b)}`); }));
  if (slide) {
    const lh = ph.classList.contains('lh'), rect = n => { const z = zoneFor(n, W); return [(lh ? 1 - z.x - z.w : z.x) * W, z.y * H, z.w * W, z.h * H]; };
    for (const e of ph.querySelectorAll('button,.info')) for (const n of ['rest', 'trigger']) {
      const [x, y, w, h] = rect(n), q = e.getBoundingClientRect(), dx = Math.max(x - (q.right - R.left), q.left - R.left - x - w), dy = Math.max(y - (q.bottom - R.top), q.top - R.top - y - h), d = Math.max(dx, dy);
      if (d < 12) out.push(`only ${d.toFixed(0)}px from ${n}: ` + nm(e));
    }
    const [x, y, w, h] = rect('rest'); for (const e of ph.querySelectorAll('.rest,.rest .st')) { const q = e.getBoundingClientRect(); if (Math.abs(q.left - R.left - x) + Math.abs(q.top - R.top - y) + Math.abs(q.width - w) + Math.abs(q.height - h) > 2) out.push('drawn frame is not the touch zone: ' + nm(e)); }
  }
  return [...new Set(out)];
};
module.exports = { audit };
if (require.main !== module) return;

const { chromium } = require(path.join(ROOT, 'node_modules/playwright')), engine = require(path.join(ROOT, 'engine.js'));
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1320, height: 1120 } }), url = pathToFileURL(path.join(__dirname, 'index.html')).href;
  let bad = 0, n = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log('FAIL  ' + t); } }, part = t => console.log(t);
  pg.on('pageerror', e => ok(false, 'page error: ' + e.message)); pg.on('request', r => { if (!r.url().startsWith('file:')) ok(false, 'external request: ' + r.url()); });
  await pg.goto(url + '?bare');
  const show = (to, A = {}, sim = {}) => pg.evaluate(o => window.__show(o), { to, A, sim }), st = () => pg.evaluate(() => window.__state()), text = () => pg.locator('#phone').innerText();
  const tap = async a => { await pg.waitForTimeout(370); await pg.locator(`#phone [data-act="${a}"]`).first().click(); };    // a real click, after the 350 ms double-tap guard

  part('1. Screens: clipping, overlap, size, contrast, insets, touch zones');
  const drawn = await pg.evaluate(() => ({ ZONES, TRIGGER_FWD_PX }));
  for (const k of Object.keys(drawn.ZONES)) ok(JSON.stringify(drawn.ZONES[k]) === JSON.stringify(engine.ZONES[k]), `zone ${k} equals engine.js`);
  ok(drawn.TRIGGER_FWD_PX === engine.K.TRIGGER_FWD_PX, 'trigger offset equals engine.js');
  for (const w of [667, 852, 892]) for (const k of ['rest', 'trigger', 'guard']) ok(JSON.stringify(await pg.evaluate(([k, w]) => zoneFor(k, w), [k, w])) === JSON.stringify(engine.zoneFor(k, w)), `zoneFor ${k} at ${w}`);
  const phone = ['home', 'drills', 'join', 'permission', 'denied.iphone', 'denied.android', 'pause', 'rotate', 'summary', 'next', 'settings', 'about', ...DRILLS.map(d => 'drill.' + d), ...['bill', 'lowready', 'box', 'transitions'].flatMap(d => ['results.' + d, 'details.' + d]), 'details.session',
    ...['alarm', 'trigger', '180', 'beep', 'sensor', 'rec'].map(c => 'advanced.' + c), ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => 'how.' + i)];
  const states = ['place', 'safe', 'off', 'trigger', 'shot', 'moved', 'jerked', 'alarm', 'a180', 'a180off', 'two', 'nosound', 'demo', 'wait', 'count', 'go', 'again', 'target', 'back', 'keep', 'cue'], trainer = states.map(s => 'trainer.' + s);
  const seen = new Set(); let screens = 0;
  const look = async (to, A, sim) => { await show(to, A, sim); screens++; for (const m of await pg.evaluate(audit)) { const k = `${A.size} ${to} | ${m}`; if (!seen.has(k)) { seen.add(k); ok(false, `${A.size} ${A.hand} ${A.drill} demo=${!!A.demo} ${to} | ${m}`); } } n++; };
  for (const size of [L, S, N, P]) for (const hand of ['right', 'left']) for (const drill of DRILLS) for (const to of [...(drill === 'freestyle' || drill === 'lowready' ? phone.filter(x => size === P || x !== 'rotate') : ['home', 'pause', 'drills', 'summary']), ...(size === P ? ['trainer.place'] : trainer)])
    for (const demo of /^(trainer|pause|results|summary)/.test(to) ? [false, true].filter(x => !x || !/alarm|a180/.test(to)) : [false])      // no alarm can start without motion data
      await look(to, { size, hand, drill, code: drill === 'freestyle' ? '' : LONG, down: drill === 'box' || drill === 'transitions', demo, count: 38, sens: drill === 'box' ? 'High' : 'Default' }, { shots: drill === 'transitions' ? 4 : to === 'trainer.back' ? 3 : 1, rep: drill === 'box' && to === 'trainer.cue' ? 5 : 2, n: 12 });
  for (const to of ['instructor.join', 'instructor.run', 'instructor.change', 'card', 'commands']) for (const drill of DRILLS) for (const code of ['RANGE7', LONG]) await look(to, { size: L, hand: 'right', drill, code });
  const cmdPx = {}; for (const size of [L, S, N]) { await show('trainer.place', { size }); cmdPx[size] = await pg.evaluate(() => window.__cmdPx); ok(cmdPx[size] >= 26, 'command size ' + size); }
  part(`   ${screens} screens. Command size: ${Object.entries(cmdPx).map(([k, v]) => `${k} ${v} px`).join(', ')}`);

  part('2. Without motion data nothing is green and SAFE TO MOVE is never shown');
  for (const size of [L, N]) for (const drill of DRILLS) for (const s of states) {
    await show('trainer.' + s, { size, drill, demo: true, code: 'RANGE7' }, { shots: 1, rep: 2 });
    const r = await pg.evaluate(() => ({ tone: document.querySelector('.tr').className, cmd: document.querySelector('.cmd').innerText, mark: (document.querySelector('.nomo') || {}).innerText || '', bg: getComputedStyle(document.querySelector('.slide')).backgroundColor, rest: getComputedStyle(document.querySelector('.rest')).backgroundColor }));
    ok(!/tone-safe/.test(r.tone) && r.bg !== 'rgb(47, 191, 113)' && r.rest !== 'rgb(28, 102, 64)' && !/SAFE/.test(r.cmd) && /No motion data/.test(r.mark), `demo ${drill} ${s}: ${JSON.stringify(r)}`);
  }
  for (const size of [L, S, P]) {
    await show('denied.iphone', { size }); await tap('demo'); if (size === P) { ok((await st()).screen === 'rotate', 'demo, upright: rotate page'); continue; }
    const box = await pg.locator('.rest').boundingBox(); await pg.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await pg.mouse.down();
    ok(/DEMO: NO ALARMS/.test(await text()) && !/SAFE TO MOVE/.test(await text()), 'demo, finger on the frame: DEMO: NO ALARMS'); await pg.mouse.up();
    await tap('pause'); ok(/No motion data: tap to fix/.test(await text()), 'demo: Pause has the marker'); await tap('go:denied.iphone'); ok((await st()).screen === 'denied', 'demo: Pause leads to the recovery steps');
    await tap('back'); await tap('go:drills'); await tap('run:bill'); ok((await st()).screen === 'trainer' && (await st()).A.demo, 'demo: change drill keeps the marker');
  }

  part('3. An upright phone never shows the trainer');
  for (const s of states) { await show('trainer.' + s, { size: P }); ok(!(await pg.locator('.tr').count()) && /Turn the phone sideways/.test(await text()), 'upright trainer.' + s); }
  for (const [from, a, A] of [['pause', 'resume', {}], ['pause', 'restart', { drill: 'bill' }], ['home', 'start', { allowed: true }], ['drills', 'run:box', { allowed: true }], ['next', 'nexthand:left', {}], ['summary', 'resume', {}], ['permission', 'allow', {}]]) {
    await show(from, { size: P, allowed: true, ...A }); await tap(a); ok((await st()).screen === 'rotate', `upright ${from} > ${a}: rotate page`);
  }

  part('4. Instructor page: same words, colours and icons as the phones; code and sensitivity reach the link');
  for (const drill of DRILLS) {
    await show('instructor.run', { drill }); const rows = await pg.$$eval('[data-run]', e => e.map(x => [x.dataset.run, x.className.match(/s-(\w+)/)[1], x.querySelector('span').textContent, x.querySelector('svg').innerHTML]));
    ok(rows.length >= 4, drill + ' run rows');
    for (const [ts, tone, t, icon] of rows) {
      const sm = ts === 'cue' && drill === 'box' ? { rep: 2 } : {}; await show('trainer.' + ts, { drill, code: ts === 'count' ? 'RANGE7' : '' }, sm);
      const p = await pg.evaluate(() => [document.querySelector('.tr').className.match(/tone-(\w+)/)[1], document.querySelector('.cmd').innerText.trim(), document.querySelector('.cmd svg').innerHTML]);
      ok(p[0] === tone && p[1] === t && p[2] === icon, `${drill} ${ts}: wall "${t}" ${tone}, phone "${p[1]}" ${p[0]}`);
    }
    await show('drill.' + drill, {}); const titles = await pg.$$eval('.step h2 span', e => e.map(x => x.textContent)), all = await pg.evaluate(([d, ss]) => ss.map(s => window.__commands(d, s, { rep: 2 })[2]), [drill, states]);
    ok(titles.every(t => all.includes(t)), `drill page ${drill} uses trainer commands: ${titles}`);
  }
  await show('instructor.join', { drill: 'bill' }); await tap('set:sens:High'); ok(/drill=bill&sens=high$/.test(await pg.locator('#ilink').textContent()), 'sensitivity in the link');
  await pg.locator('#code').fill(''); await pg.locator('#code').pressSequentially('alpha 9'); ok(await pg.locator('#icode').textContent() === 'ALPHA9' && /class=ALPHA9&/.test(await pg.locator('#ilink').textContent()), 'typing updates the large code and the link at once');
  const link = await pg.locator('#ilink').textContent(); await pg.evaluate(h => { location.hash = h; }, link); await pg.waitForTimeout(60);
  let q = await st(); ok(q.screen === 'home' && q.A.code === 'ALPHA9' && q.A.drill === 'bill' && q.A.sens === 'High', 'the link sets code, drill and sensitivity on the phone'); ok(/Alarm sensitivity: High/.test(await text()), 'the class card shows the sensitivity');

  part('5. Join class');
  await show('join', { allowed: true }); await tap('joinrun'); ok((await st()).screen === 'join' && /Type the code first/.test(await text()), 'empty code: message, no start');
  await pg.locator('#code').pressSequentially('range7'); ok(!/Type the code first/.test(await text()), 'message goes when typing'); await pg.locator('#code').press('Enter'); q = await st(); ok(q.screen === 'trainer' && q.A.code === 'RANGE7' && q.A.drill === 'lowready', 'Enter starts');
  await show('home', { allowed: true }); await tap('go:join'); await pg.locator('#code').fill('abc'); await tap('back'); ok((await st()).A.code === '', 'Back does not join'); await tap('go:join'); ok(await pg.locator('#code').inputValue() === 'ABC', 'Back keeps the typed code');

  part('6. Taps: another drill in at most 3, with shots, downrange and class code kept');
  for (const s of states.filter(s => s !== 'demo')) {
    await show('trainer.' + s, { drill: 'lowready', code: 'RANGE7', down: true, allowed: true, count: 12 }, { shots: 1 }); await tap('pause'); await tap('go:drills'); await tap('run:bill'); q = await st();
    ok(q.screen === 'trainer' && q.A.drill === 'bill' && q.A.count === 12 && q.A.down && q.A.code === 'RANGE7', `3 taps from ${s}`);
  }
  await show('trainer.again', { drill: 'bill', allowed: true, count: 9 }); await tap('pause'); await tap('restart'); q = await st(); ok(q.screen === 'trainer' && q.A.count === 9, 'restart: 2 taps, shots kept');
  await show('trainer.safe', { drill: 'lowready', code: 'RANGE7', down: true, allowed: true, count: 9 }); await tap('pause'); await tap('go:next'); await tap('nexthand:left'); q = await st(); ok(q.screen === 'trainer' && q.A.hand === 'left' && !q.A.count && !q.A.down && q.A.code === 'RANGE7', 'next student: 3 taps, shots and downrange cleared, class code kept');
  await show('pause', { drill: 'lowready', code: 'RANGE7', allowed: true, count: 9 }); await tap('finish'); await tap('end'); q = await st(); ok(q.screen === 'home' && q.A.code === 'RANGE7' && q.A.drill === 'lowready' && !q.A.count, 'End session keeps the class code'); await tap('start'); ok((await st()).A.code === 'RANGE7', 'then Start is still in the class');
  for (const [drill, a] of [['freestyle', 'resume'], ['bill', 'restart']]) { await show('pause', { drill, allowed: true, count: 9 }); await tap('finish'); ok(await pg.locator('.b.go').getAttribute('data-act') === a, `Finished, ${drill}: green is ${a}`); await tap(a); q = await st(); ok(q.screen === 'trainer' && q.A.count === 9, `Finished, ${drill}: ${a} keeps the shots`); }

  part('7. Controls keep their values');
  await show('home', {}); await pg.locator('[aria-label=Volume]').fill('20'); await tap('hand:left'); ok(await pg.locator('[aria-label=Volume]').inputValue() === '20', 'volume survives a hand change');
  for (const [p, a] of [['advanced.180', 'set:r180:Off'], ['advanced.sensor', 'set:axis:zxy'], ['advanced.sensor', 'set:dbg:On'], ['settings', 'set:flash:Off'], ['settings', 'set:sens:Low']]) { await show(p, {}); await tap(a); ok(await pg.locator(`[data-act="${a}"]`).getAttribute('aria-pressed') === 'true', a + ' changes'); }
  await show('advanced.alarm', {}); await pg.locator('[data-adv=drift]').fill('8'); ok(/8°/.test(await text()), 'slider value follows'); await tap('restore'); ok(/Tap again/.test(await text()), 'Restore defaults asks once'); await tap('restore'); ok(/5°/.test(await text()), 'Restore defaults works');
  await show('trainer.safe', { down: true }); await tap('down'); ok(/Hold it longer/.test(await text()) && (await st()).A.down, 'tap on Downrange set: Hold it longer');
  await show('trainer.safe', { down: true }); await pg.waitForTimeout(370); let r = await pg.locator('.dr').boundingBox(); await pg.mouse.move(r.x + 40, r.y + 20); await pg.mouse.down(); await pg.waitForTimeout(800); await pg.mouse.up(); ok(/Set again/.test(await text()) && (await st()).A.down, 'hold on Downrange set: Set again');
  for (const drill of ['lowready', 'transitions']) for (const s of states) { await show('trainer.' + s, { drill, code: 'RANGE7' }); ok(!(await pg.locator('.dr').count()), `${drill} ${s}: no Set downrange`); }
  for (const drill of ['box', 'lowready']) { await show('trainer.back', { drill }, { shots: 3 }); ok(!/of 2/.test(await text()), drill + ': a third shot is not "3 of 2"'); }

  for (const [to, t] of [['trainer.moved', 'low right'], ['results.bill', 'low right'], ['summary', 'low right']]) { await show(to, { hand: 'left', drill: 'bill' }); ok((await text()).includes(t), to + ', left hand: ' + t); }

  part('8. The imitation runs every drill to its own results');
  for (const drill of DRILLS.slice(1)) for (const hand of ['right', 'left']) {
    await show('trainer.place', { drill, hand, allowed: true });
    const c = async z => { const w = await pg.evaluate(([z, l]) => { const r = document.getElementById('phone').getBoundingClientRect(), q = zoneFor(z, r.width), x = (q.x + q.w * (z === 'trigger' ? .8 : .5)); return [r.left + (l ? 1 - x : x) * r.width, r.top + (q.y + q.h / 2) * r.height]; }, [z, hand === 'left']); return w; };
    const f = await c('rest'), t = await c('trigger'), dir = hand === 'left' ? 1 : -1, need = { bill: 6, transitions: 10 }[drill] || 2;
    for (let rep = 0; rep < (need === 2 ? 5 : 1); rep++) {
      await pg.mouse.move(...f); await pg.mouse.down(); await pg.waitForFunction(() => document.querySelector('.tr') && ['go', 'cue'].includes(document.querySelector('.tr').dataset.ts), null, { timeout: 6000 }); if (drill === 'lowready') await pg.waitForFunction(() => document.querySelector('.tr').dataset.ts === 'go', null, { timeout: 6000 }); await pg.mouse.up();
      await pg.mouse.move(...t); await pg.mouse.down(); for (let i = 0; i < need; i++) { await pg.mouse.move(t[0] + dir * 70, t[1]); await pg.mouse.move(t[0], t[1]); } await pg.mouse.up();
      if (rep < 4 && need === 2) continue; await pg.mouse.move(...f); await pg.mouse.down(); await pg.mouse.up();
    }
    q = await st(); ok(q.screen === 'results' && q.arg === drill, `${drill} ${hand}: ends on its results (${q.screen}.${q.arg}, shots ${q.sim.shots}, rep ${q.sim.rep})`); ok(q.A.count === need * (need === 2 ? 5 : 1), `${drill} ${hand}: shot count ${q.A.count}`);
  }
  console.log(`${n} checks, ${bad} failed`); await b.close(); process.exit(bad ? 1 : 0);
})();
