// Temas que cambian solos según la fecha (hora de Argentina)
import { CUMPLE_NICO } from "./config.js";

export const TEMAS = {
  base:        { nombre: "Nuestro planeta", emoji: "🌹", particulas: "estrellas" },
  navidad:     { nombre: "Navidad",         emoji: "🎄", particulas: "nieve",     banner: "¡Feliz Navidad, mi amor! 🎄" },
  findeanio:   { nombre: "Fin de año",      emoji: "🥂", particulas: "fuegos",    banner: "¡Feliz año nuevo juntos! 🥂" },
  reyes:       { nombre: "Reyes",           emoji: "👑", particulas: "estrellas_doradas", banner: "¡Feliz día de Reyes! 👑🐪" },
  sanvalentin: { nombre: "San Valentín",    emoji: "💘", particulas: "corazones", banner: "Feliz San Valentín 💘" },
  cumplenico:  { nombre: "Cumple de Nico",  emoji: "🎂", particulas: "confeti",   banner: "¡Hoy cumple Nico! 🎂🎉" },
  cumplegianna:{ nombre: "Cumple de Gianna",emoji: "🎂", particulas: "petalos",   banner: "¡Hoy cumple Gianna! 🌹🎉" },
};

function hoyAR() {
  const s = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
}
const cerca = (m, d, mm, dd, margen) => {
  const a = new Date(2001, m - 1, d), b = new Date(2001, mm - 1, dd);
  return Math.abs(a - b) / 864e5 <= margen;
};
const esDia = (m, d, mmdd) => { if (!mmdd) return false; const [mm, dd] = mmdd.split("-").map(Number); return m === mm && d === dd; };

// cumpleGianna: "MM-DD" o null
export function temaDeHoy(cumpleGianna) {
  const { m, d } = hoyAR();
  if (cumpleGianna) { const [gm, gd] = cumpleGianna.split("-").map(Number); if (cerca(m, d, gm, gd, 1)) return "cumplegianna"; }
  { const [nm, nd] = CUMPLE_NICO.split("-").map(Number); if (cerca(m, d, nm, nd, 1)) return "cumplenico"; }
  if (m === 12 && d <= 26) return "navidad";
  if ((m === 12 && d >= 27) || (m === 1 && d === 1)) return "findeanio";
  if (m === 1 && d >= 2 && d <= 6) return "reyes";
  if (m === 2 && d >= 13 && d <= 15) return "sanvalentin";
  return "base";
}
export function bannerDeHoy(tema, cumpleGianna) {
  const { m, d } = hoyAR();
  if (tema === "cumplegianna" && !esDia(m, d, cumpleGianna)) return null;
  if (tema === "cumplenico" && !esDia(m, d, CUMPLE_NICO)) return null;
  if (tema === "navidad" && !(d === 24 || d === 25)) return "Se viene la Navidad 🎄✨";
  if (tema === "findeanio" && !(d === 31 || (m === 1 && d === 1))) return "Cerrando el año juntos 🥂";
  return TEMAS[tema]?.banner || null;
}

// ---------- Partículas ----------
let ctx, cv, items = [], tipo = "estrellas", raf = null, W = 0, H = 0;
const reducirAhora = () => { try { return localStorage.getItem("np-mov") === "reducido" || matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; } };
const COLORES = {
  confeti: ["#ff5c8a", "#ffd166", "#06d6a0", "#4cc9f0", "#c77dff"],
  fuegos: ["#ffd166", "#ff8fab", "#a0e7ff", "#fff3b0"],
};
const rnd = (a, b) => a + Math.random() * (b - a);

function nuevo(inicio) {
  const p = { x: rnd(0, W), y: inicio ? rnd(0, H) : -20, t: Math.random() * 6.28 };
  switch (tipo) {
    case "nieve": Object.assign(p, { r: rnd(1.2, 3.6), vy: rnd(.3, 1.1), vx: rnd(-.3, .3) }); break;
    case "corazones": case "petalos": Object.assign(p, { r: rnd(7, 13), vy: rnd(.4, 1), vx: rnd(-.4, .4), rot: rnd(0, 6.28) }); break;
    case "confeti": Object.assign(p, { r: rnd(4, 8), vy: rnd(1, 2.2), vx: rnd(-.6, .6), rot: rnd(0, 6.28), c: COLORES.confeti[Math.floor(rnd(0, 5))] }); break;
    case "fuegos": Object.assign(p, { y: rnd(0, H * .6), r: 0, vida: 0, max: rnd(60, 110), c: COLORES.fuegos[Math.floor(rnd(0, 4))], n: Math.floor(rnd(14, 22)) }); break;
    default: Object.assign(p, { y: rnd(0, H), r: rnd(.5, 1.8), vy: 0, vx: 0, tw: rnd(.01, .04) });
  }
  return p;
}
function dibujar() {
  ctx.clearRect(0, 0, W, H);
  for (let i = 0; i < items.length; i++) {
    const p = items[i];
    p.t += .02;
    if (tipo === "fuegos") {
      p.vida++;
      const k = p.vida / p.max, rad = 70 * Math.sqrt(k);
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.fillStyle = p.c;
      for (let j = 0; j < p.n; j++) {
        const a = (j / p.n) * 6.28;
        ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * rad, p.y + Math.sin(a) * rad + k * k * 30, 1.8, 0, 6.28); ctx.fill();
      }
      if (p.vida > p.max) items[i] = nuevo(true);
      continue;
    }
    if (tipo === "estrellas" || tipo === "estrellas_doradas") {
      ctx.globalAlpha = .35 + .65 * Math.abs(Math.sin(p.t * p.tw * 50));
      ctx.fillStyle = document.body.dataset.cielo === "noche" ? (tipo === "estrellas" ? "#fff" : "#ffd98a") : (tipo === "estrellas" ? "#F2B705" : "#E0A100");
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill();
      if (tipo === "estrellas_doradas") { p.y += .25; if (p.y > H) { p.y = -5; p.x = rnd(0, W); } }
      continue;
    }
    p.x += p.vx + Math.sin(p.t) * .3; p.y += p.vy;
    if (p.rot !== undefined) p.rot += .02;
    ctx.globalAlpha = .85;
    if (tipo === "nieve") { ctx.fillStyle = document.body.dataset.cielo === "noche" ? "#fff" : "#8EC5FF"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); }
    else if (tipo === "confeti") { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore(); }
    else {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.font = `${p.r * 1.6}px serif`; ctx.textAlign = "center";
      ctx.fillText(tipo === "corazones" ? "💗" : "🌸", 0, 0); ctx.restore();
    }
    if (p.y > H + 20) items[i] = nuevo(false);
  }
  ctx.globalAlpha = 1;
  raf = requestAnimationFrame(dibujar);
}
function medir() { W = cv.width = innerWidth; H = cv.height = innerHeight; }

export function cieloAhora() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", hour12: false }).format(new Date()));
  return h >= 6 && h < 9 ? "amanecer" : h >= 9 && h < 18 ? "dia" : h >= 18 && h < 21 ? "atardecer" : "noche";
}
export function aplicarTema(tema) {
  document.body.dataset.tema = tema;
  document.body.dataset.cielo = cieloAhora();
  const t = TEMAS[tema] || TEMAS.base;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(document.body).getPropertyValue("--fondo-1").trim() || "#0d1530";
  cv = cv || document.getElementById("particulas");
  ctx = ctx || cv.getContext("2d");
  if (!medir._ok) { addEventListener("resize", medir); medir._ok = true; }
  medir();
  tipo = t.particulas;
  const cant = reducirAhora() ? 0 : ({ estrellas: 36, estrellas_doradas: 34, nieve: 50, fuegos: 4, confeti: 45, corazones: 18, petalos: 18 })[tipo] || 40;
  items = Array.from({ length: cant }, () => nuevo(true));
  if (raf) cancelAnimationFrame(raf);
  if (cant) dibujar(); else ctx.clearRect(0, 0, W, H);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = null; }
  else if (!raf && items.length) dibujar();
});
