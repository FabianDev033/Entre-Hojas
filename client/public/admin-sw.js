// Service worker del panel (scope /admin). No guarda nada en caché: las órdenes
// y el resto de los datos siempre vienen de la API. Existe para que el panel se
// pueda instalar como app y para recibir las notificaciones push.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Sin handler de "fetch" a propósito: todos los pedidos van a la red como si no
// hubiera service worker (Chrome ya no lo exige para instalar).

// La API manda { title, body, url, tag }. Se muestra siempre, aunque el panel
// esté abierto: los navegadores penalizan un push que no muestra nada.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Entre Hojas";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/pwa/icon-192.png",
      badge: "/pwa/badge-96.png",
      tag: data.tag,
      // Con el mismo tag reemplaza al anterior, pero vuelve a sonar y vibrar.
      renotify: Boolean(data.tag),
      data: { url: data.url || "/admin/ordenes" },
    }),
  );
});

// Al tocar el aviso: si el panel ya está abierto lo trae al frente, si no lo abre.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/admin/ordenes", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const panel = windows.find((client) => new URL(client.url).pathname.startsWith("/admin"));
      if (panel) {
        await panel.focus();
        if (panel.url !== url && "navigate" in panel) await panel.navigate(url).catch(() => {});
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});
