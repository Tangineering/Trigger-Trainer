// The pictures of How it works: the trainer as it looks in each state, with its colors and the words of js/command.js. Drawn for
// the right hand. The style sheet mirrors them for the left hand, and the letters in them are turned back here.
(TT => {
'use strict';
const { ART, phone, arrow, S, COMMANDS, icon } = TT;

// Functions, because this file must load without the files above it too: the page then says that a file is missing.
const tones = () => ({ steel: [ART.steel, '#fff'], safe: [ART.safe, '#03200f'], trig: [ART.trig, '#fff'], bad: ['#fff', '#8f0f16'] });   // slide, letters
const GREY = '#59626d';
const svg = (box, body, cls = '') => `<svg viewBox="${box}"${cls && ` class="${cls}"`}>${body}</svg>`;
const left = () => S.hand === 'left';
/** Something at x, y that is never mirrored. */
const upright = (x, y, body) => `<g transform="translate(${x} ${y})${left() ? ' scale(-1 1)' : ''}">${body}</g>`;
const words = (text, size, more = '') => `<text font-size="${size}" font-weight="800" ${more}>${text}</text>`;

/** The slide with the command and Pause, and FRAME on the strip, in px of the trainer. As there, the command stands at the grip. */
function slideWords(key, ring) {
  const [tone, sign, text] = COMMANDS[key], ink = tones()[tone][1], size = 45;
  const ctx = document.createElement('canvas').getContext('2d'); ctx.font = `800 ${size}px ${getComputedStyle(document.body).fontFamily}`;
  const x = left() ? -(ctx.measureText(text).width + 66) : 0;
  const turned = left() && sign === 'press';             // this arrow points to the grip, as on the trainer
  return upright(46, 0, `<g transform="translate(${x} 0)" fill="${ink}"><g transform="translate(${turned ? 50 : 0} 28)${turned ? ' scale(-1 1)' : ''}" style="color:${ink}">${icon(sign, 50)}</g><g transform="translate(60 70)">${words(text, size)}</g></g>`)
    + `<rect x="690" y="24" width="128" height="58" rx="14" fill="#0e1013"${ring ? ` stroke="${ART.beep}" stroke-width="9"` : ''}/><path d="M738 39h11v28h-11zM759 39h11v28h-11z" fill="#fff"/>`
    + upright(784, 179, words('FRAME', 44, `text-anchor="${left() ? 'start' : 'end'}" fill="${tone === 'bad' ? ink : '#fff'}"`));
}
/** The trainer while it shows the command `key`; on = where the finger is. */
const trainer = (key, on, { tilt = 0, ring = false } = {}) => phone(tones()[COMMANDS[key][0]][0], on, tilt, { bad: COMMANDS[key][0] === 'bad', want: key === 'place', pull: S.pullPx, over: slideWords(key, ring) });
const plain = (key, on) => svg('-3 -3 426 202', trainer(key, on));

/** An alarm: the finger is on the trigger and the phone moves. */
const moving = () => svg('-6 -20 486 236', trainer('alarm', 'trigger', { tilt: -5 })
  + `<path d="M448 38 Q472 92 456 150 M433 54 L447 36 L465 50 M441 137 L455 153 L472 140" fill="none" stroke="${ART.beep}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`);

/* The hold, from the side of the screen and from above. The screen (green) faces the side of the trigger finger. */
const side = () => svg('24 20 590 206', `<g fill="${GREY}"><circle cx="86" cy="62" r="33"/><path d="M40 226V146c0-28 20-44 46-44s46 14 46 42v82z"/></g>
  <path d="M100 132 L262 146" stroke="${GREY}" stroke-width="34" stroke-linecap="round" fill="none"/><g transform="translate(216 56) scale(.68)">${phone(ART.safe, 'frame')}</g>
  ${arrow(514, 106, 560, 106, ART.beep)}<path d="M594 30v190" stroke="${GREY}" stroke-width="8" stroke-linecap="round"/><ellipse cx="594" cy="106" rx="14" ry="46" fill="#14171b" stroke="${ART.ink}" stroke-width="6"/><ellipse cx="594" cy="106" rx="4" ry="14" fill="${ART.ink}"/>`);
const person = `<ellipse cx="86" cy="110" rx="34" ry="78" fill="#454d57"/><circle cx="92" cy="110" r="36" fill="#7a8591"/><path d="M125 98 l18 12 -18 12z" fill="#7a8591"/>
  <path d="M96 174 Q190 166 256 126 M96 46 Q190 54 250 96" stroke="${GREY}" stroke-width="28" stroke-linecap="round" fill="none"/>`;
/** The phone from above: its edge, the screen, the finger along it. */
const edge = long => `<rect x="246" y="96" width="${long}" height="18" rx="7" fill="#8d96a1"/><rect x="256" y="111" width="${long - 18}" height="9" rx="3" fill="${ART.safe}"/><path d="M264 134 H${246 + long / 2}" stroke="${ART.finger}" stroke-width="20" stroke-linecap="round"/>`;
const targets = () => `<path d="M594 40v132" stroke="${ART.ink}" stroke-width="12" stroke-linecap="round"/>`;
const above = () => svg('24 20 590 180', person + edge(250) + arrow(514, 106, 560, 106, ART.beep) + targets());

/** From above: the muzzle at the targets, and in red the two directions in which the 180 alarm starts. */
function rule180() {
  const long = 150, x = 246, y = 105, deg = S.limit180Deg, a = deg * Math.PI / 180, r = long - 14, p = (b, q) => `${x + q * Math.cos(b)} ${y + q * Math.sin(b)}`;
  const away = [-1, 1].map(i => `<g transform="rotate(${i * deg} ${x} ${y})"><rect x="${x + 34}" y="${y - 9}" width="${long - 34}" height="18" rx="7" fill="#e5484d"/></g>
    <path d="M${p(i * .16, r)} A${r} ${r} 0 0 ${i > 0 ? 1 : 0} ${p(i * (a - (deg > 60 ? .62 : .15)), r)}" fill="none" stroke="#e5484d" stroke-width="6" stroke-dasharray="3 13" stroke-linecap="round"/>`
    + upright(x + long * Math.cos(a) + 24, y + i * (long * Math.sin(a) - 12) + 12, words(deg + '°', 36, `fill="#ff8a8e" text-anchor="${left() ? 'end' : 'start'}"`))).join('');
  return svg('24 -52 590 314', away + person + edge(long) + arrow(424, 105, 556, 105, ART.beep) + targets());
}

/** The target of one shot, as drawDial() in js/trainer-view.js draws it: a white dot is clean, an amber triangle is not. It is
 *  not mirrored, because low left is low left for both hands. */
const dial = (trace, mark) => svg('-50 -50 100 100', `<circle r="48" fill="#171a1f" stroke="${ART.line}" stroke-width="2"/><path d="M-48 0H48M0-48V48" stroke="${ART.line}"/>
  <circle r="20" fill="rgba(47,191,113,.2)" stroke="${ART.safe}" stroke-width="3"/><path d="M0 0 ${trace}" fill="none" stroke="${ART.shot}" stroke-width="2.6"/>${mark}`, 'plain');
const clean = () => dial('C-6 -4 4 -8 7 8', '<circle cx="7" cy="8" r="5" fill="#fff"/>');
const moved = () => dial('C-5 -5 -9 8 -24 23', `<path d="M-24 15.4 l7 12.3 h-14z" fill="${ART.beep}"/>`);

const menu = () => svg('-3 -3 426 116', trainer('safe', 'frame', { ring: true }));

const tutPics = { trainer: plain, moving, side, above, rule180, clean, moved, menu };
Object.assign(TT, { tutPics });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/tutorial-art.js'] = '1.0.0';   // written by scripts/stamp.js
