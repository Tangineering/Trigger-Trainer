// The QR code of the page for instructors (js/qr.js), read by a decoder that knows nothing of it: jsQR, a package for the tests only. jsQR
// repairs faults, so ../lib/qr-strict.js also checks every module against the standard.
// tests/browser/instructor.test.js reads the code from the pixels of the page.
const jsQR = require('jsqr');
const { test, check } = require('../lib/test.js');
const strict = require('../lib/qr-strict.js');
require('../../js/qr.js');
const { qr, qrSvg } = globalThis.TT;

/** The picture of the code, `k` px for each module and `quiet` light modules round it. */
function picture(rows, k = 4, quiet = 4) {
  const n = (rows.length + 2 * quiet) * k, data = new Uint8ClampedArray(n * n * 4).fill(255);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if ((rows[(y / k | 0) - quiet] || [])[(x / k | 0) - quiet]) data.fill(0, (y * n + x) * 4, (y * n + x) * 4 + 3);
  return [data, n, n];
}
const read = rows => jsQR(...picture(rows), { inversionAttempts: 'dontInvert' });       // dark on light only
const text = n => 'https://example.org/' + Array.from({ length: n }, (_, i) => 'abcdefghijklmnopqrstuvwxyz-0123456789/ABCDEF%'[(i * 7 + n) % 45]).join('');
const MASKS = [0, 1, 2, 3, 4, 5, 6, 7];
const ROOM = [14, 26, 42, 62, 84, 106, 122, 152, 180, 213];       // bytes at level M in versions 1 to 10, from the standard (table 7)

test('every length', () => {
  const bad = [], seen = new Set();
  for (let n = 1; n <= 213; n++) {
    const t = text(n).slice(0, n), c = qr(t), got = read(c.rows), version = ROOM.findIndex(r => r >= n) + 1; seen.add(c.version);
    if (!got || got.data !== t || got.version !== c.version || c.version !== version || c.rows.length !== 17 + 4 * version) bad.push([n, c.version, got && got.data]);
  }
  check('1 to 213 bytes: the decoder reads the same text, in the smallest version', bad.length === 0, bad);
  check('all ten versions come up', seen.size === 10, [...seen]);
  check('a longer text gives no code', qr(text(300)) === null && qr('x'.repeat(214)) === null && qr('x'.repeat(213)).version === 10);
  check('letters outside ASCII are UTF-8', read(qr('https://example.org/é/☂').rows).data === 'https://example.org/é/☂');
});

test('every mask', () => {
  const bad = [];
  for (const t of [text(1), text(27), text(80), text(150), text(190)]) for (let k = 0; k < 8; k++) { const c = qr(t, k), got = read(c.rows); if (c.mask !== k || !got || got.data !== t) bad.push([t.length, k]); }
  check('all eight can be read, in five versions', bad.length === 0, bad);
  // The rules of the standard once more, written in another way.
  const cost = rows => {
    const n = rows.length, lines = [...rows.map(r => r.map(Number).join('')), ...rows.map((_, x) => rows.map(r => +r[x]).join(''))]; let sum = 0;
    for (const l of lines) {
      let run = 1; for (let i = 1; i <= n; i++) if (l[i] === l[i - 1]) run++; else { if (run >= 5) sum += 3 + run - 5; run = 1; }
      const w = '0000' + l + '0000'; for (let i = 0; i + 11 <= w.length; i++) if (['00001011101', '10111010000'].includes(w.slice(i, i + 11))) sum += 40;
    }
    for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) if (new Set([rows[y][x], rows[y][x + 1], rows[y + 1][x], rows[y + 1][x + 1]]).size === 1) sum += 3;
    const percent = 100 * rows.flat().filter(Boolean).length / (n * n); return sum + 10 * Math.floor(Math.abs(percent - 50) / 5);
  };
  const wrong = [], used = new Set();
  for (let n = 5; n < 190; n += 6) { const t = text(n), all = MASKS.map(k => cost(qr(t, k).rows)), c = qr(t); used.add(c.mask); if (all[c.mask] !== Math.min(...all) || c.cost !== all[c.mask]) wrong.push([n, c.mask, c.cost, all]); }
  check('the code has the mask with the lowest penalty', wrong.length === 0 && used.size > 4, [wrong, [...used]]);
});

test('every module', () => {                               // a camera would repair these faults, and the reserve against glare and blur would be gone
  const bad = [];
  for (let n = 1; n <= 213; n++) { const t = text(n).slice(0, n), c = qr(t), s = strict(c.rows); if (s.faults.length || s.text !== t || s.version !== c.version || s.mask !== c.mask) bad.push([n, s.faults.slice(0, 3)]); }
  for (const n of [14, 26, 42, 62, 84, 106, 122, 152, 180, 213]) for (const k of MASKS) { const t = text(n).slice(0, n), s = strict(qr(t, k).rows); if (s.faults.length || s.text !== t || s.mask !== k) bad.push([n, k, s.faults.slice(0, 3)]); }
  check('1 to 213 bytes, and every mask in every version: the code is the one of the standard', bad.length === 0, bad);
  const missed = [];                                       // the check itself: it must find each module that is wrong
  for (const n of [47, 110, 213]) { const { rows } = qr(text(n).slice(0, n)); rows.forEach((r, y) => r.forEach((dark, x) => { r[x] = !dark; if (!strict(rows).faults.length) missed.push([n, x, y]); r[x] = dark; })); }
  check('one wrong module anywhere is found, in versions 4, 7 and 10', missed.length === 0, missed);
});

test('damage', () => {                                    // level M repairs about 15% of the codewords
  const t = 'https://tangineering.github.io/Trigger-Trainer/', c = qr(t), n = c.rows.length, rows = c.rows.map(r => r.slice());
  for (let y = 14; y < 19; y++) for (let x = 14; x < 21; x++) rows[y][x] = !rows[y][x];
  const got = read(rows); check('a spot of 5 x 7 modules is repaired', n === 33 && got && got.data === t, n);
});

test('the picture', () => {
  const c = qr('https://tangineering.github.io/Trigger-Trainer/'), svg = qrSvg(c), n = c.rows.length;
  const cells = Array.from({ length: n }, () => Array(n).fill(false));
  for (const [, x, y, w] of svg.matchAll(/M(\d+) (\d+)h(\d+)v1H\1z/g)) for (let i = 0; i < +w; i++) cells[y - 4][+x - 4 + i] = true;
  check('it draws every dark module and no other', JSON.stringify(cells) === JSON.stringify(c.rows));
  check('black on white, with four light modules on every side', svg.includes(`viewBox="0 0 ${n + 8} ${n + 8}"`) && svg.includes(`<path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/>`) && !cells.flat().includes(undefined));
});
