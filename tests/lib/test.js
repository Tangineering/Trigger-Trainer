// test() and check() for every test file. A file registers its tests while it loads; they then run one after another.
// Each file is its own process (run.js), so nothing passes from one file to another.
//   node tests/browser/settings.test.js            one file
//   TDT_ONLY=text node tests/browser/settings...   only the tests whose title contains the text
const only = (process.env.TDT_ONLY || '').toLowerCase();
const tests = [];
let title = '', failures = 0;

function check(name, ok, state) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${title}: ${name}`);
  if (!ok) { failures++; if (state !== undefined) console.log('      state:', String(JSON.stringify(state)).slice(0, 3000)); }
  return !!ok;
}
function test(name, fn) { if (name.toLowerCase().includes(only)) tests.push({ name, fn }); }

const ends = [];
const atEnd = fn => ends.push(fn);                        // runs after the last test, for example to close the browser
const failed = () => failures;

setImmediate(async () => {
  for (const t of tests) {
    title = t.name;
    try { await t.fn(); } catch (e) { check('ran to its end', false, e && e.stack || String(e)); }
  }
  for (const fn of ends) await fn();
  process.exitCode = failures ? 1 : 0;
  setTimeout(() => process.exit(), 3000).unref();         // a browser that does not close must not hang the run
});
module.exports = { test, check, atEnd, failed };
