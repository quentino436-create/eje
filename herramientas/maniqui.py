"""Construye public/modelo/maniqui.bin: cabeza deformable, cuerpo y mano para los dibujos de los ejercicios.

Uso: python herramientas/maniqui.py   (necesita numpy y scipy)
Ejes en cm: x hacia la izquierda de la persona, y hacia arriba, z hacia quien mira.
"""
import json, struct, sys
from pathlib import Path
import numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree

sys.path.insert(0, str(Path(__file__).parent))
from malla import cara

RAIZ = Path(__file__).parent.parent
OJO_D = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246]
OJO_I = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]
BOCA = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191]
LABIO_ARRIBA = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 76, 184, 74, 73, 72, 11, 302, 303, 304, 408, 306, 62, 183, 42, 41, 38, 12, 268, 271, 272, 407, 292, 78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308]
LABIO_ABAJO = [146, 91, 181, 84, 17, 314, 405, 321, 375, 77, 90, 180, 85, 16, 315, 404, 320, 307, 96, 89, 179, 86, 15, 316, 403, 319, 325, 95, 88, 178, 87, 14, 317, 402, 318, 324]
CEJA_D, CEJA_I = [70, 63, 105, 66, 107, 46, 53, 52, 65, 55], [300, 293, 334, 296, 336, 276, 283, 282, 295, 285]
suave = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

# ---------- Cabeza ----------
V, T = cara(RAIZ / "public/modelo/face_landmarker.task")
N = len(V)
huecos = [set(OJO_D), set(OJO_I), set(BOCA)]
T = np.array([t for t in T.tolist() if not any(set(t) <= h for h in huecos)])

# La boca de la malla viene entreabierta: se juntan los labios.
pares_labios = [(13, 14), (82, 87), (81, 178), (80, 88), (191, 95), (312, 317), (311, 402), (310, 318), (415, 324)]

def laplace(n, tri, fijos, valores):
    """Extiende con suavidad unos valores fijados en algunos vértices al resto de la malla."""
    a = np.r_[tri[:, 0], tri[:, 1], tri[:, 2]]; b = np.r_[tri[:, 1], tri[:, 2], tri[:, 0]]
    W = coo_matrix((np.ones(len(a)), (a, b)), shape=(n, n)).tocsr(); W = W + W.T; W.data[:] = 1
    L = diags(np.asarray(W.sum(1)).ravel()) - W
    fijos = np.asarray(fijos); libres = np.setdiff1d(np.arange(n), fijos)
    X = np.zeros((n, valores.shape[1])); X[fijos] = valores
    X[libres] = spsolve(L[libres][:, libres].tocsc(), -L[libres][:, fijos] @ valores).reshape(len(libres), -1)
    return X

def campo(n, tri, puestos):
    """puestos: {vértice: vector o número}"""
    k = list(puestos); v = np.array([np.atleast_1d(puestos[i]) for i in k], float)
    return laplace(n, tri, k, v)

# Borde de la cara, ordenado
arista = {}
for a, b, c in T.tolist():
    for p, q in ((a, b), (b, c), (c, a)): arista[(p, q)] = 1
borde = {p: q for p, q in arista if (q, p) not in arista}
oval = [10]
while borde[oval[-1]] != 10: oval.append(borde[oval[-1]])
assert len(oval) == 36
quieto = set(oval)

cierre = {i: 0.0 for i in quieto | set(OJO_D) | set(OJO_I) | {2, 164, 1, 4, 61, 291}}
cierre = {i: np.zeros(3) for i in cierre}
for a, b in pares_labios:
    m = (V[a] + V[b]) / 2
    cierre[a], cierre[b] = m - V[a] + [0, .02, 0], m - V[b] - [0, .02, 0]
V = V + campo(N, T, cierre)
# Ojos algo más abiertos
abrir = {i: np.zeros(3) for i in quieto | {33, 133, 263, 362, 6, 197, 1, *CEJA_D, *CEJA_I}}
for i, k in ((160, .7), (159, 1), (158, .9), (161, .4), (157, .6), (387, .7), (386, 1), (385, .9), (388, .4), (384, .6)): abrir[i] = np.array([0, .2 * k, 0])
for i in (144, 145, 153, 373, 374, 380): abrir[i] = np.array([0, -.07, 0])
V = V + campo(N, T, abrir)

# Cráneo: cada punto del borde viaja hacia la nuca sobre un elipsoide
C = np.array([0, 2.4, -3.2]); ANILLOS = 14
nuca = np.array([0, -0.05, -1.0]); nuca /= np.linalg.norm(nuca)
def radio(d):
    r = np.array([7.7, 9.7 if d[1] > 0 else 7.2, 8.7 if d[2] < 0 else 8.3])
    return 1 / np.sum(np.abs(d / r) ** 2.45) ** (1 / 2.45)
Vc, Tc = [V], [T]
anillo = list(oval)
for k in range(1, ANILLOS + 1):
    s = k / ANILLOS
    if k == ANILLOS:
        i0 = N + (k - 1) * 36
        Vc.append((C + nuca * radio(nuca))[None])
        Tc.append(np.array([[anillo[j], i0, anillo[(j + 1) % 36]] for j in range(36)])[:, [0, 2, 1]]); break
    P = []
    for i in oval:
        d0 = V[i] - C; r0 = np.linalg.norm(d0); d0 = d0 / r0
        w = np.arccos(np.clip(d0 @ nuca, -1, 1)); d = (np.sin((1 - s) * w) * d0 + np.sin(s * w) * nuca) / np.sin(w)
        P.append(C + d * (r0 + (radio(d) - r0) * suave(0, .55, s)))
    i0 = N + (k - 1) * 36; nuevo = [i0 + j for j in range(36)]
    Vc.append(np.array(P))
    Tc.append(np.array([t for j in range(36) for t in ([anillo[j], nuevo[j], anillo[(j + 1) % 36]], [anillo[(j + 1) % 36], nuevo[j], nuevo[(j + 1) % 36]])])[:, [0, 2, 1]])
    anillo = nuevo
V, T = np.concatenate(Vc), np.concatenate(Tc); n = len(V)
def orienta(V, T, centro):
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    return np.sum(np.cross(b - a, c - a) * ((a + b + c) / 3 - centro), 1)
mal = orienta(V, T[len(Tc[0]):], C) < 0
if mal.mean() > .5: T[len(Tc[0]):] = T[len(Tc[0]):][:, [0, 2, 1]]
# Suaviza la unión entre cara y cráneo
for _ in range(3):
    a = np.r_[T[:, 0], T[:, 1], T[:, 2]]; b = np.r_[T[:, 1], T[:, 2], T[:, 0]]
    W = coo_matrix((np.ones(len(a)), (a, b)), shape=(n, n)).tocsr(); W = W + W.T; W.data[:] = 1
    M = (W @ V) / np.asarray(W.sum(1)); m = np.zeros(n); m[oval] = .35; m[N:N + 72] = .6
    V = V + (np.asarray(M) - V) * m[:, None]

craneo = list(range(N, n))
arriba_craneo = [i for i in craneo if V[i, 1] > 0]
def base(extra=()): return {i: np.zeros(3) for i in [*arriba_craneo, *extra]}
F = {}
# Mandíbula: peso de giro. El labio de arriba y la nariz no se mueven; barbilla y labio de abajo, del todo.
p = {i: 0.0 for i in [*arriba_craneo, *OJO_D, *OJO_I, *CEJA_D, *CEJA_I, 1, 2, 4, 98, 327, 129, 358, 234, 454, 127, 356]}
for i in LABIO_ARRIBA: p[i] = 0.0
for i in LABIO_ABAJO: p[i] = 1 - .4 * min(1, abs(V[i, 0]) / 2.46) ** 2.5
for i in (61, 291, 78, 308, 76, 306, 62, 292): p[i] = .5
for i in (152, 175, 199, 200, 18, 148, 377, 176, 400, 149, 378, 150, 379, 32, 262, 208, 428, 201, 421): p[i] = 1.0
for i, w in ((136, .95), (365, .95), (172, .85), (397, .85), (58, .6), (288, .6), (132, .3), (361, .3), (93, .1), (323, .1)): p[i] = w
for i in craneo:
    if V[i, 1] <= 0: p[i] = float(np.clip((V[i, 2] + 2.5) / 6, 0, 1) * np.clip(-V[i, 1] / 5, 0, 1))
F["mandibula"] = campo(n, T, p)

# Cejas (cada una): suben 1 cm y arrugan la frente
for nombre, ceja, x in (("ceja_d", CEJA_D, -1), ("ceja_i", CEJA_I, 1)):
    q = base([*OJO_D, *OJO_I, 1, 4, 5, 195, 197, 61, 291, 234, 454, 10, 338, 109, 67, 297, 103, 332])
    for i in (LABIO_ARRIBA + LABIO_ABAJO): q[i] = np.zeros(3)
    for i in (CEJA_I if x < 0 else CEJA_D): q[i] = np.zeros(3)
    for i in (6, 168, 8): q[i] = np.array([0, .12, 0])
    for i in ceja: q[i] = np.array([.05 * x, 1.0, -.12])
    F[nombre] = campo(n, T, q)
# Párpados
ARRIBA = {33: 33, 246: 7, 161: 163, 160: 144, 159: 145, 158: 153, 157: 154, 173: 155, 133: 133}
ARRIBA_I = {263: 263, 466: 249, 388: 390, 387: 373, 386: 374, 385: 380, 384: 381, 398: 382, 362: 362}
SEGUNDO, SEGUNDO_I = [247, 30, 29, 27, 28, 56, 190], [467, 260, 259, 257, 258, 286, 414]
globos = []
for nombre, par, seg, ceja, ojo in (("parpado_d", ARRIBA, SEGUNDO, CEJA_D, OJO_D), ("parpado_i", ARRIBA_I, SEGUNDO_I, CEJA_I, OJO_I)):
    c = V[ojo].mean(0); R = 1.55; centro = c + [0, 0, -R + .16]; globos.append([*centro, R])
    q = base([*ceja, 6, 197, 195, 5, 4, 1, 234, 454, 61, 291])
    for i in (OJO_D + OJO_I): q[i] = np.zeros(3)
    for a, b in par.items():
        d = V[b] + ([0, -.08, .05] if a != b else [0, 0, 0]); e = d - centro; d = centro + e * max(1, (R + .1) / np.linalg.norm(e)); q[a] = d - V[a]
    for i in seg: q[i] = np.array([0, -.28, .05])
    F[nombre] = campo(n, T, q)
# Aletas de la nariz
q = base([*OJO_D, *OJO_I, *CEJA_D, *CEJA_I, 1, 4, 5, 195, 197, 6, 61, 291, 0, 164, 2, 234, 454, 50, 280, 205, 425])
for i, d in ((129, (-.42, .1, .1)), (64, (-.45, .08, .12)), (48, (-.45, .05, .12)), (98, (-.38, .06, .05)), (49, (-.34, .1, .05)), (102, (-.4, .08, .1)), (240, (-.3, .05, .05)), (219, (-.32, .08, .1)), (115, (-.35, .06, .08)), (131, (-.3, .1, .05))):
    q[i] = np.array(d)
for i, d in ((358, (.42, .1, .1)), (294, (.45, .08, .12)), (278, (.45, .05, .12)), (327, (.38, .06, .05)), (279, (.34, .1, .05)), (331, (.4, .08, .1)), (460, (.3, .05, .05)), (439, (.32, .08, .1)), (344, (.35, .06, .08)), (360, (.3, .1, .05))):
    q[i] = np.array(d)
F["nariz"] = campo(n, T, q)
# Media sonrisa
q = base([*OJO_D, *OJO_I, *CEJA_D, *CEJA_I, 1, 2, 4, 5, 6, 152, 175, 199, 234, 454, 172, 397, 129, 358])
for i in LABIO_ARRIBA + LABIO_ABAJO: u = V[i, 0] / 2.46; q[i] = np.array([.7 * u, .85 * u * u - .06, -.35 * u * u - .04])
for s, L in ((-1, (61, 76, 62, 78, 57, 50, 205, 206)), (1, (291, 306, 292, 308, 287, 280, 425, 426))):
    q[L[4]] = np.array([.75 * s, .75, -.2]); q[L[5]] = np.array([.15 * s, .3, .25]); q[L[6]] = np.array([.3 * s, .5, .35]); q[L[7]] = np.array([.5 * s, .6, .15])
F["sonrisa"] = campo(n, T, q)

def loop(n, T):
    """Matriz de subdivisión de Loop: vértices nuevos = S @ vértices viejos."""
    lados = {}
    for a, b, c in T.tolist():
        for p, q, o in ((a, b, c), (b, c, a), (c, a, b)): lados.setdefault((min(p, q), max(p, q)), []).append(o)
    num = {e: n + k for k, e in enumerate(lados)}; f, c_, w = [], [], []
    def pon(i, j, x): f.append(i); c_.append(j); w.append(x)
    vec, bor = [set() for _ in range(n)], [[] for _ in range(n)]
    for (a, b), op in lados.items():
        vec[a].add(b); vec[b].add(a)
        if len(op) == 1:
            bor[a].append(b); bor[b].append(a); pon(num[(a, b)], a, .5); pon(num[(a, b)], b, .5)
        else:
            for i in (a, b): pon(num[(a, b)], i, .375)
            for i in op: pon(num[(a, b)], i, .125)
    for i in range(n):
        if bor[i]:
            pon(i, i, .75)
            for j in bor[i]: pon(i, j, .25 / len(bor[i]))
        elif vec[i]:
            k = len(vec[i]); be = 3 / 16 if k == 3 else 3 / (8 * k); pon(i, i, 1 - k * be)
            for j in vec[i]: pon(i, j, be)
    m = lambda a, b: num[(min(a, b), max(a, b))]
    T2 = [t for a, b, c in T.tolist() for t in ([a, m(a, b), m(c, a)], [b, m(b, c), m(a, b)], [c, m(c, a), m(b, c)], [m(a, b), m(b, c), m(c, a)])]
    return coo_matrix((w, (f, c_)), shape=(n + len(num), n)).tocsr(), np.array(T2)
labios0 = np.isin(np.arange(n), LABIO_ARRIBA + LABIO_ABAJO).astype(float)
S, T = loop(n, T); V = S @ V; F = {k: S @ f for k, f in F.items()}; n = len(V)
for (x, y, z, R), lado in zip(globos, ("parpado_d", "parpado_i")):
    c = np.array([x, y, z])
    def fuera(P, sep):
        d = P - c; l = np.linalg.norm(d, axis=1); k = (l < R + sep) & (d[:, 2] > .3)
        P = P.copy(); P[k] = c + d[k] * ((R + sep) / l[k])[:, None]; return P
    cerrado = fuera(V + F[lado], .09); V = fuera(V, .05); F[lado] = cerrado - V

def normales(V, T):
    a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; f = np.cross(b - a, c - a); m = np.zeros_like(V)
    for k in range(3): np.add.at(m, T[:, k], f)
    return m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
Nn = normales(V, T)
for nombre, s in (("carrillo_d", -1), ("carrillo_i", 1)):
    c = np.array([4.9 * s, -3.4, 2.4]); d = np.linalg.norm((V - c) / [2.6, 2.9, 3.2], axis=1)
    F[nombre] = Nn * (2.1 * np.exp(-d ** 2 * 1.2))[:, None]

# Zonas para colorear (0 a 1 por vértice)
def mancha(c, r): return np.exp(-np.sum(((V - np.array(c)) / np.array(r)) ** 2, 1) * 1.2)
Z = {
    "cejas": np.maximum(mancha((-3.6, 5.2, 4), (3.2, 1.5, 4)), mancha((3.6, 5.2, 4), (3.2, 1.5, 4))),
    "frente": mancha((0, 6.6, 4), (6.5, 2.4, 6)),
    "ojos": np.maximum(mancha((-3.2, 2.9, 3.5), (2.5, 1.5, 3)), mancha((3.2, 2.9, 3.5), (2.5, 1.5, 3))),
    "nariz": np.maximum(mancha((-1.6, -1.2, 5.2), (1.1, 1.0, 2)), mancha((1.6, -1.2, 5.2), (1.1, 1.0, 2))),
    "boca": np.maximum(mancha((-3.2, -4.2, 4), (1.9, 1.7, 3)), mancha((3.2, -4.2, 4), (1.9, 1.7, 3))),
    "carrillos": np.maximum(mancha((-5, -3.4, 2.4), (2.6, 2.6, 4)), mancha((5, -3.4, 2.4), (2.6, 2.6, 4))),
    "barbilla": mancha((0, -8.2, 4.8), (3.2, 2.0, 4)),
    "labios": S @ labios0,
}

# ---------- Cuerpo y mano: superficies suaves a partir de formas simples ----------
def capsula(P, a, b, ra, rb=None):
    a, b = np.array(a, float), np.array(b, float); rb = ra if rb is None else rb
    h = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(P - a - h[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * h)
def elipsoide(P, c, r):
    q = (P - np.array(c)) / np.array(r); k = np.linalg.norm(q, axis=-1); return (k - 1) * min(r) * np.clip(k, .6, 1.4)
def une(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def superficie(f, lo, hi, paso):
    """Surface nets: un vértice por celda que cruza la superficie."""
    ej = [np.arange(l, h + paso, paso) for l, h in zip(lo, hi)]
    G = np.stack(np.meshgrid(*ej, indexing="ij"), -1); D = f(G); S = D < 0
    nx, ny, nz = [len(e) - 1 for e in ej]
    esquinas = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    cuenta = sum(S[i:nx + i, j:ny + j, k:nz + k].astype(int) for i, j, k in esquinas)
    act = (cuenta > 0) & (cuenta < 8); idx = -np.ones(act.shape, int); idx[act] = np.arange(act.sum())
    suma, veces = np.zeros((*act.shape, 3)), np.zeros(act.shape)
    for eje in range(3):
        o = [0, 1, 2]; o.remove(eje)
        a = [slice(None)] * 3; a[eje] = slice(0, -1); b = [slice(None)] * 3; b[eje] = slice(1, None)
        d0, d1 = D[tuple(a)], D[tuple(b)]; cruza = (d0 < 0) != (d1 < 0)
        f0 = np.where(cruza, d0 / np.where(cruza, d0 - d1, 1), 0)
        punto = G[tuple(a)].copy(); punto[..., eje] += f0 * paso
        for u in (0, 1):
            for w in (0, 1):
                q = [slice(None)] * 3; q[o[0]] = slice(u, act.shape[o[0]] + u); q[o[1]] = slice(w, act.shape[o[1]] + w)
                suma += np.where(cruza[tuple(q)][..., None], punto[tuple(q)], 0); veces += cruza[tuple(q)]
    P = suma[act] / veces[act][:, None]
    def grad(P, e=.05): return np.stack([(f(P + e * np.eye(3)[k]) - f(P - e * np.eye(3)[k])) / (2 * e) for k in range(3)], -1)
    for _ in range(4):
        g = grad(P); P = P - np.clip(f(P), -paso, paso)[:, None] * g / np.maximum(np.sum(g * g, 1, keepdims=True), .2)
    tri = []
    for eje in range(3):
        o = [0, 1, 2]; o.remove(eje); u, w = o
        a = [slice(1, -1)] * 3; a[eje] = slice(0, -1); b = list(a); b[eje] = slice(1, None)
        s0, s1 = S[tuple(a)], S[tuple(b)]
        for q in np.argwhere(s0 != s1):
            c = q.copy(); c[u] += 1; c[w] += 1; s = s0[tuple(q)]
            v = []
            for du, dw in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
                e = c.copy(); e[u] += du; e[w] += dw
                if e[u] >= act.shape[u] or e[w] >= act.shape[w] or e[eje] >= act.shape[eje]: break
                v.append(idx[tuple(e)])
            if len(v) < 4 or min(v) < 0: continue
            tri += [[v[0], v[1], v[2]], [v[0], v[2], v[3]]]
    tri = np.array(tri)
    a = np.r_[tri[:, 0], tri[:, 1], tri[:, 2]]; b = np.r_[tri[:, 1], tri[:, 2], tri[:, 0]]
    W = coo_matrix((np.ones(len(a)), (a, b)), shape=(len(P), len(P))).tocsr(); W = W + W.T; W.data[:] = 1; gr = np.asarray(W.sum(1))
    for _ in range(5):
        P = P + .5 * (np.asarray(W @ P) / gr - P); g = grad(P)
        P = P - f(P)[:, None] * g / np.maximum(np.sum(g * g, 1, keepdims=True), .2)
    g = grad(P); a, b, c = P[tri[:, 0]], P[tri[:, 1]], P[tri[:, 2]]
    mal = np.sum(np.cross(b - a, c - a) * (g[tri[:, 0]] + g[tri[:, 1]] + g[tri[:, 2]]), 1) < 0
    tri[mal] = tri[mal][:, [0, 2, 1]]
    return P, tri

def cuerpo(P):
    Q = P.copy(); Q[..., 0] = np.abs(Q[..., 0])
    E = Q * [.92, 1, 1]
    d = capsula(E, (0, -1, -4.6), (0, -16, -6.2), 4.9, 5.2)                      # cuello
    d = une(d, capsula(Q, (1.5, -9, -8), (15, -19.2, -7.4), 3.0, 3.6), 3.5)       # trapecio
    pecho = elipsoide(Q, (0, -31, -5.8), (15.8, 15.5, 9.2))
    d = une(d, pecho, 4.5)
    d = une(d, elipsoide(Q, (17.2, -22.6, -6.6), (5.6, 5.6, 5.4)), 4)             # hombro
    d = une(d, capsula(Q, (19.4, -24, -6.6), (21.5, -66, -5.5), 4.4, 3.6), 2)     # brazo
    d = une(d, elipsoide(Q, (0, -50, -5), (13.2, 15, 8.8)), 6)                    # barriga
    d = une(d, capsula(Q, (2.0, -17.9, -1.5), (14.5, -17.4, -4.8), .7, .8), 1.4) # clavícula
    d = une(d, capsula(Q, (6.2, -.6, -4.4), (1.8, -17, -2.0), 1.5, .7), 2.4)      # músculo del cuello
    return d
Vb, Tb = superficie(cuerpo, (-28, -62, -18), (28, 1, 6), 1.15)
arbol = cKDTree(V); dist, _ = arbol.query(Vb)
sombra = 1 - .62 * np.exp(-np.maximum(dist - .3, 0) / 2.6)
sombra[Vb[:, 2] < -9] = 1

def mano(P):
    """Mano derecha con los dedos hacia +y, palma hacia -z."""
    d = elipsoide(P, (0, -4.6, .2), (4.1, 5.2, 1.35))
    d = une(d, capsula(P, (0, -8, .3), (0, -17, .8), 2.4, 2.7), 2.2)
    for x, y0, l1, l2, r in ((-2.9, -1.2, 3.6, 3.3, .78), (-.95, -.6, 4.0, 3.8, .82), (1.0, -.8, 3.8, 3.5, .8), (2.8, -1.8, 3.0, 2.7, .7)):
        a, b = (x, y0, .25), (x * 1.04, y0 + l1, .75); c = (x * 1.04, y0 + l1 + l2, .1)
        d = une(d, une(capsula(P, a, b, r + .1, r), capsula(P, b, c, r, r - .14), .25), .5)
    return une(d, une(capsula(P, (-3, -6.2, .1), (-5.6, -3.4, -.2), 1.2, .95), capsula(P, (-5.6, -3.4, -.2), (-6.3, -.6, -.3), .95, .78), .3), 1.2)
Vm, Tm = superficie(mano, (-9, -18, -3), (6, 9, 4), .5)

# Orejas
def oreja(P):
    d = elipsoide(P, (0, 0, 0), (.75, 3.0, 1.75)); h = elipsoide(P, (.75, .25, .1), (.7, 2.1, 1.05))
    return np.maximum(d, -h)
Vo, To = superficie(oreja, (-1.5, -3.6, -2.4), (1.5, 3.6, 2.4), .42)
a = np.radians(24); G = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
Vo = Vo @ G.T + [7.75, .9, -4.1]

# ---------- Archivo: cabecera JSON + enteros de 16 bits (centésimas de cm) ----------
trozos, cab, pos = [], {"escala": .01, "globos": np.round(globos, 3).tolist(), "eje_mandibula": [.4, -2.6], "partes": {}, "campos": {}, "zonas": {}}, 0
def mete(a, tipo):
    global pos
    a = np.ascontiguousarray(a, tipo).tobytes(); a += b"\0" * (-len(a) % 4); trozos.append(a); i = pos; pos += len(a); return i
def parte(nombre, V, T, extra=None):
    cab["partes"][nombre] = {"n": len(V), "t": len(T), "v": mete(np.round(V * 100), "<i2"), "i": mete(T, "<u2"), **(extra or {})}
parte("cabeza", V, T); parte("cuerpo", Vb, Tb, {"sombra": mete(np.round(sombra * 255), "u1")}); parte("mano", Vm, Tm); parte("oreja", Vo, To)
for k, f in F.items():
    g = f if f.shape[1] == 3 else np.c_[f, f * 0, f * 0]
    esc = 1000 if k == "mandibula" else 100
    q = np.round(g * esc).astype(int); i = np.flatnonzero(np.abs(q).max(1) > 0)
    cab["campos"][k] = {"n": len(i), "i": mete(i, "<u2"), "d": mete(q[i], "<i2"), "e": 1 / esc}
for k, z in Z.items(): cab["zonas"][k] = mete(np.round(np.clip(z, 0, 1) * 255), "u1")
j = json.dumps(cab, separators=(",", ":")).encode(); j += b" " * (-(len(j) + 4) % 4)
(RAIZ / "public/modelo/maniqui.bin").write_bytes(struct.pack("<I", len(j)) + j + b"".join(trozos))
print({k: (p["n"], p["t"]) for k, p in cab["partes"].items()}, round((RAIZ / "public/modelo/maniqui.bin").stat().st_size / 1024), "KB")
if "--perfil" in sys.argv:
    print([[round(float(V[i, 2]), 2), round(float(V[i, 1]), 2)] for i in (10, 151, 9, 8, 168, 6, 197, 195, 5, 4, 1, 19, 94, 2, 164, 0, 11, 12, 13, 14, 15, 16, 17, 18, 200, 199, 175, 152)])
