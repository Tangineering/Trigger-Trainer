// The address of the trainer with its QR code, for the pages of the instructor (instructor.html and card.html).
(TT => {
'use strict';
const { icon, qr, qrSvg } = TT;

/** What the students open: the folder of this page, so that another domain or a copy of the site needs no change.
 *  { url, text: for people, problem: '' | 'local' (no phone can open it) | 'http' (phones give no motion data there) } */
function trainerAddress(here) {
  const dir = new URL('./', here), url = dir.protocol === 'file:' ? dir.href : dir.origin + dir.pathname, host = dir.hostname;
  const local = !/^https?:$/.test(dir.protocol) || /^(localhost|.*\.localhost|127\.[\d.]+|0\.0\.0\.0|\[::1?\])$/.test(host);
  return { url, text: url.replace(/^https:\/\//, ''), problem: local ? 'local' : dir.protocol === 'http:' ? 'http' : '' };
}
const PROBLEMS = {
  local: ['Students cannot use this address', 'This page runs on your computer only. Open the trainer from the internet, then About, Instructor page.'],
  http: ['The alarms cannot work', 'Phones give motion data only to an address with https.'],
};
/** The address in pieces that stay on one line; --n = the letters of the longest one, for the size of the letters. */
function addressHtml({ text }) {
  const parts = text.match(/[^/]*\/+|[^/]+/g), safe = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<p id="address" style="--n:${Math.max(...parts.map(s => s.length))}">${parts.map(s => `<span>${safe(s)}</span>`).join('<wbr>')}</p>`;
}

/** What a page shows for the address of the trainer, as HTML: { code: the QR code or '', problem: a message or '', address }. */
function addressParts() {
  const to = trainerAddress(location.href), code = to.problem === 'local' ? null : qr(to.url);
  const [head, text] = PROBLEMS[to.problem] || (code ? [] : ['No QR code', 'The address is too long. Type it on the phone.']);
  return { code: code ? qrSvg(code) : '', address: addressHtml(to),
    problem: head ? `<div id="problem" role="alert">${icon('alert')}<div><b>${head}</b><span>${text}</span></div></div>` : '' };
}

Object.assign(TT, { trainerAddress, addressParts });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/address.js'] = '1.1.0';   // written by scripts/stamp.js
