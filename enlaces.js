// Enlaces del chat: se pueden tocar y muestran una vista previa (TikTok, YouTube, Instagram y páginas)
const RE = /https?:\/\/[^\s<>"]+/gi;
const limpio = (u) => u.replace(/[)\].,;:!?…]+$/, "");
export const primerEnlace = (t) => { const m = (t || "").match(RE); return m ? limpio(m[0]) : null; };
const seguro = (u) => { try { return /^https?:$/.test(new URL(u).protocol) ? u : null; } catch (_) { return null; } };
export function idYoutube(t) {
  try {
    const u = new URL(t), h = u.hostname.replace(/^(www|m|music)\./, "");
    const id = h === "youtu.be" ? u.pathname.slice(1).split("/")[0] : /^youtube(-nocookie)?\.com$/.test(h) ? u.searchParams.get("v") || u.pathname.match(/^\/(?:shorts|live|embed|v)\/([^/?]+)/)?.[1] || "" : "";
    return /^[\w-]{11}$/.test(id) ? id : null;
  } catch (_) { return null; }
}

// texto con los enlaces tocables; si el mensaje es solo el enlace y ya está la tarjeta, el texto sobra
export function textoConEnlaces(m, esc) {
  const t = m.texto || "", v = vistaDe(m);
  if (v && t.trim() === v.url) return "";
  let fin = 0, out = "";
  for (const x of t.matchAll(RE)) {
    const u = limpio(x[0]);
    if (!seguro(u)) continue;
    out += esc(t.slice(fin, x.index)) + `<a class="enlace" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a>`;
    fin = x.index + u.length;
  }
  return out + esc(t.slice(fin));
}
function vistaDe(m) { const v = m.meta?.vista; return v && v.url === primerEnlace(m.texto) && seguro(v.url) ? v : null; }

const ICONO = { youtube: "▶️", tiktok: "🎵", instagram: "📸", web: "🔗" };
function reproductor(v) {
  if (v.tipo === "youtube" && !v.solo && /^[\w-]{11}$/.test(v.id || "")) return `https://www.youtube.com/embed/${v.id}?autoplay=1&playsinline=1&rel=0`;
  if (v.tipo === "tiktok" && /^\d+$/.test(v.id || "")) return `https://www.tiktok.com/player/v1/${v.id}?autoplay=1&rel=0&music_info=1&description=0`;
  if (v.tipo === "instagram" && /^(reel|p|tv)\/[\w-]+$/.test(v.id || "")) return `https://www.instagram.com/${v.id}/embed/`;
  return null;
}
// TikTok no entrega la portada: su propio reproductor, en pausa, es la vista previa
const esPrevia = (v) => v.tipo === "tiktok" && !v.foto && /^\d+$/.test(v.id || "");
const mirador = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { mirador.unobserve(e.target); e.target._montar?.(); } }), { rootMargin: "300px" }) : null;
export function tarjetaEnlaceHTML(m, esc, conTele) {
  const v = vistaDe(m); if (!v) return "";
  const play = reproductor(v), tapa = v.foto ? `data-path="${esc(v.foto)}"` : /^https:\/\/i\.ytimg\.com\//.test(v.img || "") ? `src="${esc(v.img)}"` : "";
  return `<div class="ln-tarjeta ln-${esc(v.tipo)}${v.corto ? " ln-alta" : ""}">
    ${esPrevia(v) ? `<div class="ln-video ln-previa"><span class="ln-hueco">🎵</span></div>` : tapa || play ? `<div class="ln-tapa"${play ? ' role="button" tabindex="0" aria-label="Ver acá"' : ""}>${tapa ? `<img ${tapa} alt="" loading="lazy">` : `<span class="ln-hueco">${ICONO[v.tipo] || "🔗"}</span>`}${play ? '<i class="ln-play">▶</i>' : ""}</div>` : ""}
    <div class="ln-info"><small>${ICONO[v.tipo] || "🔗"} ${esc(v.sitio || "")}</small>
      ${v.titulo ? `<b>${esc(v.titulo)}</b>` : ""}${v.autor ? `<span>${esc(v.autor)}</span>` : ""}</div>
    <div class="ln-botones"><a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">${v.tipo === "web" ? "Abrir" : `Abrir en ${esc(v.sitio)}`} ↗</a>${conTele && v.tipo === "youtube" && !v.solo ? `<button data-tele>📺 Ver juntos</button>` : ""}</div>
  </div>`;
}

const pedidas = new Set();
export function activarEnlace(b, m, ctx) {
  const url = primerEnlace(m.texto); if (!url) return;
  const v = vistaDe(m);
  if (!v) {
    // la busca una sola vez por mensaje; el resultado queda guardado para los dos
    const k = m.id + url;
    if (pedidas.has(k) || !seguro(url)) return;
    pedidas.add(k);
    ctx.sb.functions.invoke("vista", { body: { mensaje: m.id } }).then(({ data }) => { if (data?.vista) ctx.guardar(m.id, data.vista); }).catch(() => {});
    return;
  }
  const previa = b.querySelector(".ln-previa");
  if (previa) {
    previa._montar = () => { previa.insertAdjacentHTML("beforeend", `<iframe src="https://www.tiktok.com/player/v1/${v.id}?autoplay=0&rel=0&music_info=1&description=1" title="TikTok" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`); };
    mirador ? mirador.observe(previa) : previa._montar();
  }
  const tapa = b.querySelector(".ln-tapa[role]"), src = reproductor(v);
  if (tapa && src) {
    const ver = (e) => {
      e.stopPropagation();
      const caja = document.createElement("div");
      caja.className = "ln-video";
      caja.innerHTML = `<iframe src="${src}" title="Video" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><button class="ln-cerrar" aria-label="Cerrar el video">✕</button>`;
      caja.querySelector("button").onclick = (ev) => { ev.stopPropagation(); caja.replaceWith(tapa); };
      tapa.replaceWith(caja);
    };
    tapa.onclick = ver;
    tapa.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ver(e); } };
  }
  const tele = b.querySelector("[data-tele]");
  if (tele) tele.onclick = (e) => { e.stopPropagation(); ctx.tele?.({ id: v.id, titulo: v.titulo || "Video", canal: v.autor || "" }); };
}
