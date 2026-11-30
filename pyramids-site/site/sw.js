// Serves cached files when the network is not available. Files are saved by the "Download for offline use" button.
const CACHE = 'fts-giza-offline-v1';
const nc = (r) => { try { return new Request(r, { cache: 'no-cache' }); } catch (e) { return r; } };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const response = await fetch(e.request.url, { redirect: 'manual', cache: 'no-store' });
        if (response && (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400) || response.ok)) return response;
      } catch (err) { /* offline */ }
      const saved = await caches.open(CACHE);
      const page = await saved.match(self.registration.scope, { ignoreSearch: true }) || await saved.match(self.registration.scope + 'index.html');
      if (page) return page;
      return fetch(e.request);
    })());
    return;
  }
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(e.request, { ignoreSearch: true, ignoreVary: true });
      // Code and data files: try the network first so updates show up; fall back to the saved copy offline. Audio stays cache-first.
      if (hit && !/\.(mp3|wav|m4a)(\?|$)/i.test(e.request.url) && !e.request.headers.get('range')) {
        try { const fresh = await fetch(nc(e.request)); if (fresh && fresh.ok) { c.put(e.request, fresh.clone()).catch(() => {}); return fresh; } } catch (err) { /* offline */ }
        return hit;
      }
      if (hit) {
        // Audio needs range support: serve a slice from the cached full response.
        const range = e.request.headers.get('range');
        if (range && hit.status === 200) {
          const m = /bytes=(\d+)-(\d*)/.exec(range);
          if (m) {
            const buf = await hit.clone().arrayBuffer(); const s = +m[1]; const en = m[2] ? +m[2] : buf.byteLength - 1;
            return new Response(buf.slice(s, en + 1), { status: 206, headers: { 'Content-Type': hit.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': 'bytes ' + s + '-' + en + '/' + buf.byteLength, 'Content-Length': String(en - s + 1), 'Accept-Ranges': 'bytes' } });
          }
        }
        return hit;
      }
      try { return await fetch(e.request); } catch (err) {
        if (e.request.mode === 'navigate') { const idx = await c.match(self.registration.scope, { ignoreSearch: true }) || await c.match(self.registration.scope + 'index.html'); if (idx) return idx; }
        throw err;
      }
    })
  );
});
