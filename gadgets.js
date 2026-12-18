import { abrirSobre } from "./movimiento.js";
// Gadgets: encuestas, cápsulas del tiempo, cuentas regresivas, listas compartidas, dibujitos y destacados
const TZ = "America/Argentina/Buenos_Aires";
const AVATAR = { nico: "🌙", gianna: "🌹" };
const fechaLinda = (iso, conHora = true) => new Date(iso).toLocaleString("es-AR", { day: "numeric", month: "long", year: new Date(iso).getFullYear() !== new Date().getFullYear() ? "numeric" : undefined, ...(conHora ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}), timeZone: TZ });
const diaClave = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(d));
function faltan(iso) {
  const ms = new Date(iso) - Date.now();
  if (ms <= 0) return "ya";
  const dias = Math.round((new Date(diaClave(iso) + "T12:00:00") - new Date(diaClave(new Date()) + "T12:00:00")) / 864e5);
  if (dias >= 2) return `${dias} días`;
  if (dias === 1) return "mañana";
  const hs = Math.floor(ms / 36e5), min = Math.max(1, Math.round((ms % 36e5) / 6e4));
  return hs ? `${hs} h ${min} min` : `${min} min`;
}
// valor para <input type="datetime-local"> en hora argentina
function aLocal(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
const deLocal = (v) => new Date(v + ":00-03:00");

// ===================== Encuestas =====================
export const votos = new Map(); // mensaje -> Map(usuario id -> opcion)
export async function cargarVotos(ctx, ids) {
  if (!ids.length) return;
  const { data } = await ctx.sb.from("votos").select("*").in("mensaje", ids);
  ids.forEach((id) => votos.set(id, new Map()));
  (data || []).forEach((v) => votos.get(v.mensaje).set(v.usuario, v.opcion));
}
export function alCambiarVoto(evento, n, o) {
  const v = evento === "DELETE" ? o : n;
  if (!v?.mensaje) return null;
  if (!votos.has(v.mensaje)) votos.set(v.mensaje, new Map());
  evento === "DELETE" ? votos.get(v.mensaje).delete(v.usuario) : votos.get(v.mensaje).set(v.usuario, v.opcion);
  return v.mensaje;
}
export function tarjetaEncuestaHTML(m, ctx) {
  const vs = votos.get(m.id) || new Map();
  const ops = m.meta?.opciones || [];
  const quien = (uid) => AVATAR[ctx.usuarioDe(uid)] || "•";
  const elegidos = [...vs.values()];
  const coinciden = vs.size >= 2 && new Set(elegidos).size === 1;
  const estado = vs.size >= 2 ? (coinciden ? `🎉 ¡Coincidieron en ${ctx.esc(ops[elegidos[0]] || "")}!` : "Votaron distinto: ¿lo definen con los dados? 🎲") : vs.has(ctx.yo.id) ? `Falta que vote ${ctx.esc(ctx.nombreOtro())}` : "Tocá tu opción";
  return `<div class="en-tarjeta"><b class="en-preg">📊 ${ctx.esc(m.texto || "")}</b>
    <div class="en-ops">${ops.map((o, i) => {
      const de = [...vs.entries()].filter(([, op]) => op === i).map(([u]) => quien(u)).join("");
      return `<button class="en-op ${vs.get(ctx.yo.id) === i ? "mia" : ""}" data-op="${i}"><span>${ctx.esc(o)}</span><i>${de}</i></button>`;
    }).join("")}</div><small class="en-est">${estado}</small></div>`;
}
export function activarEncuesta(b, m, ctx) {
  b.querySelectorAll(".en-op").forEach((bt) => bt.onclick = async (e) => {
    e.stopPropagation();
    const op = Number(bt.dataset.op);
    const vs = votos.get(m.id) || new Map(); votos.set(m.id, vs);
    if (vs.get(ctx.yo.id) === op) { vs.delete(ctx.yo.id); ctx.refrescar(m.id); await ctx.sb.from("votos").delete().eq("mensaje", m.id).eq("usuario", ctx.yo.id); return; }
    vs.set(ctx.yo.id, op); ctx.vibrar(15); ctx.refrescar(m.id);
    await ctx.sb.from("votos").upsert({ mensaje: m.id, usuario: ctx.yo.id, opcion: op }, { onConflict: "mensaje,usuario" });
  });
}
export function hojaEncuesta(ctx) {
  const el = ctx.hoja(`<h3>📊 Encuesta de a dos</h3>
    <input class="campo g-campo" id="en-p" maxlength="120" placeholder="¿Qué comemos hoy?">
    <div id="en-ops"></div>
    <button class="g-link" id="en-mas">➕ Otra opción</button>
    <div class="g-ideas">${["¿Qué comemos?", "¿Qué peli vemos?", "¿A qué jugamos?", "¿Dónde nos vemos?"].map((t) => `<button>${t}</button>`).join("")}</div>
    <button class="boton" id="en-ok">Mandar encuesta</button>`);
  const cont = el.querySelector("#en-ops");
  const agregar = (v = "") => { if (cont.children.length >= 6) return; const i = cont.children.length + 1; cont.append(ctx.h(`<input class="campo g-campo" maxlength="60" placeholder="Opción ${i}" value="${ctx.esc(v)}">`)); };
  agregar(); agregar();
  el.querySelector("#en-mas").onclick = () => agregar();
  el.querySelectorAll(".g-ideas button").forEach((b) => b.onclick = () => { el.querySelector("#en-p").value = b.textContent; });
  el.querySelector("#en-ok").onclick = async () => {
    const preg = el.querySelector("#en-p").value.trim();
    const opciones = [...cont.querySelectorAll("input")].map((i) => i.value.trim()).filter(Boolean);
    if (!preg) return ctx.toast("Escribí la pregunta");
    if (opciones.length < 2) return ctx.toast("Poné al menos dos opciones");
    el.remove();
    const m = await ctx.enviar({ tipo: "encuesta", texto: preg, meta: { opciones } });
    if (m) votos.set(m.id, new Map());
  };
}

// ===================== Cápsulas del tiempo =====================
const capsulas = new Map(); // id -> fila (o null si todavía está cerrada para mí)
const pidiendo = new Set();
export const capsulaAbierta = (m) => new Date(m.meta?.abre_en) <= new Date();
async function traerCapsula(ctx, id, alLlegar) {
  if (pidiendo.has(id)) return; pidiendo.add(id);
  const { data } = await ctx.sb.from("capsulas").select("*").eq("id", id).maybeSingle();
  pidiendo.delete(id);
  if (data) { capsulas.set(id, data); alLlegar(); }
}
export function tarjetaCapsulaHTML(m, ctx) {
  const id = m.meta?.capsula, abre = m.meta?.abre_en, mia = m.autor === ctx.yo.id;
  const cap = capsulas.get(id), abierta = capsulaAbierta(m);
  if (!cap && (abierta || mia) && id) traerCapsula(ctx, id, () => ctx.refrescar(m.id));
  if (!abierta) {
    return `<div class="cap-tarjeta cerrada"><div class="cap-sobre">💌</div><b>Cápsula del tiempo</b>
      <small>Se abre el ${ctx.esc(fechaLinda(abre))}<br>Faltan ${ctx.esc(faltan(abre))}</small>
      ${mia && cap ? `<details class="cap-mia"><summary>Ver lo que escribiste</summary><p>${ctx.esc(cap.texto || "")}</p>${cap.foto ? `<img class="cap-foto" data-path="${ctx.esc(cap.foto)}" alt="">` : ""}</details>` : mia ? "" : `<small class="cap-nota">${ctx.esc(ctx.nombreDe(m.autor))} la cerró hasta ese día 🔒</small>`}</div>`;
  }
  if (cap && !leidas().has(m.id)) return `<div class="cap-tarjeta abierta nueva-cap"><div class="cap-sobre">💌✨</div><b>¡Se abrió la cápsula!</b><small>Escrita el ${ctx.esc(fechaLinda(m.creado, false))}</small><button class="cap-abrir" data-abrir>Abrir la carta</button></div>`;
  return `<div class="cap-tarjeta abierta"><div class="cap-sobre">💌✨</div><b>Cápsula del tiempo</b><small>Escrita el ${ctx.esc(fechaLinda(m.creado, false))}</small>
    ${cap ? `<button class="g-link cap-otra" data-abrir>💌 Abrirla de nuevo</button>${cap.texto ? `<p class="cap-texto">${ctx.esc(cap.texto)}</p>` : ""}${cap.foto ? `<img class="cap-foto" data-path="${ctx.esc(cap.foto)}" alt="">` : ""}` : `<small>Abriendo…</small>`}</div>`;
}
const leidas = () => { try { return new Set(JSON.parse(localStorage.getItem("np-cap-leidas") || "[]")); } catch (_) { return new Set(); } };
export function activarCapsula(b, m, ctx) {
  b.querySelectorAll("[data-abrir]").forEach((bt) => bt.onclick = async (e) => {
    e.stopPropagation();
    const cap = capsulas.get(m.meta?.capsula); if (!cap) return;
    const foto = cap.foto ? await ctx.urlFirmada(cap.foto) : null;
    abrirSobre({ texto: cap.texto, foto, de: ctx.nombreDe(m.autor), fecha: fechaLinda(m.creado, false), esc: ctx.esc });
    const l = leidas(); l.add(m.id); localStorage.setItem("np-cap-leidas", JSON.stringify([...l]));
    setTimeout(() => ctx.refrescar(m.id), 400);
  });
}
export function hojaCapsula(ctx) {
  const en = (dias) => { const d = new Date(Date.now() + dias * 864e5); return aLocal(d).slice(0, 10) + "T00:00"; };
  const el = ctx.hoja(`<h3>💌 Cápsula del tiempo</h3>
    <p class="sub g-sub">Escribí algo que ${ctx.esc(ctx.nombreOtro())} va a poder leer recién en la fecha que elijas. Hasta entonces le aparece cerrada en el chat, y ese día les llega un aviso a los dos.</p>
    <textarea class="campo g-campo" id="cap-t" rows="4" maxlength="2000" placeholder="Para cuando leas esto…"></textarea>
    <div class="g-fila"><button class="g-link" id="cap-f">📷 Sumar una foto</button><small id="cap-fn"></small></div>
    <label class="g-label">¿Cuándo se abre?</label>
    <div class="g-ideas">${[["Mañana", 1], ["En una semana", 7], ["En un mes", 30], ["En seis meses", 182], ["En un año", 365]].map(([t, d]) => `<button data-v="${en(d)}">${t}</button>`).join("")}</div>
    <input class="campo g-campo" id="cap-d" type="datetime-local" value="${en(30)}" min="${aLocal(new Date(Date.now() + 6e4))}">
    <button class="boton" id="cap-ok">Cerrar la cápsula</button>`);
  let foto = null;
  el.querySelectorAll(".g-ideas button").forEach((b) => b.onclick = () => { el.querySelector("#cap-d").value = b.dataset.v; });
  el.querySelector("#cap-f").onclick = () => {
    const inp = ctx.h(`<input type="file" accept="image/*" hidden>`); document.body.append(inp);
    inp.onchange = () => { foto = inp.files[0] || null; inp.remove(); el.querySelector("#cap-fn").textContent = foto ? "✓ Foto lista" : ""; };
    inp.click();
  };
  el.querySelector("#cap-ok").onclick = async () => {
    const texto = el.querySelector("#cap-t").value.trim(), v = el.querySelector("#cap-d").value;
    if (!texto && !foto) return ctx.toast("Escribí algo o sumá una foto");
    if (!v) return ctx.toast("Elegí cuándo se abre");
    const abre = deLocal(v);
    if (abre <= new Date(Date.now() + 30000)) return ctx.toast("La fecha tiene que ser en el futuro");
    const bt = el.querySelector("#cap-ok"); bt.disabled = true; bt.textContent = "Cerrando…";
    try {
      let path = null;
      if (foto) { const { blob } = await ctx.comprimirImagen(foto, 1600, .82); path = await ctx.subir(blob, "webp", "image/webp"); }
      const { data, error } = await ctx.sb.from("capsulas").insert({ texto: texto || null, foto: path, abre_en: abre.toISOString() }).select().single();
      if (error) throw error;
      capsulas.set(data.id, data);
      el.remove();
      await ctx.enviar({ tipo: "capsula", meta: { capsula: data.id, abre_en: data.abre_en } });
    } catch (_) { bt.disabled = false; bt.textContent = "Cerrar la cápsula"; ctx.toast("No se pudo guardar la cápsula"); }
  };
}

// ===================== Cuentas regresivas =====================
export let cuentas = [];
export async function cargarCuentas(ctx) {
  const { data } = await ctx.sb.from("cuentas").select("*").order("fecha");
  cuentas = data || [];
}
export function alCambiarCuenta(evento, n, o) {
  if (evento === "DELETE") cuentas = cuentas.filter((c) => c.id !== o?.id);
  else if (n?.id) { cuentas = cuentas.filter((c) => c.id !== n.id).concat(n).sort((a, b) => a.fecha.localeCompare(b.fecha)); }
}
// la próxima cuenta (incluye la de hoy hasta que termina el día)
export function proximaCuenta() {
  const hoy = diaClave(new Date());
  return cuentas.find((c) => diaClave(c.fecha) >= hoy) || null;
}
export function textoCuenta(c) {
  if (!c) return "";
  const hoy = diaClave(new Date()) === diaClave(c.fecha);
  if (hoy) return `${c.emoji} ¡Hoy! ${c.titulo}`;
  const f = faltan(c.fecha);
  return f === "mañana" ? `${c.emoji} ${c.titulo}: mañana` : `${c.emoji} ${c.titulo} en ${f}`;
}
const EMOJIS_CUENTA = ["🎯", "💞", "✈️", "🎂", "🍕", "🎲", "🎄", "🏖️", "🎬", "🌹", "🐼", "🎉"];
export function hojaCuentas(ctx, alCambiar) {
  const futuras = cuentas.filter((c) => diaClave(c.fecha) >= diaClave(new Date()));
  const el = ctx.hoja(`<h3>⏳ Cuenta regresiva</h3>
    <div class="cu-lista">${futuras.length ? futuras.map((c) => `<div class="cu-item"><span class="cu-e">${ctx.esc(c.emoji)}</span><div><b>${ctx.esc(c.titulo)}</b><small>${ctx.esc(fechaLinda(c.fecha, false))} · ${diaClave(c.fecha) === diaClave(new Date()) ? "¡hoy!" : `faltan ${ctx.esc(faltan(c.fecha))}`}</small></div><button data-x="${c.id}" aria-label="Borrar">✕</button></div>`).join("") : `<p class="sub g-sub">Todavía no hay ninguna. La más cercana aparece arriba del chat.</p>`}</div>
    <label class="g-label">Nueva cuenta regresiva</label>
    <input class="campo g-campo" id="cu-t" maxlength="40" placeholder="Nos vemos / Viaje a Córdoba / Aniversario">
    <div class="g-emojis">${EMOJIS_CUENTA.map((e, i) => `<button class="${i ? "" : "sel"}" data-e="${e}">${e}</button>`).join("")}</div>
    <input class="campo g-campo" id="cu-d" type="date" min="${diaClave(new Date())}">
    <button class="boton" id="cu-ok">Agregar</button>`);
  let emoji = EMOJIS_CUENTA[0];
  el.querySelectorAll("[data-e]").forEach((b) => b.onclick = () => { emoji = b.dataset.e; el.querySelectorAll("[data-e]").forEach((x) => x.classList.toggle("sel", x === b)); });
  el.querySelectorAll("[data-x]").forEach((b) => b.onclick = async () => {
    if (!ctx.confirmar("¿Borrar esta cuenta regresiva para los dos?")) return;
    await ctx.sb.from("cuentas").delete().eq("id", b.dataset.x);
    cuentas = cuentas.filter((c) => c.id !== b.dataset.x); el.remove(); alCambiar(); hojaCuentas(ctx, alCambiar);
  });
  el.querySelector("#cu-ok").onclick = async () => {
    const titulo = el.querySelector("#cu-t").value.trim(), d = el.querySelector("#cu-d").value;
    if (!titulo) return ctx.toast("Poné para qué es");
    if (!d) return ctx.toast("Elegí la fecha");
    const { data, error } = await ctx.sb.from("cuentas").insert({ titulo, emoji, fecha: new Date(d + "T00:00:00-03:00").toISOString() }).select().single();
    if (error) return ctx.toast("No se pudo guardar");
    alCambiarCuenta("INSERT", data); el.remove(); alCambiar();
    ctx.toast("¡Listo! Ya está arriba del chat ⏳");
    ctx.avisar(`agregó una cuenta regresiva: ${titulo}`);
  };
}

// ===================== Listas compartidas =====================
let pantallaListas = null;
export function hayListasAbiertas() { return !!pantallaListas?.isConnected; }
export async function refrescarListas(ctx) { if (hayListasAbiertas()) await pantallaListas._pintar(); }
export async function abrirListas(ctx, inicial) {
  const el = ctx.h(`<div class="pantalla"><div class="barra-sup"><button class="icono" id="li-x">←</button><b>📝 Nuestras listas</b><button class="icono" id="li-nueva" aria-label="Nueva lista">➕</button></div>
    <div class="li-tabs" id="li-tabs"></div><div class="li-cuerpo" id="li-c"></div>
    <form class="li-agregar" id="li-f"><input class="campo" id="li-in" maxlength="80" placeholder="Agregar…" autocomplete="off"><button class="boton" type="submit">➕</button></form></div>`);
  document.body.append(el); pantallaListas = el;
  let listas = [], items = [], actual = inicial || null, verHechos = false;
  el.querySelector("#li-x").onclick = () => { el.remove(); pantallaListas = null; };
  const pintar = async () => {
    const [{ data: ls }, { data: its }] = await Promise.all([ctx.sb.from("listas").select("*").order("orden").order("creado"), ctx.sb.from("items").select("*").order("creado")]);
    listas = ls || []; items = its || [];
    if (!listas.find((l) => l.id === actual)) actual = listas[0]?.id || null;
    el.querySelector("#li-tabs").innerHTML = listas.map((l) => {
      const pend = items.filter((i) => i.lista === l.id && !i.hecho).length;
      return `<button class="${l.id === actual ? "sel" : ""}" data-l="${l.id}">${ctx.esc(l.emoji)} ${ctx.esc(l.nombre)}${pend ? ` <i>${pend}</i>` : ""}</button>`;
    }).join("");
    el.querySelectorAll("[data-l]").forEach((b) => b.onclick = () => { actual = b.dataset.l; verHechos = false; pintar(); });
    const deEsta = items.filter((i) => i.lista === actual), pend = deEsta.filter((i) => !i.hecho), hechos = deEsta.filter((i) => i.hecho);
    const fila = (i) => `<div class="li-item ${i.hecho ? "hecho" : ""}"><button class="li-chk" data-t="${i.id}" aria-label="Tildar">${i.hecho ? "✓" : ""}</button><span>${ctx.esc(i.texto)}</span><i>${AVATAR[ctx.usuarioDe(i.por)] || ""}</i><button class="li-x" data-x="${i.id}" aria-label="Borrar">✕</button></div>`;
    const l = listas.find((x) => x.id === actual);
    el.querySelector("#li-c").innerHTML = !l ? `<p class="sub g-sub">Creá una lista con ➕</p>` :
      `${pend.length ? pend.map(fila).join("") : `<p class="sub g-sub">Nada pendiente en ${ctx.esc(l.emoji)} ${ctx.esc(l.nombre)}. Agreguen cosas abajo.</p>`}
      ${hechos.length ? `<button class="g-link li-ver" id="li-ver">${verHechos ? "Ocultar" : "Ver"} lo que ya hicimos (${hechos.length})</button>${verHechos ? hechos.map(fila).join("") : ""}` : ""}
      ${listas.length > 1 ? `<button class="g-link li-borrar" id="li-borrar">Borrar la lista ${ctx.esc(l.nombre)}</button>` : ""}`;
    el.querySelector("#li-ver")?.addEventListener("click", () => { verHechos = !verHechos; pintar(); });
    el.querySelector("#li-borrar")?.addEventListener("click", async () => {
      if (!ctx.confirmar(`¿Borrar la lista ${l.nombre} para los dos?`)) return;
      await ctx.sb.from("listas").delete().eq("id", l.id); actual = null; pintar();
    });
    el.querySelectorAll("[data-t]").forEach((b) => b.onclick = async () => {
      const it = items.find((i) => i.id === b.dataset.t); if (!it) return;
      it.hecho = !it.hecho; ctx.vibrar(12);
      if (it.hecho) ctx.lluvia?.(["✨", "⭐"], 14);
      await ctx.sb.from("items").update({ hecho: it.hecho }).eq("id", it.id); pintar();
    });
    el.querySelectorAll("[data-x]").forEach((b) => b.onclick = async () => { await ctx.sb.from("items").delete().eq("id", b.dataset.x); pintar(); });
  };
  el._pintar = pintar;
  el.querySelector("#li-f").onsubmit = async (e) => {
    e.preventDefault();
    const inp = el.querySelector("#li-in"), t = inp.value.trim();
    if (!t || !actual) return;
    inp.value = "";
    await ctx.sb.from("items").insert({ lista: actual, texto: t }); pintar();
  };
  el.querySelector("#li-nueva").onclick = () => {
    const hj = ctx.hoja(`<h3>Nueva lista</h3><input class="campo g-campo" id="nl-n" maxlength="30" placeholder="Regalos, recetas, planes…">
      <div class="g-emojis">${["📝", "🎁", "🍳", "✈️", "📚", "🛒", "🎵", "💡", "🏠", "🌹"].map((e, i) => `<button class="${i ? "" : "sel"}" data-e="${e}">${e}</button>`).join("")}</div><button class="boton" id="nl-ok">Crear</button>`);
    let emoji = "📝";
    hj.querySelectorAll("[data-e]").forEach((b) => b.onclick = () => { emoji = b.dataset.e; hj.querySelectorAll("[data-e]").forEach((x) => x.classList.toggle("sel", x === b)); });
    hj.querySelector("#nl-ok").onclick = async () => {
      const nombre = hj.querySelector("#nl-n").value.trim(); if (!nombre) return ctx.toast("Ponele un nombre");
      const { data } = await ctx.sb.from("listas").insert({ nombre, emoji, orden: 99 }).select().single();
      hj.remove(); if (data) actual = data.id; pintar();
    };
  };
  await pintar();
}

// ===================== Dibujitos =====================
export function abrirDibujo(ctx) {
  const COLORES = ["#141414", "#FF3D5E", "#FFD23F", "#3FB34F", "#3D7BFF", "#A35CFF", "#FF8A3D"];
  const el = ctx.h(`<div class="pantalla dib"><div class="barra-sup"><button class="icono" id="d-x">✕</button><b>🖍️ Dibujito</b><button class="icono" id="d-undo" aria-label="Deshacer">↶</button><button class="icono" id="d-borrar" aria-label="Borrar todo">🗑️</button></div>
    <div class="dib-zona"><canvas id="d-c" width="720" height="720"></canvas></div>
    <div class="dib-herr"><div class="dib-colores">${COLORES.map((c, i) => `<button style="background:${c}" class="${i ? "" : "sel"}" data-c="${c}" aria-label="Color"></button>`).join("")}<button class="goma" data-c="goma" aria-label="Goma">🧽</button></div>
    <div class="dib-grosor">${[6, 14, 26].map((g, i) => `<button class="${i === 1 ? "sel" : ""}" data-g="${g}"><i style="width:${g / 1.6 + 4}px;height:${g / 1.6 + 4}px"></i></button>`).join("")}</div>
    <button class="boton" id="d-ok">Mandar ➤</button></div></div>`);
  document.body.append(el);
  const cv = el.querySelector("#d-c"), g = cv.getContext("2d");
  const PAPEL = "#FFFDF7";
  const limpiar = () => { g.fillStyle = PAPEL; g.fillRect(0, 0, cv.width, cv.height); };
  limpiar();
  let color = COLORES[0], grosor = 14, trazos = [], actual = null;
  const redibujar = () => {
    limpiar();
    for (const t of trazos) {
      g.strokeStyle = t.c === "goma" ? PAPEL : t.c; g.lineWidth = t.g; g.lineCap = g.lineJoin = "round";
      g.beginPath(); t.p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      if (t.p.length === 1) g.lineTo(t.p[0][0] + .1, t.p[0][1]);
      g.stroke();
    }
  };
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); actual = { c: color, g: grosor, p: [pos(e)] }; trazos.push(actual); redibujar(); });
  cv.addEventListener("pointermove", (e) => { if (!actual) return; actual.p.push(pos(e)); redibujar(); });
  ["pointerup", "pointercancel"].forEach((ev) => cv.addEventListener(ev, () => { actual = null; }));
  el.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => { color = b.dataset.c; el.querySelectorAll("[data-c]").forEach((x) => x.classList.toggle("sel", x === b)); });
  el.querySelectorAll("[data-g]").forEach((b) => b.onclick = () => { grosor = Number(b.dataset.g); el.querySelectorAll("[data-g]").forEach((x) => x.classList.toggle("sel", x === b)); });
  el.querySelector("#d-undo").onclick = () => { trazos.pop(); redibujar(); };
  el.querySelector("#d-borrar").onclick = () => { if (trazos.length && ctx.confirmar("¿Borrar todo el dibujo?")) { trazos = []; redibujar(); } };
  el.querySelector("#d-x").onclick = () => { if (!trazos.length || ctx.confirmar("¿Salir sin mandar el dibujo?")) el.remove(); };
  el.querySelector("#d-ok").onclick = async () => {
    if (!trazos.length) return ctx.toast("Dibujá algo primero 🖍️");
    const bt = el.querySelector("#d-ok"); bt.disabled = true; bt.textContent = "Mandando…";
    try {
      const blob = await new Promise((r) => cv.toBlob(r, "image/webp", .9));
      const path = await ctx.subir(blob, "webp", "image/webp");
      el.remove();
      await ctx.enviar({ tipo: "sticker", archivo: path, texto: "🖍️ Dibujito", meta: { dibujo: true } });
    } catch (_) { bt.disabled = false; bt.textContent = "Mandar ➤"; ctx.toast("No se pudo mandar el dibujo"); }
  };
}

// ===================== Destacados =====================
export async function pantallaDestacados(ctx) {
  const el = ctx.h(`<div class="pantalla"><div class="barra-sup"><button class="icono" id="de-x">←</button><b>⭐ Destacados</b></div><div class="de-lista" id="de-l"><p class="sub g-sub">Cargando…</p></div></div>`);
  document.body.append(el);
  el.querySelector("#de-x").onclick = () => el.remove();
  const { data } = await ctx.sb.from("mensajes").select("*").eq("destacado", true).eq("borrado", false).order("creado", { ascending: false }).limit(300);
  const l = el.querySelector("#de-l");
  if (!data?.length) { l.innerHTML = `<p class="sub g-sub">Todavía no hay mensajes destacados.<br>Mantené apretado un mensaje lindo y tocá <b>⭐ Destacar</b> para guardarlo acá para siempre.</p>`; return; }
  l.innerHTML = data.map((m) => `<button class="de-item de-${ctx.usuarioDe(m.autor)}" data-id="${m.id}">
    ${m.tipo === "foto" ? `<img data-path="${ctx.esc(m.archivo)}" alt="">` : m.tipo === "sticker" && m.archivo ? `<img class="st" data-path="${ctx.esc(m.archivo)}" alt="">` : ""}
    <div><span>${ctx.esc(m.tipo === "texto" ? m.texto : ctx.resumen(m))}</span><small>${ctx.esc(ctx.nombreDe(m.autor))} · ${ctx.esc(fechaLinda(m.creado, false))}</small></div></button>`).join("");
  l.querySelectorAll("img[data-path]").forEach(async (i) => { const u = await ctx.urlFirmada(i.dataset.path); if (u) i.src = u; });
  l.querySelectorAll("[data-id]").forEach((b) => b.onclick = () => { if (ctx.irA(b.dataset.id)) el.remove(); else ctx.toast("Ese mensaje es viejito: subí en el chat para encontrarlo"); });
}

// ===================== Editar =====================
export function hojaEditar(ctx, m) {
  const el = ctx.hoja(`<h3>✏️ Editar mensaje</h3><textarea class="campo g-campo" id="ed-t" rows="4" maxlength="4000"></textarea><button class="boton" id="ed-ok">Guardar</button>`);
  const t = el.querySelector("#ed-t"); t.value = m.texto || ""; setTimeout(() => t.focus(), 50);
  el.querySelector("#ed-ok").onclick = async () => {
    const v = t.value.trim();
    if (!v) return ctx.toast("No puede quedar vacío");
    if (v === m.texto) return el.remove();
    const { data, error } = await ctx.sb.from("mensajes").update({ texto: v }).eq("id", m.id).select().single();
    if (error) return ctx.toast("No se pudo editar");
    el.remove(); ctx.actualizado(data);
  };
}
