// Details (#detailsOv): the figures behind the results of a drill and behind Finished.
(TT => {
'use strict';
const { $, onTap, open, close, escHtml } = TT;

function openDetails(of, rows) {
  $('detailsOf').textContent = of;
  $('detailsRows').innerHTML = rows.map(([k, v]) => `<div><dt>${escHtml(k)}</dt><dd>${escHtml(v)}</dd></div>`).join('');
  $('detailsRows').style.setProperty('--rows', Math.ceil(rows.length / 2));
  open('details'); $('detailsOv').scrollTop = 0;
}
function bindDetails() { onTap($('detailsBack'), close); }

Object.assign(TT, { openDetails, bindDetails });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/details.js'] = '1.0.0';   // written by scripts/stamp.js
