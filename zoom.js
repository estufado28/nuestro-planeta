// Zoom de fotos: pellizcar, doble toque, arrastrar con inercia y rueda del mouse.
// La foto con zoom se dibuja con la placa gráfica (WebGL2) en cada cuadro:
// al alejar usa mipmaps (sin serruchos) y al acercar un filtro bicúbico Catmull-Rom (bordes nítidos),
// así se ve bien también mientras se mueven los dedos. Si hay versión HD, se carga al empezar a acercar.
const MAX = 10;

const VS = `#version 300 es
in vec2 p; out vec2 uv; uniform vec4 r; // r = x0,y0,x1,y1 en clip space
void main(){ vec2 q = mix(r.xy, r.zw, p); gl_Position = vec4(q, 0., 1.); uv = vec2(p.x, 1. - p.y); }`;
const FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 tam; uniform float mag;
vec4 bicubica(vec2 c){ // Catmull-Rom con 9 lecturas bilineales
  vec2 pos = c * tam - .5, f = fract(pos), b = floor(pos) + .5;
  vec2 w0 = f*(-.5+f*(1.-.5*f)), w1 = 1.+f*f*(-2.5+1.5*f), w2 = f*(.5+f*(2.-1.5*f)), w3 = f*f*(-.5+.5*f);
  vec2 w12 = w1 + w2, o12 = w2 / w12;
  vec2 t0 = (b - 1.) / tam, t3 = (b + 2.) / tam, t12 = (b + o12) / tam;
  vec4 s = vec4(0.);
  s += textureLod(t, vec2(t0.x, t0.y), 0.) * w0.x * w0.y;  s += textureLod(t, vec2(t12.x, t0.y), 0.) * w12.x * w0.y;  s += textureLod(t, vec2(t3.x, t0.y), 0.) * w3.x * w0.y;
  s += textureLod(t, vec2(t0.x, t12.y), 0.) * w0.x * w12.y; s += textureLod(t, vec2(t12.x, t12.y), 0.) * w12.x * w12.y; s += textureLod(t, vec2(t3.x, t12.y), 0.) * w3.x * w12.y;
  s += textureLod(t, vec2(t0.x, t3.y), 0.) * w0.x * w3.y;  s += textureLod(t, vec2(t12.x, t3.y), 0.) * w12.x * w3.y;  s += textureLod(t, vec2(t3.x, t3.y), 0.) * w3.x * w3.y;
  return clamp(s, 0., 1.);
}
void main(){ o = mag > 1. ? bicubica(uv) : texture(t, uv); }`;

function crearGL(lienzo) {
  const gl = lienzo.getContext("webgl2", { premultipliedAlpha: false, antialias: false, alpha: true });
  if (!gl) return null;
  const sh = (tipo, src) => { const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  const u = { r: gl.getUniformLocation(pr, "r"), tam: gl.getUniformLocation(pr, "tam"), mag: gl.getUniformLocation(pr, "mag") };
  let w = 0, h = 0, fuente = null;
  return {
    subir(img) {
      if (fuente === img.src && w) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      w = img.naturalWidth; h = img.naturalHeight; fuente = img.src;
    },
    dibujar(rect, dpr) {
      const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
      if (lienzo.width !== W || lienzo.height !== H) { lienzo.width = W; lienzo.height = H; }
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      const cx = (x) => (x / innerWidth) * 2 - 1, cy = (y) => 1 - (y / innerHeight) * 2;
      gl.uniform4f(u.r, cx(rect.x), cy(rect.y + rect.h), cx(rect.x + rect.w), cy(rect.y));
      gl.uniform2f(u.tam, w, h);
      gl.uniform1f(u.mag, (rect.w * dpr) / w); // >1: cada píxel de la foto ocupa más de un píxel de pantalla
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    soltar() { gl.deleteTexture(tex); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}

export function activarZoom(visor, marco, img, { pedirHD, conCapas = false } = {}) {
  let s = 1, tx = 0, ty = 0;
  const ptrs = new Map();
  let ini = null, ultimoToque = 0, movio = false, gestoMulti = false, fueGesto = false, hdPedida = false;
  let vel = { x: 0, y: 0 }, ultMov = null, inercia = 0, anim = 0;
  const dpr = () => Math.min(devicePixelRatio || 1, 3);

  let lienzo = document.createElement("canvas");
  lienzo.className = "v-nitido";
  visor.append(lienzo);
  let gl = null, g2d = null;
  try { gl = crearGL(lienzo); } catch (_) { gl = null; }
  const pasarA2D = () => {
    gl?.soltar(); gl = null;
    const nuevo = document.createElement("canvas"); nuevo.className = "v-nitido"; lienzo.replaceWith(nuevo); lienzo = nuevo;
    g2d = lienzo.getContext("2d");
  };
  if (!gl) pasarA2D();
  // copia de la foto con permiso CORS para subirla a la placa gráfica (la que se ve no se toca)
  let fuente = null;
  const cargarFuente = (u) => new Promise((ok) => {
    const im = new Image(); im.crossOrigin = "anonymous"; im.decoding = "async";
    im.onload = () => { fuente = im; ok(true); }; im.onerror = () => ok(false); im.src = u;
  });
  if (gl) cargarFuente(img.src).then((bien) => { if (!bien) pasarA2D(); repintar(); });

  let b0 = null; // caja de la foto sin zoom
  const base = () => { const r = marco.getBoundingClientRect(); return { w: r.width / s, h: r.height / s, x: r.left - tx, y: r.top - ty }; };
  const limitar = () => {
    if (s === 1) { tx = 0; ty = 0; return; }
    const a = marco.parentElement.getBoundingClientRect(), w = b0.w * s, h = b0.h * s;
    if (w <= a.width) tx = a.left + (a.width - w) / 2 - b0.x;
    else tx = Math.min(a.left - b0.x, Math.max(a.right - w - b0.x, tx));
    if (h <= a.height) ty = a.top + (a.height - h) / 2 - b0.y;
    else ty = Math.min(a.top - b0.y, Math.max(a.bottom - h - b0.y, ty));
  };

  // ---------- dibujo ----------
  let pedido = 0;
  function dibujar() {
    pedido = 0;
    const activo = s > 1.01 && img.naturalWidth && !conCapas && b0;
    if (!activo) { lienzo.style.opacity = "0"; img.style.opacity = ""; return; }
    const rect = { x: b0.x + tx, y: b0.y + ty, w: b0.w * s, h: b0.h * s };
    try {
      if (gl) { if (!fuente) { lienzo.style.opacity = "0"; img.style.opacity = ""; return; } gl.subir(fuente); gl.dibujar(rect, dpr()); }
      else {
        const d = dpr(), W = Math.round(innerWidth * d), H = Math.round(innerHeight * d);
        if (lienzo.width !== W || lienzo.height !== H) { lienzo.width = W; lienzo.height = H; }
        g2d.clearRect(0, 0, W, H); g2d.imageSmoothingQuality = "high";
        g2d.drawImage(img, rect.x * d, rect.y * d, rect.w * d, rect.h * d);
      }
    } catch (_) { if (gl) { pasarA2D(); return dibujar(); } lienzo.style.opacity = "0"; img.style.opacity = ""; return; }
    lienzo.style.opacity = "1"; img.style.opacity = "0";
  }
  const repintar = () => { if (!pedido) pedido = requestAnimationFrame(dibujar); };
  const ponerTransform = () => { marco.style.transform = s <= 1.0001 ? "" : `translate(${tx}px,${ty}px) scale(${s})`; visor.classList.toggle("con-zoom", s > 1.01); };

  let previo = { s: 1, tx: 0, ty: 0 };
  const guardar = () => { previo = { s, tx, ty }; };
  const aplicar = (animar) => {
    cancelAnimationFrame(anim);
    if (!animar) { ponerTransform(); repintar(); guardar(); return; }
    // animación suave (doble toque o volver), dibujada cuadro a cuadro
    const de = { ...previo }, a = { s, tx, ty }, t0 = performance.now(), dur = 280;
    const paso = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      s = de.s + (a.s - de.s) * e; tx = de.tx + (a.tx - de.tx) * e; ty = de.ty + (a.ty - de.ty) * e;
      ponerTransform(); dibujar();
      if (k < 1) anim = requestAnimationFrame(paso); else { s = a.s; tx = a.tx; ty = a.ty; ponerTransform(); dibujar(); guardar(); }
    };
    anim = requestAnimationFrame(paso);
  };
  const zoomEn = (nuevo, cx, cy) => {
    if (!b0) b0 = base();
    nuevo = Math.min(MAX, Math.max(1, nuevo));
    const px = (cx - b0.x - tx) / s, py = (cy - b0.y - ty) / s;
    s = nuevo; tx = cx - b0.x - px * s; ty = cy - b0.y - py * s;
    limitar();
  };
  const cargarHD = () => {
    if (hdPedida || !pedirHD) return;
    hdPedida = true;
    pedirHD().then((u) => {
      if (!u) return;
      const nueva = new Image(); nueva.crossOrigin = "anonymous"; nueva.decoding = "async"; nueva.src = u;
      nueva.decode().then(() => { if (gl) fuente = nueva; img.src = u; repintar(); setTimeout(repintar, 60); }).catch(() => {
        // sin permiso CORS: igual se muestra la HD, dibujada con el lienzo común
        const im2 = new Image(); im2.onload = () => { if (gl) pasarA2D(); img.src = u; repintar(); }; im2.src = u;
      });
    });
  };

  // ---------- gestos ----------
  const cont = marco.parentElement;
  cont.style.touchAction = "none";
  cont.addEventListener("pointerdown", (e) => {
    cont.setPointerCapture?.(e.pointerId);
    cancelAnimationFrame(inercia); cancelAnimationFrame(anim); guardar();
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!b0) b0 = base();
    movio = false;
    if (ptrs.size === 2) {
      gestoMulti = true; cargarHD();
      const [a, c] = [...ptrs.values()];
      ini = { d: Math.hypot(a.x - c.x, a.y - c.y), s, cx: (a.x + c.x) / 2, cy: (a.y + c.y) / 2, tx, ty };
    } else if (ptrs.size === 1) {
      ini = { x: e.clientX, y: e.clientY, tx, ty }; vel = { x: 0, y: 0 }; ultMov = { x: e.clientX, y: e.clientY, t: performance.now() };
    }
  });
  cont.addEventListener("pointermove", (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2 && ini?.d) {
      const [a, c] = [...ptrs.values()];
      const d = Math.hypot(a.x - c.x, a.y - c.y), cx = (a.x + c.x) / 2, cy = (a.y + c.y) / 2;
      s = ini.s; tx = ini.tx; ty = ini.ty;
      zoomEn(ini.s * d / ini.d, ini.cx, ini.cy);
      tx += cx - ini.cx; ty += cy - ini.cy; limitar();
      movio = true; aplicar(false);
    } else if (ptrs.size === 1 && ini && s > 1) {
      const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) movio = true;
      const t = performance.now(), dt = Math.max(1, t - ultMov.t);
      vel = { x: .8 * (e.clientX - ultMov.x) / dt + .2 * vel.x, y: .8 * (e.clientY - ultMov.y) / dt + .2 * vel.y };
      ultMov = { x: e.clientX, y: e.clientY, t };
      tx = ini.tx + dx; ty = ini.ty + dy; limitar(); aplicar(false);
    }
  });
  const soltar = (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (ptrs.size === 1) { const [p] = [...ptrs.values()]; ini = { x: p.x, y: p.y, tx, ty }; ultMov = { ...p, t: performance.now() }; vel = { x: 0, y: 0 }; return; }
    if (ptrs.size) return;
    fueGesto = movio || gestoMulti;
    const ahora = performance.now();
    if (!movio && !gestoMulti && ahora - ultimoToque < 300) {
      guardar();
      if (s > 1.05) { s = 1; tx = 0; ty = 0; } else { cargarHD(); zoomEn(3, e.clientX, e.clientY); }
      aplicar(true); ultimoToque = 0; fueGesto = true;
      return;
    }
    if (!movio && !gestoMulti) ultimoToque = ahora;
    gestoMulti = false;
    if (s > 1 && s < 1.03) { guardar(); s = 1; tx = 0; ty = 0; aplicar(true); return; }
    // inercia al soltar un arrastre rápido
    if (movio && s > 1 && performance.now() - (ultMov?.t || 0) < 80 && Math.hypot(vel.x, vel.y) > .25) {
      let vx = vel.x * 16, vy = vel.y * 16;
      const paso = () => {
        tx += vx; ty += vy; vx *= .92; vy *= .92;
        const antes = { tx, ty }; limitar();
        if (antes.tx !== tx) vx = 0;
        if (antes.ty !== ty) vy = 0;
        ponerTransform(); dibujar(); guardar();
        if (Math.hypot(vx, vy) > .3) inercia = requestAnimationFrame(paso);
      };
      inercia = requestAnimationFrame(paso);
    }
  };
  cont.addEventListener("pointerup", soltar);
  cont.addEventListener("pointercancel", soltar);
  cont.addEventListener("wheel", (e) => {
    e.preventDefault(); cargarHD();
    zoomEn(s * Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY); aplicar(false);
  }, { passive: false });
  const alRedimensionar = () => { b0 = null; s = 1; tx = ty = 0; aplicar(false); };
  addEventListener("resize", alRedimensionar);

  return {
    conZoom: () => s > 1.01,
    huboGesto: () => fueGesto || s > 1.01,
    destruir: () => { removeEventListener("resize", alRedimensionar); cancelAnimationFrame(inercia); cancelAnimationFrame(anim); cancelAnimationFrame(pedido); gl?.soltar(); lienzo.remove(); },
  };
}
