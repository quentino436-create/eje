// Medida de simetría facial. Cálculo puro: ni red, ni DOM, ni almacenamiento.
//
// Idea: se refleja la cara como en un espejo, se coloca el reflejo encima del
// original con el giro que mejor encaja y se mide lo que no coincide. Como el
// encaje es en 3D, girar o inclinar un poco la cabeza no cuenta como asimetría.
//
// "Derecha" e "izquierda" son siempre las de la persona, no las de la foto.

// [punto derecho, punto izquierdo] de la malla de MediaPipe (478 puntos).
export const PARES = {
  cejas: [[70, 300], [63, 293], [105, 334], [66, 296], [107, 336], [46, 276], [53, 283], [52, 282], [65, 295], [55, 285]],
  ojos: [[33, 263], [133, 362], [160, 387], [159, 386], [158, 385], [144, 373], [145, 374], [153, 380]],
  nariz: [[129, 358], [98, 327], [48, 278], [64, 294]],
  boca: [[61, 291], [185, 409], [40, 270], [39, 269], [37, 267], [146, 375], [91, 321], [181, 405], [84, 314]],
  mandibula: [[132, 361], [58, 288], [172, 397], [136, 365], [150, 379], [149, 378], [176, 400], [148, 377]],
};
export const CENTRO = [10, 151, 9, 8, 168, 6, 197, 195, 5, 4, 1, 2, 0, 13, 14, 17, 152];
export const ZONAS = Object.keys(PARES);

const ANCHO = [234, 454];
const IRIS_MM = 11.7; // diámetro medio del iris adulto
const FRENTE = 10, MENTON = 152;

const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const largo = (a) => Math.sqrt(punto(a, a));
const unidad = (a) => { const l = largo(a) || 1; return a.map((v) => v / l); };
const media = (l) => l.reduce((s, v) => s + v, 0) / l.length;

/** Autovector del mayor autovalor de una matriz simétrica 4x4 (Jacobi). */
function mayorAutovector(M) {
  const A = M.map((f) => f.slice());
  const V = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => (i === j ? 1 : 0)));
  for (let vuelta = 0; vuelta < 60; vuelta++) {
    let fuera = 0;
    for (let p = 0; p < 3; p++) for (let q = p + 1; q < 4; q++) {
      fuera += Math.abs(A[p][q]);
      if (Math.abs(A[p][q]) < 1e-300) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]);
      const t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 4; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
      for (let k = 0; k < 4; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
      for (let k = 0; k < 4; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
    }
    if (fuera < 1e-12) break;
  }
  let m = 0;
  for (let i = 1; i < 4; i++) if (A[i][i] > A[m][m]) m = i;
  return V.map((f) => f[m]);
}

/** Rotación que mejor lleva Q sobre P, ya centrados (método de Horn). */
function mejorRotacion(P, Q) {
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  P.forEach((p, i) => { for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) S[a][b] += Q[i][a] * p[b]; });
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S;
  const [w, x, y, z] = mayorAutovector([
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, yy - xx - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, zz - xx - yy],
  ]);
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
    [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
    [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)],
  ];
}

/**
 * @param puntos malla de MediaPipe normalizada ({x,y,z}, 478 puntos)
 * @param ancho, alto tamaño de la imagen en píxeles
 * @returns diferencias entre los dos lados, en % del ancho de la cara
 */
export function medir(puntos, ancho, alto) {
  if (!puntos || puntos.length < 478) throw new Error("Faltan puntos de la cara");
  const p = (i) => [puntos[i].x * ancho, puntos[i].y * alto, puntos[i].z * ancho];

  const pares = ZONAS.flatMap((z) => PARES[z]);
  const espejo = [...pares, ...pares.map(([d, i]) => [i, d]), ...CENTRO.map((c) => [c, c])];
  const P = espejo.map(([a]) => p(a));
  const c = [0, 1, 2].map((k) => media(P.map((v) => v[k])));
  const refleja = (v) => [-v[0], v[1], v[2]];
  const Pc = P.map((v) => resta(v, c));
  const Qc = espejo.map(([, b]) => refleja(resta(p(b), c)));
  const R = mejorRotacion(Pc, Qc);
  const aplica = (v) => R.map((f) => punto(f, v));

  // Plano central de la cara: R·espejo = I - 2·n·nᵀ, de ahí sale la normal n.
  const A = R.map((f) => [-f[0], f[1], f[2]]);
  const N = [0, 1, 2].map((i) => [0, 1, 2].map((j) => ((i === j ? 1 : 0) - A[i][j]) / 2));
  const col = [0, 1, 2].reduce((m, j) => (N[j][j] > N[m][m] ? j : m), 0);
  let n = unidad(N.map((f) => f[col]));
  if (n[0] < 0) n = n.map((v) => -v); // hacia la izquierda de la persona
  const eje = resta(p(FRENTE), p(MENTON));
  const arriba = unidad(resta(eje, n.map((v) => v * punto(eje, n))));

  const anchoCara = largo(resta(p(ANCHO[0]), p(ANCHO[1])));
  const pct = (v) => (100 * v) / anchoCara;

  const zonas = {};
  for (const z of ZONAS) {
    const d = PARES[z].map(([der, izq]) => {
      const dif = resta(resta(p(der), c), aplica(refleja(resta(p(izq), c))));
      // La profundidad (z) de una sola foto es una estimación: no se cuenta.
      return { alto: punto(dif, arriba), lado: -punto(dif, n) };
    });
    zonas[z] = {
      total: pct(media(d.map((v) => Math.hypot(v.alto, v.lado)))),
      alto: pct(media(d.map((v) => v.alto))), // + la derecha está más alta
      lado: pct(media(d.map((v) => v.lado))), // + la derecha está más lejos del centro
    };
  }

  const iris = (largo(resta(p(469), p(471))) + largo(resta(p(474), p(476)))) / 2;
  return {
    general: media(ZONAS.map((z) => zonas[z].total)),
    zonas,
    anchoMm: (anchoCara / iris) * IRIS_MM,
    ocupa: anchoCara / ancho,
    eje: { centro: [c[0] / ancho, c[1] / alto], direccion: [arriba[0], arriba[1]] },
  };
}

/** Junta varias fotos de la misma sesión: media y margen de error. */
export function juntar(medidas) {
  if (!medidas.length) throw new Error("No hay medidas");
  const m = (f) => media(medidas.map(f));
  const zonas = {};
  for (const z of ZONAS) {
    const alto = m((x) => x.zonas[z].alto), lado = m((x) => x.zonas[z].lado);
    zonas[z] = { total: m((x) => x.zonas[z].total), alto, lado };
  }
  const generales = medidas.map((x) => x.general);
  const g = media(generales);
  const margen = medidas.length < 2 ? null
    : 2 * Math.sqrt(generales.reduce((s, v) => s + (v - g) ** 2, 0) / (generales.length - 1) / generales.length);
  return { general: g, zonas, margen, fotos: medidas.length, anchoMm: m((x) => x.anchoMm) };
}

/** Giro de la cabeza en grados a partir de la matriz 4x4 (por columnas) de MediaPipe. */
export function pose(matriz) {
  const g = 180 / Math.PI, [zx, zy, zz] = [matriz[8], matriz[9], matriz[10]];
  return { giro: g * Math.atan2(zx, zz), inclinacion: g * Math.atan2(-zy, Math.hypot(zx, zz)) };
}

/** Motivos para no usar una foto. Lista vacía: la foto vale. */
export function problemas({ giro, inclinacion, gestos = {}, caras = 1 }) {
  const m = [];
  if (caras === 0) return ["No veo ninguna cara."];
  if (Math.abs(giro) > 8) m.push("Tienes la cabeza girada. Mira de frente.");
  if (Math.abs(inclinacion) > 18) m.push("La cámara no está a la altura de los ojos.");
  const g = (k) => gestos[k] ?? 0;
  if (Math.max(g("mouthSmileLeft"), g("mouthSmileRight")) > 0.35 || g("jawOpen") > 0.25) m.push("Deja la boca cerrada y relajada, sin sonreír.");
  if (Math.max(g("eyeBlinkLeft"), g("eyeBlinkRight")) > 0.6) m.push("Sales con un ojo cerrado.");
  return m;
}

/** Zonas de más a menos diferencia. */
export const ordenar = (zonas) => [...ZONAS].sort((a, b) => zonas[b].total - zonas[a].total);

/**
 * Diferencia mínima (% del ancho de la cara) que se considera cambio entre dos días.
 * Medido con fotogramas de cuatro vídeos de una misma persona: sin que
 * cambiara nada, el 95 % de las sesiones de 3 fotos se separaba menos de 0,7.
 */
export const SUELO = 0.7;

/** Compara dos sesiones. Solo es "real" si supera el margen de error de las dos. */
export function cambio(antes, ahora) {
  const delta = ahora.general - antes.general;
  const margen = Math.max(SUELO, Math.hypot(antes.margen ?? SUELO, ahora.margen ?? SUELO));
  return { delta, margen, real: Math.abs(delta) > margen };
}
