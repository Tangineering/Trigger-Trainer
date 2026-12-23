// Draws the trainer: layout, guard, status, notices, target, shot flash, sensor readout.
(TT => {
'use strict';
const { reducedMotion, $, stage, sizeCanvas, statusEl, isIOS, S, Snd, drillLineText, screenAngle, axisMismatch } = TT;

let hitTimer = null;
function flash() {
  if (TT.shotFlash && !reducedMotion()) { const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); return; }
  const z = $('trigZone'); z.classList.add('hit');
  clearTimeout(hitTimer); hitTimer = setTimeout(() => z.classList.remove('hit'), 150);
}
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
  stage.classList.toggle('dbg', !!S.debug);
  $('muzzleTag').textContent = S.hand === 'left' ? '◂ MUZZLE' : 'MUZZLE ▸';
  drawGuard(rectFor('guard'));
  sizeBlade(rectFor('trigger'), rectFor('guard'));
  const tr = rectFor('target');
  // Leave 160 px beside the dial for the shot text and the nowrap Set downrange button, so the button stays
  // clear of the guard's front edge on small phones (D-74; 140 → 160 px when the guard grew 20 px, D-83).
  sizeCanvas($('target'), Math.max(60, Math.min(tr.height - 8, tr.width * 0.55, tr.width - 160, 220)));
  if (TT.engine) drawTarget(TT.engine.state);
}
/* Blade length (D-78, D-79): the tip goes halfway between the D-71 tip (64% of the trigger zone) and the
   guard bar's inner edge (guard zone bottom minus GUARD.bar). The blade top stays at 2% of the zone.
   Blade position (D-87): the zone now reaches the guard's front edge (.06·W further forward than before), and
   the blade's front face stays where the old rule put it (14% of the old .22·W zone behind the old front edge),
   moved BLADE_FWD_PX toward the muzzle. The label is centred between that face and the guard bar's inner edge. */
const BLADE_FWD_PX = 5;
function sizeBlade(z, g) {
  const oldTip = z.top + 0.64 * z.height, inner = g.top + g.height - GUARD.bar;
  $('blade').style.height = ((oldTip + inner) / 2 - (z.top + 0.02 * z.height)) + 'px';
  const off = (0.06 + 0.14 * 0.22) * innerWidth - BLADE_FWD_PX, tz = $('trigZone');
  tz.style.setProperty('--bladeOff', off + 'px');
  tz.style.setProperty('--gapMid', (off + GUARD.bar) / 2 + 'px');
}
/* Trigger guard, drawn right-handed in the guard zone's pixel box (x = 0 is the grip's front edge;
   .lh mirrors the SVG). One bar: front edge down from the frame, rounded front-bottom corner, bottom run
   under the trigger, rear curve, then a rear leg rising rearwards at GUARD.legDeg into the grip, with a
   filled fillet in the corner under the leg (D-71, D-73). Radii scale with the viewport width. */
const GUARD = { bar: 7, frontR: 40, rearR: 22, rearRun: 0.30, legDeg: 30, fillet: 10, refW: 852 };
function drawGuard(r) {
  const w = r.width, h = r.height, k = innerWidth / GUARD.refW, s = GUARD.bar, hs = s / 2;
  const xf = w - hs, yb = h - hs;                                  // stroke centre lines: front edge, bottom
  const P = w * GUARD.rearRun;                                     // bottom/leg corner, from the grip edge
  const a = GUARD.legDeg * Math.PI / 180, tn = Math.tan(a);
  const Rf = Math.max(0, Math.min(GUARD.frontR * k, (xf - P) / 2, yb / 2));
  const Rr = GUARD.rearR * k, t = Rr * Math.tan(a / 2);          // rear-curve tangent length
  const yj = yb - P * tn;                                          // leg centre line at the grip edge
  const f = (n, d = 1) => n.toFixed(d);
  // Start above the box and finish past the grip edge so the SVG viewport clips both ends flush.
  $('guardBar').setAttribute('d',
    `M${f(xf)} ${f(-s)} L${f(xf)} ${f(yb - Rf)} A${f(Rf)} ${f(Rf)} 0 0 1 ${f(xf - Rf)} ${f(yb)} ` +
    `L${f(P + t)} ${f(yb)} A${f(Rr)} ${f(Rr)} 0 0 1 ${f(P - t * Math.cos(a))} ${f(yb - t * Math.sin(a))} ` +
    `L${f(-s)} ${f(yj - s * tn)}`);
  $('guardBar').style.strokeWidth = s + 'px';
  // Fillet: the 60° corner between the grip edge and the leg's underside, closed with a concave curve.
  const yl = yj + hs / Math.cos(a), F = GUARD.fillet * k;          // leg underside at the grip edge
  $('guardFillet').setAttribute('d',
    `M0 ${f(yl - 1)} L0 ${f(yl + F)} Q0 ${f(yl)} ${f(F * Math.cos(a))} ${f(yl + F * Math.sin(a))} ` +
    `L${f(F * Math.cos(a))} ${f(yl + F * Math.sin(a) - hs)} Z`);
}

// TAP FOR SOUND (WQ-059, D-147): training while the audio context is not running. The wait keeps it from flashing while
// Start or a return to the page is still bringing the sound up. The text is set only then, so a screen reader reads it.
const SOUND_OFF_MS = 500;
let soundOffT = null; TT.soundOff = false;
function updateSoundNotice(t) {
  if (!TT.running || !Snd.ctx || Snd.on()) soundOffT = null;
  else if (soundOffT === null) soundOffT = t;
  const off = soundOffT !== null && t - soundOffT >= SOUND_OFF_MS;
  if (off === TT.soundOff) return;
  TT.soundOff = off;
  $('soundNotice').textContent = off ? 'TAP FOR SOUND' : '';
  $('soundNotice').classList.toggle('show', off);
}
function render(t) {
  const s = TT.engine.state;
  updateSoundNotice(t);
  const rotOk = TDT.rotationFresh(TT.lastRotT, t);
  $('restZone').classList.toggle('on', s.restContact);
  $('restZone').classList.toggle('nodata', !rotOk);
  $('trigZone').classList.toggle('on', !!s.trig);
  const shift = s.trig ? Math.min(s.trig.pull, S.pullPx * 1.2) * (S.hand === 'left' ? 1 : -1) : 0;
  $('blade').style.transform = shift ? `translateX(${shift}px)` : '';

  // SAFE needs rotation data (WQ-062, D-151): without it the alarms cannot sound. Demo once the no-motion banner is open;
  // before that (just after Start or a return, a short stall) the pill says what it waits for.
  if (s.alarmActive && s.alarmReason === '180') setStatus('bad', '180 — TURN BACK DOWNRANGE');
  else if (s.alarmActive && !s.armed) setStatus('bad', 'ALARM — FINGER ON FRAME FIRST');   // trigger before the frame (D-149)
  else if (s.alarmActive) setStatus('bad', 'ALARM — MOVED, FINGER OFF FRAME');
  else if (!s.armed) setStatus('', 'PLACE FINGER ON FRAME');
  else if (s.onRest && TT.motionBannerOpen) setStatus('warn', 'DEMO: NO ALARMS');
  else if (s.onRest && !rotOk) setStatus('', 'WAITING FOR MOTION DATA');
  else if (s.onRest) setStatus('safe', 'SAFE');
  else if (s.trig) setStatus('trig', s.trig.fired ? 'SHOT — RESET OR RETURN TO FRAME' : 'ON TRIGGER — HOLD STILL');
  else setStatus('warn', 'OFF FRAME — HOLD STILL');
  const dtx = drillLineText(s), dle = $('drillLine');
  if (dle.textContent !== dtx) dle.textContent = dtx;

  const dl = $('dirLine'), db = $('downrangeBtn');
  db.hidden = !S.rule180;
  db.classList.toggle('unset', !s.refSet);
  const label = s.refSet ? 'Reset downrange' : 'Set downrange';
  if (db.textContent !== label) db.textContent = label;
  if (!S.rule180) dl.textContent = '';
  else if (!rotOk) { dl.textContent = s.refSet ? 'Muzzle direction unknown — no motion data' : '180 check off — no motion data'; dl.className = 'warn'; }
  else if (!s.refSet) { dl.textContent = '180 check off — set downrange'; dl.className = 'warn'; }
  else {
    dl.textContent = `Muzzle ${Math.round(s.dev180)}° from downrange`;
    dl.className = s.dev180 > S.limit180Deg ? 'bad' : s.dev180 > S.limit180Deg - 20 ? 'warn' : '';
  }

  // The axis estimate contradicts the mapping in use: say so, change nothing (WQ-062; D-52, D-57).
  const warn = TT.warnMsg || (axisMismatch() ? 'Check the 180 rule: this phone may report turns in another order. Tell your instructor.' : '');
  if ($('warnLine').textContent !== warn) $('warnLine').textContent = warn;

  drawTarget(s);
  if (S.debug) renderDebug(s);
}
function setStatus(cls, text) {
  if (TT.motionBannerOpen && cls !== 'bad' && !/^DEMO/.test(text)) text = 'DEMO · ' + text;   // WQ-062 (D-151, replaces D-124)
  const key = cls + '|' + text;
  if (statusEl.dataset.k === key) return;
  statusEl.dataset.k = key;
  statusEl.className = 'pill ' + cls;
  statusEl.textContent = text;
}
function renderStats() {
  const s = TT.engine.state, shots = s.shots;
  const clean = shots.filter(x => x.grade === 'Clean').length;
  $('stats').textContent = `Shots ${shots.length} · Clean ${clean} · Alarms ${s.violations}` + (S.rule180 ? ` · 180s ${s.breaks180}` : '');
  const x = shots[shots.length - 1];
  // One unbreakable phrase per line: "Last: Jerked 4.19°" / "high-left" / "during alarm"
  const parts = !x ? [] : [`Last: ${x.grade}${x.motion ? ' ' + x.dev.toFixed(2) + '°' : ''}`, x.dir, x.unsafe ? 'during alarm' : ''];
  $('lastShot').replaceChildren(...parts.filter(Boolean).map(p => {
    const d = document.createElement('div'); d.style.whiteSpace = 'nowrap'; d.textContent = p; return d;
  }));
}
function renderDebug(s) {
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
    `trigger ${s.trig ? 'pull ' + s.trig.pull.toFixed(0) + '/' + S.pullPx + 'px' + (s.trig.fired ? ' FIRED' : '') : '-'}\n` +
    `vib: ${TT.vibLast}${TT.vibPat ? ` (pattern ${TT.vibPat})` : ''}\n` +
    (s.drill ? `drill ${s.drill.id} ${s.drill.phase}\n` : '') +
    `touches:\n${tl || '  none'}`;
}

/* ======================= target drawing ======================= */
// cv/count/trace: the summary reuses this to plot every kept shot without the live trace.
function drawTarget(s, cv = $('target'), count = 10, trace = true) {
  const ctx = cv.getContext('2d');
  const W = parseFloat(cv.style.width) || 100, c = W / 2, R = c - 3;
  const scale = R / (3.5 * S.steadyDeg);
  ctx.clearRect(0, 0, W, W);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.beginPath(); ctx.moveTo(c - R, c); ctx.lineTo(c + R, c); ctx.moveTo(c, c - R); ctx.lineTo(c, c + R); ctx.stroke();
  [[2.5 * S.steadyDeg, 'rgba(240,160,32,.55)'], [S.steadyDeg, 'rgba(47,191,113,.8)']].forEach(([deg, col]) => {
    ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(c, c, deg * scale, 0, Math.PI * 2); ctx.stroke();
  });
  const P = (h, v) => {
    let x = h * scale, y = -v * scale; const m = Math.hypot(x, y);
    if (m > R) { x *= R / m; y *= R / m; }
    return [c + x, c + y];
  };
  const tr = !trace ? null : (s.trig && s.trig.trace.length) ? s.trig : s.lastTrace;
  if (tr && tr.trace.length > 1) {
    const brk = tr.breakIdx < 0 ? tr.trace.length : tr.breakIdx;
    const line = (pts, col) => {
      ctx.strokeStyle = col; ctx.beginPath();
      pts.forEach(([h, v], i) => { const [x, y] = P(h, v); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      ctx.stroke();
    };
    ctx.lineWidth = 1.5;
    line(tr.trace.slice(0, brk + 1), 'rgba(59,130,246,.9)');
    if (brk < tr.trace.length - 1) line(tr.trace.slice(brk), 'rgba(255,255,255,.35)');
  }
  const newest = s.shots[s.shots.length - 1];
  s.shots.slice(-count).forEach(x => {
    if (!x.motion) return;                            // not measured: no position to plot (WQ-062)
    const [px, py] = P(x.h, x.v), last = x === newest;
    ctx.fillStyle = x.grade === 'Clean' ? '#2fbf71' : x.grade === 'Moved' ? '#f0a020' : '#e5484d';
    ctx.globalAlpha = last ? 1 : 0.55;
    ctx.beginPath(); ctx.arc(px, py, last ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
    if (last) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
  });
  ctx.globalAlpha = 1;
}

Object.assign(TT, { renderStats, flash, render, layout, drawTarget });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/trainer-view.js'] = '1.0.0';   // written by scripts/stamp.js
