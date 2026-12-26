// A QR code for a short text, for example a web address (ISO/IEC 18004). No DOM: tests/site/qr.test.js runs it in Node and reads
// the result with another decoder. Byte mode, versions 1 to 10 (213 bytes): a code with more modules cannot be scanned from the
// back of a room.
(TT => {
'use strict';
// Error correction level M, which repairs about 15% of the codewords. For each version from 1: the correction codewords of one
// block, and the number of blocks.
const ECC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5], LEVEL_BITS = 0;
const VERSIONS = 10, QUIET = 4;                         // QUIET = the light modules that must lie round the code
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2,
  (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
const sizeOf = version => 17 + 4 * version;
/** Data and error correction codewords of a version: what the finder, timing, alignment, format and version patterns leave. */
const codewords = v => ((16 * v + 128) * v + 64 - (v < 2 ? 0 : v < 7 ? 25 : 176)) >> 3;
const countBits = version => (version < 10 ? 8 : 16);
const room = version => codewords(version) - ECC[version - 1] * BLOCKS[version - 1];      // data codewords
const capacity = version => (room(version) * 8 - 4 - countBits(version)) >> 3;             // bytes of text

/* Reed-Solomon codes over GF(256) with the polynomial x^8 + x^4 + x^3 + x^2 + 1. */
const EXP = [1], LOG = [];
for (let i = 1; i < 255; i++) EXP[i] = EXP[i - 1] << 1 ^ (EXP[i - 1] > 127 ? 0x11d : 0);
EXP.forEach((v, i) => { LOG[v] = i; });
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
function correction(data, n) {
  let gen = [1];                                         // the product of all (x - 2^i), highest power first
  for (let i = 0; i < n; i++) { const g = [...gen, 0]; gen.forEach((c, k) => { g[k + 1] ^= mul(c, EXP[i]); }); gen = g; }
  const rest = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = rest[i]; gen.forEach((c, k) => { rest[i + k] ^= mul(c, f); }); }
  return rest.slice(data.length);
}

/** The codewords in the order in which they go into the code: the text, filled up, in blocks, with their error correction. */
function stream(bytes, version) {
  const total = room(version), bits = [];
  const put = (value, n) => { while (n--) bits.push(value >> n & 1); };
  put(4, 4); put(bytes.length, countBits(version)); for (const b of bytes) put(b, 8);
  put(0, Math.min(4, total * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let fill = 0xec; data.length < total; fill ^= 0xec ^ 0x11) data.push(fill);
  const n = BLOCKS[version - 1], short = Math.floor(total / n), parts = [];      // the last blocks hold one codeword more
  for (let i = 0, at = 0; i < n; i++) { const len = short + (i >= n - total % n ? 1 : 0); parts.push(data.slice(at, at += len)); }
  const checks = parts.map(p => correction(p, ECC[version - 1])), out = [];
  for (const list of [parts, checks]) for (let i = 0; i <= short + 30; i++) for (const p of list) if (i < p.length) out.push(p[i]);
  return out;
}

/** `value` followed by the remainder of its division by the polynomial `by` of `degree`. */
function withRemainder(value, by, degree) {
  let r = value << degree;
  for (let i = 31 - Math.clz32(r); i >= degree; i = 31 - Math.clz32(r)) r ^= by << (i - degree);
  return value << degree | r;
}
/** The patterns that do not depend on the text. A cell is true (dark), false, or null where the text goes. */
function patterns(version) {
  const n = sizeOf(version), m = Array.from({ length: n }, () => Array(n).fill(null));
  const square = (cx, cy, r, dark) => { for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (m[y] && x >= 0 && x < n) m[y][x] = dark(Math.max(Math.abs(x - cx), Math.abs(y - cy))); };
  for (let i = 0; i < n; i++) m[6][i] = m[i][6] = i % 2 === 0;
  const spots = version === 1 ? [] : version < 7 ? [6, n - 7] : [6, (n - 1) / 2, n - 7];
  for (const y of spots) for (const x of spots) if (!(x === 6 && y === 6 || x === 6 && y === n - 7 || x === n - 7 && y === 6)) square(x, y, 2, d => d !== 1);
  for (const [x, y] of [[3, 3], [n - 4, 3], [3, n - 4]]) square(x, y, 4, d => d !== 2 && d !== 4);
  if (version > 6) {
    const bits = withRemainder(version, 0x1f25, 12);
    for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, b = i / 3 | 0; m[a][b] = m[b][a] = (bits >> i & 1) === 1; }
  }
  format(m, 0); return m;
}
/** The format bits (level and mask), two times, and the module that is always dark. */
function format(m, value) {
  const n = m.length, bits = withRemainder(value, 0x537, 10) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const dark = (bits >> i & 1) === 1;
    if (i < 6) m[i][8] = dark; else if (i < 8) m[i + 1][8] = dark; else if (i === 8) m[8][7] = dark; else m[8][14 - i] = dark;
    if (i < 8) m[8][n - 1 - i] = dark; else m[n - 15 + i][8] = dark;
  }
  m[n - 8][8] = true;
}

/** How hard a code is to read: long runs, blocks of 2 x 2, patterns that look like a finder, and too much of one color. */
function penalty(m) {
  const n = m.length; let sum = 0, dark = 0;
  for (const get of [(a, b) => m[a][b], (a, b) => m[b][a]]) for (let a = 0; a < n; a++) {
    let line = '';
    for (let b = 0; b < n; b++) line += get(a, b) ? '1' : '0';
    for (const run of line.match(/0{5,}|1{5,}/g) || []) sum += run.length - 2;
    line = `0000${line}0000`;                            // the light modules round the code
    for (let i = line.indexOf('1011101'); i >= 0; i = line.indexOf('1011101', i + 1)) sum += 40 * ((line.slice(i - 4, i) === '0000') + (line.slice(i + 7, i + 11) === '0000'));
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    dark += m[y][x];
    if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) sum += 3;
  }
  return sum + 10 * Math.floor(Math.abs(dark / (n * n) - .5) * 20);
}

/** The code for `text`: { version, mask, rows: rows of true = dark, cost }, or null when the text is too long. It has the smallest version
 *  that holds the text, and the mask with the lowest penalty. `mask` is only for the tests. */
function qr(text, mask = null) {
  const bytes = [...new TextEncoder().encode(text)];
  let version = 1; while (version <= VERSIONS && capacity(version) < bytes.length) version++;
  if (version > VERSIONS) return null;
  const words = stream(bytes, version), base = patterns(version), n = base.length;
  const plain = base.map(r => r.slice());                // the text in columns of two modules, from the right, up and down in turn
  let i = 0;
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--;                            // the column of the timing pattern
    for (let k = 0; k < n; k++) for (const x of [right, right - 1]) { const y = up ? n - 1 - k : k; if (base[y][x] === null) { plain[y][x] = (words[i >> 3] >> (7 - i % 8) & 1) === 1; i++; } }
  }
  let best = null;
  for (const k of mask === null ? MASKS.keys() : [mask]) {
    const rows = plain.map((r, y) => r.map((dark, x) => (base[y][x] === null && MASKS[k](x, y) === 0 ? !dark : dark)));
    format(rows, LEVEL_BITS << 3 | k); const cost = penalty(rows);
    if (!best || cost < best.cost) best = { version, mask: k, rows, cost };
  }
  return best;
}

/** The code as SVG, dark on white, with the light modules round it. */
function qrSvg(code) {
  const n = code.rows.length + 2 * QUIET;
  const d = code.rows.map((r, y) => r.map((dark, x) => (dark && !r[x - 1] ? `M${x + QUIET} ${y + QUIET}h${(r.indexOf(false, x) + 1 || r.length + 1) - 1 - x}v1H${x + QUIET}z` : '')).join('')).join('');
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" aria-hidden="true"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${d}"/></svg>`;
}

Object.assign(TT, { qr, qrSvg });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/qr.js'] = '1.1.0';   // written by scripts/stamp.js
