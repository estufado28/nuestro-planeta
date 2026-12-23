// Editor de fotos: dibujar, texto, stickers y GIFs encima, recortar, girar y filtros
import { panelGiphy } from "./giphy.js";

const COLORES = ["#141414", "#FFFFFF", "#FF3D5E", "#FFD23F", "#3FB34F", "#4F7CFF", "#B07CFF"];
const GROSORES = [0.008, 0.018, 0.034];
const FILTROS = [
  { id: "normal", n: "Normal", f: "none" },
  { id: "calido", n: "Cálido", f: "sepia(.25) saturate(1.25) brightness(1.03)" },
  { id: "vivido", n: "Vívido", f: "saturate(1.5) contrast(1.1)" },
  { id: "suave", n: "Suave", f: "brightness(1.08) contrast(.9) saturate(.9)" },
  { id: "bn", n: "Blanco y negro", f: "grayscale(1) contrast(1.1)" },
  { id: "recuerdo", n: "Recuerdo", f: "sepia(.6) contrast(.95) brightness(1.05)" },
  { id: "noche", n: "Noche", f: "brightness(.9) contrast(1.15) saturate(1.2) hue-rotate(-12deg)" },
];
const PROPORCIONES = [{ n: "Libre", r: 0 }, { n: "1:1", r: 1 }, { n: "4:5", r: 4 / 5 }, { n: "9:16", r: 9 / 16 }, { n: "16:9", r: 16 / 9 }];
const EMOJIS = ["❤️", "🥰", "😘", "😍", "🫶", "😂", "🥺", "😎", "🌹", "🐼", "✨", "⭐", "🔥", "🎉", "🍕", "🍫", "🎲", "🎮", "👑", "💋"];
const FUENTE = `"Gaegu ABC","Mali","Comic Sans MS","Chalkboard SE",cursive`;
const BASE_TXT = 0.08, BASE_IMG = 0.32, BASE_EMO = 0.13;
const cargarImg = (src) => new Promise((ok, mal) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = mal; i.src = src; });

export async function abrirEditor(file, { h, esc, paquetes, paquete }) {
  // imagen de origen, limitada a 4096 px (la versión HD es para el zoom)
  const bmp = await createImageBitmap(file);
  const k0 = Math.min(1, 4096 / Math.max(bmp.width, bmp.height));
  const fuente = document.createElement("canvas");
  fuente.width = Math.round(bmp.width * k0); fuente.height = Math.round(bmp.height * k0);
  fuente.getContext("2d").drawImage(bmp, 0, 0, fuente.width, fuente.height);

  let rot = 0, rec = { x: 0, y: 0, w: 1, h: 1 }, filtro = "normal";
  let trazos = [], items = [], historial = [];
  let herramienta = null, color = COLORES[2], grosor = GROSORES[1], sel = null;
  let recTmp = null, proporcion = 0, packActual = null;
  let cache = { rot: -1, c: null };

  const rotada = () => {
    if (cache.rot === rot) return cache.c;
    const c = document.createElement("canvas"), w = fuente.width, hh = fuente.height;
    const impar = rot % 2 === 1;
    c.width = impar ? hh : w; c.height = impar ? w : hh;
    const x = c.getContext("2d");
    if (rot === 1) { x.translate(hh, 0); x.rotate(Math.PI / 2); }
    if (rot === 2) { x.translate(w, hh); x.rotate(Math.PI); }
    if (rot === 3) { x.translate(0, w); x.rotate(-Math.PI / 2); }
    x.drawImage(fuente, 0, 0);
    cache = { rot, c };
    return c;
  };
  const guardar = () => { historial.push(JSON.stringify({ rot, rec, filtro, trazos, items })); if (historial.length > 40) historial.shift(); };

  return new Promise((resolver) => {
    const el = h(`<div class="editor" role="dialog" aria-label="Editar foto">
      <div class="ed-top">
        <button class="ed-btn" data-a="cerrar" aria-label="Cancelar">✕</button>
        <span class="ed-titulo">Editar foto</span>
        <button class="ed-btn" data-a="borrar" aria-label="Borrar lo elegido" hidden>🗑️</button>
        <button class="ed-btn" data-a="deshacer" aria-label="Deshacer">↶</button>
      </div>
      <div class="ed-zona"><div class="ed-escena">
        <canvas class="ed-base"></canvas><canvas class="ed-trazo"></canvas>
        <div class="ed-items"></div><div class="ed-recorte" hidden><span data-c="tl"></span><span data-c="tr"></span><span data-c="bl"></span><span data-c="br"></span></div>
      </div></div>
      <div class="ed-panel"></div>
      <div class="ed-bottom">
        <div class="ed-tools">
          <button data-t="dibujar" aria-label="Dibujar">✏️<small>Dibujar</small></button>
          <button data-t="texto" aria-label="Texto">Aa<small>Texto</small></button>
          <button data-t="stickers" aria-label="Stickers y GIFs">😊<small>Stickers</small></button>
          <button data-t="recortar" aria-label="Recortar y girar">✂️<small>Recortar</small></button>
          <button data-t="filtros" aria-label="Filtros">🎨<small>Filtros</small></button>
        </div>
        <button class="ed-enviar" aria-label="Enviar foto">➤</button>
      </div>
    </div>`);
    document.body.append(el);
    const $ = (s) => el.querySelector(s);
    const zona = $(".ed-zona"), escena = $(".ed-escena"), cBase = $(".ed-base"), cTrazo = $(".ed-trazo");
    const capaItems = $(".ed-items"), recorte = $(".ed-recorte"), panel = $(".ed-panel");
    let W = 0, H = 0;
    const dpr = Math.min(2, devicePixelRatio || 1);

    // ---------- dibujo de la escena ----------
    function layout() {
      const rc = rotada();
      const r = herramienta === "recortar" ? { x: 0, y: 0, w: 1, h: 1 } : rec;
      const pw = rc.width * r.w, ph = rc.height * r.h;
      const zw = zona.clientWidth - 16, zh = zona.clientHeight - 16;
      const s = Math.min(zw / pw, zh / ph);
      W = Math.max(1, Math.round(pw * s)); H = Math.max(1, Math.round(ph * s));
      escena.style.width = W + "px"; escena.style.height = H + "px";
      [cBase, cTrazo].forEach((c) => { c.width = W * dpr; c.height = H * dpr; });
      pintarBase(); pintarTrazos(); pintarItems(); pintarRecorte();
    }
    function pintarBase() {
      const rc = rotada(), r = herramienta === "recortar" ? { x: 0, y: 0, w: 1, h: 1 } : rec;
      const x = cBase.getContext("2d");
      x.clearRect(0, 0, cBase.width, cBase.height);
      x.filter = FILTROS.find((f) => f.id === filtro).f;
      x.drawImage(rc, r.x * rc.width, r.y * rc.height, r.w * rc.width, r.h * rc.height, 0, 0, cBase.width, cBase.height);
      x.filter = "none";
    }
    function dibujarTrazo(x, t, ancho, alto) {
      x.strokeStyle = t.color; x.fillStyle = t.color;
      x.lineWidth = t.size * ancho; x.lineCap = "round"; x.lineJoin = "round";
      const p = t.puntos;
      if (p.length === 1) { x.beginPath(); x.arc(p[0][0] * ancho, p[0][1] * alto, x.lineWidth / 2, 0, 7); x.fill(); return; }
      x.beginPath(); x.moveTo(p[0][0] * ancho, p[0][1] * alto);
      for (let i = 1; i < p.length - 1; i++) {
        const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2;
        x.quadraticCurveTo(p[i][0] * ancho, p[i][1] * alto, mx * ancho, my * alto);
      }
      const u = p[p.length - 1]; x.lineTo(u[0] * ancho, u[1] * alto); x.stroke();
    }
    function pintarTrazos() {
      const x = cTrazo.getContext("2d");
      x.clearRect(0, 0, cTrazo.width, cTrazo.height);
      if (herramienta === "recortar") return;
      trazos.forEach((t) => dibujarTrazo(x, t, cTrazo.width, cTrazo.height));
    }
    function contorno(c) { return c === "#141414" ? "#FFFDF7" : "#141414"; }
    function pintarItems() {
      capaItems.innerHTML = "";
      capaItems.hidden = herramienta === "recortar";
      items.forEach((it, i) => {
        let d;
        if (it.tipo === "texto") {
          d = h(`<div class="ed-item ed-txt"></div>`);
          d.textContent = it.texto;
          d.style.fontSize = W * BASE_TXT * it.escala + "px";
          d.style.color = it.color;
          d.style.webkitTextStroke = `${(W * BASE_TXT * it.escala * 0.09).toFixed(1)}px ${contorno(it.color)}`;
        } else if (it.tipo === "emoji") {
          d = h(`<div class="ed-item ed-emo"></div>`);
          d.textContent = it.texto;
          d.style.fontSize = W * BASE_EMO * it.escala + "px";
        } else {
          d = h(`<div class="ed-item ed-img"><img alt=""></div>`);
          d.firstChild.src = it.src;
          d.style.width = W * BASE_IMG * it.escala + "px";
          if (it.tipo === "gif") d.classList.add("ed-gif");
        }
        d.style.left = it.x * 100 + "%"; d.style.top = it.y * 100 + "%";
        d.style.transform = `translate(-50%,-50%) rotate(${it.r}deg)`;
        if (sel === i) d.classList.add("sel");
        gestosItem(d, i);
        capaItems.append(d);
      });
      $('[data-a="borrar"]').hidden = sel === null;
    }

    // ---------- gestos sobre stickers y textos ----------
    function gestosItem(d, i) {
      const ptrs = new Map();
      let ini = null, ultimoToque = 0;
      d.addEventListener("pointerdown", (e) => {
        if (herramienta === "dibujar") return;
        e.stopPropagation(); d.setPointerCapture(e.pointerId);
        if (sel !== i) {
          sel = i;
          capaItems.querySelectorAll(".ed-item").forEach((n, j) => n.classList.toggle("sel", j === i));
          $('[data-a="borrar"]').hidden = false;
        }
        ptrs.set(e.pointerId, [e.clientX, e.clientY]);
        if (ptrs.size === 1) {
          const ahora = Date.now();
          if (ahora - ultimoToque < 320 && items[i].tipo === "texto") { editarTexto(i); return; }
          ultimoToque = ahora;
          guardar();
        }
        const it = items[i], pts = [...ptrs.values()];
        ini = { x: it.x, y: it.y, escala: it.escala, r: it.r, pts: pts.map((p) => [...p]) };
      });
      d.addEventListener("pointermove", (e) => {
        if (!ptrs.has(e.pointerId) || !ini) return;
        ptrs.set(e.pointerId, [e.clientX, e.clientY]);
        const it = items[i], pts = [...ptrs.values()];
        if (pts.length === 1 && ini.pts.length === 1) {
          it.x = Math.min(1, Math.max(0, ini.x + (pts[0][0] - ini.pts[0][0]) / W));
          it.y = Math.min(1, Math.max(0, ini.y + (pts[0][1] - ini.pts[0][1]) / H));
        } else if (pts.length >= 2 && ini.pts.length >= 2) {
          const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
          const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
          it.escala = Math.min(6, Math.max(0.25, ini.escala * dist(pts[0], pts[1]) / Math.max(10, dist(ini.pts[0], ini.pts[1]))));
          it.r = ini.r + ang(pts[0], pts[1]) - ang(ini.pts[0], ini.pts[1]);
        } else if (pts.length >= 2) {
          ini = { x: it.x, y: it.y, escala: it.escala, r: it.r, pts: pts.map((p) => [...p]) };
        }
        d.style.left = it.x * 100 + "%"; d.style.top = it.y * 100 + "%";
        d.style.transform = `translate(-50%,-50%) rotate(${it.r}deg)`;
        if (it.tipo === "texto") { d.style.fontSize = W * BASE_TXT * it.escala + "px"; d.style.webkitTextStroke = `${(W * BASE_TXT * it.escala * 0.09).toFixed(1)}px ${contorno(it.color)}`; }
        else if (it.tipo === "emoji") d.style.fontSize = W * BASE_EMO * it.escala + "px";
        else d.style.width = W * BASE_IMG * it.escala + "px";
      });
      const fin = (e) => { ptrs.delete(e.pointerId); if (!ptrs.size) ini = null; else { const it = items[i]; ini = { x: it.x, y: it.y, escala: it.escala, r: it.r, pts: [...ptrs.values()].map((p) => [...p]) }; } };
      d.addEventListener("pointerup", fin); d.addEventListener("pointercancel", fin);
    }
    escena.addEventListener("pointerdown", (e) => { if (e.target === cTrazo && herramienta !== "dibujar" && sel !== null) { sel = null; pintarItems(); } });

    // ---------- dibujar con el dedo ----------
    let trazoActual = null;
    cTrazo.addEventListener("pointerdown", (e) => {
      if (herramienta !== "dibujar") return;
      cTrazo.setPointerCapture(e.pointerId);
      guardar();
      const r = cTrazo.getBoundingClientRect();
      trazoActual = { color, size: grosor, puntos: [[(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]] };
      trazos.push(trazoActual); pintarTrazos();
    });
    cTrazo.addEventListener("pointermove", (e) => {
      if (!trazoActual) return;
      const r = cTrazo.getBoundingClientRect();
      trazoActual.puntos.push([(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]);
      pintarTrazos();
    });
    ["pointerup", "pointercancel"].forEach((ev) => cTrazo.addEventListener(ev, () => { trazoActual = null; }));

    // ---------- texto ----------
    function editarTexto(i) {
      const it = i !== undefined ? items[i] : null;
      let col = it ? it.color : "#FFFFFF";
      const m = h(`<div class="ed-modal"><textarea rows="3" placeholder="Escribí algo…" aria-label="Texto"></textarea>
        <div class="ed-colores">${COLORES.map((c) => `<button data-c="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join("")}</div>
        <button class="boton">Listo</button></div>`);
      const ta = m.querySelector("textarea");
      ta.value = it ? it.texto : "";
      const pintarCol = () => { ta.style.color = col; m.querySelectorAll("[data-c]").forEach((b) => b.classList.toggle("activo", b.dataset.c === col)); };
      m.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => { col = b.dataset.c; pintarCol(); });
      m.querySelector(".boton").onclick = () => {
        const t = ta.value.trim(); m.remove();
        if (!t) return;
        guardar();
        if (it) { it.texto = t; it.color = col; }
        else { items.push({ tipo: "texto", texto: t, color: col, x: 0.5, y: 0.5, escala: 1, r: 0 }); sel = items.length - 1; }
        pintarItems();
      };
      el.append(m); pintarCol(); setTimeout(() => ta.focus(), 50);
    }

    // ---------- recortar ----------
    function pintarRecorte() {
      recorte.hidden = herramienta !== "recortar";
      if (recorte.hidden || !recTmp) return;
      Object.assign(recorte.style, { left: recTmp.x * 100 + "%", top: recTmp.y * 100 + "%", width: recTmp.w * 100 + "%", height: recTmp.h * 100 + "%" });
    }
    function ajustarProporcion() {
      if (!proporcion) return;
      const rc = rotada();
      let w = recTmp.w, hh = (w * rc.width) / (proporcion * rc.height);
      if (hh > 1) { hh = 1; w = (hh * rc.height * proporcion) / rc.width; }
      const cx = recTmp.x + recTmp.w / 2, cy = recTmp.y + recTmp.h / 2;
      recTmp = { w, h: hh, x: Math.min(1 - w, Math.max(0, cx - w / 2)), y: Math.min(1 - hh, Math.max(0, cy - hh / 2)) };
    }
    (() => {
      let modo = null, p0 = null, r0 = null;
      recorte.addEventListener("pointerdown", (e) => {
        recorte.setPointerCapture(e.pointerId);
        modo = e.target.dataset.c || "mover"; p0 = [e.clientX, e.clientY]; r0 = { ...recTmp };
      });
      recorte.addEventListener("pointermove", (e) => {
        if (!modo) return;
        const dx = (e.clientX - p0[0]) / W, dy = (e.clientY - p0[1]) / H, min = 0.1;
        let r = { ...r0 };
        if (modo === "mover") { r.x = Math.min(1 - r.w, Math.max(0, r0.x + dx)); r.y = Math.min(1 - r.h, Math.max(0, r0.y + dy)); }
        else {
          if (modo.includes("l")) { r.x = Math.min(r0.x + r0.w - min, Math.max(0, r0.x + dx)); r.w = r0.x + r0.w - r.x; }
          if (modo.includes("r")) { r.w = Math.min(1 - r0.x, Math.max(min, r0.w + dx)); }
          if (modo.includes("t")) { r.y = Math.min(r0.y + r0.h - min, Math.max(0, r0.y + dy)); r.h = r0.y + r0.h - r.y; }
          if (modo.includes("b")) { r.h = Math.min(1 - r0.y, Math.max(min, r0.h + dy)); }
          if (proporcion) {
            const rc = rotada();
            r.h = Math.min(1, (r.w * rc.width) / (proporcion * rc.height));
            if (modo.includes("t")) r.y = Math.max(0, r0.y + r0.h - r.h);
            if (r.y + r.h > 1) r.y = 1 - r.h;
          }
        }
        recTmp = r; pintarRecorte();
      });
      ["pointerup", "pointercancel"].forEach((ev) => recorte.addEventListener(ev, () => { modo = null; }));
    })();
    function aplicarRecorte(n) {
      const o = rec;
      const mp = (x, y) => [(o.x + x * o.w - n.x) / n.w, (o.y + y * o.h - n.y) / n.h];
      trazos.forEach((t) => { t.puntos = t.puntos.map(([x, y]) => mp(x, y)); t.size = (t.size * o.w) / n.w; });
      items.forEach((it) => { [it.x, it.y] = mp(it.x, it.y); it.escala = (it.escala * o.w) / n.w; });
      rec = n;
    }
    function girar() {
      const rc = rotada(), RW = rc.width * rec.w, RH = rc.height * rec.h, f = RW / RH;
      rec = { x: 1 - (rec.y + rec.h), y: rec.x, w: rec.h, h: rec.w };
      if (recTmp) recTmp = { x: 1 - (recTmp.y + recTmp.h), y: recTmp.x, w: recTmp.h, h: recTmp.w };
      trazos.forEach((t) => { t.puntos = t.puntos.map(([x, y]) => [1 - y, x]); t.size *= f; });
      items.forEach((it) => { [it.x, it.y] = [1 - it.y, it.x]; it.r += 90; it.escala *= f; });
      rot = (rot + 1) % 4;
    }

    // ---------- paneles de cada herramienta ----------
    function elegirHerramienta(t) {
      if (herramienta === "recortar" && t !== "recortar") recTmp = null;
      herramienta = herramienta === t && t !== "texto" ? null : t;
      if (t === "texto") { herramienta = null; editarTexto(); }
      if (herramienta === "recortar") { guardar(); recTmp = { ...rec }; proporcion = 0; sel = null; }
      el.querySelectorAll("[data-t]").forEach((b) => b.classList.toggle("activo", b.dataset.t === herramienta));
      escena.classList.toggle("dibujando", herramienta === "dibujar");
      pintarPanel(); requestAnimationFrame(layout);
    }
    function pintarPanel() {
      panel.innerHTML = "";
      panel.className = "ed-panel" + (herramienta ? " abierto" : "") + (herramienta === "stickers" ? " alto" : "");
      if (herramienta === "dibujar") {
        const fila = h(`<div class="ed-fila"><div class="ed-colores">${COLORES.map((c) => `<button data-c="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join("")}</div>
          <div class="ed-grosores">${GROSORES.map((g, i) => `<button data-g="${g}" aria-label="Grosor ${i + 1}"><i style="width:${6 + i * 7}px;height:${6 + i * 7}px"></i></button>`).join("")}</div></div>`);
        const marcar = () => {
          fila.querySelectorAll("[data-c]").forEach((b) => b.classList.toggle("activo", b.dataset.c === color));
          fila.querySelectorAll("[data-g]").forEach((b) => b.classList.toggle("activo", Number(b.dataset.g) === grosor));
          fila.querySelectorAll("[data-g] i").forEach((i) => (i.style.background = color));
        };
        fila.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => { color = b.dataset.c; marcar(); });
        fila.querySelectorAll("[data-g]").forEach((b) => b.onclick = () => { grosor = Number(b.dataset.g); marcar(); });
        panel.append(fila); marcar();
      }
      if (herramienta === "filtros") {
        const fila = h(`<div class="ed-chips">${FILTROS.map((f) => `<button data-f="${f.id}">${f.n}</button>`).join("")}</div>`);
        const marcar = () => fila.querySelectorAll("[data-f]").forEach((b) => b.classList.toggle("activo", b.dataset.f === filtro));
        fila.querySelectorAll("[data-f]").forEach((b) => b.onclick = () => { guardar(); filtro = b.dataset.f; marcar(); pintarBase(); });
        panel.append(fila); marcar();
      }
      if (herramienta === "recortar") {
        const fila = h(`<div class="ed-chips">${PROPORCIONES.map((p, i) => `<button data-p="${i}">${p.n}</button>`).join("")}
          <button data-a="girar">↻ Girar</button><button data-a="listo" class="listo">Listo</button></div>`);
        const marcar = () => fila.querySelectorAll("[data-p]").forEach((b) => b.classList.toggle("activo", PROPORCIONES[b.dataset.p].r === proporcion));
        fila.querySelectorAll("[data-p]").forEach((b) => b.onclick = () => { proporcion = PROPORCIONES[b.dataset.p].r; ajustarProporcion(); marcar(); pintarRecorte(); });
        fila.querySelector('[data-a="girar"]').onclick = () => { girar(); ajustarProporcion(); layout(); };
        fila.querySelector('[data-a="listo"]').onclick = () => { aplicarRecorte(recTmp); elegirHerramienta("recortar"); };
        panel.append(fila); marcar();
      }
      if (herramienta === "stickers") {
        const cont = h(`<div><div class="tabs"><button data-s="pyr" class="activo">🐼🌹 Panda y Rosa</button><button data-s="emo">Emojis</button><button data-s="gif">GIFs</button></div><div class="ed-st"></div></div>`);
        const caja = cont.querySelector(".ed-st");
        const agregar = (it) => { guardar(); items.push({ x: 0.5, y: 0.5, escala: 1, r: 0, ...it }); sel = items.length - 1; elegirHerramienta("stickers"); };
        const mostrar = async (s) => {
          cont.querySelectorAll("[data-s]").forEach((b) => b.classList.toggle("activo", b.dataset.s === s));
          caja.innerHTML = ""; caja.className = "ed-st" + (s === "gif" ? "" : " grilla-st");
          if (s === "pyr") {
            const packs = await paquetes();
            const actual = packActual || packs[0]?.id || "garabato";
            const chips = h(`<div class="pack-chips">${packs.map((p) => `<button data-p="${esc(p.id)}" class="${p.id === actual ? "activo" : ""}">${esc(p.n)}</button>`).join("")}</div>`);
            chips.querySelectorAll("[data-p]").forEach((x) => x.onclick = () => { packActual = x.dataset.p; mostrar("pyr"); });
            caja.append(chips);
            (await paquete(actual)).forEach((st) => {
              const bt = h(`<button aria-label="${esc(st.t)}"><img src="stickers/${actual}/${st.id}.webp" alt=""></button>`);
              bt.onclick = () => agregar({ tipo: "img", src: `stickers/${actual}/${st.id}.webp` });
              caja.append(bt);
            });
          }
          if (s === "emo") EMOJIS.forEach((e) => { const b = h(`<button>${e}</button>`); b.onclick = () => agregar({ tipo: "emoji", texto: e }); caja.append(b); });
          if (s === "gif") panelGiphy(caja, (g) => agregar({ tipo: "gif", src: g.url, ar: g.w / g.h }), h, esc);
        };
        cont.querySelectorAll("[data-s]").forEach((b) => b.onclick = () => mostrar(b.dataset.s));
        panel.append(cont); mostrar("pyr");
      }
    }

    // ---------- exportar ----------
    async function exportar() {
      const normal = await dibujarFinal(1600, 0.85);
      const rc = rotada();
      const lado = Math.max(rc.width * rec.w, rc.height * rec.h);
      // si la foto tiene bastante más detalle, se guarda también una versión grande para el zoom
      if (lado > 1600 * 1.2) {
        try { const g = await dibujarFinal(4096, 0.9); normal.hd = { blob: g.blob, w: g.w, h: g.h }; } catch (_) {}
      }
      return normal;
    }
    async function dibujarFinal(max, calidad) {
      const rc = rotada();
      const pw = rc.width * rec.w, ph = rc.height * rec.h;
      const k = Math.min(1, max / Math.max(pw, ph));
      const OW = Math.round(pw * k), OH = Math.round(ph * k);
      const c = document.createElement("canvas"); c.width = OW; c.height = OH;
      const x = c.getContext("2d");
      x.filter = FILTROS.find((f) => f.id === filtro).f;
      x.drawImage(rc, rec.x * rc.width, rec.y * rc.height, pw, ph, 0, 0, OW, OH);
      x.filter = "none";
      trazos.forEach((t) => dibujarTrazo(x, t, OW, OH));
      try { await Promise.all([document.fonts.load(`700 40px "Gaegu ABC"`), document.fonts.load(`700 40px Mali`, "ñá")]); } catch (_) {}
      const capas = [];
      for (const it of items) {
        if (it.tipo === "gif") { capas.push({ src: it.src, x: +it.x.toFixed(4), y: +it.y.toFixed(4), w: +(BASE_IMG * it.escala).toFixed(4), r: Math.round(it.r) }); continue; }
        x.save(); x.translate(it.x * OW, it.y * OH); x.rotate((it.r * Math.PI) / 180);
        if (it.tipo === "texto") {
          const fs = OW * BASE_TXT * it.escala;
          x.font = `700 ${fs}px ${FUENTE}`; x.textAlign = "center"; x.textBaseline = "middle";
          x.lineJoin = "round"; x.lineWidth = fs * 0.18; x.strokeStyle = contorno(it.color); x.fillStyle = it.color;
          const lineas = it.texto.split("\n"), lh = fs * 1.05;
          lineas.forEach((l, i) => { const yy = (i - (lineas.length - 1) / 2) * lh; x.strokeText(l, 0, yy); x.fillText(l, 0, yy); });
        } else if (it.tipo === "emoji") {
          const fs = OW * BASE_EMO * it.escala;
          x.font = `${fs}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(it.texto, 0, 0);
        } else {
          try { const im = await cargarImg(it.src); const w = OW * BASE_IMG * it.escala, hh = (w * im.naturalHeight) / im.naturalWidth; x.drawImage(im, -w / 2, -hh / 2, w, hh); } catch (_) {}
        }
        x.restore();
      }
      const blob = await new Promise((r) => c.toBlob(r, "image/webp", calidad));
      return { blob, w: OW, h: OH, capas };
    }

    // ---------- botones ----------
    const cerrar = (valor) => { removeEventListener("resize", layout); el.remove(); resolver(valor); };
    $('[data-a="cerrar"]').onclick = () => cerrar(null);
    $('[data-a="deshacer"]').onclick = () => {
      const s = historial.pop(); if (!s) return;
      ({ rot, rec, filtro, trazos, items } = JSON.parse(s));
      sel = null; if (herramienta === "recortar") recTmp = { ...rec };
      pintarPanel(); layout();
    };
    $('[data-a="borrar"]').onclick = () => { if (sel === null) return; guardar(); items.splice(sel, 1); sel = null; pintarItems(); };
    el.querySelectorAll("[data-t]").forEach((b) => b.onclick = () => elegirHerramienta(b.dataset.t));
    $(".ed-enviar").onclick = async (e) => {
      e.currentTarget.disabled = true;
      if (herramienta === "recortar") aplicarRecorte(recTmp);
      cerrar(await exportar());
    };
    addEventListener("resize", layout);
    requestAnimationFrame(layout);
  });
}
