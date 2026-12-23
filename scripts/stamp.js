// Keeps the release number and the file list of the site in step (WQ-068). It is not a build step: the files in the
// repository are the files that are served. Run it after a change to a served file.
//   npm run stamp                 write the links, the file list and the checksums
//   npm run stamp -- 1.2.0        also give the page this release number, everywhere, and start its CHANGELOG section
//   npm run stamp -- --check      write nothing; exit code 1 when something does not agree
//   ... --root <folder>           work on a copy of the site (the tests use it)
// index.html is the source: its data-release is the number, and its links decide which files the phone keeps offline (sw.js).
// The files of the pages in PAGES get the number too, but the phone of a student does not keep them (D-185).
const fs = require('fs'), path = require('path'), crypto = require('crypto');

const LINK = /(<(?:script|link|img)\b[^>]*?\s(?:src|href)=")([^"]+)(")/g, CSS_URL = /(url\(\s*["']?)([^"')]+)(["']?\s*\))/g;
const NUMBER = /^\d+\.\d+\.\d+$/, TEXT = /\.(html|js|css|svg|webmanifest|json)$/;
const NOT_SERVED = new Set(['docs', 'tests', 'scripts', 'node_modules', 'test-results', 'qr']);
const PAGES = ['instructor.html', 'card.html'];
const isLocal = u => !/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(u);
const plain = u => u.split(/[?#]/)[0];

/** The texts as they must be, for the site in `root`. `number` replaces the release number. */
function compute(root, number) {
  const problems = [], out = {}, at = f => path.join(root, f), has = f => fs.existsSync(at(f)) && fs.statSync(at(f)).isFile();
  const read = f => fs.readFileSync(at(f), 'utf8').replace(/\r\n/g, '\n');
  const once = (text, re, to, what) => { if ((text.match(new RegExp(re, 'g')) || []).length !== 1) { problems.push(`${what} must occur one time`); return text; } return text.replace(re, to); };

  const index = read('index.html');
  const release = number || (index.match(/<html[^>]*\sdata-release="([^"]*)"/) || [])[1];
  if (!NUMBER.test(release || '')) return { problems: [`"${release}" is not a release number such as 1.2.0`], out, release };
  const files = new Set(['index.html']);                  // grows to the offline set, and then to all files of the site
  const link = (from, u) => {                             // notes a local file and returns its stamped address
    const f = path.posix.join(path.posix.dirname(from), plain(u));
    if (has(f)) files.add(f); else problems.push(`${from} links ${u}, which does not exist`);
    return `${plain(u)}?v=${release}`;
  };
  const stampFile = f => {
    if (f.endsWith('.html')) {
      out[f] = once(f === 'index.html' ? index : read(f), /(<html[^>]*\sdata-release=")[^"]*(")/, `$1${release}$2`, `data-release in ${f}`).replace(LINK, (all, a, u, b) => (isLocal(u) ? a + link(f, u) + b : all));
    } else if (f.endsWith('.js')) {                              // last line of each script: the page sees that it ran to its end, and from which release
      const line = `(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['${f}'] = '${release}';   // written by scripts/stamp.js`;
      out[f] = read(f).split('\n').filter(l => !l.startsWith('(globalThis.TDT_LOADED =')).join('\n').trimEnd() + `\n${line}\n`;
    } else if (f.endsWith('.css')) {
      out[f] = read(f).replace(CSS_URL, (all, a, u, b) => (isLocal(u) ? a + link(f, u) + b : all));
    } else if (f.endsWith('.webmanifest')) {              // its icons keep plain addresses: a new address makes Android rebuild the installed app
      for (const i of JSON.parse(read(f)).icons || []) link(f, i.src);
    }
    if (!(f in out) && TEXT.test(f)) out[f] = read(f);
  };
  for (const f of files) stampFile(f);                    // the set grows while the loop runs
  const offline = [...files].sort();
  for (const f of PAGES) if (has(f)) files.add(f);
  for (const f of files) if (!offline.includes(f)) stampFile(f);

  const walk = dir => fs.readdirSync(at(dir), { withFileTypes: true }).flatMap(d => {
    const f = path.posix.join(dir, d.name);
    return d.name.startsWith('.') || NOT_SERVED.has(f) ? [] : d.isDirectory() ? walk(f) : [f];
  });
  for (const f of walk('.')) if (/\.(js|css)$/.test(f) && f !== 'sw.js' && !files.has(f)) problems.push(`${f} is not linked from ${['index.html', ...PAGES].join(' or ')}`);

  const sum = f => crypto.createHash('sha256').update(f in out ? out[f] : fs.readFileSync(at(f))).digest('hex').slice(0, 16);
  const list = offline.filter(has).map(f => `  '${f}': '${sum(f)}',\n`).join('');
  let sw = once(read('sw.js'), /const RELEASE = '[^']*';/, `const RELEASE = '${release}';`, 'RELEASE in sw.js');
  out['sw.js'] = once(sw, /(const FILES = \{\n)[^}]*(\};)/, `$1${list}$2`, 'FILES in sw.js');
  if (has('package.json')) out['package.json'] = read('package.json').replace(/("version": ")[^"]*(")/, `$1${release}$2`);
  if (number && has('CHANGELOG.md')) {
    const log = read('CHANGELOG.md');
    if (!log.includes(`## [${release}]`)) out['CHANGELOG.md'] = once(log, /## \[Unreleased\]\n/, `## [Unreleased]\n\n## [${release}] - ${new Date().toISOString().slice(0, 10)}\n`, '[Unreleased] in CHANGELOG.md');
  }
  const changed = Object.keys(out).filter(f => fs.readFileSync(at(f), 'utf8') !== out[f]);
  return { problems, out, release, files: [...files].sort(), offline, changed };
}
module.exports = { compute };

if (require.main === module) {
  const args = process.argv.slice(2), r = args.indexOf('--root'), root = r < 0 ? path.join(__dirname, '..') : args.splice(r, 2)[1];
  const c = args.indexOf('--check'), check = c >= 0; if (check) args.splice(c, 1);
  const { problems, out, release, files, offline, changed } = compute(root, args[0]);
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  if (check && changed.length) { console.error(`Not in step: ${changed.join(', ')}. Run "npm run stamp" and commit the result.`); process.exit(1); }
  if (!check) for (const f of changed) fs.writeFileSync(path.join(root, f), out[f]);
  console.log(`Release ${release}, ${files.length} files, ${offline.length} of them offline. ${check ? 'Everything agrees.' : changed.length ? 'Written: ' + changed.join(', ') : 'Nothing to write.'}`);
}
