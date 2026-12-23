// The files in js/ fit together (WQ-071), on each page of the site. Each one takes names from the files above it in the page and gives names to
// others through TT. A name that nobody gives is only undefined, and nothing fails until it is used, so it is checked here.
const fs = require('fs'), path = require('path');
const { test, check } = require('../lib/test.js');
const { ROOT } = require('../lib/server.js');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const list = text => text.replace(/=\s*\{\}/g, '').split(',').map(x => x.trim()).filter(Boolean);

for (const [page, least, names] of [['index.html', 18, 60], ['instructor.html', 6, 15], ['card.html', 7, 15]]) test(`names of ${page}`, () => {
  const files = [...read(page).matchAll(/<script src="(js\/[^"?]+)/g)].map(m => m[1]);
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
  check('the page has its files', files.length >= least && given.size > names, [files.length, given.size]);
  check('a file takes only names that a file above it gives', late.length === 0, late);
  check('it takes no name that it does not use', unused.length === 0, unused);
  check('every TT.name is given by a file', unknown.length === 0, unknown);
  check('no name is given by two files', twice.length === 0, twice);
});

// js/settings.js, js/drill-art.js, js/drills.js, js/icons.js, js/command.js, js/verdict.js and js/qr.js have no DOM access, so a test can use them
// without a browser. tests/engine/command.test.js checks the commands, verdict.test.js the results, and qr.test.js the QR code.
test('without a browser', () => {
  globalThis.TDT = require('../../engine.js');
  for (const f of ['js/settings.js', 'js/drill-art.js', 'js/drills.js', 'js/icons.js', 'js/command.js', 'js/verdict.js']) require(path.join(ROOT, f));
  TT.loadSettings(); TT.loadDrillChoice();
  check('the settings are the defaults', JSON.stringify(TT.S) === JSON.stringify(TDT.DEFAULTS), TT.S);
  const ids = TT.DRILL_MODES.map(m => m.id).sort(), wanted = ['freestyle', ...Object.keys(TDT.DRILL_DEFS)].sort();
  check('the picker has Freestyle and each drill of the engine, with its texts and its picture', ids.join() === wanted.join() && TT.DRILL_MODES.every(m => m.name && m.sub && m.note && m.steps.length === 3 && m.steps.every(([pic, key, text]) => /^<svg/.test(TT.stepPics()[pic]) && TT.stepText(m, key) && text)), [ids, wanted]);
  check('a preset and the texts of the commands can be calculated', TT.sensPreset('low').moveDps === 32.5 && TT.commandTexts().includes('SAFE TO MOVE'));
});
