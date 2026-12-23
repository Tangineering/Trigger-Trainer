// Compares the engine (engine.js and engine/) with a frozen engine (tests/fixtures/engine-frozen.js) and fails on every difference that
// tests/differential-intended.js does not state. Inputs: every recording, seeded random sessions and targeted logs
// (tests/differential-logs.js). Compared for each log: the full events, values at each frame, the final state, the
// session summary and the packed events; and the exported constants and helpers. All values must be exactly equal.
//   node tests/differential.js             compare
//   node tests/differential.js --shots     also print the shots of the recordings that changed, as differential-intended.js wants them
//   node tests/differential.js --renew     after an accepted change: freeze the working copy and empty the intended list
//   node tests/differential.js --faults    check the net itself: insert the faults of tests/differential-faults.js one by one
//   --sessions N                           number of random sessions (default 100)
const fs = require('fs');
const path = require('path');
const Module = require('module');
const { session, targeted, feed } = require('./differential-logs.js');

const ROOT = path.join(__dirname, '..'), FROZEN = path.join(__dirname, 'fixtures', 'engine-frozen.js');
const INTENDED = path.join(__dirname, 'differential-intended.js');
const args = process.argv.slice(2), has = a => args.includes(a);
const known = ['--shots', '--renew', '--faults', '--sessions'];
const wrong = args.find((a, i) => !known.includes(a) && args[i - 1] !== '--sessions');
const SESSIONS = has('--sessions') ? Number(args[args.indexOf('--sessions') + 1]) : 100;
if (wrong || !(SESSIONS >= 0)) { console.error(`Unknown argument ${wrong || '--sessions'}`); process.exit(2); }

const lf = s => s.replace(/\r\n/g, '\n');
const compile = (src, name) => { const m = new Module(name); m._compile(src, name); return m.exports; };
/** The working copy as one file: the engine scripts that index.html loads, in its order, with a global object of their own.
 *  The comparison and the frozen engine both use this text. The other tests load engine.js as Node does. */
function bundle() {
  const files = [...fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/<script src="(engine[^"?]*)/g)].map(m => m[1]);
  return `(function (globalThis, require) {\n${files.map(f => `// ===== ${f}\n${lf(fs.readFileSync(path.join(ROOT, f), 'utf8'))}`).join('\n')}})({}, () => {});\n`;
}

/* ---------- logs ---------- */
const recordings = () => {
  const out = [], walk = (dir, rel) => fs.readdirSync(dir).sort().forEach(f => {
    const p = path.join(dir, f), n = rel ? `${rel}/${f}` : f;
    if (fs.statSync(p).isDirectory()) return walk(p, n);
    if (!/\.(json|txt)$/.test(f)) return;
    const rec = JSON.parse(fs.readFileSync(p, 'utf8'));
    if (rec.format === 'tdt-recording') out.push({ name: n, settings: rec.settings, log: rec.log, recording: true });
  });
  walk(path.join(__dirname, 'recordings'), '');
  return out;
};

/* ---------- one run ---------- */
/** Plain copy of a value: Map and Set as arrays, functions left out, so that two engines can be compared. */
function plain(v) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v) || ArrayBuffer.isView(v)) return Array.from(v, plain);
  if (v instanceof Map || v instanceof Set) return Array.from(v, plain);
  const o = {};
  for (const k of Object.keys(v)) if (typeof v[k] !== 'function') o[k] = plain(v[k]);
  return o;
}
const FRAME = {
  aimH: s => s.aimH, aimV: s => s.aimV, dev180: s => s.dev180, devOff: s => s.devOff, rotEMA: s => s.rotEMA, linEMA: s => s.linEMA,
  armed: s => s.armed, onRest: s => s.onRest, restContact: s => s.restContact, refSet: s => s.refSet, inPress: s => s.inPress,
  alarm: s => (s.alarmActive ? s.alarmReason : null), drillFree: s => s.drillFree, drillPhase: s => s.drill && s.drill.phase,
  ctrl: s => s.ctrl, ignored: s => s.ignored.size, pull: s => s.trig && s.trig.pull, fired: s => s.trig && s.trig.fired,
  traceLength: s => s.trig && s.trig.trace.length, tracePoint: s => (s.trig && s.trig.trace.length ? s.trig.trace[s.trig.trace.length - 1].slice() : null),
};
const frameOf = Object.values(FRAME), frameNames = Object.keys(FRAME);
function run(T, log) {
  const events = [], packed = [], frames = [];
  const eng = T.createEngine(Object.assign({}, T.DEFAULTS, log.settings), { onEvent: e => { events.push(plain(e)); packed.push(T.packEvent(e)); } });
  for (const row of log.log) {
    feed(eng, T, row);
    if (row[0] === 'f') frames.push(frameOf.map(f => f(eng.state)));
  }
  const out = { events, frames, packed, state: plain(eng.state), summary: T.summarize(eng.state) };
  if (log.recording) out.replay = T.replay({ settings: log.settings, log: log.log }).packed;
  return out;
}
/** Constants, and helpers that no log reaches: the conversion of browser events. */
function exportsOf(T) {
  const ev = { rotationRate: { alpha: 1.23456, beta: null, gamma: -0.00004 }, acceleration: { x: 0.12345, y: 1, z: 2 }, accelerationIncludingGravity: { x: null } };
  const m = T.fromDeviceMotion(ev, 12.5, -90), tc = T.fromTouch({ identifier: 3, clientX: 1.236, clientY: 2.344, radiusX: 7.7 });
  return {
    names: Object.keys(T).sort(), DEFAULTS: plain(T.DEFAULTS), ZONES: plain(T.ZONES), K: plain(T.K), DRILL_DEFS: plain(T.DRILL_DEFS),
    helpers: plain([m, T.fromDeviceMotion({}, 1, null), T.packMotion(m), T.unpackMotion(T.packMotion(m)), tc, T.packTouches(1, [tc], 844, 390), T.rt(1.23456)]),
  };
}

/* ---------- differences ---------- */
/** Calls add(path, a, b, where) for each leaf that differs; array positions read '[]'. */
function diff(a, b, at, add, where) {
  if (Object.is(a, b)) return;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return add(at, a, b, where);
  if (Array.isArray(a)) {
    if (a.length !== b.length) add(`${at}.length`, a.length, b.length, where);
    for (let i = 0; i < Math.min(a.length, b.length); i++) diff(a[i], b[i], `${at}[]`, add, where || `#${i + 1}`);
    return;
  }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff(a[k], b[k], `${at}.${k}`, add, where);
}
function diffRun(a, b, add) {
  // Events: the order of types and times first; the fields only as far as both runs agree on it.
  let n = 0;
  while (n < a.events.length && n < b.events.length && a.events[n].type === b.events[n].type && a.events[n].t === b.events[n].t) n++;
  if (n < a.events.length || n < b.events.length) {
    const show = e => (e ? `${e.type}${e.reason ? ' ' + e.reason : ''} at ${e.t}` : 'none');
    add('events.sequence', show(a.events[n]), show(b.events[n]), `event ${n + 1}`);
  }
  for (let i = 0; i < n; i++) diff(a.events[i], b.events[i], `events.${a.events[i].type}`, add, `t ${a.events[i].t}`);
  for (let i = 0; i < a.frames.length; i++) for (let k = 0; k < frameNames.length; k++) diff(a.frames[i][k], b.frames[i][k], `frames.${frameNames[k]}`, add, `frame ${i + 1}`);
  // Packed events carry their type in the path, so that an entry can state 'packed.shot[]' and leave the others checked.
  const packed = (x, y) => {
    if (x.length !== y.length) add('packed.length', x.length, y.length);
    for (let i = 0; i < Math.min(x.length, y.length); i++) diff(x[i], y[i], `packed.${x[i][1]}`, add, `#${i + 1}`);
  };
  packed(a.packed, b.packed);
  if (a.replay) packed(a.replay, b.replay);
  for (const k of ['state', 'summary']) diff(a[k], b[k], k, add);
}
const matches = (pattern, at) => (pattern.endsWith('*') ? at.startsWith(pattern.slice(0, -1)) : at === pattern);
const n3 = v => (v == null ? '-' : v.toFixed(3));
const shotText = s => `${s.grade} ${n3(s.dev)} (${n3(s.h)}, ${n3(s.v)})${s.dir ? ' ' + s.dir : ''}${s.unsafe ? ' (alarm)' : ''}`;
const summaryText = s => `${s.clean}/${s.moved}/${s.jerked} of ${s.graded}, average ${n3(s.avgDev)}, best ${n3(s.bestDev)}, miss ${s.commonMiss ? `${s.commonMiss.dir} ${s.commonMiss.n}` : '-'}`;
function shotChanges(a, b) {
  const sa = a.events.filter(e => e.type === 'shot').map(e => e.shot), sb = b.events.filter(e => e.type === 'shot').map(e => e.shot), out = [];
  for (let i = 0; i < Math.max(sa.length, sb.length); i++) {
    const x = sa[i], y = sb[i];
    if (!x || !y || ['grade', 'dev', 'h', 'v', 'dir'].some(k => x[k] !== y[k])) out.push(`${i + 1}: ${x ? shotText(x) : 'none'} > ${y ? shotText(y) : 'none'}`);
  }
  const p = summaryText(a.summary), q = summaryText(b.summary);
  if (p !== q) out.push(`summary: ${p} > ${q}`);
  return out;
}

const intended = require(INTENDED), changes = intended.changes, allowed = changes.flatMap(c => c.paths);
const frozenSrc = lf(fs.readFileSync(FROZEN, 'utf8')), F = compile(frozenSrc, FROZEN);

/* ---------- --faults: is the net tight? ---------- */
if (has('--faults')) {
  const faults = require('./differential-faults.js');
  const sets = { recordings: recordings(), sessions: [], targeted: targeted(F) };
  for (let i = 1; i <= SESSIONS; i++) sets.sessions.push(session(F, i));
  const base = {};
  for (const k in sets) base[k] = sets[k].map(l => run(F, l));
  let caught = 0, stale = 0;
  for (const { name, edits } of faults) {
    let src = frozenSrc, bad = false;
    for (const e of edits) {
      const fit = (e.either || [e]).filter(([from]) => src.split(from).length === 2);
      if (fit.length !== 1) { bad = true; break; }
      src = src.replace(fit[0][0], () => fit[0][1]);
    }
    if (bad) { console.log(`  STALE   ${name}: its text is not in the frozen engine exactly once`); stale++; continue; }
    const T = compile(src, 'fault'), hits = [];
    for (const k in sets) {
      let n = 0;
      sets[k].forEach((l, i) => {
        let d = false;
        try { diffRun(base[k][i], run(T, l), at => { if (!allowed.some(p => matches(p, at))) d = true; }); } catch (e) { d = true; }
        if (d) n++;
      });
      hits.push(`${k} ${n}`);
    }
    const hit = hits.some(h => !h.endsWith(' 0'));   // behavior only: the comparison of the constants is not counted
    if (hit) caught++;
    console.log(`  ${hit ? 'caught ' : 'MISSED '} ${name} (${hits.join(', ')})`);
  }
  console.log(`\n${caught} of ${faults.length} faults caught`);
  process.exit(stale || caught < faults.length ? 1 : 0);
}

/* ---------- compare ---------- */
const started = Date.now(), work = bundle(), W = compile(work, 'working copy');
let failures = 0;
const check = (pass, text) => { console.log(`  ${pass ? 'PASS' : 'FAIL'}  ${text}`); if (!pass) failures++; };
console.log(`engine.js ${W.VERSION} against the frozen engine ${F.VERSION}`);

const logs = [...recordings(), ...targeted(F)];
for (let i = 1; i <= SESSIONS; i++) logs.push(session(F, i));
const found = new Map(), shots = {}, seen = {};
const short = v => { const s = typeof v === 'string' ? v : JSON.stringify(v); return s === undefined ? 'absent' : s.length > 90 ? s.slice(0, 90) + '…' : s; };
const note = log => (at, a, b, where) => {
  if (!found.has(at)) found.set(at, { n: 0, logs: new Set(), first: `${log}${where ? `, ${where}` : ''}: ${short(a)} > ${short(b)}` });
  const f = found.get(at); f.n++; f.logs.add(log);
};
diff(exportsOf(F), exportsOf(W), 'exports', note('exports'));
const count = k => { seen[k] = (seen[k] || 0) + 1; };
for (const log of logs) {
  const a = run(F, log); let b;
  try { b = run(W, log); } catch (e) { check(false, `${log.name}: the working copy threw ${e.stack.split('\n').slice(0, 2).join(' ')}`); continue; }
  if (JSON.stringify(a) !== JSON.stringify(b)) diffRun(a, b, note(log.name));
  if (log.recording) { const s = shotChanges(a, b); if (s.length) shots[log.name] = s; continue; }
  for (const e of a.events) {
    count(e.type + (e.type === 'alarmStart' ? ` ${e.reason}` : ''));
    if (e.type === 'shot') count(`shot ${e.shot.grade}`);
    if (e.type === 'drillEnd') count(`drillEnd ${e.drill}${e.result.shared ? ' with class code' : ''}`);
  }
}

const undeclared = [...found].filter(([at]) => !allowed.some(p => matches(p, at)));
for (const [at, f] of undeclared) console.log(`        ${at}: ${f.n} times in ${f.logs.size} logs; first in ${f.first}`);
check(!undeclared.length, `no difference outside tests/differential-intended.js (${logs.length} logs, ${undeclared.length} kinds of undeclared difference)`);
for (const c of changes) {
  const paths = c.paths.filter(p => ![...found.keys()].some(at => matches(p, at)));
  check(!paths.length, `stated and present: ${c.why}${paths.length ? `; these paths do not differ: ${paths.join(', ')}` : ''}`);
}
const stated = Object.assign({}, ...changes.map(c => c.shots || {}));
const off = [...new Set([...Object.keys(stated), ...Object.keys(shots)])].filter(k => JSON.stringify(stated[k]) !== JSON.stringify(shots[k]));
check(!off.length, `the changed shots of the recordings are the stated ones (${Object.values(shots).flat().filter(x => /^\d/.test(x)).length} shots in ${Object.keys(shots).length} recordings)`
  + (off.length ? `; not so in ${off.join(', ')}` : ''));
if (has('--shots')) console.log(JSON.stringify(shots, null, 2));
check(intended.frozen === F.VERSION, `tests/differential-intended.js is written for the frozen engine ${F.VERSION}`);
check(!found.size || F.VERSION !== W.VERSION, 'VERSION differs when outputs differ (D-20)');
if (SESSIONS >= 100) {
  // The sessions are worth something only while they reach every rule.
  const need = ['armed', 'ok', 'alarmStart move', 'alarmStart 180', 'alarmStop', 'trigOn', 'trigOff', 'reset', 'downrange', 'downrangeLost', 'drillBeep', 'drillCue',
    'drillCancel', 'shot Clean', 'shot Moved', 'shot Jerked', 'shot Not measured', 'drillEnd bill', 'drillEnd box', 'drillEnd lowready',
    'drillEnd lowready with class code', 'drillEnd transitions'];
  const few = need.filter(k => !(seen[k] >= 5));
  check(!few.length, `the sessions reach every event, grade and drill at least 5 times${few.length ? `; too few: ${few.map(k => `${k} ${seen[k] || 0}`).join(', ')}` : ''}`);
}
console.log(`${failures ? `\n${failures} failed` : '\nall passed'} (${((Date.now() - started) / 1000).toFixed(1)} s)`);

if (has('--renew')) {
  if (failures) { console.log('Not renewed: the comparison fails.'); process.exit(1); }
  fs.writeFileSync(FROZEN, work);
  const src = lf(fs.readFileSync(INTENDED, 'utf8')), head = src.slice(0, src.indexOf('module.exports'));
  fs.writeFileSync(INTENDED, `${head}module.exports = {\n  frozen: '${W.VERSION}',\n  changes: [],\n};\n`);
  console.log(`The frozen engine is now ${W.VERSION}; the intended list is empty.`);
}
process.exit(failures ? 1 : 0);
