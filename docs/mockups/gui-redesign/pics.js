/* Pictures and icons for the GUI redesign draft. Inline SVG only: nothing is loaded from outside the folder.
   Zone numbers are copied from engine.js (ZONES, K.TRIGGER_FWD_PX, zoneFor) and must stay equal to them. */
'use strict';
const ZONES = {
  slide: { x: .02, y: .03, w: .96, h: .21 }, frame: { x: .23, y: .26, w: .75, h: .304 },
  grip: { x: .00, y: .26, w: .24, h: .74 }, guard: { x: .24, y: .554, w: .32, h: .38 },
  rest: { x: .31, y: .28, w: .65, h: .264 }, trigger: { x: .28, y: .574, w: .28, h: .3 },
};
const TRIGGER_FWD_PX = 40;
function zoneFor(name, vw) {
  const z = ZONES[name], d = TRIGGER_FWD_PX / vw;
  if (name === 'trigger') return { x: z.x + d, y: z.y, w: z.w, h: z.h };
  if (name === 'guard') return { x: z.x, y: z.y, w: z.w + d, h: z.h };
  return z;
}

const COL = { bg: '#0e1013', steel: '#3b424b', frame: '#252a31', line: '#4b535e', ink: '#f2f4f6', soft: '#b9c1ca',
  safe: '#2fbf71', hold: '#f5a524', trig: '#2563eb', trigLite: '#8db4ff', bad: '#a3131a', finger: '#dfe4ea' };

/* ---------- icons (24 x 24, currentColor) ---------- */
const ICON = {
  play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M6 4h4.4v16H6zM13.6 4H18v16h-4.4z" fill="currentColor" stroke="none"/>',
  restart: '<path d="M4.5 12a7.5 7.5 0 1 0 2.6-5.7"/><path d="M7.6 2.4 7 6.6l4.2.6"/>',
  swap: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
  flag: '<path d="M6 21V4h12l-3 4.5L18 13H6"/>',
  person: '<circle cx="9" cy="7.5" r="3.6"/><path d="M2.5 20c0-4 3-6.5 6.5-6.5 1.6 0 3 .5 4.2 1.4M14 18h7M18 14.5l3.5 3.5-3.5 3.5"/>',
  people: '<circle cx="8.5" cy="8" r="3.4"/><path d="M2 20c0-4 3-6.5 6.5-6.5S15 16 15 20M15.5 5a3.3 3.3 0 0 1 0 6.3M17.5 14c2.6 .8 4.5 3 4.5 6"/>',
  help: '<circle cx="12" cy="12" r="9.2"/><path d="M9.3 9.4c.2-1.6 1.3-2.6 2.8-2.6 1.6 0 2.8 1 2.8 2.5 0 2.2-2.8 2.2-2.8 4.4"/><circle cx="12.1" cy="16.9" r=".7" fill="currentColor"/>',
  sliders: '<path d="M3 7h9M17 7h4M3 17h4M12 17h9"/><circle cx="14.5" cy="7" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6a8.4 8.4 0 0 1 0 12"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  back: '<path d="M20 12H5M11 5.5 4.5 12l6.5 6.5"/>',
  next: '<path d="M4 12h15M13 5.5l6.5 6.5-6.5 6.5"/>',
  check: '<path d="M4 12.8 9.5 18.3 20.5 6.2" stroke-width="3.6"/>',
  down: '<path d="M12 3v15M5.5 12 12 18.5 18.5 12" stroke-width="3"/>',
  hand: '<path d="M4 12h9.5a2.6 2.6 0 0 0 0-5.2H4" stroke-width="2.6"/><path d="M4 17.5h16" stroke-width="2.6"/>',
  still: '<path d="M8.2 2.8h7.6l5.4 5.4v7.6l-5.4 5.4H8.2L2.8 15.8V8.2z" stroke-width="2.6"/><path d="M8 12h8" stroke-width="3"/>',
  press: '<path d="M20 4v16" stroke-width="3.4"/><path d="M16 12H4M9.5 5.5 3.5 12l6 6.5" stroke-width="3"/>',
  alert: '<path d="M12 3 22 20.5H2z" stroke-width="2.6"/><path d="M12 9.5v5" stroke-width="2.8"/><circle cx="12" cy="17.5" r="1" fill="currentColor"/>',
  turn: '<path d="M20 12a8 8 0 1 1-2.7-6" stroke-width="3"/><path d="M18.5 1.5v5.2h-5.2" stroke-width="3"/>',
  two: '<path d="M8 21V6.5a2.2 2.2 0 0 1 4.4 0V12M15 21V9.5" stroke-width="2.6"/><path d="M15 9.5 18.5 6M22 9.5 18.5 6v8" stroke-width="2.6"/>',
  lowleft: '<path d="M18.5 5.5 6 18M6 8v10h10" stroke-width="3.4"/>',
  up: '<path d="M12 21V6M5.5 12 12 5.5 18.5 12" stroke-width="3"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/>',
  chev: '<path d="M8.5 4.5 16 12l-7.5 7.5" stroke-width="2.6"/>',
  walk: '<circle cx="13" cy="4" r="2" fill="currentColor"/><path d="M12.5 8 10.5 14l4 3v5M10.5 14 7 21M12.5 8.5l4 3.5h3M12 9l-4.5 2.5" stroke-width="2.4"/>',
};
const ic = (n, s = 22) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

/* ---------- pistol geometry shared by the trainer and the small pictures ---------- */
function guardPath(W, H, w, bar) {                    // right-handed, in screen coordinates
  const z = zoneFor('guard', W), x0 = z.x * W, y0 = (ZONES.frame.y + ZONES.frame.h) * H - 2, x1 = (z.x + z.w) * W - bar / 2,
    y1 = (z.y + z.h) * H - bar / 2, r = 40 * W / 852, P = x0 + z.w * W * .3, leg = (P - x0) * Math.tan(Math.PI / 6);
  return `M${x1} ${y0} V${y1 - r} A${r} ${r} 0 0 1 ${x1 - r} ${y1} H${P} L${x0 - 2} ${y1 - leg}`;
}
function bladeX(W) {                                  // front face of the blade, as in sizeBlade()
  const z = zoneFor('trigger', W); return (z.x + z.w) * W - ((.06 + .14 * .22) * W - 5);
}

/* A finger lying on the frame: from the grip to `tip`, height fh, centre line cy. */
function flatFinger(x0, tip, cy, fh, fill, stroke, sw = 2.5) {
  const r = fh / 2, L = tip - x0;
  const k = x => `<path d="M${x} ${cy - r * .55} q${r * .22} ${r * .55} 0 ${r * 1.1} M${x + r * .38} ${cy - r * .55} q${r * .22} ${r * .55} 0 ${r * 1.1}"/>`;
  return `<g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round">
    <path d="M${x0} ${cy - r} H${tip - r} A${r} ${r} 0 0 1 ${tip - r} ${cy + r} H${x0}"/>
    <g fill="none">${k(x0 + L * .28)}${k(x0 + L * .54)}
    <path d="M${tip - r * .62} ${cy - r * .5} h-${r * .5} a${r * .5} ${r * .5} 0 0 0 0 ${r} h${r * .5} a${r * .5} ${r * .5} 0 0 0 0 -${r}z"/></g></g>`;
}
/* A finger reaching the trigger. */
function curlFinger(W, H, fill, stroke, k) {
  const bx = bladeX(W), sx = ZONES.grip.w * W - 6, y0 = .44 * H, y1 = .655 * H, t = 30 * k;
  const d = `M${sx} ${y0} C${sx + (bx - sx) * .5} ${y0 - 6 * k} ${bx - 26 * k} ${y0 + (y1 - y0) * .25} ${bx - 1 * k} ${y1}`;
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${t + 5 * k}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${fill}" stroke-width="${t}" stroke-linecap="round"/>`;
}

/* ---------- small picture of the phone in one state ----------
   o: {c: slide colour, on: finger drawn 'frame' | 'trigger' | null, tilt: degrees muzzle down, wash: alarm, pause: ring Pause} */
function phoneMini(o = {}) {
  const W = 420, H = 196, p = n => { const z = zoneFor(n, W * 2); return `x="${z.x * W}" y="${z.y * H}" width="${z.w * W}" height="${z.h * H}"`; };
  const G = 852, s = W / G, GH = H / s;             // draw at trainer size, then scale
  const q = n => { const z = zoneFor(n, G); return `x="${z.x * G}" y="${z.y * GH}" width="${z.w * G}" height="${z.h * GH}"`; };
  const z = zoneFor('trigger', G), bx = bladeX(G), alarm = o.wash;
  const c = o.c || COL.steel, fr = o.on === 'frame';
  return `<g transform="rotate(${o.tilt || 0} ${W / 2} ${H / 2})"><g clip-path="inset(0 round 18px)">
    <rect width="${W}" height="${H}" rx="18" fill="${alarm ? COL.bad : '#14171b'}"/>
    <g transform="scale(${s})">
      <rect ${q('grip')} fill="${alarm ? '#7d0d13' : '#1d2126'}"/><rect ${q('frame')} rx="10" fill="${alarm ? '#7d0d13' : COL.frame}"/>
      <path d="${guardPath(G, GH, 0, 12)}" fill="none" stroke="${alarm ? '#7d0d13' : COL.steel}" stroke-width="12"/>
      <rect ${q('slide')} rx="16" fill="${alarm ? '#fff' : c}"/>
      <rect ${q('rest')} rx="16" fill="${fr ? (alarm ? '#fff' : '#1f6b43') : alarm ? '#fff' : 'none'}" stroke="${fr && !alarm ? COL.safe : '#cfd5db'}" stroke-width="7" ${fr ? '' : 'stroke-dasharray="20 14"'}/>
      <rect x="${bx - 20}" y="${z.y * GH + 2}" width="20" height="${z.h * GH * .84}" rx="10" fill="${o.on === 'trigger' ? COL.trigLite : '#8d96a1'}"/>
      ${o.on === 'frame' ? flatFinger(170, 520, .412 * GH, 68, alarm ? COL.bad : COL.finger, alarm ? '#fff' : '#5b6570', 5) : ''}
      ${o.on === 'trigger' ? curlFinger(G, GH, COL.finger, '#5b6570', 2) : ''}
      ${o.pause ? `<rect x="668" y="24" width="150" height="66" rx="16" fill="#0e1013" stroke="${COL.safe}" stroke-width="7"/><path d="M724 42h10v30h-10zM750 42h10v30h-10z" fill="#fff"/>` : ''}
    </g></g><rect x="1.5" y="1.5" width="${W - 3}" height="${H - 3}" rx="17" fill="none" stroke="${COL.line}" stroke-width="3"/></g>`;
}
const svg = (w, h, body, cls = '') => `<svg class="pic ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${body}</svg>`;
const wave = (x, y, k, c = COL.hold) => `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="${c}"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6a8.4 8.4 0 0 1 0 12"/></g>`;
const bull = (x, y, r, c = '#cfd5db') => `<g fill="none" stroke="${c}" stroke-width="6"><circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${x}" cy="${y}" r="${r * .32}" fill="${c}"/></g>`;
const arrow = (x1, y1, x2, y2, c = '#fff', w = 8) => {
  const a = Math.atan2(y2 - y1, x2 - x1), h = w * 2.6, p = b => `${x2 - h * Math.cos(a + b)} ${y2 - h * Math.sin(a + b)}`;
  return `<path d="M${x1} ${y1} L${x2} ${y2} M${p(.6)} L${x2} ${y2} L${p(-.6)}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
};

/* Step pictures for the drill pages, drawn on 480 x 300 and cropped to the content. */
const svg2 = b => `<svg class="pic" viewBox="24 -4 432 294" aria-hidden="true">${b}</svg>`;
const at = (x, y, k, b) => `<g transform="translate(${x} ${y}) scale(${k})">${b}</g>`;
const PIC = {
  waitLow: () => svg2( at(66, 70, .8, phoneMini({ c: COL.safe, on: 'frame', tilt: 20 })) + wave(372, 6, 3.6)),
  waitLevel: () => svg2( at(30, 84, 1, phoneMini({ c: COL.safe, on: 'frame' })) + wave(384, 0, 3.4)),
  fire: n => svg2( at(30, 84, 1, phoneMini({ c: COL.trig, on: 'trigger' })) +
    Array.from({ length: n }, (_, i) => `<circle cx="${240 + (i - (n - 1) / 2) * 44}" cy="40" r="14" fill="${COL.trigLite}"/>`).join('')),
  raiseFire: () => svg2( at(30, 84, 1, phoneMini({ c: COL.trig, on: 'trigger' })) + arrow(436, 70, 436, 14, COL.ink, 8) +
    `<circle cx="196" cy="40" r="14" fill="${COL.trigLite}"/><circle cx="240" cy="40" r="14" fill="${COL.trigLite}"/>`),
  frame: () => svg2( at(30, 52, 1, phoneMini({ c: COL.steel, on: 'frame' }))),
  frameBeeps: () => svg2( at(30, 84, 1, phoneMini({ c: COL.safe, on: 'frame' })) + [0, 1, 2].map(i => wave(140 + i * 66, 6, 2.6)).join('')),
  lower: () => svg2( at(60, 72, .8, phoneMini({ c: COL.safe, on: 'frame', tilt: 20 })) + [0, 1, 2].map(i => wave(230 + i * 66, 0, 2.6)).join('')),
  move: () => svg2( at(30, 52, 1, phoneMini({ c: COL.safe, on: 'frame' })) + arrow(130, 24, 40, 24) + arrow(350, 24, 440, 24)),
  stop: () => svg2( at(30, 52, 1, phoneMini({ c: COL.trig, on: 'trigger' }))),
  box: () => svg2( `<g font-family="system-ui,sans-serif" font-weight="800" font-size="56" text-anchor="middle">` +
    arrow(130, 172, 130, 124, COL.safe) + arrow(190, 62, 290, 62, COL.safe) + arrow(350, 118, 350, 170, COL.safe) + arrow(290, 232, 194, 232, COL.safe) +
    [[130, 62, 2], [350, 62, 3], [350, 232, 4], [130, 232, 1]].map(([x, y, n]) => `<circle cx="${x}" cy="${y}" r="46" fill="${n === 1 ? COL.safe : COL.steel}"/><text x="${x}" y="${y + 20}" fill="${n === 1 ? '#03200f' : '#fff'}">${n}</text>`).join('') +
    '</g>'),
  swing: () => svg2( bull(90, 52, 34) + bull(390, 52, 34) + arrow(150, 52, 326, 52, COL.trigLite) + at(66, 112, .82, phoneMini({ c: COL.trig, on: 'trigger' }))),
};

/* Hand choice picture: a phone with the finger on the frame, mirrored for the left hand. */
const handPic = left => svg(420, 200, left ? `<g transform="translate(420 0) scale(-1 1)">${phoneMini({ c: COL.steel, on: 'frame' })}</g>` : phoneMini({ c: COL.steel, on: 'frame' }));

/* Tutorial step 1: how the phone is held. Two views, both without text; labels are HTML. */
const HOLD = {
  side: () => `<svg class="pic" viewBox="24 20 590 206" aria-hidden="true">
    <g fill="#59626d"><circle cx="86" cy="62" r="33"/><path d="M40 226V146c0-28 20-44 46-44s46 14 46 42v82z"/></g>
    <path d="M100 132 L262 146" stroke="#59626d" stroke-width="34" stroke-linecap="round" fill="none"/>
    <g transform="translate(216 56) scale(.68)">${phoneMini({ c: COL.steel, on: 'frame' })}</g>
    ${arrow(514, 106, 560, 106, COL.hold, 8)}
    <path d="M594 30v190" stroke="#59626d" stroke-width="8" stroke-linecap="round"/><ellipse cx="594" cy="106" rx="14" ry="46" fill="#14171b" stroke="#f2f4f6" stroke-width="6"/><ellipse cx="594" cy="106" rx="4" ry="14" fill="#f2f4f6"/></svg>`,
  top: () => `<svg class="pic" viewBox="24 20 590 180" aria-hidden="true">
    <ellipse cx="86" cy="110" rx="34" ry="78" fill="#454d57"/><circle cx="92" cy="110" r="36" fill="#7a8591"/><path d="M125 98 l18 12 -18 12z" fill="#7a8591"/>
    <path d="M96 174 Q190 166 256 126" stroke="#59626d" stroke-width="28" stroke-linecap="round" fill="none"/><path d="M96 46 Q190 54 250 96" stroke="#59626d" stroke-width="28" stroke-linecap="round" fill="none"/>
    <rect x="246" y="96" width="250" height="18" rx="7" fill="#8d96a1"/><rect x="256" y="111" width="232" height="9" rx="3" fill="${COL.safe}"/>
    <path d="M264 135 H370" stroke="${COL.finger}" stroke-width="20" stroke-linecap="round"/>
    ${arrow(514, 106, 560, 106, COL.hold, 8)}<path d="M594 40v132" stroke="#f2f4f6" stroke-width="12" stroke-linecap="round"/></svg>`,
};

/* Shot dial: green ring = clean. pts: [x, y, ok] in units of the clean radius. */
function dial(size, pts, trace, u = 17) {                // u: radius of the green ring
  return `<svg class="dial" width="${size}" height="${size}" viewBox="-50 -50 100 100" aria-hidden="true"><circle r="48" fill="#171a1f" stroke="${COL.line}" stroke-width="2"/>
    <path d="M-48 0H48M0-48V48" stroke="${COL.line}" stroke-width="1"/><circle r="${u}" fill="rgba(47,191,113,.2)" stroke="${COL.safe}" stroke-width="3"/>
    ${trace ? `<path d="${trace}" fill="none" stroke="${COL.trigLite}" stroke-width="2.6"/>` : ''}
    ${pts.map(([x, y, ok]) => ok ? `<circle cx="${x * u}" cy="${y * u}" r="${u > 17 ? 5 : 3.6}" fill="#fff"/>` : `<path d="M${x * u} ${y * u - 6.5 * u / 17} l${6 * u / 17} ${10.5 * u / 17} h${-12 * u / 17}z" fill="${COL.hold}"/>`).join('')}</svg>`;
}

/* QR placeholder. A drawing only: it does not scan. */
function qrDrawing() {
  const n = 29; let s = 7, d = '';
  const r = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const eye = (x, y) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!eye(x, y) && r() > .52) d += `M${x} ${y}h1v1h-1z`;
  const e = (x, y) => `<path d="M${x} ${y}h7v7h-7z M${x + 1} ${y + 1}v5h5v-5z M${x + 2} ${y + 2}h3v3h-3z" fill-rule="evenodd"/>`;
  return `<div class="qr"><svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}"/>${e(0, 0)}${e(n - 7, 0)}${e(0, n - 7)}</svg><b>Placeholder: not a real QR code</b></div>`;
}

/* How it works, step 3: the finger is off the frame (here on the trigger) and the phone moves. */
function movingPhone() {
  const arc = (d, h) => `<path d="${d}" fill="none" stroke="${COL.hold}" stroke-width="9" stroke-linecap="round"/><path d="${h}" fill="none" stroke="${COL.hold}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg class="pic" viewBox="-14 -46 516 288" aria-hidden="true"><g transform="translate(20 0)">${phoneMini({ on: 'trigger', wash: true, tilt: -7 })}</g>
    ${arc('M474 14 Q500 74 474 134', 'M458 30 L473 11 L491 27 M458 118 L473 137 L491 121')}</svg>`;
}
