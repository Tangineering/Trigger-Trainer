// The release number, the links, the file list and the checksums agree (WQ-068), and the release workflow is complete (WQ-069).
const fs = require('fs'), path = require('path');
const { test, check } = require('../lib/test.js');
const { compute } = require('../../scripts/stamp.js');
const { release, put } = require('../lib/site.js');
const { ROOT } = require('../lib/server.js');
const read = (f, root = ROOT) => fs.readFileSync(path.join(root, f), 'utf8');

test('this repository', () => {
  const r = compute(ROOT);
  check('every linked file exists and every script and style sheet is linked', r.problems.length === 0, r.problems);
  check('links, file list, checksums and numbers agree (else: npm run stamp)', r.changed && r.changed.length === 0, r.changed);
  const page = [...read('index.html').matchAll(/<(?:script|link)\b[^>]*\s(?:src|href)="(?!https?:)([^"]+)"/g)].map(m => m[1]);
  check('every link of the page carries the release number', page.length >= 4 && page.every(u => u.endsWith(`?v=${r.release}`)), page);
  check('package.json has the same number', JSON.parse(read('package.json')).version === r.release);
  check('the worker file is not in its own list', !r.files.includes('sw.js'));
  const only = r.files.filter(f => !r.offline.includes(f)).join();
  check('the phone keeps every file offline except those of the pages for instructors (D-185, D-186)', only === 'card.html,css/card.css,css/instructor.css,instructor.html,js/address.js,js/card.js,js/instructor.js,js/qr.js' && !/instructor|card|address|qr\.js/.test(read('sw.js').split('const FILES')[1].split('};')[0]), only);
});

test('the check finds', () => {
  const at = (edits = {}) => release('1.0.0', edits), found = root => { const r = compute(root); return [...r.problems, ...(r.changed || [])].join(); };
  check('nothing in a fresh copy', found(at()) === '', found(at()));
  let root = at(); fs.appendFileSync(path.join(root, 'engine.js'), '// edit\n'); check('a changed script', /engine\.js/.test(found(root)), found(root));
  root = at(); fs.appendFileSync(path.join(root, 'icon-192.png'), 'x'); check('a changed icon', /sw\.js/.test(found(root)), found(root));
  root = at(); fs.rmSync(path.join(root, 'icon-512.png')); check('a missing file', /icon-512\.png, which does not exist/.test(found(root)), found(root));
  root = at(); put(root, 'js/new.js', '1;\n'); check('a script that no page links', /js\/new\.js is not linked/.test(found(root)), found(root));
  root = at(); put(root, 'index.html', read('index.html', root).replace('engine.js?v=1.0.0', 'engine.js?v=0.9.0')); check('a link with another number', /index\.html/.test(found(root)), found(root));
  root = at(); fs.rmSync(path.join(root, 'js/qr.js')); check('a missing file of the page for instructors', /js\/qr\.js.*, which does not exist/.test(found(root)), found(root));
  root = at(); put(root, 'instructor.html', read('instructor.html', root).replace('js/qr.js?v=1.0.0', 'js/qr.js?v=0.9.0')); check('a link of that page with another number', /instructor\.html/.test(found(root)), found(root));
  root = at(); put(root, 'sw.js', read('sw.js', root).replace("RELEASE = '1.0.0'", "RELEASE = '0.9.0'")); check('a worker with another number', /sw\.js/.test(found(root)), found(root));
  root = at(); put(root, 'index.html', read('index.html', root).replace(/data-release="[^"]*"/, 'data-release="soon"')); check('a number that is not a number', /not a release number/.test(found(root)), found(root));
});

test('new files', () => {                                  // the page will be split into about 20 files
  const root = release('2.3.4', { 'js/a.js': () => 'window.a = 1;\n', 'css/a.css': () => 'body { background: url("../img/a.svg"); }\n', 'img/a.svg': () => '<svg xmlns="http://www.w3.org/2000/svg"/>\n',
    'index.html': s => s.replace('<script src="engine.js', '<link rel="stylesheet" href="css/a.css">\n<script src="js/a.js"></script>\n<script src="engine.js') });
  const sw = read('sw.js', root);
  check('a new script, style sheet and its picture join the list by their links alone', ['js/a.js', 'css/a.css', 'img/a.svg'].every(f => sw.includes(`'${f}': '`)), sw.slice(0, 1500));
  check('the links get the number, in the style sheet too', read('index.html', root).includes('js/a.js?v=2.3.4') && read('css/a.css', root).includes('url("../img/a.svg?v=2.3.4")'));
  check('the page for instructors gets the number too', read('instructor.html', root).includes('data-release="2.3.4"') && read('instructor.html', root).includes('js/qr.js?v=2.3.4') && read('js/qr.js', root).includes("['js/qr.js'] = '2.3.4'"));
  check('the script gets its last line', read('js/a.js', root).trimEnd().split('\n').pop().includes("['js/a.js'] = '2.3.4'"));
});

test('release workflow', () => {                           // the public page changes only after every suite has passed
  const w = read('.github/workflows/release.yml'), tests = read('.github/workflows/test.yml');
  const job = name => (w.split(new RegExp(`^  ${name}:\\n`, 'm'))[1] || '').split(/^  \w+:\n/m)[0];
  check('it starts by hand only', /^on:\n  workflow_dispatch:\n/m.test(w) && !/^  (push|schedule|pull_request|workflow_run):/m.test(w));
  check('the tests are the jobs of test.yml', /uses: \.\/\.github\/workflows\/test\.yml/.test(job('tests')) && /^  workflow_call:/m.test(tests));
  check('publishing waits for the tests, and the tests for the check of the request', /needs: tests\n/.test(job('publish')) && /needs: ready\n/.test(job('tests')));
  check('only the job that publishes may write, and nothing is forced', /contents: write/.test(job('publish')) && (w.match(/: write/g) || []).length === 2 && !/--force|push -f/.test(w));
  const groups = [...tests.matchAll(/--group (\w+)/g)].map(m => m[1]).sort().join();
  check('test.yml runs every group of the runner', groups === 'browser,node,realtime,webkit', groups);
});
