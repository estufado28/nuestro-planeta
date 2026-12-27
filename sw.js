const VERSION = "np-v34";
const BASE = ["./", "index.html", "styles.css", "app.js", "temas.js", "horoscopo.js", "logros.js", "efectos.js", "editor.js", "giphy.js", "juegos.js", "musica.js", "gadgets.js", "movimiento.js", "cielo.js", "zoom.js", "regalo.js", "enlaces.js", "tele.js", "nosotros.js", "config.js", "supabase.js", "manifest.webmanifest", "icons/icon-192.png", "sprites/planeta.webp", "sprites/rosa-0.webp", "sprites/rosa-1.webp", "sprites/rosa-2.webp", "sprites/panda.webp"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Primero la red (para tener siempre la última versión), si no hay conexión usa lo guardado
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then((r) => {
      const copia = r.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copia));
      return r;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match("index.html")))
  );
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch (_) { d = { titulo: "Nuevo mensaje", cuerpo: "" }; }
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (abiertas.some((c) => c.visibilityState === "visible")) return; // ya está mirando el chat
    await self.registration.showNotification(d.titulo || "Nuestro planeta", {
      body: d.cuerpo || "",
      icon: d.icono || "icons/icon-192.png",
      badge: "icons/badge.png",
      tag: d.latido ? "latido" : "chat",
      renotify: true,
      vibrate: d.latido ? [140, 110, 140] : [80, 40, 80],
      data: { id: d.id },
    });
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of abiertas) { if ("focus" in c) return c.focus(); }
    return self.clients.openWindow("./");
  })());
});
