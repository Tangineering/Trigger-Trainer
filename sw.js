// The offline copy of the trainer (WQ-043, WQ-068, D-121, D-160). It caches only this site's own files, makes no request
// to any other origin and sends nothing anywhere.
//
// The address of this file never changes, and it holds the release number and the file list itself. A new release changes
// its bytes, so the browser installs it. A page from the cache can therefore not keep a phone on an old release.
// The two constants are written by scripts/stamp.js.
'use strict';
const RELEASE = '1.1.0';
const FILES = {
  'css/about.css': '5cb725288cc47c61',
  'css/base.css': 'bf9c3fa321c9adba',
  'css/next.css': '0c5853680c759d35',
  'css/pause.css': 'c7115b89113ed139',
  'css/picker.css': '047b385195f57c87',
  'css/problems.css': '731eb6003183f965',
  'css/results.css': 'c1fc1c175511bbfd',
  'css/settings.css': 'c2321a5eec78b487',
  'css/start.css': '98fbc508ea78a6a5',
  'css/trainer.css': 'c336789cd82acd05',
  'css/tutorial.css': 'aaf3c5db1e0f80cb',
  'engine.js': '49bb394e24d7594c',
  'engine/axis-estimate.js': '9bd7096a0e4a987b',
  'engine/core.js': 'ca5414b5aa389aac',
  'engine/drills.js': '09ffdeb33b251bf2',
  'engine/geometry.js': '9ef5d5af43038f24',
  'engine/grading.js': 'c3fcac1ba15601de',
  'engine/recording.js': '6bdcb2b95f16a9c1',
  'engine/schedule.js': 'e75dd35e6429d754',
  'engine/settings.js': '54a7b6b77ecf2ec5',
  'engine/view.js': 'a640bf919dde5c1d',
  'icon-180.png': 'fe126dc2a26b5de9',
  'icon-192.png': '3902a63124e18918',
  'icon-512.png': 'acade26db53adda9',
  'icon-maskable-512.png': '3a94d33bf71ecddd',
  'icon.svg': 'c261fe988dcb27e2',
  'index.html': 'b3d6525311e2286d',
  'js/command.js': '42239542f60d3c26',
  'js/drill-art.js': 'acddcce390498dd2',
  'js/drills.js': '2ab7243437296cc8',
  'js/icons.js': 'b68a0aacca3aa258',
  'js/input.js': 'b23263b422b7b6d5',
  'js/main.js': 'a5c771f9b89ca2af',
  'js/motion-check.js': '43131517170462ef',
  'js/recorder.js': '29b3f8e63856572c',
  'js/router.js': 'b40a1f65be2dd483',
  'js/screens/about.js': 'da24d34b1e143829',
  'js/screens/advanced.js': 'd380f03f4af6b357',
  'js/screens/details.js': '25bcc2aec376c39a',
  'js/screens/next.js': '4a02001381a68b40',
  'js/screens/pause.js': '00d7124f882375ef',
  'js/screens/picker.js': '0156e3ea9346e576',
  'js/screens/problems.js': '969adad974b36c48',
  'js/screens/results.js': 'b725f198762f9751',
  'js/screens/settings.js': '78a7b383f30a3caf',
  'js/screens/start.js': '77a9aad2bc6ea38e',
  'js/screens/summary.js': 'ebe3b51bbedeede3',
  'js/screens/tutorial-art.js': '244242327737c609',
  'js/screens/tutorial.js': '0fb27fe587f6c035',
  'js/session.js': '4626847d910f52c7',
  'js/settings.js': '7740f3725c75ee1b',
  'js/sound.js': 'b19c1c171c051e95',
  'js/trainer-view.js': '1881a846af545a46',
  'js/ui.js': 'c826bc6c2e41ee1d',
  'js/verdict.js': '1c7508d8a67c3712',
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
