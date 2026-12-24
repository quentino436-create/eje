// Qué hace el maniquí en cada paso. Los tiempos son los reales: se puede seguir a la vez.
const suave = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const espejo = (ps) => ps.map(([x, y, z]) => [-x, y, z]);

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
const vaiven = (t) => Math.sin(t * 0.7) * 4;
const FRENTE = { giro: 0, alza: 2, dist: 74, mira: [0, 0.2, 0] };
const EJE = { puntos: [[0, 11.5, 9.5], [0, 0, 9.5], [0, -15, 9.5]], r: 0.07, punta: false, tinta: true, quieta: true };

const CUELLO_D = [[-6.6, -3.2, -4.6], [-5.8, -9.5, -4], [-6.2, -15.8, -3]];
const MEJILLA_D = [[-2.6, -1.4, 5.4], [-5, -1.2, 3.4], [-7.2, -0.6, 0]], OJERA_D = [[-2, 1.2, 5], [-4.4, 1, 3.6], [-6.9, 2.4, 0.6]];
const MANDIBULA_D = [[-1.4, -9, 5], [-4.8, -7.9, 2.4], [-6.8, -4.6, -0.8], [-7.5, -0.6, -2]];
const FRENTE_D = [[-1, 5.4, 5.8], [-3.8, 6, 4.6], [-6.8, 4.2, 0.8]];
const HUECO_D = [[-6.6, -14.9, -3.6], [-6.6, -16.6, -2.4]];
const CIRCULO_D = Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * 2 * Math.PI; return [-7.3, -0.3 + Math.sin(a) * 1.7, -0.4 - Math.cos(a) * 1.7]; });
const UP_D = [0.25, 0.95, 0.1], UP_I = [-0.25, 0.95, 0.1];
const dos = (camino, p, dd = UP_D) => [
  { lado: "d", camino, dedos: dd, ...p }, { lado: "i", camino: espejo(camino), dedos: [-dd[0], dd[1], dd[2]], ...p }];
const dosFlechas = (piel, mas = {}) => [{ piel, ...mas }, { piel: espejo(piel), ...mas }];

const respirar = (t) => { const c = ciclo(t, [["Coge aire", 4, 1], ["Suelta", 6, 0]]); return { ...c, v: c.fase === "Coge aire" ? suave(c.s) : 1 - suave(c.s) }; };
const cuello = (t, lado) => {
  const p = pasada(t, 3, 1, "Baja"), d = lado === "d", c = d ? CUELLO_D : espejo(CUELLO_D);
  return { fase: p.fase, camara: { giro: d ? -42 : 42, alza: 4, dist: 92, mira: [d ? -2 : 2, -7, -2], corte: [-31, -22] },
    manos: [{ lado, camino: c, dedos: [d ? 0.2 : -0.2, 0.85, -0.5], ...p }], flechas: [{ piel: c, sale: 0.5 }] };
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
    (t) => { const c = ciclo(t, [["Suelta", 3, 0], ["Suelta", 2, 1]]); return { fase: "Suelta la frente", cara: { ceja_d: c.v * 0.25, ceja_i: c.v * 0.25 }, zonas: { frente: c.v * 0.7 }, camara: { ...FRENTE, giro: vaiven(t) } }; },
    (t) => { const c = ciclo(t, [["Sube", 1, 1], ["Aguanta", 5, 1], ["Baja", 1, 0], ["Suelta", 3, 0]]); return { fase: c.fase, cara: { ceja_d: c.v, ceja_i: c.v }, zonas: { cejas: 0.35 + c.v * 0.55 }, camara: FRENTE, flechas: dosFlechas([[-3.8, 6.4, 5], [-3.9, 9.2, 3.4]], { cabeza: true }) }; },
    (t) => { const p = pasada(t, 3, 1); return { fase: p.fase, zonas: { frente: 0.45 }, camara: { ...FRENTE, dist: 82 }, manos: dos(FRENTE_D, p, [0.9, 0.42, 0]), flechas: dosFlechas(FRENTE_D, { hasta: 0.8 }) }; },
  ],
  ojos: [
    (t) => { const c = ciclo(t, [["Cierra", 1, 1], ["Aguanta", 5, 1], ["Abre", 1, 0], ["Descansa", 3, 0]]); return { fase: c.fase, cara: { parpado_d: c.v, parpado_i: c.v }, zonas: { ojos: c.v * 0.6 }, camara: { ...FRENTE, dist: 60, mira: [0, 1.2, 0] } }; },
    (t) => ({ fase: "Descansa", cara: { parpado_d: 1, parpado_i: 1 }, camara: { ...FRENTE, dist: 66, mira: [0, 1, 0], giro: vaiven(t) } }),
  ],
  nariz: [0, 1].map((eje) => (t) => {
    const c = ciclo(t, [["Coge aire", 3, 1], ["Suelta", 3, 0]]);
    return { fase: c.fase, cara: { nariz: c.v }, zonas: { nariz: 0.25 + c.v * 0.6 }, camara: { giro: 0, alza: -9, dist: 50, mira: [0, -1.2, 1] },
      flechas: [...(c.fase === "Coge aire" ? [{ puntos: [[-1.7, -6.8, 9.6], [-1.35, -4.4, 8.6], [-0.95, -2.4, 6.9]], r: 0.16 }, { puntos: [[1.7, -6.8, 9.6], [1.35, -4.4, 8.6], [0.95, -2.4, 6.9]], r: 0.16 }] : []), ...(eje ? [EJE] : [])] };
  }),
  boca: [
    (t) => { const c = ciclo(t, [["Sonríe", 2, 1], ["Aguanta", 5, 1], ["Suelta", 3, 0]]); return { fase: c.fase, cara: { sonrisa: c.v }, zonas: { boca: 0.25 + c.v * 0.55 }, camara: { ...FRENTE, dist: 62, mira: [0, -2.2, 1] }, flechas: dosFlechas([[-3.9, -4.4, 4.4], [-5.5, -2.2, 3.2]], { sale: 0.9 }) }; },
    (t) => { const k = 0.5 - 0.5 * Math.cos((t / 3) * 2 * Math.PI), f = (x) => suave(x); return { fase: "Pasa el aire", cara: { carrillo_d: 0.25 + 0.75 * f(1 - k), carrillo_i: 0.25 + 0.75 * f(k) }, zonas: { carrillos: 0.4 }, camara: { ...FRENTE, dist: 66, mira: [0, -1.6, 0] } }; },
  ],
  mandibula: [
    (t) => { const c = ciclo(t, [["Abre", 3, 1], ["Cierra", 3, 0], ["Descansa", 2, 0]]), v = c.fase === "Abre" ? suave(c.s) : c.fase === "Cierra" ? 1 - suave(c.s) : 0; return { fase: c.fase, cara: { mandibula: v * 0.85, lengua: 1 }, zonas: { barbilla: 0.6 }, camara: { ...FRENTE, dist: 74, mira: [0, -1.4, 0] }, flechas: [EJE] }; },
    (t) => { const c = ciclo(t, [["Atrás", 1, 1], ["Aguanta", 5, 1], ["Suelta", 1, 0], ["Descansa", 3, 0]]); return { fase: c.fase, atras: 1.2 - c.v * 3.6, zonas: { barbilla: 0.6 }, camara: { giro: -78, alza: 2, dist: 100, mira: [0, -5, -1], corte: [-32, -23] }, flechas: [{ puntos: [[0, -8.6, 14.5], [0, -8.6, 9.2]], r: 0.26 }] }; },
  ],
  masaje: [
    (t) => { const c = respirar(t); return { fase: c.fase, respira: c.v, camara: { giro: -50, alza: 4, dist: 160, mira: [0, -22, 0], corte: [-55, -46] }, barriga: 0.35 + c.v * 0.5, flechas: [{ puntos: c.fase === "Suelta" ? [[0, -44, 23], [0, -44, 13]] : [[0, -44, 13], [0, -44, 23]], r: 0.6 }] }; },
    (t) => { const c = ciclo(t, [["Estira", 1.6, 1], ["Suelta", 2.4, 0]]); return { fase: c.fase, camara: { giro: 0, alza: 9, dist: 104, mira: [0, -11, -2], corte: [-36, -26] }, manos: dos(HUECO_D, { s: c.v, separa: 0 }, [0.1, 0.8, -0.6]), flechas: [-12.4, 12.4].map((x) => ({ puntos: [[x, -12.5, 3], [x, -19.5, 5]], r: 0.34 })) }; },
    (t) => cuello(t, "d"),
    (t) => cuello(t, "i"),
    (t) => { return { fase: "Círculos lentos", camara: { giro: -46, alza: 2, dist: 80, mira: [0, -1, -1] }, manos: dos(CIRCULO_D, { s: (((t % 3) + 3) % 3) / 3, separa: 0 }, [0.15, 0.95, 0.25]), flechas: dosFlechas(CIRCULO_D.slice(0, 11), { r: 0.2 }) }; },
    (t) => { const p = pasada(t, 3, 1); return { fase: p.fase, camara: { giro: -22, alza: -2, dist: 86, mira: [0, -2.5, 0] }, manos: dos(MANDIBULA_D, p, [0.6, 0.8, -0.1]), flechas: dosFlechas(MANDIBULA_D) }; },
    (t) => { const alto = Math.floor(t / 4) % 2, c = alto ? OJERA_D : MEJILLA_D, p = pasada(t, 3, 1); return { fase: p.fase === "Vuelve" ? "Vuelve" : alto ? "Ojos a sienes" : "Nariz a orejas", camara: { ...FRENTE, dist: 82, mira: [0, -0.6, 0] }, manos: dos(c, p, [0.85, 0.5, 0]), flechas: dosFlechas(c, { hasta: 0.72 }) }; },
    (t) => cuello(t, t % 40 < 20 ? "d" : "i"),
  ],
};
/** Momento que mejor explica cada ejercicio, para la imagen fija de la lista. */
export const PORTADA = { mewing: [2, 2.5], cejas: [1, 3], ojos: [0, 3], nariz: [0, 2.2], boca: [0, 4], mandibula: [0, 2.9], masaje: [5, 1.6] };
