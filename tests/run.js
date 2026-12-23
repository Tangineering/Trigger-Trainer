// Runs the test files, each in its own process, several at a time.
//   npm test                          every file
//   npm run test:fast                 only the files that need no browser
//   npm test -- settings              the files whose path contains the text; when there is none, the tests whose title contains it
//   npm test -- --group webkit        one group: node, browser, realtime or webkit (repeat it for more)
//   npm test -- --verbose             every PASS line; --workers N: files at the same time (2)
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');

const DIR = __dirname, LIMIT_MS = 5 * 60 * 1000;
const args = process.argv.slice(2), groups = [], words = [];
let verbose = false, workers = 2;      // the computer of the owner does other work at the same time; --workers N for more
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--verbose') verbose = true;
  else if (args[i] === '--group') groups.push(args[++i]);
  else if (args[i] === '--workers') workers = Math.max(1, +args[++i] || 1);
  else if (args[i].startsWith('-')) stop(`Unknown option ${args[i]}`);
  else words.push(args[i]);
}
function stop(text) { console.error(text); process.exit(2); }

// The slow groups start first, and the largest files first within a group.
const inDir = (dir, group) => fs.readdirSync(path.join(DIR, dir)).filter(f => f.endsWith('.test.js')).map(f => ({ group, name: `${dir}/${f}` }));
const alone = ['replay.js', 'differential.js'].filter(f => fs.existsSync(path.join(DIR, f))).map(name => ({ group: 'node', name }));
const ALL = [...inDir('realtime', 'realtime'), ...inDir('webkit', 'webkit'), ...inDir('browser', 'browser'), ...inDir('engine', 'node'), ...inDir('site', 'node'), ...alone];
for (const g of groups) if (!ALL.some(f => f.group === g)) stop(`No group "${g}". Groups: ${[...new Set(ALL.map(f => f.group))].join(', ')}`);
const order = ['realtime', 'webkit', 'browser', 'node'], size = f => fs.statSync(path.join(DIR, f.name)).size;
let files = ALL.filter(f => !groups.length || groups.includes(f.group)).sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || size(b) - size(a));

const text = words.join(' ').toLowerCase(), byName = files.filter(f => f.name.toLowerCase().includes(text));
const byTitle = text && !byName.length;
files = byTitle ? files.filter(f => f.name.endsWith('.test.js')) : byName;

const t0 = Date.now(), seconds = ms => (ms / 1000).toFixed(1) + ' s';
let passed = 0; const failed = [];

function run(f) {
  return new Promise(done => {
    const start = Date.now(), child = spawn(process.execPath, [path.join(DIR, f.name)], { env: { ...process.env, ...(byTitle && { TDT_ONLY: text }) } });
    let out = '', late = false;
    const timer = setTimeout(() => { late = true; child.kill(); }, LIMIT_MS);
    child.stdout.setEncoding('utf8').on('data', d => { out += d; }); child.stderr.setEncoding('utf8').on('data', d => { out += d; });
    child.on('close', code => {
      clearTimeout(timer);
      const count = k => (out.match(new RegExp(`^\\s*${k}\\b`, 'gm')) || []).length, pass = count('PASS'), fail = count('FAIL');
      const why = late ? `stopped after ${seconds(LIMIT_MS)}` : fail ? `${fail} failed` : code !== 0 ? `exit code ${code}` : !pass && !byTitle ? 'no checks ran' : '';
      passed += pass; if (why) failed.push(`${f.name}: ${why}`);
      if (pass || why) console.log(`${why ? 'FAILED' : 'ok    '}  ${f.name.padEnd(38)} ${String(pass).padStart(4)} passed${why ? ', ' + why : ''}  ${seconds(Date.now() - start)}`);
      if (!verbose) for (const l of new Set(out.split('\n').filter(l => /^ {6}the computer had no room/.test(l)))) console.log('  ' + l.trimEnd());
      if (verbose || (why && !fail)) console.log(out.trimEnd());
      else if (why) { const lines = out.split('\n'); lines.forEach((l, i) => { if (/^\s*FAIL\b/.test(l)) { console.log('  ' + l); if (/^\s+state:/.test(lines[i + 1] || '')) console.log('  ' + lines[i + 1]); } else if (/^ {6}(requests that failed|no picture)/.test(l)) console.log('  ' + l); }); }
      done();
    });
  });
}

(async () => {
  fs.rmSync(path.join(DIR, '..', 'test-results'), { recursive: true, force: true });      // the pictures of an earlier failure
  const queue = files.slice();
  await Promise.all(Array.from({ length: Math.min(workers, queue.length) }, async () => { while (queue.length) await run(queue.shift()); }));
  if (!passed && !failed.length) stop(`Nothing matches "${text}"`);
  console.log(failed.length ? `\nFAILED:\n  ${failed.join('\n  ')}\n` : '\nall passed');
  console.log(`${passed} checks passed, ${files.length} files, ${workers} at a time, ${seconds(Date.now() - t0)}`);
  process.exitCode = failed.length ? 1 : 0;
})();
