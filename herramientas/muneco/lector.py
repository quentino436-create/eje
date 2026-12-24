"""Lee los .obj auditados (solo v, vt, f, usemtl y g) y guarda numpy. Uso: lector.py <cuarentena>"""
import sys, glob, os, numpy as np
Q = sys.argv[1]
def obj(ruta, caras=True):
    v, vt, f, ft, g, grupo = [], [], [], [], [], ''
    for l in open(ruta, encoding='ascii'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif not caras: continue
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] in ('g', 'usemtl'): grupo = p[1] if len(p) > 1 else ''
        elif p[0] == 'f':
            q = [x.split('/') for x in p[1:]]; a = [int(x[0]) - 1 for x in q]; b = [int(x[1]) - 1 if len(x) > 1 and x[1] else -1 for x in q]
            assert min(a) >= 0 and max(a) < len(v)
            for k in range(1, len(a) - 1): f.append([a[0], a[k], a[k + 1]]); ft.append([b[0], b[k], b[k + 1]]); g.append(grupo)
    return np.array(v), np.array(vt), np.array(f), np.array(ft), np.array(g)
v, vt, f, ft, g = obj(Q + '/ict-facekit/generic_neutral_mesh.obj'); d = {}
for r in glob.glob(Q + '/ict-facekit/*.obj'):
    k = os.path.basename(r)[:-4]
    if k != 'generic_neutral_mesh': w = obj(r, False)[0]; assert w.shape == v.shape; d['d_' + k] = (w - v).astype(np.float32)
np.savez_compressed('ict.npz', v=v, vt=vt, f=f, ft=ft, g=g, **d)
print('ict', v.shape, f.shape, v.min(0).round(2), v.max(0).round(2), sorted(set(g)))
for k, x in d.items(): n = np.linalg.norm(x, axis=1); j = n > .3 * n.max(); print(f'{k:16} max {n.max():.2f} mueve {(n>1e-4).sum():6} centro {np.average(v[j],0,n[j]).round(1)}')
v, vt, f, ft, g = obj(Q + '/makehuman/base.obj')
m = np.isin(g, ['body']); print('mh', v.shape, 'cuerpo', m.sum(), v[np.unique(f[m])].min(0).round(2), v[np.unique(f[m])].max(0).round(2))
np.savez_compressed('mh.npz', v=v, f=f[m])
