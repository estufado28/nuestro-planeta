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
  let petalos = "";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 360;
    petalos += `<ellipse class="pet" style="animation-delay:${0.25 + 0.07 * i}s" cx="0" cy="-22" rx="15" ry="22" transform="rotate(${a})" fill="${i % 2 ? "#e83e6c" : "#ff5c8a"}" stroke="#141414" stroke-width="2"/>`;
  }
  el.innerHTML = `<svg viewBox="-60 -60 120 140" width="170">
      <path d="M0 18 C-3 40 3 56 0 76" stroke="#3fb34f" stroke-width="6" fill="none" stroke-linecap="round" class="tallo"/>
      <path class="hoja" d="M0 48 C-16 38 -26 46 -22 54 C-12 56 -4 52 0 48z" fill="#3fb34f"/>
      <g>${petalos}<circle class="pet" style="animation-delay:.85s" r="16" fill="#ff7a9a" stroke="#141414" stroke-width="2.5"/></g>
    </svg><p><span>Nuestro planeta</span></p><small class="saltar">tocá para entrar</small>`;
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
export function planetaSVG(r, grande = false) {
  const estrellas = Math.min(40, r.diasHablados - (r.diasHablados % 2));
  const petalos = petalosDe(r.racha);
  const logrosOk = r.logros.filter((l) => l.ok).length;
  let s = `<svg viewBox="0 0 200 200" class="planeta ${grande ? "grande" : ""}" role="img" aria-label="Nuestro planeta">`;
  for (let i = 0; i < estrellas; i++) {
    const a = semilla(i) * Math.PI * 2, d = 70 + semilla(i + 99) * 28;
    const x = 100 + Math.cos(a) * d, y = 100 + Math.sin(a) * d * 0.9;
    s += `<circle class="est" style="animation-delay:${(semilla(i + 7) * 3).toFixed(2)}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1 + semilla(i + 3) * 1.6).toFixed(1)}" fill="#fff"/>`;
  }
  // planeta
  s += `<circle cx="100" cy="140" r="52" fill="#ffc2d4" stroke="#141414" stroke-width="3.5"/><circle cx="80" cy="132" r="9" fill="#f2a5bd"/><circle cx="118" cy="158" r="7" fill="#f2a5bd"/><circle cx="124" cy="124" r="4" fill="#f2a5bd"/>`;
  // rosa
  if (petalos === 0) {
    s += `<g transform="rotate(18 100 88)"><path d="M100 90 C99 76 101 66 100 58" stroke="#3fb34f" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="100" cy="52" rx="8" ry="11" fill="#c9184a"/><path d="M92 58 q8 6 16 0" fill="#3fb34f"/></g>`;
  } else {
    s += `<path d="M100 90 C98 76 102 66 100 56" stroke="#3fb34f" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M100 76 C90 70 84 74 86 80 C92 82 97 80 100 76z" fill="#3fb34f"/>`;
    for (let i = 0; i < petalos; i++) {
      const a = (i / petalos) * 360;
      s += `<ellipse cx="100" cy="38" rx="7" ry="12" transform="rotate(${a} 100 48)" fill="${i % 2 ? "#e83e6c" : "#ff5c8a"}" stroke="#141414" stroke-width="1.6"/>`;
    }
    s += `<circle cx="100" cy="48" r="8" fill="#ff7a9a" stroke="#141414" stroke-width="2"/>`;
  }
  // habitantes que van llegando con los días que hablan los dos
  const dh = r.diasHablados || 0;
  const en = (ang, inner, k = 1, id = "") => { const a = ang * Math.PI / 180; return `<g class="hab" data-h="${id}" transform="translate(${(100 + 51 * Math.sin(a)).toFixed(1)} ${(140 - 51 * Math.cos(a)).toFixed(1)}) rotate(${ang}) scale(${k})">${inner}</g>`; };
  const tiene = (id) => HABITANTES.find((x) => x.id === id).dias <= dh;
  if (tiene("luna")) s += `<g class="hab" data-h="luna"><circle cx="34" cy="34" r="14" fill="#FFE9A8" stroke="#141414" stroke-width="2.5"/><circle cx="41" cy="29" r="12" style="fill:var(--papel,#FFFDF7)"/></g>`;
  if (tiene("fugaz")) s += `<g class="fugaz" data-h="fugaz"><path d="M150 18 L182 6" stroke="#FFD23F" stroke-width="3" stroke-linecap="round"/><path d="M150 18 l3-6 3 6-6-3h6z" fill="#FFD23F" stroke="#141414" stroke-width="1"/></g>`;
  if (tiene("volcanes")) s += en(-44, `<path d="M-15 2 l7-12 h5 l7 12z" fill="#8a5a44" stroke="#141414" stroke-width="2"/><path d="M-8 -10 q2.5-5 5 0" fill="none" stroke="#ff7a3d" stroke-width="2"/><path d="M1 2 l5-9 h4 l5 9z" fill="#a06a50" stroke="#141414" stroke-width="2"/>`, .85, "volcanes");
  if (tiene("zorro")) s += en(-68, `<path d="M-9 -6 q-11 0-14-10 q9 1 13 5z" fill="#ff8a3d" stroke="#141414" stroke-width="1.8"/><ellipse cx="0" cy="-6" rx="10" ry="6.5" fill="#ff8a3d" stroke="#141414" stroke-width="1.8"/><path d="M5 -17 l2-8 4 6z M11 -17 l4-7 1 8z" fill="#ff8a3d" stroke="#141414" stroke-width="1.6"/><circle cx="10" cy="-12" r="6.5" fill="#ff8a3d" stroke="#141414" stroke-width="1.8"/><path d="M13 -9 l4 0 -2.5 3z" fill="#fff"/><circle cx="11" cy="-13" r="1.2" fill="#141414"/>`, .85, "zorro");
  if (tiene("dados")) s += `<g class="hab" data-h="dados"><rect x="76" y="160" width="13" height="13" rx="3" fill="#fff" stroke="#141414" stroke-width="2" transform="rotate(-12 82 166)"/><circle cx="82" cy="166" r="1.6" fill="#D11F45"/><rect x="92" y="164" width="13" height="13" rx="3" fill="#fff" stroke="#141414" stroke-width="2" transform="rotate(14 98 170)"/><circle cx="95.5" cy="167.5" r="1.4" fill="#D11F45"/><circle cx="100.5" cy="172.5" r="1.4" fill="#D11F45"/></g>`;
  if (tiene("baobab")) s += en(68, `<path d="M0 2 v-12" stroke="#7a4b2a" stroke-width="5" stroke-linecap="round"/><circle cx="-6" cy="-15" r="7" fill="#3fb34f" stroke="#141414" stroke-width="1.8"/><circle cx="5" cy="-17" r="8" fill="#5ccc63" stroke="#141414" stroke-width="1.8"/><circle cx="0" cy="-23" r="6" fill="#3fb34f" stroke="#141414" stroke-width="1.8"/>`, .9, "baobab");
  if (tiene("pizza")) s += `<g class="hab" data-h="pizza"><path d="M118 164 l20 -6 -6 18z" fill="#FFD23F" stroke="#141414" stroke-width="2" stroke-linejoin="round"/><path d="M118 164 l20 -6" stroke="#e0a060" stroke-width="4"/><circle cx="128" cy="166" r="2" fill="#e83e6c"/><circle cx="132" cy="171" r="1.6" fill="#e83e6c"/></g>`;
  if (tiene("farol")) s += en(-90, `<path d="M0 2 v-22" stroke="#141414" stroke-width="2.5"/><circle cx="0" cy="-25" r="9" fill="#FFE27A" opacity=".35"/><rect x="-5" y="-30" width="10" height="10" rx="2" fill="#FFE27A" stroke="#141414" stroke-width="2"/>`, 1, "farol");
  if (tiene("fanal") && petalos >= 12) s += `<path data-h="fanal" d="M78 92 v-46 a22 22 0 0 1 44 0 v46z" fill="rgba(200,230,255,.25)" stroke="#9cc7e6" stroke-width="2.2"/>`;
  if (tiene("tablero")) s += `<g class="hab" data-h="tablero"><rect x="58" y="150" width="16" height="16" fill="#fff" stroke="#141414" stroke-width="1.8" transform="rotate(-8 66 158)"/><rect x="58" y="150" width="8" height="8" fill="#141414" transform="rotate(-8 66 158)"/><rect x="66" y="158" width="8" height="8" fill="#141414" transform="rotate(-8 66 158)"/></g>`;
  // panda: aparece con 4 logros
  if (logrosOk >= 4) {
    s += `<g transform="translate(140 92) scale(.42)"><ellipse cx="0" cy="26" rx="25" ry="21" fill="#fff" stroke="#141414" stroke-width="4"/><circle cx="-23" cy="-27" r="10" fill="#141414"/><circle cx="23" cy="-27" r="10" fill="#141414"/><ellipse cx="0" cy="-4" rx="31" ry="28" fill="#fff" stroke="#141414" stroke-width="4"/><ellipse cx="-11" cy="-6" rx="7" ry="9" transform="rotate(25 -11 -6)" fill="#141414"/><ellipse cx="11" cy="-6" rx="7" ry="9" transform="rotate(-25 11 -6)" fill="#141414"/><ellipse cx="0" cy="6" rx="4" ry="3" fill="#141414"/><ellipse cx="-18" cy="40" rx="9" ry="7" fill="#141414"/><ellipse cx="18" cy="40" rx="9" ry="7" fill="#141414"/></g>`;
  }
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
    el.innerHTML = `<svg viewBox="-60 -70 120 140" width="220" aria-hidden="true"><g stroke="#141414" stroke-width="4"><ellipse cx="0" cy="34" rx="34" ry="30" fill="#fff"/><ellipse cx="-22" cy="58" rx="13" ry="9" fill="#141414"/><ellipse cx="22" cy="58" rx="13" ry="9" fill="#141414"/><circle cx="-30" cy="-36" r="14" fill="#141414"/><circle cx="30" cy="-36" r="14" fill="#141414"/><ellipse cx="0" cy="-6" rx="42" ry="38" fill="#fff"/></g><ellipse cx="-15" cy="-8" rx="10" ry="13" transform="rotate(25 -15 -8)" fill="#141414"/><ellipse cx="15" cy="-8" rx="10" ry="13" transform="rotate(-25 15 -8)" fill="#141414"/><path d="M-20 -14 l10 4 M20 -14 l-10 4" stroke="#fff" stroke-width="3" stroke-linecap="round"/><ellipse cx="0" cy="8" rx="6" ry="4" fill="#141414"/><path d="M-7 16 q7 6 14 0" stroke="#141414" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
    document.body.append(el);
    [480, 900].forEach((ms) => setTimeout(() => { temblar(); vib([90]); golpe(110, 0.35, 0.5); }, ms));
    setTimeout(() => el.remove(), 1700);
  } else {
    [0, 380].forEach((ms) => setTimeout(() => { temblar(); vib([60]); golpe(1320, 0.25, 0.18); golpe(1760, 0.3, 0.14, 0.09); }, ms));
    lluvia(["🌸", "🌹"], 26);
  }
}
