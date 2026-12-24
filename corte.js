// Corte de perfil de la boca para el mewing: piel, hueso, dientes y una lengua que se mueve.
// Medidas en cm sobre el mismo perfil del maniquí: x hacia delante (nariz), y hacia arriba.
const PERFIL = [[3.4, 8.6], [4.19, 7.85], [5.02, 6.34], [5.31, 4.86], [5.21, 3.94], [5.27, 3.14], [5.81, 2.34], [6.33, 1.61], [6.8, 0.95], [7.24, 0.24], [7.52, -0.45], [7.44, -1.02], [7.13, -1.44], [6.66, -1.75], [6.1, -2.08], [5.86, -2.65], [5.95, -3.4], [5.87, -3.81], [5.63, -4.04], [5.3, -4.24], [5.45, -4.61], [5.52, -4.94], [5.45, -5.3], [5.11, -5.97], [5.08, -6.94], [5.1, -7.88], [4.83, -8.6], [3.77, -9.25], [2.2, -9.7], [0.8, -10.3], [0.15, -11.6], [0, -15], [-5, -16.5], [-11.5, -16], [-12, -4], [-11, 9], [-4, 10]];
const AIRE = [[6.75, -2.6], [6.45, -1.4], [5.7, 0.1], [4.5, 1.5], [2.5, 2.3], [0, 2.2], [-2.2, 1.4], [-3.7, 0.1], [-4.4, -1.6], [-4.6, -4], [-4.6, -7], [-4.5, -10], [-4.5, -15], [-3.2, -15], [-3.15, -11], [-3.1, -9.2], [-2.6, -8.1], [-1, -7.5], [1.2, -6.9], [2.6, -6.3], [3.2, -5.5], [3.65, -4.7], [3.75, -4.1], [3.4, -3.1], [2.75, -2.45], [1.4, -1.75], [0, -1.5], [-1.4, -1.6], [-2.6, -2.4], [-3.4, -3.5], [-3.75, -3.75], [-3.85, -2.9], [-3.1, -1.5], [-2, -0.65], [0, -0.35], [2, -0.45], [4, -0.9], [5.2, -1.6], [5.75, -2.7]];
const PALADAR = [[4.25, -1.4], [4.15, -2.35], [3.5, -2.45], [2.8, -1.95], [1.5, -1.35], [0, -1.12], [-1.5, -1.2], [-1.6, -0.88], [0, -0.68], [2, -0.76], [3.6, -1.05]];
const HUESO = [[3.6, -5.5], [4.25, -5.6], [4.25, -6.6], [4.45, -7.9], [4.0, -8.7], [3.3, -8.4], [3.1, -7.2]];
// Postura de la lengua: 14 puntos, de la punta hacia atrás y vuelta por debajo
const ABAJO = [[-3.0, -8.6], [-1, -8.4], [1.2, -7.7], [2.4, -7.0]];
const LENGUA = {
  baja: [[3.1, -5.35], [2.6, -4.75], [1.4, -4.3], [0, -4.05], [-1.4, -4.05], [-2.5, -4.5], [-3.2, -5.4], [-3.45, -6.8], ...ABAJO, [2.9, -6.3], [3.15, -5.8]],
  punta: [[3.35, -3.3], [2.9, -2.72], [2.1, -2.95], [0.6, -3.55], [-1.2, -3.9], [-2.5, -4.4], [-3.2, -5.4], [-3.45, -6.8], ...ABAJO, [2.75, -5.6], [3.2, -4.1]],
  entera: [[3.35, -3.3], [2.8, -2.52], [1.4, -1.8], [0, -1.55], [-1.4, -1.65], [-2.55, -2.45], [-3.3, -3.75], [-3.55, -6.2], ...ABAJO, [2.75, -5.6], [3.2, -4.1]],
};
const N = { piel: 56, aire: 64, lengua: 36, paladar: 16, hueso: 12, flujo: 18 };
const FLUJO = [[7.6, -3.5], [6.5, -2.2], [5.6, -0.6], [3.9, 0.7], [1.5, 1.0], [-1.2, 0.7], [-3.1, -0.4], [-4.1, -2.4], [-4.25, -5], [-4.1, -8], [-3.95, -12.6]];

/** n puntos repartidos por una curva suave (cerrada o abierta) que pasa por los puntos dados. */
function curva(p, n, cerrada = true) {
  const L = p.length, q = (i) => cerrada ? p[(i + L) % L] : p[Math.min(L - 1, Math.max(0, i))], fino = [];
  for (let a = 0; a < (cerrada ? L : L - 1); a++) for (let k = 0; k < 12; k++) {
    const f = k / 12, [A, B, C, D] = [q(a - 1), q(a), q(a + 1), q(a + 2)];
    fino.push([0, 1].map((j) => 0.5 * (2 * B[j] + (C[j] - A[j]) * f + (2 * A[j] - 5 * B[j] + 4 * C[j] - D[j]) * f * f + (3 * B[j] - A[j] - 3 * C[j] + D[j]) * f ** 3)));
  }
  fino.push(cerrada ? fino[0] : p[L - 1]);
  // Más puntos donde la curva gira; los tramos largos y rectos casi no gastan
  const s = [0];
  for (let i = 1; i < fino.length; i++) {
    const [x, y] = [fino[i][0] - fino[i - 1][0], fino[i][1] - fino[i - 1][1]], z = fino[i + 1] ?? fino[1], [x2, y2] = [z[0] - fino[i][0], z[1] - fino[i][1]];
    s.push(s[i - 1] + Math.min(0.06, Math.hypot(x, y)) + 0.5 * Math.abs(Math.atan2(x * y2 - y * x2, x * x2 + y * y2)));
  }
  const sal = []; let i = 1;
  for (let k = 0; k < n; k++) {
    const m = (s.at(-1) * k) / (cerrada ? n : n - 1); while (i < s.length - 1 && s[i] < m) i++;
    const f = (m - s[i - 1]) / (s[i] - s[i - 1] || 1); sal.push(fino[i - 1][0] + (fino[i][0] - fino[i - 1][0]) * f, fino[i - 1][1] + (fino[i][1] - fino[i - 1][1]) * f);
  }
  return new Float32Array(cerrada ? [...sal, sal[0], sal[1]] : sal);
}

const poli = (n, v) => `vec3 ${n}(vec2 p){ float d = 1e9, s = 1.0; vec2 m = vec2(0.0);
  for (int i = 0; i < ${v}; i++) { vec2 a = ${n}P[i], b = ${n}P[i + 1], e = b - a, w = p - a, q = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
    float k = dot(q, q); if (k < d) { d = k; m = q; }
    bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; }
  d = sqrt(d); return vec3(s * d, s * m / max(d, 1e-5)); }`;
const FS = `precision highp float;
varying vec2 P; uniform float px, reloj, contacto, aire, sentido;
uniform vec2 pielP[${N.piel + 1}], aireP[${N.aire + 1}], lenguaP[${N.lengua + 1}], paladarP[${N.paladar + 1}], huesoP[${N.hueso + 1}], flujoP[${N.flujo}];
uniform vec4 flechas[3]; uniform vec3 fuerza;
${Object.entries(N).filter(([k]) => k !== "flujo").map(([k, v]) => poli(k, v)).join("\n")}
float cubre(float d){ return clamp(0.5 - d / px, 0.0, 1.0); }
vec3 luz(vec3 c, vec3 n){
  vec3 L = normalize(vec3(-0.55, 0.62, 0.66));
  float k = pow(clamp(dot(n, L) * 0.62 + 0.38, 0.0, 1.0), 1.35), r = clamp(dot(n, normalize(vec3(0.8, 0.05, 0.5))), 0.0, 1.0);
  float b = pow(clamp(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0, 1.0), 26.0);
  return c * (k * vec3(1.05, 1.0, 0.94) * 1.06 + r * vec3(0.55, 0.62, 0.75) * 0.2 + (n.y * 0.5 + 0.5) * 0.16 + 0.05) + b * 0.10;
}
vec3 bulto(vec3 d, float r){ float t = 1.0 - clamp(-d.x / r, 0.0, 1.0); return vec3(d.yz * t, sqrt(max(0.0, 1.0 - t * t)) + 0.05); }
vec3 capsula(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 e = b - a, w = p - a; float h = clamp(dot(w, e) / dot(e, e), 0.0, 1.0); vec2 q = w - e * h; float l = length(q); return vec3(l - mix(ra, rb, h), q / max(l, 1e-5)); }
void main(){
  vec3 dp = piel(P), da = aire_(P), dl = lengua(P), db = paladar(P), dh = hueso(P);
  float a = cubre(dp.x) * smoothstep(-14.2, -11.6, P.y) * smoothstep(-9.6, -7.2, P.x) * (1.0 - smoothstep(2.6, 4.9, P.y));
  if (a < 0.004) discard;
  // Carne cortada, con el borde de piel
  vec3 c = mix(vec3(0.50, 0.245, 0.20), vec3(0.60, 0.545, 0.475), smoothstep(-0.62, -0.42, dp.x));
  vec3 col = luz(c, normalize(bulto(dp, 0.6)));
  // Hueso
  col = mix(col, luz(vec3(0.80, 0.70, 0.54), normalize(bulto(db, 0.3))), cubre(db.x));
  col = mix(col, luz(vec3(0.80, 0.70, 0.54), normalize(bulto(dh, 0.4))), cubre(dh.x));
  // Hueco del aire: pared iluminada abajo a la derecha y sombra arriba a la izquierda
  vec3 pared = bulto(da, 0.5); pared.xy = -pared.xy;
  vec3 h = luz(mix(vec3(0.34, 0.10, 0.085), vec3(0.070, 0.022, 0.022), smoothstep(0.0, 1.0, -da.x)), normalize(pared));
  h *= 1.0 - 0.55 * exp(-max(dl.x, 0.0) * 2.2);
  col = mix(col, h, cubre(da.x));
  col = mix(col, vec3(0.05, 0.015, 0.015), cubre(capsula(P, vec2(3.7, -4.24), vec2(5.9, -4.24), 0.05, 0.05).x)); // labios cerrados
  // Aire que pasa por la nariz
  if (aire > 0.0) {
    float d = 1e9, s = 0.0, t = 0.0;
    for (int i = 0; i < ${N.flujo - 1}; i++) { vec2 u = flujoP[i], e = flujoP[i + 1] - u; float l = length(e), k = clamp(dot(P - u, e) / (l * l), 0.0, 1.0), q = length(P - u - e * k); if (q < d) { d = q; s = t + l * k; } t += l; }
    float f = fract((s * sentido - reloj * 2.4) / 1.7), g = 0.20 * smoothstep(0.0, 0.62, f) * (1.0 - smoothstep(0.62, 0.70, f));
    col = mix(col, vec3(0.93, 0.93, 0.90), cubre(d - g) * aire * step(0.02, g) * smoothstep(-12.4, -10.5, P.y));
  }
  // Lengua
  float li = cubre(dl.x) * smoothstep(0.1, 1.5, P.y + 8.7 - (P.x + 3.0) * 0.36); // la base se funde con la carne
  col = mix(col, luz(vec3(0.62, 0.16, 0.14), normalize(bulto(dl, 1.5))), li);
  // Dientes: los de abajo no llegan a tocar los de arriba
  vec3 t1 = capsula(P, vec2(3.95, -2.55), vec2(4.12, -4.0), 0.42, 0.24), t2 = capsula(P, vec2(3.80, -5.75), vec2(3.92, -4.72), 0.36, 0.22);
  col = mix(col, luz(vec3(0.90, 0.88, 0.83), normalize(bulto(t1, 0.36))), cubre(t1.x));
  col = mix(col, luz(vec3(0.90, 0.88, 0.83), normalize(bulto(t2, 0.32))), cubre(t2.x));
  // Zona donde la lengua toca el paladar
  float roce = exp(-pow(abs(dl.x) / 0.2, 2.0)) * (1.0 - smoothstep(0.08, 0.6, abs(da.x))) * step(-3.3, P.x) * step(-3.4, P.y) * contacto;
  col = mix(col, vec3(0.97, 0.95, 0.88), roce);
  // Flechas
  for (int i = 0; i < 3; i++) {
    vec2 o = flechas[i].xy, v = flechas[i].zw - o; float l = max(length(v), 0.01); vec2 u = v / l, q = P - o; float x = dot(q, u), y = abs(dot(q, vec2(-u.y, u.x)));
    float palo = max(y - 0.13, max(-x, x - l + 0.5)), pico = max(x - l, (y - (l - x) * 0.62) * 0.85); pico = max(pico, l - 0.62 - x);
    float f = i == 0 ? fuerza.x : i == 1 ? fuerza.y : fuerza.z; col = mix(col, vec3(0.93, 0.92, 0.88), cubre(min(palo, pico)) * f);
  }
  gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.4545)) * a, a);
}`.replace(/vec3 aire\(vec2/, "vec3 aire_(vec2");

/** Crea el corte sobre un canvas. Devuelve { pinta(estado), tamano() }. */
export function crearCorte(canvas) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) throw new Error("sin WebGL");
  const prog = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, "attribute vec2 p; varying vec2 P; uniform float asp; void main(){ P = vec2(p.x * 8.7 * asp + 8.2 - 8.7 * asp, p.y * 8.7 - 4.9); gl_Position = vec4(p, 0.0, 1.0); }"], [gl.FRAGMENT_SHADER, FS]]) {
    const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(prog, o);
  }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const U = (n) => gl.getUniformLocation(prog, n), u = Object.fromEntries(["px", "reloj", "contacto", "aire", "sentido", "flechas", "fuerza", "lenguaP", "asp"].map((n) => [n, U(n)]));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  for (const [n, d] of [["piel", PERFIL], ["aire", AIRE], ["paladar", PALADAR], ["hueso", HUESO]]) gl.uniform2fv(U(`${n}P`), curva(d, N[n]));
  gl.uniform2fv(U("flujoP"), curva(FLUJO, N.flujo, false));
  return {
    pinta({ lengua = {}, contacto = 0, aire = 0, sentido = 1, flechas = [], reloj = 0 }) {
      const { punta = 0, entera = 0 } = lengua;
      const forma = LENGUA.baja.map((b, i) => {
        const e = Math.min(1, Math.max(0, entera * 1.9 - (i < 8 ? i / 7 : 0) * 0.9)); // se pega de delante hacia atrás
        return [0, 1].map((j) => { const m = b[j] + (LENGUA.punta[i][j] - b[j]) * Math.max(punta, entera > 0 ? 1 : 0); return m + (LENGUA.entera[i][j] - m) * e; });
      });
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2fv(u.lenguaP, curva(forma, N.lengua));
      gl.uniform1f(u.px, 17.4 / canvas.height); gl.uniform1f(u.asp, canvas.width / canvas.height); gl.uniform1f(u.reloj, reloj); gl.uniform1f(u.contacto, contacto); gl.uniform1f(u.aire, aire); gl.uniform1f(u.sentido, sentido);
      const f = new Float32Array(12), k = new Float32Array(3); flechas.slice(0, 3).forEach(([de, a, v], i) => { f.set([...de, ...a], i * 4); k[i] = v; });
      gl.uniform4fv(u.flechas, f); gl.uniform3fv(u.fuerza, k); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    tamano() { const f = Math.min(2, devicePixelRatio || 1), [w, h] = [canvas.clientWidth * f, canvas.clientHeight * f].map(Math.round); if (w && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; } },
  };
}
