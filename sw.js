// Réseau d'abord, cache en secours : l'app reste utilisable hors ligne
// et se met à jour dès qu'il y a du réseau.
const CACHE = 'suivi-volley-v2';
const FICHIERS = ['./', 'index.html', 'style.css', 'app.js', 'vendor/supabase.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys().then((cles) => Promise.all(cles.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (ev) => {
  // Seuls les fichiers de l'app passent par le cache, jamais les échanges avec la base.
  if (ev.request.method !== 'GET' || new URL(ev.request.url).origin !== self.location.origin) return;
  ev.respondWith(
    fetch(ev.request).then((rep) => {
      const copie = rep.clone();
      caches.open(CACHE).then((c) => c.put(ev.request, copie));
      return rep;
    }).catch(() => caches.match(ev.request, { ignoreSearch: true }))
  );
});
