const CACHE_NAME = 'nexus-v2';
const ASSETS = [
    '/',
    '/index.html',
    '/app.js',
    '/presence.js',
    '/admin.html',
    '/admin.js',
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
