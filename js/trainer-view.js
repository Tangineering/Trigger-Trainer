// Draws the trainer: the picture of the pistol, the command, the text and the button under the muzzle, the shot flash, the
// sensor readout. What they say comes from js/command.js.
(TT => {
'use strict';
const { reducedMotion, $, stage, sizeCanvas, escHtml, isIOS, S, Snd, screenAngle, axisMismatch, slidSince, commandFor, steady, infoFor,
  buttonFor, commandTexts, icon, dirIcon } = TT;

let hitTimer = null;
function flash() {
  if (TT.shotFlash && !reducedMotion()) { const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); return; }
  const z = $('trigZone'); z.classList.add('hit');
  clearTimeout(hitTimer); hitTimer = setTimeout(() => z.classList.remove('hit'), 150);
}

/* ======================= layout ======================= */
function rectFor(name) {
  const W = innerWidth, H = innerHeight, z = TDT.zoneFor(name, W);   // trigger and guard carry a px offset (D-72)
  const x = S.hand === 'left' ? 1 - z.x - z.w : z.x;
  return { left: x * W, top: z.y * H, width: z.w * W, height: z.h * H };
}
function layout() {
  document.querySelectorAll('[data-z]').forEach(el => {
    const r = rectFor(el.dataset.z);
    el.style.left = r.left + 'px'; el.style.top = r.top + 'px';
    el.style.width = r.width + 'px'; el.style.height = r.height + 'px';
  });
  stage.classList.toggle('lh', S.hand === 'left');
  document.body.classList.toggle('left', S.hand === 'left');      // mirrors the other screens (.page in css/base.css)
  stage.classList.toggle('dbg', !!S.debug);
  drawPistol();
  fitCommand();
  drawn = {};                                         // everything that depends on the size is drawn again
  if (TT.engine) render(TDT.rt(performance.now()));
}
/* The guard, the blade, the place where the shot breaks, the chevrons and the finger. They are drawn for the right hand, in
   px of the screen, on two layers that the style sheet mirrors for the left hand. The guard is one bar: down from the frame,
   round the front, along the bottom, and up to the grip. Its front edge is the front edge of the trigger zone (D-87). */
const GUARD_BAR = 7, BLADE_W = 16;
function drawPistol() {
  const W = innerWidth, H = innerHeight, Z = TDT.ZONES, g = TDT.zoneFor('guard', W), t = TDT.zoneFor('trigger', W);
  const frameEnd = (Z.frame.y + Z.frame.h) * H - 2, x0 = g.x * W, x1 = (g.x + g.w) * W - GUARD_BAR / 2, y1 = (g.y + g.h) * H - GUARD_BAR / 2;
  const r = 40 * W / 852, P = x0 + (g.w * W) * .3, leg = (P - x0) * Math.tan(Math.PI / 6);
  const guard = `M${x1} ${frameEnd} V${y1 - r} A${r} ${r} 0 0 1 ${x1 - r} ${y1} H${P} L${x0 - 2} ${y1 - leg}`;
  // The front face of the blade stands where it was before the zone grew toward the muzzle (D-87).
  const face = (t.x + t.w) * W - ((.06 + .14 * .22) * W - 5), top = t.y * H + 2, len = t.h * H * .86;
  const breakX = face - BLADE_W / 2 - S.pullPx, mid = top + len / 2;
  document.querySelectorAll('.art').forEach(a => { a.setAttribute('width', W); a.setAttribute('height', H); });
  $('guardBar').setAttribute('d', guard);
  $('guardFill').setAttribute('d', `${guard} V${frameEnd} Z`);
  for (const [k, v] of Object.entries({ x: face - BLADE_W, y: top, width: BLADE_W, height: len, rx: BLADE_W / 2 })) $('blade').setAttribute(k, v);
  $('breakMark').setAttribute('d', `M${breakX} ${top + 10} V${top + len - 6}`);
  const step = Math.min(14, (S.pullPx - 32) / 3);
  $('chevrons').innerHTML = step < 8 ? '' : [0, 1, 2].map(i => `<path d="M${face - BLADE_W - 9 - i * step} ${mid - 13} l-10 13 l10 13" opacity="${1 - i * .2}"/>`).join('');
  stage.style.setProperty('--under', frameEnd + 8 + 'px');                    // the panel under the muzzle starts here
  stage.style.setProperty('--guardEnd', (t.x + t.w) * W + 20 + 'px');
  stage.style.setProperty('--labelX', Z.grip.w * W + 46 + 'px');
  stage.style.setProperty('--labelY', top + len * .36 + 'px');
  // The finger lies on the frame strip, from the grip toward the muzzle; in an alarm it is shorter, beside larger letters.
  const y = (Z.rest.y + Z.rest.h / 2) * H, h = Z.rest.h * H * .62;
  $('fingerArt').innerHTML = finger(Z.grip.w * W, (Z.rest.x + Z.rest.w * .5) * W, y, h, 'calm') + finger(Z.grip.w * W, (Z.rest.x + Z.rest.w * .42) * W, y, h, 'red');
}
function finger(x0, tip, cy, h, cls) {
  const r = h / 2, crease = x => `M${x} ${cy - r * .55} q${r * .22} ${r * .55} 0 ${r * 1.1} M${x + r * .38} ${cy - r * .55} q${r * .22} ${r * .55} 0 ${r * 1.1}`;
  return `<g class="${cls}"><path d="M${x0} ${cy - r} H${tip - r} A${r} ${r} 0 0 1 ${tip - r} ${cy + r} H${x0}"/><g fill="none">`
    + `<path d="${crease(x0 + (tip - x0) * .28)}${crease(x0 + (tip - x0) * .54)}"/>`
    + `<path d="M${tip - r * .62} ${cy - r * .5} h-${r * .5} a${r * .5} ${r * .5} 0 0 0 0 ${r} h${r * .5} a${r * .5} ${r * .5} 0 0 0 0 -${r}z"/></g></g>`;
}
/** One letter size for all commands: the largest one at which the longest command fits beside the Pause button. */
function fitCommand() {
  const box = $('command'), ctx = $('dial').getContext('2d'), icons = 48;
  ctx.save(); ctx.font = `800 100px ${getComputedStyle(box).fontFamily}`;
  const texts = commandTexts(), widest = Math.max(...texts.map(t => ctx.measureText(t).width)) / 100;
  ctx.restore();
  box.style.fontSize = Math.max(20, Math.min(48, Math.floor((box.clientWidth - icons - 2) / widest))) + 'px';
}

/* ======================= sound ======================= */
// TAP FOR SOUND (WQ-059, D-147): training while the audio context is not running. The wait keeps it from flashing while
// Start or a return to the page is still bringing the sound up. A green command does not wait (js/command.js).
const SOUND_OFF_MS = 500;
let soundOffT = null; TT.soundOff = false;
function updateSoundNotice(t) {
  if (!TT.running || !Snd.ctx || Snd.on()) soundOffT = null;
  else if (soundOffT === null) soundOffT = t;
  TT.soundOff = soundOffT !== null && t - soundOffT >= SOUND_OFF_MS;
}
const soundState = () => (!Snd.ctx ? 'none' : Snd.on() ? (S.volume > 0 ? 'on' : 'mute') : TT.soundOff ? 'off' : 'starting');

/* ======================= one frame ======================= */
let slid = null;
/** What the command, the text and the button are calculated from (js/command.js). */
function trainerState(t) {
  const v = TT.engine.view(); slid = slidSince(v, t, slid);
  return { v, slid, d: TT.engine.status(), t, limit180: S.rule180, sound: soundState(), cancelled: TT.drillCancelled,
    motion: TT.motionBannerOpen ? 'none' : TDT.rotationFresh(TT.lastRotT, t) ? 'ok' : 'late',
    // The axis estimate contradicts the mapping in use: say so, change nothing (WQ-062; D-52, D-57).
    warn: TT.warnMsg || (axisMismatch() ? 'The 180 rule may miss a turn on this phone. Tell your instructor.' : '') };
}
/** The command of this moment and its text, also when the screen still shows the command before it; for the test hook. */
function commandNow(t) {
  const x = trainerState(t), c = commandFor(x);
  return { ...c, info: infoFor(c.key, x), button: buttonFor(c.key, x) };
}

let shown = null, drawn = {};                          // drawn: what each part shows now, so that a frame changes only what is new
/** Runs draw() when `value` differs from the last frame. */
function part(name, value, draw) {
  const k = typeof value === 'string' ? value : JSON.stringify(value);
  if (drawn[name] === k) return;
  drawn[name] = k; draw(value);
}
function render(t) {
  const x = trainerState(t), v = x.v, next = commandFor(x);
  shown = steady(shown, next, t);
  part('command', [shown.tone, shown.key, shown.text, shown.icon], () => {
    const c = $('command');
    c.setAttribute('aria-live', shown.tone === 'bad' ? 'assertive' : 'polite');
    stage.dataset.tone = shown.tone; stage.dataset.command = shown.key;
    $('commandIcon').innerHTML = icon(shown.icon, 38);
    $('commandText').textContent = shown.text;
  });
  if (shown.key === next.key) {                        // the text belongs to the command that shows
    part('info', infoFor(shown.key, x), drawInfo);
    part('button', [buttonFor(shown.key, x), note], drawButton);
  }
  drawFrameStrip(x, shown);
  drawTrigger(v, shown);
  if (S.debug) renderDebug(v);
}

/* The strip: solid with the finger on it, green only while every alarm can sound; white dashes where the finger belongs. */
function drawFrameStrip(x, c) {
  const on = x.v.restContact, bad = c.tone === 'bad', works = x.motion === 'ok' && x.sound === 'on';
  const wanted = ['place', 'off', 'shot', 'back'].includes(c.key);
  const cls = bad ? (on ? 'keep' : 'alarm') : on ? (works ? 'on' : 'on demo') : wanted ? 'want' : 'dim';
  part('strip', cls, () => { $('restZone').className = 'z rest ' + cls; });
  part('stripText', bad ? (on ? 'Keep your finger here' : x.v.triggerOnFrame ? 'Slide your finger higher' : c.key === 'turn' ? 'And your finger here' : 'Put your finger here') : c.key === 'place' && !on ? 'Index finger, flat' : '',
    s => { $('restText').textContent = s; });
  part('finger', on ? '' : bad ? 'red' : c.key === 'place' ? 'calm' : '', s => { $('fingerArt').dataset.show = s; });
}
const CHEVRON_PULL = 8;                                // px: the blade then covers the chevrons, which have done their work
function drawTrigger(v, c) {
  const aim = ['trigger', 'again', 'target'].includes(c.key) && v.onTrigger && !v.fired;
  part('trigger', ['z trigger', v.onTrigger ? 'on' : '', aim ? 'aim' : '', aim && v.pull < CHEVRON_PULL ? 'press' : ''].join(' '), s => {
    $('trigArt').setAttribute('class', 'art' + s.slice('z trigger'.length));
    $('trigZone').classList.toggle('on', v.onTrigger);
  });
  const shift = v.onTrigger ? Math.min(v.pull, S.pullPx * 1.2) : 0;             // the layer is mirrored for the left hand
  part('pull', shift.toFixed(1), () => { $('blade').style.transform = shift ? `translateX(${-shift}px)` : ''; });
}

const line = s => `<span>${escHtml(s)}</span>`;
function drawInfo(i) {
  const el = $('info'), small = i.small && i.small !== true ? `<small>${escHtml(i.small)}</small>` : '';
  el.classList.toggle('result', !!i.shot); el.classList.toggle('dialed', !!i.shot && i.shot.motion);
  if (i.shot) {
    $('infoText').innerHTML = `<b class="grade${i.word === 'Clean' || i.word === 'Shot' ? '' : ' miss'}">${escHtml(i.word)}</b>`
      + (i.dir ? `<b class="dir">${dirIcon(i.dir, 20)}${escHtml(i.dir)}</b>` : '') + `<small>${escHtml(i.note)}</small>`;
    if (i.shot.motion) drawDial();                    // nothing measured, nothing to draw
    return;
  }
  $('infoText').innerHTML = i.say ? `<p class="say${i.small ? ' small' : ''}">${i.say.map(line).join(' ')}</p>`
    : i.name ? `${i.num ? `<span class="num">${i.num}</span>` : ''}<b class="name">${escHtml(i.name)}${small}</b>`
    : i.label && 'count' in i ? `<span class="count">${i.count}</span><b class="label">${escHtml(i.label)}${small}${i.pips ? `<span class="pips">${Array.from({ length: i.pips }, (_, n) => `<i${n < i.count ? ' class="f"' : ''}></i>`).join('')}</span>` : ''}</b>`
    : `<b class="label">${escHtml(i.label)}${small}</b>`;
}

/* ======================= the button under the muzzle ======================= */
const NOTE_MS = 1300;
let note = '', noteTimer = null;
/** Shows a short answer on the Set downrange button. */
function buttonNote(text) {
  note = text; clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { note = ''; }, NOTE_MS);
}
function drawButton([kind]) {
  const b = $('downrangeBtn');
  $('motionFixBtn').hidden = kind !== 'motion';
  b.hidden = !kind || kind === 'motion';
  if (b.hidden) return;
  b.className = 'btn ui ' + kind + (b.classList.contains('holding') ? ' holding' : '');
  b.setAttribute('aria-label', kind === 'again' ? 'Downrange is set. Hold to set it again.' : 'Set downrange: point the muzzle at the targets first');
  b.innerHTML = note ? `<span>${escHtml(note)}</span>` : kind === 'again' ? icon('check') + '<span>Downrange set<small>Hold to set again</small></span>' : icon('up', 20) + '<span>Set downrange</span>';
}

/* ======================= drawings of the shots ======================= */
/** The empty target: the green ring is Clean. The drawing unit is 1/100 of its size, and 0,0 is the center. Returns the context,
 *  and at(h, v): the place of a deviation in degrees, at most at the edge. */
function emptyTarget(cv, size) {
  sizeCanvas(cv, size);
  const ctx = cv.getContext('2d'), scale = 20 / S.steadyDeg, R = 42;
  ctx.setTransform(ctx.getTransform().scale(size / 100).translate(50, 50));
  const circle = (r, fill, stroke, w) => { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.stroke(); };
  circle(48, '#171a1f', '#4b535e', 2);
  ctx.beginPath(); ctx.moveTo(-48, 0); ctx.lineTo(48, 0); ctx.moveTo(0, -48); ctx.lineTo(0, 48); ctx.lineWidth = 1; ctx.stroke();
  circle(20, 'rgba(47,191,113,.2)', '#2fbf71', 3);
  return { ctx, at: (h, v) => { const x = h * scale, y = -v * scale, m = Math.hypot(x, y); return m > R ? [x * R / m, y * R / m] : [x, y]; } };
}
/** A white dot is a clean shot, an amber triangle any other one. k = its size. */
function drawShot({ ctx, at }, s, k) {
  const [x, y] = at(s.h, s.v);
  ctx.beginPath();
  if (s.grade === 'Clean') { ctx.arc(x, y, 5 * k, 0, Math.PI * 2); ctx.fillStyle = '#fff'; }
  else { ctx.moveTo(x, y - 7.6 * k); ctx.lineTo(x + 7 * k, y + 4.7 * k); ctx.lineTo(x - 7 * k, y + 4.7 * k); ctx.closePath(); ctx.fillStyle = '#f5a524'; }
  ctx.fill();
}
/** The dial of the last shot on the trainer, with the trace of the muzzle up to the break. */
function drawDial() {
  const v = TT.engine.view(), s = v.shots[v.shots.length - 1], target = emptyTarget($('dial'), innerWidth < 700 ? 96 : 114), { ctx, at } = target;
  if (!s) return;
  const trace = (v.trace || []).slice(0, v.traceBreak < 0 ? undefined : v.traceBreak + 1);
  if (trace.length > 1) { ctx.beginPath(); trace.forEach(([h, u], i) => ctx[i ? 'lineTo' : 'moveTo'](...at(h, u))); ctx.strokeStyle = '#8db4ff'; ctx.lineWidth = 2.6; ctx.stroke(); }
  drawShot(target, s, 1);
}
/** All shots of the session, for Finished; a shot that was not measured has no place (WQ-062). */
function drawTarget(v, cv, size) {
  const target = emptyTarget(cv, size);
  target.ctx.globalAlpha = .85;
  v.shots.filter(s => s.motion).forEach(s => drawShot(target, s, .72));
}

function renderDebug(s) {
  const d = TT.engine.status();
  const tl = [...s.touches.entries()].map(([id, tc]) =>
    `  #${id} x${tc.x.toFixed(2)} y${tc.y.toFixed(2)} size ${tc.size ? tc.size.toFixed(0) + 'px' : 'n/a'}`).join('\n');
  $('debug').textContent =
    `rot ${s.rotEMA.toFixed(1)}°/s (limit ${S.moveDps})\n` +
    `lin ${s.linEMA.toFixed(2)} m/s² (limit ${S.moveAcc})\n` +
    `aim h ${s.aimH.toFixed(2)}° v ${s.aimV.toFixed(2)}°\n` +
    `orient ${screenAngle()}  axes ${S.axisMode}${isIOS ? ' (iOS)' : ''}  evts ${s.motionEvents}\n` +
    `axis est ${s.axisEst ? `${s.axisEst.cand} ×${s.axisEst.margin > 999 ? '>999' : s.axisEst.margin.toFixed(1)} (${s.axisEst.motionS.toFixed(0)}s)` : '—'}\n` +
    `rest ${s.onRest} armed ${s.armed} alarm ${s.alarmActive ? s.alarmReason : '-'}${TT.rec ? '  REC ' + TT.rec.log.length : ''}\n` +
    `180 ${s.refSet ? s.dev180.toFixed(1) + '°' : 'unset'} (limit ${S.limit180Deg}${S.rule180 ? '' : ', off'})  press ${s.inPress}\n` +
    `drift off frame ${s.devOff.toFixed(1)}° (limit ${S.offFrameDeg})\n` +
    `trigger ${s.onTrigger ? 'pull ' + s.pull.toFixed(0) + '/' + S.pullPx + 'px' + (s.fired ? ' FIRED' : '') : '-'}\n` +
    `vib: ${TT.vibLast}${TT.vibPat ? ` (pattern ${TT.vibPat})` : ''}\n` +
    (d ? `drill ${d.drill} ${d.phase}\n` : '') +
    `touches:\n${tl || '  none'}`;
}

Object.assign(TT, { flash, updateSoundNotice, render, layout, drawTarget, commandNow, buttonNote });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/trainer-view.js'] = '1.0.0';   // written by scripts/stamp.js
