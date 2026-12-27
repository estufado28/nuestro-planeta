// Guardado que aguanta que cierren la app de golpe.
// localStorage tarda varios segundos en llegar al disco y se pierde si el celular mata la app; IndexedDB no.
const CLAVES = ["np-borrador", "np-pendientes"];
let base = null;
const abrir = () => base ||= new Promise((ok, no) => {
  const q = indexedDB.open("np-guardado", 1);
  q.onupgradeneeded = () => q.result.createObjectStore("k");
  q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error);
});
export function guardar(clave, valor) {
  try { valor ? localStorage.setItem(clave, valor) : localStorage.removeItem(clave); } catch (_) {}
  return abrir().then((d) => new Promise((ok) => { const t = d.transaction("k", "readwrite"); t.objectStore("k").put(valor || "", clave); t.oncomplete = t.onerror = t.onabort = ok; })).catch(() => {});
}
// al abrir: lo que quedó en IndexedDB es lo último que se escribió de verdad
export async function recuperar() {
  const leer = (async () => {
    const d = await abrir();
    await Promise.all(CLAVES.map((c) => new Promise((ok) => {
      const q = d.transaction("k").objectStore("k").get(c);
      q.onsuccess = () => { try { if (q.result === "") localStorage.removeItem(c); else if (q.result !== undefined) localStorage.setItem(c, q.result); } catch (_) {} ok(); };
      q.onerror = ok;
    })));
  })().catch(() => {});
  await Promise.race([leer, new Promise((ok) => setTimeout(ok, 1500))]);
}
