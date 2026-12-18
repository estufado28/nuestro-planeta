// Juegos por turnos adentro del chat: ta-te-ti, 4 en línea, ahorcado, memotest, tutti frutti y preguntas
export const JUEGOS = [
  { id: "tateti", n: "Ta-te-ti", e: "⭕", d: "Panda contra rosa, tres en línea" },
  { id: "cuatro", n: "4 en línea", e: "🔴", d: "Dejá caer tus fichas y juntá cuatro" },
  { id: "ahorcado", n: "Ahorcado", e: "🌹", d: "Elegís una palabra; si se equivoca, la rosa pierde pétalos" },
  { id: "memo", n: "Memotest", e: "🃏", d: "Encontrá las parejas de Panda y Rosa" },
  { id: "tutti", n: "Tutti frutti", e: "📝", d: "Sale una letra y completan las categorías" },
  { id: "preguntas", n: "Preguntas", e: "💬", d: "Preguntas para conocerse más; se revelan juntas" },
];
const NOMBRE_JUEGO = Object.fromEntries(JUEGOS.map((j) => [j.id, j.n]));
export const nombreJuego = (id) => NOMBRE_JUEGO[id] || "Juego";

const CATS_TUTTI = ["Nombre", "Animal", "Comida", "Película o serie", "Color", "Cosa", "País o ciudad", "Marca"];
const LETRAS_TUTTI = "ABCDEFGHILMNOPRSTUV";
const QUIEN = ["se quede dormido viendo una peli", "se coma lo último que queda en la heladera", "llore con una película", "se olvide de una fecha importante", "gane en un juego de mesa", "haga trampa jugando", "se pierda en un lugar nuevo", "cante a los gritos en la ducha", "mande un audio de cinco minutos", "se tente de risa en el peor momento", "pida perdón primero", "proponga una salida espontánea", "se coma el postre del otro", "adopte una mascota sin avisar", "gaste toda la plata en comida", "se ponga celoso", "duerma la siesta más larga", "llegue tarde", "arme el plan del finde", "cocine algo rico de sorpresa"];
const PREFERIS = [["Pizza", "Sushi"], ["Playa", "Montaña"], ["Peli de terror", "Comedia"], ["Juego de mesa", "Videojuego"], ["Desayuno juntos", "Cena juntos"], ["Dulce", "Salado"], ["Viaje en auto", "Viaje en avión"], ["Mate", "Café"], ["Noche de pelis", "Salir a bailar"], ["Frío", "Calor"], ["Perro", "Gato"], ["Madrugar", "Trasnochar"]];
const ABIERTAS = ["¿Cuál fue el momento más lindo que pasamos este año?", "¿Qué fue lo primero que pensaste de mí?", "¿Qué comida te gustaría que cocinemos juntos?", "¿A qué lugar del mundo te gustaría ir conmigo?", "¿Qué canción te hace acordar a mí?", "¿Qué es lo que más te hace reír de mí?", "¿Cuál es tu juego de mesa favorito para jugar conmigo y por qué?", "¿Qué te gustaría que hagamos el próximo finde?", "¿Qué sueño tenés para dentro de cinco años?", "¿Qué detalle mío te encanta y nunca me dijiste?"];

const azar = (n) => { const r = new Uint32Array(1); crypto.getRandomValues(r); return r[0] % n; };
const mezclar = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = azar(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const normalizar = (s = "") => s.toUpperCase().replace(/Ñ/g, "\u0001").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\u0001/g, "Ñ").trim();
const cifrar = (s) => btoa(unescape(encodeURIComponent(s)));
const descifrar = (s) => { try { return decodeURIComponent(escape(atob(s))); } catch (_) { return ""; } };

function lineas(celdas, ancho, alto, largo) {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    const v = celdas[y * ancho + x]; if (!v) continue;
    for (const [dx, dy] of dirs) {
      const linea = [];
      for (let k = 0; k < largo; k++) {
        const xx = x + dx * k, yy = y + dy * k;
        if (xx < 0 || yy < 0 || xx >= ancho || yy >= alto || celdas[yy * ancho + xx] !== v) break;
        linea.push(yy * ancho + xx);
      }
      if (linea.length === largo) return { ganador: v, linea };
    }
  }
  return null;
}

// ---------- puntaje del tutti frutti ----------
export function puntosTutti(e, a, b) {
  const ra = e.resp?.[a]?.r || {}, rb = e.resp?.[b]?.r || {};
  const anA = e.anuladas?.[a] || [], anB = e.anuladas?.[b] || [];
  const valida = (txt, cat, anul) => { const t = normalizar(txt); return t.length > 1 && t[0] === e.letra && !anul.includes(cat); };
  const pa = {}, pb = {}; let ta = 0, tb = 0;
  for (const c of e.cats) {
    const va = valida(ra[c], c, anA), vb = valida(rb[c], c, anB);
    const igual = va && vb && normalizar(ra[c]) === normalizar(rb[c]);
    pa[c] = va ? (igual ? 5 : 10) : 0; pb[c] = vb ? (igual ? 5 : 10) : 0;
    ta += pa[c]; tb += pb[c];
  }
  return { pa, pb, ta, tb };
}

// ---------- crear una partida nueva ----------
export async function crearPartida(ctx, juego) {
  const { yo, otro } = ctx;
  if (!otro) { ctx.toast("Todavía no hay con quién jugar 🙂"); return null; }
  let estado = {}, turno = yo.id;
  if (juego === "tateti") estado = { celdas: Array(9).fill(null) };
  if (juego === "cuatro") estado = { celdas: Array(42).fill(null) };
  if (juego === "ahorcado") {
    const r = await pedir(ctx, "🌹 Ahorcado", [
      { id: "palabra", label: "Palabra o frase secreta", ph: "por ejemplo: milanesa", max: 30 },
      { id: "pista", label: "Pista (opcional)", ph: "por ejemplo: comida", max: 40 },
    ]);
    if (!r) return null;
    const palabra = r.palabra.trim().replace(/\s+/g, " ");
    if (normalizar(palabra).replace(/[^A-ZÑ]/g, "").length < 2) { ctx.toast("Escribí una palabra un poco más larga"); return null; }
    estado = { palabra: cifrar(palabra), pista: r.pista.trim(), letras: [], errores: 0, max: 6, adivina: otro.id };
    turno = otro.id;
  }
  if (juego === "memo") {
    const imgs = mezclar(await ctx.todosLosStickers()).slice(0, 8);
    estado = { cartas: mezclar([...imgs, ...imgs]), encontradas: {}, abierta: null, ultimo: null, puntos: { [yo.id]: 0, [otro.id]: 0 } };
  }
  if (juego === "tutti") { estado = { letra: LETRAS_TUTTI[azar(LETRAS_TUTTI.length)], cats: CATS_TUTTI, resp: {}, basta: null, anuladas: {} }; turno = null; }
  if (juego === "preguntas") {
    const t = ["quien", "preferis", "abierta"][azar(3)];
    if (t === "quien") estado = { tipo: t, pregunta: `¿Quién es más probable que ${QUIEN[azar(QUIEN.length)]}?`, resp: {} };
    if (t === "preferis") { const p = PREFERIS[azar(PREFERIS.length)]; estado = { tipo: t, pregunta: `¿${p[0]} o ${p[1]}?`, opciones: p, resp: {} }; }
    if (t === "abierta") estado = { tipo: t, pregunta: ABIERTAS[azar(ABIERTAS.length)], resp: {} };
    turno = null;
  }
  const { data: p, error } = await ctx.sb.from("partidas").insert({ juego, estado, turno, creador: yo.id }).select().single();
  if (error) { ctx.toast("No se pudo crear la partida"); return null; }
  ctx.alActualizar(p);
  await ctx.enviar({ tipo: "juego", texto: `🎮 ${nombreJuego(juego)}`, meta: { partida: p.id, juego } });
  return p;
}

// ---------- estado en una línea (para la tarjeta y la barra) ----------
export function estadoTexto(p, ctx) {
  const { yo } = ctx, e = p.estado || {};
  const otroN = ctx.nombre(ctx.otro?.id);
  if (p.juego === "tutti") {
    const listos = Object.keys(e.resp || {}).filter((k) => e.resp[k]?.listo);
    if (listos.length >= 2) { const r = puntosTutti(e, yo.id, ctx.otro.id); return r.ta === r.tb ? `Empate ${r.ta} a ${r.tb}` : r.ta > r.tb ? `¡Ganaste ${r.ta} a ${r.tb}!` : `Ganó ${otroN} ${r.tb} a ${r.ta}`; }
    if (e.resp?.[yo.id]?.listo) return `Esperando a ${otroN}…`;
    return e.basta && e.basta !== yo.id ? `¡${otroN} dijo BASTA! Te toca` : `Letra ${e.letra} · te toca completar`;
  }
  if (p.juego === "preguntas") {
    const n = Object.keys(e.resp || {}).length;
    if (n >= 2) return "¡Respuestas reveladas!";
    return e.resp?.[yo.id] !== undefined ? `Esperando a ${otroN}…` : "Te toca responder";
  }
  if (p.terminada) return !p.ganador ? "Empate" : p.ganador === yo.id ? "¡Ganaste!" : `Ganó ${otroN}`;
  return p.turno === yo.id ? "Te toca" : `Le toca a ${otroN}`;
}

export function tarjetaHTML(p, ctx) {
  const j = JUEGOS.find((x) => x.id === p.juego) || { e: "🎮", n: "Juego" };
  const txt = estadoTexto(p, ctx);
  const tuyo = /te toca|responder|completar/i.test(txt) && !p.terminada;
  let mini = "";
  if (p.juego === "tateti") mini = `<div class="jg-mini tateti">${p.estado.celdas.map((c) => `<i>${c ? ctx.ficha(c) : ""}</i>`).join("")}</div>`;
  if (p.juego === "preguntas") mini = `<div class="jg-preg">${ctx.esc(p.estado.pregunta)}</div>`;
  if (p.juego === "tutti") mini = `<div class="jg-letra">${ctx.esc(p.estado.letra)}</div>`;
  return `<div class="jg-tarjeta"><div class="jg-cab"><span class="jg-e">${j.e}</span><b>${j.n}</b></div>${mini}
    <div class="jg-est ${tuyo ? "tuyo" : ""}">${ctx.esc(txt)}</div><button class="jg-abrir">${tuyo ? "Jugar" : "Ver"}</button></div>`;
}

// ---------- formulario simple ----------
function pedir(ctx, titulo, campos) {
  return new Promise((ok) => {
    const el = ctx.h(`<div class="hoja"><div class="hoja-cont"><h3>${titulo}</h3>
      ${campos.map((c) => `<label class="jg-label">${c.label}<input class="campo" data-c="${c.id}" maxlength="${c.max || 60}" placeholder="${c.ph || ""}" autocomplete="off"></label>`).join("")}
      <p class="jg-error" hidden></p><button class="boton" style="width:100%;margin-top:6px">Listo</button></div></div>`);
    const listo = () => {
      const v = Object.fromEntries([...el.querySelectorAll("[data-c]")].map((i) => [i.dataset.c, i.value]));
      if (!v[campos[0].id]?.trim()) { const e = el.querySelector(".jg-error"); e.textContent = "Completá el primer campo"; e.hidden = false; return; }
      el.remove(); ok(v);
    };
    el.querySelector(".boton").onclick = listo;
    el.querySelectorAll("[data-c]").forEach((i) => i.addEventListener("input", () => (el.querySelector(".jg-error").hidden = true)));
    el.addEventListener("click", (e) => { if (e.target === el) { el.remove(); ok(null); } });
    document.body.append(el);
    setTimeout(() => el.querySelector("[data-c]").focus(), 60);
  });
}

// ---------- pantalla del juego ----------
export function abrirJuego(pInicial, ctx) {
  let p = pInicial, cuentaAtras = null, finTutti = null;
  const { yo, h, esc } = ctx;
  const otro = ctx.otro;
  const j = JUEGOS.find((x) => x.id === p.juego);
  const el = h(`<div class="pantalla juego"><div class="barra-sup"><button class="icono" data-a="x" aria-label="Volver">←</button><b>${j.e} ${j.n}</b></div>
    <div class="jg-estado"></div><div class="jg-cuerpo"></div><div class="jg-pie"></div></div>`);
  document.body.append(el);
  const cuerpo = el.querySelector(".jg-cuerpo"), pie = el.querySelector(".jg-pie"), barra = el.querySelector(".jg-estado");
  const cerrar = () => { clearInterval(cuentaAtras); el.remove(); ctx.alCerrar?.(); };
  el.querySelector('[data-a="x"]').onclick = cerrar;

  const guardar = async (cambios, aviso) => {
    const { data, error } = await ctx.sb.from("partidas").update({ ...cambios, actualizado: new Date().toISOString() }).eq("id", p.id).select().single();
    if (error) { ctx.toast("No se pudo guardar la jugada"); return; }
    p = data; ctx.alActualizar(data); pintar();
    if (aviso) ctx.avisar(aviso);
  };
  const merge = async (ruta, valor, aviso) => {
    const { data, error } = await ctx.sb.rpc("partida_merge", { p_id: p.id, p_ruta: ruta, p_valor: valor });
    if (error || !data) { ctx.toast("No se pudo guardar"); return; }
    p = Array.isArray(data) ? data[0] : data; ctx.alActualizar(p); pintar();
    if (aviso) ctx.avisar(aviso);
  };
  const revancha = () => {
    pie.innerHTML = "";
    const b = h(`<button class="boton">${p.juego === "preguntas" ? "Otra pregunta" : p.juego === "tutti" ? "Otra ronda" : "Revancha"}</button>`);
    b.onclick = async () => { b.disabled = true; const n = await crearPartida(ctx, p.juego); if (n) { cerrar(); abrirJuego(n, ctx); } else b.disabled = false; };
    pie.append(b);
  };
  const miTurno = () => p.turno === yo.id && !p.terminada;

  function pintar() {
    const e = p.estado;
    barra.textContent = estadoTexto(p, ctx);
    barra.className = "jg-estado" + (/te toca|responder|completar|ganaste/i.test(barra.textContent) ? " tuyo" : "");
    cuerpo.innerHTML = ""; pie.innerHTML = "";
    ({ tateti: pintarTablero, cuatro: pintarTablero, ahorcado: pintarAhorcado, memo: pintarMemo, tutti: pintarTutti, preguntas: pintarPreguntas })[p.juego]?.(e);
    if (p.terminada && !["tutti", "preguntas"].includes(p.juego)) revancha();
  }

  // ta-te-ti y 4 en línea
  function pintarTablero(e) {
    const esCuatro = p.juego === "cuatro", ancho = esCuatro ? 7 : 3, alto = esCuatro ? 6 : 3;
    const gana = lineas(e.celdas, ancho, alto, esCuatro ? 4 : 3);
    const t = h(`<div class="jg-tablero ${p.juego}" style="grid-template-columns:repeat(${ancho},minmax(0,1fr))"></div>`);
    e.celdas.forEach((c, i) => {
      const b = h(`<button class="jg-celda ${gana?.linea.includes(i) ? "gana" : ""}" aria-label="Casilla ${i + 1}">${c ? `<span class="ficha ${c === yo.id ? "mia" : "suya"}">${ctx.ficha(c)}</span>` : ""}</button>`);
      b.onclick = () => jugarTablero(esCuatro ? i % ancho : i, esCuatro, ancho, alto);
      t.append(b);
    });
    cuerpo.append(t);
    cuerpo.append(h(`<p class="jg-ayuda">${ctx.ficha(yo.id)} vos · ${ctx.ficha(otro.id)} ${esc(ctx.nombre(otro.id))}${esCuatro ? " · tocá una columna" : ""}</p>`));
  }
  function jugarTablero(pos, esCuatro, ancho, alto) {
    if (!miTurno()) return ctx.toast(p.terminada ? "La partida terminó" : `Esperá, le toca a ${ctx.nombre(otro.id)}`);
    const celdas = [...p.estado.celdas];
    let i = pos;
    if (esCuatro) { i = -1; for (let y = alto - 1; y >= 0; y--) if (!celdas[y * ancho + pos]) { i = y * ancho + pos; break; } if (i < 0) return ctx.toast("Esa columna está llena"); }
    else if (celdas[i]) return;
    celdas[i] = yo.id; ctx.vibrar(15);
    const g = lineas(celdas, ancho, alto, esCuatro ? 4 : 3), lleno = celdas.every(Boolean);
    const n = nombreJuego(p.juego);
    if (g) return guardar({ estado: { ...p.estado, celdas }, ganador: yo.id, terminada: true, turno: null }, `te ganó en ${n}`);
    if (lleno) return guardar({ estado: { ...p.estado, celdas }, terminada: true, turno: null }, `empató con vos en ${n}`);
    guardar({ estado: { ...p.estado, celdas }, turno: otro.id }, `jugó en ${n}. Te toca`);
  }

  // ahorcado (la rosa pierde pétalos)
  function pintarAhorcado(e) {
    const palabra = descifrar(e.palabra), norm = normalizar(palabra);
    const adivino = e.adivina === yo.id;
    const quedan = e.max - e.errores;
    let pet = "";
    for (let k = 0; k < e.max; k++) {
      const a = (k / e.max) * 360;
      pet += `<ellipse cx="60" cy="36" rx="11" ry="17" transform="rotate(${a} 60 52)" class="${k < quedan ? "" : "caido"}" fill="${k % 2 ? "#e83e6c" : "#ff5c8a"}" stroke="#141414" stroke-width="2.5"/>`;
    }
    cuerpo.append(h(`<svg class="jg-rosa" viewBox="0 0 120 130" aria-label="Quedan ${quedan} pétalos"><path d="M60 64 C57 90 63 105 60 126" stroke="#3fb34f" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M60 96 C44 86 36 92 38 100 C48 103 56 100 60 96z" fill="#3fb34f" stroke="#141414" stroke-width="2.5"/>${pet}<circle cx="60" cy="52" r="12" fill="#ff7a9a" stroke="#141414" stroke-width="2.5"/></svg>`));
    const mostrar = p.terminada || !adivino;
    const letras = [...palabra].map((ch, k) => {
      const n = norm[k];
      if (!/[A-ZÑ]/.test(n)) return `<span class="jg-esp">${ch === " " ? "&nbsp;" : esc(ch)}</span>`;
      const ok = e.letras.includes(n);
      return `<span class="jg-l ${ok ? "ok" : ""} ${!ok && mostrar ? "falta" : ""}">${ok || mostrar ? esc(ch.toUpperCase()) : ""}</span>`;
    }).join("");
    cuerpo.append(h(`<div class="jg-palabra">${letras}</div>`));
    if (e.pista) cuerpo.append(h(`<p class="jg-ayuda">Pista: ${esc(e.pista)}</p>`));
    cuerpo.append(h(`<p class="jg-ayuda">${adivino ? `Palabra de ${esc(ctx.nombre(p.creador))}` : `Elegiste la palabra · adivina ${esc(ctx.nombre(otro.id))}`} · quedan ${quedan} pétalos</p>`));
    if (adivino && !p.terminada) {
      const t = h(`<div class="jg-teclado"></div>`);
      "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ".split("").forEach((L) => {
        const usada = e.letras.includes(L);
        const b = h(`<button class="${usada ? (norm.includes(L) ? "bien" : "mal") : ""}" ${usada ? "disabled" : ""}>${L}</button>`);
        b.onclick = () => probarLetra(L);
        t.append(b);
      });
      cuerpo.append(t);
      const arr = h(`<button class="boton sec jg-arriesgar">Arriesgar la palabra</button>`);
      arr.onclick = async () => {
        const r = await pedir(ctx, "¿Cuál es?", [{ id: "w", label: "Tu respuesta", max: 30 }]);
        if (!r) return;
        if (normalizar(r.w).replace(/\s+/g, " ") === norm.replace(/\s+/g, " ")) guardar({ estado: { ...e, letras: [...new Set([...e.letras, ...norm.replace(/[^A-ZÑ]/g, "")])] }, ganador: yo.id, terminada: true, turno: null }, "adivinó tu palabra del ahorcado");
        else { const err = Math.min(e.max, e.errores + 2); guardar({ estado: { ...e, errores: err }, ...(err >= e.max ? { ganador: p.creador, terminada: true, turno: null } : {}) }, err >= e.max ? "no adivinó tu palabra del ahorcado" : null); ctx.toast("No era esa… perdiste dos pétalos"); }
      };
      pie.append(arr);
    }
    function probarLetra(L) {
      if (!miTurno()) return;
      const letrasN = [...e.letras, L];
      const errores = e.errores + (norm.includes(L) ? 0 : 1);
      const completa = [...norm].every((c) => !/[A-ZÑ]/.test(c) || letrasN.includes(c));
      ctx.vibrar(norm.includes(L) ? 15 : [30, 30, 30]);
      if (completa) return guardar({ estado: { ...e, letras: letrasN }, ganador: yo.id, terminada: true, turno: null }, "adivinó tu palabra del ahorcado");
      if (errores >= e.max) return guardar({ estado: { ...e, letras: letrasN, errores }, ganador: p.creador, terminada: true, turno: null }, "no adivinó tu palabra del ahorcado");
      guardar({ estado: { ...e, letras: letrasN, errores } });
    }
  }

  // memotest
  function pintarMemo(e) {
    const reciente = e.ultimo && Date.now() - e.ultimo.t < 2600 ? e.ultimo.cartas : [];
    const t = h(`<div class="jg-memo"></div>`);
    e.cartas.forEach((src, i) => {
      const quien = e.encontradas[i];
      const vista = quien || e.abierta === i || reciente.includes(i);
      const b = h(`<button class="jg-carta ${vista ? "vista" : ""} ${quien ? (quien === yo.id ? "mia" : "suya") : ""}" aria-label="Carta ${i + 1}">${vista ? `<img src="${esc(src)}" alt="">` : "<span>?</span>"}</button>`);
      b.onclick = () => darVuelta(i);
      t.append(b);
    });
    cuerpo.append(t);
    cuerpo.append(h(`<p class="jg-ayuda">Parejas: vos ${e.puntos[yo.id] || 0} · ${esc(ctx.nombre(otro.id))} ${e.puntos[otro.id] || 0}</p>`));
    if (reciente.length) setTimeout(() => { if (document.body.contains(el)) pintar(); }, 2700);
  }
  function darVuelta(i) {
    const e = p.estado;
    if (!miTurno()) return ctx.toast(p.terminada ? "La partida terminó" : `Esperá, le toca a ${ctx.nombre(otro.id)}`);
    if (e.encontradas[i] || e.abierta === i) return;
    ctx.vibrar(10);
    if (e.abierta === null || e.abierta === undefined) return guardar({ estado: { ...e, abierta: i, ultimo: null } });
    const a = e.abierta;
    if (e.cartas[a] === e.cartas[i]) {
      const encontradas = { ...e.encontradas, [a]: yo.id, [i]: yo.id };
      const puntos = { ...e.puntos, [yo.id]: (e.puntos[yo.id] || 0) + 1 };
      const fin = Object.keys(encontradas).length === e.cartas.length;
      const cambios = { estado: { ...e, encontradas, puntos, abierta: null, ultimo: null } };
      if (fin) { const pm = puntos[yo.id], po = puntos[otro.id] || 0; Object.assign(cambios, { terminada: true, turno: null, ganador: pm === po ? null : pm > po ? yo.id : otro.id }); }
      return guardar(cambios, fin ? "terminó el memotest" : null);
    }
    guardar({ estado: { ...e, abierta: null, ultimo: { cartas: [a, i], t: Date.now() } }, turno: otro.id }, "jugó en el memotest. Te toca");
  }

  // tutti frutti
  function pintarTutti(e) {
    const mia = e.resp?.[yo.id], suya = e.resp?.[otro.id];
    const terminado = mia?.listo && suya?.listo;
    cuerpo.append(h(`<div class="jg-letra grande">${esc(e.letra)}</div>`));
    if (terminado) {
      const r = puntosTutti(e, yo.id, otro.id);
      const tabla = h(`<div class="jg-tutti-res"><div class="tf-fila cab"><span></span><b>Vos</b><b>${esc(ctx.nombre(otro.id))}</b></div></div>`);
      e.cats.forEach((c) => {
        const anulada = (e.anuladas?.[otro.id] || []).includes(c);
        const f = h(`<div class="tf-fila"><span class="cat">${esc(c)}</span><span class="r">${esc(mia.r[c] || "—")}<small>${r.pa[c]}</small></span><button class="r suya ${anulada ? "anulada" : ""}" title="Tocá para anular si no vale">${esc(suya.r[c] || "—")}<small>${r.pb[c]}</small></button></div>`);
        f.querySelector("button").onclick = () => { const lista = new Set(e.anuladas?.[otro.id] || []); lista.has(c) ? lista.delete(c) : lista.add(c); merge(["anuladas", otro.id], [...lista]); };
        tabla.append(f);
      });
      tabla.append(h(`<div class="tf-fila total"><span class="cat">Total</span><b>${r.ta}</b><b>${r.tb}</b></div>`));
      cuerpo.append(tabla);
      cuerpo.append(h(`<p class="jg-ayuda">Respuesta repetida: 5 puntos · distinta: 10 · tocá una respuesta de ${esc(ctx.nombre(otro.id))} si no vale.</p>`));
      revancha();
      return;
    }
    if (mia?.listo) { cuerpo.append(h(`<p class="jg-ayuda">Ya mandaste tus respuestas. Esperando a ${esc(ctx.nombre(otro.id))}…</p>`)); return; }
    const borrador = JSON.parse(localStorage.getItem(`np-tutti-${p.id}`) || "{}");
    const form = h(`<div class="jg-tutti">${e.cats.map((c) => `<label>${esc(c)}<input class="campo" data-c="${esc(c)}" value="${esc(borrador[c] || "")}" placeholder="${esc(e.letra)}…" autocomplete="off"></label>`).join("")}</div>`);
    form.querySelectorAll("input").forEach((i) => i.addEventListener("input", () => { const v = Object.fromEntries([...form.querySelectorAll("input")].map((x) => [x.dataset.c, x.value])); localStorage.setItem(`np-tutti-${p.id}`, JSON.stringify(v)); }));
    cuerpo.append(form);
    const mandar = async () => {
      clearInterval(cuentaAtras);
      const r = Object.fromEntries([...form.querySelectorAll("input")].map((x) => [x.dataset.c, x.value.trim()]));
      const primero = !e.basta;
      if (primero) await merge(["basta"], yo.id);
      await merge(["resp", yo.id], { r, listo: true }, primero ? "dijo BASTA en el tutti frutti" : "terminó el tutti frutti");
      localStorage.removeItem(`np-tutti-${p.id}`);
    };
    const b = h(`<button class="boton">¡Basta! Mandar</button>`); b.onclick = mandar; pie.append(b);
    if (e.basta && e.basta !== yo.id) {
      if (!finTutti) finTutti = Date.now() + 60000;
      const reloj = h(`<p class="jg-reloj"></p>`); cuerpo.prepend(reloj);
      clearInterval(cuentaAtras);
      const tic = () => { const s = Math.max(0, Math.ceil((finTutti - Date.now()) / 1000)); reloj.textContent = `¡${ctx.nombre(otro.id)} dijo BASTA! Te quedan ${s} segundos`; if (!s) mandar(); };
      tic(); cuentaAtras = setInterval(tic, 500);
    }
  }

  // preguntas para conocerse
  function pintarPreguntas(e) {
    cuerpo.append(h(`<div class="jg-pregunta">${esc(e.pregunta)}</div>`));
    const mia = e.resp?.[yo.id], suya = e.resp?.[otro.id];
    if (mia !== undefined && suya !== undefined) {
      const iguales = e.tipo !== "abierta" && mia === suya;
      cuerpo.append(h(`<div class="jg-revela"><div class="r yo"><small>Vos</small><p>${esc(e.tipo === "quien" ? (mia === "ambos" ? "Los dos" : ctx.nombre(mia)) : mia)}</p></div><div class="r otro"><small>${esc(ctx.nombre(otro.id))}</small><p>${esc(e.tipo === "quien" ? (suya === "ambos" ? "Los dos" : ctx.nombre(suya)) : suya)}</p></div></div>`));
      if (iguales) cuerpo.append(h(`<p class="jg-coinciden">¡Coincidieron! 🌹🌹</p>`));
      revancha();
      return;
    }
    if (mia !== undefined) { cuerpo.append(h(`<p class="jg-ayuda">Ya respondiste. Se revela cuando ${esc(ctx.nombre(otro.id))} responda.</p>`)); return; }
    const responder = (v) => merge(["resp", yo.id], v, "respondió una pregunta para conocerse");
    if (e.tipo === "abierta") {
      const ta = h(`<textarea class="campo jg-txt" rows="4" maxlength="400" placeholder="Escribí tu respuesta…"></textarea>`);
      cuerpo.append(ta);
      const b = h(`<button class="boton">Responder</button>`);
      b.onclick = () => { if (!ta.value.trim()) return ctx.toast("Escribí algo primero 🙂"); responder(ta.value.trim()); };
      pie.append(b);
    } else {
      const ops = e.tipo === "quien" ? [[yo.id, "Yo"], [otro.id, ctx.nombre(otro.id)], ["ambos", "Los dos"]] : e.opciones.map((o) => [o, o]);
      const fila = h(`<div class="jg-opciones"></div>`);
      ops.forEach(([v, t]) => { const b = h(`<button class="boton sec">${esc(t)}</button>`); b.onclick = () => responder(v); fila.append(b); });
      cuerpo.append(fila);
    }
    cuerpo.append(h(`<p class="jg-ayuda">Tu respuesta queda oculta hasta que responda ${esc(ctx.nombre(otro.id))}.</p>`));
  }

  pintar();
  return { id: p.id, refrescar: (n) => { if (n.id === p.id) { p = n; pintar(); } } };
}
