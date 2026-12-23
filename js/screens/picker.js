// Drill picker (#drillOv).
(TT => {
'use strict';
const { $, onTap, DRILL_MODES, drillMode, DRILL_KEY, renderDrillBtn } = TT;

let pickerHi = 'freestyle';                          // the highlighted drill
function renderPicker() {
  $('drillList').replaceChildren(...DRILL_MODES.filter(m => m.ready).map(m => {
    const b = document.createElement('button');
    b.className = 'btn drillOpt' + (m.id === pickerHi ? ' sel' : ''); b.type = 'button'; b.dataset.id = m.id;
    b.innerHTML = `<b>${m.name}</b><br><small>${m.sub}</small>`;
    onTap(b, () => { pickerHi = m.id; renderPicker(); });
    return b;
  }));
  const m = drillMode(pickerHi) || DRILL_MODES[0];
  $('drillDiagram').innerHTML = m.svg;
  $('drillHow').textContent = m.how;
}
function openPicker() { pickerHi = TT.drillSel; renderPicker(); $('drillOv').classList.add('show'); $('drillOv').scrollTop = 0; }
function closePicker() { $('drillOv').classList.remove('show'); }

function bindPicker() {
  onTap($('drillChoose'), () => {
    if (drillMode(pickerHi)) TT.drillSel = pickerHi;
    try { localStorage.setItem(DRILL_KEY, TT.drillSel); } catch (e) {}
    renderDrillBtn(); closePicker();
  });
  onTap($('drillCancelBtn'), closePicker);
}

Object.assign(TT, { openPicker, bindPicker });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/picker.js'] = '1.0.0';   // written by scripts/stamp.js
