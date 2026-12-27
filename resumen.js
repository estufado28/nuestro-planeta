// El resumen del mes: una historia que se pasa tocando
import { chispas, reducido } from "./movimiento.js";
const TZ = "America/Argentina/Buenos_Aires";
const num = (n) => Number(n || 0).toLocaleString("es-AR");
export const mesActual = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date()).slice(0, 7);
export const mesAnterior = () => { const [a, m] = mesActual().split("-").map(Number); return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`; };
export const nombreMes = (c) => new Date(`${c}-15T12:00:00Z`).toLocaleDateString("es-AR", { month: "long", timeZone: "UTC" });
const claveVisto = (ctx, mes) => `np-resumen-${ctx.yo.usuario}-${mes}`;
// del 1 al 7 se ofrece arriba del chat, hasta que lo mire
export function hayNuevo(ctx) {
  const dia = Number(new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date()).slice(8));
  let visto = null; try { visto = localStorage.getItem(claveVisto(ctx, mesAnterior())); } catch (_) {}
  return dia <= 7 && !visto && mesAnterior() >= "2026-12";
}
const s = (n, uno, varios) => (Number(n) === 1 ? uno : varios);

function paginas(r, mes, ctx, fotos) {
  const M = nombreMes(mes), p = [];
  const sticker = (x) => `stickers/${encodeURIComponent(x.pack)}/${encodeURIComponent(x.id)}.webp`;
  const quien = (id) => ctx.esc(ctx.nombreDe(id));
  p.push(["rosa", `<img class="rs-heroe" src="sprites/planeta.webp" alt=""><img class="rs-rosa" src="sprites/rosa-2.webp" alt=""><h2>Nuestro ${M}</h2><p>Lo que pasó en este planeta, en un ratito.</p><small>Tocá para seguir</small>`]);
  p.push(["amarillo", `<p>Se escribieron los dos durante</p><b class="rs-num">${num(r.dias)}</b><h2>${s(r.dias, "día", "días")}</h2><p>y se mandaron <strong>${num(r.total)}</strong> mensajes.</p>`]);
  if (r.carino || r.risas) p.push(["bordo", `<img class="rs-sticker" src="stickers/garabato/${r.carino ? "te-quiero" : "jajaja"}.webp" alt="">${r.carino ? `<p>Se dijeron “te amo”, “te quiero” o “te extraño”</p><b class="rs-num">${num(r.carino)}</b><h2>${s(r.carino, "vez", "veces")}</h2>` : ""}${r.risas ? `<p>Y se rieron por escrito en <strong>${num(r.risas)}</strong> mensajes.</p>` : ""}`]);
  if (r.audios) { const min = Math.max(1, Math.round(r.segundos / 60)); p.push(["celeste", `<img class="rs-icono" src="icons/ui/microfono.webp" alt=""><p>Se escucharon la voz</p><b class="rs-num">${num(min)}</b><h2>${s(min, "minuto", "minutos")}</h2><p>en <strong>${num(r.audios)}</strong> ${s(r.audios, "audio", "audios")}.</p>`]); }
  if (fotos.length) p.push(["crema", `<div class="rs-fotos n${fotos.length}">${fotos.map((u) => `<img src="${ctx.esc(u)}" alt="">`).join("")}</div><h2>${num(r.fotos)} ${s(r.fotos, "foto", "fotos")}</h2><p>Estas son de las que más les gustaron.</p>`]);
  if (r.sticker_top?.length) p.push(["verde", `<h2>Los stickers preferidos</h2><div class="rs-duo">${r.sticker_top.map((x) => `<div><img src="${sticker(x)}" alt=""><b>${quien(x.autor)}</b></div>`).join("")}</div>${r.besos ? `<p>Y la boquita mandó dos besos <strong>${num(r.besos)}</strong> ${s(r.besos, "vez", "veces")}.</p>` : ""}`]);
  if (r.dia_max) p.push(["lila", `<p>El día que más hablaron</p><h2 class="rs-dia">${new Date(r.dia_max.dia + "T12:00:00Z").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</h2><p><strong>${num(r.dia_max.n)}</strong> mensajes en un solo día.</p><hr><p>Su hora de siempre: <strong>las ${r.hora}</strong>.</p>`.replace("las 1</strong>", "la 1</strong>")]);
  const [a, m] = mes.split("-").map(Number), sig = nombreMes(m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`);
  p.push(["rosa", `<img class="rs-sticker" src="stickers/garabato/juntitos.webp" alt=""><h2>Gracias por este ${M}</h2><p>${sig[0].toUpperCase() + sig.slice(1)} ya está esperando en el planeta.</p><button class="rs-fin">Volver al chat</button>`]);
  return p;
}

export async function abrirResumen(ctx, mes, { previa } = {}) {
  if (document.querySelector(".resumen")) return;
  const el = ctx.h(`<div class="resumen" role="dialog" aria-label="Resumen de ${nombreMes(mes)}"><div class="rs-barras"></div><button class="rs-x" aria-label="Cerrar">✕</button><div class="rs-pag"><p>Juntando recuerdos…</p></div></div>`);
  document.body.append(el);
  const cerrar = () => { removeEventListener("keydown", tecla); el.remove(); };
  let ir = () => {}, i = 0;
  const tecla = (e) => { if (e.key === "Escape") cerrar(); if (e.key === "ArrowRight") ir(i + 1); if (e.key === "ArrowLeft") ir(i - 1); };
  addEventListener("keydown", tecla);
  el.querySelector(".rs-x").onclick = (e) => { e.stopPropagation(); cerrar(); };
  const { data: r, error } = await ctx.sb.rpc("resumen_mes", { p_mes: `${mes}-01` });
  if (error || !r?.total) { cerrar(); return ctx.toast(error ? "No se pudo armar el resumen. Probá de nuevo" : "Ese mes no tiene mensajes"); }
  const fotos = (await Promise.all((r.fotos_top || []).map((f) => ctx.urlFirmada(f).catch(() => null)))).filter(Boolean);
  if (!el.isConnected) return;
  const ps = paginas(r, mes, ctx, fotos), barras = el.querySelector(".rs-barras"), pag = el.querySelector(".rs-pag");
  barras.innerHTML = "<i></i>".repeat(ps.length);
  ir = (n) => {
    if (n < 0 || n >= ps.length) return;
    i = n; el.dataset.color = ps[n][0]; pag.innerHTML = ps[n][1];
    pag.classList.remove("entra"); void pag.offsetWidth; pag.classList.add("entra");
    [...barras.children].forEach((b, k) => b.classList.toggle("on", k <= n));
    pag.querySelectorAll(".rs-fotos img").forEach((im) => im.onerror = () => im.remove());
    pag.querySelector(".rs-fin")?.addEventListener("click", (e) => { e.stopPropagation(); cerrar(); });
    if (n === ps.length - 1) {
      if (!previa) try { localStorage.setItem(claveVisto(ctx, mes), "1"); } catch (_) {}
      document.querySelector("#chip-resumen")?.toggleAttribute("hidden", !hayNuevo(ctx));
      if (!reducido()) setTimeout(() => chispas(innerWidth / 2, innerHeight / 3, "petalos"), 350);
    }
  };
  el.onclick = (e) => { ctx.vibrar(8); ir(i + (e.clientX < innerWidth * .3 ? -1 : 1)); };
  ir(0);
}
