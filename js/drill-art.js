// The small pictures: the phone as the trainer draws it, seen from the side, right-handed. No DOM. This file has those of the
// drill pages, of the rotate page, of Next student and of the student card; js/screens/tutorial-art.js draws How it works with the same phone.
// Ported from docs/mockups/gui-redesign/pics.js (D-146); inline SVG, so nothing is fetched.
(TT => {
'use strict';
const ART = { steel: '#3b424b', frame: '#252a31', line: '#4b535e', ink: '#f2f4f6', safe: '#2fbf71', beep: '#f5a524', trig: '#2563eb', shot: '#8db4ff', bad: '#a3131a', badDark: '#7d0d13', body: '#59626d',
  finger: '#dfe4ea', edge: '#5b6570' };

// The zones of the engine. card.html loads only engine/geometry.js, and so it has no TDT.
const zones = () => globalThis.TDT || globalThis.TDT_PARTS;

/** The phone in one state: `slide` = its color, `on` = where the finger is ('frame' or 'trigger'), `tilt` = degrees muzzle down.
 *  It is drawn at the size of a trainer of 852 x 398 px, with the zones of the engine, and then made smaller.
 *  `more` = the details of How it works: { bad: an alarm sounds, want: the finger is drawn to show its place, pull: the travel of the trigger in px, over: SVG on top, in px of the trainer }. */
function phone(slide, on, tilt = 0, more = null) {
  const W = 852, H = 398, z = n => zones().zoneFor(n, W), box = n => { const r = z(n); return `x="${r.x * W}" y="${r.y * H}" width="${r.w * W}" height="${r.h * H}"`; };
  const g = z('guard'), t = z('trigger'), fr = z('frame'), x0 = g.x * W, x1 = (g.x + g.w) * W - 6, y0 = (fr.y + fr.h) * H - 2, y1 = (g.y + g.h) * H - 6;
  const P = x0 + g.w * W * .3, blade = (t.x + t.w) * W - 73, flat = on === 'frame', s = 420 / W;
  const { bad, want, pull, over = '' } = more || {}, aim = more && on === 'trigger' && !bad, top = t.y * H + 2, len = t.h * H * .84, dark = bad && ART.badDark;
  const guard = `M${x1} ${y0} V${y1 - 40} A40 40 0 0 1 ${x1 - 40} ${y1} H${P} L${x0 - 2} ${y1 - (P - x0) * .58}`, shape = `${box('rest')} rx="16"`;
  const strip = bad ? `<rect ${shape} fill="#fff"/><rect ${shape} fill="none" stroke="#d4232b" stroke-width="9" stroke-dasharray="17 17"/>`
    : `<rect ${shape} fill="${want ? '#2e343c' : flat ? '#1f6b43' : 'none'}" stroke="${want ? '#fff' : flat ? ART.safe : '#cfd5db'}" stroke-width="7"${flat && !want ? '' : ' stroke-dasharray="20 14"'}/>`;
  const crease = x => `M${x} 145 q7 19 0 38 M${x + 13} 145 q7 19 0 38`, reach = `M198 175 C${198 + (blade - 198) * .5} 163 ${blade - 52} 196 ${blade - 2} 261`;
  return `<g transform="rotate(${tilt} 210 98)"><g transform="scale(${s})">
    <rect width="${W}" height="${H}" rx="36" fill="${bad ? ART.bad : '#14171b'}"/><path d="M0 ${z('grip').y * H} H${z('grip').w * W} V${H} H36 A36 36 0 0 1 0 ${H - 36} Z" fill="${dark || '#1d2126'}"/><rect ${box('frame')} rx="10" fill="${dark || ART.frame}"/>
    ${aim ? `<path d="${guard} V${y0} Z" fill="#14285c"/>` : ''}<path d="${guard}" fill="none" stroke="${dark || (aim ? ART.trig : ART.steel)}" stroke-width="12"/>
    <rect ${box('slide')} rx="16" fill="${slide}"/>
    ${strip}
    ${pull && !bad ? `<path d="M${blade - 10 - pull} ${top + 12} V${top + len - 4}" fill="none" stroke="${aim ? '#fff' : '#626b76'}" stroke-width="7" stroke-dasharray="9 11" stroke-linecap="round"/>` : ''}
    <rect x="${blade - 20}" y="${top}" width="20" height="${len}" rx="10" fill="${bad ? '#c9595e' : flat ? '#8d96a1' : aim ? '#fff' : ART.shot}"/>`
    + (flat ? `<g fill="${ART.finger}" stroke="${ART.edge}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M170 130 H486 A34 34 0 0 1 486 198 H170"/>
      <path fill="none" d="${crease(268)}${crease(359)}M499 147 h-17 a17 17 0 0 0 0 34 h17 a17 17 0 0 0 0 -34z"/></g>`
      : `<g fill="none" stroke-linecap="round"><path d="${reach}" stroke="${ART.edge}" stroke-width="70"/><path d="${reach}" stroke="${ART.finger}" stroke-width="60"/></g>`)
    + `${over}</g><rect x="1.5" y="1.5" width="417" height="193" rx="17" fill="none" stroke="${ART.line}" stroke-width="3"/></g>`;
}
const at = (x, y, k, body) => `<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`;
const beep = (x, y, k) => at(x, y, k, `<g fill="none" stroke="${ART.beep}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="${ART.beep}"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6a8.4 8.4 0 0 1 0 12"/></g>`);
const beeps = (x, y) => [0, 1, 2].map(i => beep(x + i * 66, y, 2.6)).join('');
const shots = (n, x = 240) => Array.from({ length: n }, (_, i) => `<circle cx="${x + (i - (n - 1) / 2) * 44}" cy="40" r="14" fill="${ART.shot}"/>`).join('');
const target = x => `<g fill="none" stroke="#cfd5db" stroke-width="6"><circle cx="${x}" cy="52" r="34"/><circle cx="${x}" cy="52" r="11" fill="#cfd5db"/></g>`;
function arrow(x1, y1, x2, y2, c = ART.ink) {
  const a = Math.atan2(y2 - y1, x2 - x1), p = b => `${x2 - 21 * Math.cos(a + b)} ${y2 - 21 * Math.sin(a + b)}`;
  return `<path d="M${x1} ${y1} L${x2} ${y2} M${p(.6)} L${x2} ${y2} L${p(-.6)}" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
}
// plain: a picture with letters in it, which must not be mirrored for the left hand.
const svg = (body, plain) => `<svg viewBox="24 -4 432 294" aria-hidden="true"${plain ? ' class="plain"' : ''}>${body}</svg>`;
// The box drill as the student sees it from above, downrange at the top: spot 1 is the lower left one, then clockwise (D-133).
const spots = [[130, 62, 2], [350, 62, 3], [350, 232, 4], [130, 232, 1]].map(([x, y, n]) => `<circle cx="${x}" cy="${y}" r="46" fill="${n === 1 ? ART.safe : ART.steel}"/><text x="${x}" y="${y + 20}" fill="${n === 1 ? '#03200f' : '#fff'}">${n}</text>`).join('');

// A function, because this file must load without the engine too: the page then says that a file is missing.
const stepPics = () => ({
  move: svg(at(30, 52, 1, phone(ART.safe, 'frame')) + arrow(130, 24, 40, 24) + arrow(350, 24, 440, 24)),
  press: svg(at(30, 52, 1, phone(ART.trig, 'trigger'))),
  frame: svg(at(30, 52, 1, phone(ART.steel, 'frame'))),
  wait: svg(at(30, 84, 1, phone(ART.safe, 'frame')) + beep(384, 0, 3.4)),
  waitLow: svg(at(66, 70, .8, phone(ART.safe, 'frame', 20)) + beep(372, 6, 3.6)),
  fire2: svg(at(30, 84, 1, phone(ART.trig, 'trigger')) + shots(2)),
  fire6: svg(at(30, 84, 1, phone(ART.trig, 'trigger')) + shots(6)),
  raise: svg(at(30, 84, 1, phone(ART.trig, 'trigger')) + shots(2, 218) + arrow(436, 70, 436, 14)),
  frameBeeps: svg(at(30, 84, 1, phone(ART.safe, 'frame')) + beeps(140, 6)),
  lower: svg(at(60, 72, .8, phone(ART.safe, 'frame', 20)) + beeps(230, 0)),
  swing: svg(target(90) + target(390) + arrow(150, 52, 326, 52, ART.shot) + at(66, 112, .82, phone(ART.trig, 'trigger'))),
  box: svg(arrow(130, 172, 130, 124, ART.safe) + arrow(190, 62, 290, 62, ART.safe) + arrow(350, 118, 350, 170, ART.safe) + arrow(290, 232, 194, 232, ART.safe)
    + `<g font-family="system-ui,sans-serif" font-weight="800" font-size="56" text-anchor="middle">${spots}</g>`, true),
});

/** The phone turned from upright to sideways, for the rotate page. The style sheet mirrors .turned for the left hand. */
const turnPic = () => `<svg viewBox="0 0 360 200" aria-hidden="true"><rect x="14" y="14" width="84" height="172" rx="14" fill="none" stroke="#7a838e" stroke-width="4" stroke-dasharray="9 8"/>
  <path d="M108 36 C160 24 206 34 227 60 M209 53 L227 60 L228 41" fill="none" stroke="${ART.beep}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <g transform="translate(124 72) scale(.54)"><g class="turned">${phone(ART.steel, 'frame')}</g></g></svg>`;

/** The phone as it lies in the left or the right hand, for Next student. */
const handPic = left => `<svg viewBox="0 0 420 196" aria-hidden="true"><g${left ? ' transform="translate(420) scale(-1 1)"' : ''}>${phone(ART.steel, 'frame')}</g></svg>`;

/** The hold from the side of the screen, for How it works and for the student card. */
const holdPic = () => `<svg viewBox="24 20 590 206" aria-hidden="true"><g fill="${ART.body}"><circle cx="86" cy="62" r="33"/><path d="M40 226V146c0-28 20-44 46-44s46 14 46 42v82z"/></g>
  <path d="M100 132 L262 146" stroke="${ART.body}" stroke-width="34" stroke-linecap="round" fill="none"/><g transform="translate(216 56) scale(.68)">${phone(ART.safe, 'frame')}</g>
  ${arrow(514, 106, 560, 106, ART.beep)}<path d="M594 30v190" stroke="${ART.body}" stroke-width="8" stroke-linecap="round"/><ellipse cx="594" cy="106" rx="14" ry="46" fill="#14171b" stroke="${ART.ink}" stroke-width="6"/><ellipse cx="594" cy="106" rx="4" ry="14" fill="${ART.ink}"/></svg>`;

Object.assign(TT, { ART, phone, arrow, stepPics, turnPic, handPic, holdPic });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/drill-art.js'] = '1.0.0';   // written by scripts/stamp.js
