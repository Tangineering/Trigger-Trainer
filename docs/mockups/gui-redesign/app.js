/* GUI redesign draft: screens, navigation and a small imitation of the trainer (no sensors, no sound, no storage). */
'use strict';
const SIZES = {                                       // [w, h, left inset, right inset, top, bottom]
  '852x340': ['iPhone 15, landscape', 852, 340, 59, 59, 8, 21], '667x331': ['Small iPhone, landscape', 667, 331, 14, 14, 8, 10],
  '892x360': ['Android, landscape', 892, 360, 28, 28, 8, 16], '393x660': ['iPhone 15, portrait', 393, 660, 16, 16, 8, 14],
};
const DRILLS = [                                      // steps: [picture, state for command(), caption, sim]
  { id: 'freestyle', name: 'Freestyle', sub: 'Practice, no timer', steps: [
    ['move', 'safe', 'Finger flat on the frame. Walk and turn as you like.'],
    ['stop', 'trigger', 'Stop first. Hold still while you press.'],
    ['frame', 'shot', 'Put it back before you move again.']], side: 'No timer and no beep. Good for a first try.' },
  { id: 'lowready', name: 'Low Ready', sub: 'Beep, raise, two shots', timed: true, reps: 5, steps: [
    ['waitLow', 'wait', 'Muzzle low. Finger on the frame.'],
    ['raiseFire', 'go', 'Raise first. Hold still for each shot.'],
    ['lower', 'back', 'Three beeps: lower. Do it five times.']] },
  { id: 'box', name: 'Box Drill', sub: 'Shoot, walk, shoot', timed: true, reps: 5, steps: [
    ['fire2', 'go', 'Start at spot 1, after the beep.'],
    ['frameBeeps', 'back', 'Three beeps tell you to walk.'],
    ['box', 'cue', 'Finger on the frame. Then 3, 4 and back to 1.', { rep: 2 }]], side: 'Mark four spots on the floor before you start.' },
  { id: 'bill', name: 'Bill Drill', sub: 'Six fast shots', timed: true, shots: 6, steps: [
    ['waitLevel', 'wait', 'Finger on the frame.'],
    ['fire6', 'go', 'As fast as you can hold still.'],
    ['frame', 'back', 'This ends the run and shows your result.']], side: 'The timer stops at shot six.' },
  { id: 'transitions', name: 'Transitions', sub: 'Two shots per target', timed: true, shots: 10, steps: [
    ['waitLow', 'wait', 'Muzzle low. Finger on the frame.'],
    ['raiseFire', 'go', 'Two at the first target.'],
    ['swing', 'target', 'The finger may stay on the trigger. Five pairs.']], side: 'Put up two or three targets before you start.' },
];
/* The instructor's Run view: states in order, each with a short note. The words, colours and icons come from command(). */
const RUN = {
  freestyle: [['place', 'Index finger, flat'], ['safe', 'Walk and turn'], ['off', 'Finger off the frame'], ['trigger', 'Fingertip on the trigger'], ['shot', 'Or press again']],
  lowready: [['place', 'Muzzle low'], ['wait', 'All phones together'], ['go', 'Hold still for each shot'], ['back', 'Then three beeps'], ['cue', 'Muzzle low. Five reps']],
  box: [['place', 'At spot 1'], ['wait', 'One beep'], ['go', 'Hold still for each shot'], ['back', 'Then three beeps'], ['cue', 'Walk. Then 3, 4, back to 1', { rep: 2 }]],
  bill: [['place', 'Point at the target'], ['wait', 'One beep'], ['go', 'As fast as you can hold still'], ['again', 'Until shot six'], ['back', 'This ends the run']],
  transitions: [['place', 'Muzzle low'], ['wait', 'One beep'], ['go', 'At the first target'], ['target', 'Finger may stay on the trigger'], ['back', 'After five pairs']],
};
const D = id => DRILLS.find(d => d.id === id), numOf = id => DRILLS.findIndex(d => d.id === id) + 1;
const badge = id => `<span class="num">${numOf(id)}</span>`;

/* ---------- state of the draft ---------- */
const A = { size: '852x340', hand: 'right', drill: 'freestyle', code: '', allowed: false, down: false, vol: 80, sens: 'Default', flash: true, details: 'bill',
  demo: false,                                        // the student went on without motion data: no alarm can sound
  count: 0,                                           // shots this session; Restart in a timed drill and Change drill keep it
  typed: '', joinErr: false, drMsg: '', opt: { r180: 'On', axis: 'Auto', dbg: 'Off' }, adv: {}, restore: 0, rec: false,
  ins: { code: 'RANGE7', drill: 'lowready', sens: 'Default' } };   // the instructor page has its own choices
const CODE_MAX = 8, cleanCode = v => v.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, CODE_MAX);
let drTimer = null, held = false;
let sim = null, simTimer = null, screen = 'home', arg = '', lockUntil = 0, trail = [], shown = location.hash;
const freshSim = () => ({ shots: 0, rep: 1, phase: 'standby', n: 3 });
sim = freshSim();

/* ---------- the one command table: engine state + drill phase -> one order, at most 19 characters ----------
   Tone: safe = finger on the frame; hold = be careful; trig = press; bad = alarm; steel = waiting for the student. */
function command(ts, id, s) {
  const d = D(id), go = { lowready: 'RAISE, FIRE TWO', box: 'FIRE TWO OR MORE', bill: 'FIRE SIX', transitions: 'RAISE, FIRE TWO' };
  switch (ts) {
    case 'place': return ['steel', 'down', 'FINGER ON THE FRAME'];
    case 'safe': return ['safe', 'check', 'SAFE TO MOVE'];
    case 'wait': case 'count': return ['safe', 'sound', 'WAIT FOR THE BEEP'];
    case 'go': return ['trig', 'play', go[id] || 'FIRE TWO'];
    case 'off': return ['hold', 'still', 'HOLD STILL'];
    case 'trigger': return ['trig', 'press', 'PRESS STRAIGHT BACK'];
    case 'again': return ['trig', 'press', 'PRESS AGAIN'];
    case 'target': return ['trig', 'swap', 'NEXT TARGET'];
    case 'shot': case 'back': return ['trig', 'down', 'FINGER ON THE FRAME'];
    case 'keep': return ['safe', 'check', 'KEEP IT THERE'];
    case 'cue': return id === 'box' ? ['safe', 'walk', s.rep >= 5 ? 'BACK TO SPOT 1' : `MOVE TO SPOT ${s.rep}`] : ['safe', 'down', 'BACK TO LOW READY'];
    case 'alarm': return ['bad', 'alert', 'FINGER ON THE FRAME'];
    case 'a180': return ['bad', 'turn', 'POINT DOWNRANGE'];
    case 'two': return ['hold', 'two', 'LIFT EXTRA FINGER'];
    case 'nosound': return ['hold', 'mute', 'TAP FOR SOUND'];
    case 'a180off': return ['bad', 'turn', 'POINT DOWNRANGE'];
    case 'moved': case 'jerked': return command('shot', id, s);
    case 'demo': return ['hold', 'alert', 'DEMO: NO ALARMS'];
  }
}
/* What this phone shows. Without motion data nothing is ever green, and SAFE TO MOVE is never shown. */
function live(ts) {
  if (A.demo && ts === 'safe') ts = 'demo';
  const c = command(ts, A.drill, sim); return A.demo && c[0] === 'safe' ? ['steel', c[1], c[2]] : c;
}
const stepText = (d, st) => command(st[1], d.id, Object.assign(freshSim(), st[3]))[2];
const STATES = [['place', 'Place finger'], ['safe', 'Safe to move'], ['off', 'Off the frame'], ['trigger', 'On the trigger'], ['shot', 'Shot fired, clean'], ['moved', 'Shot fired, moved'], ['jerked', 'Shot fired, jerked'], ['alarm', 'Movement alarm'],
  ['a180', '180 alarm'], ['a180off', '180 alarm, finger off'], ['two', 'Two fingers'], ['nosound', 'No sound'], ['demo', 'No motion data (demo)'], ['wait', 'Wait for the beep'], ['count', 'Class countdown'],
  ['go', 'After the beep'], ['again', 'Drill live, press again'], ['target', 'Transitions, next target'], ['back', 'After the last shot'], ['keep', 'Low Ready, keep it there'], ['cue', 'Three-beep cue']];

/* Sample misses: low left for a right hand, low right for a left hand. */
const side = t => A.hand === 'left' ? t.replace(/low left/g, 'low right') : t, missIcon = n => A.hand === 'left' ? ic('lowleft', n).replace('<svg', '<svg style="transform:scaleX(-1)"') : ic('lowleft', n);
const flipDial = h => A.hand === 'left' ? h.replace('<svg', '<svg style="transform:scaleX(-1)"') : h;

/* ---------- html helpers ---------- */
const btn = (cls, act, html, extra = '') => `<button class="b ${cls}" data-act="${act}" ${extra}>${html}</button>`;
const corner = (act, icon, label) => btn('corner', act, (icon ? ic(icon, 20) : '') + label);
const bar = (t, sub, c = '') => `<div class="bar"><div class="tt"><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${c}</div>`;
const page = (b, cls, body) => `<section class="scr">${b}<div class="body ${cls}">${body}</div></section>`;
const back = () => corner('back', 'back', 'Back');
const handSeg = `<div class="seg" role="group" aria-label="Shooting hand"><button data-act="hand:left" aria-pressed="H=left">Left hand</button><button data-act="hand:right" aria-pressed="H=right">Right hand</button></div>`;
const hands = () => handSeg.replace(/H=(\w+)/g, (_, h) => String(A.hand === h));
const testBtn = () => btn('amber test', 'noop', 'Test sound', 'title="Hold to hear the alarm. No sound in this draft."');
const codeInput = (v, hint = '') => `<input id="code" type="text" maxlength="${CODE_MAX}" value="${v}" placeholder="${hint}" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go">`;
const deniedPage = () => 'denied.' + (A.size.startsWith('892') ? 'android' : 'iphone');
const links = () => `<div class="links"><a data-act="go:about">About</a><a data-act="noop">Ko-fi</a><a data-act="noop">Source</a></div>`;
const seg = (k, vals, cur) => `<div class="seg" role="group">${vals.map(v => `<button data-act="set:${k}:${v}" aria-pressed="${v === cur}">${v}</button>`).join('')}</div>`;

/* ---------- sample results and advanced settings ---------- */
const RESULTS = {                                      // m: [label, line 1, line 2, missed]
  bill: { shots: 6, v: '5 of 6 clean', v2: '2.68 s', tip: 'Shot 4 went low left. Press straight back.', m: ['1.12 s', '+0.31 s', '+0.27 s', '+0.44 s', '+0.26 s', '+0.28 s'].map((x, i) => [i + 1, x, '', i === 3]) },
  lowready: { shots: 10, v: '9 of 10 clean', v2: '0.92 s to first shot', tip: 'Rep 4: the second shot went low left. Press straight back.', m: [['Rep 1', '0.98 s', '+0.34 s'], ['Rep 2', '0.91 s', '+0.31 s'], ['Rep 3', '0.88 s', '+0.33 s'], ['Rep 4', '0.93 s', '+0.41 s', 1], ['Rep 5', '0.90 s', '+0.30 s']] },
  box: { shots: 11, v: '10 of 11 clean', v2: '31.6 s', tip: 'Spot 3: one shot went low left. Press straight back.', m: [['Spot 1', '1.24 s', '+0.36 s'], ['Spot 2', '4.61 s', '+0.33 s'], ['Spot 3', '4.70 s', '+0.52 s', 1], ['Spot 4', '4.38 s', '+0.35 s'], ['Spot 1', '4.37 s', '+0.34 s']] },
  transitions: { shots: 10, v: '9 of 10 clean', v2: '5.67 s', tip: 'Pair 3: the first shot went low left. Stop the swing, then press.', m: [['Pair 1', '+0.28 s', 'next 0.71 s'], ['Pair 2', '+0.31 s', 'next 0.76 s'], ['Pair 3', '+0.35 s', 'next 0.78 s', 1], ['Pair 4', '+0.27 s', 'next 0.72 s'], ['Pair 5', '+0.29 s', '']] },
};
const fix = n => v => (+v).toFixed(n);
const ADV = {                                          // [label, min, max, step, default, format]
  dps: ['Rotation limit', 10, 60, .5, 25, v => +v + ' °/s'], acc: ['Linear limit', .5, 4, .05, 1.5, v => fix(2)(v) + ' m/s²'], drift: ['Muzzle drift', 1, 15, .5, 5, v => +v + '°'], grace: ['Grace time', 0, 1000, 50, 300, v => v + ' ms'],
  pull: ['Trigger travel', 30, 120, 5, 60, v => v + ' px'], clean: ['Clean limit', .25, 2, .05, .75, v => fix(2)(v) + '°'], jerk: ['Jerk allowance', 0, 1000, 50, 300, v => v + ' ms'],
  limit: ['Limit', 45, 90, 5, 90, v => v + '°'], hz: ['Beep pitch', 800, 2500, 50, 1650, v => v + ' Hz'], ms: ['Beep length', 100, 800, 50, 350, v => v + ' ms'], cycle: ['Class cycle', 6, 30, 1, 8, v => v + ' s'],
};
const advVal = k => k in A.adv ? A.adv[k] : ADV[k][4];

/* ---------- screens ---------- */
const SCREENS = {
  home() {
    const d = D(A.drill), cls = !!A.code;
    return page(bar('Trigger Discipline Trainer', isPort() ? 'Dry, phone-only practice.<br>Never with a real firearm.' : 'Dry, phone-only practice. Never with a real firearm.',
      isPort() ? '' : links()), 'home mir', `
      <div class="left">
        <div class="loud"><div class="t">${ic('sound')}<span>Loud alarm. Shots flash the screen.</span></div>
          <div class="r"><input type="range" value="${A.vol}" aria-label="Volume">${testBtn()}</div></div>
        ${hands()}
        <div class="row3">${cls ? btn('line', 'leave', 'Leave class') : btn('', 'go:join', 'Join class')}${btn('', 'go:how.1', 'How it works')}${btn('', 'go:settings', 'Settings')}</div>
        ${isPort() ? links() : ''}
      </div>
      <div class="right">
        <button class="pick ${cls ? 'cls' : ''}" data-act="go:drills">${cls ? `<span>Class <b>${A.code}</b></span>` : ''}<span class="nm">${badge(d.id)}${d.name}</span><span class="soft">${cls && A.sens !== 'Default' ? 'Alarm sensitivity: ' + A.sens : cls && d.id === 'lowready' ? 'All phones beep together' : d.sub}</span><span class="ch">Change drill ${ic('chev', 20)}</span></button>
        <button class="b go start" data-act="start"><span class="w">${ic('play', 34)}Start</span><small>If the phone asks, tap Allow</small></button>
      </div>`);
  },
  drills() {
    return page(bar('Tap a drill to start it', 'Tap How to see it first', back()), 'tiles mir', DRILLS.map(d => `
      <div class="tile ${d.id === A.drill ? 'cur' : ''}"><button class="run" data-act="run:${d.id}" aria-label="Start ${d.name}"><b>${badge(d.id)}${d.name}${d.id === A.drill ? ic('check', 18) : ''}</b><span class="s">${d.sub}</span></button>
      <button class="how" data-act="go:drill.${d.id}" aria-label="How ${d.name} works">${ic('help', 24)}How</button></div>`).join('') +
      `<button class="tile join" data-act="go:join">${ic('people', 30)}<span><b${A.code.length > 6 ? ' style="font-size:16px"' : ''}>${A.code || 'Join class'}</b><span>${A.code ? 'Class code' : 'Low Ready together'}</span></span></button>`);
  },
  drill() {
    const d = D(arg) || D('bill');
    const p = { fire2: () => PIC.fire(2), fire6: () => PIC.fire(6) }, typed = A.typed || A.code;
    return page(bar(`${d.name}`, d.sub, back()), 'dd mir', d.steps.map((st, i) => `<div class="step"><div class="p">${(p[st[0]] || PIC[st[0]])()}</div><h2>${i + 1}. <span>${stepText(d, st)}</span></h2><p>${st[2]}</p></div>`).join('') +
      `<div class="side"><div class="card">${d.id === 'lowready' ? `<label for="code">Class code</label>${codeInput(typed)}<span class="soft">Leave empty to train alone.</span>` : d.side}</div>
      ${btn('go', 'run:' + d.id, `Start<br>${d.name}`)}</div>`);
  },
  join() {
    const v = A.typed || A.code;
    return page(bar('Join class', 'Low Ready, all phones beep together', back()), 'two mir', `<div class="col" style="justify-content:flex-start"><label for="code" style="font-weight:650;font-size:20px">Type the class code</label>
      ${codeInput(v, 'For example RANGE7')}<p id="joinmsg" role="alert" class="${A.joinErr ? 'err' : 'soft'}">${A.joinErr ? ic('alert', 24) + '<span>Type the code first. Your instructor has it.</span>' : 'Your instructor has the code. The class link and the QR code fill it in for you.'}</p>${A.code ? btn('line', 'leave', 'Leave class', 'style="align-self:start"') : ''}</div>
      <div class="col">${btn('go big start' + (v ? '' : ' wait'), 'joinrun', `<span class="w">${ic('play', 30)}Start</span><small>Low Ready</small>`)}</div>`);
  },
  permission() {
    return page(bar('Tap Allow', 'The alarm needs the motion sensor', back()), 'two mir', `
      <ol class="steps"><li><i>1</i><span>Your phone shows this message now.</span></li><li><i>2</i><span>Tap <b>Allow</b>.<small>Without it the alarm cannot work.</small></span></li>
      <li><i>3</i><span>Turn the phone sideways and train.</span></li></ol>
      <div class="ph"><em>The phone’s own message</em><div class="sys live"><p>This website would like to access motion and orientation</p><div><button data-act="go:denied.iphone">Cancel</button><button data-act="allow">Allow</button></div></div></div>`);
  },
  denied() {
    const and = arg === 'android';
    return page(bar('Motion access is off', 'The alarm cannot work without it', back()), 'two mir', and ? `
      <ol class="steps"><li><i>1</i><span>Tap the padlock beside the web address.</span></li><li><i>2</i><span>Tap <b>Permissions</b>. Allow <b>Motion sensors</b>.<small>Not there? Browser Settings, Site settings, Motion sensors.</small></span></li>
      <li><i>3</i><span>Tap <b>Reload</b> here.<small>On GrapheneOS, also allow Sensors for the browser in Settings, Apps.</small></span></li></ol>
      <div class="col">${btn('line', 'demo', 'Go on without alarms')}${btn('go', 'reload', ic('restart', 26) + 'Reload', 'style="flex:1"')}</div>` : `
      <ol class="steps"><li><i>1</i><span>Close this browser tab.</span></li><li><i>2</i><span>Open the link or scan the QR code again.</span></li>
      <li><i>3</i><span>Tap <b>Start</b>, then tap <b>Allow</b>.<small>No message? Close Safari completely, then open the link again.</small></span></li></ol>
      <div class="col"><div class="ph"><em>Next time, on the phone’s own message</em><div class="sys" aria-hidden="true"><div style="border:0"><span>Cancel</span><span style="background:#d5e6ff">Allow</span></div></div></div>${btn('line', 'demo', 'Go on without alarms')}</div>`);
  },
  rotate() {
    const L = A.hand === 'left';
    const art = `<svg class="pic" viewBox="0 0 360 200"><g><rect x="14" y="14" width="84" height="172" rx="14" fill="none" stroke="#7a838e" stroke-width="4" stroke-dasharray="9 8"/>
      <path d="M108 36 C160 24 206 34 226 58" fill="none" stroke="${COL.hold}" stroke-width="6" stroke-linecap="round"/>${arrow(224, 54, 229, 62, COL.hold, 6)}</g><g transform="translate(124 72) scale(.54)">${L ? `<g transform="translate(420 0) scale(-1 1)">${phoneMini({ on: 'frame' })}</g>` : phoneMini({ on: 'frame' })}</g></svg>`;
    return page(bar('Turn the phone sideways', '', back()), 'rot', `<div class="art">${art}</div>
      <p style="font-size:20px;font-weight:650;text-align:center;line-height:1.3">The screen faces your trigger finger.<br>The muzzle end points at the targets.</p>
      <div class="card lock"><h2>Screen does not turn? Switch off rotation lock:</h2>
        <span class="g">${rotLock()}</span><span><b>iPhone:</b> swipe down from the top right corner. Tap the lock with the round arrow.</span>
        <span class="g">${rotAuto()}</span><span><b>Android:</b> swipe down from the top. Turn on Auto-rotate.</span></div>`);
  },
  trainer() { return trainerHTML(arg || 'place'); },
  pause() {
    const d = D(A.drill), t = d.timed, P = isPort(), n = A.count, more = btn(P ? '' : 'corner', 'go:how.1', 'How it works') + btn(P ? '' : 'corner', 'go:settings', 'Settings');
    return page(bar('Paused', `${numOf(d.id)} ${d.name}${A.code && d.id === 'lowready' ? ', class ' + A.code : ''}${n ? `, ${n} shot${n === 1 ? '' : 's'}` : ''}`, P ? '' : more), 'pause mir' + (A.demo ? ' demo' : ''), `
      ${A.demo ? btn('amber fix', 'go:' + deniedPage(), ic('alert', 24) + 'No motion data: tap to fix') : ''}
      ${btn('cd', 'go:drills', ic('swap', 36) + 'Change drill')}
      ${btn('fi', 'finish', ic('flag', 26) + 'Finish')}${btn('nx', 'go:next', ic('person', 28) + 'Next student')}${P ? `<div class="half">${more}</div>` : ''}
      ${t ? btn('go tall', 'restart', ic('restart', 44) + 'Restart') : btn('rs', 'restart', ic('restart', 26) + 'Restart') + btn('go', 'resume', ic('play', 32) + 'Resume')}`);
  },
  results() {
    const id = D(arg) ? arg : A.drill, d = D(id); A.details = id;
    const acts = `<div class="acts mir">${btn('', 'finish', ic('flag') + 'Finish')}${btn('', 'go:drills', ic('swap') + 'Change drill')}${btn('go', 'restart', ic('restart', 26) + 'Restart')}</div>`;
    const mk = (n, a, b, miss) => `<div class="mk ${miss && !A.demo ? 'miss' : ''}"><span class="a">${n}${A.demo ? '' : miss ? missIcon(24) : ic('check', 22)}</span><span>${a}</span>${b ? `<span>${b}</span>` : ''}</div>`;
    const top = bar(`${d.name}`, id === 'lowready' && A.code ? 'Class ' + A.code : '', corner('go:details.' + id, '', 'Details'));
    const R = RESULTS[id] || RESULTS.bill;
    return page(top, 'res', `<div class="verdict"><span class="v">${A.demo ? R.shots + ' shots' : R.v}</span><span class="v2">${R.v2}</span><p>${A.demo ? 'Not graded: no motion data.' : side(R.tip)}</p></div>
      <div class="marks ${R.m.length === 5 ? 'five' : ''}">${R.m.map(x => mk(...x)).join('')}</div>${acts}`);
  },
  details() {
    const id = arg || 'bill', R = {
      lowready: [['Reaction, average', '0.92 s'], ['Reaction, best', '0.88 s'], ['Split, average', '0.34 s'], ['Total', '38.4 s'], ['Shots before the beep', '0'], ['Alarms', '0'], ['Movement, average', '0.41°'], ['Best average this session', '0.92 s']],
      session: [['Time', '11 min'], ['Shots', '38'], ['Clean', '34'], ['Moved', '3'], ['Jerked', '1'], ['Most common miss', side('low left (3)')], ['Movement, average', '0.46°'], ['Steadiest shot', '0.08°'], ['Movement alarms', '2'], ['180 alarms', '0']],
      box: [['Time per spot, average', '3.86 s'], ['Split, average', '0.38 s'], ['Total', '31.6 s'], ['Best total this session', '31.6 s'], ['Clean', '10'], ['Moved', '1'], ['Shots before the beep', '0'], ['Alarms', '0']],
      transitions: [['First shot', '1.21 s'], ['Pair splits, average', '0.30 s'], ['Transitions, average', '0.74 s'], ['Total', '5.67 s'], ['Best total this session', '5.67 s'], ['Clean', '9'], ['Moved', '1'], ['Shots before the beep', '0'], ['Alarms', '0']],
      bill: [['First shot', '1.12 s'], ['Splits', '.31 .27 .44 .26 .28'], ['Total', '2.68 s'], ['Best total this session', '2.41 s'], ['Clean', '5'], ['Moved', '1'], ['Shots before the beep', '0'], ['Alarms', '0'], ['Movement, average', '0.52°'], ['Steadiest shot', '0.11°']] }[id] || [];
    return page(bar('Details', id === 'session' ? 'This session' : D(id).name, back()), 'det', R.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join(''));
  },
  summary() {
    const t = D(A.drill).timed;
    return page(bar('Finished', 'Take a screenshot to keep it', corner('end', '', 'End session')), 'res', `<div class="sum mir" style="grid-row:1/3"><div class="verdict" style="align-content:center"><span class="v">${A.demo ? '38 shots' : '34 of 38 clean'}</span><span class="v2">${A.demo ? '' : '2 alarms'}</span>
      <p>${A.demo ? 'Not graded: no motion data.' : side('Most misses went low left. Press straight back.')}</p><p class="soft">11 minutes</p></div>${A.demo ? '' : flipDial(dial(isPort() ? 180 : 150, [[.1, .2, 1], [-.3, .1, 1], [.4, -.2, 1], [0, -.4, 1], [-.2, .5, 1], [.5, .3, 1], [-.5, -.2, 1], [.2, .6, 1], [-1.2, .9], [-1.9, .7], [-.8, 1.7], [-1.6, 1.6]]))}</div>
      <div class="acts four mir">${btn('', 'go:details.session', 'Details')}${btn('', 'go:drills', ic('swap') + 'Change drill')}${btn('', 'go:next', ic('person') + 'Next student')}${t ? btn('go', 'restart', ic('restart', 26) + 'Restart') : btn('go', 'resume', ic('play', 26) + 'Resume')}</div>`);
  },
  next() {
    return page(bar('Next student', 'Which hand do you shoot with?', back()), 'hands', `<button class="h" data-act="nexthand:left">${handPic(true)}Left hand</button><button class="h" data-act="nexthand:right">${handPic(false)}Right hand</button>
      <p>Tap a hand to start. The last student’s shots and downrange are cleared. The drill stays.</p>`);
  },
  settings() {
    return page(bar('Settings', '', btn('corner', 'go:advanced.alarm', 'Advanced') + corner('back', 'check', 'Done')), 'set', `
      <div class="card"><h2>Shooting hand</h2>${hands()}</div>
      <div class="card"><h2>Volume</h2><div class="r"><input type="range" value="${A.vol}" aria-label="Volume">${testBtn()}</div></div>
      <div class="card"><h2>Movement alarm sensitivity</h2>${seg('sens', ['Low', 'Default', 'High'], A.sens)}</div>
      <div class="card"><h2>Screen flash on each shot</h2>${seg('flash', ['On', 'Off'], A.flash ? 'On' : 'Off')}</div>`);
  },
  advanced() {
    const cats = [['alarm', 'Alarm limits'], ['trigger', 'Trigger'], ['180', '180 rule'], ['beep', 'Drill beeps'], ['sensor', 'Sensors'], ['rec', 'Recording']], c = arg || 'alarm';
    const s = k => { const [n, lo, hi, st, , f] = ADV[k], v = advVal(k); return `<div class="sl"><span>${n}</span><input type="range" min="${lo}" max="${hi}" step="${st}" value="${v}" data-adv="${k}" aria-label="${n}"><output>${f(v)}</output></div>`; };
    const P = {
      alarm: s('dps') + s('acc') + s('drift') + s('grace'), trigger: s('pull') + s('clean') + s('jerk'),
      180: `<h2 style="font-size:18px">180 alarm</h2><div style="margin:8px 0">${seg('r180', ['On', 'Off'], A.opt.r180)}</div>` + s('limit'),
      beep: s('hz') + s('ms') + s('cycle') + '<p class="soft" style="font-size:16px">Every phone in the class needs the same class cycle.</p>',
      sensor: `<h2 style="font-size:18px">Gyro axis order</h2><div style="margin:8px 0 12px">${seg('axis', ['Auto', 'xyz', 'zxy'], A.opt.axis)}</div><h2 style="font-size:18px">Show sensor values</h2><div style="margin-top:8px">${seg('dbg', ['On', 'Off'], A.opt.dbg)}</div>`,
      rec: `<p style="font-size:18px;margin-bottom:12px">Record one drill so it can be replayed in tests. The file stays on this phone until you share it.</p>${btn('', 'rec', A.rec ? 'Stop recording' : 'Start recording')}`,
    };
    return page(bar('Advanced', 'For instructors. The defaults work for most classes.', corner('back', 'check', 'Done')), 'adv mir', `<nav>${cats.map(([k, n]) => btn('', 'tab:advanced.' + k, n, `aria-pressed="${k === c}"`)).join('')}${btn('line wide', 'restore', ['Restore defaults', 'Tap again to restore', 'Defaults restored'][A.restore])}</nav><div class="card">${P[c]}</div>`);
  },
  how() {
    const i = Math.max(1, Math.min(8, +arg || 1)), L = A.hand === 'left', m = o => `<svg class="pic" viewBox="-8 -8 436 212">${L ? `<g transform="translate(420 0) scale(-1 1)">${phoneMini(o)}</g>` : phoneMini(o)}</svg>`;
    const flip = s => L ? s.replace('<svg', '<svg style="transform:scaleX(-1)"') : s;
    const T = [
      ['Hold it like a pistol', `<div class="duo">${flip(HOLD.side())}<span>From your ${L ? 'left' : 'right'} side</span>${flip(HOLD.top())}<span>From above</span></div>`,
        '<p>The screen faces your <b>trigger finger</b>, not your eyes.</p><p>The muzzle end points at the targets.</p>'],
      ['Finger on the frame', m({ c: COL.safe, on: 'frame' }), '<p>Lay your index finger flat along the frame. The phone turns green.</p><p>Now you may move, turn and walk.</p>'],
      ['Finger off? Hold still', (L ? x => x.replace('<svg', '<svg style="transform:scaleX(-1)"') : x => x)(movingPhone()), '<p>If the phone moves while the finger is off the frame, the alarm sounds.</p><p>To stop it, put the <b>finger on the frame</b>.</p>'],
      ['Press straight back', m({ c: COL.trig, on: 'trigger' }), '<p>Put the fingertip on the trigger. Slide it straight back to the mark.</p><p>The phone clicks: that is a shot.</p>'],
      ['Read the shot', `<div style="display:flex;justify-content:center">${dial(170, [[.4, .5, 1]], 'M0 0 C-6 -4 4 -8 7 8.5')}</div>`, '<p>The dot shows how far the muzzle moved while you pressed.</p><p>Inside the green ring is <b>clean</b>.</p>'],
      ['Set downrange', flip(HOLD.top()), '<p>Point at the targets. Tap <b>Set downrange</b>. More than 90° away sounds an alarm.</p><p>To set it again, <b>hold</b> the button.</p>'],
      ['Stop, restart, change drill', `<div class="duo" style="grid-template-rows:1fr 20px 1fr">${m({ c: COL.steel, on: 'frame', pause: true })}<span>Tap Pause, then:</span>
        <div class="mini${L ? ' mir' : ''}" style="height:auto;min-height:0;grid-template-columns:1.15fr 1fr 1.25fr;grid-template-rows:1fr 1fr;border-width:3px;padding:7px;gap:5px"><i style="grid-row:1/3" class="x">Change drill</i><i>Finish</i><i style="grid-area:1/3/3/4" class="x">Restart</i><i style="grid-area:2/2;font-size:16px">Next student</i></div></div>`,
        '<p>Everything is behind <b>Pause</b>.</p><p><b>Restart</b> runs the drill again. <b>Change drill</b> keeps your count.</p>'],
      ['Ready', m({ on: 'frame' }), '<p>Test the sound. Keep the phone away from your ears.</p><p>Tap <b>Start</b>. Then do what the top bar says.</p>'],
    ][i - 1];
    const last = i === 8;
    return page(bar('How it works', `${i} of 8`, corner('closehow', 'check', 'Done')), 'how8 mir', `<div class="art">${T[1]}</div><div class="txt"><h2>${T[0]}</h2>${T[2]}
      <div class="nav mir">${i > 1 ? btn('', `tab:how.${i - 1}`, 'Previous') : '<span></span>'}${last ? btn('go', 'start', 'Start') : btn('go', `tab:how.${i + 1}`, 'Next')}</div></div>`);
  },
  about() {
    return page(bar('About', '', back()), 'about', `<p>A dry, phone-only teaching aid for trigger-finger discipline. Not firearms training. Use it with a qualified instructor and never with a real firearm. Provided as is, no warranty (MIT).</p>
      <p>Nothing leaves the phone: no accounts, no analytics, no network requests. Settings stay in this browser.</p>
      <p>Free to use. If you want to support this work, buy Ricky a coffee.</p><div class="links"><a data-act="noop">Ko-fi</a><a data-act="noop">Source on GitHub</a><a data-act="go:instructor.join">Class page for instructors</a></div><p class="soft">Engine 0.18.1, offline ready</p>`);
  },
  instructor() {
    const v = arg || 'join', I = A.ins, d = D(I.drill), lr = d.id === 'lowready';
    const step = (i, t, s) => `<li><i>${i}</i><span>${t}${s ? `<small>${s}</small>` : ''}</span></li>`;
    const sign = ([ts, note, sm]) => { const [tone, icn, t] = command(ts, d.id, Object.assign(freshSim(), sm)); return `<div class="sign s-${tone}" data-run="${ts}">${ic(icn, 42)}<span>${t}</span><small>${note}</small></div>`; };
    const V = {
      join: `<div class="main" style="grid-template-columns:1fr 350px"><div><div class="title">${badge(d.id)}${d.name}</div><ol>${step(1, 'Scan the QR code', 'With the phone’s camera')}${step(2, 'Choose your hand', 'Left hand or Right hand')}${step(3, 'Test the sound', 'Keep the phone away from your ears')}${step(4, 'Tap Start, then Allow', '')}${step(5, 'Turn the phone sideways', 'The screen faces your trigger finger')}</ol></div>
        <div>${qrDrawing()}<p style="text-align:center;margin-top:16px;font-size:20px" class="soft" id="icodelabel"></p><div class="code" id="icode"></div></div></div><p class="foot">Scan once per class. After that, change drills by voice: a new scan loses the count.</p>`,
      run: `<div class="main" style="align-content:center;gap:12px"><div class="title" style="margin-bottom:4px">${badge(d.id)}${d.name}</div>${RUN[d.id].map(sign).join('')}</div><p class="foot">Alarm? Finger on the frame stops it.${lr ? ' <span>Say “finger on the frame” right after a beep, so all phones join the next one.</span>' : ''}</p>`,
      change: `<div class="main"><div class="taps"><div><div class="mini" style="grid-template-rows:34px 1fr;grid-template-columns:1fr 92px"><i></i><i class="x">Pause</i><i style="grid-column:1/3;background:#1d2126"></i></div><p class="t">Tap</p><h2>Pause</h2><p>Top corner, muzzle end</p></div>
        <div><div class="mini" style="grid-template-columns:1.15fr 1fr 1.25fr;grid-template-rows:1fr 1fr"><i class="x" style="grid-row:1/3;text-align:center">Change<br>drill</i><i style="grid-area:1/2"></i><i style="grid-area:2/2"></i><i style="grid-area:1/3/3/4"></i></div><p class="t">Tap</p><h2>Change drill</h2><p>The tall button</p></div>
        <div><div class="mini" style="grid-template-columns:repeat(3,1fr);grid-template-rows:1fr 1fr">${DRILLS.map((x, i) => `<i class="${x.id === d.id ? 'x' : ''}">${i + 1}</i>`).join('')}<i></i></div><p class="t">Tap</p><h2>${numOf(d.id)} ${d.name}</h2><p>It starts at once</p></div></div></div>
        <p class="foot">Every phone that waits now shows <b>${numOf(d.id)} ${d.name}</b> under the muzzle. The count and the class code stay.</p>`,
    }[v];
    return `<section class="ins"><aside><h1 style="font-size:22px">Class page</h1><h2>Drill</h2>${DRILLS.map(x => btn('', 'insdrill:' + x.id, badge(x.id) + x.name, `aria-pressed="${x.id === d.id}"`)).join('')}
      <h2><label for="code">Class code</label></h2>${codeInput(I.code)}<h2>Alarm sensitivity</h2>${seg('sens', ['Low', 'Default', 'High'], I.sens)}
      <h2>Class link</h2><p style="font-size:16px;line-height:1.35;overflow-wrap:anywhere">tangineering.github.io/Trigger-Trainer/<wbr><span id="ilink"></span></p></aside>
      <div class="stage"><div class="tabs">${[['join', 'Join'], ['run', 'Run'], ['change', 'Change drill']].map(([k, n]) => btn('', 'tab:instructor.' + k, n, `aria-pressed="${k === v}"`)).join('')}<span style="flex:1"></span>${btn('line', 'go:card', 'Student card')}${btn('line', 'back', ic('back', 20) + 'Back')}</div>${V}</div></section>`;
  },
  card() {
    const sign = (c, icn, t) => `<div class="sign s-${c}">${ic(icn, 26)}${t}</div>`, li = (i, t) => `<li><i>${i}</i><span>${t}</span></li>`;
    return `<section class="scard"><div class="topr"><div><h1>Trigger Discipline Trainer</h1><p style="margin-top:10px;font-size:21px">Your phone is the side of a pistol. Learn when your finger may leave the frame.</p>
      <p style="margin-top:12px"><b>tangineering.github.io/Trigger-Trainer</b></p></div>${qrDrawing()}</div>
      <div class="grid2" style="grid-template-columns:1fr 300px"><div><h2>Start</h2><ol>${li(1, 'Scan the QR code or open the link.')}${li(2, 'Hold <b>Test sound</b> and set the volume. The alarm is loud. Keep the phone away from your ears.')}${li(3, 'Choose your hand. Tap <b>Start</b>. If the phone asks, tap <b>Allow</b>.')}${li(4, 'Turn the phone sideways. The screen faces your trigger finger. The muzzle end points at the targets.')}</ol></div>
      <div style="align-self:center">${HOLD.side().replace('viewBox="24 20 590 206"', 'viewBox="14 10 610 216" style="background:#14171b;border-radius:12px;height:auto"')}</div></div>
      <div><h2>Do what the top bar says</h2><div class="sg">${sign('steel', 'down', 'FINGER ON THE FRAME')}<span>Lay your index finger flat along the frame.</span>${sign('safe', 'check', 'SAFE TO MOVE')}<span>Finger on the frame. You may move and turn.</span>
        ${sign('hold', 'still', 'HOLD STILL')}<span>Finger off the frame. Do not move the phone.</span>${sign('trig', 'press', 'PRESS STRAIGHT BACK')}<span>Fingertip on the trigger. Slide it to the mark.</span>
        ${sign('bad', 'alert', 'FINGER ON THE FRAME')}<span><b>Alarm.</b> You moved with the finger off the frame. Put it back to stop the sound.</span>${sign('bad', 'turn', 'POINT DOWNRANGE')}<span><b>Alarm.</b> You turned too far. Point at the targets again.</span></div></div>
      <div class="grid2"><div><h2>Tap Pause to</h2><p><b>Resume</b> (Freestyle)<br><b>Restart</b> the drill<br><b>Change drill</b><br><b>Finish</b> and see your result<br><b>Next student</b>: hand over the phone</p></div>
      <div><h2>Does it not work?</h2><p><b>No sound:</b> turn off Silent mode, turn up the volume.<br><b>Screen does not turn:</b> turn off rotation lock.<br><b>No alarm, iPhone:</b> close the tab, open the link again, tap Allow.<br><b>No alarm, Android:</b> tap the padlock, Permissions, then allow Motion sensors.</p></div></div>
      <p class="safe">Dry, phone-only practice. Never with a real firearm. Use it with a qualified instructor.</p></section>`;
  },
  commands() {
    const rows = [['place', 'freestyle', 'Waiting for the finger, any drill'], ['safe', 'freestyle', 'Finger on the frame'], ['off', 'freestyle', 'Finger off the frame and not on the trigger'], ['trigger', 'freestyle', 'Finger on the trigger, no shot yet'],
      ['shot', 'freestyle', 'Shot fired, finger still on the trigger'], ['alarm', 'freestyle', 'Movement alarm'], ['a180', 'freestyle', '180 alarm. With the finger off: this first, then FINGER ON THE FRAME'], ['two', 'freestyle', 'A second finger on the frame or trigger'],
      ['nosound', 'freestyle', 'Sound is blocked, for example after a call'], ['demo', 'freestyle', 'Finger on the frame, but no motion data. Never SAFE TO MOVE'], ['wait', 'bill', 'All timed drills: before the beep'], ['go', 'lowready', 'Low Ready and Transitions: after the beep'],
      ['go', 'bill', 'Bill Drill: after the beep'], ['go', 'box', 'Box Drill: after the beep or at a new spot'], ['again', 'bill', 'All timed drills: more shots to fire'], ['target', 'transitions', 'Transitions: after each pair'],
      ['back', 'bill', 'All timed drills: after the last shot'], ['keep', 'lowready', 'Low Ready: 0.75 s before the three beeps'], ['cue', 'lowready', 'Low Ready: the three beeps'], ['cue', 'box', 'Box Drill: the three beeps', { rep: 2 }], ['cue', 'box', 'Box Drill: the last move', { rep: 5 }]];
    const half = Math.ceil(rows.length / 2), t = r => `<table>${r.map(([s, d, w, x]) => { const [tone, i, txt] = command(s, d, x || sim); return `<tr><td style="width:345px"><div class="sign s-${tone}">${ic(i, 26)}${txt}</div></td><td>${w}</td></tr>`; }).join('')}</table>`;
    return `<section class="cmds"><h1>Every command on the slide</h1><p>One command at a time, never longer than 19 characters. Shape, icon and words change with the colour.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:36px">${t(rows.slice(0, half))}${t(rows.slice(half))}</div></section>`;
  },
};
const rotLock = () => '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 12a8.5 8.5 0 1 1-3-6.5"/><path d="M18 2v4h-4"/><rect x="8.5" y="11" width="7" height="5.5" rx="1" fill="currentColor"/><path d="M10 11V9.5a2 2 0 0 1 4 0V11"/></svg>';
const rotAuto = () => '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="4.5" width="8" height="15" rx="1.5" transform="rotate(45 12 12)"/><path d="M4 8.5a9 9 0 0 1 5-5M20 15.5a9 9 0 0 1-5 5"/></svg>';

/* ---------- trainer ---------- */
const dims = () => { const s = SIZES[A.size]; return { W: s[1], H: s[2], sl: s[3], sr: s[4], st: s[5], sb: s[6] }; };
const isPort = () => dims().H > dims().W;
function box(x, y, w, h, W) { return `left:${A.hand === 'left' ? W - x - w : x}px;top:${y}px;width:${w}px;height:${h}px`; }
function infoHTML(ts, grade) {
  const d = D(A.drill), name = `<div class="top">${badge(d.id)}<b class="name">${d.name}</b></div>`, total = d.shots || 2, n = sim.shots, say = t => `<div class="top"><p class="say">${t}</p></div>`;
  const pips = n => `<span class="pips">${Array.from({ length: total }, (_, i) => `<i class="${i < n ? 'f' : ''}"></i>`).join('')}</span>`;
  const rep = d.id === 'lowready' ? `Rep ${sim.rep} of 5` : d.id === 'box' ? (sim.rep >= 5 ? 'Spot 1, last' : `Spot ${sim.rep} of 5`) : d.name;
  const of = d.id === 'box' ? (n >= 2 ? 'shots' : 'of 2 or more') : n > total ? 'shots' : `of ${total} shots`;   // more shots than asked for are allowed at a rep or a spot
  switch (ts) {
    case 'place': return setupHint() ? `<div class="top"><p class="k">Point at the targets,<br>then tap:</p></div>` : name;
    case 'wait': return `<div class="top">${badge(d.id)}<span class="k">${d.name}<small>${d.reps ? rep : total + ' shots'}</small></span></div>`;
    case 'count': return `<div class="top"><span class="n">${sim.n}</span><span class="k">seconds<small>${rep}</small><small class="cc">${A.code}</small></span></div>`;
    case 'go': case 'again': case 'target': case 'back': return `<div class="top"><span class="n">${n}</span><span class="k">${of}<small>${d.reps ? rep : ''}</small>${total <= 6 && !d.reps ? pips(n) : ''}</span></div>`;
    case 'cue': case 'keep': return `<div class="top"><span class="k">${rep}</span></div>`;
    case 'shot': {
      if (A.demo) return `<div class="top"><span><span class="g">Shot</span><small class="s">Not graded</small></span></div>`;
      const [pt, tr] = { Clean: [[.35, .45, 1], 'M0 0 C-7 -4 5 -9 7 9'], Moved: [[-1.15, 1.2], 'M0 0 C6 -5 2 9 -9 8 S-20 18 -23 22'], Jerked: [[-1.55, 1.6], 'M0 0 C9 -3 8 12 -8 10 S-24 24 -30 30'] }[grade];
      return `<div class="top shotres">${flipDial(dial(dims().W < 700 ? 96 : 114, [pt], tr, 20))}<span><span class="g ${grade}">${grade}</span>${grade === 'Clean' ? '<small class="s">Or press again</small>' : `<b class="dir">${missIcon(20)}${side('low left')}</b><small class="s">Press straight back</small>`}</span></div>`;
    }
    case 'safe': return A.demo ? say('The alarm cannot sound.') : !d.timed && n ? `<div class="top"><span class="k">${n} ${n === 1 ? 'shot' : 'shots'}<small>Last one: ${(sim.grade || 'Clean').toLowerCase()}</small></span></div>` : name;
    case 'off': return say('Finger on the frame before you move.');
    case 'trigger': return say(d.timed ? `Shot ${n + 1} of ${total}. Hold still.` : 'Hold the phone still.');
    case 'alarm': return say('The phone moved.<br>Finger on the frame<br>stops the alarm.');
    case 'a180': return say('You are 112° away.<br>Turn back.');
    case 'a180off': return say('112° away. Turn back,<br>finger on the frame.');
    case 'two': return say('Only one finger on the frame or trigger.');
    case 'nosound': return say('Tap the screen. iPhone: Silent mode off.');
  }
  return name;
}
/* Low Ready and Transitions do not need downrange, so those screens do not ask for it. */
const needsDown = () => !['lowready', 'transitions'].includes(A.drill), setupHint = () => !A.down && !A.demo && needsDown();
/* The one button under the muzzle: Set downrange, or the way to the motion help when there is no motion data. */
function lowerButton(ts) {
  if (A.demo) return btn('amber dr nomo', 'go:' + deniedPage(), ic('alert', 26) + '<span>No motion data<small>Tap to fix</small></span>');
  if (ts === 'alarm' || ts === 'shot') return '';       // the alarm has one action; after a shot the dial needs the room
  if (A.down) return btn('line dr set', 'down', A.drMsg ? `<span>${A.drMsg}</span>` : `${ic(ts.startsWith('a180') ? 'up' : 'check', 22)}<span>Downrange set<small>Hold to set again</small></span>`);
  if (!needsDown()) return '';
  return btn('line dr ' + (['place', 'safe', 'wait', 'off', 'trigger'].includes(ts) ? 'unset' : 'quiet'), 'down', ic('up', 20) + 'Set downrange');
}
function trainerHTML(raw) {
  const grade = { moved: 'Moved', jerked: 'Jerked' }[raw] || (raw === 'shot' && sim.grade) || 'Clean', ts = grade !== 'Clean' ? 'shot' : raw === 'demo' ? 'safe' : raw;
  const { W, H, sl, sr, sb } = dims(), Z = n => { const z = zoneFor(n, W); return box(z.x * W, z.y * H, z.w * W, z.h * H, W); };
  const [tone, icon, text] = live(ts), t = zoneFor('trigger', W), L = A.hand === 'left', S = ZONES.slide, R = ZONES.rest;
  const onF = ['safe', 'wait', 'count', 'go', 'keep', 'cue', 'a180'].includes(ts) && !(ts === 'go' && sim.shots), onT = ['trigger', 'shot', 'again', 'target', 'back'].includes(ts) || (ts === 'go' && sim.shots);
  const want = ['place', 'off', 'shot', 'back'].includes(ts), red = ts === 'alarm' || ts === 'a180off', draw = ts === 'place' || red;
  const ry = R.y * H, rh = R.h * H, tip = R.x * W + R.w * W * (red ? .42 : .5), gx = ZONES.grip.w * W;
  const bx = bladeX(W), ty = t.y * H, bladeH = t.h * H * .86, x0 = (t.x + t.w) * W + 20, bad = tone === 'bad';
  const guardC = bad ? '#7d0d13' : ts === 'trigger' || ts === 'again' ? COL.trig : '#454d57';
  const art = `<svg class="z" style="left:0;top:0${L ? ';transform:scaleX(-1)' : ''}" width="${W}" height="${H}">
    ${onT && !bad ? `<path d="${guardPath(W, H, 0, 7)} V${(ZONES.frame.y + ZONES.frame.h) * H - 2} Z" fill="#14285c"/>` : ''}
    <path d="${guardPath(W, H, 0, 7)}" fill="none" stroke="${guardC}" stroke-width="7"/>
    <rect x="${bx - 16 - (ts === 'shot' || ts === 'back' ? 60 : 0)}" y="${ty + 2}" width="16" height="${bladeH}" rx="8" fill="${onT ? '#fff' : bad ? '#c9595e' : '#8d96a1'}"/>
    ${bad ? '' : `<path d="M${bx - 78} ${ty + 12} V${ty + bladeH - 4}" stroke="${onT ? '#fff' : '#626b76'}" stroke-width="4" stroke-dasharray="7 7" stroke-linecap="round"/>`}
    ${ts === 'trigger' || ts === 'again' ? [0, 1, 2].map(i => `<path d="M${bx - 29 - i * 14} ${ty + bladeH / 2 - 13} l-10 13 l10 13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="${1 - i * .2}"/>`).join('') : ''}
  </svg>`;
  const finger = draw ? `<svg class="z" style="left:0;top:0;pointer-events:none${L ? ';transform:scaleX(-1)' : ''}" width="${W}" height="${H}">${flatFinger(gx, tip, ry + rh / 2, rh * .62, red ? '#c21d25' : COL.finger, red ? '#fff' : '#59626d', 3)}</svg>` : '';
  const restCls = red ? '' : ts === 'a180' ? 'keep' : onF ? (A.demo ? 'on demo' : 'on') : want ? 'want' : 'dim';
  const lb = t => `<span class="lb"><b>FRAME</b>${t ? `<span>${t}</span>` : ''}</span>`;
  const restTxt = red ? '<span class="st"></span>' + lb(ts === 'alarm' ? 'Put your finger here' : 'And your finger here') : lb(ts === 'place' ? 'Index finger, flat' : ts === 'a180' ? 'Keep your finger here' : '');
  const down = lowerButton(ts), pad = Math.max(22, (R.x + R.w) * W - (W - sr) + 6), restPad = L ? `padding:0 22px 0 ${pad}px` : `padding:0 ${pad}px 0 22px`;
  const in1 = Math.max(10, sl - S.x * W), in2 = Math.max(10, sr - S.x * W), side = L ? `padding:0 ${in1}px 0 ${in2}px` : `padding:0 ${in2}px 0 ${in1}px`;
  return `<section class="tr tone-${tone}" data-ts="${ts}" data-demo="${A.demo}">
    <div class="z slide" style="${Z('slide')}"></div><div class="z nub" style="${box((S.x + S.w) * W, S.y * H + S.h * H * .3, 9, S.h * H * .4, W)}"></div>
    <div class="z fr" style="${Z('frame')}"></div><div class="z grip" style="${Z('grip')}"></div>
    ${art}<div class="z rest ${restCls}" style="${Z('rest')};${restCls === 'keep' || restCls.startsWith('on') ? '' : restPad}">${restTxt}</div>${finger}
    ${ts === 'place' ? `<span class="tl" style="${L ? 'right' : 'left'}:${gx + 46}px;top:${ty + bladeH * .36}px">Trigger</span>` : ''}
    <div class="cmdrow" style="${Z('slide')};${side}"><div class="cmd" role="status" aria-live="assertive">${ic(icon, 38)}<span>${text}</span></div>${btn('pausebtn', 'pause', ic('pause', 22) + 'Pause')}</div>
    <div class="info" style="${box(x0, (ZONES.frame.y + ZONES.frame.h) * H + 6, W - sr - x0, H - sb - (ZONES.frame.y + ZONES.frame.h) * H - 6, W)}">${infoHTML(ts, grade)}${down}</div></section>`;
}
/* One size for every command: the largest at which the longest command fits beside Pause. */
function fitCommand() {
  const c = document.querySelector('.tr .cmd'); if (!c) return;
  const sp = c.querySelector('span'), txt = sp.textContent, avail = c.clientWidth - 48 - 8; let px = 48;
  const w = t => { sp.textContent = t; return sp.getBoundingClientRect().width; };
  for (c.style.fontSize = px + 'px'; px > 26 && Math.max(w('FINGER ON THE FRAME'), w('PRESS STRAIGHT BACK')) > avail; px--) c.style.fontSize = (px - 1) + 'px';
  sp.textContent = txt; window.__cmdPx = Math.round(parseFloat(c.style.fontSize));
}

/* ---------- navigation ---------- */
const FIXED = { instructor: [1280, 720], card: [816, 1056], commands: [1240, 760] };
function render() {
  const el = document.getElementById('phone'), { W, H, sl, sr, st, sb } = dims(), f = FIXED[screen];
  el.className = `${W > H ? 'land' : 'port'} ${A.hand === 'left' ? 'lh' : 'rh'} w${W}`;
  el.style.cssText = `width:${f ? f[0] : W}px;height:${f ? f[1] : H}px;--sl:${sl}px;--sr:${sr}px;--st:${st}px;--sb:${sb}px`;
  el.innerHTML = SCREENS[screen](); fitCommand(); showLink(); syncStrip();
  document.title = `${screen}${arg ? ' ' + arg : ''}: GUI redesign draft`;
}
/* The class link and the large code on the instructor page follow the typing without a redraw. */
function showLink() {
  if (screen !== 'instructor') return;
  const I = A.ins, set = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; return e; };
  set('ilink', `#${I.code ? 'class=' + I.code + '&' : ''}drill=${I.drill}${I.sens === 'Default' ? '' : '&sens=' + I.sens.toLowerCase()}`);
  set('icodelabel', I.code ? 'Class code' : 'No class code: each phone beeps alone');
  const c = set('icode', I.code); if (c) c.style.fontSize = Math.min(58, Math.floor(350 / (Math.max(1, I.code.length) * 1.1))) + 'px';
}
function parse() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.includes('=')) {                               // class link: #class=RANGE7&drill=lowready
    const q = new URLSearchParams(h); A.code = A.typed = cleanCode(q.get('class') || ''); if (D(q.get('drill'))) A.drill = q.get('drill');
    A.sens = { low: 'Low', high: 'High' }[(q.get('sens') || '').toLowerCase()] || 'Default';
    screen = 'home'; arg = ''; return;
  }
  let [s, a] = (h || 'home').split('.'); if (s === 'trainer' && isPort()) { s = 'rotate'; a = ''; }   // an upright phone never shows the trainer
  screen = SCREENS[s] ? s : 'home'; arg = a || '';
}
function go(to, { lock = 350, replace } = {}) {
  if (to.startsWith('trainer') && isPort()) to = 'rotate';
  clearTimeout(simTimer); A.joinErr = false; lockUntil = performance.now() + lock;     // a double tap must not press a button on the next screen
  if (!replace && location.hash.slice(1) !== to) trail.push(location.hash.slice(1) || 'home');
  if (location.hash.slice(1) !== to) location.hash = to;
  parse(); render(); shown = location.hash;            // at once; the hashchange event comes later
}
function goBack() { const p = trail.pop() || 'home'; go(p, { replace: true }); }
function train() {                                    // Start, in this order: motion permission, rotate, trainer
  sim = freshSim();
  if (!A.allowed && !A.demo && !A.size.startsWith('892')) return go('permission');
  go('trainer.place');                                // go() shows the rotate page instead while the phone is upright
}
let holdT = null;
const note = t => { clearTimeout(drTimer); A.drMsg = t; drTimer = setTimeout(() => { A.drMsg = ''; if (screen === 'trainer') render(); }, 1300); };
function act(a) {
  const [k, v, w] = a.split(':');
  switch (k) {
    case 'go': return go(v);
    case 'tab': A.restore = 0; return go(v, { replace: true, lock: 0 });
    case 'back': case 'closehow': return goBack();
    case 'start': A.demo = false; return train();       // a new Start asks for motion access again
    case 'allow': A.allowed = true; A.demo = false; return go('trainer.place', { replace: true });
    case 'demo': A.demo = true; return go('trainer.place');
    case 'reload': A.demo = false; trail = []; return go('home', { replace: true });
    case 'run': if (screen === 'drill' && v === 'lowready') A.code = A.typed; A.drill = v; return train();
    case 'joinrun': if (!A.typed) { A.joinErr = true; render(); return document.getElementById('code').focus(); } A.code = A.typed; A.drill = 'lowready'; return train();
    case 'leave': A.code = A.typed = ''; A.sens = 'Default'; return go('home', { replace: true });
    case 'hand': A.hand = v; return render();
    case 'set': if (v === 'sens') (screen === 'instructor' ? A.ins : A).sens = w; else if (v === 'flash') A.flash = w === 'On'; else A.opt[v] = w; return render();
    case 'restore': if (A.restore === 1) { A.adv = {}; A.opt = { r180: 'On', axis: 'Auto', dbg: 'Off' }; A.sens = 'Default'; A.flash = true; A.restore = 2; } else A.restore = 1; return render();
    case 'rec': A.rec = !A.rec; return render();
    case 'insdrill': A.ins.drill = v; return render();
    case 'pause': return go('pause');
    case 'resume': return go('trainer.place', { replace: true });
    case 'restart': trail = []; if (!D(A.drill).timed) A.count = 0; return train();
    case 'finish': return go('summary');
    case 'end': A.down = false; A.count = 0; trail = []; return go('home', { replace: true });       // the class code stays until Leave class
    case 'nexthand': A.hand = v; A.down = false; A.count = 0; trail = []; return train();
    case 'down':                                       // once set it needs a hold, see pointerdown
      if (held) held = false; else if (!A.down) A.down = true; else note('Hold it longer');
      return render();
  }
}

/* ---------- a small imitation of the engine, driven by the mouse ---------- */
const set = (ts, ms, next) => { clearTimeout(simTimer); go('trainer.' + ts, { replace: true, lock: 0 }); if (ms) simTimer = setTimeout(next, ms); };
let touch = null;
const need = () => ({ bill: 6, transitions: 10 }[A.drill] || 2);
function onFrame() {
  const d = D(A.drill);
  if (!d.timed) return set('safe');
  if (sim.phase === 'live' && sim.shots >= need()) {
    if (!d.reps || sim.rep >= 5) return go('results.' + d.id);
    sim.rep++; sim.shots = 0;
    if (d.id === 'box') { set('cue'); return; }
    sim.phase = 'standby'; return set('keep', 750, () => set('cue', 1200, standby));
  }
  if (sim.phase === 'live') return set(sim.shots ? 'again' : 'go');
  standby();
}
function standby() {
  sim.phase = 'standby'; const go1 = () => { sim.phase = 'live'; sim.shots = 0; set('go'); };
  if (A.code && A.drill === 'lowready') { sim.n = 3; const tick = () => { if (sim.n <= 1) return go1(); sim.n--; set('count', 1000, tick); }; return set('count', 1000, tick); }
  set('wait', 1800, go1);
}
function shot() {
  const d = D(A.drill), n = need(), over = d.timed && !d.reps && sim.phase === 'live' && sim.shots >= n;   // after the last shot of a string the run is over
  if (!over) { sim.shots++; A.count++; }
  if (!d.timed) { sim.grade = ['Clean', 'Moved', 'Clean', 'Jerked'][(sim.shots - 1) % 4]; return set('shot'); }   // sample grades
  set(sim.phase !== 'live' ? 'back' : sim.shots >= n ? 'back' : A.drill === 'transitions' && sim.shots % 2 === 0 ? 'target' : 'again');
}
function pointIn(name, e) {
  const r = document.getElementById('phone').getBoundingClientRect(), { W, H } = dims(); let x = (e.clientX - r.left) / W; const y = (e.clientY - r.top) / H, z = zoneFor(name, W);
  if (A.hand === 'left') x = 1 - x; return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
}
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-act]');
  if (b && b.dataset.act === 'down' && A.down) { held = false; holdT = setTimeout(() => { held = true; note('Set again'); if (arg.startsWith('a180')) set(arg === 'a180' ? 'safe' : 'alarm'); else render(); }, 700); return; }
  if (screen !== 'trainer' || b || !e.target.closest('#phone') || isPort()) return;
  if (arg === 'nosound') return set('place');
  if (arg.startsWith('a180')) { if (pointIn('rest', e)) { touch = 'rest'; set('a180'); } return; }      // it stops only when the phone is turned back
  if (pointIn('rest', e)) { touch = 'rest'; onFrame(); }
  else if (pointIn('trigger', e)) { touch = { x: e.clientX, fired: false }; set(sim.shots && D(A.drill).timed && sim.phase === 'live' ? 'again' : 'trigger'); }
});
document.addEventListener('pointermove', e => {
  if (!touch || touch === 'rest') return;
  const pull = (touch.x - e.clientX) * (A.hand === 'left' ? -1 : 1);
  if (!touch.fired && pull >= 60) { touch.fired = true; shot(); } else if (touch.fired && pull < 30) touch.fired = false;
});
document.addEventListener('pointerup', e => {
  clearTimeout(holdT);
  if (touch) { const t = touch; touch = null; if (arg === 'a180') return set('a180off'); if (screen === 'trainer' && arg !== 'alarm') { if (t === 'rest') { if (['go', 'again'].includes(arg) || arg === 'cue') { if (arg === 'cue') sim.phase = 'live'; } else { set('off'); } } else if (!D(A.drill).timed || sim.phase !== 'live') set('off'); } return; }
  const b = e.target.closest('#phone [data-act]');
  if (b && performance.now() >= lockUntil) act(b.dataset.act);      // pointerup, so a finger elsewhere on the glass does not block it
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'code') {
    const v = cleanCode(el.value); if (v !== el.value) el.value = v;
    if (screen === 'instructor') { A.ins.code = v; return showLink(); }
    A.typed = v; if (screen === 'join') { document.querySelector('[data-act=joinrun]').classList.toggle('wait', !v); if (A.joinErr && v) { A.joinErr = false; render(); const c = document.getElementById('code'); c.focus(); c.setSelectionRange(v.length, v.length); } }
  } else if (el.getAttribute('aria-label') === 'Volume') A.vol = +el.value;
  else if (el.dataset.adv) { A.adv[el.dataset.adv] = +el.value; el.nextElementSibling.textContent = ADV[el.dataset.adv][5](el.value); }
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'code' && e.key === 'Enter') { e.preventDefault(); if (screen === 'join') act('joinrun'); else if (screen === 'drill') act('run:lowready'); else e.target.blur(); return; }
   const b = e.target.closest && e.target.closest('#phone [data-act]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(b.dataset.act); } });
window.addEventListener('hashchange', () => { if (location.hash !== shown) { parse(); render(); shown = location.hash; } });

/* ---------- control strip (outside the phone) ---------- */
const LIST = [['home', 'Home'], ['class=RANGE7&drill=lowready', 'Home, opened from a class link'], ['drills', 'Drill list'], ...DRILLS.map(d => ['drill.' + d.id, 'Drill page, ' + d.name]), ['join', 'Join class'],
  ['permission', 'Before the motion message'], ['denied.iphone', 'Motion denied, iPhone'], ['denied.android', 'Motion denied, Android'], ['rotate', 'Turn the phone sideways'],
  ...STATES.map(([s, n]) => ['trainer.' + s, 'Trainer: ' + n]), ['pause', 'Pause menu'], ...['bill', 'lowready', 'box', 'transitions'].map(d => ['results.' + d, 'Results, ' + D(d).name]), ['details.bill', 'Details'], ['summary', 'Session summary'], ['next', 'Next student'],
  ['settings', 'Settings'], ['advanced.alarm', 'Advanced settings'], ['how.1', 'How it works, step 1'], ['how.7', 'How it works, step 7'], ['about', 'About'], ['instructor.join', 'Instructor page: Join'], ['instructor.run', 'Instructor page: Run'], ['instructor.change', 'Instructor page: Change drill'], ['card', 'Student card (print)'], ['commands', 'All commands']];
const $ = id => document.getElementById(id);
const preset = to => { const s = to.split('.')[1], T = { count: 'lowready', keep: 'lowready', cue: 'lowready', target: 'transitions', again: 'bill', wait: 'bill', go: 'bill', back: 'bill' };
  if (to.startsWith('trainer.')) A.demo = s === 'demo';
  if (to.startsWith('trainer.') && T[s] && !D(A.drill).timed) A.drill = T[s]; if (s === 'target') { A.drill = 'transitions'; sim.shots = 4; } if (s === 'again') sim.shots = Math.min(3, need() - 1); if (s === 'back') sim.shots = need(); if (s === 'count') { A.drill = 'lowready'; A.code = A.code || 'RANGE7'; } if (s === 'keep') A.drill = 'lowready'; };
function jump(to) { preset(to); if (to === 'rotate') A.size = '393x660'; else if (to.startsWith('trainer') && isPort()) A.size = '852x340'; go(to, { lock: 0 }); }
function syncStrip() {
  const cur = location.hash.slice(1) || 'home', i = LIST.findIndex(x => x[0] === cur);
  if (i >= 0) $('sScreen').value = cur; $('sSize').value = A.size; $('sHand').value = A.hand; $('sDrill').value = A.drill;
}
$('sScreen').innerHTML = LIST.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
$('sSize').innerHTML = Object.entries(SIZES).map(([k, s]) => `<option value="${k}">${s[0]} ${k}</option>`).join('');
$('sDrill').innerHTML = DRILLS.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
$('sScreen').onchange = e => jump(e.target.value);
$('sDrill').onchange = e => { A.drill = A.ins.drill = e.target.value; sim = freshSim(); render(); };
$('sHand').onchange = e => { A.hand = e.target.value; render(); };
$('sSize').onchange = e => { A.size = e.target.value; if (screen === 'rotate' && !isPort()) return go('trainer.place', { replace: true }); if (screen === 'trainer' && isPort()) return go('rotate'); render(); };
document.querySelector('[data-strip=prev]').onclick = () => jump(LIST[(LIST.findIndex(x => x[0] === $('sScreen').value) + LIST.length - 1) % LIST.length][0]);
document.querySelector('[data-strip=next]').onclick = () => jump(LIST[(LIST.findIndex(x => x[0] === $('sScreen').value) + 1) % LIST.length][0]);
document.querySelector('[data-strip=alarm]').onclick = () => { if (screen === 'trainer' && !A.demo) set('alarm'); };
document.querySelector('[data-strip=turn]').onclick = () => { if (screen === 'trainer' && !A.demo) { if (arg.startsWith('a180')) set('alarm'); else { A.down = true; set('a180off'); } } };

/* Hook for render.js: show one screen in one exact state. */
window.__show = o => { sim = Object.assign(freshSim(), o.sim); Object.assign(A, { code: '', down: false, drill: 'freestyle', hand: 'right', size: '852x340', demo: false, count: 0, sens: 'Default', joinErr: false, drMsg: '', restore: 0, adv: {} }, o.A); A.typed = A.code; A.ins = Object.assign({ code: A.code || 'RANGE7', drill: A.drill, sens: A.sens }, o.ins); clearTimeout(simTimer); location.hash = o.to; parse(); render(); shown = location.hash; };
window.__state = () => ({ screen, arg, A: JSON.parse(JSON.stringify(A)), sim: { ...sim } });
window.__commands = (id, ts, sm) => command(ts, id, Object.assign(freshSim(), sm));
if (new URLSearchParams(location.search).has('bare')) document.body.classList.add('bare');
parse(); render();
