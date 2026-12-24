"""Saca del cuerpo base solo el antebrazo y la mano izquierdos, con el centro de sus articulaciones."""
import sys, numpy as np
sys.argv=['x',sys.argv[1]]; src=open('lector.py',encoding='utf-8').read().split("v, vt, f, ft, g = obj(Q + '/ict")[0]; exec(src)
v, _, f, _, g = obj(Q+'/makehuman/base.obj'); v = v*10
J = {k[8:]: v[np.unique(f[g==k])].mean(0) for k in set(g) if k.startswith('joint-l-') and any(x in k for x in ('elbow','hand','finger'))}
for k in sorted(J): print(k, J[k].round(1))
e, w = J['elbow'], J['hand']; d = (w-e)/np.linalg.norm(w-e); b = f[g=='body']; t = (v-e)@d; cerca = (v[:,0]>30)
q = (cerca[b]&(t[b]>1.0)).all(1); b = b[q]; i, r = np.unique(b, return_inverse=True); np.savez_compressed('brazo.npz', v=v[i], f=r.reshape(-1,3), **{'j_'+k: x for k,x in J.items()}); print(len(i), len(b), 'largo antebrazo', np.linalg.norm(w-e).round(1))
