// The drill list (#drillOv) and the page of one drill (#drillPageOv). A tap on a drill starts it; How opens its page.
(TT => {
'use strict';
const { $, onTap, go, open, close, settled, icon, DRILL_MODES, drillMode, stepText, runDrill } = TT;

function button(cls, html, label, fn) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = cls; b.innerHTML = html; if (label) b.setAttribute('aria-label', label);
  onTap(b, settled(fn)); return b;                     // Change drill can lie under a tile, and How under Start
}
function renderPicker() {
  const tiles = DRILL_MODES.map((m, i) => {
    const tile = document.createElement('div'), now = m.id === TT.drillSel;
    const run = button('drillOpt', `<b><span class="num">${i + 1}</span>${m.name}${now ? icon('check', 18) : ''}</b><span>${m.sub}</span>`, '', tap => runDrill(m.id, tap));
    const how = button('drillHow', icon('help', 24) + 'How', `How ${m.name} works`, () => openDrillPage(m.id));
    tile.className = 'tile' + (now ? ' sel' : ''); run.dataset.id = how.dataset.id = m.id;
    if (now) run.setAttribute('aria-current', 'true');
    tile.append(run, how);
    return tile;
  });
  $('drillList').replaceChildren(...tiles);
}
function openPicker() { renderPicker(); open('picker'); $('drillOv').scrollTop = 0; }

let page = null;                                       // the drill whose page shows
function openDrillPage(id) {
  page = drillMode(id);
  $('drillPageTitle').textContent = page.name; $('drillPageSub').textContent = page.sub;
  const pics = TT.stepPics();
  $('drillSteps').innerHTML = page.steps.map(([pic, key, text], i) =>
    `<li><div class="pic">${pics[pic]}</div><h2>${i + 1}. ${stepText(page, key)}</h2><p>${text}</p></li>`).join('');
  $('drillNote').textContent = page.note;
  $('drillGo').innerHTML = `<span>Start<br>${page.name}</span>`;
  go('drill'); $('drillPageOv').scrollTop = 0;
}

function bindPicker() {
  onTap($('drillBack'), close);
  onTap($('drillPageBack'), () => go('picker'));
  onTap($('drillGo'), settled(tap => runDrill(page.id, tap)));
}

Object.assign(TT, { openPicker, bindPicker });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/picker.js'] = '1.0.0';   // written by scripts/stamp.js
