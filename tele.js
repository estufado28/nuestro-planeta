// El tele: los dos ven el mismo video de YouTube al mismo tiempo, con el chat abajo
import { idYoutube } from "./enlaces.js";

let ctx = null, fila = null, videos = [], desfase = 0;
let el = null, marco = null, claveCargada = null;      // el televisor que está en pantalla
let estado = -1, seg = 0, segEn = 0, dur = 0, vivo = false; // lo que cuenta el reproductor
let callado = 0, oculto = 0, trabadoDesde = 0, reloj = null, otroMira = false, ultimoAviso = 0, arrastrando = false;

const ahora = () => Date.now();
const actual = () => seg + (estado === 1 ? (ahora() - segEn) / 1000 : 0);
const esperado = () => Number(fila.pos) + (fila.andando ? Math.max(0, (ahora() + desfase - new Date(fila.marca)) / 1000) : 0);
// mientras el reproductor obedece una orden, sus cambios no cuentan como toques de la persona
const cumplido = (st = estado) => !!fila && (fila.andando ? st === 1 : st === 2 || st === 5);
const callar = () => { callado = ahora() + (cumplido() ? 250 : 1800); };
const reloj2 = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
export const abierto = () => !!el?.isConnected;
export const mirando = () => abierto();

// ---------- datos ----------
export async function iniciar(c) {
  ctx = c;
  const t0 = ahora(), { data: h } = await ctx.sb.rpc("ahora"), t1 = ahora();
  if (h) desfase = +new Date(h) - (t0 + t1) / 2;
  const [a, b] = await Promise.all([ctx.sb.from("tele").select("*").eq("id", 1).maybeSingle(), ctx.sb.from("tele_videos").select("*").order("creado")]);
  if (a.data) fila = a.data;
  videos = b.data || [];
  if (abierto()) aplicar();
  pintarChip();
}
export function recibir(n) { if (!n) return; fila = n; if (abierto()) aplicar(); pintarChip(); }
export async function recargarVideos() { const { data } = await ctx.sb.from("tele_videos").select("*").order("creado"); if (data) videos = data; pintarBarra(); document.querySelector(".tl-hoja")?._pintar?.(); }
async function guardar(cambios) {
  Object.assign(fila, cambios, { marca: new Date(ahora() + desfase).toISOString(), por: ctx.yo.id });
  callar(); pintar();
  const { data, error } = await ctx.sb.from("tele").update(cambios).eq("id", 1).select().single();
  if (error) ctx.toast("No se pudo mover el tele, probá de nuevo");
  else if (data.clave === fila.clave) fila = data;
}
const mover = (andando, pos) => { orden(andando ? "playVideo" : "pauseVideo"); return guardar({ andando, pos: Math.max(0, +pos.toFixed(2)) }); };

export async function poner(v) {
  if (!fila) return ctx.toast("El tele todavía está arrancando, probá en un segundo");
  const cambios = { clave: crypto.randomUUID(), video: { id: v.id || v.yt, titulo: v.titulo || "Video", canal: v.canal || "" }, andando: true, pos: 0 };
  const estaba = abierto();
  Object.assign(fila, cambios, { marca: new Date(ahora() + desfase).toISOString() });
  if (!estaba) abrir(); else aplicar();
  await guardar(cambios);
  if (!otroMira && !ctx.otroOnline() && ahora() - ultimoAviso > 6e5) { ultimoAviso = ahora(); ctx.avisar(`prendió el tele: ${cambios.video.titulo.slice(0, 50)}`); }
}
// si ya hay algo andando, pregunta antes de cambiarle el video al otro
export function elegir(v) {
  if (!(fila?.video && fila.andando && (abierto() || otroMira))) return poner(v);
  const h = ctx.hoja(`<h3>📺 ${ctx.esc(v.titulo)}</h3><div class="opciones"><button data-a="ya">▶️ Verlo ahora</button><button data-a="fila">➕ Sumarlo a la fila</button></div>`);
  h.querySelector('[data-a="ya"]').onclick = () => { h.remove(); poner(v); };
  h.querySelector('[data-a="fila"]').onclick = () => { h.remove(); sumar(v, "fila"); };
}
async function sumar(v, lista) {
  const { error } = await ctx.sb.from("tele_videos").insert({ lista, yt: v.id || v.yt, titulo: (v.titulo || "Video").slice(0, 200), canal: (v.canal || "").slice(0, 120), dur: v.dur || "" });
  if (error) return ctx.toast(error.code === "23505" ? "Ya estaba en la lista" : "No se pudo guardar");
  ctx.toast(lista === "fila" ? "Sumado a la fila ➕" : "Guardado para ver después 🕐");
  recargarVideos();
}

// ---------- reproductor ----------
function mandar(o) { try { marco?.contentWindow?.postMessage(JSON.stringify({ id: "tele", channel: "widget", ...o }), "https://www.youtube.com"); } catch (_) {} }
const orden = (func, args = []) => mandar({ event: "command", func, args });
addEventListener("message", (e) => {
  if (!marco || e.source !== marco.contentWindow) return;
  let d; try { d = JSON.parse(e.data); } catch (_) { return; }
  if (d.event === "onReady" || d.event === "initialDelivery") mandar({ event: "command", func: "addEventListener", args: ["onStateChange"] }), mandar({ event: "command", func: "addEventListener", args: ["onError"] });
  if (d.event === "onError") return alFallar(d.info);
  if (d.event === "onStateChange" && typeof d.info === "number") return alCambiar(d.info);
  const i = d.info; if (!i || typeof i !== "object") return;
  if (typeof i.duration === "number") dur = i.duration;
  if (i.videoData && "isLive" in i.videoData) vivo = !!i.videoData.isLive;
  if (typeof i.currentTime === "number") { seg = i.currentTime; segEn = ahora(); recordar(); }
  if (typeof i.playerState === "number" && i.playerState !== estado) alCambiar(i.playerState);
});
function recordar() { if (estado === 1 && fila?.clave) try { localStorage.setItem("np-tele", JSON.stringify([fila.clave, Math.floor(seg)])); } catch (_) {} }

function alCambiar(st) {
  if (st === estado) return;
  estado = st; segEn = ahora(); pintar();
  if (st === 0) { ctx.sb.rpc("tele_siguiente", { p_clave: fila.clave }).then(() => {}, () => {}); return; }
  if (!fila?.video) return;
  if (cumplido(st)) { callado = 0; return; }
  if (ahora() < callado) return;
  // tocó el video directamente: vale como tocar el control remoto
  if (st === 2 && fila.andando) setTimeout(() => {
    if (estado !== 2 || !fila.andando || document.hidden || ahora() - oculto < 2500 || ahora() < callado || (dur && seg > dur - 1.5)) return;
    mover(false, seg);
  }, 450);
  if (st === 1 && !fila.andando) mover(true, seg);
}
function alFallar(n) {
  ctx.toast(n === 101 || n === 150 || n === 153 ? "Ese video no deja verse fuera de YouTube 😕" : "Ese video no se puede reproducir 😕", 3500);
  trabadoDesde = 0; pintar();
}

function aplicar() {
  if (!abierto() || !fila) return;
  const v = fila.video;
  el.classList.toggle("vacio", !v);
  if (!v) { pintar(); return; }
  if (claveCargada !== fila.clave) {
    estado = -1; claveCargada = fila.clave; seg = 0; dur = 0; vivo = false; segEn = ahora(); trabadoDesde = ahora();
    const desde = Math.floor(esperado());
    if (!marco) {
      el.querySelector(".tl-video").innerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(v.id)}?enablejsapi=1&playsinline=1&rel=0&controls=0&fs=0&disablekb=1&iv_load_policy=3&autoplay=${fila.andando ? 1 : 0}&start=${desde}&origin=${encodeURIComponent(location.origin)}" title="El tele" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
      marco = el.querySelector("iframe"); estado = -1;
      marco.addEventListener("load", () => mandar({ event: "listening" }));
    } else orden(fila.andando ? "loadVideoById" : "cueVideoById", [{ videoId: v.id, startSeconds: desde }]);
  } else {
    if (!vivo && Math.abs(esperado() - actual()) > 1.2) { orden("seekTo", [esperado(), true]); seg = esperado(); segEn = ahora(); }
    orden(fila.andando ? "playVideo" : "pauseVideo");
  }
  callar(); pintar();
}
function tic() {
  if (!abierto()) return apagar(true);
  mandar({ event: "listening" });
  if (document.hidden || !fila?.video) return;
  if (fila.andando && ahora() > callado) {
    if (estado === 1) {
      trabadoDesde = 0;
      // si uno quedó atrasado (una publicidad, mala señal), se acomoda solo
      if (!vivo && dur && esperado() < dur && Math.abs(esperado() - actual()) > 2.5) { orden("seekTo", [esperado(), true]); seg = esperado(); segEn = ahora(); callado = ahora() + 3000; }
    } else if (estado !== 3 && !trabadoDesde) trabadoDesde = ahora();
  }
  if (estado === 1) trabadoDesde = 0;
  pintar();
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { oculto = ahora(); return; }
  if (abierto()) { oculto = ahora(); callado = ahora() + 2500; setTimeout(aplicar, 700); }
});

// ---------- el televisor ----------
export function abrir() {
  if (abierto()) return;
  if (!fila) return ctx.toast("El tele todavía está arrancando, probá en un segundo");
  el = ctx.h(`<section class="tele" aria-label="El tele">
    <div class="tl-antenas" aria-hidden="true"><i></i><i></i></div>
    <div class="tl-mueble">
      <div class="tl-pantalla"><div class="tl-video"></div>
        <button class="tl-vacia"><img class="ico" src="icons/ui/tele.webp" alt=""><b>¿Qué vemos?</b><small>Tocá para buscar en YouTube</small></button></div>
      <button class="tl-arrancar" hidden>▶ Tocá acá para arrancar</button>
      <input class="tl-barra" type="range" min="0" max="1000" value="0" aria-label="Avanzar o volver en el video">
      <div class="tl-ctl"><button data-c="play" aria-label="Pausar">⏸</button><button data-c="menos" aria-label="Volver 10 segundos">−10</button><button data-c="mas" aria-label="Adelantar 10 segundos">+10</button>
        <span class="tl-tiempo">0:00</span><button data-c="buscar" aria-label="Buscar videos"><img class="ico" src="icons/ui/buscar.webp" alt=""></button><button data-c="lista" aria-label="Fila de videos">📃</button><button data-c="grande" aria-label="Pantalla completa">⛶</button><button data-c="apagar" aria-label="Cerrar el tele">✕</button></div>
    </div>
    <div class="tl-pie"><p class="tl-titulo"></p><span class="tl-reac">${["💋", "😂", "😮", "😭"].map((e) => `<button data-r="${e}" aria-label="Reaccionar con ${e}">${e}</button>`).join("")}</span></div>
  </section>`);
  document.querySelector("#tira")?.after(el);
  document.body.classList.add("con-tele");
  marco = null; claveCargada = null; estado = -1; seg = 0; trabadoDesde = 0;
  el.querySelector(".tl-vacia").onclick = () => hojaVideos("buscar");
  el.querySelector(".tl-arrancar").onclick = () => { trabadoDesde = 0; callar(); orden("seekTo", [esperado(), true]); orden("playVideo"); pintar(); };
  const hacer = {
    play: () => fila.video && mover(!fila.andando, fila.andando ? actual() : esperado()),
    menos: () => saltar(-10), mas: () => saltar(10),
    grande: pantallaGrande, apagar: () => apagar(), buscar: () => hojaVideos("buscar"), lista: () => hojaVideos("fila"),
  };
  el.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => { ctx.vibrar?.(12); hacer[b.dataset.c](); });
  el.querySelectorAll("[data-r]").forEach((b) => b.onclick = () => { reaccion(b.dataset.r); ctx.canal()?.send({ type: "broadcast", event: "tele-reac", payload: { e: b.dataset.r } }); });
  const barra = el.querySelector(".tl-barra");
  barra.oninput = () => { arrastrando = true; el.querySelector(".tl-tiempo").textContent = `${reloj2(barra.value / 1000 * dur)} / ${reloj2(dur)}`; };
  barra.onchange = () => { arrastrando = false; if (dur && !vivo) irA(barra.value / 1000 * dur); };
  clearInterval(reloj); reloj = setInterval(tic, 1000);
  ctx.presencia();
  // si quedó andando pero no hay nadie mirando, sigue desde donde lo dejaron
  if (fila.video && fila.andando && !otroMira && ahora() + desfase - new Date(fila.marca) > 4000) {
    let p = Number(fila.pos);
    try { const [c, s] = JSON.parse(localStorage.getItem("np-tele") || "[]"); if (c === fila.clave) p = s; } catch (_) {}
    guardar({ andando: true, pos: p });
  }
  aplicar(); pintarBarra(); pintarChip(); ctx.alAbrir?.();
}
function irA(s) { s = Math.max(0, Math.min(s, dur ? dur - 1 : s)); orden("seekTo", [s, true]); seg = s; segEn = ahora(); guardar({ andando: fila.andando, pos: +s.toFixed(2) }); }
function saltar(n) { if (fila.video && !vivo) irA(actual() + n); }
async function pantallaGrande() {
  const m = el.querySelector(".tl-mueble");
  try { if (document.fullscreenElement) await document.exitFullscreen(); else { await m.requestFullscreen(); await screen.orientation?.lock?.("landscape"); } } catch (_) {}
}
function apagar(yaSacado) {
  clearInterval(reloj);
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  // si el otro sigue mirando, no se le corta
  if (!yaSacado && fila?.video && fila.andando && !otroMira) guardar({ andando: false, pos: +actual().toFixed(2) });
  el?.remove(); el = null; marco = null; claveCargada = null;
  document.body.classList.remove("con-tele");
  ctx.presencia(); pintarChip();
}
function pintar() {
  if (!abierto() || !fila) return;
  const v = fila.video, q = (s) => el.querySelector(s);
  q('[data-c="play"]').textContent = fila.andando ? "⏸" : "▶"; q('[data-c="play"]').setAttribute("aria-label", fila.andando ? "Pausar" : "Seguir");
  q(".tl-arrancar").hidden = !(v && fila.andando && trabadoDesde && estado !== 1 && estado !== 3 && ahora() - trabadoDesde > 4500);
  if (!arrastrando) {
    const t = Math.min(actual(), dur || Infinity);
    q(".tl-barra").value = dur && !vivo ? t / dur * 1000 : 0; q(".tl-barra").disabled = !dur || vivo;
    q(".tl-tiempo").textContent = !v ? "" : vivo ? "🔴 en vivo" : dur ? `${reloj2(t)} / ${reloj2(dur)}` : "…";
  }
  q(".tl-titulo").innerHTML = v ? `<b>${ctx.esc(v.titulo)}</b><small>${otroMira ? `👀 ${ctx.esc(ctx.nombreOtro())} está mirando con vos` : `${ctx.esc(ctx.nombreOtro())} no está mirando todavía`}</small>` : "";
}
function pintarBarra() { const b = el?.querySelector('[data-c="lista"]'); if (b) { const n = videos.filter((x) => x.lista === "fila").length; b.innerHTML = `<img class="ico" src="icons/ui/listas.webp" alt="">${n ? `<i>${n}</i>` : ""}`; b.setAttribute("aria-label", `Fila de videos: ${n}`); } }
export function reaccion(e) {
  const p = el?.querySelector(".tl-pantalla"); if (!p || !["💋", "😂", "😮", "😭"].includes(e)) return;
  for (let i = 0; i < 2; i++) { const s = document.createElement("i"); s.className = "tl-vuela"; s.textContent = e; s.style.left = `${12 + Math.random() * 70}%`; s.style.animationDelay = `${i * 140}ms`; p.append(s); setTimeout(() => s.remove(), 2600); }
}
// el otro entró o salió del tele
export function presencia(hay) {
  if (hay === otroMira) return;
  otroMira = hay;
  if (hay && !abierto()) ctx.toast(`📺 ${ctx.nombreOtro()} prendió el tele`, 3000);
  if (hay && abierto()) ctx.toast(`👀 ${ctx.nombreOtro()} se sumó al tele`);
  pintar(); pintarChip();
}
function pintarChip() {
  const c = document.querySelector("#chip-tele"); if (!c) return;
  c.hidden = abierto() || !otroMira;
  c.textContent = `${ctx.nombreOtro()} está en el tele · Sumarme`;
  c.onclick = abrir;
}

// ---------- buscar, fila y para después ----------
const ERRORES = { falta_config: "El buscador todavía no está conectado. Mientras tanto, pegá acá arriba un enlace de YouTube 👆", cupo: "Se terminaron las búsquedas de hoy. Mañana vuelven; mientras tanto, pegá un enlace.", clave: "YouTube no aceptó la búsqueda. Hay que revisar la clave.", no_se_deja: "Ese video no deja verse fuera de YouTube 😕", no_existe: "No encontré ese video 😕" };
let ultima = { q: "", res: [] };
export function hojaVideos(tab = "buscar") {
  const h = ctx.hoja(`<h3>📺 ¿Qué vemos?</h3><div class="tabs"><button data-t="buscar">Buscar</button><button data-t="fila">Fila</button><button data-t="despues">Para después</button></div><div class="tl-cuerpo"></div>`);
  h.classList.add("tl-hoja");
  const cuerpo = h.querySelector(".tl-cuerpo");
  const item = (v, donde) => {
    const f = ctx.h(`<div class="tl-item"><button class="tl-mini" aria-label="Ver ahora"><img src="https://i.ytimg.com/vi/${encodeURIComponent(v.id || v.yt)}/mqdefault.jpg" alt="" loading="lazy">${v.dur ? `<i>${ctx.esc(v.dur)}</i>` : ""}</button>
      <div class="tl-datos"><b>${ctx.esc(v.titulo)}</b><small>${ctx.esc(v.canal)}</small><div>
        <button data-a="ya" class="si">▶ Ver</button>${donde !== "fila" ? `<button data-a="fila">➕ Fila</button>` : ""}${donde === "buscar" ? `<button data-a="despues">🕐 Después</button>` : `<button data-a="x" aria-label="Sacar de la lista">✕</button>`}</div></div></div>`);
    const ver = () => { h.remove(); if (donde !== "buscar") sacar(v.id); poner({ id: v.yt || v.id, titulo: v.titulo, canal: v.canal }); };
    f.querySelector(".tl-mini").onclick = ver; f.querySelector('[data-a="ya"]').onclick = ver;
    const b = (a, fn) => { const x = f.querySelector(`[data-a="${a}"]`); if (x) x.onclick = fn; };
    b("fila", () => sumar({ ...v, id: v.yt || v.id }, "fila")); b("despues", () => sumar(v, "despues")); b("x", () => sacar(v.id));
    return f;
  };
  const sacar = async (id) => { videos = videos.filter((x) => x.id !== id); pintarBarra(); h._pintar?.(); await ctx.sb.from("tele_videos").delete().eq("id", id); };
  const mostrar = (t) => {
    h.querySelectorAll("[data-t]").forEach((b) => b.classList.toggle("activo", b.dataset.t === t));
    cuerpo.innerHTML = "";
    if (t !== "buscar") {
      h._pintar = () => mostrar(t);
      const l = videos.filter((x) => x.lista === t);
      if (!l.length) cuerpo.innerHTML = `<p class="sub">${t === "fila" ? "La fila está vacía. Lo que sumes acá arranca solo cuando termina el video." : "Todavía no guardaron nada para ver después."}</p>`;
      l.forEach((v) => cuerpo.append(item(v, t)));
      return;
    }
    h._pintar = null;
    const form = ctx.h(`<form class="tl-buscar"><input class="campo" type="search" enterkeyhint="search" placeholder="Buscar o pegar un enlace…" aria-label="Buscar en YouTube" maxlength="300"><button class="boton" aria-label="Buscar"><img class="ico" src="icons/ui/buscar.webp" alt=""></button></form>`);
    const res = ctx.h(`<div></div>`), inp = form.querySelector("input");
    cuerpo.append(form, res);
    const listar = (vs) => { res.innerHTML = vs.length ? "" : `<p class="sub">No encontré nada 😕</p>`; vs.forEach((v) => res.append(item(v, "buscar"))); };
    if (ultima.q) { inp.value = ultima.q; listar(ultima.res); }
    let n = 0;
    form.onsubmit = async (e) => {
      e.preventDefault();
      const q = inp.value.trim(), k = ++n; if (!q) return;
      inp.blur(); res.innerHTML = `<p class="sub">Buscando…</p>`;
      const id = idYoutube(q);
      const { data, error } = await ctx.sb.functions.invoke("youtube", { body: id ? { accion: "video", id } : { accion: "buscar", q } });
      if (k !== n) return;
      if (error || data?.error) { res.innerHTML = `<p class="sub">${ERRORES[data?.error] || "No se pudo buscar. Probá de nuevo."}</p>`; return; }
      const vs = data?.video ? [data.video] : data?.videos || [];
      if (!id) ultima = { q, res: vs };
      listar(vs);
    };
    if (!ultima.q) setTimeout(() => inp.focus(), 80);
  };
  h.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => mostrar(b.dataset.t));
  mostrar(tab);
}
