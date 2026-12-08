// Signos y horóscopo diario (frases propias, cambian cada día)
export const SIGNOS = [
  { n: "Capricornio", e: "♑", desde: [12, 22] }, { n: "Acuario", e: "♒", desde: [1, 20] },
  { n: "Piscis", e: "♓", desde: [2, 19] }, { n: "Aries", e: "♈", desde: [3, 21] },
  { n: "Tauro", e: "♉", desde: [4, 20] }, { n: "Géminis", e: "♊", desde: [5, 21] },
  { n: "Cáncer", e: "♋", desde: [6, 21] }, { n: "Leo", e: "♌", desde: [7, 23] },
  { n: "Virgo", e: "♍", desde: [8, 23] }, { n: "Libra", e: "♎", desde: [9, 23] },
  { n: "Escorpio", e: "♏", desde: [10, 23] }, { n: "Sagitario", e: "♐", desde: [11, 22] },
];
export function signoDe(fechaISO) {
  if (!fechaISO) return null;
  const [, m, d] = fechaISO.split("-").map(Number);
  let s = SIGNOS[0];
  for (const x of SIGNOS.slice(1)) if (m > x.desde[0] || (m === x.desde[0] && d >= x.desde[1])) s = x;
  if (m === 12 && d >= 22) s = SIGNOS[0];
  return s;
}
const AMOR = [
  "Una palabra linda a tiempo vale más que mil planes. Hoy decila.",
  "Alguien piensa en vos más de lo que te imaginás.",
  "Hoy el corazón pide abrazos largos y charlas sin apuro.",
  "Un recuerdo compartido te va a sacar una sonrisa sin aviso.",
  "La paciencia es tu superpoder en el amor esta jornada.",
  "Mandá esa foto que te dio ternura: va a alegrar un día.",
  "Lo simple se vuelve especial cuando se hace de a dos.",
  "Escuchar con atención hoy vale como un regalo.",
  "Hay una sorpresa chiquita esperándote cerca.",
  "Tu rosa (o tu principito) necesita que la riegues un poquito más hoy.",
  "Un audio con tu voz puede cambiarle el día a alguien.",
  "Las estrellas dicen: menos orgullo, más mimos.",
];
const DIA = [
  "Buen día para ordenar ideas y animarte a algo nuevo.",
  "La energía viene tranquila: aprovechá para descansar.",
  "Un pequeño logro hoy te va a dar impulso para la semana.",
  "Cuidado con apurarte: lo bueno se cocina lento.",
  "Tu creatividad está encendida, dejala salir.",
  "Un cambio de planes puede terminar siendo lo mejor.",
  "Hoy conviene decir que no a lo que te quita paz.",
  "Una charla inesperada te deja pensando (para bien).",
  "Tomá agua, salí a tomar aire y mirá el cielo un rato.",
  "Ideal para terminar algo que tenías pendiente.",
];
const NUMEROS = [3, 7, 9, 11, 14, 21, 22, 27, 30, 33];
const COLORES = ["rosa", "dorado", "azul noche", "verde", "violeta", "rojo", "blanco", "turquesa"];

function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function horoscopoHoy(signo) {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const h = hash(hoy + signo.n);
  return {
    amor: AMOR[h % AMOR.length],
    dia: DIA[(h >>> 4) % DIA.length],
    numero: NUMEROS[(h >>> 8) % NUMEROS.length],
    color: COLORES[(h >>> 12) % COLORES.length],
  };
}
