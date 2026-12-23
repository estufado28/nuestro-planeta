// Regalo de cumpleaños: la rosa de 24 pétalos.
// Cada toque abre un pétalo y muestra una razón; con el último la rosa florece y aparece la carta.
import { abrirSobre, chispas, chispasEn, reducido } from "./movimiento.js";

const clave = (id) => `np-regalo-${id}`;
const progreso = (id) => { try { return Number(localStorage.getItem(clave(id)) || 0); } catch (_) { return 0; } };
const guardar = (id, n) => { try { localStorage.setItem(clave(id), String(n)); } catch (_) {} };

// Caja de regalo dibujada en tres piezas: fondo, frente y tapa con moño
const TRAZO = 'stroke="#141414" stroke-width="4" stroke-linejoin="round"';
export const CAJA = {
  fondo: `<path d="M16 96 H284 V150 H16Z" fill="#7a0f2c" ${TRAZO}/>`,
  frente: `<path d="M16 112 H284 V232 Q284 238 278 238 H22 Q16 238 16 232Z" fill="#FF3D5E" ${TRAZO}/><path d="M16 112 H284 V126 H16Z" fill="rgba(0,0,0,.18)"/><path d="M128 112 H172 V238 H128Z" fill="#FFD23F" ${TRAZO}/><path d="M40 150 V214" stroke="rgba(255,255,255,.4)" stroke-width="6" stroke-linecap="round"/>`,
  tapa: `<rect x="4" y="74" width="292" height="42" rx="7" fill="#ff5c78" ${TRAZO}/><path d="M124 74 H176 V116 H124Z" fill="#FFD23F" ${TRAZO}/><path d="M20 88 H104" stroke="rgba(255,255,255,.45)" stroke-width="5" stroke-linecap="round"/><path d="M150 72 C 118 8 58 14 68 46 C 74 68 120 74 150 72Z" fill="#FFD23F" ${TRAZO}/><path d="M150 72 C 182 8 242 14 232 46 C 226 68 180 74 150 72Z" fill="#FFD23F" ${TRAZO}/><path d="M142 66 C 116 40 92 38 90 48 M158 66 C 184 40 208 38 210 48" fill="none" stroke="#c98a00" stroke-width="3" stroke-linecap="round"/><ellipse cx="150" cy="68" rx="17" ry="14" fill="#FFB700" ${TRAZO}/>`,
};

// La canción: se deja lista de antemano y arranca con el toque que abre la caja (los celulares no dejan sonar nada antes de un toque)
function reproductor(el, id) {
  const f = el.querySelector(".rg-mini iframe"), boton = el.querySelector(".rg-pausa"), mini = el.querySelector(".rg-mini");
  let suena = false, quiere = false, intentos = 0, reloj = null;
  const mandar = (o) => { try { f.contentWindow.postMessage(JSON.stringify({ id: "np", channel: "widget", ...o }), "https://www.youtube.com"); } catch (_) {} };
  const pedir = (func, args = []) => mandar({ event: "command", func, args });
  const pintar = () => { boton.textContent = suena ? "⏸" : "▶"; boton.setAttribute("aria-label", suena ? "Pausar la canción" : "Escuchar la canción"); };
  const oir = (e) => {
    if (!el.isConnected) return removeEventListener("message", oir);
    if (e.source !== f.contentWindow) return;
    let d; try { d = JSON.parse(e.data); } catch (_) { return; }
    const st = d.event === "onStateChange" ? d.info : d.info?.playerState;
    if (typeof st !== "number") return;
    suena = st === 1 || st === 3; pintar();
    if (st === 1) { clearInterval(reloj); mini.classList.remove("trabada", "frenada"); }
  };
  addEventListener("message", oir);
  f.addEventListener("load", () => mandar({ event: "listening" }));
  const tocar = () => {
    quiere = true; intentos = 0; clearInterval(reloj);
    const una = () => {
      if (!el.isConnected || !quiere) return clearInterval(reloj);
      mandar({ event: "listening" }); pedir("unMute"); pedir("playVideo");
      // si el celular la frena: primero late el botón; si tampoco arranca así, el video se agranda para tocarlo directamente
      if (++intentos > 9) { clearInterval(reloj); mini.classList.add(mini.classList.contains("frenada") ? "trabada" : "frenada"); }
    };
    una(); reloj = setInterval(una, 600);
  };
  boton.onclick = () => { if (suena) { quiere = false; clearInterval(reloj); pedir("pauseVideo"); suena = false; pintar(); } else tocar(); };
  pintar();
  return { tocar };
}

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

  const pets = Array.from({ length: total }, (_, i) => petalo(i, total));
  const petSVG = pets.map((p) => `<g class="rg-pet ${p.i < abiertos ? "abierto" : ""}" data-i="${p.i}" style="--ang:${p.ang}deg;--R:${p.R}px;--d:${(p.i % 8) * 40}ms">
      <path d="M0 0 C ${-p.A / 2} ${-p.L * .35} ${-p.A / 2} ${-p.L * .85} 0 ${-p.L} C ${p.A / 2} ${-p.L * .85} ${p.A / 2} ${-p.L * .35} 0 0Z" fill="url(#rpg${p.anillo})" stroke="#141414" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M0 ${-p.L * .2} C ${-p.A / 6} ${-p.L * .45} ${-p.A / 6} ${-p.L * .7} 0 ${-p.L * .82}" stroke="rgba(255,255,255,.45)" stroke-width="2" fill="none" stroke-linecap="round"/></g>`).reverse().join("");

  const el = ctx.h(`<div class="regalo">
    <button class="rg-x" aria-label="Cerrar">✕</button>
    ${c.youtube ? `<div class="rg-mini"><iframe src="https://www.youtube.com/embed/${encodeURIComponent(c.youtube)}?enablejsapi=1&playsinline=1&rel=0&controls=0&loop=1&playlist=${encodeURIComponent(c.youtube)}&origin=${encodeURIComponent(location.origin)}" title="Tu canción" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe><span>🎵 ${ctx.esc(c.tema || "Tu canción")}</span><button class="rg-pausa">▶</button></div>` : ""}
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
    <div class="rg-tarjeta" hidden><small class="rg-num"></small><p class="rg-texto"></p><small class="rg-sigue"></small></div>
    <div class="rg-final" hidden>
      <button class="boton rg-carta">🎁 Queda un regalo más</button>
      <button class="g-link rg-releer">📖 Volver a leer los 24 pétalos</button>
    </div>
    <button class="rg-intro" aria-label="Abrir el regalo">
      <span class="rg-de">${ctx.esc(ctx.nombreDe(regalo.de))} te dejó un regalo</span>
      <svg viewBox="-10 -10 320 260"><g>${CAJA.fondo}</g><g>${CAJA.frente}</g><g class="rg-tapa">${CAJA.tapa}</g></svg>
      <span class="rg-toca">Tocá la caja para abrirla</span>
    </button>
  </div>`);
  document.body.append(el);
  const musica = c.youtube ? reproductor(el, c.youtube) : null;
  const intro = el.querySelector(".rg-intro");
  intro.onclick = () => {
    if (el.classList.contains("abriendo")) return;
    musica?.tocar();
    if (!vistaPrevia) ctx.sb.rpc("regalo_visto", { p_id: regalo.id }).then(() => {}, () => {});
    ctx.vibrar?.([30, 60, 90]);
    el.classList.add("abriendo");
    const r = intro.querySelector("svg").getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * .4;
    setTimeout(() => { chispas(x, y, "petalos"); chispas(x, y, "corazones"); }, 260);
    setTimeout(() => { el.classList.add("empezado"); intro.remove(); }, reducido() ? 200 : 1250);
  };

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
  // un solo toque por pétalo, en cualquier parte: abre el siguiente y cambia la tarjeta
  let ultimo = 0;
  el.addEventListener("click", (e) => {
    if (!el.classList.contains("empezado") || el.classList.contains("florecida")) return;
    if (e.target.closest(".rg-x, .rg-mini, .rg-intro, .rg-final")) return;
    if (Date.now() - ultimo < 450) return; // que un doble toque no se saltee una razón
    ultimo = Date.now();
    if (abiertos >= total) { tarjeta.hidden = true; return florecer(true); }
    const p = el.querySelector(`.rg-pet[data-i="${abiertos}"]`);
    p?.classList.add("abierto");
    ctx.vibrar?.(18);
    const r = p?.getBoundingClientRect();
    if (r) chispas(r.left + r.width / 2, r.top + r.height / 2, "tinta");
    mostrar(abiertos);
    abiertos++;
    if (!vistaPrevia) guardar(regalo.id, abiertos);
    tarjeta.querySelector(".rg-sigue").textContent = abiertos >= total ? "Tocá para ver florecer tu rosa 🌹" : "Tocá para el siguiente";
    pintarAyuda();
  });
  el.querySelector(".rg-carta").onclick = () => abrirSobre({ texto: c.carta || "", foto: null, de: ctx.nombreDe(regalo.de), fecha: "tu cumpleaños número 24", esc: ctx.esc, caja: CAJA });
  el.querySelector(".rg-releer").onclick = () => {
    const h = ctx.hoja(`<h3>🌹 Tus 24 pétalos</h3><ol class="rg-lista">${razones.map((r) => `<li>${ctx.esc(r)}</li>`).join("")}</ol>`);
    h.querySelector(".hoja-cont")?.classList.add("rg-hoja");
  };
  el.querySelector(".rg-x").onclick = () => el.remove();
  return el;
}
