const cacheName = 'mansion-master-v7';
const files = [
  '/', '/styles.css', '/arcade.css', '/battle.css', '/app.js', '/arcade.js', '/battle.js', '/icons.js', '/game.js', '/config.js', '/questions.json',
  '/manifest.webmanifest', '/assets/mansion.webp', '/assets/battle-arena.webp', '/assets/battle-dragon.webp', '/assets/battle-frost.webp', '/assets/rush-arena.webp', '/assets/mansion-garden.webp',
  '/assets/mansion-sky.webp', '/assets/mansion-master.webp', '/assets/slot-arena.webp', '/assets/icon-192.png',
  '/assets/icon-512.png', '/assets/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(key => key.startsWith('mansion-master-') && key !== cacheName).map(key => caches.delete(key)))
  ).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const key = event.request.mode === 'navigate' ? '/' : url.pathname;
  if (!files.includes(key)) return;
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(cacheName).then(cache => cache.put(key, copy)));
    }
    return response;
  }).catch(async () => (await caches.match(key)) || Response.error()));
});
