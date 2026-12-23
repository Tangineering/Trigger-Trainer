// A strict reader for a QR code of level M in byte mode, versions 1 to 10 (ISO/IEC 18004). A camera repairs a damaged code; this reader
// repairs nothing and names each fault, so that it checks every module. It shares no code with js/qr.js, and its tables are those of the
// standard.
//   strict(rows) -> { text, mask, version, faults: [] }      rows: rows of true = dark
const FORMAT_M = ['101010000010010', '101000100100101', '101111001111100', '101101101001011', '100010111111001', '100000011001110', '100111110010111', '100101010100000'];      // by mask
const VERSION_BITS = { 7: 0x07c94, 8: 0x085bc, 9: 0x09a99, 10: 0x0a4d3 };
const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
// [error correction codewords of a block, then the data codewords of each block]
const BLOCKS = { 1: [10, 16], 2: [16, 28], 3: [26, 44], 4: [18, 32, 32], 5: [24, 43, 43], 6: [16, 27, 27, 27, 27], 7: [18, 31, 31, 31, 31], 8: [22, 38, 38, 39, 39], 9: [22, 36, 36, 36, 37, 37], 10: [26, 43, 43, 43, 43, 44] };
const REMAINDER = { 1: 0, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7, 7: 0, 8: 0, 9: 0, 10: 0 };
const FLIP = [(r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => r * c % 2 + r * c % 3 === 0, (r, c) => (r * c % 2 + r * c % 3) % 2 === 0, (r, c) => ((r + c) % 2 + r * c % 3) % 2 === 0];

/** The product in GF(256), bit by bit. */
function times(a, b) { let p = 0; for (; b; b >>= 1) { if (b & 1) p ^= a; a = a << 1 ^ (a & 128 ? 0x11d : 0); } return p; }

module.exports = function strict(rows) {
  const n = rows.length, version = (n - 17) / 4, faults = [], used = rows.map(() => Array(n).fill(false));
  if (!BLOCKS[version] || rows.some(r => r.length !== n)) return { faults: ['size'] };
  const expect = (r, c, dark, what) => { used[r][c] = true; if (rows[r][c] !== dark) faults.push(`${what} at row ${r}, column ${c}`); };

  // The patterns.
  for (const [top, left] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
    if (top + r < 0 || top + r >= n || left + c < 0 || left + c >= n) continue;
    const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6, edge = r === 0 || r === 6 || c === 0 || c === 6, core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
    expect(top + r, left + c, inside && (edge || core), 'finder');
  }
  for (let i = 8; i < n - 8; i++) { expect(6, i, i % 2 === 0, 'timing'); expect(i, 6, i % 2 === 0, 'timing'); }
  const spots = ALIGN[version], last = spots[spots.length - 1];
  for (const y of spots) for (const x of spots) {
    if (y === 6 && x === 6 || y === 6 && x === last || y === last && x === 6) continue;
    for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) expect(y + r, x + c, Math.abs(r) === 2 || Math.abs(c) === 2 || !r && !c, 'alignment');
  }
  expect(n - 8, 8, true, 'dark module');

  // The format, two times, from its first bit. The first copy names the mask.
  const one = [...[0, 1, 2, 3, 4, 5, 7, 8].map(c => [8, c]), ...[7, 5, 4, 3, 2, 1, 0].map(r => [r, 8])];
  const two = [...[1, 2, 3, 4, 5, 6, 7].map(k => [n - k, 8]), ...[8, 7, 6, 5, 4, 3, 2, 1].map(k => [8, n - k])];
  const mask = FORMAT_M.indexOf(one.map(([r, c]) => +rows[r][c]).join(''));
  if (mask < 0) return { faults: [...faults, 'format'] };
  for (const list of [one, two]) list.forEach(([r, c], i) => expect(r, c, FORMAT_M[mask][i] === '1', 'format'));
  if (version > 6) for (let i = 0; i < 18; i++) {
    const dark = (VERSION_BITS[version] >> i & 1) === 1, a = Math.floor(i / 3), b = n - 11 + i % 3;
    expect(a, b, dark, 'version'); expect(b, a, dark, 'version');
  }

  // The bits of the text, without the mask.
  const bits = [];
  for (let c = n - 1, up = true; c > 0; c -= 2, up = !up) {
    if (c === 6) c = 5;
    for (let k = 0; k < n; k++) for (const x of [c, c - 1]) { const r = up ? n - 1 - k : k; if (!used[r][x]) bits.push(+(rows[r][x] !== FLIP[mask](r, x))); }
  }
  const [ecc, ...sizes] = BLOCKS[version], words = sizes.reduce((a, b) => a + b, 0) + ecc * sizes.length;
  if (bits.length !== words * 8 + REMAINDER[version]) return { faults: [...faults, `${bits.length} bits`] };
  if (bits.slice(words * 8).includes(1)) faults.push('remainder bits');
  const stream = Array.from({ length: words }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2)), blocks = sizes.map(() => []);
  let at = 0;
  for (let i = 0; i < Math.max(...sizes); i++) sizes.forEach((size, b) => { if (i < size) blocks[b].push(stream[at++]); });
  const data = blocks.flat();
  for (let i = 0; i < ecc; i++) blocks.forEach(b => b.push(stream[at++]));
  // A block without a fault is zero at each of the first `ecc` powers of 2.
  blocks.forEach((block, b) => { for (let i = 0, x = 1; i < ecc; i++, x = times(x, 2)) if (block.reduce((sum, w) => times(sum, x) ^ w, 0)) { faults.push(`error correction of block ${b}`); break; } });

  // Byte mode, the length, the text, four zeros, zeros up to a whole byte, then 236 and 17 in turn.
  const flat = data.map(w => w.toString(2).padStart(8, '0')).join(''), lengthBits = version < 10 ? 8 : 16, start = 4 + lengthBits;
  if (flat.slice(0, 4) !== '0100') faults.push('mode');
  const length = parseInt(flat.slice(4, start), 2), end = start + length * 8, text = Buffer.from((flat.slice(start, end).match(/.{8}/g) || []).map(b => parseInt(b, 2))).toString('utf8');
  const stop = Math.min(flat.length, end + 4), fill = Math.ceil(stop / 8);
  if (end > flat.length || flat.slice(end, fill * 8).includes('1')) faults.push('end of the text');
  data.slice(fill).forEach((w, i) => { if (w !== (i % 2 ? 17 : 236)) faults.push(`fill byte ${i}`); });
  return { text, mask, version, faults };
};
