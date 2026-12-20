/* BoteSplit · Service Worker. The server replaces the VERSION marker with a content hash and SHELL with the list of app files (automatic versioning). */
const VERSION = '__BUILD__';
const CACHE = `botesplit-${VERSION}`;
const VENDOR = 'bs-vendor-v1';
const SHELL = ['/']; // replaced by the server with the generated list of app files

// Atomic install: either the WHOLE app of this version is cached or nothing is (never mixed versions).
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('botesplit-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });

// UI: cache first (instant start, works offline). Data (/api, /auth, /mcp) never goes through the SW cache; offline data lives in IndexedDB.
// /vendor (OCR engine and language models, several MB): cached on first use, kept across app versions.
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /^\/(api|auth|mcp|oauth|healthz|\.well-known)\b/.test(u.pathname)) return;
  if (u.pathname.startsWith('/vendor/')) { e.respondWith(caches.open(VENDOR).then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }))); return; }
  e.respondWith((async () => {
    const hit = await caches.match(e.request.mode === 'navigate' ? '/' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request).catch(() => (e.request.mode === 'navigate' ? caches.match('/') : Response.error()));
  })());
});

// Background Sync (Chrome/Android): tells open windows to flush the queue.
self.addEventListener('sync', (e) => { if (e.tag === 'botesplit-sync') e.waitUntil(self.clients.matchAll({ includeUncontrolled: true }).then((cs) => cs.forEach((c) => c.postMessage('flush')))); });

self.addEventListener('push', (e) => {
  let d; try { d = e.data.json(); } catch { d = { title: 'BoteSplit', body: e.data?.text() || '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'BoteSplit', { body: d.body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: typeof d.url === 'string' && d.url.startsWith('/') ? d.url : '/' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const url = e.notification.data?.url || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => { for (const c of cs) if ('focus' in c) { c.navigate(url); return c.focus(); } return self.clients.openWindow(url); }));
});
