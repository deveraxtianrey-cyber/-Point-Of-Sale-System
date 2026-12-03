// sw.js — Offline-first Service Worker for POS PWA
const CACHE_NAME = 'pos-pwa-v3';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './billing.html',
  './add_item.html',
  './dashboard.html',
  './settings.html',
  './receipt.html',
  './day_end.html',
  './billing.css',
  './add_item.css',
  './dashboard.css',
  './settings.css',
  './receipt.css',
  './db.js',
  './auth.js',
  './billing.js',
  './script.js',
  './dashboard.js',
  './settings.js',
  './pwa.js',
  './vendor/jquery-3.6.0.min.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './navImg/logo.png',
  './navImg/billing.png',
  './navImg/stock.png',
  './navImg/dashboard.png',
  './navImg/settings.png',
  './navImg/test.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first for static vendor/images/icons
  if (
    url.pathname.includes('/navImg/') ||
    url.pathname.includes('/icons/') ||
    url.pathname.includes('/vendor/')
  ) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return resp;
        });
      })
    );
    return;
  }

  // Network-first with offline cache fallback for app pages, styles, and scripts
  event.respondWith(
    fetch(req)
      .then((resp) => {
        if (resp && resp.ok) {
          const copy = resp.clone();
          const cacheKey = url.origin + url.pathname;
          caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
        }
        return resp;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return caches.match('./billing.html');
          }
          return Response.error();
        })
      )
  );
});
