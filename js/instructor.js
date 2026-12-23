// The page for the instructor (instructor.html, D-185): signs for a projector. The part of the address after # names the view, so that a
// reload, which some presenter remotes send, keeps it. The page makes no sound and starts nothing on a phone.
(TT => {
'use strict';
const { DRILL_MODES, COMMANDS, stepText, icon, qr, qrSvg } = TT;
const $ = id => document.getElementById(id);

/* The signs in the order of a class. who: how the drill runs in a class (D-165). Each row of `rows` is [command, note]; the words, the
   icon and the color of the command come from js/command.js. `last` = the sentence at the bottom. */
const ROOM = 'Whole room', ONE = 'One student at a time';
const ownPhone = m => `On the phone: Pause, Change drill, ${label(m)}.`;
const SIGNS = {
  freestyle: { who: ROOM, last: () => 'Alarm? Finger on the frame. Muzzle to the targets.', rows: [
    ['place', 'Index finger, flat'], ['safe', 'Walk and turn'], ['off', 'Finger off the frame'], ['trigger', 'Fingertip on the trigger'], ['shot', 'Or press again']] },
  lowready: { who: ROOM, last: () => 'Your phone stays in Freestyle. The instructor gives every beep.', rows: [
    ['place', 'Muzzle low'], ['wait', 'From the instructor'], ['go', 'Hold still for each shot'], ['back', 'Then three beeps'], ['cue', 'Muzzle low. Five times']] },
  bill: { who: ROOM, last: () => 'Your phone stays in Freestyle. The instructor gives the beep.', rows: [
    ['place', 'Muzzle at the target'], ['wait', 'From the instructor'], ['go', 'Fast, but hold still'], ['again', 'Until shot six'], ['back', 'After shot six']] },
  box: { who: ONE, last: m => `Always face the targets. ${ownPhone(m)}`, rows: [
    ['place', 'At spot 1'], ['wait', 'One beep'], ['go', 'Hold still for each shot'], ['back', 'Then three beeps'], ['move', 'Walk. Then 3, 4, back to 1']] },
  transitions: { who: ONE, last: m => `Two or three targets. ${ownPhone(m)}`, rows: [
    ['place', 'Muzzle low'], ['wait', 'One beep'], ['go', 'At the first target'], ['target', 'Finger may stay on the trigger'], ['back', 'After five pairs']] },
};
const VIEWS = ['overview', 'join', ...Object.keys(SIGNS), 'change'];
const drill = id => DRILL_MODES.find(m => m.id === id), number = m => DRILL_MODES.indexOf(m) + 1, label = m => `${number(m)} ${m.name}`;
const badge = m => `<span class="num">${number(m)}</span>`;

/* ======================= the address of the trainer ======================= */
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

/* ======================= the views ======================= */
const step = (n, text, note) => `<li><i>${n}</i><div><b>${text}</b><span>${note}</span></div></li>`;
function join() {
  const to = trainerAddress(location.href), code = to.problem === 'local' ? null : qr(to.url);
  const [head, text] = PROBLEMS[to.problem] || (code ? [] : ['No QR code', 'The address is too long. Type it on the phone.']);
  const note = head ? `<div id="problem" role="alert">${icon('alert')}<div><b>${head}</b><span>${text}</span></div></div>` : '';
  return { title: 'Start the trainer', tag: '', foot: 'Dry, phone-only practice. Never with a real firearm.', view: `<div id="join"><ol>
    ${step(1, 'Scan the QR code', 'With the camera of the phone')}${step(2, 'Tap your hand', 'Left hand or Right hand')}${step(3, 'Hold Test sound', 'Loud: keep the phone from your ears')}
    ${step(4, 'Tap Start', `Drill: ${label(drill('freestyle'))}. iPhone: tap Allow`)}${step(5, 'Turn the phone sideways', 'The screen faces your trigger finger')}</ol>
    <div id="scan">${code ? `<div id="qr" role="img" aria-label="QR code of the trainer">${qrSvg(code)}</div>` : ''}${note}${addressHtml(to)}</div></div>` };
}
function sign(id) {
  const m = drill(id), s = SIGNS[id];
  const row = ([key, note]) => { const [tone, pic] = COMMANDS[key]; return `<li class="${tone}">${icon(pic)}<b>${stepText(m, key)}</b><span>${note}</span></li>`; };
  return { title: badge(m) + m.name, tag: s.who, foot: s.last(m), view: `<ol id="sign">${s.rows.map(row).join('')}</ol>` };
}
function change() {
  const m = drill('freestyle'), cell = (text = '', on = false) => `<i${on ? ' class="on"' : ''}>${text}</i>`;
  const tap = (name, cells, text, note) => `<li><div class="mini ${name}" aria-hidden="true">${cells}</div><div><span>Tap</span> <b>${text}</b> <span>${note}</span></div></li>`;
  return { title: `Back to ${m.name}`, tag: '', foot: `On the start screen: tap Change drill, then ${label(m)}.`, view: `<ol id="change">
    ${tap('trainer', cell() + cell('<u>Pause</u>', true) + cell(), 'Pause', 'Top corner, at the muzzle')}${tap('pause', cell('<u>Change drill</u>', true) + cell() + cell() + cell(), 'Change drill', 'The tall button')}
    ${tap('drills', DRILL_MODES.map((x, i) => cell(i + 1, x === m)).join(''), label(m), 'It starts at once')}</ol>` };
}
function overview() {
  const tile = (id, name, note) => `<li><a href="#${id}"><b>${name}</b><span>${note}</span></a></li>`;
  return { title: 'Instructor page', tag: 'Signs for the projector', foot: '<span id="keys">Next sign: Page Down or an arrow key. Overview: Esc. </span>Once this page is open, it needs no connection.',
    view: `<ul id="tiles">${tile('join', 'Start the trainer', 'QR code and five steps')}${Object.keys(SIGNS).map(id => tile(id, badge(drill(id)) + drill(id).name, SIGNS[id].who)).join('')}${tile('change', 'Back to Freestyle', 'For a phone in another drill')}
      <li><a class="line" id="toTrainer" href="index.html"><b>Trainer</b><span>Open it on this device</span></a></li></ul>
      <p id="lead">Students stay in Freestyle. Your phone gives every beep: turn its volume up.</p>` };
}

const nameNow = () => { const n = location.hash.slice(1); return VIEWS.includes(n) ? n : 'overview'; };
let shown = null;                                      // the name of the view on the screen
function show() {
  const name = nameNow(), at = VIEWS.indexOf(name), first = shown === null;
  if (name === shown) return;
  shown = name;
  const v = name === 'overview' ? overview() : name === 'join' ? join() : name === 'change' ? change() : sign(name);
  $('app').dataset.view = name;
  $('title').innerHTML = v.title; $('tag').textContent = v.tag; $('view').innerHTML = v.view; $('foot').innerHTML = v.foot;
  for (const [id, to] of [['toOverview', at ? 0 : -1], ['toPrevious', at - 1], ['toNext', at + 1]]) {
    if (VIEWS[to]) { $(id).href = '#' + VIEWS[to]; $(id).removeAttribute('aria-disabled'); } else { $(id).removeAttribute('href'); $(id).setAttribute('aria-disabled', 'true'); }
  }
  scrollTo(0, 0);
  if (!first) $('title').focus({ preventScroll: true });    // a screen reader reads the new view, and the link that had the focus may be gone
}
/** For the keys: without an entry in the history, so that Back leaves the signs at once. */
const goTo = name => { if (name) { location.replace('#' + name); show(); } };

// A presenter remote sends Page Down and Page Up, some send the arrow keys.
const KEYS = { PageDown: 1, ArrowRight: 1, ArrowDown: 1, PageUp: -1, ArrowLeft: -1, ArrowUp: -1 };
function onKey(e) {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === 'Escape') { e.preventDefault(); goTo('overview'); return; }
  if (!KEYS[e.key]) return;
  e.preventDefault(); if (!e.repeat) goTo(VIEWS[VIEWS.indexOf(nameNow()) + KEYS[e.key]]);
}

function showInstructorPage() {
  $('toPrevious').innerHTML = icon('next', 26, 180); $('toNext').innerHTML = icon('next', 26);
  addEventListener('hashchange', show); addEventListener('keydown', onKey);
  show();
}

Object.assign(TT, { trainerAddress, showInstructorPage });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/instructor.js'] = '1.0.0';   // written by scripts/stamp.js
