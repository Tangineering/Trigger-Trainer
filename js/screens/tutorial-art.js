// The pictures of How it works.
(TT => {
'use strict';
const { reducedMotion, escHtml, DRILL_MODES } = TT;

function tutColors() {
  const cs = getComputedStyle(document.documentElement), v = (k, d) => (cs.getPropertyValue(k) || '').trim() || d;
  return { safe: v('--safe', '#2fbf71'), warn: v('--warn', '#f0a020'), bad: v('--bad', '#e5484d'), trig: v('--trig', '#3b82f6'),
           ink: v('--ink', '#e9ecef'), muted: v('--muted', '#9aa3ad'), line: v('--line', '#2c3138'), frame: v('--frame', '#24282e'),
           panel: v('--panel', '#1b1e23'), bg: v('--bg', '#121417'), steelHi: v('--steel-hi', '#4c535c'), steelLo: v('--steel-lo', '#2f343a'),
           skin: '#d9c2ae' };
}
function tutPics() {
  const C = tutColors(), A = !reducedMotion(), an = k => A ? ` class="tu-${k}"` : '';
  const svg = body => `<svg viewBox="0 0 844 390" xmlns="http://www.w3.org/2000/svg" font-family="system-ui,sans-serif">`
    + `<rect width="844" height="390" fill="${C.bg}"/>${body}</svg>`;
  /* The trainer screen. o.hl: highlighted parts (others dimmed); o.finger: 'frame' | 'off' | 'trigger' | 'pull'. */
  const screenPic = (o = {}) => {
    const hl = o.hl || [], dim = k => hl.length && !hl.includes(k) ? ' opacity=".28"' : '';
    const ring = (x, y, w, h, c, rx = 12) => `<rect x="${x-6}" y="${y-6}" width="${w+12}" height="${h+12}" rx="${rx+4}" fill="none" stroke="${c}" stroke-width="4"${an('pulse')}/>`;
    const stCol = { safe: C.safe, bad: '#d13438', trig: '#2563eb', warn: C.warn, idle: C.steelLo }[o.stc || 'idle'];
    const pw = Math.max(260, (o.status || '').length * 10 + 40);
    let s = `<defs>
      <linearGradient id="tuSt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.steelHi}"/><stop offset="1" stop-color="${C.steelLo}"/></linearGradient>
      <pattern id="tuHatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="#1a1d21"/><rect width="6" height="12" fill="#202429"/></pattern>
      <marker id="tuAhw" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.ink}"/></marker>
      <marker id="tuAhb" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.bad}"/></marker>
      <marker id="tuAhs" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.safe}"/></marker>
    </defs>
    <g${o.sway ? an('sway') : ''}>
    <g${dim('slide')}>
      <rect x="17" y="12" width="810" height="82" rx="14" fill="url(#tuSt)"/>
      ${Array.from({ length: 8 }, (_, i) => `<rect x="${34 + i * 13}" y="20" width="4" height="66" rx="2" fill="rgba(0,0,0,.35)"/>`).join('')}
      <rect x="${422 - pw / 2}" y="29" width="${pw}" height="30" rx="15" fill="${stCol}"/>
      <text x="422" y="50" text-anchor="middle" font-size="15" font-weight="700" letter-spacing="1" fill="#fff">${o.status || 'PLACE FINGER ON FRAME'}</text>
      <text x="422" y="76" text-anchor="middle" font-size="12" fill="#d5dade">Shots ${o.shots || 0} · Clean ${o.clean || 0} · Alarms ${o.alarms || 0} · 180s 0</text>
      <text x="760" y="85" text-anchor="end" font-size="11" letter-spacing="2" fill="${C.muted}">MUZZLE ▸</text>
      <circle cx="796" cy="52" r="19" fill="#22262b" stroke="#3a4048"/><text x="796" y="58" text-anchor="middle" font-size="17" fill="${C.ink}">⚙</text>
    </g>
    <g${dim('grip')}>
      <rect x="0" y="101" width="203" height="289" rx="18" fill="url(#tuHatch)"/>
      <text x="101" y="240" text-anchor="middle" font-size="11" letter-spacing="2" fill="${C.muted}">GRIP</text>
      <text x="101" y="256" text-anchor="middle" font-size="11" letter-spacing="1" fill="${C.muted}">(ignored)</text>
    </g>
    <g${dim('frame')}>
      <rect x="203" y="101" width="624" height="119" rx="8" fill="${C.frame}"/>
      <rect x="263" y="110" width="546" height="100" rx="12" fill="${o.frameOn ? 'rgba(47,191,113,.24)' : 'rgba(255,255,255,.04)'}"
            stroke="${o.frameOn ? C.safe : 'rgba(255,255,255,.28)'}" stroke-width="2" ${o.frameOn ? '' : 'stroke-dasharray="7 6"'}/>
      <text x="536" y="166" text-anchor="middle" font-size="11" letter-spacing="2" fill="${o.frameOn ? '#c9f3dc' : C.muted}">INDEX FINGER — FLAT ON FRAME</text>
    </g>
    <g${dim('trigger')}>
      <path d="M203,305 L290,357 L470,357 Q510,357 510,317 L510,220" fill="none" stroke="${C.frame}" stroke-width="9" stroke-linejoin="round"/>
      <g${o.finger === 'pull' ? an('pull') : ''}><rect x="425" y="226" width="16" height="102" rx="8" fill="${o.trigOn ? C.trig : '#7d838b'}"/></g>
      <text transform="translate(470,285) rotate(90)" text-anchor="middle" font-size="10" letter-spacing="1.5" fill="${C.muted}">TRIGGER</text>
    </g>
    <g${dim('down')}>
      ${o.downSet ? '' : `<text x="653" y="304" text-anchor="end" font-size="12" fill="${C.warn}">180 check off — set</text><text x="653" y="321" text-anchor="end" font-size="12" fill="${C.warn}">downrange</text>`}
      <rect x="521" y="341" width="132" height="37" rx="9" fill="${o.downSet ? '#1f3a2b' : C.warn}" ${o.downSet ? `stroke="${C.safe}"` : ''}/>
      <text x="587" y="365" text-anchor="middle" font-size="14" font-weight="600" fill="${o.downSet ? '#c9f3dc' : '#2a1a00'}">Set downrange</text>
    </g>
    <g${dim('radar')}>
      <circle cx="746" cy="298" r="80" fill="${C.panel}" stroke="${C.line}"/>
      <line x1="666" y1="298" x2="826" y2="298" stroke="#30353c"/><line x1="746" y1="218" x2="746" y2="378" stroke="#30353c"/>
      <circle cx="746" cy="298" r="55" fill="none" stroke="#9a6a12" stroke-width="1.5"/>
      <circle cx="746" cy="298" r="22" fill="none" stroke="#1f8a52" stroke-width="1.5"/>
      ${o.trace ? `<path d="M746,298 q6,-3 9,4 t-4,10 t8,6" fill="none" stroke="${C.trig}" stroke-width="2.5"/><circle cx="759" cy="318" r="5" fill="${C.safe}" stroke="#fff" stroke-width="1.5"/>
        <text x="653" y="236" text-anchor="end" font-size="13" font-weight="700" fill="${C.safe}">Last: Clean 0.40°</text>
        <text x="653" y="254" text-anchor="end" font-size="11" fill="${C.muted}">low-right</text>` : ''}
    </g>
    </g>`;
    const R = { frame: [263, 110, 546, 100], trigger: [410, 222, 72, 112], radar: [666, 218, 160, 160], down: [521, 341, 132, 37] };
    hl.forEach(k => { const r = R[k]; if (r && !o.noRing) s += ring(...r, o.ringC || C.trig); });
    if (o.finger === 'frame') s += `<rect x="150" y="124" width="${o.short ? 300 : 430}" height="34" rx="17" fill="${C.skin}" opacity=".92"/>
       <ellipse cx="${o.short ? 432 : 562}" cy="141" rx="12" ry="11" fill="#e9d8c8"/>`;
    if (o.finger === 'off') s += `<path d="M150,190 Q240,198 330,236" stroke="${C.skin}" stroke-width="34" stroke-linecap="round" fill="none" opacity=".92"/>`;
    if (o.finger === 'trigger' || o.finger === 'pull')
      s += `<g${o.finger === 'pull' ? an('pull') : ''}><path d="M150,195 Q300,200 412,262" stroke="${C.skin}" stroke-width="34" stroke-linecap="round" fill="none" opacity=".92"/>
        <ellipse cx="418" cy="268" rx="13" ry="12" fill="#e9d8c8"/></g>`;
    if (o.finger === 'pull') s += `<path d="M396,350 L346,350" stroke="${C.ink}" stroke-width="3" marker-end="url(#tuAhw)"/>
        <text x="371" y="342" text-anchor="middle" font-size="11" fill="${C.ink}">pull back</text>`;
    // the shot flash stays inside the picture, and only when Shot flash is on and motion is not reduced (WQ-044)
    if (o.bang && A && TT.shotFlash) s += `<rect class="tu-bang" opacity="0" x="0" y="0" width="844" height="390" fill="#fff"/>`;
    if (o.move) { const c = o.move === 'bad' ? C.bad : C.safe, m = o.move === 'bad' ? 'tuAhb' : 'tuAhs';
      s += `<path d="M60,40 q-40,40 0,80" fill="none" stroke="${c}" stroke-width="5" marker-start="url(#${m})" marker-end="url(#${m})"/>
            <path d="M790,250 q44,40 0,90" fill="none" stroke="${c}" stroke-width="5" marker-start="url(#${m})" marker-end="url(#${m})"/>`; }
    if (o.alarm) s += `<rect x="3" y="3" width="838" height="384" rx="10" fill="none" stroke="${C.bad}" stroke-width="8"${an('blink')}/>`;
    return svg(s);
  };
  const holdPic = () => svg(`<defs><marker id="tuM1" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${C.muted}"/></marker></defs>
    <g transform="translate(150,70)">
      <rect x="0" y="0" width="420" height="200" rx="26" fill="${C.panel}" stroke="#3a4048" stroke-width="6"/>
      <rect x="20" y="16" width="380" height="40" rx="8" fill="#3d434b"/>
      <rect x="20" y="62" width="380" height="58" rx="8" fill="${C.frame}"/>
      <rect x="70" y="70" width="310" height="42" rx="10" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="2" stroke-dasharray="6 5"/>
      <rect x="20" y="62" width="100" height="130" rx="10" fill="#202429"/>
      <rect x="178" y="122" width="10" height="56" rx="5" fill="#7d838b"/>
      <path d="M-60,150 Q-10,170 40,120 L140,104" stroke="${C.skin}" stroke-width="30" stroke-linecap="round" fill="none" opacity=".92"/>
      <path d="M-80,210 Q20,240 110,200" stroke="${C.skin}" stroke-width="44" stroke-linecap="round" fill="none" opacity=".55"/>
      <path d="M440,100 L560,100" stroke="${C.muted}" stroke-width="3" marker-end="url(#tuM1)" stroke-dasharray="8 6"/>
      <text x="500" y="88" text-anchor="middle" font-size="16" fill="${C.ink}" font-weight="600">muzzle</text>
      <text x="500" y="124" text-anchor="middle" font-size="13" fill="${C.muted}">downrange</text>
    </g>
    <text x="420" y="330" text-anchor="middle" font-size="16" fill="${C.ink}">Landscape, screen facing you, top edge = top of the slide.</text>
    <text x="420" y="356" text-anchor="middle" font-size="14" fill="${C.muted}">Left-handed? Settings → Shooting hand mirrors everything.</text>`);
  const drillPic = () => {
    const step = (x, lbl, sub, c) => `<g transform="translate(${x},150)"><circle r="34" fill="${C.panel}" stroke="${c}" stroke-width="3"/>
       <text y="7" text-anchor="middle" font-size="20" fill="${c}" font-weight="700">${lbl}</text>
       <text y="62" text-anchor="middle" font-size="13" fill="${C.ink}">${sub[0]}</text><text y="80" text-anchor="middle" font-size="12" fill="${C.muted}">${sub[1]}</text></g>`;
    const arr = x => `<path d="M${x},150 l40,0" stroke="${C.muted}" stroke-width="3" marker-end="url(#tuM2)"/>`;
    const names = DRILL_MODES.filter(m => m.ready).map(m => m.name).join(', ');
    return svg(`<defs><marker id="tuM2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${C.muted}"/></marker></defs>
    <text x="422" y="56" text-anchor="middle" font-size="18" font-weight="700" fill="${C.ink}">Every drill runs the same way</text>
    ${step(90, '✋', ['finger on', 'the frame'], C.safe)}${arr(134)}
    ${step(258, '♪', ['start beep', '1–5 s later'], C.warn)}${arr(302)}
    ${step(426, '●●', ['fire', 'the string'], C.trig)}${arr(470)}
    ${step(594, '✋', ['finger back', 'on the frame'], C.safe)}${arr(638)}
    ${step(756, '✓', ['tone +', 'your times'], C.safe)}
    <rect x="120" y="290" width="604" height="58" rx="12" fill="${C.panel}" stroke="${C.line}"/>
    <text x="422" y="314" text-anchor="middle" font-size="14" fill="${C.ink}">Start screen → <tspan font-weight="700">Drill</tspan>: ${escHtml(names)}</text>
    <text x="422" y="335" text-anchor="middle" font-size="12" fill="${C.muted}">All the safety rules stay on during a drill. Pausing cancels the run.</text>`);
  };
  return { screenPic, holdPic, drillPic, C };
}

Object.assign(TT, { tutPics });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/tutorial-art.js'] = '1.0.0';   // written by scripts/stamp.js
