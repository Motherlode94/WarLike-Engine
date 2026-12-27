#!/usr/bin/env python3
"""Combat clips of the Tactical Pack soldiers: Aim, Shoot, Reload, Hit, Death (crew without a rifle: Attack, Hit, Death).

The weapons were part of the body mesh, bent by both arms. The faces of the weapon are recognised (connected pieces) and
given to one bone of their own, `Weapon`, child of the right hand: it stays in the hand in the ten existing clips and can
be aimed in the new ones, where both arms are solved to keep the hands on it. Pouches, holsters and packs follow the part
of the body they hang on. UVs, materials and the ten existing
clips are not modified; a few faces welding a glove to the rifle (sniper) or to the thigh (crew) are removed.

  python3 scripts/assets/build-tactical-combat-clips.py [--out DIR] [names…]   (needs numpy, scipy, pillow)
A model already processed (it has a `Weapon` or `Combat` mark) is refused: restore the previous GLB from Git first.
"""
import argparse,io,json,struct
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree

ROOT=Path(__file__).resolve().parents[2];PACK=ROOT/'assets/free/warlike/tactical-pack'
NAMES=['modern-infantry-soldier','anti-tank-soldier','medic-soldier','machine-gunner-soldier','mechanic-combat-engineer-soldier','sniper-marksman-soldier','vehicle-crew-driver-pilot-soldier']
# Pieces of the mesh (numbers given by Model.pieces) that make the weapon; the crew has none.
PIECES={'modern-infantry-soldier':[4885],'anti-tank-soldier':[2751,6213,4752,1229],'medic-soldier':[6313,7283],'machine-gunner-soldier':[2806,1456,2769,3743,6311],'mechanic-combat-engineer-soldier':[4628],'sniper-marksman-soldier':[5501,3233,4132,3263]}
FPS=20
# Shoulder, elbow and hand seen in the mesh, for the three models whose arms were attached elsewhere (thigh, weapon, back).
def _hanging(sign):return lambda P:(P[:,0]*sign>np.interp(P[:,1],[.7,.8,.84,.95,1.05,1.3,1.42,1.55],[.29,.265,.24,.225,.195,.185,.165,.15]))&(P[:,1]>.7)&(P[:,1]<1.53)
ARMS={'machine-gunner-soldier':{'R':((-.29,1.39,-.12),(-.40,1.16,-.05),(-.2,1.18,.11),None),'L':((.2,1.39,-.16),(.22,1.08,-.1),(.19,1.05,.12),None)},
 'sniper-marksman-soldier':{'R':((-.35,1.39,-.12),(-.47,1.18,-.05),(-.33,1.21,.09),None),'L':((.09,1.39,-.15),(.11,1.09,-.09),(.06,1.07,.12),None)},
 'vehicle-crew-driver-pilot-soldier':{'R':((-.21,1.42,-.03),(-.3,1.14,-.06),(-.29,.89,.0),_hanging(-1)),'L':((.2,1.42,-.03),(.26,1.14,-.06),(.28,.89,.0),_hanging(1))}}

# ---- maths (quaternions x, y, z, w)
def norm(v):return v/(np.linalg.norm(v)+1e-12)
def qmul(a,b):
    x,y,z,w=a;X,Y,Z,W=b
    return np.array([w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z])
def inv(q):return np.array([-q[0],-q[1],-q[2],q[3]])
def rot(q,v):
    u=q[:3];t=2*np.cross(u,v);return v+q[3]*t+np.cross(u,t)
def axis(a,deg):
    h=np.radians(deg)/2;return np.r_[norm(np.array(a,float))*np.sin(h),np.cos(h)]
def between(a,b):
    a,b=norm(a),norm(b);return norm(np.r_[np.cross(a,b),1+a@b])
def slerp(a,b,t):
    if a@b<0:b=-b
    d=min(1,a@b)
    if d>.9995:return norm(a+(b-a)*t)
    o=np.arccos(d);return (a*np.sin((1-t)*o)+b*np.sin(t*o))/np.sin(o)
ID=np.array([0,0,0,1.]);X,Y,Z=np.eye(3)
def ease(t):t=np.clip(t,0,1);return t*t*(3-2*t)
def track(t,*keys):
    """Smooth curve through (time, value) keys."""
    for (a,u),(b,v) in zip(keys,keys[1:]):
        if t<=b:return u+(v-u)*ease((t-a)/(b-a))
    return keys[-1][1]

class Model:
    def __init__(s,path):
        b=path.read_bytes();n=struct.unpack('<I',b[12:16])[0];s.j=json.loads(b[20:20+n]);s.bin=bytearray(b[28+n:28+n+struct.unpack('<I',b[20+n:24+n])[0]])
        j=s.j;p=j['meshes'][0]['primitives'][0];s.att=p['attributes'];s.P=s.read(s.att['POSITION']).astype(float);s.I=s.read(p['indices']).reshape(-1,3).astype(int)
        s.J=s.read(s.att['JOINTS_0']).astype(int);s.W=s.read(s.att['WEIGHTS_0']).astype(float);s.name={x['name']:i for i,x in enumerate(j['nodes'])}
        s.par={c:i for i,x in enumerate(j['nodes']) for c in x.get('children',[])};s.joints=j['skins'][0]['joints']
        s.T0={i:np.array(x.get('translation',[0,0,0]),float) for i,x in enumerate(j['nodes'])}
        s.rest={i:s.at(i) for i in s.joints}
    def at(s,i):return s.T0[i]+(s.at(s.par[i]) if i in s.par else 0)
    def bone(s,n):return s.rest[s.name[n]]
    def read(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];T={5126:'<f4',5123:'<u2',5121:'u1',5125:'<u4'}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        x=np.frombuffer(bytes(s.bin),T,a['count']*c,v.get('byteOffset',0)+a.get('byteOffset',0));return x.reshape(-1,c) if c>1 else x
    def colours(s):
        p=s.j['meshes'][0]['primitives'][0];t=s.j['textures'][s.j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source'];v=s.j['bufferViews'][s.j['images'][t]['bufferView']];o=v.get('byteOffset',0)
        im=np.asarray(Image.open(io.BytesIO(bytes(s.bin[o:o+v['byteLength']]))).convert('RGB').resize((512,512)));uv=s.read(s.att['TEXCOORD_0']);return im[np.clip((uv[:,1]%1*512).astype(int),0,511),np.clip((uv[:,0]%1*512).astype(int),0,511)].astype(float)
    def pieces(s):
        u,v=np.unique(np.round(s.P.astype('f4'),4),axis=0,return_inverse=True);v=v.ravel();p=np.arange(len(u))
        def root(x):
            while p[x]!=x:p[x]=p[p[x]];x=p[x]
            return x
        for a,b,c in v[s.I]:
            a,b,c=root(a),root(b),root(c);p[b]=a;p[root(c)]=root(a)
        return np.array([root(x) for x in v]),v,len(u)
    def add(s,data,kind,target=None,bounds=False):
        data=np.asarray(data);ct={'f':5126,'u':5123 if data.dtype.itemsize==2 else 5121}[data.dtype.kind]
        while len(s.bin)%4:s.bin.append(0)
        view=dict(buffer=0,byteOffset=len(s.bin),byteLength=data.nbytes)
        if target:view['target']=target
        s.bin+=data.tobytes();s.j['bufferViews'].append(view);a=dict(bufferView=len(s.j['bufferViews'])-1,componentType=ct,count=len(data),type=kind)
        if bounds:a.update(min=[float(data.min())],max=[float(data.max())])
        s.j['accessors'].append(a);return len(s.j['accessors'])-1
    def save(s,path):
        while len(s.bin)%4:s.bin.append(0)
        s.j['buffers'][0]['byteLength']=len(s.bin);t=json.dumps(s.j,separators=(',',':'),ensure_ascii=False).encode();t+=b' '*(-len(t)%4)
        path.write_bytes(struct.pack('<4sII',b'glTF',2,20+len(t)+8+len(s.bin))+struct.pack('<I4s',len(t),b'JSON')+t+struct.pack('<I4s',len(s.bin),b'BIN\0')+bytes(s.bin))

def weapon_vertices(m,ident):
    piece,weld,count=m.pieces();col=m.colours();sat=np.ptp(col,axis=1);w=np.isin(piece,PIECES[ident])
    if ident=='sniper-marksman-soldier': # its rifle is welded to the gloves: taken along its axis
        c=np.array([.1,1.10,.25]);a=norm(np.array([.71,-.62,.33]));t=(m.P-c)@a;d=np.linalg.norm(m.P-c-t[:,None]*a,axis=1);big=piece==np.bincount(piece).argmax()
        g=big&(((d<.1)&(t>-.85)&((sat<26)|(t>.22))&(m.P[:,2]>-.12))|((d<.05)&(t>.3))|((d<.06)&(t>-.15)&(col[:,0]>col[:,1]+3)&(sat<62)))
        for _ in range(3):
            n=np.zeros(count);k=np.zeros(count);np.add.at(n,weld[m.I].ravel(),np.repeat(g[m.I].mean(1),3));np.add.at(k,weld[m.I].ravel(),1);g=big&((n/np.maximum(k,1))[weld]>.5)
        w|=g
    V=m.P[w];c=V.mean(0);a=np.linalg.svd(V-c,full_matrices=False)[2][0];a*=np.sign(a[0]);far=np.linalg.norm(m.P-c-((m.P-c)@a)[:,None]*a,axis=1);tree=cKDTree(V)
    for q in np.unique(piece): # sights, magazines, levers: small grey pieces against the weapon
        k=piece==q
        if not w[k].any() and k.sum()<=400 and far[k].max()<.13 and sat[k].mean()<14 and m.P[k][:,2].min()>.05 and tree.query(m.P[k])[0].max()<.05:w|=k
    return w,a,piece

def reskin(m,weapon,piece):
    """Rigid pieces to the part they hang on; the weapon to its own bone."""
    slot={n:m.joints.index(i) for n,i in m.name.items() if i in m.joints};J,W=m.J.copy(),m.W.copy();body=np.bincount(piece).argmax()
    limbs=[('UpperArm_L','LowerArm_L'),('LowerArm_L','Hand_L'),('UpperArm_R','LowerArm_R'),('LowerArm_R','Hand_R')]
    for q in np.unique(piece):
        k=piece==q
        if q==body or weapon is not None and weapon[k].all():continue
        c=m.P[k].mean(0);near=min(np.linalg.norm(c-(m.bone(a)+np.clip((c-m.bone(a))@(m.bone(b)-m.bone(a))/np.sum((m.bone(b)-m.bone(a))**2),0,1.5)*(m.bone(b)-m.bone(a)))) for a,b in limbs)
        size=np.ptp(m.P[k],axis=0).max()
        if c[1]<.55 or near<.12 and size<.35 and c[1]>1:continue # boots, gloves, sleeves
        n='Head' if c[1]>1.53 else 'Chest' if c[1]>1.2 or size>.4 else 'Spine' if c[1]>1.03 else 'Hips';J[k]=0;W[k]=0;J[k,0]=slot[n];W[k,0]=1
    # Around the waist, cloth never follows an arm.
    arm=[slot[n] for n in ('UpperArm_L','UpperArm_R')];far=np.min([segment(m,a,b) for a,b in limbs],axis=0);low=(m.P[:,1]<1.02)&(piece==body)&(far>.13)
    for c in range(4):
        k=low&np.isin(J[:,c],arm);J[k,c]=slot['Hips']
    return J,W

def segment(m,a,b):
    a,b=m.bone(a),m.bone(b);t=np.clip((m.P-a)@(b-a)/((b-a)@(b-a)),0,1.6);return np.linalg.norm(m.P-a-t[:,None]*(b-a),axis=1)

def move_joint(m,name,at):
    """Moves one joint of the rest pose without moving its children nor the mesh."""
    i=m.name[name];d=at-m.rest[i];m.T0[i]=m.T0[i]+d;m.j['nodes'][i]['translation']=m.T0[i].tolist()
    for c in m.j['nodes'][i].get('children',[]):m.T0[c]=m.T0[c]-d;m.j['nodes'][c]['translation']=m.T0[c].tolist()
    m.rest[i]=np.array(at,float)

def arms(m,J,W,body,chains,radius=(.12,.09)):
    """Skins both arms again along shoulder–elbow–hand lines placed in the mesh; the trunk no longer follows them."""
    slot=lambda n:m.joints.index(m.name[n]);old=[slot(b+'_'+s) for b in ('UpperArm','LowerArm','Hand') for s in 'LR'];taken=np.zeros(len(m.P),bool);_,weld,count=m.pieces();ends=np.zeros(count)
    for side,(shoulder,elbow,hand,inside) in chains.items():
        for n,q in (('UpperArm_',shoulder),('LowerArm_',elbow),('Hand_',hand)):move_joint(m,n+side,np.array(q,float))
        a,b,c=(np.array(q,float) for q in (shoulder,elbow,hand));L1,L2=np.linalg.norm(b-a),np.linalg.norm(c-b)
        t1=(m.P-a)@(b-a)/L1;d1=np.linalg.norm(m.P-a-np.clip(t1,0,L1)[:,None]*(b-a)/L1,axis=1);t2=(m.P-b)@(c-b)/L2;d2=np.linalg.norm(m.P-b-np.clip(t2,0,L2+.17)[:,None]*(c-b)/L2,axis=1)
        k=body&((d1<radius[0])|(d2<radius[1]))&~taken if inside is None else body&inside(m.P)
        if inside is None: # follow the surface: no island left behind on either side
            for _ in range(8):
                n=np.zeros(len(ends));z=np.zeros(len(ends));f=m.I[body[m.I].all(1)];np.add.at(n,weld[f].ravel(),np.repeat(k[f].mean(1),3));np.add.at(z,weld[f].ravel(),1);k=body&((n/np.maximum(z,1))[weld]>.5)&~taken
        taken|=k;upper=d1<=d2
        along=np.where(upper,np.clip(t1,-.1,L1),L1+np.clip(t2,0,L2+.17)) # position along the arm
        w=np.zeros((len(m.P),4));w[:,0]=1-ease((along+.02)/.12);e=ease((along-L1+.06)/.12);h=ease((along-L1-L2+.05)/.06);w[:,1]=(1-w[:,0])*(1-e);w[:,2]=(1-w[:,0])*e*(1-h);w[:,3]=(1-w[:,0])*e*h
        J[k]=[slot('Chest'),slot('UpperArm_'+side),slot('LowerArm_'+side),slot('Hand_'+side)];W[k]=w[k]
    rest=body&~taken;trunk=np.where(m.P[:,1]>1.2,slot('Chest'),np.where(m.P[:,1]>1.03,slot('Spine'),slot('Hips')))
    for c in range(4):
        k=rest&np.isin(J[:,c],old);J[k,c]=trunk[k]

def cut(m,part,where=None):
    """Removes the faces shared by a part and the rest."""
    k=part[m.I].sum(1);keep=(k==0)|(k==3)
    if where is not None:keep|=~where(m.P[m.I].mean(1))
    print('  faces removed at the seam:',(~keep).sum());m.I=m.I[keep];m.j['meshes'][0]['primitives'][0]['indices']=m.add(m.I.astype('<u2').ravel(),'SCALAR',34963)

def binds(m):
    out=[]
    for i in m.j['skins'][0]['joints']:e=np.eye(4);e[3,:3]=-m.rest[i];out.append(e.reshape(16))
    m.j['skins'][0]['inverseBindMatrices']=m.add(np.array(out).astype('<f4'),'MAT4')

class Rig:
    """Rotations in model space per bone, converted to the local tracks of glTF (rest rotations are all identity)."""
    ORDER=['Hips','Spine','Chest','Neck','Head','UpperArm_L','LowerArm_L','Hand_L','UpperArm_R','LowerArm_R','Hand_R','UpperLeg_L','LowerLeg_L','Foot_L','UpperLeg_R','LowerLeg_R','Foot_R']
    def __init__(s,m,grip=None,barrel=None):
        s.m=m;s.barrel=barrel;s.grip=grip;s.q={n:ID for n in s.ORDER};s.hip=m.bone('Hips').copy();s.gun=None
    def parent(s,n):p=s.m.par[s.m.name[n]];return s.m.j['nodes'][p]['name'] if p in s.m.rest else None
    def world(s,n):
        if n=='Hips':return s.hip,s.q['Hips']
        p,r=s.world(s.parent(n));return p+rot(r,s.m.T0[s.m.name[n]]),qmul(r,s.q[n])
    def turn(s,n,*qs):
        for q in qs:s.q[n]=norm(qmul(q,s.q[n]))
    def aim_bone(s,n,child,to):
        """Turns bone n (world) so that its child joint lies towards the point `to`."""
        p,r=s.world(n);c=p+rot(r,s.m.T0[s.m.name[child]]);d=between(c-p,to-p);pr=s.world(s.parent(n))[1];s.q[n]=norm(qmul(inv(pr),qmul(d,r)))
    def reach(s,side,goal,pole):
        """Two-bone arm to a hand position; the elbow goes towards `pole` (direction)."""
        U,L,H=(n+side for n in ('UpperArm_','LowerArm_','Hand_'));a=np.linalg.norm(s.m.T0[s.m.name[L]]);b=np.linalg.norm(s.m.T0[s.m.name[H]]);p=s.world(U)[0];v=goal-p;d=np.clip(np.linalg.norm(v),abs(a-b)+.01,(a+b)*.995);u=norm(v)
        x=(a*a-b*b+d*d)/(2*d);h=np.sqrt(max(0,a*a-x*x));side_dir=norm(pole-(pole@u)*u);s.aim_bone(U,L,p+u*x+side_dir*h);s.aim_bone(L,H,p+u*d)
    def hold(s,origin,q,left=None):
        """Weapon placed in the world (its rest grip point goes to `origin`), hands on it."""
        s.gun=(origin,q);out=lambda side:rot(s.world('Chest')[1],np.array([.55 if side=='L' else -.75,-1,.05 if side=='L' else -.35]))
        for side in 'RL':
            if side=='L' and left is not None:goal=left
            else:goal=origin+rot(q,s.m.bone('Hand_'+side)-s.grip)
            s.reach(side,goal,out(side));pr=s.world('LowerArm_'+side)[1]
            if side=='R' or left is None:s.q['Hand_'+side]=norm(qmul(inv(pr),q))
    def frame(s):
        f={n:s.q[n] for n in s.ORDER};f['hip']=s.hip.copy()
        if s.grip is not None:
            p,r=s.world('Hand_R');o,q=s.gun if s.gun else (p+rot(r,s.grip-s.m.bone('Hand_R')),r);f['Weapon']=norm(qmul(inv(r),q));f['weaponAt']=rot(inv(r),o-p)
        return f

def mix(a,b,t):return {k:(a[k]+(b[k]-a[k])*t if k in('hip','weaponAt') else norm(slerp(a[k],b[k],t))) for k in a}

def clips(m,grip,barrel,stock):
    launcher=grip is not None and stock[1]>1.6
    def stance(crouch=0,breath=0):
        """Bladed firing stance: left shoulder forward, weapon level at the shoulder."""
        r=Rig(m,grip,barrel);r.hip=m.bone('Hips')+np.array([0,-.035-.0*breath,0.]);blade=-32
        r.turn('Hips',axis(Y,blade));r.turn('Spine',axis(Y,-8),axis(X,6+breath));r.turn('Chest',axis(Y,-6),axis(X,3))
        legs(r,.035,blade)
        h=r.world('Chest')[1];r.q['Neck']=ID;r.q['Head']=norm(qmul(inv(h),qmul(axis(X,7),axis(Y,-4))))
        return r
    def legs(r,drop,yaw):
        for side in 'LR':
            foot=m.bone('Foot_'+side);spread=rot(axis(Y,yaw),foot-m.bone('Hips'))+m.bone('Hips');goal=np.array([spread[0],foot[1],spread[2]]);leg(r,side,goal,rot(axis(Y,yaw),Z));pr=r.world('LowerLeg_'+side)[1];r.q['Foot_'+side]=norm(qmul(inv(pr),axis(Y,yaw)))
    def leg(r,side,goal,pole):
        U,L,F=(n+side for n in ('UpperLeg_','LowerLeg_','Foot_'));a=np.linalg.norm(m.T0[m.name[L]]);b=np.linalg.norm(m.T0[m.name[F]]);p=r.world(U)[0];v=goal-p;d=min(np.linalg.norm(v),(a+b)*.999);u=norm(v);x=(a*a-b*b+d*d)/(2*d);h=np.sqrt(max(0,a*a-x*x));k=norm(pole-(pole@u)*u);r.aim_bone(U,L,p+u*x+k*h);r.aim_bone(L,F,p+u*d)
    level=lambda up=0,side=0:qmul(axis(X,-up),qmul(axis(Y,side),upright(barrel)))
    def upright(a):
        """Barrel to +Z with the top of the weapon up."""
        yaw=axis(Y,-np.degrees(np.arctan2(a[0],a[2])));flat=rot(yaw,a);return qmul(axis(X,np.degrees(np.arcsin(flat[1]))),yaw)
    def shoulder(r,back=0,drop=0):
        """Where the grip goes so that the butt rests against the right shoulder."""
        s=r.world('UpperArm_R')[0];butt=s+np.array([.075,(.13 if launcher else .035)-drop,(.0 if launcher else .1)-back]);return butt
    def aimed(breath=0,back=0,up=0,drop=0,side=0,left=None):
        r=stance(breath=breath);q=level(up,side);ref=grip+(barrel*(0 if launcher else 0));rel=(grip-stock) if not launcher else grip-(stock+barrel*((grip-stock)@barrel));o=shoulder(r,back,drop)+rot(q,rel);r.hold(o,q,left if left is None else left(r,o,q));return r.frame()
    def rest():r=Rig(m,grip,barrel);return r.frame()
    def bend(**k):
        r=Rig(m,grip,barrel)
        for n,qs in k.items():
            if n!='hip':r.turn(n,*qs)
        r.hip=m.bone('Hips')+np.array(k.get('hip',[0,0,0]),float);return r.frame()
    out={}
    if grip is not None:
        out['Aim']=(2.,lambda t:aimed(breath=.8*np.sin(np.pi*t),drop=.003*np.sin(np.pi*t)))
        kick=(.07,5) if launcher else (.028,2.2);L=.9 if launcher else .4
        out['Shoot']=(L,lambda t:aimed(back=track(t,(0,0),(.05,kick[0]),(L*.75,0),(L,0)),up=track(t,(0,0),(.06,kick[1]),(L*.8,0),(L,0)),breath=track(t,(0,0),(.07,-2.5),(L*.85,0),(L,0))))
        pouch=lambda r:r.world('Hips')[0]+rot(r.world('Hips')[1],np.array([.17,.09,.12]))
        def reload(t):
            low=track(t,(0,0),(.4,1),(1.75,1),(2.2,0));mag=lambda r,o,q:(lambda on,mg,pc:on+(mg-on)*track(t,(0,0),(.45,1),(1.55,1),(2.0,0))+(pc-mg)*track(t,(0,0),(.55,0),(.95,1),(1.05,1),(1.45,0),(2.2,0)))(o+rot(q,m.bone('Hand_L')-grip),o+rot(q,barrel*.10-np.array([0,.1,0])@np.eye(3)),pouch(r))
            return aimed(drop=.10*low,up=14*low,side=16*low,left=mag)
        out['Reload']=(2.2,reload)
    else:
        def punch(t):
            r=stance();k=track(t,(0,0),(.16,-.35),(.3,1),(.42,1),(.7,0));g=track(t,(0,0),(.14,1),(.5,1),(.7,0));r.turn('Chest',axis(Y,34*k));c,cq=r.world('Chest');rest_=[r.world('Hand_'+s)[0] for s in 'RL']
            guard=[c+rot(cq,np.array([-.13,.14,.24])),c+rot(cq,np.array([.12,.17,.27]))];hit=np.array([.02,1.42,.62]);goal=guard[0]+(hit-guard[0])*max(0,k)
            r.reach('R',rest_[0]+(goal-rest_[0])*g,np.array([-1,-.8,-.3]));r.reach('L',rest_[1]+(guard[1]-rest_[1])*g,np.array([1,-1,0.]));return mix(rest(),r.frame(),track(t,(0,0),(.12,1),(.55,1),(.7,0)))
        out['Attack']=(.7,punch)
    out['Hit']=(.5,lambda t:(lambda k:bend(hip=[0,-.03*k,-.05*k],Hips=[axis(X,-5*k)],Spine=[axis(X,-9*k),axis(Y,12*k)],Chest=[axis(X,-10*k),axis(Y,10*k)],Head=[axis(X,16*k),axis(Z,8*k)],UpperLeg_L=[axis(X,-12*k)],LowerLeg_L=[axis(X,22*k)],UpperLeg_R=[axis(X,10*k)],LowerLeg_R=[axis(X,6*k)]))(track(t,(0,0),(.1,1),(.22,.8),(.5,0))))
    def death(t):
        k=track(t,(0,0),(.35,1),(.95,.55),(1.25,.3));f=ease((t-.25)/.75)**1.35*84+track(t,(0,0),(.98,0),(1.06,3),(1.25,0));a=track(t,(0,0),(.4,.3),(1.0,1),(1.5,1))
        fr=bend(Hips=[axis(X,-f)],Spine=[axis(X,10*k)],Chest=[axis(X,8*k),axis(Y,6*a)],Head=[axis(X,-14*a+18*k),axis(Y,24*a)],UpperLeg_L=[axis(X,-38*k),axis(Z,7*a)],LowerLeg_L=[axis(X,62*k)],UpperLeg_R=[axis(X,-24*k),axis(Z,-9*a)],LowerLeg_R=[axis(X,38*k)],Foot_L=[axis(X,24*a)],Foot_R=[axis(X,20*a)],UpperArm_R=[axis(Z,-14*a)],hip=[0,0,-.12*ease((t-.2)/.9)]);return fr
    out['Death']=(1.6,death);return out

def skin(m,f,J,W,weapon_at=None):
    M={}
    def w(i):
        if i in M:return M[i]
        n=m.j['nodes'][i]['name'];t=f['hip'] if n=='Hips' else f['weaponAt'] if n=='Weapon' else m.T0[i];q=f.get(n,ID)
        if i in m.par:P,R=w(m.par[i]);M[i]=(P+rot(R,t),qmul(R,q))
        else:M[i]=(t,q)
        return M[i]
    out=np.zeros_like(m.P)
    for s,i in enumerate(m.j['skins'][0]['joints']):
        p,q=w(i);o=m.rest[i];k=((J==s)*W).sum(1);on=k>0;V=m.P[on]-o;u=q[:3];t=2*np.cross(u,V);out[on]+=k[on][:,None]*(p+V+q[3]*t+np.cross(u,t))
    return out

def build(ident,out):
    m=Model(PACK/(ident+'.glb'));names=[a['name'] for a in m.j['animations']]
    if 'Weapon' in m.name or 'Death' in names:raise SystemExit(ident+': already has its combat clips; restore the previous GLB from Git to rebuild it.')
    if ident in PIECES:
        weapon,barrel,piece=weapon_vertices(m,ident)
        if ident=='sniper-marksman-soldier':
            # Its left hip was inside the muzzle and its left hand in the barrel: put back in the body.
            right=m.bone('UpperLeg_R');move_joint(m,'UpperLeg_L',np.array([2*m.P[(m.P[:,1]>.8)&(m.P[:,1]<.95)&~weapon][:,0].mean()-right[0],right[1],right[2]]))
        J,W=reskin(m,weapon,piece)
        body=(piece==np.bincount(piece).argmax())&~weapon
        if ident in ARMS:arms(m,J,W,body,ARMS[ident])
        if ident=='sniper-marksman-soldier':cut(m,weapon) # faces that joined the rifle to the gloves would stretch between them
        V=m.P[weapon];c=V.mean(0);t=(V-c)@barrel;stock=c+barrel*t.min();grip=m.bone('Hand_R').copy()
        i=len(m.j['nodes']);h=m.name['Hand_R'];m.j['nodes'].append(dict(name='Weapon',translation=(grip-m.bone('Hand_R')).tolist()));m.j['nodes'][h].setdefault('children',[]).append(i);m.name['Weapon']=i;m.par[i]=h;m.T0[i]=grip-m.bone('Hand_R');m.rest[i]=grip
        m.j['skins'][0]['joints'].append(i);slot=len(m.j['skins'][0]['joints'])-1;J[weapon]=0;W[weapon]=0;J[weapon,0]=slot;W[weapon,0]=1
        binds(m)
    else:
        piece=m.pieces()[0];J,W=reskin(m,None,piece)
        arms(m,J,W,piece==np.bincount(piece).argmax(),ARMS[ident])
        cut(m,_hanging(1)(m.P)&(m.P[:,1]<1)|_hanging(-1)(m.P)&(m.P[:,1]<1),lambda c:c[:,1]<.98) # gloves that touched the thighs
        grip=barrel=stock=None
    p=m.att;p['JOINTS_0']=m.add(J.astype('<u2'),'VEC4',34962);p['WEIGHTS_0']=m.add((W/W.sum(1,keepdims=True)).astype('<f4'),'VEC4',34962)
    for name,(length,pose) in clips(m,grip,barrel,stock).items():
        n=int(round(length*FPS))+1;times=np.linspace(0,length,n);frames=[pose(t) for t in times]
        if name in ('Death','Hit'): # the body rests on the ground: its lowest point never goes under or floats
            for f,t in zip(frames,times):f['hip'][1]-=skin(m,f,J,W)[:,1].min()*ease(t/.15)
        T=m.add(times.astype('<f4'),'SCALAR',bounds=True);ch=[];sa=[]
        def put(node,path,data,kind):sa.append(dict(input=T,output=m.add(np.array(data).astype('<f4'),kind),interpolation='LINEAR'));ch.append(dict(sampler=len(sa)-1,target=dict(node=m.name[node],path=path)))
        for b in Rig.ORDER+(['Weapon'] if grip is not None else []):
            q=[f[b] for f in frames]
            for a in range(1,n):
                if q[a-1]@q[a]<0:q[a]=-q[a]
            put(b,'rotation',q,'VEC4')
        put('Hips','translation',[f['hip'] for f in frames],'VEC3')
        if grip is not None:put('Weapon','translation',[f['weaponAt'] for f in frames],'VEC3')
        m.j['animations'].append(dict(name=name,channels=ch,samplers=sa))
    m.save(Path(out)/(ident+'.glb'));print(ident,[a['name'] for a in m.j['animations']][len(names):])

def animator(doc):
    """Animator of the native prefab: walks and runs with the measured speed, combat states driven by parameters."""
    names=[a['name'] for a in doc['animations']];length={a['name']:max(doc['accessors'][x['input']]['max'][0] for x in a['samplers']) for a in doc['animations']};once={'Jump','TurnLeft','TurnRight','Interact','Shoot','Reload','Hit','Death','Attack'}
    states=[dict(id='clip-%d'%i,name=n,clip=n,duration=length[n],loop=n not in once,speed=1,x=60+i%4*240,y=60+i//4*140,events=[]) for i,n in enumerate(names)];of={n:'clip-%d'%i for i,n in enumerate(names)}
    states[0].update(name='Locomotion',parameter='speed',blend=[dict(clip='Idle',threshold=0),dict(clip='Walk',threshold=2.2),dict(clip='Run',threshold=5.5)])
    is_=lambda p,v:dict(parameter=p,operator='==',value=v);trigger=lambda p:dict(parameter=p,operator='trigger');back=dict(hasExitTime=True,exitTime=1);T=[dict({'from':'*'},to=of['Death'],conditions=[is_('dead',True)],blend=.12)]
    go=lambda a,b,c,blend=.15,**k:T.append(dict({'from':of[a]},to=of[b],conditions=c,blend=blend,**k));L='Idle';bases=[L]+(['Aim'] if 'Aim' in of else [])
    for b in bases:go(b,'Hit',[trigger('hit')],.06)
    go('Hit',L,[],.15,**back);params=['hit:trigger','crouch:bool']
    if 'Aim' in of:
        go(L,'Aim',[is_('aim',True)]);go('Aim',L,[is_('aim',False)],.2)
        for b in bases:go(b,'Shoot',[trigger('shoot')],.08);go(b,'Reload',[trigger('reload')],.18)
        go('Shoot','Aim',[],.06,**back);go('Reload','Aim',[],.18,**back);params+=['aim:bool','shoot:trigger','reload:trigger']
    else:go(L,'Attack',[trigger('attack')],.08);go('Attack',L,[],.12,**back);params+=['attack:trigger']
    go(L,'Crouch',[is_('crouch',True)],.2);go('Crouch',L,[is_('crouch',False)],.2)
    go('Crouch','CrouchWalk',[dict(parameter='speed',operator='>',value=.2)],.2);go('CrouchWalk','Crouch',[dict(parameter='speed',operator='<=',value=.2)],.2)
    return dict(enabled=True,entry=of[L],states=states,transitions=T,layers=[],parameters=[dict(zip(('name','type'),p.split(':')),default=False) for p in params])

def catalogue():
    """Hashes, clip lists and Animators of the pack files, read back from the real GLBs."""
    import hashlib,importlib.util
    spec=importlib.util.spec_from_file_location('pack',ROOT/'scripts/assets/import-tactical-pack.py');pack=importlib.util.module_from_spec(spec);spec.loader.exec_module(pack)
    text=lambda v:json.dumps(v,ensure_ascii=False,indent=2)+'\n';load=lambda n:json.loads((PACK/n).read_text())
    models,audit,prov=load('models.json'),load('audit.json'),load('PROVENANCE.json');old_records=json.dumps(models)
    for r in models:
        ident=Path(r['url']).stem
        if ident not in NAMES:continue
        data=(PACK/(ident+'.glb')).read_bytes();doc=json.loads(data[20:20+struct.unpack('<I',data[12:16])[0]]);key=r['preparation']['id'];digest=hashlib.sha256(data).hexdigest();names=[a['name'] for a in doc['animations']]
        r.update(animationClips=names,sha256=digest,bytes=len(data));r['preparation'].update(sha256=digest,bytes=len(data),animations=len(names),triangles=doc['accessors'][doc['meshes'][0]['primitives'][0]['indices']]['count']//3)
        r['nativePrefab']['components']['animatorGraph']=animator(doc);(PACK/'prefabs'/(key+'.json')).write_text(text(r['nativePrefab']))
        recipe=load('recipes/'+key+'.json');recipe['sha256']=digest;recipe['componentSuggestions']['Animator']['clips']=names;(PACK/'recipes'/(key+'.json')).write_text(text(recipe))
        for a in audit['assets']+prov['assets']:
            if a['id']==key:
                a['sha256']=digest
                if 'clips' in a:a.update(clips=names,bytes=len(data))
    audit['clips']=prov['modifications']['animationClips']=sum(len(r['animationClips']) for r in models);audit['bytes']=sum(r['bytes'] for r in models)
    prov['modifications']['combatClips']='Aim, Shoot, Reload, Hit, Death, Attack and the Weapon bone: scripts/assets/build-tactical-combat-clips.py'
    for n,v in (('models.json',models),('audit.json',audit),('PROVENANCE.json',prov)):(PACK/n).write_text(text(v))
    c=ROOT/'js/assets/warlike-original-models.js';c.write_text(pack.replace_catalog(c.read_text(),models));print('clips',audit['clips'])

if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--out',default=str(PACK));a.add_argument('--catalogue',action='store_true',help='only update the catalogue from the GLBs in place');a.add_argument('names',nargs='*');o=a.parse_args();Path(o.out).mkdir(parents=True,exist_ok=True)
    if not o.catalogue:
        for k in o.names or NAMES:build(k,o.out)
    if Path(o.out)==PACK:catalogue()
