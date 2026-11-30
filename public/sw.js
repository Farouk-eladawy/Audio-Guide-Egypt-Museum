const CACHE_NAME = 'egypt-guide-v3';

function bookingLink(url) {
  return url.searchParams.has('PY/ticketId') || url.searchParams.has('GM/ticketId') || url.searchParams.has('ticketId');
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(Promise.resolve());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.map((name) => {
      if (name.startsWith('egypt-guide-') && name !== CACHE_NAME) return caches.delete(name);
    }));
    await self.clients.claim();
    const windows = await self.clients.matchAll({ type: 'window' });
    await Promise.all(windows.map((client) => {
      const current = new URL(client.url);
      if (current.searchParams.has('PY/ticketId') && !current.pathname.startsWith('/pyramids/')) {
        return client.navigate(client.url);
      }
    }));
  })());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.method !== 'GET') return;

  if (bookingLink(url)) {
    event.respondWith(fetch(event.request.url, { redirect: 'manual', cache: 'no-store' }));
    return;
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request.url, { redirect: 'manual', cache: 'no-store' })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }
});
