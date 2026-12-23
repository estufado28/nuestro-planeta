// Movimiento: transiciones, microinteracciones y partículas con significado.
// Tres personalidades: papel (suave, desde abajo), tinta (rápida, trazos) y universo (lenta, estrellas).

const pref = (k, def) => { try { return localStorage.getItem(k) ?? def; } catch (_) { return def; } };
export const reducido = () => pref("np-mov", "normal") === "reducido" || matchMedia("(prefers-reduced-motion: reduce)").matches;
export const conTemblor = () => pref("np-temblor", "si") === "si" && !reducido();
export function aplicarPreferencias() { document.documentElement.classList.toggle("mov-reducido", reducido()); }

// ---------- Salidas animadas para pantallas y hojas (cualquier módulo que haga el.remove()) ----------
const SALEN = { hoja: 230, pantalla: 150, visor: 160 };
export function instalarSalidas() {
  if (Element.prototype.remove._np) return;
  const original = Element.prototype.remove;
  const nuevo = function () {
    const cls = this.classList;
    const tipo = cls && Object.keys(SALEN).find((c) => cls.contains(c));
    if (!tipo || !this.isConnected || this.dataset.saliendo || reducido()) return original.call(this);
    this.dataset.saliendo = "1";
    // que nadie lo encuentre por id mientras se va (por si se abre otra igual enseguida)
    this.removeAttribute("id");
    this.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    cls.add("saliendo");
    setTimeout(() => original.call(this), SALEN[tipo]);
  };
  nuevo._np = true;
  Element.prototype.remove = nuevo;
}

// ---------- Hojas: se cierran arrastrando hacia abajo ----------
export function arrastrable(hoja) {
  const c = hoja.firstElementChild;
  if (!c) return;
  const tirador = document.createElement("div");
  tirador.className = "tirador"; tirador.setAttribute("aria-hidden", "true");
  c.prepend(tirador);
  let y0 = null, dy = 0, t0 = 0;
  const empezar = (e) => {
    // desde el tirador, o desde cualquier parte si la hoja está scrolleada arriba de todo
    if (e.target !== tirador && (c.scrollTop > 0 || e.target.closest("input,textarea,canvas,.giphy-res,.st-grilla,[data-no-arrastre]"))) return;
    y0 = e.clientY; dy = 0; t0 = performance.now();
  };
  c.addEventListener("pointerdown", empezar);
  c.addEventListener("pointermove", (e) => {
    if (y0 === null) return;
    dy = Math.max(0, e.clientY - y0);
    if (dy > 6) { c.classList.add("arrastrando"); c.style.transition = "none"; c.style.transform = `translateY(${dy}px)`; hoja.style.setProperty("--velo-op", String(Math.max(0, 1 - dy / 400))); }
  });
  const soltar = () => {
    if (y0 === null) return;
    const vel = dy / Math.max(1, performance.now() - t0);
    y0 = null;
    c.classList.remove("arrastrando");
    c.style.transition = "";
    if (dy > 110 || (vel > .6 && dy > 30)) { c.style.transform = ""; hoja.remove(); }
    else { c.style.transform = ""; hoja.style.removeProperty("--velo-op"); }
  };
  c.addEventListener("pointerup", soltar);
  c.addEventListener("pointercancel", soltar);
}

// ---------- Botón enviar: aplastado + trazo de tinta ----------
export function instalarMicro() {
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("#b-env");
    if (!b || reducido()) return;
    b.classList.remove("aplasta"); void b.offsetWidth; b.classList.add("aplasta");
    const r = b.getBoundingClientRect();
    const t = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    t.setAttribute("class", "trazo-tinta"); t.setAttribute("viewBox", "0 0 60 30");
    t.innerHTML = `<path d="M4 22 C14 6 22 26 32 12 S50 8 56 4" fill="none" stroke="var(--tinta)" stroke-width="3" stroke-linecap="round"/>`;
    t.style.left = `${r.left - 34}px`; t.style.top = `${r.top - 18}px`;
    document.body.append(t);
    setTimeout(() => t.remove(), 700);
  }, true);
}

// ---------- Reacciones nuevas: aparecen con un subrayado de tinta ----------
export function observarReacciones(lista) {
  const vistas = new Map();
  const anotar = (fila, animar) => {
    const r = fila.querySelector(":scope > .reacciones");
    const antes = vistas.get(fila.dataset.id) || "";
    const ahora = r ? r.textContent : "";
    vistas.set(fila.dataset.id, ahora);
    if (animar && r && ahora.length > antes.length) r.classList.add("reac-nueva");
  };
  lista.querySelectorAll(".fila[data-id]").forEach((f) => anotar(f, false));
  new MutationObserver((muts) => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.matches?.(".fila[data-id]")) anotar(n, !reducido() && vistas.has(n.dataset.id));
    }
  }).observe(lista, { childList: true });
}

// ---------- Partículas con significado (pocas, con la API de animaciones del navegador) ----------
const ESTILOS = {
  tinta: { simbolos: ["✦", "✧", "★", "✶"], colores: ["var(--tinta)", "#FFD23F", "#FF3D5E"], n: 14, dist: 90, dur: 900 },
  petalos: { simbolos: ["🌸", "🌹", "❀"], colores: ["#FF3D5E", "#ff7a9a"], n: 16, dist: 140, dur: 1600, caen: true },
  polvo: { simbolos: ["·", "✦", "•", "⋆"], colores: ["#FFD23F", "#9ec9ff", "#ffffff"], n: 18, dist: 70, dur: 1300 },
  corazones: { simbolos: ["❤", "♡"], colores: ["#FF3D5E", "#ff7a9a"], n: 10, dist: 80, dur: 1000 },
};
export function chispas(x, y, tipo = "tinta") {
  if (reducido()) return;
  const est = ESTILOS[tipo] || ESTILOS.tinta;
  const capa = document.createElement("div"); capa.className = "chispas";
  document.body.append(capa);
  for (let i = 0; i < est.n; i++) {
    const s = document.createElement("span");
    s.textContent = est.simbolos[i % est.simbolos.length];
    s.style.color = est.colores[i % est.colores.length];
    s.style.left = `${x}px`; s.style.top = `${y}px`;
    s.style.fontSize = `${10 + Math.random() * 12}px`;
    capa.append(s);
    const a = (i / est.n) * Math.PI * 2 + Math.random() * .5, d = est.dist * (.5 + Math.random() * .6);
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d * (est.caen ? .5 : 1);
    s.animate([
      { transform: "translate(-50%,-50%) scale(.3) rotate(0deg)", opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * .7}px), calc(-50% + ${dy * .7}px)) scale(1) rotate(${(Math.random() - .5) * 120}deg)`, opacity: 1, offset: .35 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + (est.caen ? 160 : 10)}px)) scale(.8) rotate(${(Math.random() - .5) * 260}deg)`, opacity: 0 },
    ], { duration: est.dur * (.8 + Math.random() * .4), easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
  }
  setTimeout(() => capa.remove(), est.dur * 1.4);
}
export function chispasEn(el, tipo) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  chispas(r.left + r.width / 2, r.top + r.height / 2, tipo);
}

// ---------- Cápsula: se abre como un sobre de verdad ----------
export function abrirSobre({ texto, foto, de, fecha, esc, caja, dibujo }) {
  const el = document.createElement("div");
  el.className = caja ? "sobre-capa en-caja" : "sobre-capa";
  const pieza = (cl, d) => `<svg class="${cl}" viewBox="0 0 300 240">${d}</svg>`;
  el.innerHTML = `<div class="sobre-escena">
      <div class="sobre">
        ${caja ? pieza("caja-fondo", caja.fondo) : `<div class="sobre-atras"></div>`}
        <div class="carta"><small>De ${esc(de)} · ${esc(fecha)}</small>${texto ? `<p>${esc(texto)}</p>` : ""}${foto ? `<img src="${esc(foto)}" alt="">` : ""}${dibujo ? `<img class="c-dibujo" src="${esc(dibujo)}" alt="">` : ""}<span class="firma">💋💋</span></div>
        ${caja ? pieza("caja-frente", caja.frente) + pieza("caja-tapa", caja.tapa) : `<svg class="sobre-frente" viewBox="0 0 300 200" preserveAspectRatio="none"><path d="M2 2 L150 112 L298 2 L298 198 L2 198 Z" fill="#f7e3c7" stroke="#141414" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/><path d="M4 196 L128 100 M296 196 L172 100" stroke="rgba(20,20,20,.25)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
        <svg class="solapa" viewBox="0 0 300 130" preserveAspectRatio="none"><path d="M2 2 L150 128 L298 2 Z" fill="#ecc99e" stroke="#141414" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>
        <div class="sello">🌹</div>`}
      </div>
    </div><button class="sobre-x" aria-label="Cerrar">✕</button><p class="sobre-ayuda">Tocá afuera para cerrar</p>`;
  document.body.append(el);
  const cerrar = () => { el.classList.add("cierra"); setTimeout(() => el.remove(), 260); };
  el.addEventListener("click", (e) => { if (e.target === el || e.target.closest(".sobre-x")) cerrar(); });
  // una carta larga se despliega entera (con scroll solo si no entra en la pantalla)
  const desplegar = () => {
    const carta = el.querySelector(".carta"), H = innerHeight, hs = el.querySelector(".sobre").offsetHeight;
    const pide = carta.scrollHeight + 8;
    if (pide <= Math.min(hs * 1.2, H * .6)) return;
    const alto = Math.min(pide, H - 150), arriba = Math.max(66, (H - alto) / 2 - 20);
    carta.style.height = `${alto}px`;
    carta.style.transform = `translateY(${arriba - (H / 2 + H * .26 - hs / 2 + carta.offsetTop)}px) rotate(-.6deg)`;
  };
  if (reducido()) { el.classList.add("abierto", "leido"); desplegar(); return; }
  requestAnimationFrame(() => el.classList.add("entra"));
  setTimeout(() => el.classList.add("abierto"), 650);
  setTimeout(() => { el.classList.add("leido"); desplegar(); chispasEn(el.querySelector(".carta"), "petalos"); }, 1250);
}

// ---------- Entrada a la app: la rosa se abre, el papel aparece y el título se escribe ----------
export function introDeseada() {
  const modo = pref("np-intro", "sesion");
  if (modo === "nunca" || reducido()) return false;
  try {
    if (modo === "dia") {
      const hoy = new Date().toDateString();
      if (localStorage.getItem("np-intro-dia") === hoy) return false;
      localStorage.setItem("np-intro-dia", hoy); return true;
    }
    if (sessionStorage.getItem("np-intro")) return false;
    sessionStorage.setItem("np-intro", "1"); return true;
  } catch (_) { return true; }
}
