// The fonts that the tests measure with, the same on every computer (D-178). The page asks for the font of the phone
// (system-ui), which on a computer is another font of another width. So the tests lay a font from node_modules over it: Roboto,
// the font of Android, and Inter in place of the font of the iPhone, which cannot be had for tests. Both have every weight from
// 100 to 900. The page itself loads no font: the bytes come with an init script, never over the network.
const fs = require('fs'), path = require('path');

const file = font => fs.readFileSync(path.join(path.dirname(require.resolve(`@fontsource-variable/${font}/package.json`)), 'files', `${font}-latin-wght-normal.woff2`)).toString('base64');
// SAMPLE at 100 px and weight 800 is this wide (px). Another font, or a weight that the browser draws itself, has another width.
const SAMPLE = 'PRESS STRAIGHT BACK 0123 Hold still.';
const FONTS = { inter: { family: 'Test Inter', width: 1930.5 }, roboto: { family: 'Test Roboto', width: 1815 } };
const WIDE = 108;                                        // %: other fonts of phones, and bold text
/** The font of a phone with a screen of this width: 892 px is the Android phone of the tests. */
const fontFor = width => (width === 892 ? 'roboto' : 'inter');
/** Runs look() with each font that a phone of this size can have, then with the same font 8% larger. Returns what is wrong, with the font. */
async function withFonts(p, look) {
  const [w, h] = await p.page.evaluate(() => [innerWidth, innerHeight]), names = h > w ? ['inter', 'roboto'] : [fontFor(w)], bad = [];
  for (const wide of [false, true]) for (const name of names) {
    await p.useFont(name, wide); bad.push(...(await look(wide)).map(x => [name + (wide ? ` ${WIDE}%` : ''), x]));
  }
  await p.useFont(names[0]); return bad;
}

let data = null;
/** The argument of install(). */
const args = (font, engine) => {
  data = data || { faces: Object.keys(FONTS).map(f => [f, file(f)]) };
  return { ...data, font, FONTS, WIDE: engine === 'webkit' ? 0 : WIDE, SAMPLE };      // the check with larger letters runs in Chromium only
};

/** Runs in the page before its scripts. The files have no arrow and no ⋮ (the browser menu); these come from the computer. */
function install({ faces, font, FONTS, WIDE, SAMPLE }) {
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, sheet = new CSSStyleSheet(), all = [];
  const add = (family, data, more) => { const f = new FontFace(family, data, { weight: '100 900', ...more }); document.fonts.add(f); all.push(f); };
  for (const [name, text] of faces) for (const wide of WIDE ? [false, true] : [false])
    add(FONTS[name].family + (wide ? ' Wide' : ''), bytes(text), wide ? { sizeAdjust: WIDE + '%' } : {});
  const T = window.__fonts = { all, now: [font, false] };
  // geometricPrecision: Linux then does not round the width of each letter to whole px.
  T.use = (name, wide = false) => {
    T.now = [name, wide]; const family = `"${FONTS[name].family}${wide ? ' Wide' : ''}"`;
    sheet.replaceSync(`html, body, svg[font-family], svg [font-family] { font-family: ${family}; } #loadOv { font-family: ${family} !important; } * { text-rendering: geometricPrecision; }`);
    if (window.TT && TT.layout) TT.layout();             // the letters of the command depend on the font
  };
  T.use(font); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  /** The width of SAMPLE as the page draws it, in a sentence and in a canvas. */
  T.width = () => {
    const e = document.createElement('span'); e.textContent = SAMPLE; e.style.cssText = 'position:absolute;left:0;top:0;white-space:pre;font-size:100px;font-weight:800;line-height:1;letter-spacing:0';
    document.body.append(e); const dom = e.getBoundingClientRect().width, ctx = document.createElement('canvas').getContext('2d');
    ctx.font = `800 100px ${getComputedStyle(e).fontFamily}`; e.remove();
    return [dom, ctx.measureText(SAMPLE).width];
  };
  T.right = async () => {                                // '' when the page really uses the font
    await document.fonts.ready; const [name, wide] = T.now, want = FONTS[name].width * (wide ? WIDE / 100 : 1), got = T.width();
    return all.every(f => f.status === 'loaded') && got.every(w => Math.abs(w / want - 1) < .005) ? '' : `the tests need ${name}${wide ? ' wide' : ''}, ${want} px, and the page has ${got.join(' and ')} px (${all.map(f => f.status)})`;
  };
}
module.exports = { FONTS, WIDE, fontFor, withFonts, args, install };
