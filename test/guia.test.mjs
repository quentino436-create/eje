import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { EJERCICIOS } from "../public/ejercicios.js";
import { MOVIMIENTOS, PORTADA, ciclo } from "../public/movimientos.js";
import { MUSCULOS } from "../public/maniqui.js";

const pub = new URL("../public/", import.meta.url), bin = readFileSync(new URL("modelo/muneco.bin", pub));
const cab = JSON.parse(bin.subarray(4, 4 + bin.readUInt32LE(0)).toString());

test("cada paso de cada ejercicio tiene su imagen", () => {
  for (const [id, e] of Object.entries(EJERCICIOS)) {
    assert.equal(MOVIMIENTOS[id]?.length, e.pasos.length, id);
    assert.ok(PORTADA[id][0] < e.pasos.length, id);
  }
});
test("los movimientos son válidos durante todo el paso y usan piezas que existen", () => {
  for (const [id, e] of Object.entries(EJERCICIOS)) e.pasos.forEach(([, dura], p) => {
    for (let t = 0; t <= dura; t += 0.25) {
      const m = MOVIMIENTOS[id][p](t), donde = `${id} ${p + 1} t=${t}`;
      assert.ok(m.fase, donde); assert.ok(!JSON.stringify(m).includes("null"), donde); // NaN e infinito salen como null
      if (!m.corte) assert.ok(Object.values(m.cara ?? {}).filter((v) => v > 0).length <= 2, `${donde}: el motor mezcla dos gestos como mucho`);
      for (const [k, v] of Object.entries(m.cara ?? {})) { assert.ok(m.corte || cab.gestos[k], `${donde} ${k}`); assert.ok(v >= 0 && v <= 1, `${donde} ${k}=${v}`); }
      for (const [k, v] of Object.entries(m.musculos ?? {})) { assert.ok(MUSCULOS.includes(k), `${donde} ${k}`); for (const x of [v].flat()) assert.ok(x >= 0 && x <= 1, `${donde} ${k}=${x}`); }
      for (const x of m.manos ?? []) assert.ok(x.s >= 0 && x.s <= 1 && x.separa >= 0 && cab.manos[x.pose ?? "yemas"], donde);
    }
  });
});
test("un ciclo empieza y acaba en el mismo sitio, sin saltos", () => {
  const f = [["Sube", 1, 1], ["Aguanta", 5, 1], ["Baja", 1, 0], ["Suelta", 3, 0]];
  assert.equal(ciclo(3, f).v, 1); assert.equal(ciclo(3, f).fase, "Aguanta"); assert.equal(ciclo(13, f).fase, "Aguanta");
  for (let t = 0; t < 20; t += 0.02) assert.ok(Math.abs(ciclo(t, f).v - ciclo(t + 0.02, f).v) < 0.05, t);
});
test("lo que se guarda para usar sin conexión existe", () => {
  const lista = readFileSync(new URL("sw.js", pub), "utf8").match(/const BASE = \[([\s\S]*?)\]/)[1].match(/"([^"]+)"/g).map((x) => x.slice(1, -1));
  assert.equal(lista.filter((f) => /muneco|grupos|musculo|piel/.test(f)).length, 6);
  for (const f of lista) assert.ok(existsSync(new URL(f, pub)), f);
  for (const f of ["guia.js", "movimientos.js", "maniqui.js", "corte.js", ...[...readFileSync(new URL("maniqui.js", pub), "utf8").matchAll(/"([\w-]+\.(?:bin|png|jpg))"/g)].map((x) => `modelo/${x[1]}`)]) assert.ok(lista.includes(f), f);
});
