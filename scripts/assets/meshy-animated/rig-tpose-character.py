#!/usr/bin/env python3
"""MESHY.AN.02 — skeleton and skin for the soldiers delivered as plain statues (nations, factions).

  python3 scripts/assets/meshy-animated/rig-tpose-character.py <model.glb> <work_dir>

Writes <work_dir>/rigged.glb (skeleton named like the other Meshy characters, material with JPEG textures) and the arrays
read by build-animated-character.mjs, which adds the WarLike clips. The original GLB is not modified.
Joints are measured on slices of the body; soldiers standing with their arms lowered are first put in T-pose.
"""
import hashlib,io,json,struct,sys
from pathlib import Path
import numpy as np
from PIL import Image

HEIGHT=1.8
ARMS={'hostile-commando':((.2,1.37),(.41,1.17),(.585,.99)),'pmc-mercenary':((.19,1.4),(.40,1.17),(.565,.99)),'vehicle-crew':((.205,1.4),(.285,1.13),(.29,.93))} # lowered arms: shoulder, elbow, wrist (x, y)
CENTRE=['Hips','Spine','Spine1','Spine2','Neck','Head'];SIDE=['Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase']
PARENT={'Hips':None,'Spine':'Hips','Spine1':'Spine','Spine2':'Spine1','Neck':'Spine2','Head':'Neck'}
for s in('Left','Right'):PARENT.update({s+'Shoulder':'Spine2',s+'Arm':s+'Shoulder',s+'ForeArm':s+'Arm',s+'Hand':s+'ForeArm',s+'UpLeg':'Hips',s+'Leg':s+'UpLeg',s+'Foot':s+'Leg',s+'ToeBase':s+'Foot'})
NAMES=list(PARENT);AT={n:i for i,n in enumerate(NAMES)}
def ease(t):t=np.clip(t,0,1);return t*t*(3-2*t)

def read(path):
    b=Path(path).read_bytes();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bin_=b[28+n:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];T={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']];x=np.frombuffer(bin_,T,a['count']*c,v.get('byteOffset',0)+a.get('byteOffset',0));return x.reshape(-1,c) if c>1 else x
    def image(texture):
        v=j['bufferViews'][j['images'][j['textures'][texture['index']]['source']]['bufferView']];o=v.get('byteOffset',0);return Image.open(io.BytesIO(bin_[o:o+v['byteLength']])).convert('RGB')
    p=j['meshes'][0]['primitives'][0];a=p['attributes'];P=acc(a['POSITION']).astype(float);N=acc(a['NORMAL']).astype(float)
    if 'rotation' in j['nodes'][0]:P,N=(np.c_[v[:,0],-v[:,2],v[:,1]] for v in (P,N)) # the +90° about X of the file
    P=P-[(P[:,0].min()+P[:,0].max())/2,P[:,1].min(),0];return j,P*HEIGHT/P[:,1].max(),N,acc(a['TEXCOORD_0']),acc(p['indices']).reshape(-1,3).astype(int),image

def pieces(P,I):
    u,v=np.unique(np.round(P.astype('f4'),4),axis=0,return_inverse=True);v=v.ravel();p=np.arange(len(u))
    def root(x):
        while p[x]!=x:p[x]=p[p[x]];x=p[x]
        return x
    for a,b,c in v[I]:
        a,b,c=root(a),root(b),root(c);p[b]=a;p[root(c)]=root(a)
    return np.array([root(x) for x in v])

def joints(P,key):
    """Joint positions: x and y from the common build of these bodies, depth and height from slices of the mesh."""
    mid=lambda k,axis:float((np.percentile(P[k][:,axis],8)+np.percentile(P[k][:,axis],92))/2) if k.sum()>5 else 0.
    J={};torso=np.abs(P[:,0])<.12
    for n,y in (('Hips',.95),('Spine',1.05),('Spine1',1.17),('Spine2',1.29),('Neck',1.49),('Head',1.57)):J[n]=np.array([0,y,mid((np.abs(P[:,0])<.1)&(np.abs(P[:,1]-y)<.03),2)*(.6 if y<1.4 else .8)])
    for s,k in (('Left',1),('Right',-1)):
        X=P[:,0]*k
        def leg(y,lo=.03,hi=.36):q=(np.abs(P[:,1]-y)<.03)&(X>lo)&(X<hi);return q
        hip=np.array([k*.105,.9,mid(leg(.86),2)]);knee=leg(.53);ankle=leg(.11);J[s+'UpLeg']=hip;J[s+'Leg']=np.array([k*mid(knee,0)*k,.53,mid(knee,2)]);J[s+'Leg'][2]=max(J[s+'Leg'][2],hip[2]+.012);J[s+'Foot']=np.array([mid(ankle,0),.1,mid(ankle,2)]);J[s+'ToeBase']=J[s+'Foot']+[k*.015,-.075,.11]
        if key in ARMS:
            pts=[np.array([k*x,y,0.]) for x,y in ARMS[key]]
            for q in pts:q[2]=mid((np.hypot(P[:,0]-q[0],P[:,1]-q[1])<.05),2)
        else:
            pts=[]
            for x in (.3,.47,.735):q=(np.abs(X-x)<.025)&(P[:,1]>1.15);pts.append(np.array([k*x,mid(q,1),mid(q,2)]))
            pts[0][0]=k*.185
        J[s+'Shoulder']=np.array([k*.06,1.4,pts[0][2]]);J[s+'Arm'],J[s+'ForeArm'],J[s+'Hand']=pts
    return J

def weights(P,J,key):
    """Smooth weights by region: chains with a soft bend at each joint."""
    W=np.zeros((len(P),len(NAMES)));y=P[:,1];X=np.abs(P[:,0]);side=np.where(P[:,0]>0,0,1)
    # trunk, bottom to top
    def ladder(v,names,edges,soft):
        out=np.zeros((len(v),len(names)));out[:,0]=1
        for i,(e,w) in enumerate(zip(edges,soft)):t=ease((v-e+w)/(2*w));out[:,i+1]=out[:,i]*t;out[:,i]*=1-t
        return out
    trunk=ladder(y,CENTRE,[1.03,1.13,1.25,1.47,1.55],[.05,.05,.05,.04,.03])
    for i,n in enumerate(CENTRE):W[:,AT[n]]=trunk[:,i]
    for k,s in enumerate(('Left','Right')):
        a,b,c=(J[s+n] for n in ('Arm','ForeArm','Hand'));L1,L2=np.linalg.norm(b-a),np.linalg.norm(c-b);t1=(P-a)@(b-a)/L1;t2=(P-b)@(c-b)/L2;d1=np.linalg.norm(P-a-np.clip(t1,0,L1)[:,None]*(b-a)/L1,axis=1);d2=np.linalg.norm(P-b-np.maximum(t2,0)[:,None]*(c-b)/L2,axis=1);along=np.where(d1<=d2,t1,L1+t2)
        if key in ARMS: # lowered arms: outside a line that follows the flank
            edge={'vehicle-crew':([.6,.72,.78,.84,.95,1.05,1.3,1.42,1.6],[.4,.3,.255,.235,.222,.2,.185,.155,.14])}.get(key,([.6,.98,1.1,1.2,1.3,1.42,1.6],[.4,.36,.275,.235,.2,.155,.13]));arm=(side==k)&(X>np.interp(y,*edge))&(y>.7)&(y<1.52)
        else:arm=(side==k)&(X>.155)&(y>1.2)&(y<1.53)&((X>.255)|(y>1.27))
        up=ease((along+.03)/.1)*arm;e=ladder(along,['a','f','h'],[L1,L1+L2],[.05,.025])
        W*=(1-up)[:,None];
        for i,n in enumerate(('Arm','ForeArm','Hand')):W[:,AT[s+n]]+=up*e[:,i]
        # the top of the shoulder follows a little
        cap=np.clip(1-np.linalg.norm(P-(J[s+'Arm']+[0,.05,0]),axis=1)/.13,0,1)*.4*(1-up)*(side==k)
        W*=(1-cap)[:,None];W[:,AT[s+'Shoulder']]+=cap
        # legs: the pelvis hands over around the hip crease
        x=P[:,0]*(1 if k==0 else -1);low=1-ease((y-.80)/.14);low*=ease((x+.018)/.036);low*=~arm
        u=ease((.53+.06-y)/.12);f=ease((.12+.03-y)/.05);toe=ease((P[:,2]-J[s+'ToeBase'][2]+.02)/.05)*f
        parts={'UpLeg':(1-u),'Leg':u*(1-f),'Foot':f*(1-toe),'ToeBase':f*toe};W*=(1-low)[:,None]
        for n,v in parts.items():W[:,AT[s+n]]+=low*v
    return W/W.sum(1,keepdims=True)

def main(path,out):
    out=Path(out);out.mkdir(parents=True,exist_ok=True);key=Path(path).stem;j,P,N,uv,I,image=read(path);J=joints(P,key);W=weights(P,J,key);piece=pieces(P,I)
    for q in np.unique(piece): # pouches, holsters, radios, patches: rigid, with the weights of the place they hang on
        k=piece==q
        if np.ptp(P[k],axis=0).max()<.3:
            w=W[k].mean(0);w[np.argsort(w)[:-2]]=0;W[k]=w/w.sum()
    if key in ARMS: # arms up to a T-pose
        M={n:np.eye(4) for n in NAMES}
        def about(p,R):m=np.eye(4);m[:3,:3]=R;m[:3,3]=p-R@p;return m
        def between(a,b):
            a,b=a/np.linalg.norm(a),b/np.linalg.norm(b);v=np.cross(a,b);c=a@b;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+K+K@K/(1+c)
        for s,k in (('Left',1),('Right',-1)):
            a,b,c=(J[s+n] for n in ('Arm','ForeArm','Hand'));flat=np.array([k*1.,0,0]);A=about(a,between(b-a,flat));B=about((A@np.r_[b,1])[:3],between((A[:3,:3]@(c-b)),flat))@A
            M[s+'Arm']=A;M[s+'ForeArm']=M[s+'Hand']=B;J[s+'ForeArm']=(A@np.r_[b,1])[:3];J[s+'Hand']=(B@np.r_[c,1])[:3]
        S=np.stack([M[n] for n in NAMES]);T=np.einsum('nk,kij->nij',W,S);P=np.einsum('nij,nj->ni',T,np.c_[P,np.ones(len(P))])[:,:3];N=np.einsum('nij,nj->ni',T[:,:3,:3],N)
    tri=len(I)
    if key in ARMS: # faces that joined a lowered hand to the thigh, stretched by the T-pose
        a=np.max([W[:,AT[s+n]] for s in('Left','Right') for n in('ForeArm','Hand')],axis=0)>.5;m=a[I].sum(1);e=np.max(np.linalg.norm(P[I]-P[np.roll(I,1,1)],axis=2),axis=1);I=I[~((m>0)&(m<3)&(e>.16))]
    for s,k in (('Left',1),('Right',-1)): # half-closed fingers, so that a weapon or a tool sits in the hand
        h=J[s+'Hand'];hand=W[:,AT[s+'Hand']]>.5
        for start,deg in ((.095,32),(.135,38)):
            x=(P[:,0]-h[0])*k;q=hand&(x>start)&(P[:,2]<h[2]+.045);a=-k*np.radians(deg)*ease((x[q]-start)/.02);cy=np.median(P[q][:,1]) if q.any() else h[1];dx=P[q][:,0]-(h[0]+k*start);dy=P[q][:,1]-cy
            P[q,0]=h[0]+k*start+dx*np.cos(a)-dy*np.sin(a);P[q,1]=cy+dx*np.sin(a)+dy*np.cos(a);nx,ny=N[q][:,0].copy(),N[q][:,1].copy();N[q,0]=nx*np.cos(a)-ny*np.sin(a);N[q,1]=nx*np.sin(a)+ny*np.cos(a)
    N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9;top=np.argsort(-W,1)[:,:4];w4=np.take_along_axis(W,top,1);lost=1-w4.sum(1);w4/=w4.sum(1,keepdims=True);top[w4==0]=0
    for n,v,t in (('positions',P,'<f4'),('normals',N,'<f4'),('uvs',uv,'<f4'),('joints',top,'<u2'),('weights',w4,'<f4'),('indices',I.ravel(),'<u4')):v.astype(t).tofile(out/(n+'.bin'))
    (out/'meta.json').write_text(json.dumps(dict(source=Path(path).name,sourceSha256=hashlib.sha256(Path(path).read_bytes()).hexdigest(),vertices=len(P),triangles=len(I),trianglesBefore=tri,weightDroppedMean=float(lost.mean()),weightDroppedMax=float(lost.max()),tool='scripts/assets/meshy-animated/rig-tpose-character.py (new skeleton, original triangles)')))
    # skeleton + material
    data=bytearray();views=[];images=[];textures=[]
    def put(b):
        while len(data)%4:data.append(0)
        views.append(dict(buffer=0,byteOffset=len(data),byteLength=len(b)));data.extend(b);return len(views)-1
    def texture(t,size,quality):
        b=io.BytesIO();image(t).resize((size,size),Image.LANCZOS).save(b,'JPEG',quality=quality,subsampling=0 if quality>90 else 2);images.append(dict(bufferView=put(b.getvalue()),mimeType='image/jpeg'));textures.append(dict(source=len(images)-1,sampler=0));return dict(index=len(textures)-1)
    m=j['materials'][0];pbr=dict(m['pbrMetallicRoughness']);pbr['baseColorTexture']=texture(pbr['baseColorTexture'],2048,88);mat=dict(name=key,doubleSided=m.get('doubleSided',True))
    if 'metallicRoughnessTexture' in pbr:pbr['metallicRoughnessTexture']=texture(pbr['metallicRoughnessTexture'],1024,85)
    if 'normalTexture' in m:mat['normalTexture']=texture(m['normalTexture'],1024,92)
    mat['pbrMetallicRoughness']=pbr;ibm=[]
    for n in NAMES:e=np.eye(4);e[3,:3]=-J[n];ibm.append(e.reshape(16))
    v=put(np.array(ibm).astype('<f4').tobytes());nodes=[dict(name=n,translation=(J[n]-(J[PARENT[n]] if PARENT[n] else 0)).tolist()) for n in NAMES]
    for n in NAMES:
        c=[AT[x] for x in NAMES if PARENT[x]==n]
        if c:nodes[AT[n]]['children']=c
    nodes.append(dict(name=key,mesh=0,skin=0))
    doc=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0,len(nodes)-1])],nodes=nodes,meshes=[dict(name=key,primitives=[])],skins=[dict(joints=list(range(len(NAMES))),inverseBindMatrices=0,skeleton=0)],materials=[mat],textures=textures,samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497)],images=images,accessors=[dict(bufferView=v,componentType=5126,count=len(NAMES),type='MAT4')],bufferViews=views,buffers=[dict(byteLength=len(data))])
    while len(data)%4:data.append(0)
    doc['buffers'][0]['byteLength']=len(data);t=json.dumps(doc).encode();t+=b' '*(-len(t)%4);(out/'rigged.glb').write_bytes(struct.pack('<4sII',b'glTF',2,28+len(t)+len(data))+struct.pack('<I4s',len(t),b'JSON')+t+struct.pack('<I4s',len(data),b'BIN\0')+bytes(data))
    print(key,{n:J[n].round(2).tolist() for n in ('LeftArm','LeftForeArm','LeftHand','LeftUpLeg','LeftLeg','LeftFoot')})

if __name__=='__main__':main(*sys.argv[1:3])
