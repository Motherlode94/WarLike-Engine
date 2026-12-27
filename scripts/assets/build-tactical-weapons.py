#!/usr/bin/env python3
"""WarLike Tactical Weapons: 87 fictional weapons and 6 accessories in the style of the realistic soldiers.

  python3 scripts/assets/build-tactical-weapons.py        (needs numpy and pillow)

Metres; +Z is the barrel, +Y the top. The origin of the file is the pistol grip: it goes in Socket_Weapon. Moving parts
(magazine, bolt, trigger, pump…) are nodes of their own, with the clips Fire and Reload; Socket_* nodes mark the muzzle,
the left hand, the sight rail and the magazine. Everything is drawn here: no outside model, texture or trademark.
"""
import io,json,struct,sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter

sys.path.insert(0,str(Path(__file__).resolve().parent))
ROOT=Path(__file__).resolve().parents[2];OUT=ROOT/'assets/free/warlike/tactical-weapons'
SIZE=256;TILE=.16 # one texture tile, in metres

# ---- materials: small tiling colour textures, worn like field equipment, with one roughness and metalness each
def noise(seed,cells,size=SIZE):
    g=np.random.default_rng(seed).random((cells,cells));g=np.pad(g,((0,1),(0,1)),'wrap');t=np.linspace(0,cells,size,endpoint=False);i=t.astype(int);f=t-i;f=f*f*(3-2*f)
    a=g[i][:,i]*(1-f)+g[i][:,i+1]*f;b=g[i+1][:,i]*(1-f)+g[i+1][:,i+1]*f;return a*(1-f[:,None])+b*f[:,None]
def fbm(seed,cells=4,octaves=5):return sum(noise(seed+k,cells*2**k)/2**k for k in range(octaves))/sum(1/2**k for k in range(octaves))
def grain(seed):return np.random.default_rng(seed).random((SIZE,SIZE))
def camo(seed,colours):
    out=np.zeros((SIZE,SIZE,3))+colours[0]
    for k,c in enumerate(colours[1:]):out[fbm(seed+11*k,5,3)>.545]=c
    return np.kron(out[::4,::4],np.ones((4,4,1))) # digital pattern
def scratches(seed,n):
    r=np.random.default_rng(seed);m=np.zeros((SIZE,SIZE))
    for _ in range(n):
        x,y=r.random(2)*SIZE;a=r.normal(0,.5);l=int(r.integers(8,60))
        for t in range(l):m[int(y+t*np.sin(a))%SIZE,int(x+t*np.cos(a))%SIZE]=1
    return m
def textures():
    c=lambda *v:np.array(v,float);M={}
    def put(name,colour,rough,metal,wear=0,bright=c(150,150,150),seed=1):
        base=colour if colour.ndim==3 else np.zeros((SIZE,SIZE,3))+colour;f=fbm(seed);base=base*(.82+.36*f)[...,None]+(grain(seed+9)-.5)[...,None]*7
        s=np.asarray(Image.fromarray((scratches(seed,wear)*255).astype('u1')).filter(ImageFilter.GaussianBlur(.5)))/255*.55;base=base*(1-s[...,None])+bright*s[...,None]
        M[name]=(base.clip(0,255).astype('u1'),rough,metal)
    put('GunMetal',c(66,69,73),.48,.45,26,seed=1);put('BlackPolymer',c(47,48,50),.7,.05,10,c(80,80,80),2);put('TanPolymer',c(126,110,82),.74,.03,12,c(186,168,132),3);put('OliveDrab',c(80,84,55),.76,.05,12,c(130,132,100),4)
    put('Camo',camo(5,[c(112,102,76),c(78,82,56),c(62,53,40),c(140,130,102)]),.78,.03,8,c(180,170,140),5);put('Rubber',c(31,31,32),.92,0,0,seed=6);put('Steel',c(132,134,137),.36,.6,22,c(190,190,190),7);put('Brass',c(184,142,66),.38,.6,8,c(230,200,130),8)
    rings=np.sin((np.arange(SIZE)/SIZE*2*np.pi*7)[:,None]+fbm(9,3)*7);put('Wood',np.stack([88+15*rings,60+11*rings,38+7*rings],-1),.6,0,8,c(150,110,70),9);put('Glass',c(38,62,78),.08,.1,0,seed=10);put('RedPaint',c(150,34,26),.55,.1,8,c(200,120,110),11);put('YellowPaint',c(196,158,40),.55,.1,8,seed=12)
    return M
MATERIALS=['GunMetal','BlackPolymer','TanPolymer','OliveDrab','Camo','Rubber','Steel','Brass','Wood','Glass','RedPaint','YellowPaint']

class Part:
    """A node of the weapon: triangles by material, around its own pivot."""
    def __init__(s,name,pivot=(0,0,0)):s.name=name;s.pivot=np.array(pivot,float);s.tris={}
    def face(s,m,p,n=None):
        p=np.array(p,float)
        for i in range(1,len(p)-1):
            t=p[[0,i,i+1]];k=np.cross(t[1]-t[0],t[2]-t[0]);l=np.linalg.norm(k)
            if l<1e-12:continue
            s.tris.setdefault(m,[]).append((t,np.array(n)[[0,i,i+1]] if n is not None else np.tile(k/l,(3,1))))
    def box(s,m,c,d,b=.0016):
        """Bevelled box: centre, size (x, y, z)."""
        x,y,z=c;w,h,l=d;b=min(b,min(d)*.3);s.side(m,[(z-l/2,y-h/2),(z+l/2,y-h/2),(z+l/2,y+h/2),(z-l/2,y+h/2)],w,x,b)
    def side(s,m,pts,w,x=0,b=.0016):
        """Side outline (z, y) given the thickness w, edges bevelled."""
        q=np.array(pts,float);area=np.sum(q[:,0]*np.roll(q[:,1],-1)-np.roll(q[:,0],-1)*q[:,1])
        if area<0:q=q[::-1]
        n=len(q);e=np.roll(q,-1,0)-q;e/=np.linalg.norm(e,axis=1,keepdims=True)+1e-12;nr=np.c_[-e[:,1],e[:,0]];pr=np.roll(nr,1,0);mi=pr+nr;mi/=np.maximum(np.sum(mi*nr,1,keepdims=True),.35);inner=q+mi*b
        P=lambda a,xx:np.c_[np.full(n,xx),a[:,1],a[:,0]]
        for sg in(1,-1):
            o,i=P(q,x+sg*(w/2-b)),P(inner,x+sg*w/2)
            for k in range(n):
                j=(k+1)%n;f=[o[k],o[j],i[j],i[k]];s.face(m,f if sg<0 else f[::-1])
            for t in ears(inner):f=i[list(t)];s.face(m,f if sg<0 else f[::-1])
        a,c=P(q,x-(w/2-b)),P(q,x+(w/2-b))
        for k in range(n):j=(k+1)%n;s.face(m,[a[k],c[k],c[j],a[j]])
    def tube(s,m,rings,c=(0,0),n=14,axis='z',inner=None):
        """Turned shape along an axis: rings of (position, radius); inner = radius of the bore at the front."""
        a=np.linspace(0,2*np.pi,n,endpoint=False);u=np.c_[np.cos(a),np.sin(a)]
        def at(pos,r):
            v=u*r
            return {'z':np.c_[c[0]+v[:,0],c[1]+v[:,1],np.full(n,pos)],'y':np.c_[c[0]+v[:,0],np.full(n,pos),c[1]-v[:,1]],'x':np.c_[np.full(n,pos),c[1]+v[:,0],c[0]+v[:,1]]}[axis]
        nrm=lambda:{'z':np.c_[u,np.zeros(n)],'y':np.c_[u[:,0],np.zeros(n),-u[:,1]],'x':np.c_[np.zeros(n),u[:,0],u[:,1]]}[axis];N=nrm()
        for (p,r),(q,t) in zip(rings,rings[1:]):
            A,B=at(p,r),at(q,t);flat=abs(q-p)<1e-6
            for k in range(n):j=(k+1)%n;s.face(m,[A[k],A[j],B[j],B[k]],None if flat else [N[k],N[j],N[j],N[k]])
        s.face(m,at(*rings[0])[::-1]);p,r=rings[-1]
        if inner:
            A,B,C=at(p,r),at(p,inner),at(p-.03,inner)
            for k in range(n):j=(k+1)%n;s.face(m,[A[k],A[j],B[j],B[k]]);s.face('Rubber',[B[k],B[j],C[j],C[k]])
            s.face('Rubber',C)
        else:s.face(m,at(p,r))
def ears(p):
    idx=list(range(len(p)));out=[];cr=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    while len(idx)>3:
        for k in range(len(idx)):
            a,b,c=idx[k-1],idx[k],idx[(k+1)%len(idx)]
            if cr(p[a],p[b],p[c])>1e-12 and not any(cr(p[a],p[b],p[q])>=0 and cr(p[b],p[c],p[q])>=0 and cr(p[c],p[a],p[q])>=0 for q in idx if q not in(a,b,c)):out.append((a,b,c));idx.pop(k);break
        else:break
    if len(idx)==3:out.append(tuple(idx))
    return out

# ---- pieces shared by the weapons
def rail(p,z0,z1,y,m='GunMetal',x=0,side=False):
    n=max(2,int((z1-z0)/.01));w,h=.021,.006
    if not side:p.box(m,(x,y+h*.3,(z0+z1)/2),(w*.75,h*.7,z1-z0),.0008)
    for k in range(n):
        z=z0+(k+.5)*(z1-z0)/n
        if side:p.box(m,(x,y,z),(h,w*.8,.0055),.0006)
        else:p.box(m,(x,y+h*.95,z),(w,h*.75,.0055),.0006)
def grip(p,m='BlackPolymer',z=0,y=0,h=.105,w=.031):
    p.side(m,[(z-.022,y+.012),(z+.022,y+.012),(z+.019,y-.012),(z+.012,y-.04),(z+.003,y-h),(z-.036,y-h+.004),(z-.032,y-.05),(z-.03,y-.012)],w,b=.006)
    for k in range(5):p.box('Rubber',(0,y-.032-k*.013,z-.0085-k*.0022),(w+.0014,.005,.022),.001)
def trigger(ps,z=.032,y=.012,guard='BlackPolymer'):
    b=ps[0];b.side(guard,[(z-.012,y-.03),(z+.034,y-.03),(z+.042,y-.004),(z+.038,y-.004),(z+.031,y-.026),(z-.012,y-.026)],.013,b=.001);t=Part('Trigger',(0,y,z+.006));t.side('GunMetal',[(z+.001,y+.002),(z+.01,y+.002),(z+.01,y-.009),(z+.014,y-.021),(z+.009,y-.021),(z+.003,y-.01)],.007,b=.0012);ps.append(t)
def magazine(ps,z,y,kind,m='BlackPolymer',l=.062,h=.17,w=.024):
    p=Part('Magazine',(0,y,z));a=l/2
    if kind=='curved':
        f=[(z+a+.055*(t**1.8),y-h*t) for t in np.linspace(0,1,6)];r=[(z-a+.055*(t**1.8)+.006*t,y-h*t-(.012*t)) for t in np.linspace(1,0,6)];p.side(m,f+r,w,b=.003)
        for t in(.3,.5,.7):p.box(m,(0,y-h*t,z+.055*t**1.8),(w+.003,.006,l*.72),.001)
        p.box('Rubber',(0,y-h-.008,z+.055),(w+.005,.012,l+.006),.002)
    elif kind=='drum':
        p.box(m,(0,y-.03,z),(w,.07,l),.003);p.tube(m,[(-.033,.052),(-.03,.058),(.03,.058),(.033,.052)],(z+.01,y-.1),20,'x');p.tube('GunMetal',[(.033,.018),(.038,.016)],(z+.01,y-.1),12,'x')
    elif kind=='box':
        p.box(m,(-.012,y-h/2,z),(.085,h,l*1.5),.006);p.box('GunMetal',(-.012,y-.006,z),(.075,.012,l*1.3),.002)
        for k in range(4):p.box(m,(-.012,y-.03-k*(h-.05)/3,z),(.088,.008,l*1.42),.002)
    else:
        p.side(m,[(z-a,y),(z+a,y),(z+a+.006,y-h),(z-a+.006,y-h)],w,b=.003);p.box('Rubber',(0,y-h-.004,z+.006),(w+.004,.012,l+.006),.002)
        for t in(.35,.6):p.box(m,(0,y-h*t,z+.003),(w+.002,.004,l*.8),.001)
    ps.append(p);return p
def red_dot(p,z,y):
    p.box('GunMetal',(0,y+.008,z),(.03,.012,.048),.002);p.tube('BlackPolymer',[(z-.032,.0165),(z-.028,.0185),(z+.03,.0185),(z+.034,.0165)],(0,y+.032),18);p.tube('Glass',[(z+.034,.0142),(z+.0346,.0142)],(0,y+.032),18);p.tube('Glass',[(z-.0326,.0142),(z-.032,.0142)],(0,y+.032),18);p.tube('GunMetal',[(.017,.008),(.027,.007)],(z,y+.032),10,'x')
def scope(p,z,y,l=.3,r=.0175):
    for k in(-.055,.055):p.box('GunMetal',(0,y+.011,z+k),(.026,.022,.018),.002);p.tube('GunMetal',[(z+k-.008,r+.0035),(z+k+.008,r+.0035)],(0,y+.038),16)
    p.tube('BlackPolymer',[(z-l/2,.021),(z-l/2+.045,.0215),(z-l/2+.07,r),(z+l/2-.1,r),(z+l/2-.065,.028),(z+l/2,.029)],(0,y+.038),18);p.tube('Glass',[(z+l/2,.0255),(z+l/2+.0006,.0255)],(0,y+.038),18);p.tube('Glass',[(z-l/2-.0006,.017),(z-l/2,.017)],(0,y+.038),18)
    p.tube('GunMetal',[(y+.052,.012),(y+.07,.0115)],(0,z),12,'y');p.tube('GunMetal',[(.014,.0115),(.031,.011)],(z,y+.038),12,'x')
def irons(p,z0,z1,y):
    p.side('GunMetal',[(z0-.012,y),(z0+.012,y),(z0+.005,y+.03),(z0-.003,y+.03)],.016,b=.001);p.side('GunMetal',[(z1-.01,y),(z1+.01,y),(z1+.002,y+.034),(z1-.002,y+.034)],.004,b=.0006)
    for x in(-.009,.009):p.side('GunMetal',[(z1-.01,y),(z1+.01,y),(z1+.006,y+.036),(z1-.006,y+.036)],.003,x,b=.0006)
def bipod(p,z,y,down=True):
    p.box('GunMetal',(0,y-.008,z),(.034,.016,.03),.002)
    for x in(-1,1):
        n=8;a=np.array([x*.014,y-.012,z]);b=np.array([x*.085,y-.215,z+.035]) if down else np.array([x*.018,y-.02,z+.2]);d=(b-a)/np.linalg.norm(b-a);u=np.cross(d,[0,0,1. if down else 0]) if down else np.cross(d,[0,1.,0]);u/=np.linalg.norm(u);v=np.cross(d,u);c=[(np.cos(t)*u+np.sin(t)*v)*.0065 for t in np.linspace(0,2*np.pi,n,endpoint=False)]
        for k in range(n):j=(k+1)%n;p.face('GunMetal',[a+c[k],a+c[j],b+c[j],b+c[k]])
        p.box('Rubber',tuple(b),(.018,.014,.022),.003)
def barrel(p,z0,z1,y,r=.0095,muzzle='brake',m='GunMetal'):
    p.tube(m,[(z0,r*1.35),(z0+.05,r*1.3),(z0+.055,r),(z1,r)],(0,y),14,inner=.0042)
    if muzzle=='brake':
        p.tube('GunMetal',[(z1-.002,r*1.45),(z1+.055,r*1.45)],(0,y),14,inner=.0045)
        for k in range(3):p.box('Rubber',(0,y+.001,z1+.012+k*.014),(r*3.02,r*1.1,.006),.0005)
        return z1+.055
    if muzzle=='suppressor':
        p.tube('BlackPolymer',[(z1-.02,.017),(z1-.016,.0195),(z1+.16,.0195),(z1+.165,.018)],(0,y),18,inner=.005)
        for k in range(4):p.tube('GunMetal',[(z1+.01+k*.036,.0201),(z1+.013+k*.036,.0201)],(0,y),18)
        return z1+.165
    if muzzle=='heavy':
        p.box('GunMetal',(0,y,z1+.04),(.05,.03,.085),.004)
        for k in(0,1):p.box('Rubber',(0,y,z1+.024+k*.032),(.0515,.018,.014),.001)
        p.tube('GunMetal',[(z1+.08,.012),(z1+.088,.012)],(0,y),12,inner=.007);return z1+.088
    return z1
def stock(p,kind,z,y,m):
    """From the back of the receiver (z) backwards."""
    if kind=='adjustable':
        p.tube('GunMetal',[(z-.19,.014),(z,.014)],(0,y),12);p.side(m,[(z-.075,y+.02),(z-.075,y-.02),(z-.12,y-.03),(z-.18,y-.115),(z-.215,y-.115),(z-.22,y+.022)],.034,b=.004);p.side('Rubber',[(z-.215,y-.118),(z-.23,y-.116),(z-.233,y+.018),(z-.219,y+.024)],.037,b=.003);p.box('GunMetal',(0,y-.026,z-.1),(.012,.012,.03),.002);return z-.233
    if kind=='fixed':
        p.side(m,[(z+.004,y+.024),(z+.004,y-.03),(z-.05,y-.036),(z-.255,y-.12),(z-.262,y+.02)],.036,b=.006);p.side('Rubber',[(z-.258,y-.123),(z-.276,y-.12),(z-.281,y+.018),(z-.264,y+.022)],.038,b=.004);return z-.281
    if kind=='precision':
        p.side(m,[(z+.004,y+.02),(z+.004,y-.03),(z-.08,y-.032),(z-.13,y-.1),(z-.25,y-.115),(z-.255,y+.004),(z-.06,y+.004)],.036,b=.005);p.box(m,(0,y+.03,z-.16),(.034,.024,.13),.007);p.tube('Steel',[(y-.01,.004),(y+.022,.004)],(0,z-.12),8,'y');p.tube('Steel',[(y-.01,.004),(y+.022,.004)],(0,z-.2),8,'y');p.box('Rubber',(0,y-.05,z-.268),(.038,.13,.024),.005);return z-.28
    if kind=='wire':
        for x in(-.017,.017):p.tube('GunMetal',[(z-.2,.0045),(z,.0045)],(x,y),8)
        p.box('Rubber',(0,y-.03,z-.204),(.042,.1,.012),.003);p.box('GunMetal',(0,y,z-.004),(.042,.02,.012),.002);return z-.21
    return z

def long_gun(o):
    """Rifles, carbines, light machine guns: one family, driven by its options."""
    g=dict(m='BlackPolymer',receiver=.2,hand=.24,barrel=.13,mag='curved',magl=.062,magh=.17,stock='adjustable',sight='dot',muzzle='brake',bull=False,bipod=False,r=.0095,front=None,rail=True,body='GunMetal',hh=.05,scope=.3,gas=False,carry=False,ribs=False,side=False,lower=None,magm=None,gripm=None,magang=0);g.update(o);b=Part('Body');ps=[b];y=.052;back=-.055 if not g['bull'] else -.27;front=back+g['receiver']+(0 if not g['bull'] else .215);m=g['m']
    b.side(g['body'],[(back,y-.022),(front,y-.022),(front,y+.026),(back+.012,y+.026),(back,y+.014)],.044,b=.004);b.side(g['body'],[(-.03,.014),(.05,.014),(.052,y-.02),(-.034,y-.02)],.034,b=.003);grip(b,g['gripm'] or (m if m in('TanPolymer','OliveDrab') else 'BlackPolymer'));trigger(ps)
    if g['lower']:b.side(g['lower'],[(back+.006,y-.034),(front-.03,y-.034),(front-.03,y-.012),(back+.006,y-.012)],.0452,b=.002)
    mz=-.17 if g['bull'] else .1+(g['magl']-.062)/2;b.side(g['body'],[(mz-g['magl']/2-.008,y-.018),(mz+g['magl']/2+.01,y-.018),(mz+g['magl']/2+.008,.0),(mz-g['magl']/2-.004,.0)],.036,b=.003);magazine(ps,mz,.008,g['mag'],g['magm'] or ('GunMetal' if g['mag']=='curved' and m=='Wood' else 'BlackPolymer' if m!='TanPolymer' else 'TanPolymer'),g['magl'],g['magh'])
    bolt=Part('Bolt',(0,y+.006,front-.09));bolt.box('Steel',(.0205,y+.006,front-.095),(.006,.016,.06),.0012);bolt.tube('GunMetal',[(.02,.0045),(.042,.0055)],(front-.075,y+.008),8,'x');ps.append(bolt);b.box('Rubber',(-.0215,y-.004,back+.06),(.003,.012,.016),.001);b.tube('Steel',[(-.0245,.0045),(-.021,.0045)],(.02,.028),8,'x');b.tube('Steel',[(.0165,.0035),(.0185,.0035)],(-.018,.024),8,'x')
    hz=front+g['hand'];h=g['hh'];b.side(m,[(front-.004,y-h/2),(hz-.012,y-h/2+.004),(hz,y-h/2+.012),(hz,y+h/2-.012),(hz-.006,y+h/2-.004),(front-.004,y+h/2-.004)],h*.88,b=h*.17)
    for k in range(int(g['hand']/.032)):
        for x in(-1,1):b.box('Rubber',(x*h*.436,y+.001,front+.028+k*.032),(.004,.009,.019),.0014)
    if g['rail']:rail(b,back+.02,hz-.01,y+.026)
    end=barrel(b,hz-.01,hz+g['barrel'],y+.002,g['r'],g['muzzle']);tail=stock(b,g['stock'],back,y,m) if not g['bull'] else back
    if g['bull']:b.side(m,[(back+.004,y+.028),(back+.17,y+.03),(back+.17,y-.03),(back+.004,y-.09)],.046,b=.007);b.box('Rubber',(0,y-.03,back-.006),(.044,.125,.018),.005)
    if g['gas']: # gas tube above the barrel, tall front post
        b.tube('GunMetal',[(front+.01,.0095),(hz+g['barrel']*.45,.0095)],(0,y+h/2+.004),12);b.side('GunMetal',[(hz+g['barrel']*.4,y-.012),(hz+g['barrel']*.4+.02,y-.012),(hz+g['barrel']*.4+.03,y+h/2+.016),(hz+g['barrel']*.4,y+h/2+.016)],.02,b=.002);b.side('GunMetal',[(hz+g['barrel']-.045,y-.01),(hz+g['barrel']-.02,y-.01),(hz+g['barrel']-.026,y+.048),(hz+g['barrel']-.034,y+.048)],.012,b=.001);b.side(m,[(front+.012,y+h/2-.002),(hz-.02,y+h/2-.002),(hz-.03,y+h/2+.016),(front+.02,y+h/2+.016)],.03,b=.005)
    if g['carry']:b.side('GunMetal',[(back+.05,y+.024),(back+.066,y+.024),(back+.07,y+.06),(front-.02,y+.06),(front-.012,y+.024),(front+.004,y+.024),(front-.004,y+.074),(back+.058,y+.074)],.016,b=.002)
    if g['ribs']:
        for k in range(int(g['hand']/.02)):b.box(m,(0,y,front+.016+k*.02),(h*.94,h*1.03,.008),.003)
    if g['side']:rail(b,front+.03,hz-.03,y,x=h*.44+.004,side=True)
    top=y+.031 if g['rail'] else y+.024;sz=back+.09 if not g['bull'] else -.02
    if g['carry']:pass
    elif g['sight']=='dot':red_dot(b,sz,top);irons(b,back+.03,hz-.03,top) if not g['bull'] else None
    elif g['sight']=='scope':scope(b,sz+.02,top,g['scope'])
    else:irons(b,back+.04,hz-.02,top)
    if g['front']=='vertical':b.side('BlackPolymer',[(hz-.1,y-h/2+.004),(hz-.066,y-h/2+.004),(hz-.07,y-h/2-.075),(hz-.098,y-h/2-.075)],.028,b=.006)
    if g['front']=='angled':b.side('BlackPolymer',[(hz-.13,y-h/2+.004),(hz-.04,y-h/2+.004),(hz-.05,y-h/2-.012),(hz-.115,y-h/2-.04)],.026,b=.005)
    if g['bipod']:bipod(b,hz-.03,y-h/2,g['bipod']=='down')
    if g['carry']:top=y+.074
    return ps,dict(Muzzle=(0,y+.002,end),LeftHand=(0,y-h/2-.005,front+g['hand']*.45),Sight=(0,top,sz),Magazine=(0,.008,mz)),dict(bolt=-.05)
def pistol(o):
    g=dict(l=.185,m='BlackPolymer',light=False,muzzle=None,h=.112,slide='GunMetal');g.update(o);b=Part('Body');ps=[b];y=.034;z0=-.045;z1=z0+g['l'];grip(b,g['m'],0,.006,g['h'],.029);b.side(g['m'],[(z0+.012,y-.028),(z1-.012,y-.022),(z1-.006,y-.006),(z0,y-.006)],.027,b=.003);trigger(ps,.03,.012,g['m'])
    s=Part('Bolt',(0,y+.008,0));s.side(g['slide'],[(z0,y-.006),(z1,y-.006),(z1,y+.018),(z1-.008,y+.0215),(z0+.004,y+.0215)],.026,b=.0035)
    for k in range(6):
        for x in(-1,1):s.box('Rubber',(x*.0127,y+.007,z0+.012+k*.006),(.0016,.02,.0025),.0004)
    s.box('Steel',(.0115,y+.012,z0+.09),(.005,.012,.032),.001);s.box('GunMetal',(0,y+.024,z0+.012),(.018,.006,.008),.001);s.box('GunMetal',(0,y+.024,z1-.012),(.004,.006,.006),.0008);ps.append(s);b.tube('Steel',[(z1-.05,.0068),(z1+.003,.0068)],(0,y+.007),12,inner=.0045);end=z1+.003
    if g['muzzle']:b.tube('BlackPolymer',[(z1,.0155),(z1+.004,.0165),(z1+.14,.0165),(z1+.144,.015)],(0,y+.007),16,inner=.005);end=z1+.144
    if g['light']:b.box('BlackPolymer',(0,y-.033,z1-.04),(.026,.022,.05),.004);b.tube('Glass',[(z1-.016,.0085),(z1-.0145,.0085)],(0,y-.033),12)
    magazine(ps,-.018,-.075,'straight','GunMetal',.032,.028,.022);return ps,dict(Muzzle=(0,y+.007,end),LeftHand=(.02,-.03,.012),Sight=(0,y+.0215,0),Magazine=(0,-.075,-.018)),dict(bolt=-.032)
def revolver(o):
    b=Part('Body');ps=[b];y=.044;grip(b,'Wood',-.004,.004,.108,.03);b.side('Steel',[(-.04,.0),(.03,.012),(.078,.018),(.078,y+.03),(-.02,y+.03),(-.042,y+.01)],.022,b=.003);b.tube('Steel',[(.07,.0105),(.2,.0105)],(0,y+.014),14,inner=.0055);b.side('Steel',[(.072,y+.02),(.198,y+.02),(.198,y+.03),(.072,y+.032)],.009,b=.001);b.side('Steel',[(.072,y-.012),(.19,y-.008),(.19,y+.004),(.072,y+.004)],.014,b=.003);b.side('RedPaint',[(.182,y+.03),(.197,y+.03),(.194,y+.041),(.19,y+.041)],.004,b=.0008);trigger(ps,.028,.012,'Steel')
    d=Part('Magazine',(0,y+.004,.045));d.tube('Steel',[(.02,.021),(.023,.0225),(.066,.0225),(.069,.021)],(0,y+.004),18)
    for k in range(6):a=k*np.pi/3+.5;d.tube('Rubber',[(.0692,.0052),(.0696,.0052)],(np.cos(a)*.0138,y+.004+np.sin(a)*.0138),8)
    ps.append(d);h=Part('Bolt',(0,y+.012,-.034));h.side('Steel',[(-.04,y+.006),(-.028,y+.006),(-.03,y+.026),(-.046,y+.034),(-.048,y+.029),(-.038,y+.022)],.007,b=.001);ps.append(h);return ps,dict(Muzzle=(0,y+.014,.2),LeftHand=(.02,-.03,.012),Sight=(0,y+.03,.02),Magazine=(0,y+.004,.045)),dict(spin=60,hammer=1)
def shotgun(o):
    b=Part('Body');ps=[b];y=.05;m=o.get('m','BlackPolymer');b.side('GunMetal',[(-.05,y-.024),(.17,y-.024),(.17,y+.022),(-.03,y+.022),(-.052,y+.006)],.04,b=.004);grip(b,m if m!='Wood' else 'BlackPolymer');trigger(ps);stock(b,'fixed',-.05,y,m);b.tube('GunMetal',[(.165,.0125),(.62,.0125)],(0,y+.008),14,inner=.0092);b.tube('GunMetal',[(.165,.0135),(.56,.0135),(.57,.011)],(0,y-.02),14);b.box('GunMetal',(0,y-.006,.55),(.03,.045,.012),.002);b.tube('Brass',[(.612,.0028),(.618,.0028)],(0,y+.024),8)
    p=Part('Bolt',(0,y-.02,.32));p.tube(m,[(.25,.019),(.256,.0225),(.4,.0225),(.406,.019)],(0,y-.02),16)
    for k in range(7):p.tube('Rubber',[(.268+k*.019,.0232),(.275+k*.019,.0232)],(0,y-.02),16)
    ps.append(p);rail(b,-.02,.15,y+.022)
    if o.get('shells'):
        for k in range(5):b.tube('RedPaint',[(.002,.0098),(.05,.0098)],(-.031,.012+0),2) if False else b.tube('RedPaint',[(y-.03,.0095),(y+.014,.0095)],(-.03,k*.023+.01),10,'y');b.tube('Brass',[(y-.042,.0098),(y-.03,.0098)],(-.03,k*.023+.01),10,'y')
    red_dot(b,.05,y+.028) if o.get('dot') else None;return ps,dict(Muzzle=(0,y+.008,.62),LeftHand=(0,y-.044,.33),Sight=(0,y+.028,.05),Magazine=(0,y-.024,.12)),dict(bolt=-.1,pump=True)
def heavy(o):
    b=Part('Body');ps=[b];y=.06;m='GunMetal'
    b.box(m,(0,y,.11),(.075,.1,.34),.006);b.box('OliveDrab',(0,y+.055,.09),(.07,.018,.26),.004)
    for x in(-.03,.03):b.tube('Rubber',[(-.045,.013),(.07,.014)],(x,-.105),12,'y')
    b.box(m,(0,.0,-.085),(.09,.12,.012),.002);b.box(m,(0,-.05,-.1),(.09,.012,.03),.002);b.tube(m,[(.28,.028),(.3,.03),(.62,.03),(.64,.022)],(0,y),18);[b.box('Rubber',(0,y,.34+k*.045),(.0612,.014,.026),.002) for k in range(6)];end=barrel(b,.62,1.12,y,.0165,'heavy');rail(b,-.02,.2,y+.064);t=Part('Trigger',(0,.02,-.09));t.box('RedPaint',(0,.012,-.094),(.022,.028,.008),.002);ps.append(t);bolt=Part('Bolt',(0,y,.1));bolt.tube('Steel',[(.036,.006),(.075,.008)],(.13,y+.012),10,'x');ps.append(bolt)
    q=Part('Magazine',(-.09,.02,.11));q.box('OliveDrab',(-.115,.0,.11),(.13,.15,.19),.006);q.box('GunMetal',(-.115,.078,.11),(.12,.008,.18),.002);[q.box('OliveDrab',(-.115,k,.11),(.134,.008,.18),.002) for k in(-.04,.03)];ps.append(q)
    for k in range(5):b.tube('Brass',[(.07,.0068),(.15,.0068)],(-.045-k*.0165,y+.03-(k*.012)),8)
    b.box(m,(0,-.0,.17),(.05,.07,.07),.004);b.tube(m,[(-.09,.028),(-.03,.022)],(0,.17),14,'y')
    for a in(np.pi/2,np.pi*7/6,-np.pi/6):
        top=np.array([0,-.07,.17]);foot=top+[np.cos(a)*.52,-.5,np.sin(a)*(.62)];d=foot-top;L=np.linalg.norm(d);d/=L;u=np.cross(d,[0,1,0]);u/=np.linalg.norm(u);v=np.cross(d,u);c=[(np.cos(t)*u+np.sin(t)*v)*.017 for t in np.linspace(0,2*np.pi,10,endpoint=False)];[b.face('OliveDrab',[top+c[k],top+c[(k+1)%10],foot+c[(k+1)%10],foot+c[k]]) for k in range(10)];b.box('Rubber',tuple(foot),(.06,.02,.06),.006)
    return ps,dict(Muzzle=(0,y,end),LeftHand=(.03,-.05,-.105),Sight=(0,y+.07,.06),Magazine=(-.09,.02,.11)),dict(bolt=-.09)
def launcher(o):
    kind=o['kind'];b=Part('Body');ps=[b];y=.095
    if kind=='rocket':
        b.tube('OliveDrab',[(-.52,.058),(-.5,.05),(-.42,.043),(.36,.043),(.38,.05),(.4,.05)],(0,y),20,inner=.04);b.tube('Wood',[(-.12,.049),(-.115,.0515),(.1,.0515),(.105,.049)],(0,y),18);grip(b,'BlackPolymer');trigger(ps,.03,.018);b.box('GunMetal',(0,.04,.01),(.03,.05,.08),.004);b.side('BlackPolymer',[(.17,y-.04),(.205,y-.04),(.2,y-.15),(.172,y-.15)],.03,b=.006);irons(b,-.05,.3,y+.042)
        q=Part('Magazine',(0,y,.4));q.tube('OliveDrab',[(.37,.036),(.41,.038),(.47,.058),(.52,.06),(.6,.042),(.67,.014)],(0,y),20);q.tube('YellowPaint',[(.485,.0597),(.497,.0603)],(0,y),20);q.tube('Steel',[(.67,.012),(.69,.008)],(0,y),12);ps.append(q);scope(b,-.02,y+.04,.16);tip=(0,y,.4);left=(0,y-.1,.187)
    elif kind=='missile':
        b.tube('Camo',[(-.55,.075),(-.53,.078),(-.45,.066),(.45,.066),(.53,.078),(.55,.075)],(0,y+.02),20);[b.tube('Rubber',[(z,.081),(z+.045,.083),(z+.05,.081)],(0,y+.02),20) for z in(-.56,.52)];b.box('BlackPolymer',(-.02,y+.02,.06),(.17,.14,.2),.012);b.box('OliveDrab',(-.09,y+.05,.08),(.09,.13,.17),.01);b.tube('Glass',[(.165,.032),(.1665,.032)],(-.09,y+.06),16);b.tube('Rubber',[(-.045,.026),(-.005,.03)],(-.09,y+.06),14);grip(b,'BlackPolymer');trigger(ps,.03,.018);b.side('BlackPolymer',[(.12,y-.04),(.155,y-.04),(.15,y-.15),(.122,y-.15)],.03,b=.006);q=Part('Magazine',(0,y+.02,0));q.tube('YellowPaint',[(.2,.0672),(.215,.0672)],(0,y+.02),20);ps.append(q);tip=(0,y+.02,.57);left=(0,y-.1,.137)
    elif kind=='antiair':
        b.tube('OliveDrab',[(-.72,.043),(-.7,.047),(-.6,.037),(.62,.037),(.7,.047),(.74,.047)],(0,y+.01),18,inner=.034);b.tube('GunMetal',[(.05,.031),(.2,.031)],(0,y-.052),16);b.box('BlackPolymer',(0,.045,.02),(.05,.055,.17),.006);grip(b,'BlackPolymer');trigger(ps,.03,.018);b.side('GunMetal',[(.16,y+.045),(.175,y+.045),(.175,y+.13),(.16,y+.13)],.075,b=.003);b.tube('YellowPaint',[(.4,.0378),(.425,.0378)],(0,y+.01),18);b.side('BlackPolymer',[(.2,y-.03),(.235,y-.03),(.23,y-.14),(.202,y-.14)],.03,b=.006);q=Part('Magazine',(0,y-.052,.12));q.tube('YellowPaint',[(.2,.033),(.235,.033)],(0,y-.052),16);ps.append(q);tip=(0,y+.01,.74);left=(0,y-.09,.217)
    else: # rotary 40 mm
        y=.062;b.side('GunMetal',[(-.05,y-.02),(.07,y-.02),(.07,y+.03),(-.05,y+.03)],.04,b=.004);grip(b);trigger(ps);stock(b,'adjustable',-.05,y,'BlackPolymer');q=Part('Magazine',(0,y,.15));q.tube('GunMetal',[(.075,.066),(.08,.072),(.215,.072),(.22,.066)],(0,y-.0),22)
        for k in range(6):a=k*np.pi/3+np.pi/2;q.tube('Rubber',[(.22,.021),(.2215,.021)],(np.cos(a)*.044,y+np.sin(a)*.044),12);q.tube('Brass',[(.0735,.02),(.075,.02)],(np.cos(a)*.044,y+np.sin(a)*.044),12)
        ps.append(q);b.side('GunMetal',[(.05,y+.07),(.25,y+.07),(.25,y+.086),(.05,y+.086)],.022,b=.002);b.side('GunMetal',[(.05,y+.02),(.068,y+.02),(.068,y+.075),(.05,y+.075)],.022,b=.002);b.box('GunMetal',(0,y+.04,.236),(.05,.1,.02),.003);b.tube('GunMetal',[(.225,.024),(.43,.024),(.435,.026),(.45,.026)],(0,y+.044),16,inner=.0205);b.side('BlackPolymer',[(.3,y+.024),(.335,y+.024),(.33,y-.08),(.302,y-.08)],.03,b=.006);rail(b,.06,.24,y+.086);red_dot(b,.12,y+.092);tip=(0,y+.044,.45);left=(0,y-.03,.317);return ps,dict(Muzzle=tip,LeftHand=left,Sight=(0,y+.092,.12),Magazine=(0,y,.15)),dict(spin=60)
    return ps,dict(Muzzle=tip,LeftHand=left,Sight=(0,y+.05,0),Magazine=tuple(ps[-1].pivot)),dict(shot=True)
def blade(o):
    b=Part('Body');L=o['l'];h=o['h'];b.side('Rubber',[(-.055,-.012),(.052,-.013),(.052,.013),(-.06,.014)],.024,b=.006);[b.box('BlackPolymer',(0,0,-.04+k*.018),(.0256,.02,.006),.002) for k in range(5)];b.box('GunMetal',(0,0,.057),(.02,.052,.008),.002);b.side('Steel',[(.06,-h*.45),(L*.72,-h*.5),(L*.92,-h*.1),(L,h*.38),(L*.6,h*.5),(.06,h*.5)],.0048,b=.0019)
    if o.get('saw'):[b.side('Steel',[(.085+k*.012,h*.48),(.097+k*.012,h*.48),(.088+k*.012,h*.5+.004)],.004,b=.0005) for k in range(6)]
    return [b],{},{}
def grenade(o):
    b=Part('Body');k=o['kind'];col=o['m']
    if k=='frag':
        b.tube(col,[(-.045,.014),(-.04,.024),(-.02,.031),(.004,.032),(.024,.027),(.036,.016)],(0,0),16,'y')
        for q in range(4):b.tube(col,[(-.03+q*.0155,.0325-abs(q-1.6)*.0022),(-.024+q*.0155,.0325-abs(q-1.6)*.0022)],(0,0),16,'y')
    elif k=='stun': # six-sided cage around a bright core
        b.tube('Steel',[(-.055,.018),(.046,.018)],(0,0),14,'y');b.tube(col,[(-.066,.029),(-.052,.031),(-.05,.026)],(0,0),6,'y');b.tube(col,[(.04,.026),(.042,.031),(.056,.028)],(0,0),6,'y')
        for a in np.arange(6)*np.pi/3:b.box(col,(np.cos(a)*.026,-.004,np.sin(a)*.026),(.009,.094,.009),.0015)
        b.tube(col,[(-.008,.0275),(.002,.0275)],(0,0),6,'y')
    else:b.tube(col,[(-.062,.026),(-.059,.029),(.05,.029),(.053,.026)],(0,0),18,'y');b.tube(o['band'],[(-.0,.0294),(.014,.0294)],(0,0),18,'y');[b.tube('Rubber',[(-.045+q*.018,.0292),(-.041+q*.018,.0292)],(0,0),18,'y') for q in range(2)]
    t=.034 if k=='frag' else .052;b.tube('Steel',[(t,.012),(t+.018,.0115),(t+.022,.008)],(0,0),12,'y');l=Part('Trigger',(0,t+.018,.0));l.side('Steel',[(-.006,t+.02),(.026,t+.018),(.038,t-.004),(.036,t-.07),(.0325,t-.07),(.034,t-.006),(.024,t+.013),(-.006,t+.014)],.011,b=.001);p=Part('Pin',(0,t+.012,0));p.tube('Steel',[(-.02,.0014),(.024,.0014)],(0,t+.012),6,'x')
    for a in np.linspace(0,2*np.pi,14,endpoint=False):p.box('Steel',(.024+.011+np.cos(a)*.011,t+.012+np.sin(a)*.011,0),(.0048,.0048,.002),.0005)
    return [b,l,p],dict(LeftHand=(-.03,0,0)),dict(pin=True)
def accessory(o):
    b=Part('Body');k=o['kind']
    if k=='suppressor':b.tube('BlackPolymer',[(0,.017),(.004,.0195),(.18,.0195),(.185,.018)],(0,0),20,inner=.005);[b.tube('GunMetal',[(.02+q*.036,.0201),(.023+q*.036,.0201)],(0,0),20) for q in range(5)]
    elif k=='dot':red_dot(b,0,0)
    elif k=='scope':scope(b,0,0,.32)
    elif k=='magazine':
        ps=[];magazine(ps,0,0,'curved');ps[0].name='Body';b=ps[0];b.pivot*=0;b.tube('Brass',[(-.026,.0045),(.012,.0048)],(0,.003),10);b.tube('Steel',[(.012,.0044),(.028,.0012)],(0,.003),10)
    elif k=='foregrip':b.box('GunMetal',(0,-.004,0),(.028,.01,.046),.002);b.side('BlackPolymer',[(-.017,-.006),(.017,-.006),(.013,-.09),(-.014,-.09)],.028,b=.006);[b.box('Rubber',(0,-.026-q*.014,0),(.0292,.005,.026),.001) for q in range(4)]
    else:bipod(b,0,0)
    return [b],{},{}

T=('TanPolymer','OliveDrab','Camo','Wood')
# The weapon suggested for each soldier of the realistic collection: a different shape for every side, invented names, no real model.
SOLDIER={'roller-rifle':'japan-jsdf','monolithic-rifle':'usa-army','assault-rifle':'usa','handle-bullpup':'france','skeleton-rifle':'germany','compact-bullpup':'israel','bullpup-rifle':'china-pla','stamped-rifle':'russia','battle-rifle':'ukraine','traditional-rifle':'iraq','support-rifle':'iran','wood-rifle':'drc','integral-carbine':'hostile-commando','sculpted-bullpup':'pmc-mercenary','drum-smg':'rebel-insurgent','top-magazine-smg':'vehicle-crew'}
CATALOGUE=[ # file, French name, role, builder, options, socket
 ('assault-rifle','Fusil d’assaut T1','assault-rifle',long_gun,dict(m=T[0],front='angled')),
 ('carbine','Carabine T2','carbine',long_gun,dict(hand=.17,barrel=.07,front='vertical')),('carbine-suppressed','Carabine T2 silencieuse','carbine',long_gun,dict(m=T[0],hand=.18,barrel=.06,muzzle='suppressor',front='angled')),
 ('bullpup-rifle','Fusil bullpup T3','assault-rifle',long_gun,dict(m=T[1],bull=True,receiver=.22,hand=.15,barrel=.14)),('wood-rifle','Fusil d’assaut K7 (bois)','assault-rifle',long_gun,dict(m=T[3],stock='fixed',sight='iron',rail=False,hand=.19,barrel=.2,magh=.19)),
 ('battle-rifle','Fusil de combat T4','battle-rifle',long_gun,dict(m=T[1],mag='straight',magl=.075,magh=.13,hand=.28,barrel=.17,r=.0105,sight='scope',scope=.2)),('marksman-rifle','Fusil de précision semi-automatique T5','marksman',long_gun,dict(m=T[0],mag='straight',magl=.075,magh=.12,hand=.33,barrel=.2,r=.011,stock='precision',sight='scope',bipod='folded')),
 ('sniper-rifle','Fusil de précision T6','sniper',long_gun,dict(m=T[2],mag='straight',magl=.08,magh=.07,hand=.3,barrel=.42,r=.0115,stock='precision',sight='scope',scope=.36,bipod='down')),('anti-materiel-rifle','Fusil antimatériel T7','sniper',long_gun,dict(m=T[1],receiver=.3,mag='straight',magl=.12,magh=.11,hand=.26,barrel=.6,r=.016,stock='precision',sight='scope',scope=.38,bipod='down',muzzle='heavy',hh=.062)),
 ('light-machine-gun','Mitrailleuse légère T8','machine-gun',long_gun,dict(receiver=.27,mag='box',magl=.075,magh=.13,hand=.22,barrel=.26,r=.0125,stock='fixed',bipod='down',hh=.056)),('support-rifle','Fusil-mitrailleur T9 (tambour)','machine-gun',long_gun,dict(m=T[0],mag='drum',hand=.27,barrel=.2,r=.012,bipod='folded',front='vertical')),
 ('heavy-machine-gun','Mitrailleuse lourde T10 sur trépied','machine-gun',heavy,{}),('submachine-gun','Pistolet-mitrailleur T11','smg',long_gun,dict(receiver=.19,mag='straight',magl=.04,magh=.17,hand=.11,barrel=.04,stock='wire',hh=.046)),
 ('submachine-gun-suppressed','Pistolet-mitrailleur T11 silencieux','smg',long_gun,dict(receiver=.19,mag='straight',magl=.04,magh=.17,hand=.1,barrel=.03,stock='wire',hh=.046,muzzle='suppressor')),('service-pistol','Pistolet T12','sidearm',pistol,dict(light=True)),
 ('service-pistol-suppressed','Pistolet T12 silencieux','sidearm',pistol,dict(m=T[0],muzzle=True)),('revolver','Revolver R6','sidearm',revolver,{}),('pump-shotgun','Fusil à pompe T13','shotgun',shotgun,dict(shells=True)),
 ('grenade-launcher','Lance-grenades rotatif T14','launcher',launcher,dict(kind='rotary')),('rocket-launcher','Lance-roquettes T15','launcher',launcher,dict(kind='rocket')),('anti-tank-launcher','Lance-missiles antichar T16','launcher',launcher,dict(kind='missile')),('anti-air-launcher','Lance-missiles antiaérien T17','launcher',launcher,dict(kind='antiair')),
 ('combat-knife','Couteau de combat','melee',blade,dict(l=.235,h=.032,saw=True)),('machete','Machette','melee',blade,dict(l=.5,h=.048)),('frag-grenade','Grenade à fragmentation','grenade',grenade,dict(kind='frag',m='OliveDrab')),('smoke-grenade','Grenade fumigène','grenade',grenade,dict(kind='can',m='OliveDrab',band='YellowPaint')),('stun-grenade','Grenade assourdissante','grenade',grenade,dict(kind='stun',m='GunMetal')),
 ('accessory-suppressor','Silencieux','accessory',accessory,dict(kind='suppressor')),('accessory-red-dot','Viseur point rouge','accessory',accessory,dict(kind='dot')),('accessory-scope','Lunette de visée','accessory',accessory,dict(kind='scope')),('accessory-magazine','Chargeur','accessory',accessory,dict(kind='magazine')),('accessory-foregrip','Poignée avant','accessory',accessory,dict(kind='foregrip')),('accessory-bipod','Bipied','accessory',accessory,dict(kind='bipod'))]

import tactical_weapon_models as more
more.use(globals());CATALOGUE+=[(f,n,r,lambda o,make=make:make(),{}) for f,n,r,make in more.MODELS]

def glb(name,parts,sockets,motion,tex):
    data=bytearray();views=[];acc=[];mats=[];images=[];textures=[];index={}
    def put(b,target=None):
        while len(data)%4:data.append(0)
        views.append(dict(buffer=0,byteOffset=len(data),byteLength=len(b),**({'target':target} if target else {})));data.extend(b);return len(views)-1
    def array(a,kind,target=None,bounds=False):
        a=np.asarray(a);k=dict(bufferView=put(a.tobytes(),target),componentType={'f':5126,'u':5123}[a.dtype.kind],count=len(a),type=kind)
        if bounds:k.update(min=np.atleast_1d(a.min(0)).astype(float).tolist(),max=np.atleast_1d(a.max(0)).astype(float).tolist())
        acc.append(k);return len(acc)-1
    def material(m):
        if m in index:return index[m]
        im,rough,metal=tex[m];b=io.BytesIO();Image.fromarray(im).save(b,'JPEG',quality=70);images.append(dict(bufferView=put(b.getvalue()),mimeType='image/jpeg'));textures.append(dict(source=len(images)-1,sampler=0))
        mats.append(dict(name=m,pbrMetallicRoughness=dict(baseColorTexture=dict(index=len(textures)-1),metallicFactor=metal,roughnessFactor=rough)));index[m]=len(mats)-1;return index[m]
    nodes=[dict(name=name,children=[])];meshes=[];tri=0;allp=[]
    for p in parts:
        prims=[]
        for m,ts in p.tris.items():
            P=np.concatenate([t for t,_ in ts]);N=np.concatenate([n for _,n in ts]);tri+=len(ts);allp.append(P);f=np.repeat(np.abs(np.cross(P[1::3]-P[0::3],P[2::3]-P[0::3])),3,0).argmax(1);uv=np.where((f==0)[:,None],P[:,[2,1]],np.where((f==1)[:,None],P[:,[2,0]],P[:,[0,1]]))/TILE
            V=np.c_[P-p.pivot,N,uv].astype('<f4');u,i=np.unique(np.round(V,5),axis=0,return_inverse=True);u=u.astype('<f4');prims.append(dict(attributes=dict(POSITION=array(u[:,:3],'VEC3',34962,True),NORMAL=array(u[:,3:6],'VEC3',34962),TEXCOORD_0=array(u[:,6:],'VEC2',34962)),indices=array(i.ravel().astype('<u2'),'SCALAR',34963),material=material(m)))
        meshes.append(dict(name=p.name,primitives=prims));nodes[0]['children'].append(len(nodes));nodes.append(dict(name=p.name,mesh=len(meshes)-1,translation=p.pivot.tolist()))
    for s,at in sockets.items():nodes[0]['children'].append(len(nodes));nodes.append(dict(name='Socket_'+s,translation=[float(v) for v in at],extras=dict(warlikeSocket=True)))
    at={n['name']:i for i,n in enumerate(nodes)};piv={p.name:p.pivot for p in parts};anims=[]
    def clip(cname,tracks):
        ch=[];sa=[]
        for node,path,times,values in tracks:
            if node not in at:continue
            v=np.array(values,float)
            if path=='translation':v=v+piv[node]
            else:h=np.radians(v)/2;ax=np.argmax(np.abs(v).max(0));q=np.zeros((len(v),4));q[:,ax]=np.sin(h[:,ax]);q[:,3]=np.cos(h[:,ax]);v=q
            sa.append(dict(input=array(np.array(times,'<f4'),'SCALAR',bounds=True),output=array(v.astype('<f4'),'VEC3' if path=='translation' else 'VEC4'),interpolation='LINEAR'));ch.append(dict(sampler=len(sa)-1,target=dict(node=at[node],path=path)))
        if ch:anims.append(dict(name=cname,channels=ch,samplers=sa))
    Z=[0,0,0];b=motion.get('bolt')
    if motion:
        still=[('Trigger','rotation',[0,1],[Z,Z])] if 'Trigger' in at else [];clip('Idle',still)
    if b:
        clip('Fire',[('Bolt','translation',[0,.03,.09,.12],[Z,[0,0,b],Z,Z]),('Trigger','rotation',[0,.03,.12],[Z,[12,0,0],Z])])
        if motion.get('pump'):clip('Reload',[('Bolt','translation',[0,.5,.75,1.3,1.6,1.9,2.2],[Z,Z,[0,0,b],[0,0,b],Z,Z,Z])])
        else:clip('Reload',[('Magazine','translation',[0,.25,.6,1.15,1.5,2.2],[Z,[0,-.03,0],[0,-.3,-.05],[0,-.3,-.05],Z,Z]),('Bolt','translation',[0,1.6,1.75,1.95,2.2],[Z,Z,[0,0,b],Z,Z])])
    elif 'spin' in motion:
        clip('Fire',[('Magazine','rotation',[0,.05,.3],[Z,Z,[0,0,motion['spin']]]),('Bolt','rotation',[0,.05,.3],[[-35,0,0],Z,[-35,0,0]] if motion.get('hammer') else [Z,Z,Z]),('Trigger','rotation',[0,.05,.3],[Z,[12,0,0],Z])]);clip('Reload',[('Magazine','translation',[0,.4,1.6,2.],[Z,[.055,0,0],[.055,0,0],Z])] if motion.get('hammer') else [('Magazine','rotation',[0,1,2],[Z,[0,0,170],[0,0,0]])])
    elif 'shot' in motion:clip('Fire',[('Trigger','rotation',[0,.05,.25],[Z,[12,0,0],Z])]);clip('Reload',[('Magazine','translation',[0,.01,.8,2.2],[Z,[0,0,.55],[0,0,.55],Z])])
    elif 'pin' in motion:clip('PullPin',[('Pin','translation',[0,.15,.5],[Z,[.03,0,0],[.16,-.1,0]]),('Trigger','rotation',[0,.5,.7],[Z,Z,[-70,0,0]])])
    doc=dict(asset=dict(version='2.0',generator='WarLike scripts/assets/build-tactical-weapons.py'),scene=0,scenes=[dict(nodes=[0])],nodes=nodes,meshes=meshes,materials=mats,textures=textures,samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497)],images=images,accessors=acc,bufferViews=views,buffers=[dict(byteLength=0)])
    if anims:doc['animations']=anims
    while len(data)%4:data.append(0)
    doc['buffers'][0]['byteLength']=len(data);t=json.dumps(doc,separators=(',',':')).encode();t+=b' '*(-len(t)%4);P=np.concatenate(allp)
    return struct.pack('<4sII',b'glTF',2,28+len(t)+len(data))+struct.pack('<I4s',len(t),b'JSON')+t+struct.pack('<I4s',len(data),b'BIN\0')+bytes(data),P.min(0),P.max(0),tri,[a['name'] for a in anims]

def picture(parts,tex,size=192,scale=3,yaw=-58,pitch=16):
    """Thumbnail: depth buffer, textures, three lights; the weapon points to the right."""
    S=size*scale;a,b=np.radians(yaw),np.radians(pitch);R=np.array([[np.cos(a),0,-np.sin(a)],[0,1,0],[np.sin(a),0,np.cos(a)]]);R=np.array([[1,0,0],[0,np.cos(b),-np.sin(b)],[0,np.sin(b),np.cos(b)]])@R
    P=np.concatenate([np.concatenate([t for t,_ in ts]) for p in parts for ts in p.tris.values()])@R.T;lo,hi=P.min(0),P.max(0);k=S*.88/max(hi[0]-lo[0],hi[1]-lo[1]);mid=(lo+hi)/2
    img=np.zeros((S,S,3))+np.array([31,41,54]);depth=np.full((S,S),-1e9);L=[(np.array([.35,.75,.55]),1.),(np.array([-.8,.2,.4]),.35),(np.array([.2,-.6,.5]),.16)]
    for p in parts:
        for m,ts in p.tris.items():
            colour,rough,metal=tex[m];colour=colour.astype(float)
            for t,n in ts:
                f=np.abs(np.cross(t[1]-t[0],t[2]-t[0])).argmax();uv=t[:,[[2,1],[2,0],[0,1]][f]]/TILE;q=(t@R.T-mid)*[k,-k,k]+[S/2,S/2,0];N=n@R.T;x0,y0=np.maximum(np.floor(q[:,:2].min(0)).astype(int),0);x1,y1=np.minimum(np.ceil(q[:,:2].max(0)).astype(int)+1,S)
                d=(q[1,0]-q[0,0])*(q[2,1]-q[0,1])-(q[1,1]-q[0,1])*(q[2,0]-q[0,0])
                if x1<=x0 or y1<=y0 or abs(d)<1e-9 or N[:,2].max()<-.05:continue
                X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5);u=((q[1,0]-X)*(q[2,1]-Y)-(q[1,1]-Y)*(q[2,0]-X))/d;v=((q[2,0]-X)*(q[0,1]-Y)-(q[2,1]-Y)*(q[0,0]-X))/d;w=1-u-v;z=u*q[0,2]+v*q[1,2]+w*q[2,2];ok=(u>=-1e-6)&(v>=-1e-6)&(w>=-1e-6)&(z>depth[y0:y1,x0:x1])
                if not ok.any():continue
                B=np.stack([u,v,w],-1)[ok];nn=B@N;nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9;c=B@uv;c=colour[(c[:,1]*SIZE).astype(int)%SIZE,(c[:,0]*SIZE).astype(int)%SIZE];e=.42+sum(i*np.clip(nn@(l/np.linalg.norm(l)),0,1) for l,i in L);h=np.clip(nn@norm3(L[0][0]+[0,0,1.6]),0,1)**(6+60*(1-rough))*(1-rough)*170
                depth[y0:y1,x0:x1][ok]=z[ok];img[y0:y1,x0:x1][ok]=c*e[:,None]*1.08+h[:,None]
    return Image.fromarray(img.clip(0,255).astype('u1')).resize((size,size),Image.LANCZOS)
def norm3(v):v=np.array(v,float);return v/np.linalg.norm(v)

# Launchers rest on the right shoulder, both hands on the weapon: height of the underside of the tube above the grip.
SHOULDER={'rocket-launcher':.052,'anti-tank-launcher':.049,'anti-air-launcher':.069,'disposable-launcher':.02,'recoilless-rifle':.035}
# Kind of animations of each weapon (scripts/assets/build-weapon-animations.mjs).
ROLES={'marksman':'Precision','sniper':'Precision','sidearm':'Pistol','machine-gun':'MachineGun','melee':'Melee','grenade':'Throw','explosive':'Throw'};ANIMATIONS={'riot-shield':'Shield','flamethrower':'MachineGun','sawn-shotgun':'Pistol','support-rifle':'MachineGun','top-magazine-smg':'Precision','bullpup-shotgun':'Precision'}
# Machine guns are drawn larger than life: they must read as the heavy weapon of the squad.
SCALE={'light-machine-gun':1.3,'belt-machine-gun':1.3,'perforated-machine-gun':1.25,'support-rifle':1.2,'rotary-machine-gun':1.65,'heavy-machine-gun':1.2,'shielded-machine-gun':1.2}
def main():
    (OUT/'previews').mkdir(parents=True,exist_ok=True)
    OUT.mkdir(parents=True,exist_ok=True);tex=textures();records=[]
    for file,label,role,make,opt in CATALOGUE:
        parts,sockets,motion=make(opt);k=SCALE.get(file,1)
        if k!=1: # from the grip, which stays at the origin
            for q in parts:
                q.pivot=np.array(q.pivot,float)*k
                for m,ts in q.tris.items():q.tris[m]=[(t*k,n) for t,n in ts]
            sockets={n:np.array(v,float)*k for n,v in sockets.items()}
            if motion and motion.get('bolt'):motion=dict(motion,bolt=motion['bolt']*k)
        b,lo,hi,tri,clips=glb(file,parts,sockets,motion,tex)
        if '--catalogue' not in sys.argv:(OUT/(file+'.glb')).write_bytes(b);picture(parts,tex).save(OUT/'previews'/(file+'.webp'),'WEBP',lossless=True)
        size=hi-lo;ident='warlike-tactical-weapon-'+file;place=(size*64).round(3).tolist();centre=((lo+hi)/2)
        held=role!='accessory' and file not in more.FIXED;two=role not in('sidearm','melee','grenade','explosive')
        states=[dict(id='state-'+c,name=c,clip=c,duration={'Idle':1,'Fire':.3 if 'spin' in motion else .25 if 'shot' in motion else .12,'Reload':2. if 'spin' in motion else 2.2,'PullPin':.7}[c],loop=c=='Idle',speed=1,x=60+260*i,y=60,events=[]) for i,c in enumerate(clips)]
        graph=None
        if 'Fire' in clips:
            go=lambda a,b_,p:dict({'from':'state-'+a},to='state-'+b_,conditions=[dict(parameter=p,operator='trigger')] if p else [],blend=.02,**({} if p else dict(hasExitTime=True,exitTime=1)));graph=dict(enabled=True,entry='state-Idle',states=states,transitions=[go('Idle','Fire','fire'),go('Fire','Idle',None)]+([go('Idle','Reload','reload'),go('Reload','Idle',None)] if 'Reload' in clips else []),layers=[],parameters=[dict(name=n,type='trigger',default=False) for n in(('fire','reload') if 'Reload' in clips else ('fire',))])
        comp=dict(type='mesh3d',assetId=ident,model3dId=ident,meshShape='glb',x=0,y=0,w=place[0],h=place[1],depth3d=place[2],elevation3d=0,rotation=0,color='#ffffff',animationAuto=False,animationPreview=False,collision3d=False)
        if graph:comp['animatorGraph']=graph
        if held:comp['socket3d']=dict(enabled=True,targetId=None,bone='Socket_Weapon',offset=centre.round(4).tolist(),rotationOffset=[0,0,0],followRotation=True,**({'secondHand':dict(enabled=True,position=(np.array(sockets['LeftHand'])-centre).round(4).tolist())} if 'LeftHand' in sockets and role not in('grenade','melee','explosive') else {}))
        if file in SHOULDER:comp['socket3d']['carry']=dict(enabled=True,joint='rightUpperArm',offset=(centre+[-.06,.085-SHOULDER[file],.22]).round(4).tolist())
        records.append(dict(id=ident,name=label,category='Props',shape='glb',url='./assets/free/warlike/tactical-weapons/%s.glb'%file,license='CC0-1.0',author='WarLike',collection='WarLike Originals',pack='warlike-tactical-weapons',packName='WarLike Originals · Armes tactiques',theme='military',sourceUrl='https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets',normalizedSize=(size/size.max()).tolist(),placeSize=place,triangles=tri,thumbnailUrl='./assets/free/warlike/tactical-weapons/previews/%s.webp'%file,animationClips=clips,textureFiles=[],
            **({'attach':dict(socket='Socket_Weapon',grip=(-centre).round(4).tolist(),hands=2 if two else 1,animator=dict(armed=True),animations=dict(library='warlike-weapon-animations',set=ANIMATIONS.get(file) or ('Launcher' if file in SHOULDER else ROLES.get(role,'Rifle'))))} if held else {}),sockets=['Socket_'+s for s in sockets],taxonomy=dict(universe='modern-military',family='accessory' if role=='accessory' else 'weapon',role=role,variant=file,lod=0,**({'nation':SOLDIER[file]} if file in SOLDIER else {})),nativePrefab=dict(id=ident+'-prefab',name=label,mode='3d',version=1,components=comp)))
        print(file,tri,len(b)//1024,'Ko',size.round(2).tolist())
    js=ROOT/'js/assets/warlike-tactical-weapons.js';js.write_text('// Generated by scripts/assets/build-tactical-weapons.py: do not edit by hand.\n// WarLike Originals · Armes tactiques: fictional weapons with moving parts and sockets, made to be held by Socket_Weapon.\nexport const warlikeTacticalWeaponModels3d=[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in records)+'\n];\n')
if __name__=='__main__':main()
