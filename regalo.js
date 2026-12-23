// Regalo de cumpleaños: la rosa de 24 pétalos.
// Cada toque abre un pétalo y muestra una razón; con el último la rosa florece y aparece la carta.
import { abrirSobre, chispas, chispasEn, reducido } from "./movimiento.js";

const clave = (id) => `np-regalo-${id}`;
const progreso = (id) => { try { return Number(localStorage.getItem(clave(id)) || 0); } catch (_) { return 0; } };
const guardar = (id, n) => { try { localStorage.setItem(clave(id), String(n)); } catch (_) {} };

export async function buscarRegalo(ctx) {
  const { data } = await ctx.sb.from("regalos").select("*").eq("para", ctx.yo.id).order("creado", { ascending: false }).limit(1);
  return data?.[0] || null;
}
export async function regaloQueArme(ctx) {
  const { data } = await ctx.sb.from("regalos").select("*").eq("de", ctx.yo.id).order("creado", { ascending: false }).limit(1);
  return data?.[0] || null;
}

function petalo(i, total) {
  // 3 anillos de 8: afuera los más grandes
  const anillo = Math.floor(i / 8), k = i % 8;
  const ang = k * 45 + anillo * 22.5;
  const R = [70, 50, 30][anillo], L = [64, 52, 40][anillo], A = [44, 36, 28][anillo];
  const tonos = [["#ff6f8f", "#e8335d"], ["#ff5c84", "#d81f4e"], ["#f24876", "#bd1443"]][anillo];
  return { i, ang, R, L, A, tonos, anillo };
}

export function abrirRegalo(ctx, regalo, { vistaPrevia = false } = {}) {
  const c = regalo.contenido || {};
  const razones = (c.razones || []).slice(0, 24);
  const total = razones.length || 24;
  let abiertos = vistaPrevia ? 0 : Math.min(progreso(regalo.id), total);
  if (!vistaPrevia) ctx.sb.rpc("regalo_visto", { p_id: regalo.id }).then(() => {}, () => {});

  const pets = Array.from({ length: total }, (_, i) => petalo(i, total));
  const petSVG = pets.map((p) => `<g class="rg-pet ${p.i < abiertos ? "abierto" : ""}" data-i="${p.i}" style="--ang:${p.ang}deg;--R:${p.R}px;--d:${(p.i % 8) * 40}ms">
      <path d="M0 0 C ${-p.A / 2} ${-p.L * .35} ${-p.A / 2} ${-p.L * .85} 0 ${-p.L} C ${p.A / 2} ${-p.L * .85} ${p.A / 2} ${-p.L * .35} 0 0Z" fill="url(#rpg${p.anillo})" stroke="#141414" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M0 ${-p.L * .2} C ${-p.A / 6} ${-p.L * .45} ${-p.A / 6} ${-p.L * .7} 0 ${-p.L * .82}" stroke="rgba(255,255,255,.45)" stroke-width="2" fill="none" stroke-linecap="round"/></g>`).reverse().join("");

  const el = ctx.h(`<div class="regalo">
    <button class="rg-x" aria-label="Cerrar">✕</button>
    <div class="rg-titulo"><small>23 de diciembre</small><h2>Feliz cumpleaños, mi rosa</h2></div>
    <div class="rg-escena">
      <svg class="rg-rosa" viewBox="-110 -110 220 260" aria-label="Rosa de 24 pétalos">
        <defs>${[0, 1, 2].map((a) => `<linearGradient id="rpg${a}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${pets.find((p) => p.anillo === a)?.tonos[1] || "#d81f4e"}"/><stop offset="1" stop-color="${pets.find((p) => p.anillo === a)?.tonos[0] || "#ff5c84"}"/></linearGradient>`).join("")}</defs>
        <path class="rg-tallo" d="M0 30 C -6 70 6 100 0 148" stroke="#3fb34f" stroke-width="7" fill="none" stroke-linecap="round"/>
        <path d="M0 92 C -22 76 -40 86 -34 98 C -20 102 -8 98 0 92z" fill="#3fb34f" stroke="#141414" stroke-width="2"/>
        <path d="M0 112 C 22 96 40 106 34 118 C 20 122 8 118 0 112z" fill="#5ccc63" stroke="#141414" stroke-width="2"/>
        <g class="rg-petalos">${petSVG}</g>
        <circle class="rg-centro" r="17" fill="#c2123f" stroke="#141414" stroke-width="2.4"/>
        <path class="rg-espiral" d="M-6 -2 C -6 -10 8 -10 8 0 C 8 8 -4 10 -8 4" stroke="#7a0a26" stroke-width="2" fill="none" stroke-linecap="round"/>
      </svg>
    </div>
    <p class="rg-ayuda"></p>
    <div class="rg-tarjeta" hidden><small class="rg-num"></small><p class="rg-texto"></p><button class="rg-seguir">Seguir 🌹</button></div>
    <div class="rg-final" hidden>
      <button class="boton rg-carta">💌 Abrir tu carta</button>
      <button class="g-link rg-releer">📖 Volver a leer los 24 pétalos</button>
      ${c.youtube ? `<div class="rg-musica"><button class="boton rg-play">🎵 ${ctx.esc(c.tema || "Escuchar tu canción")}</button></div>` : ""}
    </div>
  </div>`);
  document.body.append(el);
  ctx.vibrar?.([60, 80, 60]);

  const ayuda = el.querySelector(".rg-ayuda"), tarjeta = el.querySelector(".rg-tarjeta"), fin = el.querySelector(".rg-final");
  const pintarAyuda = () => {
    const faltan = total - abiertos;
    ayuda.textContent = abiertos === 0 ? `Tocá la rosa: tiene ${total} pétalos, uno por cada año 🌹` : faltan ? `Faltan ${faltan} ${faltan === 1 ? "pétalo" : "pétalos"}` : "";
  };
  const florecer = (animar) => {
    el.classList.add("florecida");
    fin.hidden = false; ayuda.textContent = "";
    if (animar && !reducido()) {
      setTimeout(() => chispasEn(el.querySelector(".rg-escena"), "petalos"), 300);
      setTimeout(() => chispas(innerWidth * .25, innerHeight * .3, "corazones"), 700);
      setTimeout(() => chispas(innerWidth * .75, innerHeight * .35, "corazones"), 900);
      ctx.lluvia?.(["🌹", "💋", "✨", "🌸"], 40);
    }
  };
  pintarAyuda();
  if (abiertos >= total) florecer(false);

  const mostrar = (i) => {
    tarjeta.querySelector(".rg-num").textContent = `${i + 1} de ${total}`;
    tarjeta.querySelector(".rg-texto").textContent = razones[i] || "";
    tarjeta.hidden = false; tarjeta.classList.remove("entra"); void tarjeta.offsetWidth; tarjeta.classList.add("entra");
  };
  el.querySelector(".rg-rosa").addEventListener("click", () => {
    if (!tarjeta.hidden || abiertos >= total) return;
    const p = el.querySelector(`.rg-pet[data-i="${abiertos}"]`);
    p?.classList.add("abierto");
    ctx.vibrar?.(18);
    const r = p?.getBoundingClientRect();
    if (r) chispas(r.left + r.width / 2, r.top + r.height / 2, "tinta");
    mostrar(abiertos);
    abiertos++;
    if (!vistaPrevia) guardar(regalo.id, abiertos);
    pintarAyuda();
  });
  el.querySelector(".rg-seguir").onclick = () => {
    tarjeta.hidden = true;
    if (abiertos >= total && !el.classList.contains("florecida")) florecer(true);
  };
  el.querySelector(".rg-carta").onclick = () => abrirSobre({ texto: c.carta || "", foto: null, de: ctx.nombreDe(regalo.de), fecha: "tu cumpleaños número 24", esc: ctx.esc });
  // la canción suena acá adentro, sin cuenta y sin salir de la app
  el.querySelector(".rg-play")?.addEventListener("click", () => {
    const m = el.querySelector(".rg-musica");
    m.innerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(c.youtube)}?autoplay=1&playsinline=1&rel=0" title="Tu canción" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    el.classList.add("sonando");
    setTimeout(() => m.scrollIntoView({ behavior: "smooth", block: "nearest" }), 80);
  });
  el.querySelector(".rg-releer").onclick = () => {
    const h = ctx.hoja(`<h3>🌹 Tus 24 pétalos</h3><ol class="rg-lista">${razones.map((r) => `<li>${ctx.esc(r)}</li>`).join("")}</ol>`);
    h.querySelector(".hoja-cont")?.classList.add("rg-hoja");
  };
  el.querySelector(".rg-x").onclick = () => el.remove();
  return el;
}
