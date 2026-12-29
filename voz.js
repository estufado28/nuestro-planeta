// El micrófono de las llamadas: saca el ruido y deja la voz nítida, todo en el celu.
// "maximo": GTCRN limpia la voz (hasta 7 kHz) y RNNoise los agudos, para que no suene a teléfono.
import { GtcrnWorkletNode, RnnoiseWorkletNode, loadGtcrn, loadRnnoise } from "./voz/filtros.js";
const V = "voz/";
let binarios = null;
const bajar = () => binarios ||= Promise.all([
  loadGtcrn({ url: V + "gtcrn.wasm" }), loadRnnoise({ url: V + "rnnoise.wasm", simdUrl: V + "rnnoise_simd.wasm" }),
]).catch((e) => { binarios = null; throw e; });
const preparar = (ctx) => Promise.all([ctx.audioWorklet.addModule(V + "gtcrn-worklet.js"), ctx.audioWorklet.addModule(V + "rnnoise-worklet.js")]);
const paso = (ctx, type, frequency) => new BiquadFilterNode(ctx, { type, frequency, Q: -3 });

function armar(ctx, entrada, salida, modo, [bg, br], alFallar) {
  const nodos = [], rn = new RnnoiseWorkletNode(ctx, { wasmBinary: br, maxChannels: 1 }); nodos.push(rn);
  entrada.connect(rn);
  if (modo === "suave") rn.connect(salida);
  else {
    const gt = new GtcrnWorkletNode(ctx, { wasmBinary: bg, maxChannels: 1 }); nodos.push(gt);
    const demora = new DelayNode(ctx, { maxDelayTime: .1, delayTime: .0112 }); // RNNoise sale 11,2 ms antes
    entrada.connect(gt).connect(paso(ctx, "lowpass", 7000)).connect(paso(ctx, "lowpass", 7000)).connect(salida);
    rn.connect(demora).connect(paso(ctx, "highpass", 7000)).connect(paso(ctx, "highpass", 7000)).connect(salida);
  }
  nodos.forEach((n) => n.onprocessorerror = alFallar);
  return () => { try { entrada.disconnect(); } catch (_) {} nodos.forEach((n) => { try { n.destroy?.(); n.disconnect(); } catch (_) {} }); };
}

// ¿Este equipo puede con el filtro fuerte? Se mide una vez y se recuerda
export async function medirEquipo() {
  try { const g = Number(localStorage.getItem("np-voz-vel2")); if (g) return g; } catch (_) {}
  try {
    const seg = 5, ctx = new OfflineAudioContext(1, 48000 * seg, 48000), [b] = await Promise.all([bajar(), preparar(ctx)]);
    const buf = ctx.createBuffer(1, 48000 * seg, 48000), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() - .5) * .2;
    const f = new AudioBufferSourceNode(ctx, { buffer: buf }); armar(ctx, f, ctx.destination, "maximo", b, () => {});
    f.start(); await new Promise((r) => setTimeout(r, 400));
    // el arranque es lento y no cuenta: se mide desde el segundo 2
    let t = 0; ctx.suspend(2).then(() => { t = performance.now(); ctx.resume(); });
    await ctx.startRendering();
    const v = Math.round(((seg - 2) * 1000 / (performance.now() - t)) * 10) / 10;
    try { localStorage.setItem("np-voz-vel2", v); } catch (_) {}
    return v;
  } catch (_) { return 0; }
}
export const modoGuardado = () => { try { return localStorage.getItem("np-voz-modo") || "maximo"; } catch (_) { return "maximo"; } };

// Devuelve el micrófono ya limpio. Si algo falla sale la voz original, nunca silencio.
export async function abrirMicrofono({ alCambiarModo } = {}) {
  const pedir = (ns) => ({ audio: { echoCancellation: true, noiseSuppression: ns, autoGainControl: true, channelCount: 1, sampleRate: 48000 } });
  let modo = modoGuardado(), mudo = false, cerrado = false, soltar = () => {};
  let crudo = await navigator.mediaDevices.getUserMedia(pedir(modo === "no"));
  const ctx = new AudioContext({ sampleRate: 48000, latencyHint: "interactive" });
  const salida = new MediaStreamAudioDestinationNode(ctx, { channelCount: 1 });
  const nivel = new AnalyserNode(ctx, { fftSize: 512 });
  // empareja el volumen: ni gritos que saturen ni voz que se pierda
  const parejo = new DynamicsCompressorNode(ctx, { threshold: -24, knee: 18, ratio: 3, attack: .004, release: .18 });
  parejo.connect(salida); parejo.connect(nivel);
  let fuente = null, turno = 0;
  const conectar = async () => {
    const t = ++turno, corte = new BiquadFilterNode(ctx, { type: "highpass", frequency: 85, Q: .7 });
    let quiere = modo, b = null;
    if (quiere !== "no") {
      try { [b] = await Promise.all([bajar(), conectar._p ||= preparar(ctx)]); } catch (_) { conectar._p = null; quiere = "no"; }
      if (quiere === "maximo") { const v = await medirEquipo(); if (v && v < 3) quiere = "suave"; }
    }
    if (t !== turno || cerrado) return;
    soltar(); fuente?.disconnect();
    fuente = new MediaStreamAudioSourceNode(ctx, { mediaStream: crudo }); fuente.connect(corte);
    if (quiere === "no") { corte.connect(parejo); soltar = () => { try { corte.disconnect(); } catch (_) {} }; }
    else soltar = armar(ctx, corte, parejo, quiere, b, () => { if (quiere !== "no" && !cerrado) { modo = quiere === "maximo" ? "suave" : "no"; conectar(); } });
    alCambiarModo?.(quiere);
  };
  const alTerminar = () => { if (!cerrado) reabrir(); }; // desenchufaron el auricular
  async function reabrir() {
    try { const n = await navigator.mediaDevices.getUserMedia(pedir(modo === "no")); crudo.getTracks().forEach((x) => { x.onended = null; x.stop(); }); crudo = n; vigilar(); await conectar(); } catch (_) {}
  }
  const vigilar = () => crudo.getAudioTracks().forEach((x) => { x.onended = alTerminar; x.enabled = !mudo; });
  vigilar();
  // la voz sale ya mismo sin filtrar y el filtro entra apenas carga
  fuente = new MediaStreamAudioSourceNode(ctx, { mediaStream: crudo }); fuente.connect(parejo);
  ctx.resume().catch(() => {});
  conectar();
  const pista = salida.stream.getAudioTracks()[0]; try { pista.contentHint = "speech"; } catch (_) {}
  return {
    pista, nivel, ctx,
    modo: () => modo,
    async cambiarModo(m) { const antes = modo; modo = m; try { localStorage.setItem("np-voz-modo", m); } catch (_) {} (m === "no") !== (antes === "no") ? await reabrir() : await conectar(); },
    silenciar(si) { mudo = si; crudo.getAudioTracks().forEach((x) => (x.enabled = !si)); pista.enabled = !si; },
    seguir: () => ctx.state !== "running" && ctx.resume().catch(() => {}),
    cerrar() { cerrado = true; turno++; soltar(); crudo.getTracks().forEach((x) => { x.onended = null; x.stop(); }); ctx.close().catch(() => {}); },
  };
}
