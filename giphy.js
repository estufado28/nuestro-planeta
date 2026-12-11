// GIFs y stickers animados de GIPHY (los mismos que usa TikTok)
import { GIPHY_KEY } from "./config.js";

export const hayGiphy = () => !!GIPHY_KEY;

// tipo: "stickers" | "gifs"; q vacío = tendencias
export async function buscarGiphy(tipo, q = "", offset = 0) {
  if (!GIPHY_KEY) return [];
  const base = `https://api.giphy.com/v1/${tipo}/${q ? "search" : "trending"}`;
  const p = new URLSearchParams({ api_key: GIPHY_KEY, limit: "24", offset: String(offset), rating: "pg-13", bundle: "messaging_non_clips" });
  if (q) { p.set("q", q); p.set("lang", "es"); }
  const r = await fetch(`${base}?${p}`);
  if (!r.ok) throw new Error("giphy " + r.status);
  const { data } = await r.json();
  return (data || []).map((g) => {
    const fw = g.images?.fixed_width || {}, ch = g.images?.fixed_width_small || fw;
    return {
      id: g.id,
      prev: ch.webp || ch.url,
      url: fw.webp || fw.url,
      w: Number(fw.width) || 200,
      h: Number(fw.height) || 200,
      titulo: g.title || "GIF",
    };
  }).filter((g) => g.url);
}

// Panel de búsqueda reutilizable (chat y editor de fotos). alElegir(gif, tipo)
export function panelGiphy(contenedor, alElegir, h, esc) {
  if (!GIPHY_KEY) {
    contenedor.append(h(`<p class="sub" style="text-align:left;margin:6px 4px">Los GIFs y stickers animados se activan cuando Nico cargue la clave de GIPHY. 🙂</p>`));
    return;
  }
  let tipo = "stickers", q = "", timer = null, pidiendo = 0;
  const el = h(`<div class="giphy">
    <div class="g-tipos"><button data-t="stickers" class="activo">Stickers</button><button data-t="gifs">GIFs</button></div>
    <input class="campo g-buscar" type="search" placeholder="Buscar: besos, panda, comida…" aria-label="Buscar GIFs">
    <div class="g-res"></div>
    <div class="g-firma">Powered by GIPHY</div>
  </div>`);
  contenedor.append(el);
  const res = el.querySelector(".g-res");
  const cargar = async () => {
    const n = ++pidiendo;
    res.innerHTML = `<p class="sub" style="grid-column:1/-1">Buscando…</p>`;
    try {
      const lista = await buscarGiphy(tipo, q);
      if (n !== pidiendo) return;
      res.innerHTML = "";
      if (!lista.length) { res.innerHTML = `<p class="sub" style="grid-column:1/-1">No encontré nada con eso 😕</p>`; return; }
      lista.forEach((g) => {
        const b = h(`<button class="g-item ${tipo}" aria-label="${esc(g.titulo)}"><img src="${esc(g.prev)}" alt="" loading="lazy"></button>`);
        b.onclick = () => alElegir(g, tipo);
        res.append(b);
      });
    } catch (_) {
      if (n === pidiendo) res.innerHTML = `<p class="sub" style="grid-column:1/-1">No se pudo cargar GIPHY. Probá de nuevo.</p>`;
    }
  };
  el.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => {
    tipo = b.dataset.t;
    el.querySelectorAll("[data-t]").forEach((x) => x.classList.toggle("activo", x === b));
    cargar();
  });
  el.querySelector(".g-buscar").addEventListener("input", (e) => {
    clearTimeout(timer);
    timer = setTimeout(() => { q = e.target.value.trim(); cargar(); }, 450);
  });
  cargar();
}
