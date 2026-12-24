// Qué hace el muñeco en cada paso. Los tiempos son los reales: se puede seguir a la vez.
// Los puntos de la piel son [s, y]: s crece de la nariz (0) a la oreja (16,7), y es la altura en cm. Negativo = lado derecho de la persona.
const suave = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const espejo = (ps) => ps.map(([s, y]) => [-s, y]);

/** Ciclo de fases [nombre, segundos, nivel al acabar]. Devuelve { v: nivel, fase }. */
export function ciclo(t, fases) {
  const total = fases.reduce((s, f) => s + f[1], 0); t = ((t % total) + total) % total;
  let antes = fases.at(-1)[2];
  for (const [fase, dura, hasta] of fases) { if (t < dura) return { v: antes + (hasta - antes) * suave(t / Math.min(dura, 1.2)), fase, s: t / dura }; t -= dura; antes = hasta; }
  return { v: antes, fase: fases.at(-1)[0], s: 1 };
}
/** Pasada de la mano por un camino: avanza, se despega y vuelve. */
function pasada(t, ida, vuelta, fase = "Desliza") {
  const total = ida + vuelta; t = ((t % total) + total) % total;
  return t < ida ? { s: suave(t / ida), separa: 0, fase } : { s: 1 - suave((t - ida) / vuelta), separa: 2.6 * Math.sin(((t - ida) / vuelta) * Math.PI), fase: "Vuelve" };
}
const vaiven = (t) => 10 + Math.sin(t * 0.7) * 4;
const FRENTE = { giro: 10, alza: 1, dist: 62, mira: [0, 0.4, 3] };
const EJE = { puntos: [[0, 11, 15.5], [0, 0, 15.5], [0, -13, 15.5]], r: 0.035, linea: true };

// Recorridos, siempre en el lado izquierdo: el motor los refleja para la mano derecha
const FRENTE_C = [[1.8, 7.9], [4.8, 8.1], [8.8, 6.6]], MEJILLA = [[3, -0.4], [6.6, -1], [11.6, -0.6]], OJERA = [[2.6, 1.3], [5.6, 0.9], [9.6, 2.8]];
const MANDIBULA = [[4.2, -7.2], [6.6, -6.6], [9.6, -5.4], [12.4, -3.2], [13.6, -0.9]], CUELLO = [[15.2, -3.4], [14.6, -7.6], [12, -11.8]];
const HUECO = [[7.2, -13.9, 0.3], [7.4, -14.9, 1.3]], ANTES_BARBILLA = [[1.6, -7.7], [3.2, -7.4]];
const CIRCULO = Array.from({ length: 17 }, (_, k) => { const a = (k / 16) * 2 * Math.PI; return [12.7 - Math.cos(a) * 1.2, 0.3 + Math.sin(a) * 1.2]; });
const dos = (camino, p, mas) => ["d", "i"].map((lado) => ({ lado, camino, ...mas, ...p }));
const dosFlechas = (piel, mas = {}) => [{ piel, ...mas }, { piel: espejo(piel), ...mas }];

const respirar = (t) => { const c = ciclo(t, [["Coge aire", 4, 1], ["Suelta", 6, 0]]); return { ...c, v: c.fase === "Coge aire" ? suave(c.s) : 1 - suave(c.s) }; };
const cuello = (t, lado) => {
  const p = pasada(t, 3, 1, "Baja"), k = lado === "d" ? -1 : 1;
  return { fase: p.fase, camara: { giro: 52 * k, alza: 4, dist: 84, lado: k > 0 ? 0.24 : 0.12, mira: [2 * k, -5.5, 1], corte: [-27, -20] },
    manos: [{ lado, camino: CUELLO, pose: "plana", dedos: [0.1, 0.8, -0.6], codo: [0.45, -0.78, 0.44], ...p }], flechas: [{ piel: k < 0 ? espejo(CUELLO) : CUELLO }] };
};

export const MOVIMIENTOS = {
  // El mewing se ve por dentro: usa el corte de la boca, no el maniquí
  mewing: [
    (t) => { const c = respirar(t * 10 / 6); return { corte: true, fase: c.fase === "Suelta" ? "Suelta por la nariz" : "Coge aire por la nariz", aire: 1, sentido: c.fase === "Suelta" ? -1 : 1 }; },
    (t) => { const c = ciclo(t, [["Di una N", 1, 1], ["Deja la punta ahí", 3, 1], ["Baja", 1, 0]]); return { corte: true, fase: c.fase, lengua: { punta: c.v }, contacto: c.v > 0.96 ? 1 : 0, flechas: [[[2.1, -5.5], [2.75, -3.45], c.fase === "Baja" ? 0 : 1]] }; },
    (t) => { const c = ciclo(t, [["Traga y pega la lengua", 1.4, 1], ["Lengua entera arriba", 2.6, 1], ["Suelta", 1, 0]]), f = c.fase === "Suelta" ? 0 : 1; return { corte: true, fase: c.fase, lengua: { punta: 1, entera: c.v }, contacto: suave((c.v - 0.8) * 5), flechas: [[[1.5, -4.6], [1.5, -2.5], f], [[-0.3, -4.5], [-0.3, -2.3], f], [[-2, -5], [-2, -2.9], f]] }; },
    (t) => ({ corte: true, fase: "Mantén y respira por la nariz", lengua: { punta: 1, entera: 1 }, contacto: 1, aire: 1, sentido: t % 6 < 3 ? 1 : -1 }),
  ],
  cejas: [
    (t) => { const c = ciclo(t, [["Suelta", 3, 0], ["Suelta", 2, 1]]); return { fase: "Suelta la frente", cara: { cejas: c.v * 0.25 }, musculos: { frente: c.v * 0.5 }, camara: { ...FRENTE, giro: vaiven(t) } }; },
    (t) => { const c = ciclo(t, [["Sube", 1, 1], ["Aguanta", 5, 1], ["Baja", 1, 0], ["Suelta", 3, 0]]); return { fase: c.fase, cara: { cejas: c.v }, musculos: { frente: c.v }, camara: { ...FRENTE, dist: 56, mira: [0, 2.6, 3] } }; },
    (t) => { const p = pasada(t, 3, 1); return { fase: p.fase, camara: { ...FRENTE, dist: 76, mira: [0, 3.4, 3], lado: 0.24 }, manos: dos(FRENTE_C, p, { pose: "plana", dedos: [-0.9, 0.42, 0], codo: [0.72, -0.62, 0.3] }), flechas: dosFlechas(FRENTE_C) }; },
  ],
  ojos: [
    (t) => { const c = ciclo(t, [["Cierra", 1, 1], ["Aguanta", 5, 1], ["Abre", 1, 0], ["Descansa", 3, 0]]); return { fase: c.fase, cara: { parpados: c.v }, musculos: { ojos: c.v }, camara: { ...FRENTE, dist: 50, mira: [0, 2.4, 3] } }; },
    (t) => ({ fase: "Descansa", cara: { parpados: 1 }, camara: { ...FRENTE, dist: 54, mira: [0, 2, 3], giro: vaiven(t) } }),
  ],
  nariz: [0, 1].map((eje) => (t) => {
    const c = ciclo(t, [["Coge aire", 3, 1], ["Suelta", 3, 0]]);
    return { fase: c.fase, cara: { nariz: c.v }, musculos: { nariz: c.v }, camara: { giro: eje ? 0 : 12, alza: -8, dist: 47, mira: [0, -0.6, 6] },
      flechas: [...(c.fase === "Coge aire" ? [-1, 1].map((l) => ({ puntos: [[1.3 * l, -4.6, 14.4], [1.05 * l, -3.1, 13.7], [0.75 * l, -1.5, 12.3]], r: 0.1 })) : []), ...(eje ? [EJE] : [])] };
  }),
  boca: [
    (t) => { const c = ciclo(t, [["Sonríe", 2, 1], ["Aguanta", 5, 1], ["Suelta", 3, 0]]); return { fase: c.fase, cara: { sonrisa: c.v }, musculos: { sonrisa: c.v }, camara: { ...FRENTE, giro: 14, dist: 54, mira: [0, -1.4, 3] } }; },
    (t) => { const k = 0.5 - 0.5 * Math.cos((t / 3) * 2 * Math.PI), d = suave(1 - k), i = suave(k); return { fase: "Pasa el aire", cara: { carrillo_d: 0.2 + 0.8 * d, carrillo_i: 0.2 + 0.8 * i }, musculos: { carrillos: [i, d] }, camara: { ...FRENTE, dist: 56, mira: [0, -1.8, 3] } }; },
  ],
  mandibula: [
    (t) => { const c = ciclo(t, [["Abre", 3, 1], ["Cierra", 3, 0], ["Descansa", 2, 0]]), v = c.fase === "Abre" ? suave(c.s) : c.fase === "Cierra" ? 1 - suave(c.s) : 0, f = Math.sin(Math.PI * Math.min(1, c.s)); return { fase: c.fase, cara: { mandibula: v }, musculos: { garganta: c.fase === "Abre" ? f : 0, mandibula: c.fase === "Cierra" ? f : 0 }, camara: { ...FRENTE, giro: 0, dist: 62, mira: [0, -1.6, 3] }, flechas: [EJE] }; },
    (t) => { const c = ciclo(t, [["Atrás", 1, 1], ["Aguanta", 5, 1], ["Suelta", 1, 0], ["Descansa", 3, 0]]); return { fase: c.fase, atras: 1.2 - c.v * 3.6, musculos: { garganta: c.v }, camara: { giro: 78, alza: 2, dist: 80, mira: [0, -3.5, 3.5], corte: [-24, -17] }, flechas: [{ puntos: [[0, -7.2, 20], [0, -7.2, 14.4]], r: 0.24 }] }; },
  ],
  masaje: [
    (t) => { const c = respirar(t), z = c.fase === "Suelta" ? [27, 17.5] : [17.5, 27]; return { fase: c.fase, respira: c.v, camara: { giro: 48, alza: 3, dist: 160, mira: [3, -22.5, 6], corte: [-58, -48] }, barriga: 0.35 + c.v * 0.65, flechas: [{ puntos: z.map((x) => [0, -45, x]), r: 0.55 }] }; },
    (t) => { const c = ciclo(t, [["Estira", 1.6, 1], ["Suelta", 2.4, 0]]); return { fase: c.fase, camara: { giro: 0, alza: 8, dist: 84, mira: [0, -9.5, 2], corte: [-28, -21] }, manos: dos(HUECO, { s: c.v, separa: 0 }, { normal: [0.35, 0.68, 0.64], dedos: [-0.25, 0.5, -0.8], codo: [0.5, -0.74, 0.45] }), flechas: [-13.5, 13.5].map((x) => ({ puntos: [[x, -10.5, 5], [x, -16.5, 6]], r: 0.26 })) }; },
    (t) => cuello(t, "d"),
    (t) => cuello(t, "i"),
    (t) => ({ fase: "Círculos lentos", camara: { giro: 40, alza: 2, dist: 74, mira: [0, -1.2, 2], lado: 0.24 }, manos: dos(CIRCULO, { s: (((t % 3) + 3) % 3) / 3, separa: 0 }, { pose: "dos", dedos: [-0.25, 0.75, -0.5], codo: [0.5, -0.8, 0.3] }), flechas: dosFlechas(CIRCULO.slice(0, 14), { r: 0.13, sale: 0.35 }) }),
    (t) => { const p = pasada(t, 3, 1); return { fase: p.fase, camara: { giro: 22, alza: 0, dist: 70, mira: [0, -3, 3] }, manos: dos(MANDIBULA, p, { dedos: [[-0.75, 0.6, -0.1], [0.05, 0.85, -0.5]], codo: [0.6, -0.72, 0.34] }), flechas: dosFlechas([...ANTES_BARBILLA, ...MANDIBULA.slice(1)]) }; },
    (t) => { const alto = Math.floor(t / 4) % 2, c = alto ? OJERA : MEJILLA, p = pasada(t, 3, 1); return { fase: p.fase === "Vuelve" ? "Vuelve" : alto ? "Ojos a sienes" : "Nariz a orejas", camara: { ...FRENTE, giro: 14, dist: 70, mira: [0, -1, 3] }, manos: dos(c, p, { pose: "plana", dedos: [[-0.7, 0.7, 0], [-0.25, 0.9, -0.35]], codo: [0.55, -0.76, 0.34] }), flechas: dosFlechas(c) }; },
    (t) => cuello(t, t % 40 < 20 ? "d" : "i"),
  ],
};
/** Momento que mejor explica cada ejercicio, para la imagen fija de la lista. */
export const PORTADA = { mewing: [2, 2.5], cejas: [1, 3], ojos: [0, 3], nariz: [0, 2.2], boca: [0, 4], mandibula: [0, 2.9], masaje: [5, 1.6] };
