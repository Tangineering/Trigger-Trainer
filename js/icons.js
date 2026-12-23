// The icons of the page: 24 x 24, drawn in the color of the text beside them. No DOM.
(TT => {
'use strict';
const ICONS = {
  play: '<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M6 4h4.4v16H6zM13.6 4H18v16h-4.4z" fill="currentColor" stroke="none"/>',
  restart: '<path d="M4.5 12a7.5 7.5 0 1 0 2.6-5.7"/><path d="M7.6 2.4 7 6.6l4.2.6"/>',
  flag: '<path d="M6 21V4h12l-3 4.5L18 13H6"/>',
  person: '<circle cx="9" cy="7.5" r="3.6"/><path d="M2.5 20c0-4 3-6.5 6.5-6.5 1.6 0 3 .5 4.2 1.4M14 18h7M18 14.5l3.5 3.5-3.5 3.5"/>',
  help: '<circle cx="12" cy="12" r="9.2"/><path d="M9.3 9.4c.2-1.6 1.3-2.6 2.8-2.6 1.6 0 2.8 1 2.8 2.5 0 2.2-2.8 2.2-2.8 4.4"/><circle cx="12.1" cy="16.9" r=".7" fill="currentColor"/>',
  back: '<path d="M20 12H5M11 5.5 4.5 12l6.5 6.5"/>',
  next: '<path d="M8.5 4.5 16 12l-7.5 7.5" stroke-width="2.6"/>',
  swap: '<path d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.2 6a8.4 8.4 0 0 1 0 12"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  check: '<path d="M4 12.8 9.5 18.3 20.5 6.2" stroke-width="3.6"/>',
  cross: '<path d="M5.5 5.5l13 13M18.5 5.5l-13 13" stroke-width="3.4"/>',
  down: '<path d="M12 3v15M5.5 12 12 18.5 18.5 12" stroke-width="3"/>',
  up: '<path d="M12 21V6M5.5 12 12 5.5 18.5 12" stroke-width="3"/>',
  still: '<path d="M8.2 2.8h7.6l5.4 5.4v7.6l-5.4 5.4H8.2L2.8 15.8V8.2z" stroke-width="2.6"/><path d="M8 12h8" stroke-width="3"/>',
  press: '<path d="M20 4v16" stroke-width="3.4"/><path d="M16 12H4M9.5 5.5 3.5 12l6 6.5" stroke-width="3"/>',
  alert: '<path d="M12 3 22 20.5H2z" stroke-width="2.6"/><path d="M12 9.5v5" stroke-width="2.8"/><circle cx="12" cy="17.5" r="1" fill="currentColor"/>',
  turn: '<path d="M20 12a8 8 0 1 1-2.7-6" stroke-width="3"/><path d="M18.5 1.5v5.2h-5.2" stroke-width="3"/>',
  lock: '<path d="M20.5 12a8.5 8.5 0 1 1-3-6.5M18 2v4h-4M10 11V9.5a2 2 0 0 1 4 0V11"/><rect x="8.5" y="11" width="7" height="5.5" rx="1" fill="currentColor"/>',
  auto: '<rect x="8" y="4.5" width="8" height="15" rx="1.5" transform="rotate(45 12 12)"/><path d="M4 8.5a9 9 0 0 1 5-5M20 15.5a9 9 0 0 1-5 5"/>',
  two: '<path d="M8 21V6.5a2.2 2.2 0 0 1 4.4 0V12M15 21V9.5" stroke-width="2.6"/><path d="M15 9.5 18.5 6M22 9.5 18.5 6v8" stroke-width="2.6"/>',
  walk: '<circle cx="13" cy="4" r="2" fill="currentColor"/><path d="M12.5 8 10.5 14l4 3v5M10.5 14 7 21M12.5 8.5l4 3.5h3M12 9l-4.5 2.5" stroke-width="2.4"/>',
};
/** An icon as SVG text. turn = degrees clockwise. */
const icon = (name, size = 22, turn = 0) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" `
  + `stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${turn ? ` style="transform:rotate(${turn}deg)"` : ''}>${ICONS[name]}</svg>`;
/** The arrow of a direction such as 'low left'. */
const DEG = { high: 0, 'high right': 45, right: 90, 'low right': 135, low: 180, 'low left': 225, left: 270, 'high left': 315 };
const dirIcon = (dir, size) => icon('up', size, DEG[dir]);

Object.assign(TT, { icon, dirIcon });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/icons.js'] = '1.0.0';   // written by scripts/stamp.js
