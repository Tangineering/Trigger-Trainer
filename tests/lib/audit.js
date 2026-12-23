// Does a screen in the style of the trainer fit? One check for every screen of the class .page (WQ-074).
// The screen sizes: an iPhone and an Android phone with their cut-outs, a small iPhone, and upright.
const { withFonts } = require('./fonts.js');
const insets = i => async p => { if (i) await (await p.ctx.newCDPSession(p.page)).send('Emulation.setSafeAreaInsetsOverride', { insets: i }); };
const SIZES = [
  { name: '852x340', size: [852, 340], shot: 'both', insets: insets({ left: 59, right: 59, top: 0, bottom: 21 }) },
  { name: '667x331', size: [667, 331], shot: 'right', insets: insets(null) },
  { name: '892x360', size: [892, 360], insets: insets({ left: 28, right: 28, top: 0, bottom: 16 }) },
  { name: '390x700', size: [390, 700], shot: 'right', insets: insets({ left: 0, right: 0, top: 0, bottom: 14 }) },
];

/** What is wrong on the screen `sel` with the fonts of a phone of this size, also with letters 8% larger (fonts.js): [] when all is well.
 *  { plain: true } is for a screen that is not of the class .page: it may scroll, and its letters and buttons may be smaller. */
const audit = (p, sel, { plain = false } = {}) => withFonts(p, () => p.page.evaluate(([sel, plain]) => {
  const o = document.querySelector(sel), bad = [], pad = getComputedStyle(o), side = n => parseFloat(getComputedStyle(probe)[n]);
  const probe = document.body.appendChild(document.createElement('div')); probe.style.cssText = 'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  const safe = { l: side('paddingLeft'), r: innerWidth - side('paddingRight'), t: side('paddingTop'), b: innerHeight - side('paddingBottom') }; probe.remove();
  if (pad.display === 'none') bad.push('not shown');
  if (!plain && o.scrollHeight > o.clientHeight || o.scrollWidth > o.clientWidth) bad.push(['scrolls', o.scrollWidth, o.scrollHeight]);
  const seen = e => e.getClientRects().length > 0, buttons = [...o.querySelectorAll('button, a, input')].filter(seen), box = e => e.getBoundingClientRect();
  for (const b of buttons) {
    const r = box(b), name = b.textContent || b.id;
    if (!plain && (r.width < 48 || r.height < 48)) bad.push([name, 'small', r.width, r.height]);
    if (r.left < safe.l - .5 || r.right > safe.r + .5 || !plain && (r.top < safe.t - .5 || r.bottom > safe.b + .5)) bad.push([name, 'under a cut-out', r.left, r.right, r.top, r.bottom]);
    if (b.tagName !== 'INPUT' && b.scrollWidth > b.clientWidth + 1 || b.tagName !== 'INPUT' && b.scrollHeight > b.clientHeight + 1) bad.push([name, 'text cut off']);
    for (const c of buttons) if (c !== b) { const q = box(c); if (r.left < q.right - .5 && q.left < r.right - .5 && r.top < q.bottom - .5 && q.top < r.bottom - .5) bad.push([name, 'overlaps', c.textContent]); }
  }
  const words = [], walk = document.createTreeWalker(o, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const e = walk.currentNode.parentElement; if (!walk.currentNode.data.trim() || !seen(e) || e.closest('svg')) continue;
    const range = document.createRange(); range.selectNodeContents(walk.currentNode); const r = range.getBoundingClientRect(), text = walk.currentNode.data.trim();
    if (!plain && parseFloat(getComputedStyle(e).fontSize) < 16) bad.push([text, 'small letters']);
    if (r.left < safe.l - .5 || r.right > safe.r + .5 || !plain && r.bottom > safe.b + .5) bad.push([text, 'text outside']);
    for (let x = e; x !== o; x = x.parentElement) {                          // the nearest box that has a color or an edge of its own
      const c = getComputedStyle(x); if (c.display === 'inline' || c.backgroundColor === 'rgba(0, 0, 0, 0)' && c.boxShadow === 'none' && c.borderTopWidth === '0px') continue;
      const q = box(x); if (r.left < q.left - .5 || r.right > q.right + .5 || r.top < q.top - 2 || r.bottom > q.bottom + 2) bad.push([text, 'leaves its box']); break;
    }
    const slack = parseFloat(getComputedStyle(e).fontSize) * .28;      // the box of a letter is higher than a tight line of a heading
    const lines = [...range.getClientRects()], over = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - slack && b.top < a.bottom - slack;   // a text in a sentence can wrap: compare line by line
    for (const w of words) if (lines.some(a => w.lines.some(b => over(a, b)))) bad.push([text, 'over', w.text]);
    words.push({ lines, text });
  }
  return bad;
}, [sel, plain]));
module.exports = { audit, SIZES };
