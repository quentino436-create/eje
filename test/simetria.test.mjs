import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { medir, juntar, pose, problemas, ordenar, cambio, PARES, CENTRO, ZONAS } from "../public/simetria.js";

const AN = 1000, AL = 1400;
// Cara inventada y perfectamente simétrica, en píxeles y con profundidad.
function cara() {
  const P = Array.from({ length: 478 }, () => [0, 0, 0]);
  const base = { cejas: [90, -120, 10], ojos: [80, -80, 15], nariz: [35, 20, -30], boca: [50, 90, -10], mandibula: [110, 130, 60] };
  for (const z of ZONAS) PARES[z].forEach(([d, i], k) => {
    const [x, y, pr] = base[z], v = [x + k * 5, y + ((k * 7) % 20), pr + k * 2];
    P[d] = [-v[0], v[1], v[2]]; P[i] = v;
  });
  CENTRO.forEach((c, k) => { P[c] = [0, -180 + k * 22, -40 + Math.abs(k - 9) * 4]; });
  P[10] = [0, -190, 0]; P[152] = [0, 190, 0];
  P[234] = [-150, 0, 80]; P[454] = [150, 0, 80];
  P[469] = [-86, -80, 0]; P[471] = [-60, -80, 0]; P[474] = [60, -80, 0]; P[476] = [86, -80, 0];
  return P;
}
const gira = (P, yaw, pitch, roll) => P.map(([x, y, z]) => {
  const r = Math.PI / 180; let a = [x, y, z], c, s;
  [c, s] = [Math.cos(yaw * r), Math.sin(yaw * r)]; a = [c * a[0] + s * a[2], a[1], -s * a[0] + c * a[2]];
  [c, s] = [Math.cos(pitch * r), Math.sin(pitch * r)]; a = [a[0], c * a[1] - s * a[2], s * a[1] + c * a[2]];
  [c, s] = [Math.cos(roll * r), Math.sin(roll * r)]; return [c * a[0] - s * a[1], s * a[0] + c * a[1], a[2]];
});
const normaliza = (P, e = 1, dx = 500, dy = 700) => P.map(([x, y, z]) => ({ x: (x * e + dx) / AN, y: (y * e + dy) / AL, z: (z * e) / AN }));
const cerca = (a, b, t = 1e-6) => assert.ok(Math.abs(a - b) < t, `${a} no es ${b}`);
const mueve = (P, zona, lado, dx, dy) => { for (const par of PARES[zona]) { const i = par[lado]; P[i] = [P[i][0] + dx, P[i][1] + dy, P[i][2]]; } return P; };

test("una cara simétrica da cero", () => cerca(medir(normaliza(cara()), AN, AL).general, 0));

test("girar, inclinar, alejar o mover la cara no crea asimetría", () => {
  const m = medir(normaliza(gira(cara(), 7, -10, 12), 0.6, 420, 650), AN, AL);
  cerca(m.general, 0);
});

test("la ceja derecha más alta se nota en cejas y con el signo correcto", () => {
  const m = medir(normaliza(mueve(cara(), "cejas", 0, 0, -6)), AN, AL);
  assert.equal(ordenar(m.zonas)[0], "cejas");
  assert.ok(m.zonas.cejas.alto > 1 && m.zonas.cejas.alto < 2.1, String(m.zonas.cejas.alto)); // 6 px de 300 = 2 %
});

test("la ceja izquierda más alta sale negativa", () => {
  assert.ok(medir(normaliza(mueve(cara(), "cejas", 1, 0, -6)), AN, AL).zonas.cejas.alto < -1);
});

test("la mandíbula derecha más ancha sale positiva en lado", () => {
  const m = medir(normaliza(mueve(cara(), "mandibula", 0, -8, 0)), AN, AL);
  assert.equal(ordenar(m.zonas)[0], "mandibula");
  assert.ok(m.zonas.mandibula.lado > 1);
});

test("la misma asimetría mide igual con la cabeza girada", () => {
  const recta = medir(normaliza(mueve(cara(), "boca", 0, 0, -5)), AN, AL);
  const girada = medir(normaliza(gira(mueve(cara(), "boca", 0, 0, -5), 6, 5, -8)), AN, AL);
  cerca(recta.zonas.boca.alto, girada.zonas.boca.alto, 1e-3);
  cerca(recta.general, girada.general, 0.02);
});

test("el ancho de la cara en milímetros sale del iris", () => {
  cerca(medir(normaliza(cara()), AN, AL).anchoMm, (300 / 26) * 11.7, 1e-6);
});

test("juntar fotos da la media y un margen; con una sola no hay margen", () => {
  const f = (d) => medir(normaliza(mueve(cara(), "cejas", 0, 0, d)), AN, AL);
  const j = juntar([f(-4), f(-6), f(-8)]);
  assert.equal(j.fotos, 3); assert.ok(j.margen > 0);
  cerca(j.general, (f(-4).general + f(-6).general + f(-8).general) / 3);
  assert.equal(juntar([f(-4)]).margen, null);
});

test("pose: de frente es cero y un giro de 10 grados se lee como 10", () => {
  const m = (y) => { const c = Math.cos(y), s = Math.sin(y); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
  cerca(pose(m(0)).giro, 0); cerca(pose(m(Math.PI / 18)).giro, 10);
});

test("se rechazan fotos giradas, sonriendo o sin cara", () => {
  assert.deepEqual(problemas({ giro: 2, inclinacion: 5 }), []);
  assert.equal(problemas({ giro: 15, inclinacion: 0 }).length, 1);
  assert.equal(problemas({ giro: 0, inclinacion: 0, gestos: { mouthSmileLeft: 0.8 } }).length, 1);
  assert.equal(problemas({ caras: 0 }).length, 1);
});

test("si faltan puntos avisa", () => assert.throws(() => medir([], AN, AL)));

test("las parejas de puntos son espejo en la cara de referencia del modelo", () => {
  const q = JSON.parse(readFileSync(new URL("../public/cara-base.json", import.meta.url)));
  for (const z of ZONAS) for (const [d, i] of PARES[z]) {
    assert.ok(q[d][0] < 0.5 && q[i][0] > 0.5, `${z}: ${d} y ${i} están en el lado que no es`);
    cerca(q[d][0] + q[i][0], 1, 0.002); cerca(q[d][1], q[i][1], 0.002);
  }
  for (const c of CENTRO) cerca(q[c][0], 0.5, 0.002);
});

test("un cambio pequeño no cuenta y uno grande sí", () => {
  const s = (general, margen) => ({ general, margen });
  assert.equal(cambio(s(1.8, 0.1), s(1.2, 0.1)).real, false);
  assert.equal(cambio(s(1.8, 0.1), s(1.0, 0.1)).real, true);
  assert.equal(cambio(s(1.8, 0.6), s(1.0, 0.6)).real, false);
  assert.equal(cambio(s(1.8, null), s(1.0, null)).real, false);
});
