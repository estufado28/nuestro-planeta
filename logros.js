// Rachas y logros, calculados con la función estadisticas() de la base
const TZ = "America/Argentina/Buenos_Aires";
const hoyClave = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
const diasEntre = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

export function calcular(est) {
  const dias = est?.dias || [];
  const juntos = new Set(dias.filter((d) => d.autores >= 2).map((d) => d.dia));
  const hoy = hoyClave(), ayer = hoyClave(new Date(Date.now() - 864e5));
  // racha actual: días seguidos en que hablaron los dos (cuenta si hoy o ayer hablaron)
  let racha = 0;
  let cursor = juntos.has(hoy) ? hoy : juntos.has(ayer) ? ayer : null;
  while (cursor && juntos.has(cursor)) {
    racha++;
    const d = new Date(cursor + "T12:00:00"); d.setDate(d.getDate() - 1);
    cursor = d.toISOString().slice(0, 10);
  }
  // mejor racha
  let mejor = 0, actual = 0, prev = null;
  [...juntos].sort().forEach((d) => { actual = prev && diasEntre(prev, d) === 1 ? actual + 1 : 1; mejor = Math.max(mejor, actual); prev = d; });
  const desde = est?.primero ? diasEntre(hoyClave(new Date(est.primero)), hoy) : 0;
  const t = est?.tipos || {};
  const v = { total: est?.total || 0, desde, racha, mejor, audio: t.audio || 0, foto: t.foto || 0, sticker: t.sticker || 0, video: t.video || 0, diasHablados: juntos.size };
  return { ...v, logros: LOGROS.map((l) => ({ ...l, valor: Math.min(v[l.campo], l.meta), ok: v[l.campo] >= l.meta })) };
}

export const LOGROS = [
  { id: "primer", e: "🌱", t: "Nace nuestro planeta", d: "El primer mensaje", campo: "total", meta: 1 },
  { id: "d7", e: "📅", t: "Una semana", d: "7 días desde el primer mensaje", campo: "desde", meta: 7 },
  { id: "d30", e: "🌙", t: "Un mes juntos acá", d: "30 días desde el primer mensaje", campo: "desde", meta: 30 },
  { id: "d100", e: "🌹", t: "100 días", d: "100 días desde el primer mensaje", campo: "desde", meta: 100 },
  { id: "d365", e: "🪐", t: "Una vuelta al sol", d: "Un año desde el primer mensaje", campo: "desde", meta: 365 },
  { id: "r3", e: "🔥", t: "Racha de 3", d: "3 días seguidos hablando los dos", campo: "mejor", meta: 3 },
  { id: "r7", e: "⚡", t: "Semana perfecta", d: "7 días seguidos hablando", campo: "mejor", meta: 7 },
  { id: "r30", e: "💫", t: "Inseparables", d: "30 días seguidos hablando", campo: "mejor", meta: 30 },
  { id: "r100", e: "👑", t: "Leyenda", d: "100 días seguidos hablando", campo: "mejor", meta: 100 },
  { id: "m100", e: "💬", t: "Charlatanes", d: "100 mensajes", campo: "total", meta: 100 },
  { id: "m1k", e: "📚", t: "Mil palabras", d: "1.000 mensajes", campo: "total", meta: 1000 },
  { id: "m10k", e: "🏰", t: "Un castillo de mensajes", d: "10.000 mensajes", campo: "total", meta: 10000 },
  { id: "a1", e: "🎤", t: "Primera voz", d: "El primer audio", campo: "audio", meta: 1 },
  { id: "a50", e: "🎙️", t: "Radio de dos", d: "50 audios", campo: "audio", meta: 50 },
  { id: "f1", e: "📸", t: "Primera foto", d: "La primera foto", campo: "foto", meta: 1 },
  { id: "f100", e: "🖼️", t: "Álbum de recuerdos", d: "100 fotos", campo: "foto", meta: 100 },
  { id: "s1", e: "✨", t: "Pegatina", d: "El primer sticker", campo: "sticker", meta: 1 },
  { id: "v1", e: "🎬", t: "En movimiento", d: "El primer video", campo: "video", meta: 1 },
];

// Devuelve los logros recién desbloqueados (no vistos antes en este celu)
export function nuevos(res, usuario) {
  const k = `np-logros-${usuario}`;
  let vistos;
  try { vistos = JSON.parse(localStorage.getItem(k) || "null"); } catch (_) { vistos = null; }
  const ok = res.logros.filter((l) => l.ok).map((l) => l.id);
  localStorage.setItem(k, JSON.stringify(ok));
  if (vistos === null) return []; // primera vez: no festejar todo junto
  return res.logros.filter((l) => l.ok && !vistos.includes(l.id));
}
