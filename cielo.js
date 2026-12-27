// Nuestro cielo (constelación de momentos reales) y la pregunta del día
import { reducido, chispasEn } from "./movimiento.js";

const TZ = "America/Argentina/Buenos_Aires";
const hoyAR = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
const fechaCorta = (iso) => new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: TZ });
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }

// ===================== Pregunta del día =====================
export const PREGUNTAS = [
  "¿Qué fue lo mejor de tu día?", "¿Qué te hizo acordar de mí hoy?", "¿Qué te gustaría que hagamos juntos esta semana?",
  "¿Qué recuerdo nuestro guardarías en una cápsula?", "¿Qué comida te gustaría que cocinemos juntos?", "¿A qué juego de mesa te gustaría ganarme?",
  "¿Qué canción te hace pensar en nosotros?", "¿Qué es algo chiquito que hago y te encanta?", "Si hoy fuera un color, ¿cuál sería?",
  "¿Qué lugar del mundo te gustaría conocer conmigo?", "¿Qué te hizo reír hoy?", "¿Qué te gustaría aprender este año?",
  "¿Cuál es tu recuerdo favorito de la infancia?", "¿Qué superpoder elegirías para un día?", "¿Qué película verías mil veces conmigo?",
  "¿Qué te da paz cuando el día está difícil?", "Si fuéramos un dibujo animado, ¿cuál seríamos?", "¿Qué plan perfecto harías un domingo de lluvia?",
  "¿Qué te gustaría que te diga más seguido?", "¿Qué antojo tenés ahora mismo?", "¿Cuál fue la primera cosa que pensaste de mí?",
  "¿Qué tradición te gustaría que inventemos?", "¿Qué te pone nervioso o nerviosa y no lo decís?", "¿Qué cosa nueva probaste últimamente?",
  "¿Qué animal sería nuestra mascota ideal?", "¿Qué sueño loco tenés guardado?", "¿Qué te gustaría que hagamos para nuestro próximo aniversario?",
  "¿Qué palabra nos describe a los dos?", "¿Qué cosa te gustaría que hagamos de viejitos?", "¿Qué te enseñé sin darme cuenta?",
  "¿Cuál es tu golosina favorita de todos los tiempos?", "¿Qué harías si tuvieras un día entero libre?", "¿Qué foto nuestra pondrías en un cuadro?",
  "¿Qué te gustaría agradecerme hoy?", "¿Qué canción cantarías en un karaoke conmigo?", "¿Qué personaje del Principito sos hoy?",
  "¿Qué es lo que más extrañás cuando no estamos juntos?", "¿Cuál es tu desayuno soñado?", "¿Qué juego inventarías para jugar los dos?",
  "¿Qué te gustaría que pase mañana?", "¿Qué momento de este mes guardarías para siempre?", "¿Qué te hace sentir en casa?",
  "Si pudiéramos escaparnos este finde, ¿a dónde?", "¿Qué serie empezarías conmigo?", "¿Qué te sale mejor que a mí?",
  "¿Qué te gustaría que nunca cambie de nosotros?", "¿Cuál es tu mayor orgullo de este año?", "¿Qué estrella del cielo le pondrías nuestro nombre?",
];
export const preguntaDe = (fecha) => PREGUNTAS[Math.floor(new Date(fecha + "T12:00:00Z") / 864e5) % PREGUNTAS.length];
let estado = { yo: false, otro: false, fecha: null };
export async function estadoPregunta(ctx) {
  const fecha = hoyAR();
  const { data } = await ctx.sb.rpc("estado_pregunta", { p_fecha: fecha });
  estado = { yo: !!data?.yo, otro: !!data?.otro, fecha };
  return estado;
}
export const yaRespondi = () => !!estado.yo;
export function textoChip(nombreOtro) {
  if (estado.yo && estado.otro) return "💞 Pregunta del día: ¡respondieron los dos!";
  if (estado.otro) return `${nombreOtro} respondió la pregunta del día`;
  if (estado.yo) return `💭 Pregunta del día: falta ${nombreOtro}`;
  return "Pregunta del día";
}
export async function hojaPregunta(ctx, alCambiar) {
  const fecha = hoyAR(), pregunta = preguntaDe(fecha);
  const el = ctx.hoja(`<div class="pd"><small class="pd-fecha">Pregunta del día · ${fechaCorta(fecha + "T12:00:00-03:00")}</small><h3 class="pd-preg">${ctx.esc(pregunta)}</h3><div id="pd-c"><p class="sub">Cargando…</p></div>
    <button class="g-link" id="pd-hist">📖 Ver las de otros días</button></div>`);
  const cont = el.querySelector("#pd-c");
  const pintar = async () => {
    await estadoPregunta(ctx);
    const { data } = await ctx.sb.from("preguntas_dia").select("*").eq("fecha", fecha);
    const mia = (data || []).find((r) => r.usuario === ctx.yo.id), suya = (data || []).find((r) => r.usuario !== ctx.yo.id);
    const tarjeta = (r, quien, clase) => `<div class="pd-resp ${clase}"><small>${ctx.esc(quien)}</small><p>${ctx.esc(r.respuesta)}</p></div>`;
    if (!mia) {
      cont.innerHTML = `${estado.otro ? `<div class="pd-resp tapada"><small>${ctx.esc(ctx.nombreOtro())}</small><p>🔒 Ya respondió. Se destapa cuando respondas vos.</p></div>` : ""}
        <textarea class="campo g-campo" id="pd-t" rows="3" maxlength="1000" placeholder="Tu respuesta…"></textarea><button class="boton" id="pd-ok">Responder</button>`;
      cont.querySelector("#pd-ok").onclick = async () => {
        const t = cont.querySelector("#pd-t").value.trim();
        if (!t) return ctx.toast("Escribí tu respuesta");
        const { error } = await ctx.sb.from("preguntas_dia").insert({ fecha, pregunta, respuesta: t });
        if (error) return ctx.toast("No se pudo guardar");
        ctx.avisarRespuesta();
        await pintar(); alCambiar();
        if (estado.otro) chispasEn(cont, "corazones");
      };
      return;
    }
    cont.innerHTML = `${tarjeta(mia, "Vos", "mia")}${suya ? tarjeta(suya, ctx.nombreOtro(), "suya") : `<div class="pd-resp tapada"><small>${ctx.esc(ctx.nombreOtro())}</small><p>Todavía no respondió. Cuando lo haga, te llega acá 💌</p></div>`}
      ${suya ? `<p class="pd-recuerdo">✨ Se guardó como una estrella en <b>Nuestro cielo</b></p>` : ""}`;
  };
  el._pintar = pintar;
  el.querySelector("#pd-hist").onclick = () => historial(ctx);
  await pintar();
  return el;
}
async function historial(ctx) {
  const el = ctx.h(`<div class="pantalla"><div class="barra-sup"><button class="icono" id="ph-x">←</button><b>💭 Nuestras preguntas</b></div><div class="de-lista" id="ph-l"><p class="sub">Cargando…</p></div></div>`);
  document.body.append(el);
  el.querySelector("#ph-x").onclick = () => el.remove();
  const { data } = await ctx.sb.from("preguntas_dia").select("*").order("fecha", { ascending: false }).limit(400);
  const dias = new Map();
  (data || []).forEach((r) => { if (!dias.has(r.fecha)) dias.set(r.fecha, []); dias.get(r.fecha).push(r); });
  const l = el.querySelector("#ph-l");
  const completas = [...dias.entries()].filter(([, rs]) => rs.length === 2);
  l.innerHTML = completas.length ? completas.map(([f, rs]) => `<div class="ph-dia"><small>${fechaCorta(f + "T12:00:00-03:00")}</small><b>${ctx.esc(rs[0].pregunta)}</b>
      ${rs.map((r) => `<div class="pd-resp ${r.usuario === ctx.yo.id ? "mia" : "suya"}"><small>${r.usuario === ctx.yo.id ? "Vos" : ctx.esc(ctx.nombreOtro())}</small><p>${ctx.esc(r.respuesta)}</p></div>`).join("")}</div>`).join("")
    : `<p class="sub g-sub">Cuando respondan los dos la pregunta del día, se va a guardar acá.</p>`;
}

// ===================== Nuestro cielo =====================
const TIPOS = {
  primero: { e: "🌱", c: "#9cf09c", n: "El comienzo", r: 7 },
  capsula: { e: "💌", c: "#ff9ab5", n: "Cápsulas abiertas", r: 5.5 },
  encuesta: { e: "📊", c: "#FFD23F", n: "Coincidencias", r: 4.5 },
  musica: { e: "🎵", c: "#9ec9ff", n: "Canciones", r: 4 },
  juego: { e: "🎲", c: "#c9a5ff", n: "Partidas", r: 4 },
  destacado: { e: "⭐", c: "#fff3b0", n: "Mensajes guardados", r: 4.5 },
  pregunta: { e: "💭", c: "#ffc78f", n: "Preguntas del día", r: 4.5 },
  hito: { e: "🪐", c: "#ffffff", n: "Días juntos", r: 6 },
};
export async function pantallaCielo(ctx) {
  const el = ctx.h(`<div class="pantalla cielo-p"><div class="barra-sup"><button class="icono" id="ci-x">←</button><b>🌌 Nuestro cielo</b></div>
    <div class="ci-cuerpo" id="ci-c"><p class="ci-intro">Cada estrella es un momento real de ustedes. Se unen en el orden en que pasaron.</p><div class="ci-svg" id="ci-s"></div></div>
    <div class="ci-info" id="ci-i">Tocá una estrella ✨</div></div>`);
  document.body.append(el);
  el.querySelector("#ci-x").onclick = () => el.remove();
  const [{ data: ms }, hitos] = await Promise.all([ctx.sb.rpc("momentos"), ctx.hitos()]);
  const lista = [...(ms || []), ...hitos].filter((m) => m.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const W = 360, paso = 46, H = Math.max(520, 90 + lista.length * paso);
  const pts = lista.map((m, i) => {
    const x = 40 + hash(m.ref) * (W - 80), y = 60 + i * paso + (hash(m.ref + "y") - .5) * 18;
    return { ...m, x, y, t: TIPOS[m.tipo] || TIPOS.hito };
  });
  let semilla = 20240214;
  const azar = () => { semilla |= 0; semilla = semilla + 0x6D2B79F5 | 0; let t = Math.imul(semilla ^ semilla >>> 15, 1 | semilla); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const fondo = Array.from({ length: Math.round(H / 5) }, () => `<circle cx="${(azar() * W).toFixed(1)}" cy="${(azar() * H).toFixed(1)}" r="${(azar() * 1.1 + .3).toFixed(2)}" fill="#fff" opacity="${(azar() * .5 + .15).toFixed(2)}"/>`).join("");
  const camino = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const largo = pts.reduce((s, p, i) => s + (i ? Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0);
  el.querySelector("#ci-s").innerHTML = !pts.length ? `<p class="ci-intro">Todavía no hay estrellas. Coincidan en una encuesta, abran una cápsula o respondan la pregunta del día 💫</p>` :
    `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:520px">
      <g>${fondo}</g>
      <path class="ci-linea" d="${camino}" style="--largo:${Math.ceil(largo) + 10}" fill="none" stroke="rgba(255,255,255,.45)" stroke-width="1.4" stroke-dasharray="${Math.ceil(largo) + 10}" stroke-dashoffset="${reducido() ? 0 : Math.ceil(largo) + 10}"/>
      ${pts.map((p, i) => `<g class="ci-estrella" data-i="${i}" style="--d:${(i * .06 + .3).toFixed(2)}s;--tw:${(2.5 + hash(p.ref + "t") * 3).toFixed(1)}s" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})">
        <circle r="16" fill="transparent"/><circle r="${p.t.r * 2.4}" fill="${p.t.c}" opacity=".18" class="halo"/>
        <path d="M0 ${-p.t.r * 1.8} L${p.t.r * .45} ${-p.t.r * .45} L${p.t.r * 1.8} 0 L${p.t.r * .45} ${p.t.r * .45} L0 ${p.t.r * 1.8} L${-p.t.r * .45} ${p.t.r * .45} L${-p.t.r * 1.8} 0 L${-p.t.r * .45} ${-p.t.r * .45}Z" fill="${p.t.c}"/></g>`).join("")}
    </svg>`;
  const info = el.querySelector("#ci-i");
  const cuenta = Object.entries(pts.reduce((a, p) => (a[p.tipo] = (a[p.tipo] || 0) + 1, a), {})).map(([t, n]) => `${(TIPOS[t] || TIPOS.hito).e} ${n}`).join("  ");
  info.innerHTML = pts.length ? `<b>${pts.length} ${pts.length === 1 ? "estrella" : "estrellas"}</b><small>${cuenta}</small>` : "";
  el.querySelectorAll(".ci-estrella").forEach((g) => g.onclick = () => {
    const p = pts[Number(g.dataset.i)];
    el.querySelectorAll(".ci-estrella.sel").forEach((x) => x.classList.remove("sel")); g.classList.add("sel");
    info.innerHTML = `<span class="ci-e">${p.t.e}</span><div><b>${ctx.esc(p.titulo)}</b><small>${fechaCorta(p.fecha)} · ${p.t.n}</small></div>`;
  });
  requestAnimationFrame(() => el.classList.add("dibuja"));
  // al abrir, baja suave hasta las últimas estrellas
  if (pts.length > 8 && !reducido()) setTimeout(() => el.querySelector("#ci-c").scrollTo({ top: H, behavior: "smooth" }), 1400);
}
