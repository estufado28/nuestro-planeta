const VERSION = "np-v41";
const BASE = ["./", "index.html", "styles.css", "app.js", "temas.js", "horoscopo.js", "logros.js", "efectos.js", "editor.js", "giphy.js", "juegos.js", "musica.js", "gadgets.js", "movimiento.js", "cielo.js", "zoom.js", "regalo.js", "enlaces.js", "tele.js", "nosotros.js", "iconos.js", "llamada.js", "anio.js", "sprites/anio/valija.webp", "sprites/anio/carpa.webp", "sprites/anio/telescopio.webp", "sprites/anio/olla.webp", "sprites/anio/juegos.webp", "sprites/anio/paraguas.webp", "sprites/anio/farol.webp", "sprites/anio/juntos.webp", "sprites/anio/sol.webp", "voz.js", "voz/filtros.js", "voz/gtcrn-worklet.js", "voz/rnnoise-worklet.js", "voz/gtcrn.wasm", "voz/rnnoise_simd.wasm", "resumen.js", "guardado.js", "config.js", "supabase.js", "manifest.webmanifest", "icons/icon-192.png", "sprites/rosa-pide.webp", "sprites/rosa-abraza.webp", "sprites/panda-pide.webp", "sprites/panda-abraza.webp", "icons/avisos/rosa-pide.png", "icons/avisos/rosa-abraza.png", "icons/avisos/panda-pide.png", "icons/avisos/panda-abraza.png", "icons/avisos/rosa-pide-grande.jpg", "icons/avisos/panda-pide-grande.jpg", "icons/ui/beso.webp", "icons/ui/buscar.webp", "icons/ui/camara.webp", "icons/ui/campana.webp", "icons/ui/capsula.webp", "icons/ui/cielo.webp", "icons/ui/clip.webp", "icons/ui/cuenta.webp", "icons/ui/dados.webp", "icons/ui/destacados.webp", "icons/ui/dibujo.webp", "icons/ui/encuesta.webp", "icons/ui/enviar.webp", "icons/ui/galeria.webp", "icons/ui/horoscopo.webp", "icons/ui/juegos.webp", "icons/ui/latido.webp", "icons/ui/listas.webp", "icons/ui/manual.webp", "icons/ui/mensaje.webp", "icons/ui/microfono.webp", "icons/ui/movimiento.webp", "icons/ui/musica.webp", "icons/ui/panda.webp", "icons/ui/pregunta.webp", "icons/ui/regalo.webp", "icons/ui/salir.webp", "icons/ui/tele.webp", "icons/ui/tema.webp", "icons/ui/vale.webp", "sprites/planeta.webp", "sprites/rosa-0.webp", "sprites/rosa-1.webp", "sprites/rosa-2.webp", "sprites/panda.webp"];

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
    // la llamada suena como llamada: vibra largo, se queda en pantalla y trae el botón de atender
    if (d.llamada) return self.registration.showNotification(d.titulo, { body: d.cuerpo, icon: d.icono, badge: "icons/badge.png", tag: "llamada", renotify: true, requireInteraction: !!d.suena,
      vibrate: d.suena ? [700, 300, 700, 300, 700, 300, 700, 300, 700] : [80, 40, 80], ...(d.suena ? { actions: [{ action: "atender", title: "Atender" }] } : {}), data: { llamada: d.llamada, suena: d.suena } });
    await self.registration.showNotification(d.titulo || "Nuestro planeta", {
      body: d.cuerpo || "",
      icon: d.icono || "icons/icon-192.png",
      badge: "icons/badge.png",
      ...(d.imagen ? { image: d.imagen } : {}),
      ...(d.abrazo === "pide" ? { actions: [{ action: "abrazar", title: "Dar un abrazo" }] } : {}),
      tag: d.abrazo ? "abrazo" : d.latido ? "latido" : "chat",
      renotify: true,
      vibrate: d.abrazo ? [60, 80, 60, 80, 420] : d.latido ? [140, 110, 140] : [80, 40, 80],
      data: { id: d.id, abrazo: d.abrazo },
    });
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const dar = e.action === "abrazar" && e.notification.data?.id;
    const atender = e.notification.data?.suena && e.notification.data.llamada;
    if (atender) { const si = e.action === "atender"; for (const c of abiertas) if ("focus" in c) { c.postMessage({ atender: si ? atender : "ver" }); return c.focus(); } return self.clients.openWindow(si ? `./?atender=${encodeURIComponent(atender)}` : "./"); }
    for (const c of abiertas) { if ("focus" in c) { if (dar) c.postMessage({ abrazar: dar }); return c.focus(); } }
    return self.clients.openWindow(dar ? `./?abrazar=${encodeURIComponent(dar)}` : "./");
  })());
});
