// Service worker scaffolding — registered but does nothing yet.
// Future commits will add caching strategies for the app shell and API
// responses. Right now it exists so the app is technically a PWA and a
// worker is registered for future use.

self.addEventListener('install', () => {
  // Don't skipWaiting — let users finish what they're doing.
  // Future commits may revisit this when offline caching ships.
});

self.addEventListener('activate', (event) => {
  // Take control of any open pages immediately on first install.
  event.waitUntil(self.clients.claim());
});

// No fetch handler yet — requests pass through to the network unchanged.
