// Minimal service worker so the page counts as an installable app.
// It caches nothing, so updates to the page are picked up immediately.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => { /* pass through to the network */ });
