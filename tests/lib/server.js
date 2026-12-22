// The repository over HTTP on a free local port, for the page tests. Service workers and modules need http(s).
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json' };

async function serve(port = 0) {
  const srv = http.createServer((req, res) => {
    const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((ok, no) => srv.once('error', no).listen(port, '127.0.0.1', ok));
  const { port: p } = srv.address();
  return { base: `http://127.0.0.1:${p}/`, port: p, close: () => { srv.close(); srv.closeAllConnections(); } };
}
module.exports = { serve, ROOT };
