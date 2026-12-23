// The trainer at three screen sizes and for both hands, in every state that a student can meet (tests/lib/trainer-tour.js):
// nothing is cut off, too small, too pale or too near to the zones that a finger uses. Headless Chromium with the fonts of
// tests/lib/fonts.js, also 8% larger; it does not replace a look at a phone.
const { test, check, at } = require('../lib/page.js');
const { withFonts, fontFor } = require('../lib/fonts.js');
const tour = require('../lib/trainer-tour.js');

const SIZES = [
  { name: 'iPhone 15 in Safari', size: [852, 340], insets: { left: 59, right: 59, top: 0, bottom: 21 } },
  { name: 'small iPhone', size: [667, 331], insets: null },
  { name: 'Android', size: [892, 360], insets: { left: 28, right: 28, top: 0, bottom: 16 } },
];
const PICTURES = { 'right852': ['place', 'safe-unset', 'low-wait', 'safe', 'off', 'trigger', 'shot-clean', 'shot-moved', 'shot-lift', 'alarm', 'alarm-trigger', 'alarm-lift', 'turn-no-sound', 'volume-0', 'turn', 'turn-finger-off', 'two', 'no-sound', 'demo', 'bill-wait', 'bill-again', 'low-cue', 'box-move', 'recording'], 'left852': ['trigger', 'alarm'], 'right667': ['alarm', 'alarm-lift', 'turn-no-sound', 'shot-moved'], 'left667': ['place'], 'right892': ['turn'] };

// Runs in the page. One line for each thing that is wrong.
const audit = ([sel, insets, hand, wide]) => {
  __sim.settle();
  const out = [], W = innerWidth, H = innerHeight, safe = Object.assign({ left: 0, right: 0, bottom: 0 }, insets), box = e => e.getBoundingClientRect();
  const stage = document.querySelector(sel.stage), shows = e => { const r = box(e); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const rgb = s => (s.match(/[\d.]+/g) || []).map(Number), lum = c => { const f = c.slice(0, 3).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const ground = e => {                                    // the opaque color behind an element
    for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c.length === 3) return c; if (x.id === 'top') return rgb(getComputedStyle(stage.querySelector('.slide')).backgroundColor); }
    return [14, 16, 19];
  };
  for (const e of stage.querySelectorAll('*')) {
    if (e.closest('svg,#debug,#flash') || !shows(e)) continue;
    const text = [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()); if (!text.length) continue;
    const name = `"${e.textContent.trim().slice(0, 30)}"`, cs = getComputedStyle(e), px = parseFloat(cs.fontSize), a = lum(rgb(cs.color)), b = lum(ground(e)), k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    if (px < 16) out.push(`${name} has letters of ${px} px`);
    if (k < 4.5) out.push(`${name} has a contrast of ${k.toFixed(2)}`);
    const range = document.createRange(); range.selectNodeContents(e);
    const holder = box(e.closest('.btn,#info,#top,.rest') || stage);
    if (!e.matches('.count')) for (const r of range.getClientRects()) {       // the large number is cropped to its digits
      if (r.left < safe.left - 1 || r.right > W - safe.right + 1 || r.bottom > H - safe.bottom + 1 || r.top < 0) out.push(`${name} is under the notch or off the screen`);
      if (r.left < holder.left - 1 || r.right > holder.right + 1 || r.top < holder.top - 3 || r.bottom > holder.bottom + 3) out.push(`${name} leaves its box`);
    }
  }
  const zone = n => { const z = TDT.zoneFor(n, W); return { left: (hand === 'left' ? 1 - z.x - z.w : z.x) * W, top: z.y * H, width: z.w * W, height: z.h * H }; };
  for (const [n, s] of [['rest', sel.frame], ['trigger', sel.trigger]]) {
    const z = zone(n), r = box(document.querySelector(s));
    if (['left', 'top', 'width', 'height'].some(k => Math.abs(z[k] - r[k]) > 0.6)) out.push(`the ${n} zone is not where it is drawn`);
    for (const b of [...stage.querySelectorAll('button'), document.querySelector(sel.info)].filter(shows)) {
      const q = box(b), gap = Math.max(z.left - q.right, q.left - z.left - z.width, z.top - q.bottom, q.top - z.top - z.height);
      if (gap < 8) out.push(`${b.id} is ${gap.toFixed(0)} px from the ${n} zone`);
    }
  }
  for (const b of [...stage.querySelectorAll('button')].filter(shows)) if (box(b).width < 48 || box(b).height < 48) out.push(`${b.id} is smaller than 48 px`);
  const info = document.querySelector('#info'); if (info.scrollHeight > info.clientHeight + 1 || info.scrollWidth > info.clientWidth + 1) out.push(`the text under the muzzle needs ${info.scrollWidth} x ${info.scrollHeight}, there is ${info.clientWidth} x ${info.clientHeight}`);
  for (const e of stage.querySelectorAll('.say.small')) if (e.scrollHeight > e.clientHeight + 1) out.push(`"${e.textContent.slice(0, 30)}" is cut off: ${e.scrollHeight} px in ${e.clientHeight}`);
  const words = box(stage.querySelector('#commandText')), room = box(stage.querySelector('#command'));
  if (words.left < room.left - .5 || words.right > room.right + .5) out.push('the command is wider than its room');
  const label = box(stage.querySelector('.rest .lb')), art = [...stage.querySelectorAll('#fingerArt > g')].filter(shows)[0];
  if (art) { const f = box(art); if (label.left < f.right + 4 && f.left < label.right + 4) out.push(`the text on the frame strip is ${Math.max(label.left - f.right, f.left - label.right).toFixed(0)} px from the finger`); }
  const px = parseFloat(getComputedStyle(document.querySelector(sel.region)).fontSize);
  if (px < (wide ? 33 : 34)) out.push(`the command has letters of ${px} px`);
  return [...new Set(out)];
};

for (const { name, size, insets } of SIZES) for (const hand of ['right', 'left']) test(`${name}, ${size.join(' x ')}, ${hand} hand`, { size }, async p => {
  let n = 0, guard = ''; const texts = new Set();
  await tour(p, { hand, size, insets }, async state => {
    const bad = await withFonts(p, wide => p.page.evaluate(audit, [at.trainer, insets, hand, wide])); n++;
    if (bad.length) check(state, false, bad);
    if (state === 'alarm-trigger') guard = await p.page.$eval('#guardFill', e => getComputedStyle(e).fill);
    const s = await p.st(), sign = await p.text(at.trainer.command); texts.add(sign);
    if (s.command !== sign) check(`${state}: the screen shows the command of the moment`, false, [sign, s.command]);
    if ((PICTURES[hand + size[0]] || []).includes(state)) { if (process.env.WQ_SCREENSHOTS) await p.page.waitForTimeout(200); await p.shoot('wq-073', `${state}-${hand}-${size.join('x')}`); }
  });
  check('the guard has no blue fill in an alarm with the finger on the trigger', guard === 'none', guard);
  check('every state fits', n === 38 && texts.size === 17, [n, [...texts]]);
});

// Texts that the tour does not meet: the longest messages, the names of the drills, a cancelled run, the longest direction.
const MESSAGES = ['The 180 rule may miss a turn on this phone. Tell your instructor.', 'Not saved. Tap Save last recording in Settings, Advanced.', 'Recording ended: no motion data. Save it: Settings, Advanced.', 'Recording hit the 3-minute limit. Tap Save last recording.'];
for (const { name, size, insets } of SIZES) test(`long texts, ${name}`, { size }, async p => {
  await (await p.ctx.newCDPSession(p.page)).send('Emulation.setSafeAreaInsetsOverride', { insets: insets || {} });
  await p.start(); const bad = [], look = async what => bad.push(...(await withFonts(p, wide => p.page.evaluate(audit, [at.trainer, insets, 'right', wide]))).map(x => [what, ...x]));
  for (const text of MESSAGES) { await p.page.evaluate(t => { TT.warnMsg = t; }, text); await p.wait(400); if (!(await p.text(at.trainer.info)).includes(text)) bad.push([text, 'does not show']); await look(text); }
  await p.page.evaluate(() => { TT.warnMsg = ''; });
  for (const id of ['lowready', 'box', 'bill', 'transitions']) { await p.change(id); await p.wait(400); await look(id); await p.page.evaluate(() => { TT.drillCancelled = true; }); await p.wait(50); await look(id + ' cancelled'); }
  await p.change('freestyle'); await p.wait(400); const font = fontFor(size[0]);
  for (const wide of [false, true]) {                      // the clock stands still, so the page does not draw over it
    await p.useFont(font, wide); await p.page.evaluate(() => { const px = innerWidth < 700 ? 96 : 114, dial = document.querySelector('#dial'); dial.style.width = dial.style.height = px + 'px';
      document.querySelector('#info').className = 'result dialed'; document.querySelector('#downrangeBtn').hidden = true;
      document.querySelector('#infoText').innerHTML = `<b class="grade miss">Jerked</b><b class="dir">${TT.icon('up', 20)}high right</b><small>Press straight back</small>`; });
    bad.push(...(await p.page.evaluate(audit, [at.trainer, insets, 'right', wide])).map(x => ['high right', wide, x]));
  }
  check('they fit', bad.length === 0, bad);
});
