"""Construye muneco.bin: cabeza con media cara de musculos, gestos, cuerpo y manos. Uso: modelo.py <carpeta de salida>
Necesita en la carpeta actual ict.npz, brazo.npz y mapa.npz (los hacen lector.py, brazo.py y musculos.py)."""
import json, sys, time, numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import splu
from scipy.sparse.csgraph import dijkstra
from formas import *
OUT, Z0, T0 = sys.argv[1], 2.0, time.time()
D = np.load('ict.npz'); v, f, g = D['v'].astype(float), D['f'], D['g']; G = {k[2:]: D[k].astype(float) for k in D.files if k.startswith('d_')}
PZ = {'piel': ['M_Face', 'M_BackHead'], 'globos': ['M_ScleraLeft', 'M_ScleraRight'], 'dientes': ['M_Teeth'], 'encias': ['M_GumsTongue']}
interior = np.zeros(len(v), bool); interior[11248:13294] = True

# ---- gestos de los ejercicios, combinando los del modelo ----
dos = lambda k: G[k + '_L'] + G[k + '_R']
piel0 = np.unique(f[np.isin(g, PZ['piel'])]); q = piel0[(v[piel0, 2] > 11.1) & (v[piel0, 1] > -1.1) & (v[piel0, 1] < .5)]; ax = np.abs(v[q, 0]).max(); ala = v[q][np.abs(v[q, 0]).argmax()]; print('aleta', ala.round(2))
flare = np.zeros_like(v)
for s in (-1, 1): w = np.exp(-(((v - [s * (ax - .1), ala[1], ala[2]]) / [.75, .8, 1.1]) ** 2).sum(1)); flare += np.outer(w, [s * .34, .05, 0])
mand = G['jawOpen'] * .62; fl = f[g == 'M_GumsTongue']; a = fl[:, [0, 1, 2]].ravel(); b = fl[:, [1, 2, 0]].ravel() # al abrir, la punta de la lengua sube al paladar
tip = np.unique(fl); q = tip[(np.abs(v[tip, 0]) < .35) & (v[tip, 1] > -4.6) & (v[tip, 1] < -3.6) & (v[tip, 2] < 10)]; tip = q[v[q, 2].argmax()]; print('lengua', v[tip].round(2))
d = np.minimum(dijkstra(coo_matrix((np.linalg.norm(v[a] - v[b], axis=1) + 1e-6, (a, b)), shape=(len(v),) * 2).tocsr(), False, tip), 9); w = np.clip(1 - d / 4.3, 0, 1); w = w * w * (3 - 2 * w)
mand += np.outer(w, [0, -2.0, 9.0] - (v[tip] + mand[tip]) * [0, 1, 1])
GE = {'cejas': dos('browInnerUp') * .9 + dos('browOuterUp') * .55, 'parpados': dos('eyeBlink'), 'nariz': flare + dos('noseSneer') * .12, 'sonrisa': dos('mouthSmile') * .72 + dos('cheekSquint') * .35,
      'carrillo_d': G['cheekPuff_R'] * 1.55, 'carrillo_i': G['cheekPuff_L'] * 1.55, 'mandibula': mand}

# ---- mas puntos solo donde la malla es basta y se ve ----
sel = {k: np.isin(g, m) for k, m in PZ.items()}; fp = f[sel['piel']]; n = np.zeros_like(v); inv = costuras(v)
for k, m in sel.items(): i = np.unique(f[m]); n[i] = normales(v, f[m], inv if k == 'piel' else None)[i]
def largo(p):
    S = np.arctan2(np.abs(p[:, 0]), p[:, 2] - Z0) * 9; L = np.where((S < 13) & (p[:, 1] > -8.5) & (p[:, 1] < 11), .34, np.where((S < 21) & (p[:, 1] > -15) & (p[:, 1] < 12), .52, 1.1))
    return np.where((p[:, 0] < 0) & (np.abs(p[:, 0]) > .3), L * 1.45, L)
GK = list(GE); campos = [GE[k] for k in GK] + [interior.astype(float)]
for _ in range(2): v, fp, n, campos = divide(v, fp, n, largo, campos)
interior = campos.pop() > .5; F = {k: (fp if k == 'piel' else f[m]) for k, m in sel.items()}

# quitar puntos sin usar
us = np.unique(np.vstack(list(F.values()))); nu = -np.ones(len(v), int); nu[us] = np.arange(len(us)); v, n, interior = v[us], n[us], interior[us]; campos = [c[us] for c in campos]; F = {k: nu[x] for k, x in F.items()}
GE = dict(zip(GK, campos)); rep = v.copy(); todo = np.vstack(list(F.values())); ip = np.unique(F['piel']); inv = costuras(rep); print('puntos', len(v), 'triangulos', len(todo), round(time.time() - T0, 1))

# ---- hundir la media cara abierta y levantar cada musculo ----
M = np.load('mapa.npz'); N = M['bajo'].shape[0]; S = np.arctan2(np.abs(v[:, 0]), v[:, 2] - Z0) * 9; fi, co = (15 - v[:, 1]) / 35 * N - .5, S / (np.pi * 9) * N - .5
muestra = lambda m: map_coordinates(m.astype(float), [fi, co], order=1, mode='nearest')
ta = np.zeros(len(v)); ta[ip] = sua((oclusion(v[ip], n[ip], v, todo, 80, 200) - .10) / .22)
do = np.linalg.norm(np.stack([np.abs(v[:, 0]), v[:, 1], v[:, 2]], 1) - [3.10, 3.61, 8.05], axis=1) - 1.52; ta *= np.where(v[:, 2] > 6, sua((do - .10) / .45), 1)
db = np.hypot(np.maximum(np.abs(v[:, 0]) - 2.4, 0), v[:, 1] + 3.35); ta *= np.where(v[:, 2] > 8, sua((db - .12) / .55), 1)
oreja = ((S - 16.7) / 2.5) ** 2 + ((v[:, 1] - .75) / 3.7) ** 2; yc = -14.6 + 4.6 * sua((S - 5) / 12); na = np.hypot((S - 1.2) / 2.1, (v[:, 1] + .75) / 1.45)
ta *= sua((oreja - 1) / .25) * sua((v[:, 0] - .02) / .16) * sua((v[:, 1] - yc - .02) / .35) * np.where(v[:, 2] > 9.5, sua((na - 1) / .45), 1) * (1 - .75 * np.exp(-(v[:, 0] / 1.6) ** 2 - ((v[:, 1] + 9.3) / 1.3) ** 2))
v = v + n * (ta * (muestra(M['bajo']) - .34))[:, None]

def todas(v):
    n = np.zeros_like(v)
    for k, x in F.items(): i = np.unique(x); n[i] = normales(v, x, inv if k == 'piel' else None)[i]
    return n
LUZ = uni(np.array([.52, .62, .72])); LUZ2 = LUZ * [-1, 1, 1]
n = todas(v); nq = len(v); ao = oclusion(v, n, v, todo, 130, 260); somA, somB = (oclusion(v, n, v, todo, 900, 300, L) for L in (LUZ, LUZ2)); print('sombras', round(time.time() - T0, 1))
# distancia al borde del busto: ahi la cabeza se funde con el cuerpo
fp = F['piel']; ed = np.sort(np.vstack([fp[:, [0, 1]], fp[:, [1, 2]], fp[:, [2, 0]]]), 1); ed = np.sort(inv[ed], 1); un, cu = np.unique(ed, axis=0, return_counts=True); bo = np.unique(un[cu == 1]); ib = np.flatnonzero(np.isin(inv, bo) & (rep[:, 1] < -9)); d = cKDTree(rep[ib]).query(rep)[0]
borde = np.where(rep[:, 1] < -8, sua((d - .35) / 3.0), 1); print('borde del busto', len(ib), rep[ib].min(0).round(1), rep[ib].max(0).round(1))

# ---- cada gesto: movimiento, cambio de normal y cambio de sombra ----
ges = {}
for k, dd in GE.items():
    w = v + dd; nn = todas(w); mu = np.linalg.norm(dd, axis=1) > .015; cam = mu | (np.abs(nn - n).max(1) > .07)
    if k in ('parpados', 'mandibula'):
        i = np.flatnonzero(cam | interior); da, ds = np.zeros(nq), np.zeros(nq); da[i] = oclusion(w[i], nn[i], w, todo, 110, 260) - ao[i]; ds[i] = oclusion(w[i], nn[i], w, todo, 700, 300, LUZ) - somA[i]; cam |= np.abs(da) > .03
    else: da = ds = np.zeros(nq)
    i = np.flatnonzero(cam); ges[k] = (i, dd[i], (nn - n)[i], da[i], ds[i]); print(k, len(i), np.abs(dd).max().round(2))
print('gestos', round(time.time() - T0, 1))

# ---- donde se activa cada musculo, difuminado para el lado con piel (3 capas de 4) ----
K = 96; di = np.stack([cv for cv in (gaussian_filter((M['ident'] == k).astype(float), .75 / 35 * N) for k in range(1, 12))] + [np.zeros((N, N))], 0)
c = (np.arange(K) + .5) / K * N - .5; yy, xx = np.meshgrid(c, c, indexing='ij'); act = np.stack([map_coordinates(m, [yy, xx], order=1, mode='nearest') for m in di], 0); act = (np.clip(act * 1.25, 0, 1) * 255).round().astype('u1').reshape(3, 4, K, K).transpose(0, 2, 3, 1)

# ---- rejilla de la piel (angulo, altura) -> radio, para que la mano y las flechas la sigan ----
NS, NY = 81, 97; rng = np.random.default_rng(3); fe = fp[~interior[fp].any(1)]; a, b, c = (rep[fe[:, k]] for k in range(3)); ar = np.linalg.norm(np.cross(b - a, c - a), axis=1); q = np.repeat(np.arange(len(fe)), np.maximum(1, np.ceil(ar / ar.sum() * 900000)).astype(int)); r = rng.random((len(q), 2)); w = r.sum(1) > 1; r[w] = 1 - r[w]; p = a[q] + (b - a)[q] * r[:, :1] + (c - a)[q] * r[:, 1:]
sp = np.arctan2(np.abs(p[:, 0]), p[:, 2] - Z0) * 9; ok = ((sp - 16.9) / 2.9) ** 2 + ((p[:, 1] - .6) / 4.0) ** 2 > 1; p, sp = p[ok], sp[ok]; ro = np.hypot(p[:, 0], p[:, 2] - Z0)
R = np.zeros((NY, NS)); np.maximum.at(R, (np.clip(((p[:, 1] + 19) / 34 * (NY - 1)).round().astype(int), 0, NY - 1), np.clip((sp / (np.pi * 9) * (NS - 1)).round().astype(int), 0, NS - 1)), ro)
hay = R > .5; ys, xs = np.nonzero(hay); di_, j = cKDTree(np.stack([ys, xs], 1)).query(np.stack(np.meshgrid(np.arange(NY), np.arange(NS), indexing='ij'), -1).reshape(-1, 2), k=6); wj = 1 / (di_ + .01) ** 2; R = np.where(hay, R, ((R[ys[j], xs[j]] * wj).sum(1) / wj.sum(1)).reshape(NY, NS)); R = gaussian_filter(R, .9, mode=('nearest', 'reflect'))

# ---- cuerpo: forma propia, pegada por debajo del busto donde se juntan ----
vb, fb = superficie(cuerpo, (-28, -64, -14), (28, -8.5, 13), 1.15); arb = cKDTree(rep[ip]); dd, j = arb.query(vb); j2 = arb.query(vb, k=8)[1]
sabe = (dd < 5) & (borde[ip][j] > .03) & (vb[:, 1] > -19.5); fijo = (vb[:, 1] < -34) | (np.abs(vb[:, 0]) > 19); meta = np.where(sabe[:, None], rep[ip][j2].mean(1) - n[ip][j2].mean(1) * .22 - vb, 0)
a = np.r_[fb[:, 0], fb[:, 1], fb[:, 2]]; b = np.r_[fb[:, 1], fb[:, 2], fb[:, 0]]; W = coo_matrix((np.ones(len(a)), (a, b)), shape=(len(vb),) * 2).tocsr(); W = W + W.T; W.data[:] = 1; Lp = diags(np.asarray(W.sum(1)).ravel()) - W # el resto del pecho acompana sin escalon
libre = ~(sabe | fijo); X = np.where(libre[:, None], 0, meta); X[libre] = splu((Lp[libre][:, libre]).tocsc()).solve(-(Lp[libre] @ X)); vb = vb + X
for _ in range(3): vb = vb + .5 * ((W @ vb) / np.asarray(W.sum(1)) - vb) * (~sabe)[:, None]
fb = fb[(vb[fb][:, :, 1].max(1) > -63)]; nb = normales(vb, fb); alta = fp[(rep[fp][:, :, 1].min(1) > -12)]; jun_v = np.vstack([vb, rep]); jun_f = np.vstack([fb, alta + len(vb)]) # el busto no cuenta: el cuerpo lo sustituye
aob = oclusion(vb + nb * .3, nb, jun_v, jun_f, 110, 300, None, 84., .5); sA, sB = (oclusion(vb + nb * .3, nb, jun_v, jun_f, 900, 320, L, 84., .5) for L in (LUZ, LUZ2))
w = sabe * borde[ip][j]; aob, sA, sB = (x + (y[ip][j] - x) * w for x, y in ((aob, ao), (sA, somA), (sB, somB))); nb = uni(nb + (n[ip][j2].mean(1) - nb) * w[:, None]); print('cuerpo', len(vb), len(fb), sabe.sum(), round(time.time() - T0, 1))

# ---- manos: tres posturas de dedos ----
B = np.load('brazo.npz')
def giro(e, a): e = uni(e); K_ = np.array([[0, -e[2], e[1]], [e[2], 0, -e[0]], [-e[1], e[0], 0]]); return np.eye(3) + np.sin(a) * K_ + (1 - np.cos(a)) * K_ @ K_
def gira(v, e, a): c, s = np.cos(a)[:, None], np.sin(a)[:, None]; return v * c + np.cross(e, v) * s + e * (v @ e)[:, None] * (1 - c)
def pose(flex, abre, pulgar):
    """Mano izquierda. Marco: x hacia el menique, y hacia los dedos, z hacia donde cierra la palma; origen en la muneca."""
    Jt = {k[2:]: B[k].copy() for k in B.files if k.startswith('j_')}; W = Jt['hand']; Y = uni(Jt['finger-3-1'] - W); X = Jt['finger-2-1'] - Jt['finger-5-1']; X = uni(X - Y * (X @ Y)); Z = np.cross(X, Y)
    if (Jt['finger-3-4'] - Jt['finger-3-1']) @ Z < 0: Z = -Z
    Q = np.stack([-X, Y, Z]); # a derechas, para no invertir la mano
    v0 = (B['v'] - W) @ Q.T; J0 = {k: (x - W) @ Q.T for k, x in Jt.items()}; v, J = v0.copy(), {k: x.copy() for k, x in J0.items()}; dist = np.full((len(v), 6), 99.)
    for d in range(1, 6):
        p = [J0[f'finger-{d}-{k}'] for k in (1, 2, 3, 4)]
        for a, b in zip(p[:-1], p[1:]): t = np.clip(((v0 - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); dist[:, d] = np.minimum(dist[:, d], np.linalg.norm(v0 - a - t[:, None] * (b - a), axis=1))
    due = dist.argmin(1)
    for d in (2, 3, 4, 5):
        p = [J0[f'finger-{d}-{k}'] for k in (1, 2, 3, 4)]; q = due == d; di = [uni(p[k + 1] - p[k]) for k in range(3)]; lat, su, P, rot, cent = -np.radians(abre[d - 2]), 0., v0[q], [], [p[0].copy()]
        for k in range(3): su += np.radians(flex[d - 2][k]); u = di[k]; E = np.array([np.sin(lat) * np.cos(su), np.cos(lat) * np.cos(su), np.sin(su)]); e = np.cross(u, E); s = np.linalg.norm(e); rot.append(giro(e, np.arctan2(s, u @ E)) if s > 1e-6 else np.eye(3))
        t = [(P - p[k]) @ di[k] for k in range(3)]; w0 = 1 - sua((t[0] + .55) / 1.1); a1, a2 = sua((t[1] + .35) / .7), sua((t[2] + .3) / .6); w = [(1 - w0) * (1 - a1), (1 - w0) * a1 * (1 - a2), (1 - w0) * a1 * a2]; res = P * w0[:, None]
        for k in range(3): res = res + ((P - p[k]) @ rot[k].T + cent[k]) * w[k][:, None]; cent.append(rot[k] @ (p[k + 1] - p[k]) + cent[k])
        v[q] = res
        for k in range(4): J[f'finger-{d}-{k + 1}'] = cent[k]
    b0, q = J0['finger-1-1'], due == 1; w = sua(((v0 - b0) @ uni(J0['finger-1-2'] - b0) + 1.1) / 2.0) * q
    for e, a in ((np.array([0, 0, 1.]), -pulgar[0]), (np.array([0, 1., 0]), -pulgar[1])):
        v = gira(v - b0, e, np.radians(a) * w) + b0
        for k in (2, 3, 4): J[f'finger-1-{k}'] = giro(e, np.radians(a)) @ (J[f'finger-1-{k}'] - b0) + b0
    # la piel entre el pulgar y el indice: se reparte el movimiento de alrededor, para que no se rompa
    f_ = B['f']; a, b = np.r_[f_[:, 0], f_[:, 1], f_[:, 2]], np.r_[f_[:, 1], f_[:, 2], f_[:, 0]]; A = coo_matrix((np.ones(len(a)), (a, b)), shape=(len(v),) * 2).tocsr(); A = A + A.T; A.data[:] = 1; Lp = diags(np.asarray(A.sum(1)).ravel()) - A
    est = np.linalg.norm(v[a] - v[b], axis=1) / np.maximum(np.linalg.norm(v0[a] - v0[b], axis=1), 1e-6); mal = np.zeros(len(v), bool); r = (est > 1.35) | (est < .6); mal[a[r]] = mal[b[r]] = True
    m1, i1 = (J0['finger-1-2'] + J0['finger-1-1']) / 2, J0['finger-2-1']; t = np.clip((v0 - m1) @ (i1 - m1) / ((i1 - m1) @ (i1 - m1)), 0, 1); mal &= np.linalg.norm(v0 - m1 - t[:, None] * (i1 - m1), axis=1) < 3.2; antes = est[r].max()
    for _ in range(2): mal |= (A @ mal.astype(float)) > 0
    L2 = (Lp @ Lp).tocsr(); D_ = v - v0; D_[mal] = splu(L2[mal][:, mal].tocsc()).solve(-(L2[mal][:, ~mal] @ D_[~mal])); v = v0 + D_
    est = np.linalg.norm(v[a] - v[b], axis=1) / np.maximum(np.linalg.norm(v0[a] - v0[b], axis=1), 1e-6); print('  piel del pulgar: puntos', mal.sum(), 'estiron', antes.round(2), '->', est[mal[a] & mal[b]].max().round(2))
    return v, J, sua((2.2 - v0[:, 1]) / 5.5)
POSES = {'yemas': ([[14 * (1 + .06 * (d - 3)), 16 * (1 + .06 * (d - 3)), 10] for d in (2, 3, 4, 5)], [-5, 0, 4, 9], (24, 10)), 'plana': ([[7, 9, 5], [7, 9, 5], [8, 10, 6], [9, 11, 7]], [-3, 0, 2, 5], (30, 8)),
         'dos': ([[16, 14, 8], [17, 14, 8], [58, 74, 40], [64, 78, 42]], [-2, 1, 1, 2], (34, 26))}
manos = {}
for k, (fl, ab, pu) in POSES.items():
    h, J, w = pose(fl, ab, pu); hf = B['f']; nh = normales(h, hf); h, hf2, nh, (w,) = divide(h, hf, nh, lambda p: np.full(len(p), .42), [w]); nh = normales(h, hf2); aoh = oclusion(h, nh, h, hf2, 110, 300, None, 60., .16)
    yem = np.mean([J[f'finger-{d}-{m}'] for d in ((2, 3) if k == 'dos' else (2, 3, 4)) for m in (3, 4)], 0); esf = [[*J[f'finger-{d}-{m}'], .85] for d in (2, 3, 4, 5) for m in (2, 4)] + [[*J['finger-1-3'], .95], [*J['hand'], 2.4], [*((J['finger-3-1'] + J['hand']) / 2), 2.8]]
    manos[k] = dict(v=h, f=hf2, n=nh, ao=aoh, w=w, yemas=yem, codo=uni(J['elbow']), esf=np.array(esf)); print('mano', k, len(h), len(hf2), 'det', np.sign(np.einsum('ij,ij->i', np.cross(h[hf2[:, 1]] - h[hf2[:, 0]], h[hf2[:, 2]] - h[hf2[:, 0]]), h[hf2].mean(1) - h.mean(0)).sum()))
assert len(v) < 65536 and max(len(m['v']) for m in manos.values()) < 65536

# ---- archivo: cabecera JSON + enteros ----
b = bytearray(); E = 22.; EB = 70.; cab = {'e': E, 'n': len(v), 'luz': LUZ.tolist(), 'rejilla': [NS, NY], 'act': K, 'piezas': {}, 'gestos': {}, 'manos': {}}
def pon(a, t):
    a = np.ascontiguousarray(a)
    if t == 'i2': a = np.clip(np.round(a * 32767), -32767, 32767)
    if t == 'i1': a = np.clip(np.round(a * 127), -127, 127)
    if t == 'u1n': a, t = np.clip(np.round(a * 255), 0, 255), 'u1'
    while len(b) % 4: b.append(0)
    o = len(b); b.extend(a.astype('<' + t).tobytes()); return o
c4 = lambda a, x=None: np.c_[a, np.zeros(len(a)) if x is None else x]
cab |= {'v': pon(c4(v / E), 'i2'), 'nor': pon(c4(n), 'i1'), 'rep': pon(c4(rep / E), 'i2'), 'luces': pon(np.stack([ao, somA, somB, borde], 1), 'u1n'), 'radio': pon(R * 1000, 'u2'), 'activa': pon(act, 'u1')}
for k, x in F.items(): cab['piezas'][k] = [pon(x, 'u2'), int(x.size)]
for k, (i, d_, dn, da, ds) in ges.items(): e = float(max(np.abs(d_).max(), .1)); cab['gestos'][k] = dict(n=len(i), e=e, i=pon(i, 'u2'), d=pon(c4(d_ / e, ds), 'i2'), m=pon(c4(dn / 2, da), 'i1'))
cab['cuerpo'] = dict(n=len(vb), e=EB, v=pon(c4(vb / EB), 'i2'), nor=pon(c4(nb), 'i1'), luces=pon(np.stack([aob, sA, sB, np.ones(len(vb))], 1), 'u1n'), i=pon(fb, 'u2'), t=int(fb.size))
for k, m in manos.items(): cab['manos'][k] = dict(n=len(m['v']), e=32., v=pon(c4(m['v'] / 32., m['w']), 'i2'), nor=pon(c4(m['n']), 'i1'), luces=pon(np.stack([m['ao'], m['ao'] * 0 + 1, m['ao'] * 0 + 1, m['ao'] * 0 + 1], 1), 'u1n'), i=pon(m['f'], 'u2'), t=int(m['f'].size), yemas=m['yemas'].round(3).tolist(), codo=m['codo'].round(4).tolist(), esf=m['esf'].round(2).tolist())
h = json.dumps(cab, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open(OUT + '/muneco.bin', 'wb').write(len(h).to_bytes(4, 'little') + h + bytes(b)); print(round(len(b) / 1e6, 2), 'MB', round(time.time() - T0, 1), 's')
