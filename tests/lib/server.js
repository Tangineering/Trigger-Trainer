// The site over HTTP on a free local port, for the page tests. Service workers and modules need http(s).
// `site` may change while the server runs: { root: folder, maxAge: seconds, fault: (path) => what }. fault can return (also
// as a promise) a status number, 'stall' (the connection stays open without an answer) or 'drop' (it is cut).
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

async function serve(port = 0, site = {}) {
  const stalled = new Set();
  const srv = http.createServer(async (req, res) => {
    const name = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html', fault = site.fault && await site.fault(name);
    if (fault === 'stall') return void stalled.add(req.socket);
    if (fault === 'drop') return req.socket.destroy();
    if (fault) { res.writeHead(fault, { 'Content-Type': 'text/html' }); return res.end(`error ${fault}`); }
    const root = path.resolve(site.root || ROOT), f = path.join(root, name);
    if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
    const body = fs.readFileSync(f), head = { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' };
    if (site.maxAge != null) Object.assign(head, { 'Cache-Control': `max-age=${site.maxAge}`, ETag: `"${crypto.createHash('md5').update(body).digest('hex')}"` });     // as GitHub Pages
    if (head.ETag && req.headers['if-none-match'] === head.ETag) { res.writeHead(304, head); return res.end(); }
    res.writeHead(200, head); res.end(body);
  });
  await new Promise((ok, no) => srv.once('error', no).listen(port, '127.0.0.1', ok));
  const { port: p } = srv.address();
  return { base: `http://127.0.0.1:${p}/`, port: p, site, cutStalled: () => { stalled.forEach(s => s.destroy()); stalled.clear(); }, close: () => { srv.close(); srv.closeAllConnections(); } };
}
module.exports = { serve, ROOT };
