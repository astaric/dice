// Offline support. The build (vite.config.ts) puts CACHE and FILES above this and writes it to dist/sw.js.
// The app opens from the saved copy. A new build is downloaded beside it, into a cache of its own, and takes over
// when the player asks for it (src/update.ts) or the next time the app is started afresh.

self.addEventListener('install', (event) => {
  // `reload` goes past the HTTP cache, which may still hold the previous build's page.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
});

self.addEventListener('message', (event) => {
  if (event.data === 'activate') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith('dice-') && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(respond(request));
});

// Everything comes from the one cache, so a page never mixes files of two builds.
async function respond(request) {
  const cache = await caches.open(CACHE);
  const key = request.mode === 'navigate' ? 'index.html' : request;
  return (await cache.match(key, { ignoreSearch: true, ignoreVary: true })) ?? fetch(request);
}
