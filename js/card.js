// The student card (card.html, D-186): puts the QR code, the address, the picture and the commands into the text of the page, and prints it.
(TT => {
'use strict';
const { COMMANDS, icon, holdPic, addressParts } = TT;
const $ = id => document.getElementById(id);

function showCard() {
  const { code, problem, address } = addressParts();
  $('qr').innerHTML = code; $('qr').hidden = !code;
  $('where').innerHTML = address + problem;
  $('hold').innerHTML = holdPic();
  document.querySelectorAll('[data-command]').forEach(li => {
    const [tone, pic, text] = COMMANDS[li.dataset.command];
    li.insertAdjacentHTML('afterbegin', `<div class="chip ${tone}">${icon(pic)}<b>${text}</b></div>`);
  });
  $('print').addEventListener('click', () => print());
  $('load').hidden = true; $('card').hidden = false;
}

Object.assign(TT, { showCard });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/card.js'] = '1.0.0';   // written by scripts/stamp.js
