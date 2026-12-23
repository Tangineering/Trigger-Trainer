// About (#aboutOv): the full disclaimer, privacy, the Ko-fi and source links, the release number. Its text is in index.html.
// The link to the page for instructors (WQ-082) belongs in its <nav>.
(TT => {
'use strict';
const { $, onTap, go } = TT;

function openAbout() { go('about'); $('aboutOv').scrollTop = 0; }
function bindAbout() {
  onTap($('aboutBtn'), openAbout);
  onTap($('aboutBack'), () => go('start'));
}

Object.assign(TT, { bindAbout });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/about.js'] = '1.0.0';   // written by scripts/stamp.js
