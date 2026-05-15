const CACHE_NAME = 'nexus-v1';
const ASSETS = [
    '/',
    '/index.html',
    '/app.js',
    '/styles.css',
    '/analytics.html',
    '/analytics.js',
    '/budget.html',
    '/budget.js',
    '/settings.html',
    '/settings.js',
    '/premium.html',
    '/premium.js',
    '/guide.html',
    '/calendar.html',
    '/calendar.js'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
        .then(cache => cache.addAll(ASSETS))
    );
});

self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
        .then(response => response || fetch(event.request))
    );
});
