// Mimos y recuerdos: abrazos, vales de amor y buscar en el chat
import { chispas } from "./movimiento.js";

// ---------- Abrazo ----------
export function hojaAbrazo(ctx) {
  const otro = ctx.nombreOtro();
  const el = ctx.hoja(`<h3>🤗 Un abrazo</h3><div class="ab-opciones">
    <button data-a="pedir"><img src="sprites/panda.webp" alt=""><b>Necesito un abrazo</b><small>No hace falta explicar nada</small></button>
    <button data-a="dar"><img src="sprites/rosa-2.webp" alt=""><b>Te abrazo</b><small>Le llega a ${ctx.esc(otro)} al instante</small></button></div>`);
  el.querySelector('[data-a="pedir"]').onclick = () => { el.remove(); ctx.enviar({ tipo: "sticker", texto: "🤗 Necesito un abrazo", meta: { abrazo: { pide: true } } }, { aviso: "necesita un abrazo", fuerte: true }); };
  el.querySelector('[data-a="dar"]').onclick = () => {
    el.remove();
    ctx.enviar({ tipo: "sticker", texto: "🤗 Te abrazo", meta: { abrazo: { dado: { por: ctx.yo.id, cuando: new Date().toISOString() } } } }, { aviso: "te dio un abrazo", fuerte: true });
    animarAbrazo("Le diste un abrazo");
  };
}
export function tarjetaAbrazoHTML(m, ctx) {
  const a = m.meta.abrazo, mia = m.autor === ctx.yo.id, quien = ctx.esc(ctx.nombreDe(m.autor));
  if (a.dado) return `<div class="ab-tarjeta"><div class="ab-dibujo"><img src="stickers/garabato/juntitos.webp" alt=""></div><b>${a.pide ? "Se abrazaron" : mia ? "Le diste un abrazo" : `${quien} te abrazó`}</b><button data-ab="ver">Verlo de nuevo</button></div>`;
  return `<div class="ab-tarjeta"><div class="ab-dibujo chico"><img src="sprites/panda.webp" alt=""></div><b>${mia ? "Pediste un abrazo" : `${quien} necesita un abrazo`}</b>${mia ? `<small>Va a estar acá hasta que llegue</small>` : `<button class="si" data-ab="dar">🤗 Abrazar</button>`}</div>`;
}
export function activarAbrazo(b, m, ctx) {
  b.querySelector('[data-ab="ver"]')?.addEventListener("click", (e) => { e.stopPropagation(); animarAbrazo(); });
  const dar = b.querySelector('[data-ab="dar"]');
  if (dar) dar.onclick = async (e) => {
    e.stopPropagation(); dar.disabled = true;
    const meta = { ...m.meta, abrazo: { ...m.meta.abrazo, dado: { por: ctx.yo.id, cuando: new Date().toISOString() } } };
    const { data, error } = await ctx.sb.from("mensajes").update({ meta }).eq("id", m.id).select().single();
    if (error) { dar.disabled = false; return ctx.toast("No se pudo, probá de nuevo"); }
    ctx.actualizado(data); animarAbrazo("Se abrazaron");
    ctx.sb.functions.invoke("notificar", { body: { aviso: "te dio un abrazo", fuerte: true } }).catch(() => {});
  };
}
// si el abrazo llegó mientras no estabas, se ve una sola vez al entrar
export function revisarAbrazos(msgs, ctx) {
  let vistos; try { vistos = JSON.parse(localStorage.getItem("np-abrazos") || "[]"); } catch (_) { vistos = []; }
  const nuevos = [...msgs].filter((m) => !m.borrado && m.meta?.abrazo?.dado && m.meta.abrazo.dado.por !== ctx.yo.id && !vistos.includes(m.id) && Date.now() - new Date(m.meta.abrazo.dado.cuando) < 3 * 864e5);
  if (!nuevos.length || document.hidden || document.querySelector("#splash, .regalo")) return;
  localStorage.setItem("np-abrazos", JSON.stringify([...vistos, ...nuevos.map((m) => m.id)].slice(-60)));
  animarAbrazo(`${ctx.nombreOtro()} te abrazó`);
}
export function animarAbrazo(texto = "") {
  document.querySelector(".abrazo")?.remove();
  try { navigator.vibrate?.([60, 80, 60, 80, 420]); } catch (_) {}
  const el = document.createElement("div");
  el.className = "abrazo";
  el.innerHTML = `<div class="ab-escena"><img class="ab-panda" src="sprites/panda.webp" alt=""><img class="ab-rosa" src="sprites/rosa-2.webp" alt=""><div class="ab-juntos"><img src="stickers/garabato/juntitos.webp" alt=""></div></div><p></p>`;
  el.querySelector("p").textContent = texto || "Un abrazo, aunque estemos lejos";
  document.body.append(el);
  setTimeout(() => { chispas(innerWidth / 2, innerHeight * .42, "corazones"); chispas(innerWidth / 2, innerHeight * .42, "petalos"); }, 950);
  const salir = () => { el.classList.add("fuera"); setTimeout(() => el.remove(), 400); };
  const t = setTimeout(salir, 3600); el.onclick = () => { clearTimeout(t); salir(); };
}

// ---------- Vales de amor ----------
const IDEAS = [
  ["🐨", "Modo koala", "Diez minutos de abrazos sin mirar el celu"], ["🍕", "La última porción", "El último bocado de algo rico es tuyo"],
  ["🎲", "Revancha infinita", "Una tarde de juegos de mesa que elegís vos"], ["🌙", "Cinco minutitos más", "Un ratito extra juntos antes de despedirnos"],
  ["🌹", "Hoy te cuido yo", "Elegís una tarea y la hago por vos"], ["🪐", "Escapada del planeta", "Una cita sorpresa preparada para vos"],
  ["🎬", "Elegís la peli", "Sin quejas ni negociaciones"], ["💆", "Masajitos", "Los que quieras, donde quieras"],
];
const ESTADO = { guardado: "Sin vencimiento", pedido: "Lo quiere usar", usado: "Cumplido 💞" };
const valeHTML = (v, ctx, pie = "") => `<div class="va-vale ${v.estado || ""}"><span class="va-emoji">${ctx.esc(v.emoji)}</span><div><small>Vale por</small><b>${ctx.esc(v.titulo)}</b>${v.detalle ? `<p>${ctx.esc(v.detalle)}</p>` : ""}${pie}</div></div>`;
export function tarjetaValeHTML(m, ctx) {
  const v = m.meta.vale, mia = m.autor === ctx.yo.id, q = ctx.esc(ctx.nombreDe(m.autor));
  const t = { regalo: mia ? "Le regalaste un vale" : `${q} te regaló un vale`, canje: mia ? "Querés usar tu vale" : `${q} quiere usar su vale`, usado: "Vale cumplido 💞" }[v.accion] || "Vale";
  return `<div class="va-msj"><small>${t}</small>${valeHTML(v, ctx)}<button data-vales>${v.accion === "regalo" && !mia ? "Ver mis vales" : "Ver los vales"}</button></div>`;
}
const enChat = (v, accion) => ({ tipo: "sticker", texto: `🎟️ ${v.titulo}`, meta: { vale: { id: v.id, emoji: v.emoji, titulo: v.titulo, detalle: v.detalle, accion } } });
let pantallaAbierta = null;
export const refrescarVales = () => pantallaAbierta?.isConnected && pantallaAbierta._pintar();
export async function pantallaVales(ctx, tab = "mios") {
  const el = ctx.h(`<div class="pantalla"><div class="barra-sup"><button class="icono" data-x aria-label="Volver">←</button><b>Vales de amor</b></div>
    <div class="va-cont"><div class="tabs"><button data-t="mios">Los míos</button><button data-t="dados">Los que regalé</button></div><button class="boton va-nuevo">🎟️ Regalar un vale</button><div class="va-lista"></div></div></div>`);
  document.body.append(el); pantallaAbierta = el;
  el.querySelector("[data-x]").onclick = () => el.remove();
  el.querySelector(".va-nuevo").onclick = () => hojaNuevoVale(ctx, () => { tab = "dados"; el._pintar(); });
  el.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => { tab = b.dataset.t; el._pintar(); });
  el._pintar = async () => {
    el.querySelectorAll("[data-t]").forEach((b) => b.classList.toggle("activo", b.dataset.t === tab));
    const { data, error } = await ctx.sb.from("vales").select("*").order("creado", { ascending: false });
    const l = el.querySelector(".va-lista");
    if (error) { l.innerHTML = `<p class="sub">No se pudieron cargar. Probá de nuevo.</p>`; return; }
    const orden = { pedido: 0, guardado: 1, usado: 2 }, mios = tab === "mios";
    const vs = (data || []).filter((v) => (mios ? v.para : v.de) === ctx.yo.id).sort((a, b) => orden[a.estado] - orden[b.estado]);
    l.innerHTML = vs.length ? "" : `<p class="sub">${mios ? `Todavía no tenés vales. Cuando ${ctx.esc(ctx.nombreOtro())} te regale uno, queda guardado acá.` : "Regalá el primero: puede ser una idea de la lista o una tuya."}</p>`;
    vs.forEach((v) => {
      const pie = `<div class="va-pie"><small>${ESTADO[v.estado]}</small>${v.estado === "guardado" && mios ? `<button data-e="pedido">Usarlo</button>` : ""}${v.estado === "guardado" && !mios ? `<button data-e="borrar">Sacar</button>` : ""}${v.estado === "pedido" ? `<button data-e="usado">Ya lo cumplimos</button><button data-e="guardado">Otro día</button>` : ""}</div>`;
      const n = ctx.h(valeHTML(v, ctx, pie));
      n.querySelectorAll("[data-e]").forEach((b) => b.onclick = async () => {
        const e = b.dataset.e;
        if (e === "borrar" && !ctx.confirmar(`¿Sacar el vale “${v.titulo}”?`)) return;
        b.disabled = true;
        const q = e === "borrar" ? ctx.sb.from("vales").delete().eq("id", v.id) : ctx.sb.from("vales").update({ estado: e }).eq("id", v.id);
        const { error: er } = await q;
        if (er) { b.disabled = false; return ctx.toast("No se pudo, probá de nuevo"); }
        if (e === "pedido") ctx.enviar(enChat(v, "canje"), { aviso: `quiere usar su vale: ${v.titulo}` });
        if (e === "usado") { ctx.enviar(enChat(v, "usado"), { aviso: `marcó como cumplido el vale: ${v.titulo}` }); chispas(innerWidth / 2, innerHeight * .4, "corazones"); }
        el._pintar();
      });
      l.append(n);
    });
  };
  el._pintar();
}
function hojaNuevoVale(ctx, listo) {
  const el = ctx.hoja(`<h3>🎟️ Un vale para ${ctx.esc(ctx.nombreOtro())}</h3><div class="va-ideas">${IDEAS.map(([e, t], i) => `<button data-i="${i}">${e} ${t}</button>`).join("")}</div>
    <div class="va-form"><input class="campo" id="va-e" maxlength="8" value="🎟️" aria-label="Emoji"><input class="campo" id="va-t" maxlength="60" placeholder="Vale por…" aria-label="Vale por"></div>
    <textarea class="campo g-campo" id="va-d" rows="2" maxlength="200" placeholder="Un detalle (si querés)"></textarea><button class="boton" id="va-ok" style="width:100%">Regalar</button>`);
  const $ = (s) => el.querySelector(s);
  el.querySelectorAll("[data-i]").forEach((b) => b.onclick = () => { const [e, t, d] = IDEAS[b.dataset.i]; $("#va-e").value = e; $("#va-t").value = t; $("#va-d").value = d; el.querySelectorAll("[data-i]").forEach((x) => x.classList.toggle("activo", x === b)); });
  $("#va-ok").onclick = async () => {
    const titulo = $("#va-t").value.trim(); if (!titulo) return ctx.toast("Elegí una idea o escribí la tuya");
    const para = ctx.idOtro(); if (!para) return ctx.toast("Todavía no se puede");
    $("#va-ok").disabled = true;
    const { data, error } = await ctx.sb.from("vales").insert({ emoji: $("#va-e").value.trim() || "🎟️", titulo, detalle: $("#va-d").value.trim(), para }).select().single();
    if (error) { $("#va-ok").disabled = false; return ctx.toast("No se pudo regalar, probá de nuevo"); }
    el.remove(); await ctx.enviar(enChat(data, "regalo"), { aviso: "te regaló un vale" }); ctx.toast("¡Vale regalado! 🎟️"); listo?.();
  };
}

// ---------- Buscar en el chat ----------
const plano = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function marcar(texto, q, esc) {
  // se compara letra por letra para que la posición no se corra con las tildes
  const letras = [...texto], base = letras.map((c) => plano(c) || " ").map((c) => c[0]).join(""), i = base.indexOf(plano(q));
  if (i < 0) return esc(texto.slice(0, 160));
  const n = [...q].length, a = Math.max(0, i - 40);
  return `${a ? "…" : ""}${esc(letras.slice(a, i).join(""))}<mark>${esc(letras.slice(i, i + n).join(""))}</mark>${esc(letras.slice(i + n, i + n + 90).join(""))}${letras.length > i + n + 90 ? "…" : ""}`;
}
export function pantallaBuscar(ctx) {
  const el = ctx.h(`<div class="pantalla"><div class="barra-sup"><button class="icono" data-x aria-label="Volver">←</button><b>Buscar en el chat</b></div>
    <form class="bu-form"><input class="campo" type="search" enterkeyhint="search" placeholder="Una palabra o frase…" aria-label="Buscar en el chat" maxlength="80"></form><div class="bu-res"><p class="sub">Encontrá cualquier mensaje que se hayan escrito.</p></div></div>`);
  document.body.append(el);
  el.querySelector("[data-x]").onclick = () => el.remove();
  const inp = el.querySelector("input"), res = el.querySelector(".bu-res");
  const cuando = (f) => new Date(f).toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" }) + " · " + new Date(f).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Argentina/Buenos_Aires" });
  let t = null, n = 0;
  const buscar = async () => {
    const q = inp.value.trim(), k = ++n;
    if (q.length < 2) { res.innerHTML = `<p class="sub">Escribí al menos dos letras.</p>`; return; }
    const { data, error } = await ctx.sb.rpc("buscar_mensajes", { p_q: q });
    if (k !== n) return;
    if (error) { res.innerHTML = `<p class="sub">No se pudo buscar. Probá de nuevo.</p>`; return; }
    res.innerHTML = data?.length ? `<p class="sub">${data.length === 60 ? "Los 60 más nuevos" : data.length === 1 ? "1 mensaje" : `${data.length} mensajes`}</p>` : `<p class="sub">No hay mensajes con “${ctx.esc(q)}”.</p>`;
    (data || []).forEach((m) => {
      const f = ctx.h(`<div class="bu-item"><button><small>${ctx.esc(ctx.nombreDe(m.autor))} · ${cuando(m.creado)}</small><span>${marcar(m.texto, q, ctx.esc)}</span></button></div>`);
      f.firstElementChild.onclick = async () => {
        const ya = f.querySelector(".bu-contexto"); if (ya) return ya.remove();
        const s = () => ctx.sb.from("mensajes").select("*").eq("borrado", false);
        const [a, d] = await Promise.all([s().lt("creado", m.creado).order("creado", { ascending: false }).limit(6), s().gt("creado", m.creado).order("creado").limit(6)]);
        if (f.querySelector(".bu-contexto")) return;
        f.append(ctx.h(`<div class="bu-contexto">${[...(a.data || []).reverse(), m, ...(d.data || [])].map((x) => `<p class="de-${ctx.usuarioDe(x.autor)}${x.id === m.id ? " este" : ""}">${ctx.esc(ctx.resumen(x))}</p>`).join("")}</div>`));
      };
      res.append(f);
    });
  };
  inp.oninput = () => { clearTimeout(t); t = setTimeout(buscar, 400); };
  el.querySelector("form").onsubmit = (e) => { e.preventDefault(); clearTimeout(t); inp.blur(); buscar(); };
  setTimeout(() => inp.focus(), 100);
}
