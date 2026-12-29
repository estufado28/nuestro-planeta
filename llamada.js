// Llamadas de voz entre los dos, directo de un equipo al otro (WebRTC)
import { abrirMicrofono, modoGuardado } from "./voz.js";
let ctx = null, L = null, pc = null, mic = null, el = null, barra = null, timbre = null, audio = null, luz = null;
let visto = 0, cola = [], leyendo = false, otraVez = false, relojes = [], inicio = 0, silencio = false, caido = 0, armando = false;
const EQUIPO = (() => { try { return sessionStorage.getItem("np-equipo") || (() => { const x = crypto.randomUUID(); sessionStorage.setItem("np-equipo", x); return x; })(); } catch (_) { return crypto.randomUUID(); } })();
const S = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const TUBO = '<path d="M6.6 3.6 9 3l2 4.6-2 1.5a12 12 0 0 0 5.9 5.9l1.5-2 4.6 2-.6 2.4A3.4 3.4 0 0 1 17 20C10 20 4 14 4 7a3.4 3.4 0 0 1 2.6-3.4Z"/>';
export const ICONO = S(TUBO);
const I = {
  mic: S('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
  mudo: S('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M4 4l16 16"/>'),
  filtro: S('<path d="M3 12h2M7 8v8M11 4v16M15 9v6M19 11v2"/>'), chat: S('<path d="M4 5h16v11H10l-4 4v-4H4z"/>'),
};
const FILTROS = [["maximo", "Máximo", "Calle, ventilador, tele de fondo"], ["suave", "Suave", "Toca menos la voz y gasta menos batería"], ["no", "Sin filtro", "Para cantar o mostrar un sonido"]];
export const enLlamada = () => !!L;
const llamo = () => L?.de === ctx.yo.id;
const mia = (l) => l && (l.de === ctx.yo.id ? l.equipo_de === EQUIPO : l.equipo_para === EQUIPO);
const reloj = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const uno = (r) => (Array.isArray(r) ? r[0] : r);

// ---------- entrada ----------
export async function iniciar(c) {
  ctx = c;
  const id = new URLSearchParams(location.search).get("atender");
  if (id) history.replaceState(null, "", location.pathname);
  await revisar(id);
}
// ¿me están llamando ahora mismo?
export async function revisar(atenderId) {
  if (!ctx) return;
  if (L) { leerSenales(); return; }
  try { await ctx.sb.rpc("limpiar_llamadas"); } catch (_) {}
  const { data } = await ctx.sb.from("llamadas").select("*").eq("estado", "sonando").eq("para", ctx.yo.id).limit(1);
  const l = data?.[0]; if (!l || L) return;
  entrante(l); if (atenderId === l.id) atender();
}
export function cambio(l) {
  if (!ctx || !l?.id) return;
  if (!L) { if (l.estado === "sonando" && l.para === ctx.yo.id) entrante(l); return; }
  if (l.id !== L.id) return;
  const antes = L.estado; L = { ...L, ...l };
  if (l.estado === "activa" && antes === "sonando") { if (mia(L)) { if (llamo()) conectar(true); } else cerrar(); } // atendió en otro equipo
  if (["terminada", "perdida", "rechazada"].includes(l.estado)) cerrar({ terminada: "Llamada terminada", perdida: llamo() ? `${ctx.nombreOtro()} no atendió` : "Llamada perdida", rechazada: llamo() ? `${ctx.nombreOtro()} no puede ahora` : "" }[l.estado]);
}

export async function llamar() {
  if (L || armando) return L && abrir();
  if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) return ctx.toast("Este navegador no puede hacer llamadas");
  armando = true;
  try {
    // el micrófono se pide primero, dentro del toque
    try { mic = await abrirMicrofono({ alCambiarModo: pintarFiltro }); } catch (e) { return ctx.toast(e?.name === "NotAllowedError" ? "Dale permiso al micrófono para llamar" : "No encuentro el micrófono"); }
    const r = await ctx.sb.rpc("llamar", { p_equipo: EQUIPO }), l = uno(r.data);
    if (r.error || !l?.id) { soltarMic(); return ctx.toast("No se pudo llamar, probá de nuevo"); }
    if (l.para === ctx.yo.id && l.estado === "sonando") { entrante(l); armando = false; return await atender(); } // se llamaron a la vez
    if (l.equipo_de !== EQUIPO) { soltarMic(); return ctx.toast("Ya hay una llamada en curso"); }
    L = l; visto = 0; abrir(); pintar("Llamando…"); sonar("llamando");
    // insiste con el aviso y corta a los 45 segundos
    let n = 0;
    relojes.push(setInterval(async () => {
      if (!L || L.estado !== "sonando") return;
      if (++n >= 9) return colgar();
      const x = await ctx.sb.rpc("latido_llamada", { p_id: L.id, p_tocar: n % 2 === 0 }).then((y) => uno(y.data), () => null); if (x) cambio(x);
    }, 5000));
  } finally { armando = false; }
}
function entrante(l) {
  if (L) return; L = l; visto = 0; abrir(); sonar("entrante");
  relojes.push(setInterval(async () => { if (L?.estado !== "sonando") return; const { data } = await ctx.sb.from("llamadas").select("*").eq("id", L.id).maybeSingle(); if (data) cambio(data); }, 5000));
}
async function atender() {
  if (!L || armando) return; armando = true;
  try {
    if (!mic) try { mic = await abrirMicrofono({ alCambiarModo: pintarFiltro }); } catch (_) { return ctx.toast("Dale permiso al micrófono para atender"); }
    if (!L) return soltarMic();
    pintar("Conectando…"); callar();
    const r = await ctx.sb.rpc("atender_llamada", { p_id: L.id, p_equipo: EQUIPO }), l = uno(r.data);
    if (r.error) { ctx.toast("No se pudo atender, probá de nuevo"); return pintar(); }
    if (l?.estado !== "activa" || l.equipo_para !== EQUIPO) return cerrar("La llamada ya terminó");
    L = l; await conectar(false);
  } finally { armando = false; }
}

// ---------- conexión ----------
async function servidores() {
  const base = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];
  try { const { data } = await Promise.race([ctx.sb.functions.invoke("turn"), new Promise((r) => setTimeout(() => r({}), 4000))]); if (data?.iceServers) return [].concat(data.iceServers); } catch (_) {}
  return base;
}
// Opus a buena calidad y con corrección de errores para cuando la señal es floja
const afinar = (sdp) => { const pt = sdp.match(/a=rtpmap:(\d+) opus\/48000/i)?.[1]; if (!pt) return sdp; const mas = "maxaveragebitrate=64000;useinbandfec=1;usedtx=0;stereo=0;maxplaybackrate=48000", re = new RegExp(`a=fmtp:${pt} (.*)`); return re.test(sdp) ? sdp.replace(re, (_, x) => `a=fmtp:${pt} ${x.split(";").filter((k) => !/maxaveragebitrate|useinbandfec|usedtx|stereo|maxplaybackrate/.test(k)).concat(mas).join(";")}`) : sdp.replace(new RegExp(`(a=rtpmap:${pt} [^\\r\\n]*)`), `$1\r\na=fmtp:${pt} ${mas}`); };
const mandar = (datos) => L && ctx.sb.from("senales").insert({ llamada: L.id, de: ctx.yo.id, equipo: EQUIPO, datos }).then(({ error }) => { if (error) setTimeout(() => L && ctx.sb.from("senales").insert({ llamada: L.id, de: ctx.yo.id, equipo: EQUIPO, datos }).then(() => {}, () => {}), 1500); }, () => {});

async function conectar(ofrezco) {
  if (pc) return; callar(); pintar("Conectando…");
  const id = L.id, ice = await servidores(); if (!L || L.id !== id || pc || !mic) return;
  pc = new RTCPeerConnection({ iceServers: ice, bundlePolicy: "max-bundle" });
  pc.addTrack(mic.pista, new MediaStream([mic.pista]));
  try { const tr = pc.getTransceivers()[0], cs = RTCRtpReceiver.getCapabilities("audio").codecs, op = cs.filter((c) => /opus/i.test(c.mimeType)), red = cs.filter((c) => /\/red/i.test(c.mimeType)); tr.setCodecPreferences([...red, ...op]); } catch (_) {}
  pc.onicecandidate = (e) => e.candidate && mandar({ ice: e.candidate.toJSON() });
  pc.ontrack = (e) => {
    audio ||= Object.assign(new Audio(), { autoplay: true }); audio.srcObject = e.streams[0] || new MediaStream([e.track]);
    try { e.receiver.jitterBufferTarget = 60; } catch (_) {}
    audio.play().catch(() => { pintar("Tocá la pantalla para escuchar"); el?.addEventListener("pointerdown", () => { audio?.play(); mic?.seguir(); pintar(); }, { once: true }); });
    oirOtro(audio.srcObject);
  };
  pc.onconnectionstatechange = () => {
    const s = pc?.connectionState;
    if (s === "connected") { caido = 0; if (!inicio) { inicio = Date.now(); ctx.vibrar(30); } afinarEnvio(); pintar(); }
    if (s === "disconnected" || s === "failed") { caido ||= Date.now(); pintar(inicio ? "Reconectando…" : "Conectando…"); if (s === "failed") reintentar(); }
  };
  relojes.push(setInterval(latir, 15000), setInterval(vigilar, 2000));
  mantenerPrendida(); medios();
  if (ofrezco) await oferta(); leerSenales();
}
async function afinarEnvio() { try { const s = pc.getSenders().find((x) => x.track), p = s.getParameters(); p.encodings.forEach((e) => { e.maxBitrate = 64000; e.priority = "high"; e.networkPriority = "high"; }); await s.setParameters(p); } catch (_) {} }
async function oferta(ice) { if (!pc) return; const o = await pc.createOffer({ iceRestart: !!ice }); o.sdp = afinar(o.sdp); await pc.setLocalDescription(o); mandar({ sdp: { type: "offer", sdp: o.sdp } }); }
let ultimoReintento = 0;
function reintentar() { if (!pc || !llamo() || Date.now() - ultimoReintento < 5000) return; ultimoReintento = Date.now(); oferta(true).catch(() => {}); }
async function latir() { if (!L) return; const x = await ctx.sb.rpc("latido_llamada", { p_id: L.id }).then((y) => uno(y.data), () => null); if (x) cambio(x); }
let previo = null;
async function vigilar() {
  if (!pc || !L) return; mic?.seguir();
  if (pc.connectionState !== "connected") {
    leerSenales(); const t = Date.now() - (caido || (caido = Date.now()));
    if (inicio && t > 4000) reintentar();
    if (t > (inicio ? 45000 : 30000)) { const nunca = !inicio; colgar(); ctx.toast(nunca ? "No se pudieron conectar. Prueben con los dos en Wi-Fi" : "Se cortó la llamada"); }
    return;
  }
  const st = await pc.getStats().catch(() => null); if (!st) return; let rtt = 0, per = 0, rec = 0;
  st.forEach((r) => { if (r.type === "candidate-pair" && r.nominated && r.currentRoundTripTime) rtt = r.currentRoundTripTime * 1000; if (r.type === "inbound-rtp") { per = r.packetsLost; rec = r.packetsReceived; } });
  const dp = previo ? per - previo.per : 0, dr = previo ? rec - previo.rec : 1; previo = { per, rec };
  const perdida = dp / Math.max(1, dp + dr); if (el) el.dataset.senal = !dr || perdida > .12 || rtt > 500 ? "mala" : perdida > .04 || rtt > 280 ? "media" : "buena";
}
// las señales se leen de la base en orden: si se perdió un aviso en vivo, no se pierde nada
export function senal(s) { if (L && s?.llamada === L.id && s.equipo !== EQUIPO) leerSenales(); }
async function leerSenales() {
  if (!pc || !L) return; if (leyendo) { otraVez = true; return; } leyendo = true;
  try {
    do {
      otraVez = false;
      const { data } = await ctx.sb.from("senales").select("*").eq("llamada", L.id).gt("id", visto).order("id").limit(200);
      for (const s of data || []) { if (s.id <= visto) continue; visto = s.id; if (s.equipo !== EQUIPO) await aplicar(s.datos).catch((e) => console.warn("señal", e)); if (!pc || !L) return; }
    } while (otraVez);
  } catch (_) {} finally { leyendo = false; }
}
async function aplicar(d) {
  if (d.sdp) {
    await pc.setRemoteDescription(d.sdp);
    for (const c of cola.splice(0)) await pc.addIceCandidate(c).catch(() => {});
    if (d.sdp.type === "offer") { const a = await pc.createAnswer(); a.sdp = afinar(a.sdp); await pc.setLocalDescription(a); mandar({ sdp: { type: "answer", sdp: a.sdp } }); }
  } else if (d.ice) pc.remoteDescription ? await pc.addIceCandidate(d.ice).catch(() => {}) : cola.push(d.ice);
}

// ---------- fin ----------
export async function colgar() { const id = L?.id; if (!id) return; cerrar(); await ctx.sb.rpc("terminar_llamada", { p_id: id }).then(() => {}, () => {}); }
function soltarMic() { mic?.cerrar(); mic = null; }
function cerrar(texto) {
  const hubo = inicio ? ` · ${reloj((Date.now() - inicio) / 1000)}` : "";
  callar(); relojes.splice(0).forEach(clearInterval); pc?.close(); pc = null; soltarMic(); if (audio) { audio.srcObject = null; audio = null; } oido?.cerrar(); oido = null;
  luz?.release?.().catch(() => {}); luz = null; L = null; visto = 0; cola = []; inicio = 0; caido = 0; silencio = false; previo = null;
  try { navigator.mediaSession.playbackState = "none"; ["hangup", "togglemicrophone"].forEach((a) => navigator.mediaSession.setActionHandler(a, null)); } catch (_) {}
  el?.remove(); el = null; barra?.remove(); barra = null; document.body.classList.remove("en-llamada");
  if (texto) ctx.toast(texto + hubo);
}
addEventListener("pagehide", (e) => { if (!e.persisted && L && mia(L)) ctx.sb.rpc("terminar_llamada", { p_id: L.id }).then(() => {}, () => {}); });
addEventListener("online", () => { if (pc) reintentar(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && L) { mic?.seguir(); if (pc) mantenerPrendida(); leerSenales(); } });
async function mantenerPrendida() { try { luz = await navigator.wakeLock?.request("screen"); } catch (_) {} }
function medios() {
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: `En llamada con ${ctx.nombreOtro()}`, artist: "Nuestro planeta", artwork: [{ src: "icons/icon-192.png", sizes: "192x192", type: "image/png" }] });
    navigator.mediaSession.playbackState = "playing"; navigator.mediaSession.setActionHandler("hangup", colgar); navigator.mediaSession.setActionHandler("togglemicrophone", mudar);
  } catch (_) {}
}

// ---------- sonidos ----------
function sonar(tipo) {
  callar(); let c; try { c = new AudioContext(); } catch (_) { return; }
  const nota = (f, t, d, v) => { const o = c.createOscillator(), g = c.createGain(); o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d); };
  const vuelta = () => {
    const t = c.currentTime + .05;
    if (tipo === "entrante") { [659, 784, 988, 784, 1175].forEach((f, i) => nota(f, t + i * .17, .42, .2)); ctx.vibrar([380, 160, 380]); } else [440, 554].forEach((f) => nota(f, t, 1, .05));
  };
  vuelta(); const r = setInterval(vuelta, tipo === "entrante" ? 2200 : 3200), seguir = () => c.resume().catch(() => {}); addEventListener("pointerdown", seguir);
  timbre = () => { clearInterval(r); removeEventListener("pointerdown", seguir); c.close().catch(() => {}); try { navigator.vibrate?.(0); } catch (_) {} };
}
function callar() { timbre?.(); timbre = null; }
let oido = null;
function oirOtro(st) { oido?.cerrar(); try { const c = mic.ctx, f = c.createMediaStreamSource(st), a = new AnalyserNode(c, { fftSize: 512 }); f.connect(a); oido = { a, cerrar: () => { try { f.disconnect(); } catch (_) {} } }; } catch (_) {} }
const buf = new Float32Array(512), volumen = (a) => { if (!a) return 0; a.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; return Math.sqrt(s / buf.length); };

// ---------- pantalla ----------
const cara = (u, foto) => `<span class="ll-cara" data-u="${u}"><img src="${foto || `sprites/${u === "nico" ? "panda" : "rosa"}-abraza.webp`}" alt="" class="${foto ? "foto" : ""}"></span>`;
function abrir() {
  barra?.remove(); barra = null;
  if (!el) {
    const otro = ctx.nombreOtro(), uo = ctx.yo.usuario === "nico" ? "gianna" : "nico";
    el = ctx.h(`<div class="llamada" role="dialog" aria-label="Llamada con ${otro}"><div class="ll-caras">${cara(uo)}${cara(ctx.yo.usuario)}</div><h2>${otro}</h2><p class="ll-estado" aria-live="polite"></p><div class="ll-botones"></div></div>`);
    for (const [u, f] of [[uo, ctx.fotoDe?.(uo)], [ctx.yo.usuario, ctx.fotoDe?.(ctx.yo.usuario)]]) if (f) ctx.urlFirmada(f).then((x) => { const i = el?.querySelector(`[data-u="${u}"] img`); if (x && i) { i.src = x; i.className = "foto"; } });
    document.body.append(el); document.body.classList.add("en-llamada");
    const tic = () => { if (!L) return; if (el || barra) { if (pc && inicio) { const v = volumen(oido?.a), w = silencio ? 0 : volumen(mic?.nivel); el?.querySelector(`[data-u="${uo}"]`)?.classList.toggle("habla", v > .012); el?.querySelector(`[data-u="${ctx.yo.usuario}"]`)?.classList.toggle("habla", w > .012); } } setTimeout(tic, 110); };
    tic(); relojes.push(setInterval(() => { if (inicio && !caido) { const t = reloj((Date.now() - inicio) / 1000), e = el?.querySelector(".ll-estado"); if (e) e.textContent = t; const b = barra?.querySelector("b"); if (b) b.textContent = `En llamada · ${t}`; } }, 500));
  }
  el.hidden = false; pintar();
}
function pintar(estado) {
  if (!el || !L) return;
  const ll = L.estado === "sonando" && !llamo() && !armando, e = el.querySelector(".ll-estado"); el.classList.toggle("suena", L.estado === "sonando");
  if (estado) e.textContent = estado; else if (ll) e.textContent = "Te está llamando"; else if (!inicio && L.estado === "sonando") e.textContent = "Llamando…";
  const b = el.querySelector(".ll-botones"), k = ll ? "entra" : "dentro"; if (b.dataset.k === k) return; b.dataset.k = k;
  b.innerHTML = ll ? `<button data-l="colgar" class="rojo">${ICONO}<span>Ahora no</span></button><button data-l="atender" class="verde">${ICONO}<span>Atender</span></button>`
    : `<button data-l="mudo" aria-pressed="false">${I.mic}<span>Silenciar</span></button><button data-l="filtro">${I.filtro}<span></span></button><button data-l="chat">${I.chat}<span>Chat</span></button><button data-l="colgar" class="rojo">${ICONO}<span>Cortar</span></button>`;
  b.querySelectorAll("[data-l]").forEach((x) => x.onclick = () => ({ colgar, atender, mudo: mudar, filtro: hojaFiltro, chat: achicar })[x.dataset.l]());
  pintarFiltro(mic?.modo() || modoGuardado());
}
function pintarFiltro(m) { const s = el?.querySelector('[data-l="filtro"] span'); if (s) s.textContent = m === "no" ? "Sin filtro" : `Filtro ${(FILTROS.find((f) => f[0] === m) || FILTROS[0])[1].toLowerCase()}`; }
function mudar() {
  silencio = !silencio; mic?.silenciar(silencio); ctx.vibrar(15);
  const b = el?.querySelector('[data-l="mudo"]'); if (b) { b.setAttribute("aria-pressed", silencio); b.innerHTML = `${silencio ? I.mudo : I.mic}<span>${silencio ? "Silenciado" : "Silenciar"}</span>`; }
  barra?.classList.toggle("mudo", silencio); try { navigator.mediaSession.setMicrophoneActive?.(!silencio); } catch (_) {}
}
function hojaFiltro() {
  const x = ctx.hoja(`<h3>Filtro de ruido</h3><p class="sub" style="margin:0 4px 10px">Limpia tu micrófono: es lo que escucha ${ctx.nombreOtro()}.</p><div class="opciones ll-filtros">${FILTROS.map(([k, n, d]) => `<button data-f="${k}" class="${k === mic?.modo() ? "activo" : ""}"><b>${n}</b><small>${d}</small></button>`).join("")}</div>`);
  x.classList.add("sobre-llamada"); x.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => { x.remove(); mic?.cambiarModo(b.dataset.f); pintarFiltro(b.dataset.f); });
}
function achicar() {
  if (!el) return; el.hidden = true;
  barra = ctx.h(`<button class="ll-barra ${silencio ? "mudo" : ""}">${ICONO}<b>${inicio ? "En llamada" : "Llamando…"}</b><span>Volver</span></button>`); barra.onclick = abrir;
  (document.querySelector(".cabecera") || document.body.firstChild).after(barra);
}

// ---------- en el chat ----------
export const textoLlamada = (m) => { const e = m.meta || {}; return e.estado === "terminada" ? `Llamada · ${reloj(e.seg || 0)}` : m.autor === ctx?.yo.id ? "Llamada sin respuesta" : "Llamada perdida"; };
export const tarjetaHTML = (m) => `<button class="ll-tarjeta ${m.meta?.estado === "terminada" ? "" : "perdida"}">${ICONO}<span><b>${textoLlamada(m)}</b><small>Llamar</small></span></button>`;
