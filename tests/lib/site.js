// Copies of the site in temporary folders: the present files under another release number, and a release from the git history.
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const { compute } = require('../../scripts/stamp.js');
const { ROOT } = require('./server.js');

const made = [];
const folder = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'tdt-site-')); made.push(d); return d; };
process.on('exit', () => made.forEach(d => fs.rmSync(d, { recursive: true, force: true })));
const put = (root, f, body) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), body); };
const stamp = (root, number) => { const r = compute(root, number); if (!r.problems.length) for (const f of r.changed) put(root, f, r.out[f]); return r; };

/** The present site as release `number`. `edits` = { file: text => new text } are made before the stamp. */
function release(number, edits = {}) {
  const root = folder();
  for (const f of [...compute(ROOT).files, 'sw.js', 'package.json']) put(root, f, fs.readFileSync(path.join(ROOT, f)));
  for (const [f, edit] of Object.entries(edits)) put(root, f, edit(fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), 'utf8') : ''));
  const { problems } = stamp(root, number); if (problems.length) throw new Error(problems.join('; '));
  return root;
}

/** The site as it was at a tag or a commit (full number). A shallow clone (GitHub Actions) has neither, so it is fetched when it is missing. */
function past(tag) {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 }), root = folder();
  const commit = /^[0-9a-f]{40}$/.test(tag);
  try { git('cat-file', '-e', commit ? `${tag}^{commit}` : `refs/tags/${tag}`); } catch (e) { git('fetch', '--depth=1', 'origin', commit ? tag : `refs/tags/${tag}:refs/tags/${tag}`); }
  for (const f of git('ls-tree', '--name-only', tag).toString().split('\n').filter(f => /^(index\.html|engine\.js|sw\.js|manifest\.webmanifest|icon.*)$/.test(f))) put(root, f, git('show', `${tag}:${f}`));
  return root;
}
module.exports = { release, past, stamp, put };
