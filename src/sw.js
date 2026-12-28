// Offline support. The build (vite.config.ts) puts CACHE and FILES above this and writes it to dist/sw.js.
// Network first, so that a deploy shows up on the next load; the saved copy is only for when that fails.

const TIMEOUT_MS = 3000;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // `reload` goes past the HTTP cache, which may still hold the previous build's page.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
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
  event.respondWith(respond(request, url));
});

async function respond(request, url) {
  const cache = await caches.open(CACHE);
  const page = request.mode === 'navigate';
  const saved = () => cache.match(page ? 'index.html' : request, { ignoreSearch: true, ignoreVary: true });
  // Assets have a hash of their content in the name, so a saved one is never out of date.
  if (url.pathname.includes('/assets/')) return (await saved()) ?? fetch(request);
  try {
    // `no-cache` asks the server, instead of trusting the 10 minutes that GitHub Pages allows.
    const response = await fetch(request.url, { cache: 'no-cache', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.ok) return response;
    return (await saved()) ?? response;
  } catch (error) {
    const copy = await saved();
    if (copy) return copy;
    throw error;
  }
}
