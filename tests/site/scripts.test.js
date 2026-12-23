// The files in js/ fit together (WQ-071). Each one takes names from the files above it in index.html and gives names to
// others through TT. A name that nobody gives is only undefined, and nothing fails until it is used, so it is checked here.
const fs = require('fs'), path = require('path');
const { test, check } = require('../lib/test.js');
const { ROOT } = require('../lib/server.js');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const files = [...read('index.html').matchAll(/<script src="(js\/[^"?]+)/g)].map(m => m[1]);
const list = text => text.replace(/=\s*\{\}/g, '').split(',').map(x => x.trim()).filter(Boolean);

test('names', () => {
  const given = new Map(), late = [], unused = [], unknown = [], twice = [], text = new Map(files.map(f => [f, read(f).replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, '')]));
  for (const [f, s] of text) {
    const take = list((s.match(/const \{((?:[^{}]|\{\})*)\} = TT;/) || [])[1] || '');
    for (const n of take) {
      if (!given.has(n)) late.push(`${f}: ${n}`);
      if (s.split(new RegExp(`(?<![\\w$.])${n.replace('$', '\\$')}(?![\\w$])`)).length < 3) unused.push(`${f}: ${n}`);
    }
    const gives = [...list((s.match(/Object\.assign\(TT, \{([^}]*)\}\);/) || [])[1] || ''), ...new Set([...s.matchAll(/^(?:let .*; )?TT\.(\w+) = .*$/gm)].flatMap(m => [...m[0].matchAll(/\bTT\.(\w+) = /g)].map(x => x[1])))];
    for (const n of gives) { if (given.has(n)) twice.push(`${n}: ${given.get(n)} and ${f}`); given.set(n, f); }
  }
  for (const [f, s] of text) for (const [, n] of s.matchAll(/\bTT\.(\w+)/g)) if (!given.has(n)) unknown.push(`${f}: TT.${n}`);
  check('the page has its files', files.length >= 18 && given.size > 60, [files.length, given.size]);
  check('a file takes only names that a file above it gives', late.length === 0, late);
  check('it takes no name that it does not use', unused.length === 0, unused);
  check('every TT.name is given by a file', unknown.length === 0, unknown);
  check('no name is given by two files', twice.length === 0, twice);
});

// js/settings.js, js/drill-art.js and js/drills.js have no DOM access, so a test can use them without a browser.
test('without a browser', () => {
  globalThis.TDT = require('../../engine.js');
  for (const f of ['js/settings.js', 'js/drill-art.js', 'js/drills.js']) require(path.join(ROOT, f));
  TT.loadSettings(); TT.loadDrillChoice();
  check('the settings are the defaults', JSON.stringify(TT.S) === JSON.stringify(TDT.DEFAULTS), TT.S);
  const ids = TT.DRILL_MODES.map(m => m.id).sort(), wanted = ['freestyle', ...Object.keys(TDT.DRILL_DEFS)].sort();
  check('the picker has Freestyle and each drill of the engine, with its texts and its picture', ids.join() === wanted.join() && TT.DRILL_MODES.every(m => m.name && m.sub && m.how && /^<svg/.test(m.svg)), [ids, wanted]);
  check('the status line and a preset can be calculated', TT.drillLineText(null) === '' && TT.sensPreset('low').moveDps === 32.5);
});

// The page asks for this text in every frame, so a step without one would stop the drawing (D-170).
test('the status line', () => {
  const steps = [...read('engine/drills.js').matchAll(/^ +\* +(?:step +)?'(\w+)' /gm)].map(m => m[1]), bad = [];    // the comment above status()
  const status = { phase: 'live', result: null, early: 0, rep: 2, reps: 5, repsDone: 1, shots: 1, need: 2, target: 1, cueT: null, beepAt: null };
  for (const drill of [...Object.keys(TDT.DRILL_DEFS), 'a new drill']) for (const step of steps) {
    let text; try { text = TT.drillLineText({ ...status, drill, step }); } catch (e) { text = e.message; bad.push([drill, step, text]); continue; }
    if (!text || /undefined|null|NaN/.test(text)) bad.push([drill, step, text]);
  }
  check('the steps of the engine are found', steps.join() === 'place,wait,go,move,again,target,frame,keep,done', steps);
  check('every drill has a text for every step, also a drill with no texts of its own', bad.length === 0, bad);
});
