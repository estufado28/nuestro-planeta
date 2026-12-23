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

// Rosa vista de frente: 4 capas de pétalos anchos que se pisan entre sí, de afuera hacia el centro (8 + 7 + 5 + 4 = 24)
const CAPAS = [
  { n: 8, L: 104, A: 92, giro: 0, claro: "#f8425f", oscuro: "#a80f33" },
  { n: 7, L: 82, A: 78, giro: 20, claro: "#ff4b68", oscuro: "#b01238" },
  { n: 5, L: 62, A: 80, giro: 8, claro: "#ff5a76", oscuro: "#bb1a40" },
  { n: 4, L: 43, A: 66, giro: 40, claro: "#ff6e88", oscuro: "#cb2a50" },
];
function petalo(i) {
  let capa = 0, k = i;
  while (k >= CAPAS[capa].n) k -= CAPAS[capa++].n;
  const c = CAPAS[capa];
  return { i, k, capa, L: c.L, A: c.A, ang: k * (360 / c.n) + c.giro };
}
function dibujoPetalo({ L, A, capa }) {
  const p = (x, y) => `${(x * A).toFixed(1)} ${(-y * L).toFixed(1)}`;
  const borde = `M0 0 C ${p(-.24, .18)} ${p(-.6, .5)} ${p(-.52, .8)} C ${p(-.46, 1.0)} ${p(-.2, 1.05)} ${p(0, .96)} C ${p(.2, 1.05)} ${p(.46, 1.0)} ${p(.52, .8)} C ${p(.6, .5)} ${p(.24, .18)} 0 0Z`;
  // el labio del pétalo, más claro, le da el doblez de una rosa
  const labio = `M${p(-.45, .78)} C ${p(-.4, .94)} ${p(-.18, .97)} ${p(0, .88)} C ${p(.18, .97)} ${p(.4, .94)} ${p(.45, .78)} C ${p(.3, .87)} ${p(.14, .86)} ${p(0, .79)} C ${p(-.14, .86)} ${p(-.3, .87)} ${p(-.45, .78)}Z`;
  return `<path d="${borde}" fill="url(#rpg${capa})" stroke="#141414" stroke-width="2.6" stroke-linejoin="round"/><path d="${labio}" fill="#ff9db0" opacity=".55"/>`;
}

export function abrirRegalo(ctx, regalo, { vistaPrevia = false } = {}) {
  const c = regalo.contenido || {};
  const razones = (c.razones || []).slice(0, 24);
  const total = razones.length || 24;
  let abiertos = vistaPrevia ? 0 : Math.min(progreso(regalo.id), total);

  const pets = Array.from({ length: total }, (_, i) => petalo(i));
  const petSVG = pets.map((p) => `<g class="rg-pet ${p.i < abiertos ? "abierto" : ""}" data-i="${p.i}" style="--ang:${p.ang}deg;--d:${p.k * 40}ms">${dibujoPetalo(p)}</g>`).join("");

  const el = ctx.h(`<div class="regalo">
    <div class="rg-estrellas">${Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 61.8 + 7) % 100}%;top:${(i * 37.3 + 5) % 88}%;--t:${(i % 5) * .7}s;--g:${2 + (i % 3)}px"></i>`).join("")}</div>
    <button class="rg-x" aria-label="Cerrar">✕</button>
    ${c.youtube ? `<div class="rg-mini"><iframe src="https://www.youtube.com/embed/${encodeURIComponent(c.youtube)}?enablejsapi=1&playsinline=1&rel=0&controls=0&loop=1&playlist=${encodeURIComponent(c.youtube)}&origin=${encodeURIComponent(location.origin)}" title="Tu canción" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe><span>🎵 ${ctx.esc(c.tema || "Tu canción")}</span><button class="rg-pausa">▶</button></div>` : ""}
    <div class="rg-titulo"><small>23 de diciembre</small><h2>Feliz cumpleaños, mi rosa</h2></div>
    <div class="rg-escena">
      <svg class="rg-rosa" viewBox="-110 -110 220 260" aria-label="Rosa de 24 pétalos">
        <defs>${CAPAS.map((k, n) => `<linearGradient id="rpg${n}" x1="0" y1="1" x2="0" y2="0"><stop offset=".25" stop-color="${k.oscuro}"/><stop offset="1" stop-color="${k.claro}"/></linearGradient>`).join("")}</defs>
        <path class="rg-tallo" d="M0 30 C -6 70 6 108 0 148" stroke="#141414" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M0 30 C -6 70 6 108 0 148" stroke="#4fbf57" stroke-width="7.5" fill="none" stroke-linecap="round"/>
        <g stroke="#141414" stroke-width="2.6" stroke-linejoin="round"><path d="M-1 128 C -20 100 -50 104 -60 118 C -44 136 -18 138 -1 128Z" fill="#4fbf57"/><path d="M1 136 C 20 108 50 110 60 124 C 44 143 18 146 1 136Z" fill="#6bd06f"/></g>
        <path d="M-8 125 C -24 116 -38 114 -50 118 M8 133 C 24 123 38 120 50 124" stroke="rgba(20,60,25,.55)" stroke-width="2" fill="none" stroke-linecap="round"/>
        <g class="rg-flor"><g class="rg-petalos">${petSVG}</g>
        <g class="rg-centro"><circle r="25" fill="#ff8aa2" stroke="#141414" stroke-width="2.6"/><path d="M-20 -8 C -16 -22 12 -26 20 -9 C 8 -17 -8 -17 -20 -8Z" fill="#ffc2cf" opacity=".7"/>
          <g fill="#ff4f74" opacity=".6"><ellipse cx="-14" cy="6" rx="4.6" ry="3"/><ellipse cx="14" cy="6" rx="4.6" ry="3"/></g>
          <g class="rg-duerme" fill="none" stroke="#141414" stroke-width="2.4" stroke-linecap="round"><path d="M-13 -1 Q -9 3 -5 -1 M5 -1 Q 9 3 13 -1 M-2 8 Q 0 9.5 2 8"/></g>
          <g class="rg-espia" fill="none" stroke="#141414" stroke-width="2.4" stroke-linecap="round"><path d="M-13 -1 Q -9 3 -5 -1 M-3 7 Q 0 10 3 7"/><circle cx="9" cy="-.5" r="2.6" fill="#141414" stroke="none"/></g>
          <g class="rg-mira" fill="none" stroke="#141414" stroke-width="2.4" stroke-linecap="round"><path d="M-4 6 Q 0 10.5 4 6"/><g fill="#141414" stroke="none"><circle cx="-9" cy="-1" r="3.1"/><circle cx="9" cy="-1" r="3.1"/></g><g fill="#fff" stroke="none"><circle cx="-8" cy="-2.2" r="1.1"/><circle cx="10" cy="-2.2" r="1.1"/></g></g>
          <g class="rg-rie" fill="none" stroke="#141414" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M-13 1 Q -9 -5 -5 1 M5 1 Q 9 -5 13 1"/><path d="M-5 5 Q 0 14 5 5Z" fill="#a3122f"/></g></g></g>
      </svg>
    </div>
    <p class="rg-ayuda"></p>
    <div class="rg-tarjeta" hidden><small class="rg-num"></small><p class="rg-texto"></p><small class="rg-sigue"></small></div>
    <div class="rg-final" hidden>
      <button class="boton rg-carta">🎁 Queda un regalo más</button>
      <button class="g-link rg-releer">📖 Volver a leer los 24 pétalos</button>
      <button class="g-link rg-denuevo">🔁 Vivirlo de nuevo desde la caja</button>
    </div>
    <button class="rg-intro" aria-label="Abrir el regalo">
      <span class="rg-de">${ctx.esc(ctx.nombreDe(regalo.de))} te dejó un regalo</span>
      <svg viewBox="-10 -10 320 260"><g>${CAJA.fondo}</g><g>${CAJA.frente}</g><g class="rg-tapa">${CAJA.tapa}</g></svg>
      <span class="rg-toca">Tocá la caja para abrirla</span>
    </button>
  </div>`);
  document.body.append(el);
  new Image().src = "stickers/cumple/abrazo-cumple.webp";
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
  // la rosa crece y se va despertando con cada pétalo
  const crecer = () => {
    el.style.setProperty("--crece", (.7 + .24 * (abiertos / total)).toFixed(3));
    el.dataset.cara = abiertos >= total * .75 ? "mira" : abiertos >= total * .5 ? "espia" : "duerme";
  };
  crecer();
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
    crecer();
    if (!vistaPrevia) guardar(regalo.id, abiertos);
    tarjeta.querySelector(".rg-sigue").textContent = abiertos >= total ? "Tocá para ver florecer tu rosa 🌹" : "Tocá para el siguiente";
    pintarAyuda();
  });
  el.querySelector(".rg-carta").onclick = () => abrirSobre({ texto: c.carta || "", foto: null, de: ctx.nombreDe(regalo.de), fecha: "tu cumpleaños número 24", esc: ctx.esc, caja: CAJA, dibujo: "stickers/cumple/abrazo-cumple.webp" });
  el.querySelector(".rg-releer").onclick = () => {
    const h = ctx.hoja(`<h3>🌹 Tus 24 pétalos</h3><ol class="rg-lista">${razones.map((r) => `<li>${ctx.esc(r)}</li>`).join("")}</ol>`);
    h.querySelector(".hoja-cont")?.classList.add("rg-hoja");
  };
  // vuelve a cerrar los pétalos y arranca otra vez desde la caja
  el.querySelector(".rg-denuevo").onclick = () => {
    if (!vistaPrevia) guardar(regalo.id, 0);
    el.remove();
    abrirRegalo(ctx, regalo, { vistaPrevia });
  };
  el.querySelector(".rg-x").onclick = () => el.remove();
  return el;
}
