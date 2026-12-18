// Música con Spotify: buscar, compartir, escuchar juntos y nuestra lista
export async function buscarSpotify(sb, q) {
  const { data, error } = await sb.functions.invoke("spotify", { body: { accion: "buscar", q } });
  if (error) {
    let msg = "";
    try { msg = (await error.context?.json?.())?.error || ""; } catch (_) {}
    throw new Error(msg || "error");
  }
  return data?.temas || [];
}
const aMensaje = (t) => ({ tipo: "musica", texto: `🎵 ${t.titulo} · ${t.artistas}`, meta: { spotify: { id: t.id, titulo: t.titulo, artistas: t.artistas, imagen: t.imagen } } });
export const enlaceSpotify = (id) => `https://open.spotify.com/track/${encodeURIComponent(id)}`;

export async function compartirPorComando(ctx, q) {
  ctx.toast(`Buscando “${q}”…`);
  try {
    const temas = await buscarSpotify(ctx.sb, q);
    if (!temas.length) return ctx.toast("No encontré ese tema 😕");
    await ctx.enviar(aMensaje(temas[0]));
  } catch (e) { ctx.toast(e.message === "falta_config" ? "Falta conectar Spotify" : "No se pudo buscar en Spotify"); }
}

export function tarjetaMusicaHTML(s, esc) {
  return `<div class="mu-tarjeta">
    <div class="mu-cab">${s.imagen ? `<img src="${esc(s.imagen)}" alt="" loading="lazy">` : `<div class="mu-sin">🎵</div>`}
      <div class="mu-info"><b>${esc(s.titulo)}</b><small>${esc(s.artistas)}</small></div></div>
    <div class="mu-acciones">
      <button data-mu="play">▶ Escuchar</button>
      <button data-mu="juntos">🎧 Juntos</button>
      <button data-mu="guardar">➕ Lista</button>
    </div>
    <div class="mu-embed"></div></div>`;
}

export function activarTarjetaMusica(b, s, ctx) {
  b.querySelectorAll("[data-mu]").forEach((btn) => btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const a = btn.dataset.mu;
    if (a === "play") {
      const cont = b.querySelector(".mu-embed");
      if (cont.firstChild) { cont.innerHTML = ""; return; }
      cont.innerHTML = `<iframe src="https://open.spotify.com/embed/track/${encodeURIComponent(s.id)}?utm_source=generator" width="100%" height="80" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" title="Reproductor de Spotify"></iframe>
        <a class="mu-abrir" href="${enlaceSpotify(s.id)}" target="_blank" rel="noopener">Abrir en Spotify</a>`;
    }
    if (a === "juntos") proponerJuntos(ctx, s);
    if (a === "guardar") guardarEnLista(ctx, s);
  }));
}

async function guardarEnLista(ctx, s) {
  const { error } = await ctx.sb.from("canciones").insert({ spotify_id: s.id, titulo: s.titulo, artistas: s.artistas, imagen: s.imagen });
  if (error && error.code === "23505") return ctx.toast("Ya está en nuestra lista 🎶");
  ctx.toast(error ? "No se pudo guardar" : "Guardada en nuestra lista 🎶");
}

// ---------- Escuchar juntos ----------
export function proponerJuntos(ctx, s) {
  if (!ctx.otroOnline()) {
    ctx.avisar(`quiere escuchar ${s.titulo} con vos`);
    return ctx.toast(`${ctx.nombreOtro()} no está conectada ahora. Le avisamos 🎧`);
  }
  ctx.canal()?.send({ type: "broadcast", event: "musica-juntos", payload: { s, de: ctx.yo.id } });
  ctx.toast(`Esperando que ${ctx.nombreOtro()} se sume… 🎧`);
}
export function recibirPropuesta(ctx, { s }) {
  const el = ctx.h(`<div class="hoja"><div class="hoja-cont mu-propuesta">
      ${s.imagen ? `<img src="${ctx.esc(s.imagen)}" alt="">` : ""}
      <h3>${ctx.esc(ctx.nombreOtro())} quiere escuchar juntos</h3>
      <p class="sub"><b>${ctx.esc(s.titulo)}</b> · ${ctx.esc(s.artistas)}</p>
      <div class="mu-botones"><button class="boton sec" data-a="no">Ahora no</button><button class="boton" data-a="si">🎧 Dale</button></div></div></div>`);
  el.querySelector('[data-a="no"]').onclick = () => { el.remove(); ctx.canal()?.send({ type: "broadcast", event: "musica-no", payload: {} }); };
  el.querySelector('[data-a="si"]').onclick = () => {
    el.remove();
    const t = Date.now() + 3500;
    ctx.canal()?.send({ type: "broadcast", event: "musica-ok", payload: { s, t } });
    cuentaYAbrir(ctx, s, t);
  };
  document.body.append(el);
}
export function cuentaYAbrir(ctx, s, t) {
  const el = ctx.h(`<div class="mu-cuenta"><p>Escuchando juntos</p><b>3</b><small>${ctx.esc(s.titulo)}</small></div>`);
  document.body.append(el);
  const num = el.querySelector("b");
  const tic = setInterval(() => {
    const faltan = Math.ceil((t - Date.now()) / 1000);
    if (faltan > 0) { num.textContent = faltan; return; }
    clearInterval(tic); num.textContent = "▶";
    setTimeout(() => el.remove(), 900);
    // abre la app de Spotify; si no está, la web
    const web = enlaceSpotify(s.id);
    location.href = `spotify:track:${encodeURIComponent(s.id)}`;
    setTimeout(() => { if (!document.hidden) window.open(web, "_blank"); }, 1500);
  }, 200);
}

// ---------- Hoja de música: buscar y nuestra lista ----------
export function hojaMusica(ctx) {
  const el = ctx.hoja(`<h3>🎵 Música</h3>
    <div class="tabs"><button class="activo" data-t="buscar">Buscar</button><button data-t="lista">Nuestra lista</button></div>
    <div class="mu-cuerpo"></div><p class="mu-firma">Con Spotify · tip: escribí <b>/musica</b> y el nombre del tema en el chat</p>`);
  const cuerpo = el.querySelector(".mu-cuerpo");
  const fila = (t, extra = "") => ctx.h(`<div class="mu-fila">${t.imagen ? `<img src="${ctx.esc(t.imagen)}" alt="" loading="lazy">` : `<div class="mu-sin">🎵</div>`}
      <div class="mu-info"><b>${ctx.esc(t.titulo)}</b><small>${ctx.esc(t.artistas)}</small></div>${extra}</div>`);
  const mostrar = async (tab) => {
    el.querySelectorAll("[data-t]").forEach((b) => b.classList.toggle("activo", b.dataset.t === tab));
    cuerpo.innerHTML = "";
    if (tab === "buscar") {
      const inp = ctx.h(`<input class="campo" type="search" placeholder="Tema o artista…" aria-label="Buscar tema" style="max-width:none">`);
      const res = ctx.h(`<div class="mu-res"></div>`);
      cuerpo.append(inp, res);
      let timer = null, n = 0;
      inp.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(async () => {
          const q = inp.value.trim(), k = ++n;
          if (!q) { res.innerHTML = ""; return; }
          res.innerHTML = `<p class="sub">Buscando…</p>`;
          try {
            const temas = await buscarSpotify(ctx.sb, q);
            if (k !== n) return;
            res.innerHTML = temas.length ? "" : `<p class="sub">No encontré nada 😕</p>`;
            temas.forEach((t) => { const f = fila(t, `<button class="mu-mandar" aria-label="Mandar">➤</button>`); f.onclick = () => { el.remove(); ctx.enviar(aMensaje(t)); }; res.append(f); });
          } catch (e) { if (k === n) res.innerHTML = `<p class="sub">${e.message === "falta_config" ? "Spotify todavía no está conectado. Nico tiene que cargar las claves 🙂" : "No se pudo buscar en Spotify. Probá de nuevo."}</p>`; }
        }, 450);
      });
      setTimeout(() => inp.focus(), 80);
    } else {
      const { data } = await ctx.sb.from("canciones").select("*").order("creado", { ascending: false });
      if (!data?.length) { cuerpo.innerHTML = `<p class="sub">Todavía no guardaron temas. En cada canción del chat está el botón ➕ Lista.</p>`; return; }
      data.forEach((c) => {
        const t = { id: c.spotify_id, titulo: c.titulo, artistas: c.artistas, imagen: c.imagen };
        const f = fila(t, `<div class="mu-mini"><button data-a="ok" aria-label="Mandar al chat">➤</button><button data-a="juntos" aria-label="Escuchar juntos">🎧</button><button data-a="x" aria-label="Sacar de la lista">✕</button></div>`);
        f.querySelector('[data-a="ok"]').onclick = () => { el.remove(); ctx.enviar(aMensaje(t)); };
        f.querySelector('[data-a="juntos"]').onclick = () => { el.remove(); proponerJuntos(ctx, t); };
        f.querySelector('[data-a="x"]').onclick = async () => { if (!ctx.confirmar(`¿Sacar “${t.titulo}” de la lista?`)) return; await ctx.sb.from("canciones").delete().eq("spotify_id", t.id); f.remove(); };
        f.querySelector(".mu-info").onclick = () => window.open(enlaceSpotify(t.id), "_blank");
        cuerpo.append(f);
      });
    }
  };
  el.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => mostrar(b.dataset.t));
  mostrar("buscar");
}
