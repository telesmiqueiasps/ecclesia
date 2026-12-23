// Service Worker mínimo na Fase 1 (cache offline completo na Fase 5).
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});
