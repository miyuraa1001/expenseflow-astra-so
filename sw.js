/**
 * sw.js — ExpenseFlow PWA Service Worker
 * Memungkinkan instalasi aplikasi (Desktop & Mobile) serta akses cepat offline untuk App Shell.
 */

const CACHE_NAME = 'expenseflow-pwa-v2.26';
const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json?v=4',
  './css/tailwind.min.css',
  './css/style.css',
  './js/data/coa-data.js',
  './js/modules/storage.js',
  './js/modules/utils.js',
  './js/modules/auth.js',
  './js/modules/settings.js',
  './js/modules/modals.js',
  './js/modules/api.js',
  './js/modules/coa.js',
  './js/modules/contribute.js',
  './js/modules/reference.js',
  './js/modules/notes.js',
  './js/modules/dashboard.js',
  './js/modules/search.js',
  './js/modules/hero-scene.js',
  './js/modules/pwa.js',
  './js/app.js',
  './assets/hero-3d/hero-3d-stage.webp',
  './assets/hero-3d/hero-3d-card-700.webp',
  './assets/hero-3d/hero-3d-bookmark.webp',
  './assets/hero-3d/hero-3d-calendar.webp',
  './assets/hero-3d/hero-3d-folder.webp',
  './assets/icons/pwa-icon-48.png?v=4',
  './assets/icons/pwa-icon-128.png?v=4',
  './assets/icons/pwa-icon-192.png?v=4',
  './assets/icons/pwa-icon-256.png?v=4',
  './assets/icons/pwa-icon-512.png?v=4',
  './assets/icons/pwa-icon-maskable-512.png?v=4',
  './assets/icons/apple-touch-icon.png?v=4',
  './assets/icons/app-logo.png',
  './assets/icons/favicon-64.png?v=4',
  './assets/icons/favicon-32.png?v=4'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .catch((err) => console.warn('SW install precache warning:', err))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Jangan pernah cache endpoint API autentikasi/proxy atau Google Sheets/Apps Script
  if (
    url.pathname.startsWith('/api/') ||
    url.hostname.includes('docs.google.com') ||
    url.hostname.includes('script.google.com') ||
    url.hostname.includes('googleusercontent.com')
  ) {
    return;
  }

  // Hanya cache asset same-origin (HTML, CSS, JS, icons)
  if (url.origin !== self.location.origin) {
    return;
  }

  // Asset gambar/ikon: Cache-first dengan fallback network
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // App Shell (HTML, CSS, JS): Network-first agar update selalu fresh, fallback cache saat offline
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
