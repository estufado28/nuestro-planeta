import { conTemblor } from "./movimiento.js";
// Efectos visuales: lluvias por palabras, latido, pantalla de inicio y el planeta que crece

// ---------- Lluvias por palabras clave ----------
const PALABRAS = [
  { re: /\bte\s*(amo|quiero|adoro)\b/i, emojis: ["❤️", "💗"] },
  { re: /buenas\s*noches|a\s*mimir|dulces\s*sue/i, emojis: ["⭐", "✨"] },
  { re: /feliz\s*(cumple|cumpleaños|navidad|año|ano)/i, emojis: ["🎉", "🎊"] },
  { re: /te\s*extra(ñ|n)o/i, emojis: ["🌸", "🌹"] },
  { re: /\bpanda\b|\bpo\b/i, emojis: ["🐼", "🎋"] },
  { re: /\brosa\b|principit/i, emojis: ["🌹", "🌹"] },
];
export function efectoPorTexto(texto) {
  if (!texto) return;
  const p = PALABRAS.find((x) => x.re.test(texto));
  if (p) lluvia(p.emojis);
}
export function lluvia(emojis, cantidad = 24) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const capa = document.createElement("div");
  capa.className = "lluvia";
  for (let i = 0; i < cantidad; i++) {
    const s = document.createElement("span");
    s.textContent = emojis[i % emojis.length];
    s.style.left = Math.random() * 96 + "vw";
    s.style.fontSize = 18 + Math.random() * 22 + "px";
    s.style.animationDuration = 2.4 + Math.random() * 1.8 + "s";
    s.style.animationDelay = Math.random() * 0.9 + "s";
    s.style.setProperty("--giro", (Math.random() * 120 - 60).toFixed(0) + "deg");
    capa.append(s);
  }
  document.body.append(capa);
  setTimeout(() => capa.remove(), 5000);
}

// ---------- Latido "pienso en vos" ----------
export function latidoGrande(texto) {
  try { navigator.vibrate?.([140, 110, 140]); } catch (_) {}
  const el = document.createElement("div");
  el.className = "latido";
  el.innerHTML = `<span>💗</span>${texto ? `<p>${texto}</p>` : ""}`;
  document.body.append(el);
  setTimeout(() => el.remove(), 2400);
}

// ---------- Pantalla de inicio: la rosa se abre ----------
export function splash() {
  const el = document.createElement("div");
  el.id = "splash";
  el.innerHTML = `<div class="intro-rosa"><img class="r0" src="sprites/rosa-0.webp" alt=""><img class="r2" src="sprites/rosa-2.webp" alt=""></div><p><span>Nuestro planeta</span></p><small class="saltar">tocá para entrar</small>`;
  document.body.append(el);
  let fuera = false;
  const salir = () => { if (fuera) return; fuera = true; el.classList.add("fuera"); setTimeout(() => el.remove(), 450); };
  el.addEventListener("click", salir);
  setTimeout(salir, 2100);
}

// ---------- El planeta que crece ----------
function semilla(i) { const x = Math.sin(i * 9301 + 49297) * 233280; return x - Math.floor(x); }
export function petalosDe(racha) { return racha <= 0 ? 0 : Math.min(12, 4 + 2 * Math.floor(racha / 2)); }

// Habitantes del planeta: llegan según los días en que hablaron los dos (todo de a pares cuando se puede)
export const HABITANTES = [
  { id: "volcanes", e: "🌋", n: "Dos volcanes", d: "Como los del Principito, para calentar el desayuno", dias: 10 },
  { id: "zorro", e: "🦊", n: "El zorro", d: "“Domesticar significa crear lazos”", dias: 20 },
  { id: "luna", e: "🌙", n: "La luna", d: "Para las charlas de noche", dias: 30 },
  { id: "dados", e: "🎲", n: "Un par de dados", d: "Por todas las partidas jugadas", dias: 40 },
  { id: "baobab", e: "🌳", n: "Un baobab chiquito", d: "Bien cuidado para que no crezca de más", dias: 60 },
  { id: "pizza", e: "🍕", n: "Una porción de pizza", d: "Porque la comida también es amor", dias: 80 },
  { id: "farol", e: "🏮", n: "El farol", d: "El farolero lo prende cada noche que hablan", dias: 100 },
  { id: "fanal", e: "🔮", n: "El fanal de la rosa", d: "La protege cuando tiene los 12 pétalos", dias: 120 },
  { id: "tablero", e: "♟️", n: "Un tablero", d: "Para los juegos de mesa de siempre", dias: 150 },
  { id: "fugaz", e: "🌠", n: "Una estrella fugaz", d: "Pasa por el cielo de su planeta", dias: 200 },
];
// lo que cuenta cada uno cuando lo tocan
export const HISTORIAS = {
  volcanes: ["Los volcanes", "Calientan el planeta cuando los abrazos quedan lejos."],
  zorro: ["El zorro", "Guarda los secretos que solo ustedes dos entienden."],
  luna: ["La luna", "Se queda despierta para acompañar sus últimas charlas."],
  dados: ["Los dados", "Llegaron para demostrar que perder juntos también es divertido."],
  baobab: ["El baobab", "Crece despacito con cada sueño que imaginan juntos."],
  pizza: ["La pizza", "Siempre guarda la última porción para el otro."],
  farol: ["El farol", "Ilumina el camino de vuelta cuando alguno tuvo un día difícil."],
  fanal: ["El fanal", "Protege a la rosa del viento, pero nunca le impide crecer."],
  fugaz: ["La estrella fugaz", "Trae un deseo que todavía les queda por cumplir."],
  tablero: ["El tablero", "Conoce todas sus partidas y sus pequeñas trampitas."],
  torta: ["La tortita de 24", "Conserva la dulzura de la noche en que la rosa cumplió 24."],
  panda: ["Panda", "Encontró un planeta entero donde cuidar a su flor favorita."],
  rosa: ["La rosa", "Descubrió que su lugar favorito estaba entre los brazos de un panda."],
};
export function planetaSVG(r, grande = false) {
  const estrellas = Math.min(40, r.diasHablados - (r.diasHablados % 2));
  const petalos = petalosDe(r.diasHablados);
  const logrosOk = r.logros.filter((l) => l.ok).length;
  let s = `<svg viewBox="0 0 200 200" class="planeta ${grande ? "grande" : ""}" role="img" aria-label="Nuestro planeta">`;
  for (let i = 0; i < estrellas; i++) {
    const a = semilla(i) * Math.PI * 2, d = 70 + semilla(i + 99) * 28;
    const x = 100 + Math.cos(a) * d, y = 100 + Math.sin(a) * d * 0.9;
    s += `<circle class="est" style="animation-delay:${(semilla(i + 7) * 3).toFixed(2)}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1 + semilla(i + 3) * 1.6).toFixed(1)}" fill="#fff"/>`;
  }
  // planeta y su gente (dibujos kawaii en sprites/)
  const img = (n, x, y, w, h, extra = "") => `<image href="sprites/${n}.webp" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax meet" ${extra}/>`;
  const dh = r.diasHablados || 0;
  const tiene = (id) => HABITANTES.find((x) => x.id === id).dias <= dh;
  // parado sobre la superficie: ang en grados desde arriba
  const en = (ang, n, w, h, id) => { const a = ang * Math.PI / 180; return `<g class="hab" data-h="${id}" transform="translate(${(100 + 50 * Math.sin(a)).toFixed(1)} ${(141 - 50 * Math.cos(a)).toFixed(1)}) rotate(${(ang * .6).toFixed(1)})">${img(n, -w / 2, -h + 4, w, h)}</g>`; };
  if (tiene("luna")) s += `<g class="hab" data-h="luna">${img("luna", 10, 8, 40, 44)}</g>`;
  if (tiene("fugaz")) s += `<g class="fugaz" data-h="fugaz">${img("fugaz", 136, 2, 58, 40)}</g>`;
  s += img("planeta", 46, 87, 108, 108, 'class="pl-base"');
  if (tiene("farol")) s += en(-64, "farol", 20, 40, "farol");
  if (tiene("volcanes")) s += en(-38, "volcanes", 34, 33, "volcanes");
  if (tiene("baobab")) s += en(66, "baobab", 38, 38, "baobab");
  if (logrosOk >= 4) s += en(38, "panda", 34, 36, "panda");
  if (tiene("zorro")) s += `<g class="hab" data-h="zorro">${img("zorro", 56, 112, 30, 32)}</g>`;
  if (tiene("tablero")) s += `<g class="hab" data-h="tablero">${img("tablero", 56, 146, 26, 24)}</g>`;
  if (tiene("dados")) s += `<g class="hab" data-h="dados">${img("dados", 86, 156, 24, 26)}</g>`;
  if (tiene("pizza")) s += `<g class="hab" data-h="pizza">${img("pizza", 116, 148, 26, 26)}</g>`;
  // regalo de cumpleaños: la tortita de los 24 de Gianna queda para siempre
  const hoyAR = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  if (hoyAR >= "2026-12-23") s += `<g class="hab" data-h="torta">${img("torta", 93, 110, 30, 31)}</g>`;
  // la rosa: capullo, medio abierta o en plena flor según la racha
  const etapa = petalos === 0 ? 0 : petalos <= 6 ? 1 : 2;
  s += `<g class="rosa-pl hab" data-h="rosa">${img(`rosa-${etapa}`, 70, 34, 60, 60)}</g>`;
  if (tiene("fanal") && petalos >= 12) s += `<path data-h="fanal" style="pointer-events:none" d="M70 94 v-42 a30 30 0 0 1 60 0 v42z" fill="rgba(200,230,255,.22)" stroke="#9cc7e6" stroke-width="2.2"/><path d="M78 56 q4 -14 14 -18" stroke="rgba(255,255,255,.8)" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  return s + "</svg>";
}

// ---------- Zumbido: pisotón de panda (Nico) y sacudón de rosa (Gianna) ----------
let actxZ = null;
function golpe(frec, dur, vol, cuando = 0) {
  try {
    actxZ = actxZ || new AudioContext();
    const t = actxZ.currentTime + cuando, o = actxZ.createOscillator(), g = actxZ.createGain();
    o.type = frec < 200 ? "sine" : "triangle";
    o.frequency.setValueAtTime(frec, t); if (frec < 200) o.frequency.exponentialRampToValueAtTime(40, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(actxZ.destination); o.start(t); o.stop(t + dur + 0.05);
  } catch (_) {}
}
function temblar() {
  if (!conTemblor()) return;
  const app = document.getElementById("app");
  app.classList.remove("temblor"); void app.offsetWidth; app.classList.add("temblor");
  setTimeout(() => app.classList.remove("temblor"), 450);
}
export function efectoZumbido(tipo, texto) {
  const vib = (p) => { try { navigator.vibrate?.(p); } catch (_) {} };
  const cartel = document.createElement("div");
  cartel.className = "zumbido-cartel"; cartel.textContent = texto || "";
  if (texto) { document.body.append(cartel); setTimeout(() => cartel.remove(), 2200); }
  if (tipo === "panda") {
    const el = document.createElement("div");
    el.className = "panda-pisoton";
    el.innerHTML = `<img src="sprites/panda-salto.webp" width="230" alt="">`;
    document.body.append(el);
    [480, 900].forEach((ms) => setTimeout(() => { temblar(); vib([90]); golpe(110, 0.35, 0.5); }, ms));
    setTimeout(() => el.remove(), 1700);
  } else {
    const el = document.createElement("div");
    el.className = "rosa-sacudon";
    el.innerHTML = `<img src="sprites/rosa-sacude.webp" width="230" alt="">`;
    document.body.append(el);
    setTimeout(() => el.remove(), 1500);
    [0, 380].forEach((ms) => setTimeout(() => { temblar(); vib([60]); golpe(1320, 0.25, 0.18); golpe(1760, 0.3, 0.14, 0.09); }, ms));
    lluvia(["🌸", "🌹"], 26);
  }
}
