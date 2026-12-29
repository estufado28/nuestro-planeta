// Regalo de año nuevo: "El primer cielo del año".
// Ella elige estrellas, cada una estalla y planta algo en el planeta; al final suelta su propio deseo y amanece.
import { reducido } from "./movimiento.js";

const LUGAR = [[16, 18], [50, 11], [83, 19], [24, 33], [74, 34], [49, 24]]; // estrellas, en % de pantalla
const SITIO = [-46, -31, -16, 16, 31, 46]; // grados sobre el planeta
const COLOR = ["#FFD23F", "#FF6E8F", "#8FE3FF", "#C7A4FF", "#8CF0A6", "#FFB05C"];
const clave = (id) => `np-anio-${id}`;
const leer = (id) => { try { return JSON.parse(localStorage.getItem(clave(id)) || "[]"); } catch (_) { return []; } };
const guardar = (id, l) => { try { localStorage.setItem(clave(id), JSON.stringify(l)); } catch (_) {} };
const espera = (ms) => new Promise((r) => setTimeout(r, reducido() ? Math.min(ms, 250) : ms));

// ---------- fuegos artificiales ----------
function pirotecnia(cv) {
  const c = cv.getContext("2d"), k = Math.min(devicePixelRatio || 1, 2); let ps = [], vivo = true, andando = false, antes = 0;
  const medir = () => { cv.width = innerWidth * k; cv.height = innerHeight * k; }; medir(); addEventListener("resize", medir);
  const cuadro = (t) => {
    if (!vivo) return; const dt = Math.min((t - antes) / 1000, .04); antes = t;
    c.setTransform(k, 0, 0, k, 0, 0); c.globalCompositeOperation = "destination-out"; c.fillStyle = "rgba(0,0,0,.17)"; c.fillRect(0, 0, innerWidth, innerHeight);
    c.globalCompositeOperation = "lighter"; c.lineCap = "round";
    const llegaron = [];
    ps = ps.filter((p) => {
      p.v += dt; if (p.v < 0) return true; if (p.v > p.dura) { if (p.fin) llegaron.push(p.fin); return false; }
      const x = p.x, y = p.y; p.vx *= 1 - p.roce * dt; p.vy = p.vy * (1 - p.roce * dt) + p.peso * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const q = 1 - p.v / p.dura; c.globalAlpha = Math.min(1, q * 1.6) * (p.titila && q < .5 ? .4 + Math.random() * .6 : 1); c.strokeStyle = p.color; c.lineWidth = p.g * (.4 + q * .6); c.beginPath(); c.moveTo(x, y); c.lineTo(p.x + .01, p.y); c.stroke(); return true;
    });
    c.globalAlpha = 1; llegaron.forEach((f) => f()); // recién acá: estallar agrega chispas a la lista
    if (ps.length) requestAnimationFrame(cuadro); else { andando = false; setTimeout(() => { if (!ps.length) c.clearRect(0, 0, innerWidth, innerHeight); }, 60); }
  };
  const arrancar = () => { if (!andando) { andando = true; antes = performance.now(); requestAnimationFrame(cuadro); } };
  const estallar = (x, y, color, forma = "bola", fuerza = 1) => {
    const n = reducido() ? 22 : forma === "bola" ? 92 : 74;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2; let vx, vy;
      if (forma === "corazon") { vx = 16 * Math.sin(a) ** 3 * 13; vy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 13; }
      else { const r = forma === "anillo" ? 215 : 70 + Math.random() * 190; vx = Math.cos(a) * r; vy = Math.sin(a) * r; }
      ps.push({ x, y, vx: vx * fuerza, vy: vy * fuerza, roce: 1.7, peso: 58, dura: 1.3 + Math.random() * .7, v: 0, g: 2.8, color: Math.random() < .2 ? "#fff" : color, titila: Math.random() < .5 });
    }
    arrancar();
  };
  const lanzar = (x, y, color, forma, fuerza) => new Promise((r) => {
    const dura = .5, y0 = innerHeight * .74; const x0 = innerWidth / 2 + (x - innerWidth / 2) * .35;
    ps.push({ x: x0, y: y0, vx: (x - x0) / dura, vy: (y - y0) / dura, roce: 0, peso: 0, dura, v: 0, g: 3.4, color: "#FFE9B0", fin: () => { estallar(x, y, color, forma, fuerza); r(); } }); arrancar();
  });
  return { lanzar, estallar, cerrar: () => { vivo = false; removeEventListener("resize", medir); } };
}

export function abrirAnio(ctx, regalo, { vistaPrevia = false } = {}) {
  const c = regalo.contenido || {}, deseos = (c.deseos || []).slice(0, 6), anio = c.anio || 2027;
  let hechos = vistaPrevia ? [] : leer(regalo.id).filter((i) => deseos[i]), ocupado = false, etapa = "intro";
  const de = ctx.esc(ctx.nombreDe(regalo.de));
  const el = ctx.h(`<div class="regalo anio" data-etapa="intro">
    <div class="an-amanecer"></div><div class="rg-estrellas">${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 61.8 + 7) % 100}%;top:${(i * 37.3 + 3) % 66}%;--t:${(i % 5) * .7}s;--g:${2 + (i % 3)}px"></i>`).join("")}</div>
    <img class="an-sol" src="sprites/anio/sol.webp" alt="">
    <div class="an-planeta"><img class="an-bola" src="sprites/planeta.webp" alt="">${deseos.map((d, i) => `<span class="an-cosa" data-i="${i}" style="--a:${SITIO[i]}deg"><img src="sprites/anio/${encodeURIComponent(d.dibujo)}.webp" alt=""></span>`).join("")}<span class="an-juntos"><img src="sprites/anio/juntos.webp" alt=""></span></div>
    <canvas></canvas>
    <div class="an-cielo">${deseos.map((d, i) => `<button class="an-estrella" data-i="${i}" style="left:${LUGAR[i][0]}%;top:${LUGAR[i][1]}%;--c:${COLOR[i]};--t:${i * .35}s" aria-label="Estrella ${i + 1}"><svg viewBox="0 0 48 48"><path d="M24 3.5 30 17l14.5 1.6L33.7 28.4l3 14.4L24 35.5l-12.7 7.3 3-14.4L3.5 18.6 18 17Z"/></svg></button>`).join("")}</div>
    <p class="an-cuenta" aria-live="assertive"></p>
    <img class="an-farol" src="sprites/anio/farol.webp" alt="">
    <div class="an-texto"></div>
    <button class="rg-x" aria-label="Cerrar">✕</button></div>`);
  document.body.append(el);
  const $ = (s) => el.querySelector(s), texto = $(".an-texto"), fuegos = pirotecnia($("canvas"));
  const ir = (e) => { etapa = e; el.dataset.etapa = e; };
  const decir = (html) => { texto.innerHTML = html; texto.classList.remove("entra"); void texto.offsetWidth; texto.classList.add("entra"); };
  const cerrar = () => { fuegos.cerrar(); el.remove(); };
  $(".rg-x").onclick = cerrar;
  const plantar = (i, ya) => { const x = el.querySelector(`.an-cosa[data-i="${i}"]`); x.classList.add("ok"); if (ya) x.classList.add("quieta"); el.querySelector(`.an-estrella[data-i="${i}"]`).classList.add("ida"); };

  // 1. la cuenta atrás
  decir(`<h2>${de} te guardó el primer cielo del año</h2><button class="boton an-empezar">Empezar el ${anio}</button>`);
  $(".an-empezar").onclick = async () => {
    if (etapa !== "intro") return; ir("cuenta"); texto.innerHTML = "";
    if (!vistaPrevia) ctx.sb.rpc("regalo_visto", { p_id: regalo.id }).then(() => {}, () => {});
    const n = $(".an-cuenta");
    for (const x of ["3", "2", "1"]) { n.textContent = x; n.classList.remove("late"); void n.offsetWidth; n.classList.add("late"); ctx.vibrar?.(35); await espera(850); if (!el.isConnected) return; }
    n.textContent = anio; n.classList.remove("late"); void n.offsetWidth; n.classList.add("late", "anio-n"); ctx.vibrar?.([60, 50, 60, 50, 240]);
    const W = innerWidth, H = innerHeight;
    [[.5, .26, 0, "bola"], [.2, .2, 1, "anillo"], [.8, .19, 2, "bola"], [.33, .4, 3, "bola"], [.7, .38, 4, "anillo"], [.5, .17, 1, "corazon"]].forEach(([x, y, k, f], i) => setTimeout(() => el.isConnected && fuegos.lanzar(W * x, H * y, COLOR[k], f), i * 260));
    await espera(3000); if (!el.isConnected) return; n.textContent = ""; elegir();
  };

  // 2. elegir estrellas
  const elegir = () => {
    ir("cielo"); hechos.forEach((i) => plantar(i, true));
    if (hechos.length >= deseos.length) return pedir();
    decir(`<h2>${hechos.length ? "Seguí con otra estrella" : "Feliz año, mi rosa"}</h2><p>${hechos.length ? "" : "Elegí una estrella. Cada una guarda algo que quiero vivir con vos."}</p>`);
  };
  $(".an-cielo").addEventListener("click", async (e) => {
    if (etapa !== "cielo") return; const b = e.target.closest(".an-estrella");
    if (!b || b.classList.contains("ida")) { if (!ocupado) fuegos.lanzar(e.clientX, Math.min(e.clientY, innerHeight * .5), COLOR[Math.floor(Math.random() * 6)], Math.random() < .3 ? "corazon" : "bola", .6); return; } // cielo libre: fuegos porque sí
    if (ocupado) return; ocupado = true;
    const i = Number(b.dataset.i), r = b.getBoundingClientRect(), d = deseos[i];
    b.classList.add("elegida"); ctx.vibrar?.(20); texto.classList.remove("entra");
    await fuegos.lanzar(r.left + r.width / 2, r.top + r.height / 2, COLOR[i], i % 3 === 1 ? "corazon" : "bola"); if (!el.isConnected) return;
    ctx.vibrar?.([30, 40, 70]); plantar(i); if (!hechos.includes(i)) hechos.push(i); if (!vistaPrevia) guardar(regalo.id, hechos);
    decir(`<div class="an-carta"><b>${ctx.esc(d.titulo)}</b><p>${ctx.esc(d.texto)}</p></div>`);
    await espera(900); ocupado = false;
    if (hechos.length >= deseos.length) { const s = ctx.h(`<button class="boton">Queda una más</button>`); s.onclick = pedir; texto.append(s); }
    else texto.append(ctx.h(`<small>${deseos.length - hechos.length === 1 ? "Queda una estrella" : `Quedan ${deseos.length - hechos.length} estrellas`}</small>`));
  });

  // 3. su deseo
  const pedir = () => {
    ir("deseo");
    decir(`<h2>La última es tuya</h2><p>¿Qué querés que vivamos en ${anio}?</p><textarea class="campo" rows="2" maxlength="240" placeholder="Quiero que…" aria-label="Tu deseo"></textarea><button class="boton an-soltar">Soltar mi deseo</button><button class="g-link an-guardar">Prefiero guardármelo</button>`);
    texto.querySelector(".an-soltar").onclick = () => { const t = texto.querySelector("textarea").value.trim(); if (!t) { texto.querySelector("textarea").focus(); return ctx.toast("Escribí tu deseo, o guardátelo"); } if (!vistaPrevia) ctx.enviar({ tipo: "texto", texto: `Mi deseo para ${anio}: ${t}` }); soltar(); };
    texto.querySelector(".an-guardar").onclick = soltar;
  };
  const soltar = async () => { if (etapa !== "deseo") return; document.activeElement?.blur(); texto.innerHTML = ""; ir("farol"); ctx.vibrar?.(30); await espera(3600); if (el.isConnected) amanecer(); };

  // 4. amanece
  const amanecer = async () => {
    ir("amanece"); await espera(3400); if (!el.isConnected) return;
    decir(`<h2 class="an-cierre">${ctx.esc(c.cierre || "")}</h2><p class="an-firma">${de}</p><button class="boton an-chat">Empezar el año juntos</button><button class="g-link an-otra">Vivirlo de nuevo</button>`);
    texto.querySelector(".an-chat").onclick = cerrar;
    texto.querySelector(".an-otra").onclick = () => { if (!vistaPrevia) guardar(regalo.id, []); cerrar(); abrirAnio(ctx, regalo, { vistaPrevia }); };
  };
  return el;
}

// lo que quedó plantado se ve en "Nuestro planeta"
export function plantadoHTML(regalo, ctx) {
  const c = regalo?.contenido || {}; if (!c.deseos?.length) return "";
  return `<h4 class="hab-tit">Lo que vamos a vivir en ${c.anio || 2027}</h4><div class="an-plantado">${c.deseos.map((d, i) => `<button data-des="${i}"><img src="sprites/anio/${encodeURIComponent(d.dibujo)}.webp" alt=""><b>${ctx.esc(d.titulo)}</b></button>`).join("")}</div>`;
}
