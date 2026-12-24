"""Utilidades de malla: normales, sombra propia, division por aristas largas y cuerpo hecho con formas simples."""
import numpy as np
from scipy.sparse import coo_matrix
uni = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
sua = lambda x: np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))

def normales(v, f, inv=None):
    """inv junta los puntos repetidos en las costuras para que no se note la union."""
    n = np.zeros_like(v); c = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for k in range(3): np.add.at(n, f[:, k], c)
    if inv is not None: s = np.zeros((inv.max() + 1, 3)); np.add.at(s, inv, n); n = s[inv]
    return uni(n)

def costuras(v): return np.unique(np.round(v * 2000).astype(np.int64), axis=0, return_inverse=True)[1].ravel()

def oclusion(pts, nor, v, tri, ndir=110, res=240, foco=None, lado=48., sesgo=.22):
    """Cuanta luz llega a cada punto: mapas de profundidad desde muchas direcciones."""
    rng = np.random.default_rng(1); a, b, c = (v[tri[:, k]] for k in range(3)); ar = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    q = np.repeat(np.arange(len(tri)), np.maximum(1, np.ceil(ar / ar.sum() * 260000)).astype(int)); r = rng.random((len(q), 2)); w = r.sum(1) > 1; r[w] = 1 - r[w]
    mu = a[q] + (b - a)[q] * r[:, :1] + (c - a)[q] * r[:, 1:]; cen = (mu.min(0) + mu.max(0)) / 2
    j = np.arange(ndir) + .5; z = 1 - 2 * j / ndir; ph = np.pi * (1 + 5 ** .5) * j; D = np.stack([np.cos(ph) * np.sqrt(1 - z * z), z, np.sin(ph) * np.sqrt(1 - z * z)], 1)
    if foco is not None: D = D[(D @ foco) > .9]
    L = np.zeros(len(pts)); T = L.copy()
    for d in D:
        u = uni(np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0])); w = np.cross(d, u)
        px = lambda p: np.clip(((np.stack([(p - cen) @ u, (p - cen) @ w], 1) / lado + .5) * res).astype(int), 0, res - 1)
        M = np.full((res, res), -999.); x = px(mu); np.maximum.at(M, (x[:, 0], x[:, 1]), mu @ d); x = px(pts)
        ve = (pts @ d) > M[x[:, 0], x[:, 1]] - sesgo - .6 * lado / res; co = np.clip(nor @ d, 0, 1) if foco is None else 1.; L += ve * co; T += co
    return L / np.maximum(T, 1e-6)

def divide(v, f, n, largo, extra=()):
    """Parte solo las aristas mas largas que `largo(punto medio)`. No deja grietas. extra: campos por vertice."""
    ed = np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); un, iv = np.unique(ed, axis=0, return_inverse=True); iv = iv.ravel(); a, c = un.T
    me = (v[a] + v[c]) / 2; k = np.linalg.norm(v[a] - v[c], axis=1); par = k > largo(me)
    cla = np.sort(np.round(np.stack([v[a], v[c]], 1) * 2000).astype(np.int64) @ np.array([1, 200003, 40000600009]), 1); _, g = np.unique(cla, axis=0, return_inverse=True); g = g.ravel() # las dos orillas de una costura, igual
    par = np.bincount(g, par)[g] > 0; pr = lambda i: me - ((me - v[i]) * n[i]).sum(1, keepdims=True) * n[i]; nuevo = me * .25 + .375 * (pr(a) + pr(c))
    num = -np.ones(len(un), int); num[par] = len(v) + np.arange(par.sum()); t = len(f); m = np.stack([num[iv[:t]], num[iv[t:2 * t]], num[iv[2 * t:]]], 1); s = m >= 0; out = [f[s.sum(1) == 0]]
    q = s.all(1); x, y = f[q], m[q]; out += [np.stack(z, 1) for z in ((x[:, 0], y[:, 0], y[:, 2]), (y[:, 0], x[:, 1], y[:, 1]), (y[:, 2], y[:, 1], x[:, 2]), (y[:, 0], y[:, 1], y[:, 2]))]
    for r in range(3):
        o = [r, (r + 1) % 3, (r + 2) % 3]; q = s[:, o[0]] & ~s[:, o[1]] & ~s[:, o[2]]; x, y = f[q][:, o], m[q][:, o]; out += [np.stack([x[:, 0], y[:, 0], x[:, 2]], 1), np.stack([y[:, 0], x[:, 1], x[:, 2]], 1)]
        q = s[:, o[0]] & s[:, o[1]] & ~s[:, o[2]]; x, y = f[q][:, o], m[q][:, o]; out += [np.stack([x[:, 0], y[:, 0], x[:, 2]], 1), np.stack([y[:, 0], x[:, 1], y[:, 1]], 1), np.stack([y[:, 0], y[:, 1], x[:, 2]], 1)]
    a, c = a[par], c[par]; return np.vstack([v, nuevo[par]]), np.vstack(out), np.vstack([n, uni(n[a] + n[c])]), [np.concatenate([e, (e[a] + e[c]) / 2]) for e in extra]

# ---- cuerpo propio (formas simples unidas). Medidas en cm, mismo sistema que la cabeza ----
def capsula(P, a, b, ra, rb=None):
    a, b = np.array(a, float), np.array(b, float); rb = ra if rb is None else rb; h = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(P - a - h[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * h)
def elipsoide(P, c, r):
    q = (P - np.array(c)) / np.array(r); k = np.linalg.norm(q, axis=-1); return (k - 1) * min(r) * np.clip(k, .6, 1.4)
def une(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)

def superficie(f, lo, hi, paso):
    """Malla de la superficie f = 0: un punto por celda que la cruza."""
    ej = [np.arange(l, h + paso, paso) for l, h in zip(lo, hi)]; G = np.stack(np.meshgrid(*ej, indexing='ij'), -1); D = f(G); S = D < 0; nx, ny, nz = [len(e) - 1 for e in ej]
    cu = sum(S[i:nx + i, j:ny + j, k:nz + k].astype(int) for i in (0, 1) for j in (0, 1) for k in (0, 1)); act = (cu > 0) & (cu < 8); idx = -np.ones(act.shape, int); idx[act] = np.arange(act.sum())
    P = np.stack([np.broadcast_to(ej[k][:-1].reshape([-1 if m == k else 1 for m in range(3)]), act.shape)[act] + paso / 2 for k in range(3)], 1)
    grad = lambda P, e=.05: np.stack([(f(P + e * np.eye(3)[k]) - f(P - e * np.eye(3)[k])) / (2 * e) for k in range(3)], -1)
    def pega(P): g = grad(P); return P - np.clip(f(P), -paso, paso)[:, None] * g / np.maximum((g * g).sum(1, keepdims=True), .2)
    for _ in range(4): P = pega(P)
    tri = []
    for e in range(3):
        u, w = [k for k in range(3) if k != e]; a = [slice(1, -1)] * 3; a[e] = slice(0, -1); b = list(a); b[e] = slice(1, None); q = np.argwhere(S[tuple(a)] != S[tuple(b)]); q[:, u] += 1; q[:, w] += 1; V = []
        ok = np.ones(len(q), bool)
        for du, dw in ((-1, -1), (0, -1), (0, 0), (-1, 0)): r = q.copy(); r[:, u] += du; r[:, w] += dw; r = np.minimum(r, np.array(act.shape) - 1); V.append(idx[tuple(r.T)]); ok &= V[-1] >= 0
        V = np.stack(V, 1)[ok]; tri += [V[:, [0, 1, 2]], V[:, [0, 2, 3]]]
    tri = np.vstack(tri); a = np.r_[tri[:, 0], tri[:, 1], tri[:, 2]]; b = np.r_[tri[:, 1], tri[:, 2], tri[:, 0]]; W = coo_matrix((np.ones(len(a)), (a, b)), shape=(len(P),) * 2).tocsr(); W = W + W.T; W.data[:] = 1; gr = np.asarray(W.sum(1))
    for _ in range(5): P = pega(P + .5 * (np.asarray(W @ P) / gr - P))
    g = grad(P); a, b, c = (P[tri[:, k]] for k in range(3)); mal = (np.cross(b - a, c - a) * (g[tri[:, 0]] + g[tri[:, 1]] + g[tri[:, 2]])).sum(1) < 0; tri[mal] = tri[mal][:, [0, 2, 1]]
    return P, tri

def cuerpo(P):
    Q = P.copy(); Q[..., 0] = np.abs(Q[..., 0]); dz = 3.6; Q[..., 2] -= dz; Q[..., 1] += 1.3
    d = capsula(Q * [.92, 1, 1], (0, -8, -5.4), (0, -16, -6.2), 4.9, 5.2)
    d = une(d, capsula(Q, (1.5, -9, -8), (15, -19.2, -7.4), 3.0, 3.6), 3.5)
    d = une(d, elipsoide(Q, (0, -31, -5.8), (15.8, 15.5, 9.2)), 4.5)
    d = une(d, elipsoide(Q, (17.2, -22.6, -6.6), (5.6, 5.6, 5.4)), 4)
    d = une(d, capsula(Q, (19.4, -24, -6.6), (21.5, -66, -5.5), 4.4, 3.6), 2)
    d = une(d, elipsoide(Q, (0, -50, -5), (13.2, 15, 8.8)), 6)
    d = une(d, capsula(Q, (2.0, -17.9, -1.5), (14.5, -17.4, -4.8), .7, .8), 1.4)
    return d
