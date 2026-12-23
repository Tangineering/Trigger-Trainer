// The files of the engine: the page and Node load the same ones in the same order, they fit together, and none of them can
// reach a clock, a random number, window or the DOM. A recording could otherwise not replay to the same events (D-17).
const fs = require('fs'), path = require('path'), vm = require('vm');
const { test, check } = require('../lib/test.js');
const { ROOT } = require('../lib/server.js');
const TDT = require('../../engine.js');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const files = [...read('index.html').matchAll(/<script src="(engine[^"?]*)/g)].map(m => m[1]);
const code = new Map(files.map(f => [f, read(f).split('\n').filter(l => !l.startsWith('(globalThis.TDT_LOADED')).join('\n').replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, '')]));
const names = text => text.split(',').map(x => x.trim()).filter(Boolean);

test('the same files', () => {
  const inNode = Object.keys(require.cache).map(f => path.relative(ROOT, f).replace(/\\/g, '/')).filter(f => /^engine\//.test(f));
  check('engine.js loads in Node the files that index.html links, in the same order', files.length >= 9 && files.join() === [...inNode, 'engine.js'].join(), [files, inNode]);
  check('every file of engine/ is among them', fs.readdirSync(path.join(ROOT, 'engine')).every(f => files.includes(`engine/${f}`)));
});

test('names', () => {
  const given = new Set(['VERSION']), wrong = [], twice = [];
  for (const [f, s] of code) {
    const take = names((s.match(/const \{([^{}]*)\} = E;/) || [])[1] || '');
    for (const n of take) if (!given.has(n) || s.split(new RegExp(`(?<![\\w$.])${n}(?![\\w$])`)).length < 3) wrong.push(`${f}: ${n}`);
    for (const n of names((s.match(/Object\.assign\(E, \{([^}]*)\}\);/) || [])[1] || '')) { if (given.has(n)) twice.push(`${f}: ${n}`); given.add(n); }
  }
  check('a file takes only names that a file above it gives, and uses them', given.size > 30 && wrong.length === 0, wrong);
  check('no name is given twice', twice.length === 0, twice);
});

const FORBIDDEN = ['Date', 'performance', 'window', 'self', 'document', 'navigator', 'location', 'screen', 'localStorage', 'fetch', 'setTimeout', 'setInterval',
  'requestAnimationFrame', 'queueMicrotask', 'Promise', 'Intl', 'crypto', 'process', 'innerWidth', 'innerHeight'];
const forbidden = s => [...FORBIDDEN.filter(n => new RegExp(`(?<![\\w$.])${n}(?![\\w$:])`).test(s)), ...(/Math\s*(\.\s*random|\[)/.test(s) ? ['Math.random'] : []), ...(/globalThis(?!\.TDT(_PARTS)?\b)/.test(s) ? ['globalThis'] : [])];
test('no clock and no page', () => {
  const found = [...code].flatMap(([f, s]) => forbidden(s).map(n => `${f}: ${n}`));
  check('no engine file names one', found.length === 0, found);
  check('the search finds them', forbidden('a = performance.now()').length === 1 && forbidden('x = Date.now() + Math.random()').length === 2 && forbidden('globalThis.document').length >= 1);
});

// As in a browser: classic scripts one after another, no module and no require. This global object has no clock at all.
test('in a bare context', () => {
  const bare = vm.createContext({});
  vm.runInContext('delete globalThis.Date; Math.random = () => { throw new Error("Math.random"); };', bare);
  for (const f of files) vm.runInContext(read(f), bare, { filename: f });
  check('the scripts give TDT with the same names as in Node', bare.TDT && Object.keys(bare.TDT).join() === Object.keys(TDT).join());
  const dir = path.join(ROOT, 'tests', 'recordings', 'synthetic'), bad = [], list = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
  for (const f of list) {
    const rec = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (JSON.stringify(bare.TDT.replay(rec).packed) !== JSON.stringify(TDT.replay(rec).packed)) bad.push(f);
  }
  check(`the synthetic recordings replay there to the events of Node (${list.length})`, list.length > 10 && bad.length === 0, bad);
});

test('the page reads through view() and status()', () => {
  const js = dir => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(d => (d.isDirectory() ? js(`${dir}/${d.name}`) : [`${dir}/${d.name}`]));
  const all = js('js'), bad = all.filter(f => /\bengine\??\.state\b|\{[^}]*\bstate\b[^}]*\} = TT\.engine/.test(read(f)));
  check('no script of the page touches engine.state', all.length >= 18 && bad.length === 0, bad);
});
