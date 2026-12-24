// Pinta el muñeco 3D de los ejercicios con WebGL 2, sin librerías: media cara con piel y media con los músculos.
// Medidas en cm: x hacia la izquierda de la persona, y hacia arriba, z hacia quien mira.
// Un punto de la piel se da como [s, y]: s es el ángulo desde la nariz por 9 cm (negativo a la derecha de la persona; la oreja está en 16,7).
const resta = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unidad = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const IDENTIDAD = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
/** Orden de los músculos en el mapa. */
export const MUSCULOS = ["frente", "ojos", "nariz", "sonrisa", "labios", "carrillos", "mandibula", "barbilla", "cuello", "garganta", "nuca"];
const CABEZA = 0, OJO = 1, DIENTE = 2, ENCIA = 3, MANO = 4, FLECHA = 5, CUERPO = 6, LINEA = 7, MAX_ESFERAS = 22;

const VS = `#version 300 es
layout(location=0) in vec4 p; layout(location=1) in vec4 n; layout(location=2) in vec4 r; layout(location=3) in vec4 l;
layout(location=4) in vec4 d1; layout(location=5) in vec4 m1; layout(location=6) in vec4 d2; layout(location=7) in vec4 m2;
uniform mat4 vp, modelo; uniform float esc, escR, atras, lado; uniform vec4 peso, muneca; uniform vec2 respira; uniform int tipo;
out vec3 N, P, R; out float A, Sm, B, Ba;
vec3 gira(vec3 v, vec3 e, float a){ return v * cos(a) + cross(e, v) * sin(a) + e * dot(e, v) * (1.0 - cos(a)); }
void main(){
  vec3 q = p.xyz * esc + d1.xyz * peso.z + d2.xyz * peso.w, m = n.xyz + (m1.xyz * peso.x + m2.xyz * peso.y) * 2.0;
  A = clamp(l.x + m1.w * peso.x + m2.w * peso.y, 0.0, 1.0); Sm = clamp(mix(l.y, l.z, lado) + d1.w * peso.x + d2.w * peso.y, 0.0, 1.0); B = l.w; Ba = 0.0; R = r.xyz * escR;
  if (tipo == ${MANO}) { B = smoothstep(-21.0, -13.0, q.y); q = gira(q, muneca.xyz, muneca.w * p.w); m = gira(m, muneca.xyz, muneca.w * p.w); }
  else if (tipo != ${FLECHA} && tipo != ${LINEA}) q.z += atras * smoothstep(-15.0, -6.0, q.y);
  if (tipo == ${CUERPO}) { // la barriga y un poco el pecho se llenan al coger aire
    vec2 c = (q.xy - vec2(0.0, -46.0)) / vec2(11.0, 10.0); float b = exp(-dot(c, c)) * smoothstep(-2.4, 5.6, q.z), t = exp(-pow((q.y + 27.0) / 9.0, 2.0)) * smoothstep(-1.0, 6.0, q.z) * smoothstep(17.0, 9.0, abs(q.x));
    q.z += respira.x * (b * 3.4 + t * 0.7); m.y += respira.x * b * (q.y + 46.0) * 0.03; m.x += respira.x * b * q.x * 0.03; Ba = b * respira.y;
  }
  vec4 w = modelo * vec4(q, 1.0); P = w.xyz; N = mat3(modelo) * m; gl_Position = vp * w;
}`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
in vec3 N, P, R; in float A, Sm, B, Ba; out vec4 o;
uniform vec3 ojo, luz; uniform vec2 corte; uniform float flujo, signo; uniform int tipo, nesf;
uniform float musculo[12], piel[12]; uniform vec4 esf[${MAX_ESFERAS}];
uniform sampler2D mc, mr, pc, pr, gr; uniform sampler2DArray zona;
vec3 lin(float r, float g, float b){ return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
float grupo(ivec2 t){ return musculo[clamp(int(round(texelFetch(gr, t, 0).r * 255.0)), 0, 11)]; }
void main(){
  float a = smoothstep(corte.x, corte.y, P.y) * B; if (tipo >= ${FLECHA} && tipo != ${CUERPO}) a = 1.0;
  if (a < 0.004) discard;
  vec3 n = normalize(N), v = normalize(ojo - P); if (!gl_FrontFacing) n = -n;
  float gloss = 0.16, dureza = 24.0, esPiel = 0.0, oc = A, tapa = 1.0; vec3 b;
  if (tipo == ${CABEZA}) {
    float rho = max(length(R.xz - vec2(0.0, 2.0)), 0.5), s = atan(abs(R.x), R.z - 2.0) * 9.0, sg = R.x < 0.0 ? -1.0 : 1.0;
    vec2 uv = vec2(s / 28.27433, (15.0 - R.y) / 35.0);
    vec3 ds = vec3((R.z - 2.0) / rho, 0.0, -R.x / rho) * 9.0 / rho * sg, dy = vec3(0.0, 1.0, 0.0);
    ds -= n * dot(ds, n); dy -= n * dot(dy, n);
    float oreja = pow((s - 16.7) / 2.5, 2.0) + pow((R.y - 0.75) / 3.7, 2.0);
    float bajo = R.y + 14.6 - 4.6 * smoothstep(5.0, 17.0, s), fin = min((oreja - 1.0) * 1.6, bajo);
    // las derivadas se piden fuera del if: dentro no están definidas
    vec3 tm = texture(mc, uv).rgb, hm = texture(mr, uv).rgb, tp = texture(pc, uv).rgb, hp = texture(pr, uv).rgb;
    if (R.x > 0.0 && fin > 0.0) {
      vec2 g = (hm.rg - 0.5) * 2.4; n = normalize(n - 0.85 * (g.x * ds + g.y * dy));
      ivec2 z = textureSize(gr, 0); vec2 x = uv * vec2(z) - 0.5; ivec2 i = ivec2(floor(x)); vec2 f = fract(x);
      float on = mix(mix(grupo(i), grupo(i + ivec2(1, 0)), f.x), mix(grupo(i + ivec2(0, 1)), grupo(i + ivec2(1, 1)), f.x), f.y);
      float d = tm.r / 0.62; vec3 apag = lin(150.0, 124.0, 117.0), viv = lin(196.0, 34.0, 24.0), ten = lin(214.0, 204.0, 190.0);
      b = mix(ten * (0.35 + 0.65 * tm.r / 0.8), mix(apag, viv, on) * pow(d, mix(1.7, 2.1, on)), tm.g); oc *= mix(1.0, hm.b, 0.75);
      gloss = mix(0.30, 0.42, tm.g); dureza = 38.0;
      float w = R.x + 0.012 * sin(R.y * 9.0); // canto de la piel cortada
      vec3 canto = mix(lin(226.0, 196.0, 178.0), lin(178.0, 96.0, 84.0), smoothstep(0.03, 0.15, w));
      b = mix(canto, b, smoothstep(0.13, 0.17, w)); b = mix(lin(200.0, 140.0, 125.0), b, smoothstep(0.06, 0.12, fin));
    } else {
      vec2 g = (hp.rg - 0.5) * 1.2; n = normalize(n - 0.9 * (g.x * ds + g.y * dy));
      vec3 u = vec3(uv, 0.0); float rj = dot(texture(zona, u), vec4(piel[1], piel[2], piel[3], piel[4])) + dot(texture(zona, u + vec3(0.0, 0.0, 1.0)), vec4(piel[5], piel[6], piel[7], piel[8])) + dot(texture(zona, u + vec3(0.0, 0.0, 2.0)).rgb, vec3(piel[9], piel[10], piel[11])); rj *= smoothstep(-14.0, -11.0, R.y);
      b = lin(203.0, 194.0, 184.0) * (0.90 + 0.20 * tp.b); b = mix(b, lin(176.0, 140.0, 130.0), tp.r * 0.75);
      b = mix(b, lin(206.0, 74.0, 56.0), min(rj, 1.0) * 0.50); b = mix(b, lin(70.0, 60.0, 55.0), tp.g * 0.90); gloss = 0.15 + 0.12 * tp.r; esPiel = 1.0;
    }
  } else if (tipo == ${OJO}) {
    vec3 e = vec3(R.x > 0.0 ? 3.10 : -3.10, 3.61, 8.05), d = normalize(R - e), fr = normalize(vec3(R.x > 0.0 ? 0.05 : -0.05, -0.03, 1.0));
    float g = acos(clamp(dot(d, fr), -1.0, 1.0)) * 1.5, an = atan(d.y, d.x), ray = 0.5 + 0.5 * sin(an * 38.0 + 3.0 * sin(an * 7.0));
    vec3 iris = vec3(0.13, 0.075, 0.042), ir = mix(iris * 0.55, iris * 1.5, ray * smoothstep(0.62, 0.25, g));
    b = mix(lin(232.0, 227.0, 220.0), ir * smoothstep(0.68, 0.52, g), smoothstep(0.66, 0.60, g)); b = mix(b, vec3(0.004), smoothstep(0.27, 0.23, g)); gloss = 1.3; dureza = 260.0;
  } else if (tipo == ${DIENTE}) { b = lin(238.0, 232.0, 220.0); gloss = 0.5; dureza = 60.0; }
  else if (tipo == ${ENCIA}) { b = lin(170.0, 92.0, 86.0); gloss = 0.35; }
  else if (tipo == ${MANO}) { b = lin(212.0, 200.0, 188.0); gloss = 0.14; esPiel = 1.0; }
  else if (tipo == ${CUERPO}) { b = mix(lin(203.0, 194.0, 184.0), lin(206.0, 74.0, 56.0), Ba * 0.55); gloss = 0.15; esPiel = 1.0; }
  else if (tipo == ${FLECHA}) { b = lin(222.0, 58.0, 38.0) * (0.85 + 0.45 * smoothstep(0.5, 1.0, sin((R.x - flujo) * 6.2832) * 0.5 + 0.5)); gloss = 0.35; }
  else { o = vec4(0.09, 0.094, 0.1, 1.0); return; }
  if (tipo == ${CABEZA} || tipo == ${CUERPO}) { // sombra de las manos
    float t = 1.0, u = 1.0; for (int i = 0; i < nesf; i++) { vec3 e = esf[i].xyz - P; float d2 = dot(e, e), r = esf[i].w; if (d2 > 90.0) continue; float d = sqrt(d2);
      t *= 1.0 - 0.55 * clamp(r * r / d2, 0.0, 1.0) * smoothstep(-0.2, 0.5, dot(n, e / d)); float al = dot(e, luz), dl = length(e - luz * al); if (al > 0.0) u *= 1.0 - 0.8 * smoothstep(r * 1.5, r * 0.45, dl) * smoothstep(6.0, 1.0, al); }
    float cerca = smoothstep(-16.0, -12.0, P.y); oc *= mix(1.0, t, cerca); tapa = mix(1.0, u, cerca);
  }
  float k = dot(n, luz), dif = tipo == ${CABEZA} || tipo == ${CUERPO} ? clamp((k + 0.18) / 1.18, 0.0, 1.0) : max(k, 0.0); dif *= mix(1.0, Sm, 0.80) * tapa;
  vec3 cielo = mix(vec3(0.30, 0.27, 0.25), vec3(0.62, 0.66, 0.72), n.y * 0.5 + 0.5), atrasL = vec3(-0.85 * signo, 0.1, 0.5);
  vec3 L = vec3(1.32, 1.24, 1.14) * dif + cielo * 0.52 * oc + vec3(0.42, 0.48, 0.58) * max(dot(n, normalize(atrasL)), 0.0) * 0.62 * oc;
  if (esPiel > 0.5) L += vec3(0.10, 0.03, 0.015) * smoothstep(0.35, 0.0, abs(k - 0.02)) * Sm; // la luz que atraviesa la piel
  vec3 r = b * L, h1 = normalize(luz + v), h2 = normalize(normalize(atrasL + vec3(0.0, 0.25, 0.1)) + v); float fre = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  r += gloss * (pow(max(dot(n, h1), 0.0), dureza) * Sm + 0.35 * pow(max(dot(n, h2), 0.0), dureza) * oc) + fre * 0.16 * cielo * oc;
  r = r * (1.0 + r * 0.12) / (1.0 + r * 0.42); o = vec4(pow(clamp(r * 1.12, 0.0, 1.0), vec3(0.4545)) * a, a);
}`;

let archivo;
const dir = (f) => new URL(`modelo/${f}`, import.meta.url);
const trae = async (f) => { const r = await fetch(dir(f)); if (!r.ok) throw new Error(`falta ${f}`); return r; };
const imagen = async (f) => createImageBitmap(await (await trae(f)).blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
const cargar = () => (archivo ??= Promise.all([
  trae("muneco.bin").then((r) => r.arrayBuffer()),
  ...["musculo-color.jpg", "musculo-relieve.jpg", "piel-color.jpg", "piel-relieve.jpg", "grupos.png"].map(imagen),
]).then(([b, ...img]) => {
  const largo = new DataView(b).getUint32(0, true);
  return { b, o: 4 + largo, c: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, largo))), img };
}).catch((e) => { archivo = null; throw e; }));

/** Tubo con punta de flecha a lo largo de unos puntos. */
function tubo(ps, r = 0.17, punta = true) {
  const v = [], n = [], s5 = [], i = [], M = 14, larg = [0]; for (let k = 1; k < ps.length; k++) larg.push(larg[k - 1] + Math.hypot(...resta(ps[k], ps[k - 1])));
  const L = larg.at(-1), cab = punta ? Math.min(r * 8, L * 0.5) : 0, pasos = Math.max(8, Math.round((L - cab) * 3)), S = [[0, 0.001], [0, r]];
  const en = (s) => { let k = 1; while (k < ps.length - 1 && larg[k] < s) k++; return suma(ps[k - 1], resta(ps[k], ps[k - 1]), (s - larg[k - 1]) / (larg[k] - larg[k - 1] || 1)); };
  for (let k = 0; k <= pasos; k++) S.push([((L - cab) * k) / pasos, r]);
  if (punta) S.push([L - cab, r], [L - cab, r * 2.8], [L - cab, r * 2.8], [L, 0.01]); else S.push([L, 0.001]);
  S.forEach(([s, rad], k) => {
    const p = en(s), t = unidad(resta(en(Math.min(L, s + 0.1)), en(Math.max(0, s - 0.1)))), u = unidad(cruz(t, Math.abs(t[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), w = cruz(t, u);
    const cono = punta && k >= S.length - 2, plano = punta && k >= S.length - 4 && !cono;
    for (let m = 0; m <= M; m++) {
      const a = (m / M) * 2 * Math.PI, d = suma(u.map((x) => x * Math.cos(a)), w, Math.sin(a)); v.push(...suma(p, d, rad), 1); s5.push(s / 5, 0, 0, 0);
      n.push(...(plano ? t.map((x) => -x) : cono ? unidad(suma(d, t, 0.35)) : d), 0);
      if (k < S.length - 1 && m < M) { const o = k * (M + 1) + m; i.push(o, o + 1, o + M + 1, o + 1, o + M + 2, o + M + 1); }
    }
  });
  return { v: new Float32Array(v), n: new Float32Array(n), r: new Float32Array(s5), i: new Uint16Array(i) };
}

/** Crea un muñeco sobre un canvas. Devuelve { pinta(estado), tamano(), libera() }. */
export async function crear(canvas) {
  const { b: bytes, o: O, c: C, img } = await cargar();
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) throw new Error("sin WebGL");
  const prog = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(prog, x); }
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(prog).map((x) => gl.getShaderInfoLog(x)).join(" ") || gl.getProgramInfoLog(prog));
  gl.useProgram(prog); const vistos = {}, U = (n) => (vistos[n] ??= gl.getUniformLocation(prog, n));

  // Texturas
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const fino = gl.getExtension("EXT_texture_filter_anisotropic");
  ["mc", "mr", "pc", "pr", "gr"].forEach((u, k) => {
    gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); const g = u === "gr";
    gl.texImage2D(gl.TEXTURE_2D, 0, g ? gl.R8 : gl.RGB8, g ? gl.RED : gl.RGB, gl.UNSIGNED_BYTE, img[k]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (g) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); }
    else { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (fino) gl.texParameterf(gl.TEXTURE_2D, fino.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
    gl.uniform1i(U(u), k);
  });
  gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D_ARRAY, gl.createTexture());
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, C.act, C.act, 3, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(bytes, O + C.activa, C.act * C.act * 12));
  for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, x);
  gl.uniform1i(U("zona"), 5);

  // Mallas
  const bufer = (d, t = gl.ARRAY_BUFFER) => { const x = gl.createBuffer(); gl.bindBuffer(t, x); gl.bufferData(t, d, gl.STATIC_DRAW); return x; };
  const atrib = (k, x, tipo) => { gl.bindBuffer(gl.ARRAY_BUFFER, x); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 4, tipo, tipo !== gl.FLOAT, 0, 0); };
  const i16 = (o, n) => new Int16Array(bytes, O + o, n * 4), i8 = (o, n) => new Int8Array(bytes, O + o, n * 4), u8 = (o, n) => new Uint8Array(bytes, O + o, n * 4), ind = (o, t) => new Uint16Array(bytes, O + o, t);
  for (const k of [2, 4, 5, 6, 7]) gl.vertexAttrib4f(k, 0, 0, 0, 0); // valor de lo que una malla no trae
  gl.vertexAttrib4f(3, 1, 1, 1, 1);
  const malla = (x) => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); atrib(0, bufer(i16(x.v, x.n)), gl.SHORT); atrib(1, bufer(i8(x.nor, x.n)), gl.BYTE); atrib(3, bufer(u8(x.luces, x.n)), gl.UNSIGNED_BYTE); if (x.rep != null) atrib(2, bufer(i16(x.rep, x.n)), gl.SHORT); return vao; };
  const conIndice = (x) => { const vao = malla(x); bufer(ind(x.i, x.t), gl.ELEMENT_ARRAY_BUFFER); return { vao, desde: 0, t: x.t, e: x.e }; };
  const vCab = malla(C), piezas = {}; { // las piezas de la cabeza comparten puntos: un solo índice con tramos
    const total = Object.values(C.piezas).reduce((s, [, t]) => s + t, 0), junto = new Uint16Array(total); let d = 0;
    for (const [k, [o, t]] of Object.entries(C.piezas)) { junto.set(ind(o, t), d); piezas[k] = { vao: vCab, desde: d * 2, t, e: C.e }; d += t; }
    bufer(junto, gl.ELEMENT_ARRAY_BUFFER);
  }
  const cuerpo = conIndice(C.cuerpo), manos3 = Object.fromEntries(Object.entries(C.manos).map(([k, m]) => [k, { ...conIndice(m), ...{ yemas: m.yemas, codo: m.codo, esf: m.esf } }]));
  const gestos = {}; // se preparan la primera vez que hacen falta
  const gesto = (k) => gestos[k] ??= (() => {
    const g = C.gestos[k], i = new Uint16Array(bytes, O + g.i, g.n), d = i16(g.d, g.n), m = i8(g.m, g.n), D = new Int16Array(C.n * 4), M = new Int8Array(C.n * 4);
    for (let a = 0; a < g.n; a++) for (let q = 0; q < 4; q++) { D[i[a] * 4 + q] = d[a * 4 + q]; M[i[a] * 4 + q] = m[a * 4 + q]; }
    gl.bindVertexArray(null); return { d: bufer(D), m: bufer(M), e: g.e };
  })();

  // La piel como rejilla (ángulo, altura) -> radio: por ahí van las manos y las flechas
  const [NS, NY] = C.rejilla, radio = new Uint16Array(bytes, O + C.radio, NS * NY);
  const R = (s, y) => { const a = Math.min(NS - 1.001, Math.max(0, (Math.abs(s) / (Math.PI * 9)) * (NS - 1))), c = Math.min(NY - 1.001, Math.max(0, ((y + 19) / 34) * (NY - 1))), i = Math.floor(a), j = Math.floor(c), f = a - i, g = c - j, r = (u, w) => radio[(j + w) * NS + i + u] / 1000; return (r(0, 0) * (1 - f) + r(1, 0) * f) * (1 - g) + (r(0, 1) * (1 - f) + r(1, 1) * f) * g; };
  const xyz = (s, y) => { const r = R(s, y), a = s / 9; return [Math.sin(a) * r, y, 2 + Math.cos(a) * r]; };
  /** Punto de la piel y su normal, promediada en `h` cm. */
  const piel = ([s, y], h) => { const n = unidad(cruz(resta(xyz(s + h, y), xyz(s - h, y)), resta(xyz(s, y + h), xyz(s, y - h)))); return { p: xyz(s, y), n }; };
  const curva = (ps, u) => {
    const s = Math.min(0.9999, Math.max(0, u)) * (ps.length - 1), a = Math.floor(s), f = s - a, q = (k) => ps[Math.min(ps.length - 1, Math.max(0, k))], [p0, p1, p2, p3] = [q(a - 1), q(a), q(a + 1), q(a + 2)];
    return p1.map((_, j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * f + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * f * f + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * f ** 3));
  };

  const flechas = new Map();
  function flecha(f) {
    const clave = JSON.stringify([f.piel, f.puntos, f.r, f.sale, f.linea]); if (flechas.has(clave)) return flechas.get(clave);
    let ps = f.puntos;
    if (f.piel) {
      ps = Array.from({ length: 48 }, (_, k) => { const x = piel(curva(f.piel, k / 47), 0.8); return suma(x.p, x.n, f.sale ?? 0.6); });
      for (let v = 0; v < 8; v++) ps = ps.map((p, k) => (k && k < ps.length - 1 ? p.map((x, j) => (ps[k - 1][j] + 2 * x + ps[k + 1][j]) / 4) : p));
    }
    const t = tubo(ps, f.r, !f.linea), vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    [t.v, t.n, t.r].forEach((d, k) => atrib(k, bufer(d), gl.FLOAT)); bufer(t.i, gl.ELEMENT_ARRAY_BUFFER);
    const p = { vao, desde: 0, t: t.i.length, e: 1 }; flechas.set(clave, p); return p;
  }

  /** Coloca una mano: dedos sobre el punto del camino (de piel, o en cm si trae `normal`), antebrazo hacia el codo. `dedos` puede girar de un extremo a otro. Se calcula en el lado izquierdo y se refleja para el derecho. */
  function coloca(m) {
    const M = manos3[m.pose ?? "yemas"], { p, n } = m.normal ? { p: curva(m.camino, m.s), n: unidad(m.normal) } : piel(curva(m.camino, m.s), 1.5);
    const dd = m.dedos[0].length ? suma(m.dedos[0], resta(m.dedos[1], m.dedos[0]), m.s) : m.dedos, y = unidad(suma(dd, n, -punto(dd, n))), z = n.map((x) => -x), x = cruz(y, z), sep = 0.78 + (m.separa ?? 0);
    const t = [0, 1, 2].map((j) => p[j] + n[j] * sep - (x[j] * M.yemas[0] + y[j] * M.yemas[1] + z[j] * M.yemas[2])), k = m.lado === "d" ? -1 : 1;
    const c = unidad(m.codo), quiere = [punto(c, x), punto(c, y), punto(c, z)], eje = cruz(M.codo, quiere), ang = Math.min(1.25, Math.atan2(Math.hypot(...eje), punto(M.codo, quiere)));
    const modelo = [x[0] * k, x[1], x[2], 0, y[0] * k, y[1], y[2], 0, z[0] * k, z[1], z[2], 0, t[0] * k, t[1], t[2], 1];
    const esferas = M.esf.map(([a, b2, d, r]) => [0, 1, 2].map((j) => modelo[j] * a + modelo[4 + j] * b2 + modelo[8 + j] * d + modelo[12 + j]).concat(r));
    return { M, modelo, muneca: [...unidad(eje), ang], esferas, k };
  }

  function dibuja(p, tipo, { modelo = IDENTIDAD, muneca = [0, 1, 0, 0], reves = false, escR = 1, difumina = false } = {}) {
    gl.bindVertexArray(p.vao); gl.uniform1i(U("tipo"), tipo); gl.uniform1f(U("esc"), p.e); gl.uniform1f(U("escR"), escR); gl.uniformMatrix4fv(U("modelo"), false, modelo); gl.uniform4fv(U("muneca"), muneca); gl.frontFace(reves ? gl.CW : gl.CCW);
    if (difumina) { gl.colorMask(false, false, false, false); gl.drawElements(gl.TRIANGLES, p.t, gl.UNSIGNED_SHORT, p.desde); gl.colorMask(true, true, true, true); } // primero la profundidad: así no se transparenta lo de atrás
    gl.drawElements(gl.TRIANGLES, p.t, gl.UNSIGNED_SHORT, p.desde);
  }

  function pinta(e) {
    const { cara = {}, musculos = {}, camara = {}, atras = 0, respira = 0, barriga = 0, manos = [], flechas: fl = [], reloj = 0 } = e;
    const { giro = 0, alza = 0, dist = 74, mira = [0, 0, 3], campo = 24, corte = [-19, -14], luz } = camara, [w, h] = [canvas.width, canvas.height], lado = camara.lado ?? (w > h * 1.15 ? 0.17 : 0); // apaisado: deja sitio a la cuenta atrás
    const g = (giro * Math.PI) / 180, a = (alza * Math.PI) / 180, z = [Math.sin(g) * Math.cos(a), Math.sin(a), Math.cos(g) * Math.cos(a)], x = unidad(cruz([0, 1, 0], z)), y = cruz(z, x), ojo = suma(mira, z, dist);
    const F = 1 / Math.tan((campo * Math.PI) / 360), n1 = 5, n2 = 400, V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -punto(x, ojo), -punto(y, ojo), -punto(z, ojo), 1], pr = [(F * h) / w, 0, 0, 0, 0, F, 0, 0, -lado, 0, (n2 + n1) / (n1 - n2), -1, 0, 0, (2 * n2 * n1) / (n1 - n2), 0], vp = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) vp[i * 4 + j] += pr[k * 4 + j] * V[i * 4 + k];
    const signo = luz ?? (giro < -15 ? -1 : 1); // la luz entra por el lado que se mira
    gl.uniformMatrix4fv(U("vp"), false, vp); gl.uniform3fv(U("ojo"), ojo); gl.uniform3f(U("luz"), C.luz[0] * signo, C.luz[1], C.luz[2]); gl.uniform1f(U("signo"), signo); gl.uniform1f(U("lado"), signo < 0 ? 1 : 0);
    gl.uniform2fv(U("corte"), corte); gl.uniform1f(U("atras"), atras); gl.uniform2f(U("respira"), respira, barriga); gl.uniform1f(U("flujo"), reloj * 0.5);
    const act = [new Float32Array(12), new Float32Array(12)]; // [derecha (piel), izquierda (músculos)]
    for (const [k, v] of Object.entries(musculos)) { const i = MUSCULOS.indexOf(k) + 1; act[0][i] = v[0] ?? v; act[1][i] = v[1] ?? v; }
    gl.uniform1fv(U("piel"), act[0]); gl.uniform1fv(U("musculo"), act[1]);

    const activos = Object.entries(cara).filter(([, v]) => v > 0.001).slice(0, 2), peso = [0, 0, 0, 0];
    gl.bindVertexArray(vCab);
    for (let k = 0; k < 2; k++) {
      if (!activos[k]) { gl.disableVertexAttribArray(4 + k * 2); gl.disableVertexAttribArray(5 + k * 2); continue; }
      const q = gesto(activos[k][0]); gl.bindVertexArray(vCab); atrib(4 + k * 2, q.d, gl.SHORT); atrib(5 + k * 2, q.m, gl.BYTE); peso[k] = activos[k][1]; peso[k + 2] = activos[k][1] * q.e;
    }
    const puestas = manos.map(coloca), esf = puestas.flatMap((m) => m.esferas).slice(0, MAX_ESFERAS);
    gl.uniform1i(U("nesf"), esf.length); if (esf.length) gl.uniform4fv(U("esf"), esf.flat());

    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform4f(U("peso"), 0, 0, 0, 0); dibuja(cuerpo, CUERPO, { difumina: true });
    gl.uniform4fv(U("peso"), peso);
    dibuja(piezas.globos, OJO, { escR: C.e }); if (cara.mandibula) { dibuja(piezas.dientes, DIENTE); dibuja(piezas.encias, ENCIA); }
    dibuja(piezas.piel, CABEZA, { escR: C.e, difumina: true });
    gl.uniform4f(U("peso"), 0, 0, 0, 0);
    for (const m of puestas) dibuja(m.M, MANO, { modelo: m.modelo, muneca: m.muneca, reves: m.k < 0, difumina: true });
    for (const f of fl) dibuja(flecha(f), f.linea ? LINEA : FLECHA);
    gl.bindVertexArray(null);
  }
  return {
    pinta,
    tamano() { const f = Math.min(2.5, devicePixelRatio || 1), [w, h] = [canvas.clientWidth * f, canvas.clientHeight * f].map(Math.round); if (w && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; } },
    libera() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
