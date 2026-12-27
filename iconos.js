// Íconos propios de la app (dibujados en el estilo de la panda y la rosa)
export const ico = (n) => `<img class="ico" src="icons/ui/${n}.webp" alt="" draggable="false">`;
const MAPA = {
  "📺": "tele", "🎮": "juegos", "🎵": "musica", "🎲": "dados", "🎟️": "vale", "🖍️": "dibujo", "⭐": "destacados", "🌌": "cielo", "💌": "capsula", "⏳": "cuenta",
  "📝": "listas", "📊": "encuesta", "💭": "pregunta", "🎁": "regalo", "📷": "camara", "🔔": "campana", "🧪": "campana", "🎨": "tema", "📖": "manual", "🎬": "movimiento",
  "🚪": "salir", "🖼️": "galeria", "✨": "horoscopo", "🔎": "buscar", "📎": "clip", "🎤": "microfono",
};
const DONDE = "h3, .opciones button, .manual h4, .boton, .g-link, .tl-acciones button, .ln-botones button";
// cambia el emoji del principio de títulos y botones por su ícono
export function vestir(raiz) {
  if (!raiz?.querySelectorAll) return;
  const l = [...raiz.querySelectorAll(DONDE)]; if (raiz.matches?.(DONDE)) l.push(raiz);
  for (const n of l) {
    const t = n.firstChild; if (t?.nodeType !== 3) continue;
    const m = t.data.match(/^\s*(\p{Extended_Pictographic}\uFE0F?)\s*/u), i = m && (MAPA[m[1]] || MAPA[m[1].replace("\uFE0F", "")] || MAPA[m[1] + "\uFE0F"]);
    if (!i) continue;
    t.data = t.data.slice(m[0].length);
    n.insertAdjacentHTML("afterbegin", ico(i)); n.classList.add("con-ico");
  }
}
export function vestirSolo() {
  vestir(document.body);
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && vestir(n)))).observe(document.body, { childList: true, subtree: true });
}
