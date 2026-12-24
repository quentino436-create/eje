// Pinta el maniquí 3D de los ejercicios con WebGL, sin librerías.
// Medidas en cm: x hacia la izquierda de la persona, y hacia arriba, z hacia quien mira.
const V = (a) => new Float32Array(a);
const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unidad = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const por = (A, B) => { const C = V(16); for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) for (let k = 0; k < 4; k++) C[c * 4 + f] += A[k * 4 + f] * B[c * 4 + k]; return C; };
const base = (x, y, z, t) => V([...x, 0, ...y, 0, ...z, 0, ...t, 1]);
const IDENTIDAD = base([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]);

const VS = `attribute vec3 p; attribute vec3 n; attribute vec4 c;
uniform mat4 vista, modelo, proy; uniform vec4 cuerpo; uniform float tipo;
varying vec3 N, P; varying vec4 color; varying float alto;
void main(){
  vec3 q = p; vec3 m = n; color = c;
  if (tipo == 1.0) { // cuerpo: el cuello sigue a la cabeza y la barriga respira
    float w = smoothstep(-15.0, -4.0, q.y) * (1.0 - smoothstep(7.0, 10.0, abs(q.x)));
    q.z += cuerpo.x * w;
    float b = exp(-dot((q.xy - vec2(0.0, -45.0)) / vec2(11.0, 10.0), (q.xy - vec2(0.0, -45.0)) / vec2(11.0, 10.0))) * smoothstep(-6.0, 2.0, q.z);
    q.z += cuerpo.y * b * 3.4; m.y += cuerpo.y * b * (q.y + 45.0) * 0.03; m.x += cuerpo.y * b * q.x * 0.03;
    color.rgb = mix(c.rgb, vec3(0.66, 0.06, 0.03), cuerpo.z * b * 0.8);
  }
  vec4 w4 = modelo * vec4(q, 1.0); alto = tipo == 2.0 ? p.y : w4.y;
  vec4 v = vista * w4; P = v.xyz; N = (vista * modelo * vec4(m, 0.0)).xyz;
  gl_Position = proy * v;
}`;
const FS = `precision highp float;
varying vec3 N, P; varying vec4 color; varying float alto;
uniform vec3 dentro; uniform vec2 corte; uniform float plano, flujo;
void main(){
  float a = smoothstep(corte.x, corte.y, alto);
  if (a < 0.01) discard;
  if (plano > 0.5) { // flechas: color liso con un brillo que avanza
    float o = 0.86 + 0.14 * smoothstep(0.55, 1.0, sin((color.a * 1.0 - flujo) * 6.2832) * 0.5 + 0.5);
    gl_FragColor = vec4(color.rgb * o * a, a); return;
  }
  vec3 n = normalize(N), v = normalize(-P); vec3 b = color.rgb;
  if (!gl_FrontFacing) { gl_FragColor = vec4(dentro * a, a); return; }
  float k = dot(n, normalize(vec3(-0.55, 0.62, 0.66)));
  float luz = pow(clamp(k * 0.62 + 0.38, 0.0, 1.0), 1.35);
  float relleno = clamp(dot(n, normalize(vec3(0.8, 0.05, 0.5))), 0.0, 1.0);
  float cielo = n.y * 0.5 + 0.5;
  float borde = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
  float brillo = pow(clamp(dot(n, normalize(normalize(vec3(-0.55, 0.62, 0.66)) + v)), 0.0, 1.0), 26.0);
  vec3 r = b * (luz * vec3(1.05, 1.0, 0.94) * 0.98 + relleno * vec3(0.55, 0.62, 0.75) * 0.20 + cielo * 0.16 + 0.05) * color.a;
  r += brillo * 0.10 + borde * vec3(0.75, 0.8, 0.9) * 0.10 * cielo;
  gl_FragColor = vec4(pow(clamp(r, 0.0, 1.0), vec3(0.4545)) * a, a);
}`;
const lin = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const PIEL = lin("#C9C2B8"), VIVO = lin("#D4452F"), LABIO = lin("#A98F86"), CEJA = lin("#4A4644"), DIENTE = lin("#F4F1EA"), LENGUA = lin("#B4574F");
const ROJO = [0.89, 0.24, 0.15], TINTA = [0.09, 0.094, 0.1];

let archivo;
const cargarModelo = () => (archivo ??= fetch(new URL("modelo/maniqui.bin", import.meta.url)).then(async (r) => {
  if (!r.ok) throw new Error("sin maniquí");
  const b = await r.arrayBuffer(), largo = new DataView(b).getUint32(0, true), o = 4 + largo;
  const cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, largo)));
  const partes = {};
  for (const [k, p] of Object.entries(cab.partes)) partes[k] = {
    v: V(new Int16Array(b, o + p.v, p.n * 3)).map((x) => x * cab.escala), i: new Uint16Array(b, o + p.i, p.t * 3),
    sombra: p.sombra != null ? new Uint8Array(b, o + p.sombra, p.n) : null,
  };
  const campos = {};
  for (const [k, c] of Object.entries(cab.campos)) campos[k] = { i: new Uint16Array(b, o + c.i, c.n), d: V(new Int16Array(b, o + c.d, c.n * 3)).map((x) => x * c.e) };
  const zonas = {};
  for (const [k, z] of Object.entries(cab.zonas)) zonas[k] = new Uint8Array(b, o + z, cab.partes.cabeza.n);
  return { partes, campos, zonas, globos: cab.globos, eje: cab.eje_mandibula };
}).catch((e) => { archivo = null; throw e; }));

function normales(v, i, n = V(v.length)) {
  n.fill(0);
  for (let t = 0; t < i.length; t += 3) {
    const a = i[t] * 3, b = i[t + 1] * 3, c = i[t + 2] * 3;
    const x1 = v[b] - v[a], y1 = v[b + 1] - v[a + 1], z1 = v[b + 2] - v[a + 2], x2 = v[c] - v[a], y2 = v[c + 1] - v[a + 1], z2 = v[c + 2] - v[a + 2];
    const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2;
    n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  for (let k = 0; k < n.length; k += 3) { const l = Math.sqrt(n[k] * n[k] + n[k + 1] * n[k + 1] + n[k + 2] * n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; }
  return n;
}
function esfera(c, r, f = 14, m = 22) {
  const v = [], i = [];
  for (let a = 0; a <= f; a++) for (let b = 0; b <= m; b++) {
    const t = (a / f) * Math.PI, s = (b / m) * 2 * Math.PI, d = [Math.sin(t) * Math.sin(s), Math.cos(t), Math.sin(t) * Math.cos(s)];
    v.push(...d.map((x, k) => c[k] + x * (r[k] ?? r)));
    if (a < f && b < m) { const o = a * (m + 1) + b; i.push(o, o + m + 1, o + 1, o + 1, o + m + 1, o + m + 2); }
  }
  return { v: V(v), i: new Uint16Array(i) };
}
function dientes(y, alto) {
  const v = [], i = [];
  [0.36, 1.02, 1.6, 2.02].forEach((x, k) => [-1, 1].forEach((l) => {
    const e = esfera([x * l, y, 4.15 - x * x * 0.42], [[0.36, 0.3, 0.32, 0.3][k], alto, 0.22], 8, 10), o = v.length / 3;
    v.push(...e.v); i.push(...[...e.i].map((q) => q + o));
  }));
  return { v: V(v), i: new Uint16Array(i) };
}
/** Tubo con punta de flecha a lo largo de unos puntos. */
function flecha(ps, r = 0.27, punta = true) {
  const v = [], c = [], i = [], M = 10, total = ps.length;
  const larg = [0]; for (let k = 1; k < total; k++) larg.push(larg[k - 1] + Math.hypot(...resta(ps[k], ps[k - 1])));
  const L = larg[total - 1], cab = punta ? Math.min(r * 6.5, L * 0.55) : 0;
  const en = (s) => { let k = 1; while (k < total - 1 && larg[k] < s) k++; const f = (s - larg[k - 1]) / (larg[k] - larg[k - 1] || 1); return suma(ps[k - 1], resta(ps[k], ps[k - 1]), f); };
  const S = []; const pasos = Math.max(6, Math.round((L - cab) * 2.5));
  for (let k = 0; k <= pasos; k++) S.push([((L - cab) * k) / pasos, k ? r : r * 0.6]);
  if (punta) S.push([L - cab, r * 2.7], [L, 0.01]);
  S.forEach(([s, rad], k) => {
    const p = en(s), t = unidad(resta(en(Math.min(L, s + 0.05)), en(Math.max(0, s - 0.05))));
    const u = unidad(cruz(t, Math.abs(t[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), w = cruz(t, u);
    for (let m = 0; m <= M; m++) {
      const a = (m / M) * 2 * Math.PI; v.push(...suma(suma(p, u, Math.cos(a) * rad), w, Math.sin(a) * rad)); c.push(s / 5);
      if (k < S.length - 1 && m < M) { const o = k * (M + 1) + m; i.push(o, o + 1, o + M + 1, o + 1, o + M + 2, o + M + 1); }
    }
  });
  return { v: V(v), i: new Uint16Array(i), c };
}

/** Crea un maniquí sobre un canvas. Devuelve { pinta(estado), tamano(), libera() }. */
export async function crear(canvas) {
  const M = await cargarModelo();
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) throw new Error("sin WebGL");
  const prog = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(prog, o);
  }
  ["p", "n", "c"].forEach((a, i) => gl.bindAttribLocation(prog, i, a));
  gl.linkProgram(prog); gl.useProgram(prog);
  const U = Object.fromEntries(["vista", "modelo", "proy", "cuerpo", "tipo", "dentro", "corte", "plano", "flujo"].map((u) => [u, gl.getUniformLocation(prog, u)]));

  const pieza = ({ v, i }, color, n = normales(v, i)) => {
    const k = v.length / 3, c = V(k * 4);
    for (let j = 0; j < k; j++) c.set(typeof color === "function" ? color(j, v, n) : [...color, 1], j * 4);
    const b = [v, n, c].map((d) => { const x = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); return x; });
    const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
    return { b, e, n: i.length, v, i, nor: n, c, suelta: () => [...b, e].forEach((x) => gl.deleteBuffer(x)) };
  };
  const sube = (pz, cual, d) => { gl.bindBuffer(gl.ARRAY_BUFFER, pz.b[cual]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); };
  const { cabeza, cuerpo, mano, oreja } = M.partes, Z = M.zonas;
  const pz = {
    cabeza: pieza({ v: cabeza.v.slice(), i: cabeza.i }, PIEL),
    cuerpo: pieza(cuerpo, (j) => [...PIEL, cuerpo.sombra[j] / 255]),
    mano: pieza(mano, lin("#DDD6CB")),
    oreja: pieza(oreja, PIEL),
    dientes: pieza(dientes(-4.0, 0.56), DIENTE), abajo: pieza(dientes(-4.85, 0.42), DIENTE),
    lengua: pieza(esfera([0, -5.0, 1.9], [1.6, 0.6, 1.9]), LENGUA),
  };
  pz.lenguaArriba = pieza(esfera([0, -4.7, 2.3], [1.5, 1.35, 1.25], 20, 28), LENGUA);
  pz.fondo = pieza(esfera([0, -5, 0.9], [3.4, 3.4, 1.1]), [0.02, 0.006, 0.006]);
  const espejo = ({ v, i }) => { const w = v.slice(), k = i.slice(); for (let a = 0; a < w.length; a += 3) w[a] = -w[a]; for (let t = 0; t < k.length; t += 3) [k[t + 1], k[t + 2]] = [k[t + 2], k[t + 1]]; return { v: w, i: k }; };
  pz.oreja_d = pieza(espejo(oreja), PIEL); pz.mano_i = pieza(espejo(mano), lin("#DDD6CB"));
  pz.globos = M.globos.map(([x, y, z, r]) => pieza(esfera([x, y, z], r, 48, 64), (j, v) => {
    const d = Math.hypot(v[j * 3] - x * 0.985, v[j * 3 + 1] - y); const fr = v[j * 3 + 2] > z;
    return fr && d < 0.27 ? [0.01, 0.01, 0.012, 1] : fr && d < 0.62 ? [...lin("#4B3A30"), 1] : [...lin("#EFECE6"), 1];
  }));

  /** Punto de la piel más cercano y su normal, suavizados. */
  const nCuerpo = pz.cuerpo.nor, nCabeza = normales(cabeza.v, cabeza.i);
  function piel(q) {
    let mejor = 1e9; const cerca = [];
    for (const [v, n, s] of [[cabeza.v, nCabeza, 1], [cuerpo.v, nCuerpo, 1]]) for (let k = 0; k < v.length; k += 3) {
      const d = Math.hypot(v[k] - q[0], v[k + 1] - q[1], v[k + 2] - q[2]) * s; if (d < mejor) mejor = d; if (d < 7) cerca.push([d, v, n, k]);
    }
    let w = 0, p = [0, 0, 0], m = [0, 0, 0];
    for (const [d, v, n, k] of cerca) { const g = Math.exp(-((d - mejor) ** 2) / 1.1); w += g; for (let j = 0; j < 3; j++) { p[j] += v[k + j] * g; m[j] += n[k + j] * g; } }
    return { p: p.map((x) => x / w), n: unidad(m) };
  }
  const caminos = new Map(), flechas = new Map();
  /** Camino suave pegado a la piel que pasa por unos puntos. */
  function camino(ps) {
    const clave = JSON.stringify(ps); if (caminos.has(clave)) return caminos.get(clave);
    const n = 28, sal = [];
    for (let k = 0; k <= n; k++) {
      const s = (k / n) * (ps.length - 1), a = Math.min(ps.length - 2, Math.floor(s)), f = s - a;
      const [p0, p1, p2, p3] = [ps[Math.max(0, a - 1)], ps[a], ps[a + 1], ps[Math.min(ps.length - 1, a + 2)]];
      sal.push(piel([0, 1, 2].map((j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * f + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * f * f + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * f ** 3))));
    }
    caminos.set(clave, sal); return sal;
  }
  const enCamino = (c, s) => { const x = Math.min(0.9999, Math.max(0, s)) * (c.length - 1), a = Math.floor(x), f = x - a; return { p: suma(c[a].p, resta(c[a + 1].p, c[a].p), f), n: unidad(suma(c[a].n, resta(c[a + 1].n, c[a].n), f)) }; };

  function dibuja(p, modelo = IDENTIDAD, op = {}) {
    gl.uniformMatrix4fv(U.modelo, false, modelo);
    gl.uniform1f(U.tipo, op.tipo ?? 0); gl.uniform1f(U.plano, op.plano ? 1 : 0); gl.uniform1f(U.flujo, op.flujo ?? 0);
    gl.uniform2fv(U.corte, op.corte ?? [-999, -998]);
    [3, 3, 4].forEach((t, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, p.b[i]); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, t, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.e); 
    if (op.corte) { // se difumina: primero solo la profundidad, para que no se transparente la parte de atrás
      gl.colorMask(false, false, false, false); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_SHORT, 0); gl.colorMask(true, true, true, true);
    }
    gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_SHORT, 0);
  }

  const vc = pz.cabeza.v, cc = pz.cabeza.c; let ultimoColor;
  // Cejas: dos tiras con grosor que siguen a la piel
  const FILA = [[107, 55], [66, 65], [105, 52], [63, 53], [70, 46]], GRUESO = [0.3, 0.42, 0.42, 0.3, 0.06], PC = 16, MC = 8;
  const cejas = [FILA, FILA.map((f) => f.map((i) => ({ 107: 336, 55: 285, 66: 296, 65: 295, 105: 334, 52: 282, 63: 293, 53: 283, 70: 300, 46: 276 })[i]))].map((fila) => {
    const i = []; for (let a = 0; a < PC; a++) for (let b = 0; b < MC; b++) { const o = a * MC + b, q = a * MC + ((b + 1) % MC); i.push(o, q, o + MC, q, q + MC, o + MC); }
    return { fila, p: pieza({ v: V((PC + 1) * MC * 3), i: new Uint16Array(i) }, CEJA) };
  });
  function ponCeja({ fila, p }) {
    const c = fila.map(([a, b]) => [0, 1, 2].map((j) => vc[a * 3 + j] * 0.45 + vc[b * 3 + j] * 0.55)), m = fila.map(([a]) => [0, 1, 2].map((j) => pz.cabeza.nor[a * 3 + j]));
    for (let a = 0; a <= PC; a++) {
      const s = (a / PC) * 4, k = Math.min(3, Math.floor(s)), f = s - k, q = (L, i) => L[Math.min(4, Math.max(0, i))];
      const cr = (L) => [0, 1, 2].map((j) => { const [p0, p1, p2, p3] = [q(L, k - 1)[j], q(L, k)[j], q(L, k + 1)[j], q(L, k + 2)[j]]; return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3); });
      const o = cr(c), n = unidad(cr(m)), t = unidad(resta(q(c, k + 1), q(c, k))), u = unidad(cruz(n, t)), g = (GRUESO[k] + (GRUESO[k + 1] - GRUESO[k]) * f) * Math.min(1, 0.35 + a / 3);
      for (let b = 0; b < MC; b++) { const w = (b / MC) * 2 * Math.PI; p.v.set(suma(suma(o, u, Math.cos(w) * g), n, Math.sin(w) * 0.13 + 0.03), (a * MC + b) * 3); }
    }
    normales(p.v, p.i, p.nor); sube(p, 0, p.v); sube(p, 1, p.nor);
  }
  function pinta(e) {
    const { cara = {}, zonas = {}, camara = {}, atras = 0, respira = 0, barriga = 0, manos = [], flechas: fl = [], reloj = 0 } = e;
    // Deformar la cara
    vc.set(cabeza.v);
    for (const [k, peso] of Object.entries(cara)) {
      const c = M.campos[k]; if (!c || k === "mandibula" || !peso) continue;
      for (let a = 0; a < c.i.length; a++) { const j = c.i[a] * 3; vc[j] += c.d[a * 3] * peso; vc[j + 1] += c.d[a * 3 + 1] * peso; vc[j + 2] += c.d[a * 3 + 2] * peso; }
    }
    const [ey, ez] = M.eje, ang = (cara.mandibula ?? 0) * 0.44;
    if (ang) { const c = M.campos.mandibula; for (let a = 0; a < c.i.length; a++) {
      const j = c.i[a] * 3, g = ang * c.d[a * 3], y = vc[j + 1] - ey, z = vc[j + 2] - ez;
      vc[j + 1] = ey + y * Math.cos(g) - z * Math.sin(g); vc[j + 2] = ez + y * Math.sin(g) + z * Math.cos(g);
    } }
    normales(vc, cabeza.i, pz.cabeza.nor);
    const color = JSON.stringify(zonas);
    if (color !== ultimoColor) {
      ultimoColor = color; const activas = Object.entries(zonas).filter(([z]) => Z[z]);
      for (let j = 0; j < vc.length / 3; j++) {
        let k = 0; for (const [z, f] of activas) k = Math.max(k, (Z[z][j] / 255) * f);
        const l = (Z.labios[j] / 255) * 0.8;
        for (let q = 0; q < 3; q++) { const c = PIEL[q] + (LABIO[q] - PIEL[q]) * l; cc[j * 4 + q] = c + (VIVO[q] - c) * k * 0.82; }
        cc[j * 4 + 3] = 1;
      }
      sube(pz.cabeza, 2, cc);
    }
    cejas.forEach(ponCeja);
    sube(pz.cabeza, 0, vc); sube(pz.cabeza, 1, pz.cabeza.nor);

    // Cámara
    const { giro = 0, alza = 0, dist = 74, mira = [0, 0, -1], campo = 24, corte = [-24, -13] } = camara;
    const [w, h] = [canvas.width, canvas.height], g = (giro * Math.PI) / 180, a = (alza * Math.PI) / 180;
    const atrasV = [Math.sin(g) * Math.cos(a), Math.sin(a), Math.cos(g) * Math.cos(a)], der = unidad(cruz([0, 1, 0], atrasV)), arr = cruz(atrasV, der);
    const ojo = suma(mira, atrasV, dist), f = 1 / Math.tan((campo * Math.PI) / 360), asp = w / h, [c1, c2] = [5, 300];
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE);
    gl.uniformMatrix4fv(U.vista, false, V([der[0], arr[0], atrasV[0], 0, der[1], arr[1], atrasV[1], 0, der[2], arr[2], atrasV[2], 0, -punto(der, ojo), -punto(arr, ojo), -punto(atrasV, ojo), 1]));
    gl.uniformMatrix4fv(U.proy, false, V([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (c2 + c1) / (c1 - c2), -1, 0, 0, (2 * c2 * c1) / (c1 - c2), 0]));
    gl.uniform4f(U.cuerpo, atras, respira, barriga, 0); gl.uniform3f(U.dentro, 0.16, 0.07, 0.07);

    const cab = base([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, atras]);
    dibuja(pz.cabeza, cab); dibuja(pz.oreja, cab); dibuja(pz.oreja_d, cab); pz.globos.forEach((x) => dibuja(x, cab)); cejas.forEach((x) => dibuja(x.p, cab));
    if (ang > 0.02) {
      dibuja(pz.fondo, cab); dibuja(pz.dientes, cab);
      const [c, s] = [Math.cos(ang), Math.sin(ang)]; // los de abajo giran con la mandíbula
      const baja = (por(cab, V([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, ey - ey * c + ez * s, ez - ey * s - ez * c, 1]))); dibuja(pz.abajo, baja); dibuja(cara.lengua ? pz.lenguaArriba : pz.lengua, cara.lengua ? cab : baja);
    }
    dibuja(pz.cuerpo, IDENTIDAD, { tipo: 1, corte });

    for (const f of fl) {
      const clave = JSON.stringify([f.piel, f.puntos, f.r, f.punta, f.sale, f.hasta]);
      if (!flechas.has(clave)) {
        const ps = f.puntos ?? camino(f.piel).slice(0, Math.round(29 * (f.hasta ?? 1))).map((x) => suma(x.p, x.n, f.sale ?? 0.9)), t = flecha(ps, f.r, f.punta !== false);
        const col = f.tinta ? TINTA : ROJO; flechas.set(clave, pieza(t, (j) => [...col, t.c[j]]));
      }
      dibuja(flechas.get(clave), f.cabeza ? cab : IDENTIDAD, { plano: 1, flujo: f.quieta ? 0 : reloj * 0.5 });
    }
    gl.enable(gl.CULL_FACE);
    for (const m of manos) {
      const { p, n } = enCamino(camino(m.camino), m.s), izq = m.lado === "i";
      const y = unidad(suma(m.dedos, n, -punto(m.dedos, n))), x = cruz(y, n), sep = (m.separa ?? 0) + 0.75;
      const z = unidad(suma(n, y, m.inclina ?? 0.3)), y2 = unidad(cruz(z, x)), loc = [m.dx ?? (izq ? -0.9 : 0.9), 5.6, -0.3];
      const t = [0, 1, 2].map((j) => p[j] + n[j] * sep - (x[j] * loc[0] + y2[j] * loc[1] + z[j] * loc[2]));
      dibuja(izq ? pz.mano_i : pz.mano, base(x, y2, z, t), { tipo: 2, corte: [-15.5, -8] });
    }
  }
  return {
    pinta,
    tamano() { const f = Math.min(2.5, devicePixelRatio || 1), [w, h] = [canvas.clientWidth * f, canvas.clientHeight * f].map(Math.round); if (w && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; } },
    libera() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
