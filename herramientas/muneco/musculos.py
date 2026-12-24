"""Pinta los musculos de media cara en un mapa (s = angulo*9 cm, y = altura): fibras, relieve, tendon y grupo."""
import numpy as np, cv2
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates
import os; N = int(os.environ.get("MAPA", 1024)); SM = np.pi*9; Y0, Y1 = -20., 15.
S, Y = np.meshgrid((np.arange(N)+.5)/N*SM, Y1-(np.arange(N)+.5)/N*(Y1-Y0)); PS = SM/N; PY = (Y1-Y0)/N
rng = np.random.default_rng(7)
R = [gaussian_filter(rng.standard_normal((512,512)), 1.0, mode='wrap') for _ in range(5)]; R = [r/r.std() for r in R]
def ruido(a, b, k=0): return map_coordinates(R[k], [np.mod(a,512), np.mod(b,512)], order=1, mode='wrap')
def fibra(cruz, largo, k=0):
    """cruz y largo en cm. Haces de 1,4 mm con hilos finos dentro; ondulan un poco."""
    w = cruz + .035*ruido(largo*.9, cruz*1.5, 3)
    haz = ruido(w*11, largo*.55, k); hilo = ruido(w*34, largo*.9, (k+1)%5); fino = ruido(w*80, largo*1.6, (k+2)%5)
    return haz, hilo, fino
sua = lambda x: np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
luz = np.full((N,N), .80); carne = np.zeros((N,N)); alt = np.zeros((N,N)); ident = np.zeros((N,N),np.uint8); cav = np.ones((N,N))
# fondo: fascia clara con vetas suaves
v1 = ruido(S*3,Y*3,0)*.5+ruido(S*9,Y*9,1)*.3; luz += v1*.03; alt += v1*.012
def curva(p, n=500):
    p = np.array(p,float); t = np.linspace(0,len(p)-1,n); i = np.clip(t.astype(int),0,len(p)-2); f = (t-i)[:,None]
    q = np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]); a,b,c,d = q[i],q[i+1],q[i+2],q[i+3]
    return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f**3)
def capa(mask, u_largo, cruz, borde, grueso, gid, ten, base, k, tono=0., sombra=.45):
    """mask 0..1; borde 0 (canto) .. 1 (centro); ten 0..1 = tendon."""
    global luz, carne, alt, cav, ident
    haz, hilo, fino = fibra(cruz, u_largo, k)
    sal = grueso*np.sqrt(np.clip(1-(1-np.clip(borde,0,1))**2.2,0,1))
    h = base+sal+(.020*haz+.010*hilo+.004*fino)*(1-.55*ten)
    l = .60+tono+.085*haz+.085*hilo+.05*fino+.10*np.clip(borde,0,1); l = l*(1-ten)+(.86+.05*hilo+.03*fino)*ten
    # sombra que deja sobre lo de debajo
    b = gaussian_filter(mask, 9*N/2048); cav[:] = cav*(1-sombra*np.clip(b-mask,0,1)*1.6)
    m = mask; luz = luz*(1-m)+l*m; carne = carne*(1-m)+(1-ten)*m; alt = alt*(1-m)+h*m; cav = cav*(1-m)+(.72+.28*np.clip(borde*2.2,0,1))*m; ident[m>.5] = gid
def tira(p, anchos, gid, grueso=.14, base=.05, ten=(.10,.12), k=0, tono=0., punta=.35, abanico=0.):
    c = curva(p); L = np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]; an = np.interp(np.linspace(0,1,len(c)),np.linspace(0,1,len(anchos)),anchos)/2
    r = max(anchos)*.75+.3; zona = (S>c[:,0].min()-r)&(S<c[:,0].max()+r)&(Y>c[:,1].min()-r)&(Y<c[:,1].max()+r)
    q = np.stack([S[zona],Y[zona]],1); d, i = cKDTree(c).query(q); t = np.gradient(c,axis=0); t /= np.linalg.norm(t,axis=1,keepdims=True)
    lado = (q[:,0]-c[i,0])*-t[i,1]+(q[:,1]-c[i,1])*t[i,0]; fuera = np.abs((q-c[i])[:,0]*t[i,0]+(q-c[i])[:,1]*t[i,1]); u = L[i]/L[-1]
    dent = .06*ruido(lado*14,u*4,4) # extremos deshilachados
    w = an[i]*(1-punta*np.clip(1-u/.06,0,1)**2*0); x = lado/w
    m = sua((1-np.abs(x))*w/.05)*sua((.30-fuera+dent*2.2)/.40); t0,t1 = ten; tt = (np.clip(1-u/max(t0,1e-3)+dent*1.5,0,1) if t0>0 else 0)+(np.clip(1-(1-u)/max(t1,1e-3)+dent*1.5,0,1) if t1>0 else 0)+u*0
    def pon(a, v=0.): z = np.full((N,N),float(v)); z[zona]=a; return z
    fin = np.clip(np.minimum(u,1-u)/.12,0,1)
    capa(pon(m), pon(u*L[-1]), pon(x*np.interp(u,[0,1],[1,1])*np.mean(anchos)/2), pon((1-np.abs(x))*w/.45*(.35+.65*fin)), grueso, gid, pon(sua(tt)), base, k, tono)
def anillo(cx, cy, rx, ry, dentro, gid, grueso, base, k, asim=lambda a: 1., tono=0.):
    dx, dy = (S-cx)/rx, (Y-cy)/ry; a = np.arctan2(dy,dx); r = np.hypot(dx,dy)/asim(a); mr = (rx+ry)/2
    m = sua((1-r+.02*ruido(a*20,r*3,4))*mr/.10)*sua((r-dentro)*mr/.06); b = np.minimum((1-r),(r-dentro))*mr/.5
    capa(m, np.abs(a)*mr*.7+3, r*mr, b, grueso, gid, np.zeros((N,N)), base, k, tono)
def zona_fibras(mask, largo, cruz, borde, **o): capa(mask, largo, cruz, borde, **o)
Zr = np.zeros((N,N))
# --- cuello hondo: todo lo que queda debajo de la mandibula
m = sua((-7.6-.16*np.clip(S-2,0,9)*-.35-Y)/.5)*(S<26); zona_fibras(m, Y, S*.9, np.full((N,N),.35), grueso=.04, gid=10, ten=Zr, base=0., k=2, tono=-.12)
tira([(24.5,1.5),(21,-5),(17.5,-11),(17,-19)],[3.5,5,7.5,9],11,.12,.04,(.05,-1),1,-.02)
tira([(19.5,-1.5),(16.5,-7),(14.5,-13)],[2.2,2.6,2.6],10,.08,.04,(-1,-1),3,-.05)
tira([(1.5,-9.6),(1.4,-12.5),(.9,-16.2)],[2.4,2.6,2.2],10,.07,.05,(-1,-1),0,-.02)
tira([(4.4,-9.8),(6.0,-12),(9.5,-15.5)],[1.2,1.3,1.2],10,.06,.04,(-1,-1),4,-.04)
tira([(16.4,-1.9),(14.2,-5.6),(9.6,-10.4),(5.6,-13.6),(2.2,-16.2)],[2.0,2.9,2.9,2.4,1.3],9,.22,.08,(.10,.16),1)
tira([(13.6,-6.6),(11.0,-10.8),(9.0,-15.8)],[1.2,1.9,2.4],9,.12,.06,(-1,.10),2)
# --- hueso temporal y abanico del temporal
px, py = 9.9, .2; dx, dy = S-px, Y-py; ang = np.arctan2(dy,dx); rad = np.hypot(dx,dy); lim = np.interp(ang,[.75,1.1,1.5,1.9,2.25,2.5],[8.2,9.2,9.4,8.7,6.4,4.4])
m = sua((lim-rad+.1*ruido(ang*20,rad,4))/.15)*sua((ang-.62)/.04)*sua((2.52-ang)/.04)*(Y>1.0)
capa(m, rad, ang*4.2, np.minimum(np.minimum(lim-rad,(ang-.62)*rad),(2.52-ang)*rad)/1.2, .12, 7, sua((1.5-(Y-1.0))/2.2)*.75+.18, .03, 0, .02)
# --- galea y frontal
m = sua((Y-9.6)/.8)*(S<27); luz = luz*(1-m)+(.86+.03*ruido(S*18,Y*1.2,1)+.03*ruido(S*5,Y*.7,2))*m
sup = 10.6-.045*(S-2.6)**2; inf = 4.75+.06*np.clip(S-3,0,9)**1.5; bl = np.minimum(sup-Y, Y-inf)
m = sua((sup-Y+.22*ruido(S*7,Y*.8,4))/.35)*sua((Y-inf)/.2)*sua((S-.35-.10*np.clip(Y-6.5,0,9))/.12)*sua((7.3-S+.2*(Y-7))/.15)
capa(m, Y, S-.10*(S-1)*(Y-5)*.12, np.minimum(bl,np.minimum(S-.3,7.4-S))/1.0, .10, 1, sua((Y-sup+1.5)/1.5)*.8, .03, 3)
# --- cara honda
tira([(9.6,-2.9),(6.6,-3.3),(2.9,-3.4)],[3.0,3.4,2.2],6,.07,.02,(.05,.08),2,-.05)
tira([(9.0,.7),(9.7,-2.2),(10.9,-5.9)],[3.5,3.7,2.9],7,.24,.08,(.16,.07),4)
tira([(11.5,.6),(11.4,-1.6),(11.2,-3.6)],[1.4,1.7,.7],7,.10,.04,(.10,.05),1,-.04)
tira([(6.6,1.25),(9.5,1.35),(14.3,1.2)],[1.7,1.0,.9],0,.10,.12,(1.,1.),0) # pomulo y arco (hueso)
tira([(.62,-5.4),(.85,-6.6),(.95,-7.7)],[.8,1.25,1.1],8,.12,.03,(.05,.08),3)
tira([(2.7,-7.9),(2.0,-6.4),(1.3,-4.9)],[2.0,1.8,1.5],8,.08,.05,(.08,.05),0)
tira([(4.6,-7.6),(3.9,-5.7),(2.95,-3.75)],[3.0,1.7,.7],8,.11,.09,(.07,.06),2)
# --- nariz, elevadores y cigomaticos
tira([(2.3,-.55),(1.75,.75),(.2,1.75)],[.9,1.35,1.1],3,.06,.04,(.08,.25),1)
tira([(.42,3.4),(.45,4.6),(.55,6.0)],[.55,.75,.7],1,.07,.06,(.12,.05),0)
tira([(4.2,1.9),(3.3,.1),(2.1,-1.9)],[2.3,1.6,1.1],4,.10,.07,(.07,.08),3,-.02)
tira([(1.35,3.2),(1.75,1.2),(2.1,-1.1)],[.55,.65,.7],3,.09,.10,(.08,.08),4)
tira([(6.3,1.3),(4.6,-.5),(2.55,-2.35)],[.75,.75,.6],4,.13,.12,(.07,.08),1)
tira([(8.2,.95),(5.9,-1.1),(3.0,-3.15)],[1.15,1.3,.8],4,.20,.13,(.08,.07),2)
tira([(8.9,-4.5),(6.2,-3.9),(3.1,-3.5)],[2.0,1.1,.5],4,.07,.10,(.10,.05),0)
# --- anillos: ojos y labios
anillo(3.55,3.55,3.15,2.55,.0,2,.09,.12,3,lambda a: 1+.05*np.cos(2*a)-.05*np.sin(a))
anillo(0,-3.35,3.15,1.95,.0,5,.10,.12,1,lambda a: 1-.04*np.sin(a))
luz *= .55+.45*cav; luz = np.clip(luz,0,1)
bajo = gaussian_filter(alt, 7*N/2048); fino = alt-bajo*.75
gs = np.gradient(fino,axis=1)/PS; gy = -np.gradient(fino,axis=0)/PY; ENC = 1.2
cod = lambda g: (np.clip(g/ENC*.5+.5,0,1)*255).round().astype(np.uint8)
np.savez_compressed('mapa.npz', bajo=bajo.astype(np.float32), ident=ident)
def guarda(ruta, *c): cv2.imwrite(ruta, np.dstack(c[::-1]))
import sys; OUT = sys.argv[1]
u8 = lambda a: (np.clip(a,0,1)*255).round().astype(np.uint8)
guarda(OUT+'/musculo_color.png', u8(luz), u8(carne), ident*20); guarda(OUT+'/musculo_relieve.png', cod(gs), cod(gy), u8(cav))
# --- mapa de la piel: labios, cejas y poros
lab = np.zeros((N,N)); ceja = np.zeros((N,N),np.uint8); a2 = lambda s,y: (int(s/PS*16), int((Y1-y)/PY*16))
eje = curva([(1.25,5.15),(2.4,5.5),(4.0,5.85),(5.5,5.65),(6.7,5.0)],400); tt = np.gradient(eje,axis=0); tt/=np.linalg.norm(tt,axis=1,keepdims=True)
E = 4; lienzo = np.zeros((int(3.4/PY*E), int(8/PS*E)),np.float32); a2 = lambda s,y: (int(s/PS*E*16), int((7.2-y)/PY*E*16)) # a 4x y luego se reduce: pelos finos
for j in range(330):
    u = rng.random()**.95; i = int(u*395); w = np.interp(u,[0,.12,.5,.8,1],[.20,.30,.25,.14,.03]); o = (rng.random()*2-1); n_ = np.array([-tt[i,1],tt[i,0]])
    p = eje[i]+n_*o*w; inc = np.interp(u,[0,.15,.6,1],[1.2,.7,.3,.05])*(1 if o<.35 else .1)-(.3 if o>.5 else 0)+.12*rng.standard_normal(); d = tt[i]*np.cos(inc)+n_*np.sin(inc); l = np.interp(u,[0,.4,1],[.34,.50,.38])*(.7+.5*rng.random())
    capa_ = np.zeros_like(lienzo,np.uint8); q = [p+d*l*t+tt[i]*.10*t*t for t in np.linspace(0,1,7)]; cv2.polylines(capa_,[np.array([a2(*x) for x in q])],False,255,2,cv2.LINE_AA,4); lienzo = lienzo+(1-lienzo)*capa_/255*(.45+.35*rng.random())
red = cv2.resize(lienzo,(lienzo.shape[1]//E,lienzo.shape[0]//E),interpolation=cv2.INTER_AREA); ceja = np.zeros((N,N)); y0 = int((Y1-7.2)/PY); ceja[y0:y0+red.shape[0],:red.shape[1]] = red
ceja = np.clip(ceja*1.15+gaussian_filter(ceja,.12/PY)*.28,0,1)
arriba = np.interp(np.abs(S),[0,.45,1.0,1.9,2.75],[-2.72,-2.62,-2.58,-2.85,-3.38]); abajo = np.interp(np.abs(S),[0,1.0,1.9,2.75],[-4.42,-4.35,-4.0,-3.42])
lab = sua((arriba-Y)/.16)*sua((Y-abajo)/.22)*(S<2.8)
por_ = gaussian_filter(rng.standard_normal((N,N)),1.6); por_/=por_.std(); por2 = gaussian_filter(rng.standard_normal((N,N)),4.); por2/=por2.std()
est = ruido(S*16+ruido(S*2,Y*2,1)*.4,Y*1.3,2)*lab; hp = (-np.abs(por_)*.0028+por2*.0035)*(1-lab)+est*.010-0*S
gs = np.gradient(hp,axis=1)/PS; gy = -np.gradient(hp,axis=0)/PY
guarda(OUT+'/piel_color.png', u8(lab), u8(ceja), u8(.5+.10*ruido(S*1.2,Y*1.2,0)+.06*ruido(S*4,Y*4,1))); guarda(OUT+'/piel_relieve.png', cod(gs*2), cod(gy*2), u8(Zr))
vis = cv2.resize(np.dstack([u8(luz*(1-carne*.55)),u8(luz*(1-carne*.5)),u8(luz)]),(1100,1360)); cv2.imwrite('mapa_vista.png', vis[60:1360,:800]); print('ok', alt.max())
