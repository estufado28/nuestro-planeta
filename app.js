import { createClient } from "./supabase.js";
import { SUPABASE_URL, SUPABASE_KEY, VAPID_PUBLIC } from "./config.js";
import { TEMAS, temaDeHoy, bannerDeHoy, aplicarTema } from "./temas.js";
import { signoDe, horoscopoHoy } from "./horoscopo.js";
import { calcular, nuevos } from "./logros.js";
import { abrirEditor } from "./editor.js";
import { panelGiphy } from "./giphy.js";
import { efectoPorTexto, lluvia, latidoGrande, splash, planetaSVG, petalosDe, efectoZumbido, HABITANTES, HISTORIAS } from "./efectos.js";
import { JUEGOS, crearPartida, abrirJuego, tarjetaHTML, nombreJuego } from "./juegos.js";
import * as G from "./gadgets.js";
import { activarZoom } from "./zoom.js";
import * as RG from "./regalo.js";
import * as EN from "./enlaces.js";
import * as TL from "./tele.js";
import * as NO from "./nosotros.js";
import { ico, vestirSolo } from "./iconos.js";
import * as RS from "./resumen.js";
import * as LL from "./llamada.js";
import { abrirAnio, plantadoHTML } from "./anio.js";
import { guardar, recuperar } from "./guardado.js";
import * as MV from "./movimiento.js";
import * as CI from "./cielo.js";
import { hojaMusica, tarjetaMusicaHTML, activarTarjetaMusica, compartirPorComando, recibirPropuesta, cuentaYAbrir } from "./musica.js";

const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "np-sesion" },
  // la "última vez" tiene que llegar aunque la app se esté cerrando
  global: { fetch: (u, o) => fetch(u, /\/rpc\/(latir|terminar_llamada)/.test(String(u)) ? { ...o, keepalive: true } : o) } });
const app = document.getElementById("app");
const $ = (s, el = document) => el.querySelector(s);
const h = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const NOMBRE = { nico: "Nico", gianna: "Gianna" };
const AVATAR = { nico: "🌙", gianna: "🌹" };
const TZ = "America/Argentina/Buenos_Aires";
const ROSITA = `<svg viewBox="0 0 12 14" aria-hidden="true"><circle cx="6" cy="5" r="4.3" fill="#FF3D5E" stroke="#141414" stroke-width="1.2"/><path d="M6 9v5" stroke="#3FB34F" stroke-width="1.8"/></svg>`;
const DADO = (n, color = "#D11F45") => {
  const P = { 1: [[10, 10]], 2: [[6, 6], [14, 14]], 3: [[6, 6], [10, 10], [14, 14]], 4: [[6, 6], [14, 6], [6, 14], [14, 14]], 5: [[6, 6], [14, 6], [10, 10], [6, 14], [14, 14]], 6: [[6, 5], [14, 5], [6, 10], [14, 10], [6, 15], [14, 15]] }[n] || [];
  return `<svg viewBox="0 0 20 20" aria-label="${n}"><rect x="1.5" y="1.5" width="17" height="17" rx="4" fill="#FFFDF7" stroke="#141414" stroke-width="1.8"/>${P.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="${color}"/>`).join("")}</svg>`;
};
const horaDe = (iso) => new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ });
const diaClave = (iso) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(iso));

let yo = null, otro = null, perfiles = [];
const msgs = new Map();          // id -> mensaje
const reacs = new Map();         // id mensaje -> Map(usuario -> emoji)
const urls = new Map();          // path -> Promise<url>
let canal = null, respondiendoA = null, hayMasViejos = true, cargandoViejos = false;
let otroOnline = false, otroEscribiendo = 0, otroLate = false;

function toast(t, ms = 2400) {
  const el = $("#toast"); el.textContent = t; el.classList.add("ver");
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("ver"), ms);
}
function vibrar(p = 12) { try { navigator.vibrate?.(p); } catch (_) {} }

// ================= Arranque =================
async function iniciar() {
  MV.aplicarPreferencias(); MV.instalarSalidas(); MV.instalarMicro();
  if (MV.introDeseada()) splash();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  aplicarTema(localStorage.getItem("np-tema") || temaDeHoy(null));
  const [{ data: { session } }] = await Promise.all([sb.auth.getSession(), recuperar()]);
  if (session) { await cargarPerfiles(); flujo(); }
  else pantallaElegir();
}

async function cargarPerfiles() {
  const { data: { user } } = await sb.auth.getUser();
  const { data } = await sb.from("perfiles").select("*");
  perfiles = data || [];
  yo = perfiles.find((p) => p.id === user?.id) || null;
  otro = perfiles.find((p) => p.id !== user?.id) || null;
  if (!yo) { await sb.auth.signOut(); return pantallaElegir(); }
}
const cumpleGianna = () => { const g = perfiles.find((p) => p.usuario === "gianna"); return g?.nacimiento ? g.nacimiento.slice(5) : null; };
function temaActual() { return localStorage.getItem("np-tema") || temaDeHoy(cumpleGianna()); }

function flujo() {
  if (!yo) return;
  aplicarTema(temaActual());
  if (yo.usuario === "gianna" && !yo.bienvenida_vista) return pantallaBienvenida(false);
  if (!yo.nacimiento) return pantallaSigno();
  pantallaChat();
}

// ================= Ingreso con PIN =================
function pantallaElegir() {
  const guardado = localStorage.getItem("np-usuario");
  if (guardado) return pantallaPin(guardado);
  app.innerHTML = "";
  const el = h(`<div class="centro">
    <div class="logo">🌹</div>
    <h1 class="titulo">Nuestro planeta</h1>
    <p class="sub">Un rincón chiquito, solo para dos.</p>
    <p class="sub" style="margin-top:14px">¿Quién sos?</p>
    <div class="elegir">
      <button data-u="nico"><span>${AVATAR.nico}</span>Nico</button>
      <button data-u="gianna"><span>${AVATAR.gianna}</span>Gianna</button>
    </div></div>`);
  el.querySelectorAll("[data-u]").forEach((b) => b.onclick = () => { localStorage.setItem("np-usuario", b.dataset.u); pantallaPin(b.dataset.u); });
  app.append(el);
}

async function pantallaPin(usuario) {
  app.innerHTML = `<div class="centro"><div class="logo">${AVATAR[usuario]}</div><p class="sub">Un segundito…</p></div>`;
  let existe = true;
  try {
    const { data } = await sb.functions.invoke("registrar", { body: { accion: "estado" } });
    existe = !!data?.[usuario];
  } catch (_) {}
  let paso = existe ? "entrar" : "crear", pin = "", primero = "";
  const textos = {
    entrar: [`Hola, ${NOMBRE[usuario]}`, "Poné tu PIN"],
    crear: [`Hola, ${NOMBRE[usuario]} ✨`, "Elegí tu PIN secreto (4 a 6 números). Solo vos lo vas a saber."],
    confirmar: ["Una vez más", "Repetí el PIN para confirmarlo"],
  };
  app.innerHTML = "";
  const el = h(`<div class="centro">
    <div class="logo">${AVATAR[usuario]}</div>
    <h1 class="titulo" id="t"></h1><p class="sub" id="s"></p>
    <div class="puntos" id="p"></div>
    <div class="teclado">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-n="${n}">${n}</button>`).join("")}
      <button data-a="borrar" aria-label="Borrar">⌫</button><button data-n="0">0</button><button data-a="ok" aria-label="Listo">✓</button>
    </div>
    <button class="link" id="otro">No soy ${NOMBRE[usuario]}</button></div>`);
  app.append(el);
  const pintar = () => {
    $("#t", el).textContent = textos[paso][0]; $("#s", el).textContent = textos[paso][1];
    $("#p", el).innerHTML = Array.from({ length: Math.max(4, pin.length) }, (_, i) => `<i class="${i < pin.length ? "lleno" : ""}"></i>`).join("");
  };
  const error = (msg) => { const p = $("#p", el); p.classList.remove("error"); void p.offsetWidth; p.classList.add("error"); vibrar([40, 30, 40]); pin = ""; pintar(); if (msg) toast(msg); };
  const listo = async () => {
    if (pin.length < 4) return error("Mínimo 4 números");
    if (paso === "crear") { primero = pin; pin = ""; paso = "confirmar"; return pintar(); }
    if (paso === "confirmar") {
      if (pin !== primero) { paso = "crear"; return error("No coinciden, probá de nuevo"); }
      const { data, error: e } = await sb.functions.invoke("registrar", { body: { accion: "crear", usuario, pin } });
      if (e || data?.error) { return error(data?.error === "ya_existe" ? "Ese usuario ya tiene PIN" : "No se pudo crear, probá de nuevo"); }
    }
    const { error: e2 } = await sb.auth.signInWithPassword({ email: `${usuario}@nuestro.chat`, password: `nc-${usuario}-${pin}-rosa` });
    if (e2) return error(/rate|many/i.test(e2.message) ? "Muchos intentos, esperá un ratito" : "PIN incorrecto");
    await cargarPerfiles(); flujo();
  };
  el.querySelectorAll("[data-n]").forEach((b) => b.onclick = () => { if (pin.length < 6) { pin += b.dataset.n; vibrar(); pintar(); } });
  el.querySelector('[data-a="borrar"]').onclick = () => { pin = pin.slice(0, -1); pintar(); };
  el.querySelector('[data-a="ok"]').onclick = listo;
  $("#otro", el).onclick = () => { localStorage.removeItem("np-usuario"); pantallaElegir(); };
  pintar();
}

// ================= Bienvenida para Gianna =================
function pantallaBienvenida(soloVer) {
  app.innerHTML = "";
  const el = h(`<div class="centro">
    <div class="rosa">🌹</div>
    <div class="carta">
      <blockquote>«Fue el tiempo que pasaste con tu rosa lo que la hizo tan importante.»</blockquote>
      <span class="autor">— El Principito</span>
      <p>Gianna:</p>
      <p>Dicen que en el mundo hay miles de rosas iguales. Pero el principito sabía que la suya era única, porque era la que él cuidaba, la que regaba cada día y la que lo esperaba en su planeta.</p>
      <p>Vos sos mi rosa entre todas las rosas. Y yo quiero ser siempre tu principito.</p>
      <p>Este lugar es nuestro planeta chiquito: acá van a vivir nuestras palabras, nuestras fotos y nuestras voces. Nadie más entra. Solo vos y yo.</p>
      <p class="firma">Bienvenida a casa.<br>Tu principito, Nico</p>
    </div>
    <button class="boton" id="seguir">${soloVer ? "Volver" : "Entrar a nuestro planeta ✨"}</button></div>`);
  app.append(el);
  $("#seguir", el).onclick = async () => {
    if (soloVer) return pantallaChat();
    await sb.from("perfiles").update({ bienvenida_vista: true }).eq("id", yo.id);
    yo.bienvenida_vista = true; flujo();
  };
}

// ================= "Elegí tu signo" (guarda la fecha de nacimiento) =================
function pantallaSigno() {
  app.innerHTML = "";
  const el = h(`<div class="centro">
    <div class="logo">✨</div>
    <h1 class="titulo">Personalicemos tu chat</h1>
    <p class="sub">Decime tu fecha de nacimiento y te armo tu tema con tu signo y tu horóscopo de cada día.</p>
    <input class="campo" type="date" id="f" max="${new Date().toISOString().slice(0, 10)}" min="1950-01-01">
    <button class="boton" id="ver">Ver mi signo</button>
    <div id="res"></div></div>`);
  app.append(el);
  $("#ver", el).onclick = async () => {
    const f = $("#f", el).value;
    if (!f) return toast("Elegí tu fecha 🙂");
    const s = signoDe(f), hz = horoscopoHoy(s);
    const { error } = await sb.from("perfiles").update({ nacimiento: f }).eq("id", yo.id);
    if (error) return toast("No se pudo guardar, probá de nuevo");
    yo.nacimiento = f; const p = perfiles.find((x) => x.id === yo.id); if (p) p.nacimiento = f;
    $("#ver", el).remove(); $("#f", el).remove();
    $("#res", el).append(h(`<div style="max-width:360px">
      <div class="signo-grande">${s.e}</div><h2 class="titulo" style="font-size:1.6rem">Sos ${s.n}</h2>
      <div class="tarjeta" style="text-align:left;margin-top:14px"><b>Hoy en el amor:</b> ${hz.amor}<br><b>Tu día:</b> ${hz.dia}</div>
      <button class="boton" id="entrar" style="margin-top:8px">Entrar al chat 💬</button></div>`));
    $("#entrar", el).onclick = flujo;
  };
}

// ================= Chat =================
async function pantallaChat() {
  app.innerHTML = "";
  const tema = temaActual();
  aplicarTema(tema);
  const banner = bannerDeHoy(tema, cumpleGianna());
  const otroU = yo.usuario === "nico" ? "gianna" : "nico";
  const el = h(`<div style="display:contents">
    <header class="cabecera">
      <button class="avatar" id="av" aria-label="Ver foto">${AVATAR[otroU]}</button>
      <div class="quien"><b>${NOMBRE[otroU]}</b><small id="estado"> </small></div>
      <button class="planeta-btn" id="contador" aria-label="Nuestro planeta"></button>
      <button class="icono" id="b-llamar" aria-label="Llamar">${LL.ICONO}</button>
      <button class="icono" id="b-menu" aria-label="Ajustes">⋮</button>
    </header>
    <div class="tira" id="tira"><button id="cuenta" class="chip cuenta" hidden></button><button id="chip-resumen" class="chip chip-resumen" hidden></button><button id="chip-tele" class="chip tele-chip" hidden></button><button id="pregunta" class="chip pregunta" hidden></button>${banner && localStorage.getItem("np-banner") !== banner ? `<button class="chip banner" id="b-banner">${esc(banner)}</button>` : ""}</div>
    <div id="aviso"></div>
    <main class="mensajes" id="lista"><button class="cargar-mas oculto" id="mas">Cargar mensajes anteriores</button></main>
    <div id="resp"></div>
    <footer class="compositor" id="comp"></footer>
  </div>`);
  app.append(el);
  // el saludo de la fecha se va con un toque y no vuelve
  $("#b-banner")?.addEventListener("click", (e) => { localStorage.setItem("np-banner", banner); e.currentTarget.remove(); });
  $("#b-menu").onclick = hojaMenu;
  $("#b-llamar").onclick = LL.llamar;
  $("#contador").onclick = pantallaLogros;
  $("#cuenta").onclick = () => G.hojaCuentas(ctxG(), pintarCuenta);
  $("#pregunta").onclick = abrirPregunta;
  $("#chip-resumen").onclick = () => RS.abrirResumen(ctxG(), RS.mesAnterior());
  pintarResumen();
  MV.observarReacciones($("#lista"));
  pintarPregunta();
  revisarRegalo(true);
  if (/^cumple/.test(tema) && !sessionStorage.getItem("np-petalos")) { sessionStorage.setItem("np-petalos", "1"); setTimeout(() => MV.chispas(innerWidth / 2, innerHeight / 3, "petalos"), 2300); }
  $("#av").onclick = () => verFotoPerfil(otro);
  pintarAvatar();
  armarCompositor();
  actualizarEstado();
  avisoPush(); limpiarAvisos(); marcarUltimaVez();
  msgs.clear(); reacs.clear(); hayMasViejos = true;
  await cargarMensajes();
  TL.iniciar({ ...ctxG(), canal: () => canal, otroOnline: () => otroOnline, presencia, alAbrir: () => abajo(true) }).catch(() => {});
  conectarTiempoReal();
  actualizarContador();
  reintentarPendientes();
  LL.iniciar(ctxG()).catch(() => {});
  // entró tocando "Dar un abrazo" en el aviso
  const pedido = new URLSearchParams(location.search).get("abrazar");
  if (pedido) { history.replaceState(null, "", location.pathname); responderAbrazo(pedido); }
  setTimeout(() => NO.revisarAbrazos(msgs.values(), ctxG()), document.getElementById("splash") ? 3200 : 700);
  pintarFondo();
  recuerdo();
  G.cargarCuentas(ctxG()).then(pintarCuenta);
  const lista = $("#lista");
  lista.addEventListener("scroll", () => { if (lista.scrollTop < 80) cargarViejos(); }, { passive: true });
  $("#mas").onclick = cargarViejos;
}

async function cargarMensajes() {
  const { data } = await sb.from("mensajes").select("*").order("creado", { ascending: false }).limit(50);
  const lista = (data || []).reverse();
  hayMasViejos = (data || []).length === 50;
  lista.forEach((m) => msgs.set(m.id, m));
  await Promise.all([cargarReacciones(lista.map((m) => m.id)), G.cargarVotos(ctxG(), lista.filter((m) => m.tipo === "encuesta").map((m) => m.id))]);
  renderTodo();
  abajo(true);
  marcarLeidos();
}
async function cargarReacciones(ids) {
  if (!ids.length) return;
  const { data } = await sb.from("reacciones").select("*").in("mensaje", ids);
  (data || []).forEach((r) => { if (!reacs.has(r.mensaje)) reacs.set(r.mensaje, new Map()); reacs.get(r.mensaje).set(r.usuario, r.emoji); });
}
async function cargarViejos() {
  if (!hayMasViejos || cargandoViejos) return;
  const orden = [...msgs.values()].sort((a, b) => a.creado.localeCompare(b.creado));
  if (!orden.length) return;
  cargandoViejos = true;
  const lista = $("#lista"), antes = lista.scrollHeight - lista.scrollTop;
  const { data } = await sb.from("mensajes").select("*").lt("creado", orden[0].creado).order("creado", { ascending: false }).limit(50);
  hayMasViejos = (data || []).length === 50;
  (data || []).forEach((m) => msgs.set(m.id, m));
  await Promise.all([cargarReacciones((data || []).map((m) => m.id)), G.cargarVotos(ctxG(), (data || []).filter((m) => m.tipo === "encuesta").map((m) => m.id))]);
  renderTodo();
  lista.scrollTop = lista.scrollHeight - antes;
  cargandoViejos = false;
}

function cercaDelFondo() { const l = $("#lista"); return l && l.scrollHeight - l.scrollTop - l.clientHeight < 160; }
function abajo(forzar) { const l = $("#lista"); if (l && (forzar || cercaDelFondo())) requestAnimationFrame(() => { l.scrollTop = l.scrollHeight; }); }

function etiquetaDia(clave) {
  const hoy = diaClave(new Date()), ayer = diaClave(new Date(Date.now() - 864e5));
  if (clave === hoy) return "Hoy"; if (clave === ayer) return "Ayer";
  const [y, m, d] = clave.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
}
function renderTodo() {
  const lista = $("#lista"); if (!lista) return;
  const mas = $("#mas"); lista.innerHTML = ""; lista.append(mas);
  mas.classList.toggle("oculto", !hayMasViejos);
  let ultimo = null;
  [...msgs.values()].sort((a, b) => a.creado.localeCompare(b.creado)).forEach((m) => {
    const c = diaClave(m.creado);
    if (c !== ultimo) { lista.append(h(`<div class="dia">${etiquetaDia(c)}</div>`)); ultimo = c; }
    lista.append(nodoMensaje(m));
  });
  if (!msgs.size) lista.append(h(`<div class="dia" style="margin-top:30vh">Mandá el primer mensaje y arranca el contador ✨</div>`));
}
function agregarAlFinal(m) {
  const lista = $("#lista"); if (!lista) return;
  const fondo = cercaDelFondo() || m.autor === yo.id;
  const orden = [...msgs.values()].sort((a, b) => a.creado.localeCompare(b.creado));
  const previo = orden[orden.indexOf(m) - 1];
  if (orden.length === 1) return renderTodo(), abajo(true);
  if (orden[orden.length - 1] !== m) return renderTodo();
  if (!previo || diaClave(previo.creado) !== diaClave(m.creado)) lista.append(h(`<div class="dia">${etiquetaDia(diaClave(m.creado))}</div>`));
  const n = nodoMensaje(m); n.classList.add("nueva");
  const ahora = performance.now();
  agregarAlFinal._tanda = ahora - (agregarAlFinal._t || 0) < 400 ? (agregarAlFinal._tanda || 0) + 1 : 0;
  agregarAlFinal._t = ahora;
  if (agregarAlFinal._tanda) n.style.animationDelay = `${Math.min(agregarAlFinal._tanda, 6) * 45}ms`;
  lista.append(n);
  if (fondo) abajo(true);
}
function refrescarNodo(id) {
  const viejo = document.querySelector(`.fila[data-id="${id}"]`), m = msgs.get(id);
  if (!viejo || !m) return;
  const n = nodoMensaje(m), video = viejo.querySelector(".ln-video");
  if (video && n.querySelector(".ln-tapa,.ln-video")) { viejo.querySelector(".pie")?.replaceWith(n.querySelector(".pie")); const a = viejo.querySelector(".reacciones"), c = n.querySelector(".reacciones"); a?.remove(); if (c) viejo.append(c); return; }
  viejo.replaceWith(n);
}

// A Gianna le gustan las cosas de a pares: un emoji solo se manda de a dos (un beso = dos besos)
function dePares(t) {
  const partes = [...new Intl.Segmenter("es", { granularity: "grapheme" }).segment(t.trim())].map((x) => x.segment);
  return partes.length === 1 && /\p{Extended_Pictographic}/u.test(partes[0]) ? partes[0] + partes[0] : t;
}
const soloEmoji = (t) => t && t.length <= 12 && /^(\p{Extended_Pictographic}|\p{Emoji_Component}|‍|️|\s)+$/u.test(t);
function resumen(m) {
  if (!m) return "Mensaje";
  if (m.borrado) return "Mensaje eliminado";
  if (m.tipo === "llamada") return LL.textoLlamada(m);
  return { foto: "📷 Foto", audio: "🎤 Audio", video: "🎬 Video", sticker: m.texto || "✨ Sticker", juego: m.texto || "🎮 Juego", musica: m.texto || "🎵 Canción", encuesta: `📊 ${m.texto || "Encuesta"}`, capsula: "💌 Cápsula del tiempo" }[m.tipo] || m.texto || "";
}
function nombreDe(id) { const p = perfiles.find((x) => x.id === id); return p ? NOMBRE[p.usuario] : ""; }

function nodoMensaje(m) {
  const mia = m.autor === yo.id;
  const fila = h(`<div class="fila ${mia ? "mia" : ""}" data-id="${m.id}"></div>`);
  const quien = perfiles.find((p) => p.id === m.autor)?.usuario || "";
  let clases = `burbuja ${mia ? "mia" : ""}`, cont = "";
  if (m.borrado) { clases += " borrado"; cont = `<span class="txt">🚫 Mensaje eliminado</span>`; }
  else {
    if (m.responde_a) {
      const r = msgs.get(m.responde_a);
      cont += `<div class="cita" data-ir="${m.responde_a}"><b>${esc(r ? nombreDe(r.autor) : "")}</b>${esc(resumen(r))}</div>`;
    }
    if (m.tipo === "texto") {
      if (soloEmoji(m.texto) && !m.responde_a) clases += " solo-emoji";
      const t = EN.textoConEnlaces(m, esc), tarjeta = EN.tarjetaEnlaceHTML(m, esc, true);
      if (tarjeta) clases += " es-enlace";
      cont += (t ? `<span class="txt">${t}</span>` : "") + tarjeta;
    } else if (m.tipo === "musica" && m.meta?.spotify) {
      clases += " es-musica";
      cont += tarjetaMusicaHTML(m.meta.spotify, esc);
    } else if (m.tipo === "encuesta") {
      clases += " es-encuesta";
      cont += G.tarjetaEncuestaHTML(m, ctxG());
    } else if (m.tipo === "llamada") {
      clases += " es-llamada";
      cont += LL.tarjetaHTML(m);
    } else if (m.tipo === "capsula") {
      clases += " es-capsula";
      cont += G.tarjetaCapsulaHTML(m, ctxG());
    } else if (m.tipo === "juego") {
      clases += " es-juego";
      const pj = partidas.get(m.meta?.partida);
      cont += `<div class="jg-slot" data-partida="${esc(m.meta?.partida || "")}">${pj ? tarjetaHTML(pj, ctxJuegos()) : `<div class="jg-tarjeta"><b>🎮 ${esc(nombreJuego(m.meta?.juego))}</b><div class="jg-est">Cargando…</div></div>`}</div>`;
      if (!pj && m.meta?.partida) cargarPartida(m.meta.partida);
    } else if (m.tipo === "foto") {
      const capas = m.meta?.capas || [];
      cont += capas.length
        ? `<div class="foto-capas"><img class="media cargando" data-path="${esc(m.archivo)}" alt="Foto">${capasHTML(capas)}</div>`
        : `<img class="media cargando" data-path="${esc(m.archivo)}" alt="Foto">`;
    }
    else if (m.tipo === "video") cont += `<video class="media cargando" data-path="${esc(m.archivo)}" preload="metadata" controls playsinline></video>`;
    else if (m.tipo === "audio") cont += audioHTML(m);
    else if (m.tipo === "sticker") {
      if (m.meta?.abrazo) { clases += " es-abrazo"; cont += NO.tarjetaAbrazoHTML(m, ctxG()); }
      else if (m.meta?.vale) { clases += " es-vale"; cont += NO.tarjetaValeHTML(m, ctxG()); }
      else if (m.meta?.giphy) {
        const g = m.meta.giphy;
        clases += " es-sticker";
        cont += `<img class="sticker ${g.tipo === "gifs" ? "gif-rect" : ""}" src="${esc(g.url)}" alt="${esc(m.texto || "GIF")}" style="aspect-ratio:${Number(g.w) || 1}/${Number(g.h) || 1}" loading="lazy">`;
      } else if (m.meta?.dados) {
        const [a, b] = m.meta.dados, suma = a + b;
        const res = a === b ? "¡Dobles!" : suma % 2 === 0 ? "¡Salió par!" : `Suma ${suma}`;
        clases += " es-dados";
        cont += `<div class="dados-card"><div class="dd">${DADO(a)}${DADO(b)}</div><div><b>${res}</b><small>${m.meta.para ? esc(m.meta.para) : `${a} y ${b}`}</small></div></div>`;
      } else if (m.meta?.pack) { clases += " es-sticker"; cont += `<img class="sticker" src="stickers/${encodeURIComponent(m.meta.pack)}/${encodeURIComponent(m.meta.id)}.webp" alt="${esc(m.texto || "Sticker")}">`; }
      else if (m.archivo) { clases += " es-sticker"; cont += `<img class="sticker${m.meta?.dibujo ? " dibujo" : ""}" data-path="${esc(m.archivo)}" alt="Sticker">`; }
      else { clases += " solo-emoji"; cont += `<span class="txt" style="font-size:4.2rem">${esc(m.texto)}</span>`; }
    }
  }
  if (!/solo-emoji|es-sticker/.test(clases)) clases += ` de-${quien}`;
  const tilde = m._pend ? (m._pend === "fallo" ? `<button class="reint">Sin enviar · Reintentar</button>` : `<span class="tilde" aria-label="enviando">🕓</span>`) : mia && !m.borrado ? `<span class="tilde ${m.leido ? "leido" : ""}" aria-label="${m.leido ? "visto" : "enviado"}">${m.leido ? ROSITA + ROSITA : "✓"}</span>` : "";
  const b = h(`<div class="${clases}">${cont}<div class="pie">${m.destacado && !m.borrado ? '<span class="estrella">⭐</span>' : ""}${m.editado && !m.borrado ? '<span class="editado">editado</span>' : ""}${horaDe(m.creado)}${tilde}</div></div>`);
  if (b.classList.contains("es-sticker") || b.classList.contains("solo-emoji")) { let x = 0; for (const c of m.id) x = (x * 31 + c.charCodeAt(0)) % 997; b.style.setProperty("--rot", `${(x % 7) - 3}deg`); }
  fila.append(b);
  const rs = reacs.get(m.id);
  if (rs && rs.size) fila.append(h(`<div class="reacciones">${[...rs.values()].join("")}</div>`));
  // cargar archivos
  b.querySelectorAll("[data-path]").forEach(async (x) => {
    const u = await urlFirmada(x.dataset.path);
    if (!u) return;
    x.src = u; x.onload = x.onloadeddata = () => x.classList.remove("cargando");
    if (x.tagName === "VIDEO") x.classList.remove("cargando");
  });
  b.querySelectorAll("img.cap-foto").forEach((img) => img.onclick = (e) => { e.stopPropagation(); verMedia(img.src, "foto"); });
  if (m.meta?.abrazo && !m.borrado) NO.activarAbrazo(b, m, ctxG());
  if (m.meta?.vale) b.querySelector("[data-vales]")?.addEventListener("click", (e) => { e.stopPropagation(); NO.pantallaVales(ctxG(), (m.meta.vale.accion === "regalo") === (m.autor === yo.id) ? "dados" : "mios"); });
  if (m._pend) b.querySelector(".reint")?.addEventListener("click", (e) => { e.stopPropagation(); reintentarPendientes(); });
  if (m.tipo === "texto" && !m.borrado && !m._pend) EN.activarEnlace(b, m, { sb, tele: TL.elegir, guardar: (id, vista) => { const x = msgs.get(id); if (x) { const f = cercaDelFondo(); x.meta = { ...(x.meta || {}), vista }; refrescarNodo(id); if (f) abajo(true); } } });
  if (m.tipo === "encuesta" && !m.borrado) G.activarEncuesta(b, m, ctxG());
  if (m.tipo === "capsula" && !m.borrado) G.activarCapsula(b, m, ctxG());
  if (m.tipo === "llamada") b.querySelector(".ll-tarjeta")?.addEventListener("click", (e) => { e.stopPropagation(); LL.llamar(); });
  b.querySelectorAll("img.media").forEach((img) => img.onclick = () => verMedia(img.src, "foto", m.meta?.capas, m.meta?.hd));
  const cita = b.querySelector(".cita");
  if (cita) cita.onclick = (e) => { e.stopPropagation(); const t = document.querySelector(`.fila[data-id="${cita.dataset.ir}"]`); t?.scrollIntoView({ behavior: "smooth", block: "center" }); };
  if (m.tipo === "audio" && !m.borrado) activarAudio(b, m);
  if (m.tipo === "musica" && m.meta?.spotify && !m.borrado) activarTarjetaMusica(b, m.meta.spotify, ctxMusica());
  if (m.tipo === "juego" && !m.borrado) b.addEventListener("click", (ev) => { if (ev.target.closest(".jg-abrir")) { const pj = partidas.get(m.meta?.partida); if (pj) abrirPartida(pj); } });
  if (!m.borrado && !m._pend) gestos(b, m);
  return fila;
}

function capasHTML(capas) {
  return (capas || []).filter((c) => /^https:\/\/media\d*\.giphy\.com\//.test(c.src) || /^https:\/\/i\.giphy\.com\//.test(c.src)).map((c) =>
    `<img class="capa" src="${esc(c.src)}" alt="" style="left:${Number(c.x) * 100}%;top:${Number(c.y) * 100}%;width:${Number(c.w) * 100}%;transform:translate(-50%,-50%) rotate(${Number(c.r) || 0}deg)">`).join("");
}
function urlFirmada(path) {
  if (!path) return Promise.resolve(null);
  if (!urls.has(path)) urls.set(path, sb.storage.from("media").createSignedUrl(path, 60 * 60 * 24 * 7).then(({ data }) => data?.signedUrl || null));
  return urls.get(path);
}

// ---- gestos: mantener apretado = menú, doble toque = ❤️, deslizar a la derecha = responder
function gestos(b, m) {
  let t = null, x0 = 0, y0 = 0, dx = 0, activo = false, ultimoToque = 0;
  b.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button,video,iframe")) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; activo = true;
    t = setTimeout(() => { activo = false; vibrar(20); menuMensaje(m); }, 480);
  });
  b.addEventListener("pointermove", (e) => {
    if (!activo) return;
    dx = e.clientX - x0; const dy = e.clientY - y0;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) clearTimeout(t);
    if (Math.abs(dy) > 30) { activo = false; b.style.transform = ""; return; }
    if (dx > 0) b.style.transform = `translateX(${Math.min(dx, 80)}px)`;
  });
  const fin = () => {
    clearTimeout(t);
    if (activo && dx > 60) { vibrar(); responder(m); }
    activo = false; b.style.transition = "transform .2s"; b.style.transform = "";
    setTimeout(() => (b.style.transition = ""), 200);
  };
  b.addEventListener("pointerup", (e) => {
    fin();
    if (Math.abs(dx) < 8 && !e.target.closest("button,video,img.media,a,.ln-tapa")) {
      const ahora = Date.now();
      if (ahora - ultimoToque < 300) { reaccionar(m, "❤️❤️"); ultimoToque = 0; } else ultimoToque = ahora;
    }
  });
  b.addEventListener("pointercancel", fin);
  b.addEventListener("contextmenu", (e) => { e.preventDefault(); clearTimeout(t); menuMensaje(m); });
}

function hoja(contenido) {
  const el = h(`<div class="hoja"><div class="hoja-cont"></div></div>`);
  const c = el.firstElementChild;
  typeof contenido === "string" ? (c.innerHTML = contenido) : c.append(contenido);
  el.addEventListener("click", (e) => { if (e.target === el) el.remove(); });
  document.body.append(el);
  MV.arrastrable(el);
  return el;
}

function menuMensaje(m) {
  const mia = m.autor === yo.id;
  const el = hoja(`
    <div class="emojis-reac">${["❤️", "💋", "😂", "😮", "😢", "🔥", "🥺", "🌹"].map((e) => `<button data-e="${e}${e}">${e}${e}</button>`).join("")}</div>
    <div class="opciones">
      <button data-a="resp">↩️ Responder</button>
      ${m.tipo === "texto" ? `<button data-a="copiar">📋 Copiar</button>` : ""}
      ${mia && m.tipo === "texto" ? `<button data-a="editar">✏️ Editar</button>` : ""}
      <button data-a="destacar">${m.destacado ? "☆ Quitar de destacados" : "⭐ Destacar"}</button>
      ${m.tipo === "foto" ? `<button data-a="sticker">✨ Guardar como sticker</button>` : ""}
      ${mia || m.tipo === "foto" || m.tipo === "video" ? `<button data-a="borrar" style="color:#ff8a8a">🗑️ Borrar para los dos</button>` : ""}
    </div>`);
  el.querySelectorAll("[data-e]").forEach((b) => b.onclick = () => { el.remove(); reaccionar(m, b.dataset.e); });
  el.querySelectorAll("[data-a]").forEach((b) => b.onclick = async () => {
    el.remove();
    if (b.dataset.a === "resp") responder(m);
    if (b.dataset.a === "copiar") { try { await navigator.clipboard.writeText(m.texto); toast("Copiado"); } catch (_) {} }
    if (b.dataset.a === "sticker") { await sb.from("stickers").insert({ archivo: m.archivo }); toast("Guardado en sus stickers ✨"); }
    if (b.dataset.a === "borrar") borrar(m);
    if (b.dataset.a === "editar") G.hojaEditar(ctxG(), m);
    if (b.dataset.a === "destacar") {
      const v = !m.destacado;
      const { data, error } = await sb.from("mensajes").update({ destacado: v }).eq("id", m.id).select().single();
      if (error) return toast("No se pudo");
      msgs.set(m.id, data); refrescarNodo(m.id);
      toast(v ? "Guardado en ⭐ Destacados" : "Sacado de destacados");
    }
  });
}

async function reaccionar(m, emoji) {
  const mias = reacs.get(m.id)?.get(yo.id);
  if (!reacs.has(m.id)) reacs.set(m.id, new Map());
  if (mias === emoji) { reacs.get(m.id).delete(yo.id); refrescarNodo(m.id); await sb.from("reacciones").delete().eq("mensaje", m.id).eq("usuario", yo.id); }
  else { reacs.get(m.id).set(yo.id, emoji); refrescarNodo(m.id); await sb.from("reacciones").upsert({ mensaje: m.id, usuario: yo.id, emoji }, { onConflict: "mensaje,usuario" }); }
}

async function borrar(m) {
  if (!confirmar("¿Borrar este mensaje para los dos?")) return;
  const { error } = await sb.from("mensajes").update({ borrado: true }).eq("id", m.id);
  if (error) return toast("No se pudo borrar");
  m.borrado = true; refrescarNodo(m.id);
  if (m.archivo) {
    const { count } = await sb.from("stickers").select("id", { count: "exact", head: true }).eq("archivo", m.archivo);
    if (!count) sb.storage.from("media").remove([m.archivo]);
  }
}
function confirmar(t) { return window.confirm(t); }

function responder(m) {
  respondiendoA = m;
  const r = $("#resp");
  r.innerHTML = "";
  r.append(h(`<div class="respondiendo"><span>↩️</span><div><b>${esc(nombreDe(m.autor))}</b> · ${esc(resumen(m))}</div><button class="icono" id="x-resp">✕</button></div>`));
  $("#x-resp").onclick = () => { respondiendoA = null; r.innerHTML = ""; };
  $("#txt")?.focus();
}

// ---- audio
function audioHTML(m) {
  const ondas = (m.meta?.ondas || Array.from({ length: 30 }, () => .3)).map((v) => `<i style="height:${Math.max(10, v * 100)}%"></i>`).join("");
  const d = Math.round(m.meta?.dur || 0);
  return `<div class="audio"><button aria-label="Reproducir">▶</button><div class="ondas">${ondas}</div><span class="dur">${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}</span></div>`;
}
let audioSonando = null;
function activarAudio(b, m) {
  const btn = b.querySelector(".audio button"), barras = [...b.querySelectorAll(".ondas i")], dur = b.querySelector(".dur");
  let a = null;
  btn.onclick = async (e) => {
    e.stopPropagation();
    if (!a) {
      a = new Audio(await urlFirmada(m.archivo));
      a.ontimeupdate = () => {
        const total = a.duration && isFinite(a.duration) ? a.duration : (m.meta?.dur || 1);
        const k = a.currentTime / total;
        barras.forEach((x, i) => x.classList.toggle("ok", i / barras.length <= k));
        const s = Math.floor(a.currentTime); dur.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      };
      a.onended = () => { btn.textContent = "▶"; barras.forEach((x) => x.classList.remove("ok")); };
      a.onpause = () => (btn.textContent = "▶");
      a.onplay = () => (btn.textContent = "❚❚");
    }
    if (a.paused) { if (audioSonando && audioSonando !== a) audioSonando.pause(); audioSonando = a; a.play(); } else a.pause();
  };
}

// ================= Compositor =================
function armarCompositor() {
  const comp = $("#comp");
  comp.innerHTML = "";
  comp.append(h(`<div style="display:contents">
    <div class="caja">
      <button class="icono" id="b-st" aria-label="Stickers">${ico("panda")}</button>
      <button class="icono" id="b-beso" aria-label="Mandar dos besos. Mantené apretado para más mimos">${ico("beso")}</button>
      <textarea id="txt" rows="1" placeholder="Mensaje…"></textarea>
      <button class="icono" id="b-adj" aria-label="Adjuntar">${ico("clip")}</button>
      <button class="icono" id="b-mas" aria-label="Más">${MAS}</button>
    </div>
    <button class="enviar" id="b-env" aria-label="Grabar audio">${ico("microfono")}</button>
    <input type="file" id="f-gal" accept="image/*,video/*" multiple hidden>
    <input type="file" id="f-cam" accept="image/*" capture="environment" hidden>
  </div>`));
  const txt = $("#txt"), env = $("#b-env");
  let ultimoAviso = 0, ultimoBorrador = null;
  const ajustar = () => {
    txt.style.height = "auto"; txt.style.height = Math.min(txt.scrollHeight, 130) + "px";
    const hay = txt.value.trim().length > 0;
    comp.classList.toggle("con-texto", hay);
    if (txt.value !== ultimoBorrador) { ultimoBorrador = txt.value; guardar("np-borrador", txt.value); }
    if (env.dataset.modo !== String(hay)) { env.dataset.modo = String(hay); env.innerHTML = ico(hay ? "enviar" : "microfono"); } env.setAttribute("aria-label", hay ? "Enviar" : "Grabar audio");
  };
  txt.addEventListener("input", () => {
    ajustar();
    if (Date.now() - ultimoAviso > 2000 && canal) { ultimoAviso = Date.now(); canal.send({ type: "broadcast", event: "escribiendo", payload: { u: yo.usuario } }); }
  });
  // lo que quedó a medio escribir sigue ahí al volver
  try { const bo = localStorage.getItem("np-borrador"); if (bo) { txt.value = bo; ajustar(); } } catch (_) {}
  txt.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && matchMedia("(pointer:fine)").matches) { e.preventDefault(); env.click(); } });
  env.onclick = async () => {
    const t = txt.value.trim();
    if (!t) return grabarAudio();
    txt.value = ""; ajustar(); txt.focus();
    const cmd = t.match(/^\/(musica|música|m)\b\s*(.*)$/i);
    if (cmd) { cmd[2].trim() ? compartirPorComando(ctxMusica(), cmd[2].trim()) : hojaMusica(ctxMusica()); return; }
    await enviar({ tipo: "texto", texto: dePares(t) });
  };
  $("#b-adj").onclick = () => {
    const el = hoja(`<h3>📎 Mandar</h3><div class="opciones"><button data-a="gal">🖼️ Foto o video de la galería</button><button data-a="cam">📷 Sacar una foto</button></div>`);
    el.querySelector('[data-a="gal"]').onclick = () => { el.remove(); $("#f-gal").click(); };
    el.querySelector('[data-a="cam"]').onclick = () => { el.remove(); $("#f-cam").click(); };
  };
  $("#b-mas").onclick = hojaMas;
  $("#b-st").onclick = hojaStickers;
  const beso = $("#b-beso");
  let tBeso = null, fueLatido = false;
  beso.addEventListener("pointerdown", () => { fueLatido = false; tBeso = setTimeout(() => { fueLatido = true; vibrar(20); hojaMimos(); }, 480); });
  ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => beso.addEventListener(ev, () => clearTimeout(tBeso)));
  beso.addEventListener("contextmenu", (e) => e.preventDefault());
  beso.onclick = () => { if (fueLatido) return; vibrar([20, 60, 20]); enviar({ tipo: "sticker", texto: "💋💋" }); };
  const alElegir = async (e) => { const fs = [...e.target.files]; e.target.value = ""; for (const f of fs) await enviarArchivo(f); };
  $("#f-gal").onchange = alElegir; $("#f-cam").onchange = alElegir;
}

// Lo que se escribe aparece al toque y queda guardado en el celu hasta que llega: si se corta internet, sale solo cuando vuelve
const enVuelo = new Set();
const leerPendientes = () => { try { return JSON.parse(localStorage.getItem("np-pendientes") || "[]").filter((f) => f.autor === yo?.id); } catch (_) { return []; } };
const guardarPendientes = (l) => guardar("np-pendientes", JSON.stringify(l));
function mostrarPendiente(f) {
  const m = { leido: null, borrado: false, meta: {}, editado: null, destacado: false, archivo: null, ...f, creado: f._t || new Date().toISOString(), _pend: "yendo" };
  delete m._t; msgs.set(m.id, m); agregarAlFinal(m);
}
async function despachar(f) {
  if (enVuelo.has(f.id)) return null;
  enVuelo.add(f.id);
  const { _t, ...fila } = f;
  const marcar = (v) => { const m = msgs.get(f.id); if (m?._pend && m._pend !== v) { const fondo = cercaDelFondo(); m._pend = v; refrescarNodo(f.id); if (fondo) abajo(true); } };
  marcar("yendo");
  let { data, error } = await sb.from("mensajes").insert(fila).select().single().then((x) => x, (e) => ({ error: e }));
  if (error?.code === "23505") ({ data, error } = await sb.from("mensajes").select("*").eq("id", f.id).single()); // ya había llegado
  enVuelo.delete(f.id);
  if (error || !data) { marcar("fallo"); return null; }
  guardarPendientes(leerPendientes().filter((x) => x.id !== f.id));
  msgs.set(data.id, data); refrescarNodo(data.id);
  contadorPronto();
  return data;
}
async function reintentarPendientes() { if (yo && $("#lista")) for (const f of leerPendientes()) { if (!msgs.has(f.id)) mostrarPendiente(f); await despachar(f); } }
addEventListener("online", () => { reintentarPendientes(); if (yo && $("#lista")) sincronizar(); });
setInterval(() => { if (yo && !document.hidden && leerPendientes().length) reintentarPendientes(); }, 15000);

// el aviso al otro celu lo manda la base cuando el mensaje queda guardado
async function enviar(datos, { aviso } = {}) {
  if (aviso) datos = { ...datos, meta: { ...(datos.meta || {}), aviso } };
  const fila = { ...datos, autor: yo.id, responde_a: respondiendoA?.id || null };
  if (respondiendoA) { respondiendoA = null; $("#resp").innerHTML = ""; }
  if (datos.tipo === "texto") {
    const f = { ...fila, id: crypto.randomUUID(), _t: new Date().toISOString() };
    guardarPendientes([...leerPendientes(), f]);
    mostrarPendiente(f); efectoPorTexto(f.texto);
    return despachar(f);
  }
  const { data, error } = await sb.from("mensajes").insert(fila).select().single();
  if (error) { toast("No se pudo enviar 😕"); return null; }
  if (!msgs.has(data.id)) { msgs.set(data.id, data); agregarAlFinal(data); }
  contadorPronto();
  return data;
}

function marcadorSubiendo(texto) {
  const n = h(`<div class="fila mia"><div class="burbuja mia" style="opacity:.75">⏳ ${esc(texto)}</div></div>`);
  $("#lista").append(n); abajo(true);
  return n;
}
async function subir(blob, ext, tipoMime) {
  const path = `${yo.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await sb.storage.from("media").upload(path, blob, { contentType: tipoMime, cacheControl: "31536000" });
  if (error) throw error;
  return path;
}
async function comprimirImagen(file, max = 1600, calidad = .82) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), hh = Math.round(bmp.height * k);
  const c = document.createElement("canvas"); c.width = w; c.height = hh;
  c.getContext("2d").drawImage(bmp, 0, 0, w, hh);
  const blob = await new Promise((r) => c.toBlob(r, "image/webp", calidad));
  return { blob, w, h: hh };
}
async function enviarArchivo(f) {
  if (f.type.startsWith("image/")) {
    let editada;
    try { editada = await abrirEditor(f, { h, esc, paquetes: listaPaquetes, paquete }); }
    catch (_) {
      editada = await comprimirImagen(f).then((r) => ({ ...r, capas: [] })).catch(() => null);
      if (editada) { const g = await comprimirImagen(f, 4096, .9).catch(() => null); if (g && Math.max(g.w, g.h) > 1600 * 1.2) editada.hd = g; }
    }
    if (!editada) return;
    const marca = marcadorSubiendo("Enviando foto…");
    try {
      const path = await subir(editada.blob, "webp", "image/webp");
      // versión grande para el zoom (si falla, la foto igual se manda)
      let hd = null;
      if (editada.hd) hd = await subir(editada.hd.blob, "webp", "image/webp").catch(() => null);
      marca.remove();
      const meta = { w: editada.w, h: editada.h };
      if (hd) meta.hd = hd;
      if (editada.capas?.length) meta.capas = editada.capas;
      await enviar({ tipo: "foto", archivo: path, meta });
    } catch (e) { marca.remove(); toast("No se pudo enviar la foto"); }
  } else if (f.type.startsWith("video/")) {
    if (f.size > 50 * 1024 * 1024) return toast("El video es muy pesado (máx. 50 MB). Probá uno más corto.", 4000);
    const marca = marcadorSubiendo("Enviando video…");
    try {
      const ext = (f.name.split(".").pop() || "mp4").toLowerCase();
      const path = await subir(f, ext, f.type);
      marca.remove();
      await enviar({ tipo: "video", archivo: path, meta: { peso: f.size } });
    } catch (e) { marca.remove(); toast("No se pudo enviar el video"); }
  }
}

// ---- grabar audio
async function grabarAudio() {
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (_) { return toast("Necesito permiso para usar el micrófono 🎤", 3500); }
  const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((t) => MediaRecorder.isTypeSupported(t)) || "";
  const rec = new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 });
  const partes = [], picos = [];
  const actx = new AudioContext(), an = actx.createAnalyser(); an.fftSize = 512;
  actx.createMediaStreamSource(stream).connect(an);
  const buf = new Uint8Array(an.fftSize);
  const comp = $("#comp"), antes = [...comp.children];
  antes.forEach((x) => x.classList.add("oculto"));
  const ui = h(`<div style="display:contents">
    <button class="icono" id="r-x" aria-label="Cancelar">🗑️</button>
    <div class="grabando"><span class="rec"></span><span id="r-t">0:00</span><div class="vivo" id="r-v">${"<i></i>".repeat(24)}</div></div>
    <button class="enviar" id="r-ok" aria-label="Enviar audio">➤</button></div>`);
  comp.append(ui);
  const barras = [...comp.querySelectorAll("#r-v i")];
  const t0 = Date.now();
  const iv = setInterval(() => {
    an.getByteTimeDomainData(buf);
    let s = 0; for (const v of buf) s += ((v - 128) / 128) ** 2;
    const rms = Math.min(1, Math.sqrt(s / buf.length) * 4);
    picos.push(rms);
    barras.forEach((b, i) => { const v = picos[picos.length - barras.length + i] || 0; b.style.height = Math.max(8, v * 100) + "%"; });
    const seg = Math.floor((Date.now() - t0) / 1000);
    $("#r-t").textContent = `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, "0")}`;
    if (seg >= 300) $("#r-ok").click();
  }, 90);
  rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
  rec.start(250);
  vibrar(20);
  const terminar = () => new Promise((r) => { rec.onstop = r; rec.stop(); clearInterval(iv); stream.getTracks().forEach((t) => t.stop()); actx.close(); [...comp.children].forEach((x) => { if (antes.includes(x)) x.classList.remove("oculto"); else x.remove(); }); });
  $("#r-x").onclick = async () => { await terminar(); toast("Audio descartado"); };
  $("#r-ok").onclick = async () => {
    const dur = (Date.now() - t0) / 1000;
    await terminar();
    if (dur < .8) return toast("Muy cortito 🙂");
    const tipoM = rec.mimeType || "audio/webm";
    const blob = new Blob(partes, { type: tipoM });
    const n = 36, ondas = [];
    for (let i = 0; i < n; i++) { const tramo = picos.slice(Math.floor(i * picos.length / n), Math.floor((i + 1) * picos.length / n)); ondas.push(tramo.length ? Math.max(...tramo) : .1); }
    const mx = Math.max(...ondas, .05);
    const marca = marcadorSubiendo("Enviando audio…");
    try {
      const path = await subir(blob, tipoM.includes("mp4") ? "m4a" : "webm", tipoM.split(";")[0]);
      marca.remove();
      await enviar({ tipo: "audio", archivo: path, meta: { dur, ondas: ondas.map((v) => +(v / mx).toFixed(2)) } });
    } catch (_) { marca.remove(); toast("No se pudo enviar el audio"); }
  };
}

// ---- stickers
const EMOJIS = ["❤️", "🥰", "😘", "😍", "🫶", "🥺", "😂", "🤣", "😭", "😡", "😴", "🤗", "🙈", "😏", "🌹", "🌙", "⭐", "🦊", "🪐", "💌", "💋", "🔥", "🎄", "🎁", "🥂", "🎂", "👑", "🍕", "☕", "🧸", "🐱", "🐶"];
async function hojaStickers() {
  const el = hoja(`<div class="tabs"><button class="activo" data-t="pyr">🐼🌹 Panda y Rosa</button><button data-t="gif">GIFs</button><button data-t="emo">Emojis</button><button data-t="nuestros">Nuestros</button></div><div class="grilla-st" id="g"></div>
    <input type="file" id="f-st" accept="image/*" hidden>`);
  const g = $("#g", el);
  const mostrar = async (t) => {
    el.querySelectorAll("[data-t]").forEach((b) => b.classList.toggle("activo", b.dataset.t === t));
    g.innerHTML = "";
    g.className = t === "gif" ? "" : "grilla-st";
    if (t === "gif") {
      panelGiphy(g, (gif, tipo) => {
        el.remove();
        enviar({ tipo: "sticker", texto: tipo === "gifs" ? "GIF" : "Sticker", meta: { giphy: { url: gif.url, w: gif.w, h: gif.h, tipo } } });
      }, h, esc);
    } else if (t === "pyr") {
      const packs = await listaPaquetes();
      const actual = localStorage.getItem("np-pack") || packs[0]?.id || "garabato";
      const chips = h(`<div class="pack-chips">${packs.map((p) => `<button data-p="${esc(p.id)}" class="${p.id === actual ? "activo" : ""}">${esc(p.n)}</button>`).join("")}</div>`);
      chips.querySelectorAll("[data-p]").forEach((b) => b.onclick = () => { localStorage.setItem("np-pack", b.dataset.p); mostrar("pyr"); });
      g.append(chips);
      const lista = await paquete(actual);
      lista.forEach((st) => {
        const b = h(`<button title="${esc(st.t)}"><img src="stickers/${actual}/${st.id}.webp" alt="${esc(st.t)}" loading="lazy"></button>`);
        b.onclick = () => { el.remove(); enviar({ tipo: "sticker", texto: st.t, meta: { pack: actual, id: st.id } }); };
        g.append(b);
      });
    } else if (t === "emo") {
      EMOJIS.forEach((e) => { const b = h(`<button>${e}</button>`); b.onclick = () => { el.remove(); enviar({ tipo: "sticker", texto: e + e }); }; g.append(b); });
    } else {
      const mas = h(`<button class="mas" title="Crear sticker">➕</button>`);
      mas.onclick = () => $("#f-st", el).click();
      g.append(mas);
      const { data } = await sb.from("stickers").select("*").order("creado", { ascending: false });
      (data || []).forEach(async (s) => {
        const b = h(`<button><img alt="Sticker"></button>`); g.append(b);
        b.firstChild.src = await urlFirmada(s.archivo);
        b.onclick = () => { el.remove(); enviar({ tipo: "sticker", archivo: s.archivo }); };
        b.oncontextmenu = async (e) => { e.preventDefault(); if (confirmar("¿Sacar este sticker?")) { await sb.from("stickers").delete().eq("id", s.id); b.remove(); } };
      });
      if (!(data || []).length) g.append(h(`<p class="sub" style="grid-column:2/-1;align-self:center;text-align:left;font-size:.85rem">Tocá ➕ para hacer un sticker con una foto, o mantené apretada una foto del chat.</p>`));
    }
  };
  el.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => mostrar(b.dataset.t));
  $("#f-st", el).onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const { blob } = await comprimirImagen(f, 512, .9);
      const path = await subir(blob, "webp", "image/webp");
      await sb.from("stickers").insert({ archivo: path });
      toast("Sticker creado ✨"); mostrar("nuestros");
    } catch (_) { toast("No se pudo crear el sticker"); }
  };
  mostrar("pyr");
}
const paquetes = {};
let indicePaquetes = null;
function listaPaquetes() {
  if (!indicePaquetes) indicePaquetes = fetch("stickers/paquetes.json").then((r) => r.json()).catch(() => [{ id: "garabato", n: "Clásicos" }]);
  // los packs sorpresa aparecen recién desde su fecha (hora argentina)
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  return indicePaquetes.then((l) => l.filter((p) => !p.desde || hoy >= p.desde || yo?.usuario === "nico"));
}
async function paquete(nombre) {
  if (!paquetes[nombre]) paquetes[nombre] = fetch(`stickers/${nombre}/paquete.json`).then((r) => r.json()).catch(() => []);
  return paquetes[nombre];
}

// ================= Tiempo real, estado y leídos =================
function conectarTiempoReal() {
  if (canal) sb.removeChannel(canal);
  canal = sb.channel("sala", { config: { presence: { key: yo.usuario }, broadcast: { self: false } } })
    .on("postgres_changes", { event: "*", schema: "public", table: "mensajes" }, ({ eventType, new: n }) => {
      if (eventType === "INSERT") {
        const ya = msgs.get(n.id);
        if (ya) { if (ya._pend) { msgs.set(n.id, n); refrescarNodo(n.id); } return; }
        msgs.set(n.id, n); agregarAlFinal(n); contadorPronto(); NO.revisarAbrazos([n], ctxG());
        if (n.autor !== yo.id) { otroEscribiendo = 0; actualizarEstado(); marcarLeidos(); if (!document.hidden) { sonarLlegada(); if (n.tipo === "texto") efectoPorTexto(n.texto); } }
      } else if (eventType === "UPDATE") {
        if (msgs.has(n.id)) { msgs.set(n.id, n); refrescarNodo(n.id); } NO.revisarAbrazos([n], ctxG());
      }
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "reacciones" }, ({ eventType, new: n, old: o }) => {
      const r = eventType === "DELETE" ? o : n;
      if (!r?.mensaje || r.usuario === yo.id) return;
      if (!reacs.has(r.mensaje)) reacs.set(r.mensaje, new Map());
      eventType === "DELETE" ? reacs.get(r.mensaje).delete(r.usuario) : reacs.get(r.mensaje).set(r.usuario, r.emoji);
      refrescarNodo(r.mensaje);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "perfiles" }, ({ new: n }) => {
      if (!n?.id) return;
      const i = perfiles.findIndex((p) => p.id === n.id);
      i >= 0 ? (perfiles[i] = n) : perfiles.push(n);
      if (n.id !== yo.id) { const foto = n.foto !== otro?.foto; otro = n; actualizarEstado(); if (foto) pintarAvatar(); } else { const fondo = n.fondo !== yo.fondo; yo = n; if (fondo) pintarFondo(); }
    })
    .on("presence", { event: "sync" }, () => {
      const st = canal.presenceState();
      const suyo = Object.entries(st).find(([k]) => k !== yo.usuario)?.[1];
      otroOnline = !!suyo; otroLate = !!suyo?.some((x) => x.late);
      actualizarEstado();
      TL.presencia(Object.entries(st).some(([k, v]) => k !== yo.usuario && v.some((x) => x.tele)));
    })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "tele" }, ({ new: n }) => TL.recibir(n))
    .on("postgres_changes", { event: "*", schema: "public", table: "tele_videos" }, () => TL.recargarVideos())
    .on("broadcast", { event: "tele-reac" }, ({ payload }) => TL.reaccion(payload?.e))
    .on("broadcast", { event: "pregunta" }, () => { pintarPregunta(); hojaPreguntaAbierta?._pintar?.(); if (hojaPreguntaAbierta?.isConnected) return; toast(`💭 ${otro ? NOMBRE[otro.usuario] : ""} respondió la pregunta del día`, 3000); })
    .on("postgres_changes", { event: "*", schema: "public", table: "votos" }, ({ eventType, new: n, old: o }) => { const id = G.alCambiarVoto(eventType, n, o); if (id && msgs.has(id)) refrescarNodo(id); })
    .on("postgres_changes", { event: "*", schema: "public", table: "cuentas" }, ({ eventType, new: n, old: o }) => { G.alCambiarCuenta(eventType, n, o); pintarCuenta(); })
    .on("postgres_changes", { event: "*", schema: "public", table: "items" }, () => G.refrescarListas(ctxG()))
    .on("postgres_changes", { event: "*", schema: "public", table: "listas" }, () => G.refrescarListas(ctxG()))
    .on("postgres_changes", { event: "*", schema: "public", table: "partidas" }, ({ new: n }) => { if (n?.id) alActualizarPartida(n); })
    .on("broadcast", { event: "musica-juntos" }, ({ payload }) => payload?.s && recibirPropuesta(ctxMusica(), payload))
    .on("broadcast", { event: "musica-ok" }, ({ payload }) => payload?.s && cuentaYAbrir(ctxMusica(), payload.s, payload.t))
    .on("broadcast", { event: "musica-no" }, () => toast(`${otro ? NOMBRE[otro.usuario] : ""} ahora no puede 🙈`))
    .on("broadcast", { event: "zumbido" }, ({ payload }) => efectoZumbido(payload?.tipo, `${otro ? NOMBRE[otro.usuario] : ""} te mandó un ${payload?.tipo === "panda" ? "pisotón de panda" : "sacudón de rosa"}`))
    .on("broadcast", { event: "latido" }, () => latidoGrande(`${otro ? NOMBRE[otro.usuario] : ""} está pensando en vos`))
    .on("broadcast", { event: "escribiendo" }, () => {
      otroEscribiendo = Date.now(); actualizarEstado();
      setTimeout(actualizarEstado, 3200);
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "llamadas" }, ({ new: n }) => LL.cambio(n))
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "senales" }, ({ new: n }) => LL.senal(n))
    .on("postgres_changes", { event: "*", schema: "public", table: "vales" }, () => NO.refrescarVales())
    .subscribe(async (s) => { if (s !== "SUBSCRIBED") return; await presencia(); if (canal._ya) { sincronizar(); LL.revisar().catch(() => {}); } canal._ya = true; });
}

function presencia() { if (!document.hidden) return canal?.track({ desde: Date.now(), late: true, tele: TL.mirando() }); }
function actualizarEstado() {
  const el = $("#estado"); if (!el) return;
  // "en línea" necesita señales de vida recientes: si le mataron la app o se quedó sin internet, deja de figurar
  const conectado = otroOnline && (!otroLate || !otro?.ultima_vez || ahoraReal() - new Date(otro.ultima_vez) < 70000);
  $("#av")?.classList.toggle("online", conectado);
  el.classList.remove("escribiendo");
  if (!otro) { el.textContent = yo.usuario === "nico" ? "Esperando que Gianna entre por primera vez ✨" : "Esperando a Nico ✨"; return; }
  if (Date.now() - otroEscribiendo < 3000) { el.textContent = "escribiendo…"; el.classList.add("escribiendo"); return; }
  if (conectado) { el.textContent = "en línea"; return; }
  if (otro.ultima_vez) {
    const d = new Date(otro.ultima_vez), dia = diaClave(d), hoy = diaClave(ahoraReal()) === dia, ayer = diaClave(ahoraReal() - 864e5) === dia;
    el.textContent = `últ. vez ${hoy ? "" : ayer ? "ayer " : d.toLocaleDateString("es-AR", { day: "numeric", month: "short", timeZone: TZ }) + " "}${horaDe(d)}`;
  } else el.textContent = "";
}

async function marcarLeidos() {
  if (document.visibilityState !== "visible" || !otro) return;
  const pendientes = [...msgs.values()].filter((m) => m.autor === otro.id && !m.leido);
  if (!pendientes.length) return;
  const ahora = new Date().toISOString();
  pendientes.forEach((m) => (m.leido = ahora));
  const { error } = await sb.from("mensajes").update({ leido: ahora }).eq("autor", otro.id).is("leido", null).then((x) => x, (e) => ({ error: e }));
  if (error) pendientes.forEach((m) => (m.leido = null)); // se reintenta con el próximo mensaje o al volver a entrar
}

// La hora la pone el servidor: el reloj de cada celu puede estar corrido
let desfaseHora = 0;
async function marcarUltimaVez() {
  if (!yo) return;
  const t0 = Date.now(), { data } = await sb.rpc("latir").then((x) => x, () => ({})), t = +new Date(typeof data === "string" ? data : NaN);
  if (t) desfaseHora = t - (t0 + Date.now()) / 2;
}
const ahoraReal = () => Date.now() + desfaseHora;
document.addEventListener("visibilitychange", async () => {
  if (!yo || !$("#lista")) return;
  if (document.hidden) { marcarUltimaVez(); canal?.untrack(); }
  else { limpiarAvisos(); marcarUltimaVez(); presencia(); LL.revisar().catch(() => {}); await Promise.all([sincronizar(), refrescarOtro()]); marcarLeidos(); }
});
setInterval(() => { if (!document.hidden && $("#lista")) marcarUltimaVez(); }, 25000);
setInterval(() => { if (!document.hidden && $("#lista")) actualizarEstado(); }, 10000);
async function refrescarOtro() {
  if (!otro) return;
  const { data } = await sb.from("perfiles").select("ultima_vez").eq("id", otro.id).maybeSingle();
  if (data?.ultima_vez) { otro.ultima_vez = data.ultima_vez; actualizarEstado(); }
}
// al entrar ya no hacen falta los avisos que quedaron en la barra del celu
function limpiarAvisos() { navigator.serviceWorker?.getRegistration().then((r) => r?.getNotifications?.()).then((l) => l?.forEach((n) => n.close())).catch(() => {}); }
setInterval(() => { if (yo && $("#lista")) aplicarTema(temaActual()); }, 10 * 60000);

let sincronizando = false;
async function sincronizar() {
  if (sincronizando) return; sincronizando = true;
  try {
    const conocidos = [...msgs.values()].filter((m) => !m._pend).map((m) => m.creado), ultimo = conocidos.sort((a, b) => new Date(a) - new Date(b)).pop();
    const { data } = await sb.from("mensajes").select("*").order("creado", { ascending: false }).limit(50);
    let todo = data || [];
    // si pasaron más de 50 mensajes mientras no mirabas, trae también los del medio
    for (let i = 0; ultimo && i < 20 && todo.length && todo.length % 50 === 0 && new Date(todo[todo.length - 1].creado) > new Date(ultimo); i++) {
      const { data: mas } = await sb.from("mensajes").select("*").lt("creado", todo[todo.length - 1].creado).order("creado", { ascending: false }).limit(50);
      if (!mas?.length) break;
      todo = todo.concat(mas);
    }
    let cambios = false;
    todo.forEach((m) => { const v = msgs.get(m.id); if (!v || v._pend || v.leido !== m.leido || v.borrado !== m.borrado || v.texto !== m.texto || v.destacado !== m.destacado || JSON.stringify(v.meta) !== JSON.stringify(m.meta)) { msgs.set(m.id, m); cambios = true; } });
    const l = $("#lista");
    if (cambios && l) {
      const ids = todo.map((m) => m.id);
      for (let i = 0; i < ids.length; i += 100) await cargarReacciones(ids.slice(i, i + 100));
      const fondo = cercaDelFondo(), resto = l.scrollHeight - l.scrollTop;
      renderTodo();
      if (fondo) abajo(true); else l.scrollTop = l.scrollHeight - resto;
      NO.revisarAbrazos(msgs.values(), ctxG());
    }
  } finally { sincronizando = false; }
}

// ================= Contador de días =================
let contadorVisto = 0, contadorDia = "";
// el resumen recorre todos los mensajes: con una vez cada tanto alcanza
function contadorPronto() { if (Date.now() - contadorVisto > 10 * 60000 || contadorDia !== diaClave(new Date()) || msgs.size < 20) actualizarContador(); }
async function actualizarContador() {
  const el = $("#contador"); if (!el) return;
  contadorVisto = Date.now(); contadorDia = diaClave(new Date());
  const { data: est } = await sb.rpc("estadisticas");
  const r = calcular(est);
  const pet = petalosDe(r.diasHablados);
  const antes = Number(localStorage.getItem("np-dias-vistos") || 0);
  localStorage.setItem("np-dias-vistos", String(r.diasHablados));
  if (r.diasHablados > antes && antes > 0) setTimeout(() => { el.classList.add("crece"); MV.chispasEn(el, "polvo"); setTimeout(() => el.classList.remove("crece"), 900); }, 900);
  el.innerHTML = `<span class="pb-dibujo"><img class="pb-rosa" src="sprites/rosa-${pet === 0 ? 0 : pet <= 6 ? 1 : 2}.webp" alt=""><img class="pb-planeta" src="sprites/planeta.webp" alt=""></span><b>${r.diasHablados}</b>`;
  el.setAttribute("aria-label", `Nuestro planeta: ${r.diasHablados} días compartidos`);
  nuevos(r, yo.usuario).forEach((l, i) => setTimeout(() => festejarLogro(l), 600 + i * 2600));
}
function festejarLogro(l) {
  vibrar([30, 40, 30]);
  const el = h(`<div class="logro-pop"><span>${l.e}</span><div><small>¡Nuevo logro!</small><b>${esc(l.t)}</b></div></div>`);
  document.body.append(el);
  setTimeout(() => MV.chispasEn(el, "tinta"), 250);
  setTimeout(() => el.classList.add("fuera"), 2300);
  setTimeout(() => el.remove(), 2800);
}
async function pantallaLogros() {
  const el = h(`<div class="pantalla"><div class="barra-sup"><button class="icono" id="l-x">←</button><b>Nuestro planeta</b></div><div class="logros" id="lg"><p class="sub" style="margin:30px auto">Cargando…</p></div></div>`);
  document.body.append(el);
  $("#l-x", el).onclick = () => el.remove();
  const { data: est } = await sb.rpc("estadisticas");
  const r = calcular(est);
  const lg = $("#lg", el);
  const pet = petalosDe(r.diasHablados);
  // el mes en curso se lo puede adelantar solo Nico, para revisarlo
  const meses = [...new Set((est?.dias || []).map((d) => d.dia.slice(0, 7)))].filter((c) => c < RS.mesActual() || (c === RS.mesActual() && yo.usuario === "nico")).sort().reverse();
  // los planes del regalo de año nuevo quedan en el planeta cuando ella ya lo abrió
  const cielo27 = [...regalosMios, ...regalosArmados].find((g) => g.tipo === "anio" && g.visto);
  lg.innerHTML = `
    <div class="planeta-cont">${planetaSVG(r, true)}
      <p class="sub">${pet ? `Su rosa tiene ${pet} pétalos abiertos${pet < 12 ? ". Cada 2 días compartidos se abren 2 más, hasta 12" : " y no se cierra más"}.` : "La rosa se abre el primer día que hablen los dos."} Cada día compartido suma una estrella${r.logros.filter((l) => l.ok).length >= 4 ? ", y la panda ya vive en el planeta" : ". Con 4 logros llega la panda"}.</p></div>
    <div class="stats">
      <div><b>${r.diasHablados}</b><small>días compartidos</small></div>
      <div><b>${r.total.toLocaleString("es-AR")}</b><small>mensajes</small></div>
    </div>
    <p class="sub" style="margin:4px 6px 14px;font-size:.85rem">Cada día que los dos se escriben suma uno, y nunca se pierde. Tocá a los habitantes: cada uno te cuenta algo.</p>
    <button class="boton ci-boton" id="l-cielo">🌌 Ver nuestro cielo de momentos</button>
    ${meses.length ? `<h4 class="hab-tit">Nuestros meses</h4><div class="meses">${meses.map((c) => `<button data-mes="${c}">${RS.nombreMes(c)}${c === RS.mesActual() ? " (vista previa, solo vos)" : ""}</button>`).join("")}</div>` : ""}
    ${plantadoHTML(cielo27, ctxG())}
    <h4 class="hab-tit">Habitantes</h4>
    <p class="sub" style="margin:0 6px 10px;font-size:.85rem">Van llegando con los días en que hablan los dos (llevan ${r.diasHablados}). No se van nunca.</p>
    <div class="habitantes">${HABITANTES.map((x) => { const ok = r.diasHablados >= x.dias; return `<div class="hab-item ${ok ? "ok" : ""}" data-hab="${x.id}"><span>${!ok ? "❔" : x.id === "fanal" ? `<img src="sprites/rosa-2.webp" alt="">` : `<img src="sprites/${x.id}.webp" alt="">`}</span><b>${ok ? esc(x.n) : "¿Quién será?"}</b><small>${ok ? esc(x.d) : `Llega a los ${x.dias} días (faltan ${x.dias - r.diasHablados})`}</small></div>`; }).join("")}</div>
    <h4 class="hab-tit">Logros</h4>
    ${r.logros.map((l) => `<div class="logro ${l.ok ? "ok" : ""}"><span class="e">${l.ok ? l.e : "🔒"}</span><div class="info"><b>${esc(l.t)}</b><small>${esc(l.d)}</small>${l.ok ? "" : `<div class="barra"><i style="width:${Math.round((l.valor / l.meta) * 100)}%"></i></div>`}</div>${l.ok ? '<span class="chk">✓</span>' : `<small class="prog">${l.valor}/${l.meta}</small>`}</div>`).join("")}`;
  lg.querySelectorAll("[data-mes]").forEach((b) => b.onclick = () => RS.abrirResumen(ctxG(), b.dataset.mes, { previa: b.dataset.mes === RS.mesActual() }));
  lg.querySelectorAll("[data-des]").forEach((b) => b.onclick = () => { const d = cielo27.contenido.deseos[b.dataset.des]; hoja(`<h3>${esc(d.titulo)}</h3><p style="margin:0 4px 14px;font-size:1.1rem;line-height:1.5">${esc(d.texto)}</p>`); });
  const contar = (id) => {
    const x = HISTORIAS[id]; if (!x) return;
    const n = el.querySelector(`.planeta-cont [data-h="${id}"]`), caja = el.querySelector(".planeta-cont");
    caja.querySelector(".hab-globo")?.remove(); vibrar(15);
    if (n) { n.classList.remove("salta"); void n.getBoundingClientRect(); n.classList.add("salta"); MV.chispasEn(n, "polvo"); }
    const g = h(`<div class="hab-globo"><b>${esc(x[0])}</b><p>${esc(x[1])}</p></div>`);
    caja.querySelector("svg").after(g); clearTimeout(contar._t); contar._t = setTimeout(() => g.remove(), 6500);
  };
  el.querySelectorAll(".planeta-cont [data-h]").forEach((n) => n.addEventListener("click", () => contar(n.dataset.h)));
  el.querySelectorAll(".hab-item.ok").forEach((n) => n.onclick = () => { lg.scrollTo({ top: 0, behavior: "smooth" }); setTimeout(() => contar(n.dataset.hab), 350); });
  $("#l-cielo", el)?.addEventListener("click", () => CI.pantallaCielo(ctxCielo()));
  {
    const vistos = new Set(JSON.parse(localStorage.getItem("np-hab-vistos") || "[]"));
    const ahora = HABITANTES.filter((x) => r.diasHablados >= x.dias).map((x) => x.id);
    const nuevosH = ahora.filter((id) => !vistos.has(id));
    localStorage.setItem("np-hab-vistos", JSON.stringify(ahora));
    if (vistos.size || nuevosH.length < ahora.length || ahora.length <= 2) nuevosH.forEach((id, k) => setTimeout(() => {
      el.querySelectorAll(`[data-h="${id}"], [data-hab="${id}"]`).forEach((n) => n.classList.add("recien"));
      MV.chispasEn(el.querySelector(`.planeta-cont [data-h="${id}"]`), "polvo");
      if (k === 0) toast(`¡Llegó un habitante nuevo al planeta: ${HABITANTES.find((x) => x.id === id).n}!`, 3200);
    }, 500 + k * 700));
  }
}

let actxDing = null;
function sonarLlegada() {
  vibrar(40);
  try {
    actxDing = actxDing || new AudioContext();
    const t = actxDing.currentTime;
    [880, 1320].forEach((f, i) => {
      const o = actxDing.createOscillator(), g = actxDing.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * .09); g.gain.linearRampToValueAtTime(.12, t + i * .09 + .01); g.gain.exponentialRampToValueAtTime(.001, t + i * .09 + .25);
      o.connect(g).connect(actxDing.destination); o.start(t + i * .09); o.stop(t + i * .09 + .3);
    });
  } catch (_) {}
}

// ================= Dados para decidir =================
function hojaDados() {
  const el = hoja(`<h3>🎲 Dados para decidir</h3>
    <p class="sub" style="margin:0 4px 10px">¿Para qué tiran? Si sale par, gana el sí 🌹 (o lo que acuerden).</p>
    <input class="campo" id="d-para" maxlength="60" placeholder="quién elige la peli" style="max-width:none;margin-bottom:12px">
    <button class="boton" id="d-tirar" style="width:100%">Tirar los dados</button>`);
  const tirar = () => {
    const r = new Uint32Array(2); crypto.getRandomValues(r);
    const a = (r[0] % 6) + 1, b = (r[1] % 6) + 1;
    const para = $("#d-para", el).value.trim();
    el.remove(); vibrar([30, 40, 30, 40]);
    enviar({ tipo: "sticker", texto: `🎲 ${a} y ${b}`, meta: { dados: [a, b], para } });
  };
  $("#d-tirar", el).onclick = tirar;
  $("#d-para", el).addEventListener("keydown", (e) => { if (e.key === "Enter") tirar(); });
}

// ================= Juegos =================
const partidas = new Map();
let juegoAbierto = null;
function ctxJuegos() {
  return {
    yo, otro, sb, h, esc, toast, vibrar,
    nombre: (id) => (id === yo.id ? NOMBRE[yo.usuario] : nombreDe(id) || (otro ? NOMBRE[otro.usuario] : "")),
    ficha: (id) => AVATAR[perfiles.find((p) => p.id === id)?.usuario] || "⭐",
    enviar, alActualizar: alActualizarPartida, alCerrar: () => { juegoAbierto = null; },
    avisar: (texto, fuerte) => { if (texto) sb.functions.invoke("notificar", { body: { aviso: texto, fuerte } }).catch(() => {}); },
    todosLosStickers: async () => {
      const packs = await listaPaquetes(); const todos = [];
      for (const pk of packs) (await paquete(pk.id)).forEach((st) => todos.push(`stickers/${pk.id}/${st.id}.webp`));
      return todos;
    },
  };
}
function alActualizarPartida(n) {
  partidas.set(n.id, n);
  document.querySelectorAll(`.jg-slot[data-partida="${n.id}"]`).forEach((s) => (s.innerHTML = tarjetaHTML(n, ctxJuegos())));
  juegoAbierto?.refrescar(n);
}
const pidiendoPartidas = new Set();
async function cargarPartida(id) {
  if (pidiendoPartidas.has(id)) return;
  pidiendoPartidas.add(id);
  const { data } = await sb.from("partidas").select("*").eq("id", id).maybeSingle();
  pidiendoPartidas.delete(id);
  if (data) alActualizarPartida(data);
}
function abrirPartida(pj) { juegoAbierto = abrirJuego(pj, ctxJuegos()); }
function hojaJuegos() {
  const el = hoja(`<h3>🎮 ¿A qué jugamos?</h3><div class="jg-lista">${JUEGOS.map((j) => `<button data-j="${j.id}"><span>${j.e}</span><div><b>${j.n}</b><small>${esc(j.d)}</small></div></button>`).join("")}<button data-dados><span>${ico("dados")}</span><div><b>Dados para decidir</b><small>Si sale par, gana el sí</small></div></button></div>`);
  el.querySelector("[data-dados]").onclick = () => { el.remove(); hojaDados(); };
  el.querySelectorAll("[data-j]").forEach((b) => b.onclick = async () => {
    el.remove();
    const pj = await crearPartida(ctxJuegos(), b.dataset.j);
    if (pj) abrirPartida(pj);
  });
}
const MAS = `<svg class="ico-mas" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
// todo lo que dice "pienso en vos", junto
function hojaMimos() {
  const esNico = yo.usuario === "nico";
  const el = hoja(`<h3>Mimos</h3><div class="mimos">
    <button data-m="pedir" class="grande"><img class="ico" src="sprites/${esNico ? "panda" : "rosa"}-pide.webp" alt=""><b>Pedir un abrazo</b></button>
    <button data-m="abrazar" class="grande"><img class="ico" src="sprites/${esNico ? "panda" : "rosa"}-abraza.webp" alt=""><b>Dar un abrazo</b></button>
    <button data-m="besos">${ico("beso")}<b>Dos besos</b></button>
    <button data-m="latido">${ico("latido")}<b>Latido</b></button>
    <button data-m="zumbido"><img class="ico" src="sprites/${esNico ? "panda-salto" : "rosa-sacude"}.webp" alt=""><b>${esNico ? "Pisotón" : "Sacudón"}</b></button></div>`);
  const hacer = { besos: () => { vibrar([20, 60, 20]); enviar({ tipo: "sticker", texto: "💋💋" }); }, latido: mandarLatido, zumbido: mandarZumbido, pedir: () => NO.pedirAbrazo(ctxG()), abrazar: () => NO.mandarAbrazo(ctxG()) };
  el.querySelectorAll("[data-m]").forEach((b) => b.onclick = () => { el.remove(); hacer[b.dataset.m](); });
}
function hojaMas() {
  const grupos = [
    ["Nosotros", [["mimos", "latido", "Mimos"], ["vales", "vale", "Vales"], ["dibujo", "dibujo", "Dibujito"], ["fotos", "galeria", "Fotos"]]],
    ["Diversión", [["tele", "tele", "El tele"], ["juegos", "juegos", "Juegos"], ["musica", "musica", "Música"], ["horoscopo", "horoscopo", "Horóscopo"]]],
    ["Recuerdos y planes", [["buscar", "buscar", "Buscar"], ["destacados", "destacados", "Destacados"], ["cielo", "cielo", "Cielo"], ["capsula", "capsula", "Cápsula"], ["cuenta", "cuenta", "Cuenta"], ["listas", "listas", "Listas"], ["encuesta", "encuesta", "Encuesta"], ["pregunta", "pregunta", "Pregunta"]]],
  ];
  const el = hoja(`<div class="grilla-mas">${grupos.map(([t, l]) => `<h4>${t}</h4><div>${l.map(([a, i, n]) => `<button data-a="${a}">${i ? ico(i) : `<img class="ico" src="sprites/planeta.webp" alt="">`}${n}</button>`).join("")}</div>`).join("")}</div>`);
  el.querySelectorAll("[data-a]").forEach((b) => b.onclick = () => {
    el.remove();
    const a = b.dataset.a;
    if (a === "mimos") hojaMimos();
    if (a === "fotos") pantallaGaleria();
    if (a === "horoscopo") hojaHoroscopo();
    if (a === "vales") NO.pantallaVales(ctxG());
    if (a === "buscar") NO.pantallaBuscar(ctxG());
    if (a === "pregunta") abrirPregunta();
    if (a === "logros") pantallaLogros();
    if (a === "destacados") G.pantallaDestacados(ctxG());
    if (a === "cielo") CI.pantallaCielo(ctxCielo());
    if (a === "tele") TL.abrir();
    if (b.dataset.a === "juegos") hojaJuegos();
    if (b.dataset.a === "musica") hojaMusica(ctxMusica());
    if (b.dataset.a === "encuesta") G.hojaEncuesta(ctxG());
    if (b.dataset.a === "dibujo") G.abrirDibujo(ctxG());
    if (b.dataset.a === "capsula") G.hojaCapsula(ctxG());
    if (b.dataset.a === "cuenta") G.hojaCuentas(ctxG(), pintarCuenta);
    if (b.dataset.a === "listas") G.abrirListas(ctxG());
  });
}
let ultimoZumbido = 0;
function mandarZumbido() {
  if (Date.now() - ultimoZumbido < 8000) return toast("Esperá un poquito para mandar otro 😄");
  ultimoZumbido = Date.now();
  const tipo = yo.usuario === "nico" ? "panda" : "rosa";
  efectoZumbido(tipo, tipo === "panda" ? "¡Pisotón enviado!" : "¡Sacudón enviado!");
  canal?.send({ type: "broadcast", event: "zumbido", payload: { tipo } });
  sb.functions.invoke("notificar", { body: { aviso: `te mandó un ${tipo === "panda" ? "pisotón de panda" : "sacudón de rosa"}`, fuerte: true } }).catch(() => {});
}

// ================= Regalo de cumpleaños =================
let regalosMios = [], regalosArmados = [];
const abrirRegaloDe = (g, op) => (g.tipo === "anio" ? abrirAnio : RG.abrirRegalo)(ctxG(), g, op);
const nombreRegalo = (g) => (g.tipo === "anio" ? `Primer cielo del ${g.contenido?.anio || 2027}` : "Rosa de cumpleaños");
async function revisarRegalo(abrirSiNuevo) {
  try {
    regalosMios = await RG.buscarRegalos(ctxG());
    if (yo.usuario === "nico") regalosArmados = await RG.regalosQueArme(ctxG());
  } catch (_) { return; }
  const nuevo = regalosMios.find((g) => !g.visto);
  if (nuevo && abrirSiNuevo && !document.querySelector(".regalo, .llamada")) {
    // esperar a que termine la entrada con la rosa
    setTimeout(() => { if (!document.querySelector(".regalo, .llamada")) abrirRegaloDe(nuevo); }, document.getElementById("splash") ? 2400 : 400);
  }
}
// si la app está abierta a la medianoche, el regalo aparece solo
setInterval(() => { if ($("#lista") && yo?.usuario !== "nico" && !document.hidden && new Date().getMinutes() < 5) revisarRegalo(true); }, 15000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && yo && yo.usuario !== "nico" && $("#lista")) revisarRegalo(true); });

// ================= Cielo, pregunta del día y animaciones =================
let hojaPreguntaAbierta = null;
function ctxCielo() {
  return {
    ...ctxG(),
    hitos: async () => {
      const { data: est } = await sb.rpc("estadisticas");
      if (!est?.primero) return [];
      const ini = new Date(est.primero), out = [];
      for (const n of [7, 30, 50, 100, 150, 200, 300, 365, 500, 730, 1000]) {
        const f = new Date(ini.getTime() + n * 864e5);
        if (f <= new Date()) out.push({ tipo: "hito", titulo: n === 365 ? "¡Un año de nuestro planeta!" : n === 730 ? "¡Dos años de nuestro planeta!" : `Cumplimos ${n} días acá`, fecha: f.toISOString(), ref: `hito:${n}` });
      }
      return out;
    },
    avisarRespuesta: () => {
      canal?.send({ type: "broadcast", event: "pregunta", payload: {} });
      sb.functions.invoke("notificar", { body: { aviso: "respondió la pregunta del día" } }).catch(() => {});
    },
  };
}
async function pintarPregunta() {
  const b = $("#pregunta"); if (!b) return;
  await CI.estadoPregunta(ctxCielo());
  b.hidden = CI.yaRespondi();
  b.textContent = CI.textoChip(otro ? NOMBRE[otro.usuario] : yo.usuario === "nico" ? "Gianna" : "Nico");
}
async function abrirPregunta() { hojaPreguntaAbierta = await CI.hojaPregunta(ctxCielo(), pintarPregunta); }
function hojaMovimiento() {
  const v = (k, d) => localStorage.getItem(k) || d;
  const op = (k, d, ops) => `<div class="mv-op" data-k="${k}">${ops.map(([val, txt]) => `<button data-v="${val}" class="${v(k, d) === val ? "sel" : ""}">${txt}</button>`).join("")}</div>`;
  const el = hoja(`<h3>🎬 Animaciones y efectos</h3>
    <label class="g-label">Animaciones</label>${op("np-mov", "normal", [["normal", "✨ Normales"], ["reducido", "🍃 Reducidas"]])}
    <p class="sub g-sub">Reducidas: sin partículas ni movimientos grandes. Si el celu tiene activado “quitar animaciones”, se reducen solas.</p>
    <label class="g-label">Temblor de pantalla con el zumbido</label>${op("np-temblor", "si", [["si", "📳 Sí"], ["no", "🚫 No"]])}
    <label class="g-label">La rosa al entrar</label>${op("np-intro", "sesion", [["sesion", "Cada vez que abro"], ["dia", "Una vez por día"], ["nunca", "Nunca"]])}`);
  el.querySelectorAll(".mv-op button").forEach((b) => b.onclick = () => {
    const k = b.parentElement.dataset.k;
    localStorage.setItem(k, b.dataset.v);
    b.parentElement.querySelectorAll("button").forEach((x) => x.classList.toggle("sel", x === b));
    MV.aplicarPreferencias(); aplicarTema(temaActual());
  });
}

// ================= Gadgets =================
function ctxG() {
  return {
    sb, h, esc, toast, hoja, confirmar, vibrar, enviar, subir, comprimirImagen, urlFirmada, lluvia, yo,
    usuarioDe: (id) => perfiles.find((p) => p.id === id)?.usuario || "",
    fotoDe: (u) => perfiles.find((p) => p.usuario === u)?.foto,
    nombreDe, resumen, idOtro: () => otro?.id,
    nombreOtro: () => (otro ? NOMBRE[otro.usuario] : yo.usuario === "nico" ? "Gianna" : "Nico"),
    refrescar: (id) => refrescarNodo(id),
    actualizado: (m) => { msgs.set(m.id, m); refrescarNodo(m.id); },
    avisar: (texto) => sb.functions.invoke("notificar", { body: { aviso: texto } }).catch(() => {}),
    irA: (id) => { const t = document.querySelector(`.fila[data-id="${id}"]`); if (!t) return false; t.scrollIntoView({ behavior: "smooth", block: "center" }); t.classList.add("resaltada"); setTimeout(() => t.classList.remove("resaltada"), 1800); return true; },
  };
}
function pintarCuenta() {
  const b = $("#cuenta"); if (!b) return;
  const c = G.proximaCuenta();
  b.hidden = !c || new Date(c.fecha) - Date.now() > 31 * 864e5; b.textContent = G.textoCuenta(c);
}
setInterval(() => { pintarCuenta(); pintarResumen(); }, 60000);
function pintarResumen() {
  const b = $("#chip-resumen"); if (!b || !yo) return;
  b.hidden = !RS.hayNuevo(yo ? ctxG() : null); b.textContent = `Nuestro ${RS.nombreMes(RS.mesAnterior())} ya está`;
}
// cápsulas: refresca la cuenta de las cerradas y festeja cuando una se abre con el chat abierto
setInterval(() => {
  if (!$("#lista")) return;
  for (const m of msgs.values()) {
    if (m.tipo !== "capsula" || m.borrado) continue;
    const abierta = G.capsulaAbierta(m);
    if (!abierta) { m._cerrada = true; refrescarNodo(m.id); }
    else if (m._cerrada) { m._cerrada = false; refrescarNodo(m.id); lluvia(["💌", "✨", "🌹"]); toast("¡Se abrió una cápsula del tiempo! 💌", 3500); }
  }
}, 30000);

// ================= Música =================
function ctxMusica() {
  return {
    sb, h, esc, toast, enviar, hoja, confirmar, yo,
    canal: () => canal,
    otroOnline: () => otroOnline,
    nombreOtro: () => (otro ? NOMBRE[otro.usuario] : yo.usuario === "nico" ? "Gianna" : "Nico"),
    avisar: (texto) => sb.functions.invoke("notificar", { body: { aviso: texto } }).catch(() => {}),
  };
}

async function responderAbrazo(id) {
  const m = msgs.get(id) || (await sb.from("mensajes").select("*").eq("id", id).maybeSingle()).data;
  if (m && !m.borrado && m.autor !== yo.id && m.meta?.abrazo) NO.darAbrazo(m, ctxG());
}
navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data?.atender && yo && $("#lista")) LL.revisar(e.data.atender).catch(() => {}); if (e.data?.abrazar && yo && $("#lista")) responderAbrazo(e.data.abrazar); });

// ================= Latido =================
let ultimoLatido = 0;
function mandarLatido() {
  if (Date.now() - ultimoLatido < 4000) return;
  ultimoLatido = Date.now();
  latidoGrande("Le mandaste un latido");
  canal?.send({ type: "broadcast", event: "latido", payload: {} });
  sb.functions.invoke("notificar", { body: { latido: true } }).catch(() => {});
}

// ================= Fondo del chat =================
function pintarFondo() {
  const f = $("#fondo-foto"); if (!f) return;
  if (!yo?.fondo) { f.classList.remove("ver"); return; }
  urlFirmada(yo.fondo).then((u) => { if (u) { f.style.backgroundImage = `url("${u}")`; f.classList.add("ver"); } });
}
function hojaFondo() {
  const el = hoja(`<h3>🖼️ Fondo del chat</h3><p class="sub" style="margin:0 4px 10px">Elegí una foto: queda suave y difuminada detrás del chat. Solo cambia en tu celu (ella elige el suyo).</p><div class="opciones">
    <button data-a="elegir">📷 Elegir una foto</button>${yo.fondo ? `<button data-a="quitar">✕ Quitar el fondo</button>` : ""}</div>`);
  el.querySelectorAll("[data-a]").forEach((b) => b.onclick = async () => {
    el.remove();
    if (b.dataset.a === "quitar") {
      const viejo = yo.fondo; await sb.from("perfiles").update({ fondo: null }).eq("id", yo.id); yo.fondo = null; pintarFondo();
      if (viejo) sb.storage.from("media").remove([viejo]);
      return;
    }
    const inp = h(`<input type="file" accept="image/*" hidden>`); document.body.append(inp);
    inp.onchange = async () => {
      const f = inp.files[0]; inp.remove(); if (!f) return;
      toast("Poniendo tu fondo…");
      try {
        const { blob } = await comprimirImagen(f, 1280, .8);
        const path = `fondos/${yo.id}-${Date.now()}.webp`;
        const { error } = await sb.storage.from("media").upload(path, blob, { contentType: "image/webp" });
        if (error) throw error;
        const viejo = yo.fondo;
        await sb.from("perfiles").update({ fondo: path }).eq("id", yo.id);
        yo.fondo = path; pintarFondo();
        if (viejo) sb.storage.from("media").remove([viejo]);
      } catch (_) { toast("No se pudo poner el fondo"); }
    };
    inp.click();
  });
}

// ================= Un día como hoy =================
async function recuerdo() {
  const hoy = diaClave(new Date());
  if (localStorage.getItem(`np-recuerdo-${yo.usuario}`) === hoy) return;
  const [y, m, d] = hoy.split("-").map(Number);
  const opciones = [{ meses: 12, t: "Hace un año" }, { meses: 6, t: "Hace seis meses" }, { meses: 1, t: "Hace un mes" }];
  for (const o of opciones) {
    const f = new Date(Date.UTC(y, m - 1 - o.meses, d));
    if (f.getUTCDate() !== d) continue;
    const dia = f.toISOString().slice(0, 10);
    const { data } = await sb.from("mensajes").select("id,tipo,texto,archivo,autor").eq("borrado", false).in("tipo", ["foto", "texto"])
      .gte("creado", `${dia}T00:00:00-03:00`).lte("creado", `${dia}T23:59:59-03:00`).limit(60);
    if (!data?.length) continue;
    const foto = data.find((x) => x.tipo === "foto");
    const texto = data.filter((x) => x.tipo === "texto" && (x.texto || "").length > 10).sort((a, b) => b.texto.length - a.texto.length)[0];
    const elegido = foto || texto; if (!elegido) continue;
    localStorage.setItem(`np-recuerdo-${yo.usuario}`, hoy);
    const el = h(`<div class="recuerdo"><div class="r-img"></div><div class="r-txt"><small>📅 ${o.t}</small><span>${foto ? "Mirá esta foto de ese día" : `${esc(nombreDe(texto.autor))}: “${esc(texto.texto.slice(0, 90))}”`}</span></div><button class="icono" aria-label="Cerrar">✕</button></div>`);
    el.querySelector("button").onclick = () => el.remove();
    if (foto) urlFirmada(foto.archivo).then((u) => { if (!u) return; const i = el.querySelector(".r-img"); i.style.backgroundImage = `url("${u}")`; i.onclick = () => verMedia(u, "foto"); });
    else el.querySelector(".r-img").remove();
    $("#aviso")?.append(el);
    return;
  }
}

// ================= Manual =================
function pantallaManual() {
  const el = h(`<div class="pantalla"><div class="barra-sup"><button class="icono" id="m-x">←</button><b>📖 Cómo se usa</b></div><div class="manual">
    <h4>💬 Mensajes</h4>
    <p><b>Mantener apretado</b> un mensaje: reaccionar, responder, copiar, guardar una foto como sticker o borrarlo para los dos.</p>
    <p><b>Doble toque</b> en un mensaje: le pone ❤️❤️.</p>
    <p><b>Deslizar a la derecha</b> un mensaje: lo respondés citándolo.</p>
    <p><b>Tocar una cita</b>: te lleva al mensaje original.</p>
    <p>Un <b>emoji solo</b> siempre se manda de a dos (un 😘 llega como 😘😘).</p>
    <h4>🎤 Audios, fotos y videos</h4>
    <p><b>🎤</b> (cuando no escribiste nada): empieza a grabar. ➤ lo manda, 🗑️ lo descarta. Máximo 5 minutos.</p>
    <p><b>📎</b>: fotos o videos de la galería (videos hasta 50 MB) o sacar una foto en el momento.</p>
    <p>Las fotos se comprimen solas para ahorrar espacio.</p>
    <h4>🖌️ Editar fotos</h4>
    <p>Cada foto que elegís (galería o cámara) se abre primero en el <b>editor</b>: <b>✏️ Dibujar</b> con colores y grosores, <b>Aa Texto</b> (doble toque para cambiarlo), <b>😊 Stickers</b> (Panda y Rosa, emojis y GIFs que quedan animados), <b>✂️ Recortar</b> y girar, y <b>🎨 Filtros</b>. Los textos y stickers se mueven con un dedo y se agrandan o giran con dos. <b>↶</b> deshace y <b>🗑️</b> borra lo elegido. Si no querés editar nada, tocá ➤ directo.</p>
    <h4>🔥 GIFs</h4>
    <p>En 😊 está la pestaña <b>GIFs</b>: stickers animados (como los de TikTok) y GIFs, con buscador.</p>
    <h4>🖼️ Galería</h4>
    <p>Arriba, 🖼️ muestra todas las fotos y videos ordenados por mes. Tocá una para verla grande y deslizá para pasar a la siguiente. Con <b>🗑️</b> en el visor, o con <b>Elegir</b> para marcar varias, borrás fotos para los dos. Cualquiera de los dos puede borrar cualquier foto o video; los mensajes de texto solo los borra quien los mandó.</p>
    <h4>Llamadas</h4>
    <p>Tocá el teléfono de arriba. Al otro le suena y le llega un aviso con el botón <b>Atender</b>. El <b>filtro de ruido</b> limpia tu micrófono en el celu y se cambia durante la llamada. Con <b>Chat</b> seguís escribiendo mientras hablan. Con auriculares de cable es como mejor se escucha.</p>
    <h4>🤗 Abrazos y vales</h4>
    <p><b>Mimos</b>: mantené apretada la boquita (o ➕ → Mimos) y elegí: pedir un abrazo sin explicar nada, dar uno, dos besos, un latido o un ${yo.usuario === "nico" ? "pisotón" : "sacudón"}. Cuando alguien pide un abrazo, al otro le llega un aviso especial con el dibujo y un botón para dárselo. Un toque corto en la boquita manda los dos besos directo. <b>➕ → Vales</b>: regalan mimos para usar cuando quieran, sin vencimiento.</p>
    <h4>🔎 Buscar</h4>
    <p><b>➕ → Buscar</b> encuentra cualquier mensaje. Tocalo para ver qué se decían en ese momento.</p>
    <h4>📺 El tele</h4>
    <p><b>➕ → El tele</b>: buscás un video de YouTube (o pegás un enlace) y lo ven los dos <b>al mismo tiempo</b>, con el chat abajo. Cualquiera pausa, adelanta o cambia, y al otro le pasa lo mismo. Con <b>➕ Fila</b> arranca solo cuando termina el que están viendo, y con <b>🕐 Después</b> queda guardado para otro día. En los enlaces de YouTube del chat está <b>📺 Ver juntos</b>.</p>
    <h4>🔗 Enlaces</h4>
    <p>Pegá un TikTok, un YouTube o cualquier página: aparece con vista previa y se puede ver ahí mismo o abrir en su app.</p>
    <h4>🎮 Juegos</h4>
    <p>Tocá <b>➕ → Juegos</b>: <b>Ta-te-ti</b>, <b>4 en línea</b>, <b>Ahorcado</b> (si se equivoca, la rosa pierde pétalos), <b>Memotest</b> con stickers de Panda y Rosa, <b>Tutti frutti</b> (el primero que termina dice ¡Basta! y el otro tiene 60 segundos) y <b>Preguntas</b> para conocerse, que se revelan cuando responden los dos. Cada partida queda como tarjeta en el chat; se puede jugar aunque el otro conteste horas después. Al terminar aparece <b>Revancha</b>.</p>
    <h4>🎵 Música</h4>
    <p><b>➕ → Música</b> o escribí <b>/musica</b> y el nombre del tema (por ejemplo <b>/musica la bachata manuel turizo</b>) y se comparte directo. Cada canción llega como tarjeta: <b>▶ Escuchar</b> la reproduce ahí (completa si tenés la sesión de Spotify abierta en Chrome; si no, un pedacito), <b>🎧 Juntos</b> le propone al otro escucharla: si acepta, cuenta 3, 2, 1 y arranca en el Spotify de los dos a la vez, y <b>➕ Lista</b> la guarda en <b>Nuestra lista</b>.</p>
    <h4>💭 Pregunta del día</h4>
    <p>Arriba del chat aparece la <b>pregunta del día</b> (la misma para los dos). Cada uno responde cuando quiere, y la respuesta del otro se destapa recién cuando respondés vos. Cuando responden los dos, queda guardada como recuerdo y como estrella en el cielo. En la hoja de la pregunta está “Ver las de otros días”.</p>
    <h4>🌌 Nuestro cielo</h4>
    <p><b>Menú ⋮ → Nuestro cielo</b> (o desde Logros): una constelación donde cada estrella es un momento real: el primer mensaje, los días redondos juntos, las cápsulas abiertas, las encuestas en las que coincidieron, las canciones compartidas, las partidas terminadas, los mensajes destacados y las preguntas del día que respondieron los dos. Se unen en el orden en que pasaron; tocá una para ver qué fue.</p>
    <h4>🎬 Animaciones</h4>
    <p>Arriba, al lado del nombre, está el planeta con los días compartidos. Debajo aparecen avisos solo cuando hay algo: una cuenta regresiva cercana, la pregunta del día sin responder o una fecha especial (se va con un toque). Las hojas de abajo se cierran tocando afuera o <b>arrastrándolas hacia abajo</b>. Si una cápsula del tiempo ya se abrió, tocá <b>Abrir la carta</b> y se abre como un sobre de verdad.</p>
    <p><b>Menú ⋮ → Animaciones y efectos</b>: animaciones normales o reducidas (sin partículas ni movimientos), si el zumbido hace temblar la pantalla, y cada cuánto aparece la rosa al entrar.</p>
    <h4>🔍 Zoom en las fotos</h4>
    <p>Tocá una foto para verla grande. Pellizcá con dos dedos para acercar (hasta 10 veces), arrastrá con un dedo para moverte y tocá dos veces seguidas para acercar o volver. La foto se dibuja con la placa gráfica del celu, así que se ve nítida incluso mientras movés los dedos, y si soltás rápido sigue deslizándose un poquito. Las fotos nuevas se guardan también en alta calidad y esa versión se carga sola apenas empezás a acercar.</p>
    <h4>📊 Encuestas</h4>
    <p><b>➕ → Encuesta</b>: escribís la pregunta y hasta 6 opciones. Cada uno toca la suya (se ve con 🌙 y 🌹). Si coinciden, ¡festejo!; si no, a definir con los dados. Tocando de nuevo tu opción, sacás el voto.</p>
    <h4>🖍️ Dibujitos</h4>
    <p><b>➕ → Dibujito</b>: una hoja para dibujar con el dedo (7 colores, 3 grosores, goma 🧽, ↶ deshacer). Llega como un sticker dibujado a mano.</p>
    <h4>💌 Cápsula del tiempo</h4>
    <p><b>➕ → Cápsula</b>: escribís algo (y si querés una foto) y elegís cuándo se abre: mañana, en una semana, un mes, seis meses, un año o la fecha y hora que quieras. Al otro le aparece cerrada con la cuenta de cuánto falta, y no la puede leer antes. Ese día se abre sola y les llega un aviso a los dos. Quien la escribió puede releerla tocando “Ver lo que escribiste”.</p>
    <h4>⏳ Cuenta regresiva</h4>
    <p><b>➕ → Cuenta</b>: cargan algo que esperan (nos vemos, un viaje, un aniversario) con su emoji y fecha. Cuando falta un mes o menos aparece arriba del chat; tocándola ves todas y las podés borrar.</p>
    <h4>📝 Nuestras listas</h4>
    <p><b>➕ → Listas</b>: Pelis y series, Comidas para probar, Juegos y Lugares para ir, y con ➕ arriba crean las que quieran. Tildan lo que ya hicieron (se guarda en “lo que ya hicimos”) y ✕ borra. Se actualiza en vivo en los dos celus.</p>
    <h4>✏️ Editar y ⭐ destacar</h4>
    <p>Mantené apretado un mensaje tuyo de texto → <b>✏️ Editar</b>: se corrige para los dos y queda la marca “editado”.</p>
    <p>Cualquier mensaje → <b>⭐ Destacar</b>: le queda una estrellita y se guarda en <b>menú ⋮ → Mensajes destacados</b>, donde están todos juntos para releerlos. Tocando uno te lleva a ese mensaje.</p>
    <h4>📳 Zumbido</h4>
    <p><b>➕ → Mimos</b>: Nico manda un <b>pisotón de panda</b> (la panda salta a la pantalla y pega dos pisotones) y Gianna un <b>sacudón de rosa</b> (dos sacudones y lluvia de pétalos). Si el otro no tiene la app abierta, le llega un aviso.</p>
    <h4>🎲 Dados para decidir</h4>
    <p><b>➕ → Juegos → Dados</b>: escribís para qué tiran (por ejemplo “quién elige la peli”) y salen dos dados para los dos. Si salen iguales son <b>dobles</b>; si la suma es par, <b>salió par</b>.</p>
    <p><b>📎</b> ahora abre un menú con galería y cámara.</p>
    <h4>💋 Besos y latidos</h4>
    <p><b>Tocar 💋</b>: manda dos besos.</p>
    <p><b>Mantener 💋</b>: manda un latido. Al otro le vibra el celu con dos latidos y le aparece un corazón grande (o un aviso si no tiene la app abierta).</p>
    <h4>✨ Stickers</h4>
    <p><b>La carita de panda</b> abre los stickers: <b>Panda y Rosa</b> (con 4 paquetes: Clásicos, Comida, Juegos y Día a día), <b>Emojis</b> (salen dobles) y <b>Nuestros</b>, donde con ➕ hacen stickers con sus fotos. Mantené apretado uno de los suyos para sacarlo.</p>
    <h4>🌧️ Palabras mágicas</h4>
    <p>Algunas frases hacen llover cosas en la pantalla de los dos: <b>te amo / te quiero</b> → corazones · <b>buenas noches / a mimir</b> → estrellas · <b>te extraño</b> → pétalos · <b>feliz cumple / navidad / año</b> → confeti · <b>rosa / principito</b> → rosas · <b>panda</b> → pandas.</p>
    <h4>💌 Nuestros meses</h4>
    <p>El día 1 llega el resumen del mes que terminó: aparece arriba del chat y se pasa tocando. Después queda guardado en el planeta, en <b>Nuestros meses</b>.</p>
    <h4>🪐 Nuestro planeta y logros</h4>
    <p>Arriba, al lado del nombre, está su planetita con los días compartidos. <b>La rosa abre 2 pétalos cada 2 días compartidos</b> (hasta 12) y no se vuelve a cerrar. Cada día que hablan suma <b>una estrella</b>, y con 4 logros aparece <b>la panda</b>.</p>
    <p>Además le van llegando <b>habitantes</b> según los días en que hablaron los dos: dos volcanes (10), el zorro (20), la luna (30), un par de dados (40), un baobab (60), una pizza (80), el farol (100), el fanal de la rosa (120), un tablero (150) y una estrella fugaz (200). En Logros se ve quién ya llegó y cuánto falta para el próximo.</p>
    <p>Tocá el planeta para ver los días compartidos y los <b>logros</b>. A cada habitante lo podés tocar: te cuenta su historia.</p>
    <h4>🎨 Cómo se ve</h4>
    <p>Los <b>temas cambian solos</b>: Navidad, Año Nuevo, Reyes, San Valentín y sus cumples (cambian los colores y lo que cae del cielo). El papel sigue la hora: amanecer, día, atardecer y noche.</p>
    <p>El chat es un <b>cuaderno de charlas</b>: papel con renglones, trazo grueso y todo con forma de mensaje. De noche se vuelve un cuaderno oscuro.</p>
    <p>Los mensajes de Gianna van en <b>rosa</b> y los de Nico en <b>blanco y negro</b>, como la panda. Cuando el otro lee, aparecen <b>dos rositas</b> en lugar de ✓. Mientras el otro escribe, aparecen corazoncitos.</p>
    <p>Menú ⋮ → <b>Fondo del chat</b>: una foto suya difuminada detrás (cada uno elige el suyo).</p>
    <h4>📅 Recuerdos</h4>
    <p>Algunos días, al abrir, aparece una tarjeta de <b>“un día como hoy”</b>: una foto o un mensaje de hace un mes, seis meses o un año.</p>
    <h4>⋮ Menú</h4>
    <p>Foto de perfil · Logros · ⭐ Destacados · 📝 Listas · Avisos (activar y probar) · Tema (automático o a mano) · Fondo · Cerrar sesión${yo.usuario === "nico" ? " · <b>Ver la bienvenida de Gianna</b> · <b>Fechas</b> (su cumple, cuando cargue el signo)" : ""}.</p>
    <p>La galería de fotos y el horóscopo de los dos están en ➕. Tocar la foto del otro la agranda.</p>
    <h4>🔔 Si no llegan los avisos</h4>
    <p>Menú ⋮ → <b>Activar avisos</b> y aceptar el permiso; después <b>Probar un aviso</b> y minimizar la app. Si la app se ve vieja, cerrala del todo y volvé a abrirla.</p>
  </div></div>`);
  document.body.append(el);
  $("#m-x", el).onclick = () => el.remove();
}

// ================= Fotos de perfil =================
function pintarAvatar() {
  const av = $("#av"); if (!av || !otro) return;
  if (otro.foto) urlFirmada(otro.foto).then((u) => { if (u) av.innerHTML = `<img src="${esc(u)}" alt="">`; });
  else av.textContent = AVATAR[otro.usuario];
}
function verFotoPerfil(p) { if (p?.foto) urlFirmada(p.foto).then((u) => u && verMedia(u, "foto")); }
async function cambiarFoto() {
  const inp = h(`<input type="file" accept="image/*" hidden>`);
  document.body.append(inp);
  inp.onchange = async () => {
    const f = inp.files[0]; inp.remove(); if (!f) return;
    toast("Subiendo tu foto…");
    try {
      const bmp = await createImageBitmap(f);
      const lado = Math.min(bmp.width, bmp.height), S = 480;
      const c = document.createElement("canvas"); c.width = c.height = S;
      c.getContext("2d").drawImage(bmp, (bmp.width - lado) / 2, (bmp.height - lado) / 2, lado, lado, 0, 0, S, S);
      const blob = await new Promise((r) => c.toBlob(r, "image/webp", .85));
      const path = `perfiles/${yo.id}-${Date.now()}.webp`;
      const { error } = await sb.storage.from("media").upload(path, blob, { contentType: "image/webp" });
      if (error) throw error;
      const vieja = yo.foto;
      await sb.from("perfiles").update({ foto: path }).eq("id", yo.id);
      yo.foto = path;
      if (vieja) sb.storage.from("media").remove([vieja]);
      toast("¡Foto actualizada! 📸");
    } catch (_) { toast("No se pudo cambiar la foto"); }
  };
  inp.click();
}

// ================= Notificaciones =================
const pushSoportado = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
function avisoPush() {
  const cont = $("#aviso"); if (!cont) return;
  cont.innerHTML = "";
  if (!pushSoportado()) return;
  if (Notification.permission === "granted") { suscribirPush(true); return; }
  if (Notification.permission === "denied" || localStorage.getItem("np-push-no")) return;
  const el = h(`<div class="aviso-push"><span>🔔 ¿Activás los avisos para enterarte cuando te escriben?</span><button class="si">Activar</button><button class="icono" aria-label="Cerrar">✕</button></div>`);
  el.querySelector(".si").onclick = async () => { el.remove(); await suscribirPush(false); };
  el.querySelector(".icono").onclick = () => { localStorage.setItem("np-push-no", "1"); el.remove(); };
  cont.append(el);
}
function b64aUint8(b64) { const p = "=".repeat((4 - (b64.length % 4)) % 4); const s = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(s, (c) => c.charCodeAt(0)); }
async function suscribirPush(silencioso) {
  if (!pushSoportado()) return toast("Este navegador no soporta avisos");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return silencioso || toast("Sin permiso no puedo avisarte 😕");
  try {
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aUint8(VAPID_PUBLIC) });
    const j = sub.toJSON();
    // si ya está guardada no se toca, así nunca queda un rato sin avisos
    const { data: ya } = await sb.from("suscripciones_push").select("p256dh,auth").eq("endpoint", j.endpoint).maybeSingle();
    if (ya?.p256dh === j.keys.p256dh && ya?.auth === j.keys.auth) { if (!silencioso) toast("Avisos activados 🔔"); return; }
    if (ya) await sb.from("suscripciones_push").delete().eq("endpoint", j.endpoint);
    await sb.from("suscripciones_push").insert({ endpoint: j.endpoint, usuario: yo.id, p256dh: j.keys.p256dh, auth: j.keys.auth });
    if (!silencioso) toast("Avisos activados 🔔");
  } catch (e) { if (!silencioso) toast("No se pudieron activar los avisos"); }
}

// ================= Galería =================
async function pantallaGaleria() {
  const el = h(`<div class="pantalla"><div class="barra-sup"><button class="icono" id="g-x" aria-label="Volver">←</button><b>Nuestras fotos</b><span class="g-cuenta" id="g-n"></span><button class="g-elegir" id="g-sel">Elegir</button></div>
    <div class="g-filtros"><button data-f="todo" class="activo">Todo</button><button data-f="foto">Fotos</button><button data-f="video">Videos</button></div>
    <div class="galeria" id="gal"><p class="sub" style="text-align:center;margin:40px auto">Cargando fotos…</p></div>
    <div class="g-accion" id="g-acc" hidden><span id="g-acc-n">Tocá tus fotos para elegirlas</span><button class="boton" id="g-borrar" disabled>🗑️ Borrar para los dos</button></div></div>`);
  document.body.append(el);
  $("#g-x", el).onclick = () => el.remove();
  const { data } = await sb.from("mensajes").select("id,tipo,archivo,creado,autor,meta").in("tipo", ["foto", "video"]).eq("borrado", false).order("creado", { ascending: false }).limit(600);
  const gal = $("#gal", el);
  if (!data?.length) { gal.innerHTML = `<div class="vacio">Todavía no hay fotos.<br>Las que se manden van a aparecer acá 📸</div>`; return; }
  const { data: firmadas } = await sb.storage.from("media").createSignedUrls(data.map((m) => m.archivo), 60 * 60 * 24 * 7);
  let todos = data.map((m, i) => ({ ...m, u: firmadas?.[i]?.signedUrl })).filter((m) => m.u);
  let eligiendo = false, filtroActual = "todo";
  const elegidas = new Set();
  const acc = $("#g-acc", el), btnBorrar = $("#g-borrar", el);
  const actualizarAccion = () => {
    $("#g-acc-n", el).textContent = elegidas.size ? `${elegidas.size} elegida${elegidas.size === 1 ? "" : "s"}` : "Tocá las fotos para elegirlas";
    btnBorrar.disabled = !elegidas.size;
  };
  const quitar = (ids) => { todos = todos.filter((m) => !ids.includes(m.id)); pintar(filtroActual); };
  $("#g-sel", el).onclick = () => {
    eligiendo = !eligiendo; elegidas.clear();
    $("#g-sel", el).textContent = eligiendo ? "Cancelar" : "Elegir";
    acc.hidden = !eligiendo; el.classList.toggle("eligiendo", eligiendo);
    actualizarAccion(); pintar(filtroActual);
  };
  btnBorrar.onclick = async () => {
    const lista = todos.filter((m) => elegidas.has(m.id));
    if (!lista.length || !confirmar(`¿Borrar ${lista.length === 1 ? "esta foto" : `estas ${lista.length} fotos`} para los dos? No se puede deshacer.`)) return;
    btnBorrar.disabled = true;
    let ok = 0;
    for (const m of lista) if (await borrarFoto(m)) ok++;
    toast(ok ? `Listo, ${ok === 1 ? "se borró 1 foto" : `se borraron ${ok} fotos`}` : "No se pudo borrar");
    quitar(lista.map((m) => m.id));
    $("#g-sel", el).click();
  };
  todos.forEach((m) => urls.set(m.archivo, Promise.resolve(m.u)));
  const pintar = (filtro) => {
    filtroActual = filtro;
    const lista = filtro === "todo" ? todos : todos.filter((m) => m.tipo === filtro);
    $("#g-n", el).textContent = `${lista.length}`;
    gal.innerHTML = "";
    if (!lista.length) { gal.innerHTML = `<div class="vacio">No hay ${filtro === "video" ? "videos" : "fotos"} todavía.</div>`; return; }
    let mesActual = null, grilla = null;
    lista.forEach((m, i) => {
      const mes = new Date(m.creado).toLocaleDateString("es-AR", { month: "long", year: "numeric", timeZone: TZ });
      if (mes !== mesActual) {
        mesActual = mes;
        gal.append(h(`<h4 class="g-mes">${esc(mes.charAt(0).toUpperCase() + mes.slice(1))}</h4>`));
        grilla = h(`<div class="g-grilla"></div>`); gal.append(grilla);
      }
      const b = h(m.tipo === "foto"
        ? `<button class="g-celda" aria-label="Ver foto"><img loading="lazy" alt=""></button>`
        : `<button class="g-celda" aria-label="Ver video"><video preload="metadata" muted playsinline></video><span class="play">▶</span></button>`);
      b.firstChild.src = m.tipo === "video" ? m.u + "#t=0.5" : m.u;
      if (elegidas.has(m.id)) b.classList.add("elegida");
      b.onclick = () => {
        if (eligiendo) {
          elegidas.has(m.id) ? elegidas.delete(m.id) : elegidas.add(m.id);
          b.classList.toggle("elegida", elegidas.has(m.id)); actualizarAccion();
          return;
        }
        abrirVisor(lista.map((x) => ({ id: x.id, archivo: x.archivo, u: x.u, tipo: x.tipo, capas: x.meta?.capas, hd: x.meta?.hd, fecha: x.creado, autor: x.autor })), i, (id) => quitar([id]));
      };
      grilla.append(b);
    });
  };
  el.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => { el.querySelectorAll("[data-f]").forEach((x) => x.classList.toggle("activo", x === b)); elegidas.clear(); actualizarAccion(); pintar(b.dataset.f); });
  pintar("todo");
}
async function borrarFoto(m) {
  const hd = m.hd || m.meta?.hd;
  const { error } = await sb.from("mensajes").update({ borrado: true }).eq("id", m.id);
  if (error) return false;
  const enChat = msgs.get(m.id);
  if (enChat) { enChat.borrado = true; refrescarNodo(m.id); }
  if (m.archivo) {
    const { count } = await sb.from("stickers").select("id", { count: "exact", head: true }).eq("archivo", m.archivo);
    if (!count) sb.storage.from("media").remove([m.archivo]);
  }
  if (hd) sb.storage.from("media").remove([hd]);
  return true;
}
function verMedia(u, tipo, capas, hd) { abrirVisor([{ u, tipo, capas, hd }], 0); }
function abrirVisor(lista, i, alBorrar) {
  const el = h(`<div class="visor"><button class="icono cerrar" aria-label="Cerrar">✕</button><button class="icono v-borrar" aria-label="Borrar para los dos" hidden>🗑️</button>
    <button class="icono v-ant" aria-label="Anterior">‹</button><button class="icono v-sig" aria-label="Siguiente">›</button>
    <div class="v-cont"></div><div class="v-info"></div></div>`);
  const cont = el.querySelector(".v-cont"), info = el.querySelector(".v-info");
  let zoom = null;
  const pintar = () => {
    const it = lista[i];
    zoom?.destruir(); zoom = null;
    cont.innerHTML = it.tipo === "video"
      ? `<video src="${esc(it.u)}" controls autoplay playsinline></video>`
      : `<div class="v-zona"><div class="v-marco"><img src="${esc(it.u)}" alt="Foto">${capasHTML(it.capas)}</div></div>`;
    if (it.tipo !== "video") {
      const marco = cont.querySelector(".v-marco");
      zoom = activarZoom(el, marco, marco.querySelector("img"), { pedirHD: it.hd ? () => urlFirmada(it.hd) : null, conCapas: !!it.capas?.length });
    }
    const partes = [];
    if (it.autor) partes.push(nombreDe(it.autor));
    if (it.fecha) partes.push(new Date(it.fecha).toLocaleDateString("es-AR", { day: "numeric", month: "long", timeZone: TZ }));
    if (lista.length > 1) partes.push(`${i + 1} de ${lista.length}`);
    info.textContent = partes.join(" · ");
    el.querySelector(".v-borrar").hidden = !it.id;
    el.querySelector(".v-ant").hidden = i === 0;
    el.querySelector(".v-sig").hidden = i === lista.length - 1;
  };
  const mover = (d) => { const n = i + d; if (n >= 0 && n < lista.length) { i = n; pintar(); } };
  el.querySelector(".v-ant").onclick = (e) => { e.stopPropagation(); mover(-1); };
  el.querySelector(".v-sig").onclick = (e) => { e.stopPropagation(); mover(1); };
  el.querySelector(".cerrar").onclick = () => el.remove();
  el.querySelector(".v-borrar").onclick = async (e) => {
    e.stopPropagation();
    const it = lista[i];
    if (!confirmar("¿Borrar esta foto para los dos? No se puede deshacer.")) return;
    if (!(await borrarFoto(it))) return toast("No se pudo borrar");
    toast("Foto borrada");
    alBorrar?.(it.id);
    lista.splice(i, 1);
    if (!lista.length) return el.remove();
    if (i >= lista.length) i = lista.length - 1;
    pintar();
  };
  el.addEventListener("click", (e) => {
    if (zoom?.huboGesto()) return;
    // tocar sobre la foto no cierra (con el zoom, el toque puede llegar a la zona de alrededor)
    const im = cont.querySelector(".v-marco img");
    if (im) { const r = im.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return; }
    if (e.target === el || e.target === cont || e.target.classList.contains("v-zona")) el.remove();
  });
  let x0 = null, multi = false;
  el.addEventListener("pointerdown", (e) => { if (!e.isPrimary) { multi = true; return; } multi = false; x0 = e.clientX; });
  el.addEventListener("pointerup", (e) => { if (x0 === null || !e.isPrimary) return; const dx = e.clientX - x0; x0 = null; if (multi || zoom?.huboGesto()) return; if (Math.abs(dx) > 60) mover(dx < 0 ? 1 : -1); });
  document.body.append(el);
  pintar();
}

// ================= Horóscopo =================
function hojaHoroscopo() {
  const bloque = (p, titulo) => {
    const s = signoDe(p?.nacimiento);
    if (!s) return `<div class="tarjeta"><b>${titulo}</b><br>Todavía no eligió su signo.</div>`;
    const hz = horoscopoHoy(s);
    return `<div class="tarjeta"><div style="font-size:1.4rem;margin-bottom:4px">${s.e} <b>${titulo} · ${s.n}</b></div>
      <b>Amor:</b> ${hz.amor}<br><b>Día:</b> ${hz.dia}<br><b>Número:</b> ${hz.numero} · <b>Color:</b> ${hz.color}</div>`;
  };
  hoja(`<h3>✨ Horóscopo de hoy</h3>${bloque(yo, "Vos")}${bloque(otro, otro ? NOMBRE[otro.usuario] : (yo.usuario === "nico" ? "Gianna" : "Nico"))}`);
}

// ================= Menú =================
function hojaMenu() {
  const esNico = yo.usuario === "nico";
  const g = perfiles.find((p) => p.usuario === "gianna");
  const el = hoja(`<h3>Ajustes</h3><div class="opciones">
    <button data-a="foto">📷 Cambiar mi foto de perfil</button>
    ${regalosMios.map((g, i) => `<button data-a="regalo" data-n="${i}">🎁 Tu regalo: ${esc(nombreRegalo(g))}</button>`).join("")}
    ${regalosArmados.map((g, i) => `<button data-a="regalo-previa" data-n="${i}">🎁 Vista previa: ${esc(nombreRegalo(g))}</button>`).join("")}
    <button data-a="fondo">🖼️ Fondo del chat</button>
    <button data-a="movimiento">🎬 Animaciones y efectos</button>
    <button data-a="manual">📖 Cómo se usa</button>
    ${pushSoportado() ? `<button data-a="push">🔔 Activar avisos en este celu</button><button data-a="prueba">🧪 Probar un aviso</button>` : ""}
    <button data-a="tema">🎨 Tema: ${TEMAS[temaActual()].emoji} ${TEMAS[temaActual()].nombre}${localStorage.getItem("np-tema") ? " (elegido a mano)" : " (automático)"}</button>
    ${esNico ? `<button data-a="bienv">🌹 Ver la bienvenida de Gianna</button>` : ""}
    ${esNico ? `<button data-a="fechas">🎂 Fechas: ${g?.nacimiento ? `Gianna cumple el ${g.nacimiento.slice(8)}/${g.nacimiento.slice(5, 7)}` : "Gianna todavía no cargó su signo"}</button>` : ""}
    <button data-a="salir">🚪 Cerrar sesión</button></div>`);
  el.querySelectorAll("[data-a]").forEach((b) => b.onclick = async () => {
    const a = b.dataset.a;
    if (a === "fechas") return;
    el.remove();
    if (a === "push") suscribirPush(false);
    if (a === "foto") cambiarFoto();
    if (a === "logros") pantallaLogros();
    if (a === "fondo") hojaFondo();
    if (a === "destacados") G.pantallaDestacados(ctxG());
    if (a === "listas") G.abrirListas(ctxG());
    if (a === "cielo") CI.pantallaCielo(ctxCielo());
    if (a === "regalo") abrirRegaloDe(regalosMios[b.dataset.n]);
    if (a === "regalo-previa") abrirRegaloDe(regalosArmados[b.dataset.n], { vistaPrevia: true });
    if (a === "pregunta") abrirPregunta();
    if (a === "movimiento") hojaMovimiento();
    if (a === "manual") pantallaManual();
    if (a === "prueba") {
      await suscribirPush(true);
      if (Notification.permission !== "granted") return toast("Primero activá los avisos 🔔");
      toast("Cerrá o minimizá la app: en unos segundos te llega un aviso");
      setTimeout(() => sb.functions.invoke("notificar", { body: { prueba: true } }), 4000);
    }
    if (a === "tema") hojaTemas();
    if (a === "bienv") pantallaBienvenida(true);
    if (a === "salir") {
      if (!confirmar("¿Cerrar sesión en este celu?")) return;
      await marcarUltimaVez(); if (canal) sb.removeChannel(canal); canal = null;
      await sb.auth.signOut(); yo = otro = null; pantallaElegir();
    }
  });
}
function hojaTemas() {
  const el = hoja(`<h3>🎨 Tema</h3><p class="sub" style="margin:0 4px 10px">En automático cambia solo: Navidad, Año Nuevo, Reyes, San Valentín y sus cumples.</p><div class="opciones">
    <button data-t="">🔄 Automático</button>
    ${Object.entries(TEMAS).map(([k, t]) => `<button data-t="${k}">${t.emoji} ${t.nombre}</button>`).join("")}</div>`);
  el.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => {
    b.dataset.t ? localStorage.setItem("np-tema", b.dataset.t) : localStorage.removeItem("np-tema");
    el.remove(); pantallaChat();
  });
}

vestirSolo();
iniciar();
