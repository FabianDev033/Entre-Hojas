// Service worker del panel (scope /admin). No guarda nada en caché: las órdenes
// y el resto de los datos siempre vienen de la API. Existe para que el panel se
// pueda instalar como app y, más adelante, para recibir notificaciones push.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Sin handler de "fetch" a propósito: todos los pedidos van a la red como si no
// hubiera service worker (Chrome ya no lo exige para instalar).
