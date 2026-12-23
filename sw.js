// The offline copy of the trainer (WQ-043, WQ-068, D-121, D-160). It caches only this site's own files, makes no request
// to any other origin and sends nothing anywhere.
//
// The address of this file never changes, and it holds the release number and the file list itself. A new release changes
// its bytes, so the browser installs it. A page from the cache can therefore not keep a phone on an old release.
// The two constants are written by scripts/stamp.js.
'use strict';
const RELEASE = '1.0.0';
const FILES = {
  'css/about.css': '5cb725288cc47c61',
  'css/base.css': '389fa63c542fff9c',
  'css/next.css': '0c5853680c759d35',
  'css/pause.css': 'c7115b89113ed139',
  'css/picker.css': '047b385195f57c87',
  'css/problems.css': '731eb6003183f965',
  'css/results.css': 'c1fc1c175511bbfd',
  'css/settings.css': 'c2321a5eec78b487',
  'css/start.css': '98fbc508ea78a6a5',
  'css/trainer.css': 'c336789cd82acd05',
  'css/tutorial.css': 'aaf3c5db1e0f80cb',
  'engine.js': 'ae815a70f10d254f',
  'engine/axis-estimate.js': 'c5e3eaf9c2491dbc',
  'engine/core.js': '8b4dbc2522212e46',
  'engine/drills.js': 'e40c7fbbc74889a1',
  'engine/geometry.js': '3cf29acf44b1d062',
  'engine/grading.js': 'f1735bb92c8cebf7',
  'engine/recording.js': '08a42f6fd9000210',
  'engine/schedule.js': 'b866940cd0c2314b',
  'engine/settings.js': 'aa26608727bb64f1',
  'engine/view.js': '8df45136bb3abb7d',
  'icon-180.png': 'fe126dc2a26b5de9',
  'icon-192.png': '3902a63124e18918',
  'icon-512.png': 'acade26db53adda9',
  'icon-maskable-512.png': '3a94d33bf71ecddd',
  'icon.svg': 'c261fe988dcb27e2',
  'index.html': 'bd70fa1acdbe32a1',
  'js/command.js': '2b27751f3cd8a1d0',
  'js/drill-art.js': 'db505c13a426c6a3',
  'js/drills.js': 'f12bb5336946578d',
  'js/icons.js': 'aa7c5a655113fb0e',
  'js/input.js': '3b3a2b6c36d1e918',
  'js/main.js': 'e521c47e267b3858',
  'js/motion-check.js': 'bd5100743e6122ea',
  'js/recorder.js': '05970d58e99920c9',
  'js/router.js': '4cd65555be937c85',
  'js/screens/about.js': '22603dcac811651f',
  'js/screens/advanced.js': 'f2546b680c5bec37',
  'js/screens/details.js': 'e4c866ad767b196f',
  'js/screens/next.js': '2a0d87641a39edab',
  'js/screens/pause.js': 'f8bfa0527d19ab08',
  'js/screens/picker.js': '1ac0e4a224b847e5',
  'js/screens/problems.js': '3771ca1e7bce05ef',
  'js/screens/results.js': 'c2ae7ccff8f422b2',
  'js/screens/settings.js': 'f2fceb4439adbf1a',
  'js/screens/start.js': 'e9019920d51eaf97',
  'js/screens/summary.js': '02d35fd5ae8e0a3e',
  'js/screens/tutorial-art.js': '98fa1c71003a8ba9',
  'js/screens/tutorial.js': '94151aa411e6b27a',
  'js/session.js': '25ad65d696a82ec3',
  'js/settings.js': '8d13cb92ef0cfdd0',
  'js/sound.js': 'cd747c228f9e2aed',
  'js/trainer-view.js': '0b99a6485a5f82e4',
  'js/ui.js': '998207b36242f6b9',
  'js/verdict.js': 'a8273777ad8142e0',
  'manifest.webmanifest': '53310e5a9bb94df3',
};
const PAGE_WAIT_MS = 2500;                                // then the page comes from the cache
const PREFIX = 'tdt-';
const CACHE = `${PREFIX}${RELEASE}-${[...JSON.stringify(FILES)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 0x01000193), 0x811c9dc5) >>> 0}`;

const urlOf = f => new URL(f === 'index.html' ? './' : `${f}?v=${RELEASE}`, self.registration.scope).href;
const fileOf = url => { const base = new URL(self.registration.scope).pathname, p = url.pathname; return p === base ? 'index.html' : p.startsWith(base) ? decodeURIComponent(p.slice(base.length)) : ''; };
const mine = f => caches.match(urlOf(f), { cacheName: CACHE });
const sum = async body => [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
const copy = (body, res) => new Response(body, { headers: { 'Content-Type': res.headers.get('Content-Type') || '' } });

// The whole set or nothing. A file of another release (for example from a server that is just being updated) has another
// checksum: the installation then fails, the old worker stays, and the browser tries again at the next load.
async function installSet() {
  const names = Object.keys(FILES);
  if ((await Promise.all(names.map(mine))).every(Boolean)) return;
  const set = await Promise.all(names.map(async f => {
    const res = await fetch(urlOf(f), { cache: 'no-cache' }), body = await res.arrayBuffer();
    if (!res.ok || await sum(body) !== FILES[f]) throw new Error(`${f} is not the file of release ${RELEASE}`);
    return [urlOf(f), copy(body, res)];
  }));
  const cache = await caches.open(CACHE);
  await Promise.all(set.map(([url, res]) => cache.put(url, res)));
}
self.addEventListener('install', ev => { ev.waitUntil(installSet().then(() => self.skipWaiting())); });

// The set before this one stays: a page of that release may be loading at this moment, and it must get its own files.
self.addEventListener('activate', ev => {
  ev.waitUntil((async () => {
    const sets = (await caches.keys()).filter(k => k.startsWith(PREFIX)), i = sets.indexOf(CACHE);
    await Promise.all(sets.filter((k, n) => n !== i && n !== i - 1).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// A page asks for the number of this release, to know whether a newer one is on the phone.
self.addEventListener('message', ev => { if (ev.data === 'release' && ev.source) ev.source.postMessage({ release: RELEASE }); });

// The scripts and style sheets of a page from the network, by address. asset() hands each out once.
const early = new Map();
// True when each of them is in a set or has arrived. A page without its scripts would only show the load message (D-164).
async function withScripts(html) {
  const urls = [];
  for (const [tag] of html.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
    const u = (/^<script/i.test(tag) ? tag.match(/\ssrc="([^"]+)"/i) : /\srel="stylesheet"/i.test(tag) && tag.match(/\shref="([^"]+)"/i) || null);
    if (u) urls.push(new URL(u[1], self.registration.scope));
  }
  return (await Promise.all(urls.filter(u => u.origin === self.location.origin).map(async ({ href }) => {
    if (await stored(href)) return true;
    const res = await fetch(href, { cache: 'no-cache' }), body = await res.arrayBuffer();
    if (res.ok) early.set(href, copy(body, res));
    return res.ok;
  }))).every(Boolean);
}

// The page: from the network when it and its scripts arrive in time and without an error, else from the set. The answer is
// not stored, because a new page without its scripts is of no use later.
async function page(ev, req) {
  const cached = await mine('index.html'), net = fetch(req.url, { cache: 'no-cache' });
  if (!cached) { ev.waitUntil(installSet().catch(() => {})); return net; }       // the browser has cleared the cache
  const whole = net.then(async res => {
    if (!res.ok || res.redirected) return null;
    const body = await res.arrayBuffer();
    return await withScripts(new TextDecoder().decode(body)) ? copy(body, res) : null;
  }).catch(() => null);
  return await Promise.race([whole, new Promise(ok => setTimeout(ok, PAGE_WAIT_MS, null))]) || cached;
}

// A file of this set, or of another one by an address that holds a release number. The addresses of 0.18.1 and older hold
// none, and the cache of an even older worker may have another engine under the same address.
const stored = async href => await caches.match(href, { cacheName: CACHE }) || (new URL(href).searchParams.has('v') ? caches.match(href) : undefined);

// Every other file: only by its exact address, which holds the release number, so that two releases never mix.
async function asset(req, file) {
  const hit = await stored(req.url) || early.get(req.url);
  if (hit) { early.delete(req.url); return hit; }
  try { return await fetch(req); } catch (e) {
    const icon = !/\.(js|css)$/.test(file) && FILES[file] && await mine(file);      // an icon asked for by the manifest
    if (icon) return icon;
    throw e;
  }
}

self.addEventListener('fetch', ev => {
  const req = ev.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const file = fileOf(url);
  if (req.mode === 'navigate') { if (file === 'index.html') ev.respondWith(page(ev, req)); }
  else if (file !== 'index.html' && (file in FILES || url.searchParams.has('v'))) ev.respondWith(asset(req, file));
});
