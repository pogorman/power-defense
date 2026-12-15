/*
 * O.G. Tower Defense — the app shell's service worker (v1.20.0, the pocket front).
 *
 * This file is a TEMPLATE. vite.config.standalone.ts fills in the two
 * tokens below at build time and emits the result as dist-web/sw.js; the
 * Power Apps build never ships it (that host owns its own caching).
 *
 * What it buys: once the public build has loaded one time, the whole game
 * is on the device — it opens with no signal, from the home screen, like
 * any installed app. Nothing here talks to a server that isn't the origin
 * the game was served from, and nothing is cached but the game's own files.
 *
 * Two rules, by request type:
 *   - The page itself (a navigation): NETWORK FIRST, three-second patience,
 *     cache as the fallback. A new release is picked up the moment there is
 *     signal; a dead zone still opens the last one.
 *   - Everything else (hashed JS/CSS, icons, manifest): CACHE FIRST. Vite
 *     names those files by content hash, so a cached copy is never stale.
 */
const VERSION = '7c518c29cca0';
const PRECACHE = [
  "./",
  "./assets/index-BfBxgGKS.css",
  "./assets/index-y5rSVTuU.js",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-48.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png",
  "./manifest.webmanifest"
];
const PREFIX = 'power-defense-';
const CACHE = `${PREFIX}${VERSION}`;
const SHELL = new URL('./', self.location.href).href;
const NAVIGATION_PATIENCE_MS = 3000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

const fromNetworkThenCache = async (request) => {
  const cache = await caches.open(CACHE);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NAVIGATION_PATIENCE_MS);
  try {
    const response = await fetch(request, { signal: controller.signal });
    if (response.ok) await cache.put(SHELL, response.clone());
    return response;
  } catch {
    const cached = await cache.match(SHELL);
    if (cached) return cached;
    throw new Error('offline and the shell was never cached');
  } finally {
    clearTimeout(timer);
  }
};

const fromCacheThenNetwork = async (request) => {
  const cache = await caches.open(CACHE);
  // ignoreVary: these are static files — one URL, one body. Without it a
  // host's `Vary` header can make the page's own <script> request miss the
  // copy that install put in the cache, and the game fails offline.
  const cached = await cache.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    request.mode === 'navigate' ? fromNetworkThenCache(request) : fromCacheThenNetwork(request),
  );
});
