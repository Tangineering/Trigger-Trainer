// About (#aboutOv): the full disclaimer, privacy, the Ko-fi and source links, the release number. Its text is in index.html.
// Its <nav> has the link to the page for instructors (instructor.html), which opens in the same window.
(TT => {
'use strict';
const { $, onTap, go, settled } = TT;

function openAbout() { go('about'); $('aboutOv').scrollTop = 0; }
function bindAbout() {
  onTap($('aboutBtn'), settled(openAbout));             // Back and Done of other screens can lie over it
  onTap($('aboutBack'), () => go('start'));
}

Object.assign(TT, { bindAbout });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/about.js'] = '1.1.0';   // written by scripts/stamp.js
