// Zoom de fotos: pellizcar, doble toque y arrastrar. Mientras más zoom, se carga la versión HD
// y, al soltar, la parte visible se vuelve a dibujar nítida a la resolución de la pantalla.
const MAX = 10;

export function activarZoom(visor, marco, img, { pedirHD, conCapas = false } = {}) {
  let s = 1, tx = 0, ty = 0;
  const ptrs = new Map();
  let ini = null, ultimoToque = 0, movio = false, gestoMulti = false, timerNitido = 0, hdPedida = false, fueGesto = false;
  const lienzo = document.createElement("canvas");
  lienzo.className = "v-nitido";
  visor.append(lienzo);

  const base = () => { const r = marco.getBoundingClientRect(); return { w: r.width / s, h: r.height / s, x: r.left - tx, y: r.top - ty }; };
  let b0 = null; // caja del marco sin zoom
  const limitar = () => {
    if (s === 1) { tx = 0; ty = 0; return; }
    const a = marco.parentElement.getBoundingClientRect(), w = b0.w * s, h = b0.h * s;
    // la foto no se puede alejar de los bordes de la zona: siempre la cubre o queda centrada
    if (w <= a.width) tx = a.left + (a.width - w) / 2 - b0.x;
    else tx = Math.min(a.left - b0.x, Math.max(a.right - w - b0.x, tx));
    if (h <= a.height) ty = a.top + (a.height - h) / 2 - b0.y;
    else ty = Math.min(a.top - b0.y, Math.max(a.bottom - h - b0.y, ty));
  };
  const aplicar = (animar) => {
    marco.style.transition = animar ? "transform .28s cubic-bezier(.2,.8,.2,1)" : "none";
    marco.style.transform = s === 1 ? "" : `translate(${tx}px,${ty}px) scale(${s})`;
    visor.classList.toggle("con-zoom", s > 1.01);
  };
  const zoomEn = (nuevo, cx, cy) => {
    if (!b0) b0 = base();
    nuevo = Math.min(MAX, Math.max(1, nuevo));
    // mantener quieto el punto (cx, cy) de la pantalla
    const px = (cx - b0.x - tx) / s, py = (cy - b0.y - ty) / s;
    s = nuevo; tx = cx - b0.x - px * s; ty = cy - b0.y - py * s;
    limitar();
  };

  // ---------- nitidez ----------
  const ocultarNitido = () => { lienzo.style.opacity = "0"; clearTimeout(timerNitido); marco.style.willChange = "transform"; };
  const programarNitido = () => {
    clearTimeout(timerNitido);
    timerNitido = setTimeout(() => {
      marco.style.willChange = "auto"; // que el navegador vuelva a rasterizar a la escala final
      if (s > 1.4 && !hdPedida && pedirHD) {
        hdPedida = true;
        pedirHD().then((u) => {
          if (!u) return;
          const nueva = new Image(); nueva.decoding = "async"; nueva.src = u;
          nueva.decode().then(() => { img.src = u; dibujarNitido(); }).catch(() => {});
        });
      }
      dibujarNitido();
    }, 140);
  };
  function dibujarNitido() {
    if (s <= 1.05 || conCapas || !img.naturalWidth) { lienzo.style.opacity = "0"; return; }
    const r = img.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 3);
    const vx0 = Math.max(0, r.left), vy0 = Math.max(0, r.top), vx1 = Math.min(innerWidth, r.right), vy1 = Math.min(innerHeight, r.bottom);
    if (vx1 <= vx0 || vy1 <= vy0) return;
    const kx = img.naturalWidth / r.width, ky = img.naturalHeight / r.height;
    lienzo.width = Math.round(innerWidth * dpr); lienzo.height = Math.round(innerHeight * dpr);
    const g = lienzo.getContext("2d");
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    g.drawImage(img, (vx0 - r.left) * kx, (vy0 - r.top) * ky, (vx1 - vx0) * kx, (vy1 - vy0) * ky, vx0 * dpr, vy0 * dpr, (vx1 - vx0) * dpr, (vy1 - vy0) * dpr);
    lienzo.style.opacity = "1";
  }

  // ---------- gestos ----------
  const cont = marco.parentElement;
  cont.style.touchAction = "none";
  cont.addEventListener("pointerdown", (e) => {
    cont.setPointerCapture?.(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!b0) b0 = base();
    movio = false;
    if (ptrs.size === 2) {
      gestoMulti = true;
      const [a, c] = [...ptrs.values()];
      ini = { d: Math.hypot(a.x - c.x, a.y - c.y), s, cx: (a.x + c.x) / 2, cy: (a.y + c.y) / 2, tx, ty };
      ocultarNitido();
    } else if (ptrs.size === 1) {
      ini = { x: e.clientX, y: e.clientY, tx, ty };
      if (s > 1) ocultarNitido();
    }
  });
  cont.addEventListener("pointermove", (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2 && ini?.d) {
      const [a, c] = [...ptrs.values()];
      const d = Math.hypot(a.x - c.x, a.y - c.y), cx = (a.x + c.x) / 2, cy = (a.y + c.y) / 2;
      // zoom alrededor del centro inicial, y además arrastre del centro
      s = ini.s; tx = ini.tx; ty = ini.ty;
      zoomEn(ini.s * d / ini.d, ini.cx, ini.cy);
      tx += cx - ini.cx; ty += cy - ini.cy; limitar();
      movio = true; aplicar(false);
    } else if (ptrs.size === 1 && ini && s > 1) {
      const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) movio = true;
      tx = ini.tx + dx; ty = ini.ty + dy; limitar(); aplicar(false);
    }
  });
  const soltar = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (ptrs.size === 1) { const [p] = [...ptrs.values()]; ini = { x: p.x, y: p.y, tx, ty }; return; }
    if (ptrs.size) return;
    fueGesto = movio || gestoMulti;
    // doble toque: acercar 3x donde tocó, o volver
    const ahora = performance.now();
    if (!movio && !gestoMulti && ahora - ultimoToque < 300) {
      if (s > 1.05) { s = 1; tx = 0; ty = 0; } else zoomEn(3, e.clientX, e.clientY);
      aplicar(true); ultimoToque = 0; fueGesto = true;
      ocultarNitido(); setTimeout(programarNitido, 300);
      return;
    }
    if (!movio && !gestoMulti) ultimoToque = ahora;
    if (s < 1.03) { s = 1; tx = 0; ty = 0; aplicar(true); }
    gestoMulti = false;
    programarNitido();
  };
  cont.addEventListener("pointerup", soltar);
  cont.addEventListener("pointercancel", soltar);
  cont.addEventListener("wheel", (e) => {
    e.preventDefault(); ocultarNitido();
    zoomEn(s * Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY); aplicar(false); programarNitido();
  }, { passive: false });
  addEventListener("resize", () => { b0 = null; s = 1; tx = ty = 0; aplicar(false); lienzo.style.opacity = "0"; }, { once: true });

  return {
    conZoom: () => s > 1.01,
    huboGesto: () => fueGesto || s > 1.01,
    destruir: () => { lienzo.remove(); clearTimeout(timerNitido); },
  };
}
