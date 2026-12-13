"""MESHY.AN.01 — decimate the mesh of a rigged Meshy character, in the file's own space.

    python3 scripts/assets/meshy-animated/decimate-rigged-character.py <master_rigged.glb> <out_dir> <target_triangles>

Needs Blender's Python module (pip install bpy). The master GLB is only read. The mesh is rebuilt in Blender
from the raw glTF arrays (no importer, no armature), so positions stay in the space of the master's inverse
bind matrices. Duplicate vertices are welded, the mesh is collapsed to the target triangle count, UVs and skin
weights are interpolated by Blender, and weights are limited to the four strongest joints (normalised).
Outputs little-endian arrays and meta.json for build-animated-character.mjs. Textures are not touched here.
"""
import sys,json,os,struct
import numpy as np
import bpy
src,out,target=sys.argv[1],sys.argv[2],int(sys.argv[3])
os.makedirs(out,exist_ok=True)
raw=open(src,'rb').read();n=struct.unpack('<I',raw[12:16])[0];doc=json.loads(raw[20:20+n]);bin_=raw[20+n+8:]
CT={5126:('f4',4),5123:('u2',2),5125:('u4',4),5121:('u1',1)};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16};NORM={5121:255.0,5123:65535.0}
def acc(i):
    a=doc['accessors'][i];bv=doc['bufferViews'][a['bufferView']];t,sz=CT[a['componentType']];c=NC[a['type']]
    o=bv.get('byteOffset',0)+a.get('byteOffset',0);st=bv.get('byteStride') or sz*c
    b=np.frombuffer(bin_,dtype=np.uint8,count=st*(a['count']-1)+sz*c,offset=o)
    v=b[(np.arange(a['count'])[:,None]*st+np.arange(sz*c)[None,:])].copy().view('<'+t).reshape(a['count'],c)
    return v.astype(np.float64)/NORM[a['componentType']] if a.get('normalized') else v
skinned=[nd for nd in doc['nodes'] if 'skin' in nd];assert len(skinned)==1 and len(doc['meshes'][skinned[0]['mesh']]['primitives'])==1
prim=doc['meshes'][skinned[0]['mesh']]['primitives'][0];A=prim['attributes']
P=acc(A['POSITION']).astype(np.float64);UV=acc(A['TEXCOORD_0']).astype(np.float64);I=acc(prim['indices']).ravel().astype(np.int64).reshape(-1,3)
sets=sorted(int(k.split('_')[1]) for k in A if k.startswith('JOINTS_'))
J=np.concatenate([acc(A['JOINTS_%d'%s]).astype(np.int64) for s in sets],1);W=np.concatenate([acc(A['WEIGHTS_%d'%s]).astype(np.float64) for s in sets],1)
W=W/W.sum(1,keepdims=True)
joints=len(doc['skins'][0]['joints'])
bpy.ops.wm.read_factory_settings(use_empty=True)
me=bpy.data.meshes.new('mesh');me.from_pydata(P.tolist(),[],I.tolist());me.update()
uvl=me.uv_layers.new(name='UVMap');lv=np.zeros(len(me.loops),dtype=np.int32);me.loops.foreach_get('vertex_index',lv);uvl.data.foreach_set('uv',UV[lv].astype(np.float32).ravel())
ob=bpy.data.objects.new('mesh',me);bpy.context.scene.collection.objects.link(ob)
groups=[ob.vertex_groups.new(name=str(j)) for j in range(joints)]
for j in range(joints):
    rows,cols=np.nonzero((J==j)&(W>0))
    if not len(rows):continue
    w=np.zeros(len(P));np.add.at(w,rows,W[rows,cols])
    idx=np.nonzero(w)[0];q=np.round(w[idx],4)
    for value in np.unique(q):
        if value>0:groups[j].add(idx[q==value].tolist(),float(value),'REPLACE')
bpy.context.view_layer.objects.active=ob;ob.select_set(True)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=1e-5);bpy.ops.object.mode_set(mode='OBJECT')
me=ob.data;welded=len(me.vertices);before=len(I)
mod=ob.modifiers.new('Decimate','DECIMATE');mod.decimate_type='COLLAPSE';mod.ratio=target/before;mod.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier='Decimate')
me=ob.data
for p in me.polygons:p.use_smooth=True
me.update();me.calc_loop_triangles()
lt=np.zeros(len(me.loop_triangles)*3,dtype=np.int32);me.loop_triangles.foreach_get('loops',lt)
lv=np.zeros(len(me.loops),dtype=np.int32);me.loops.foreach_get('vertex_index',lv)
co=np.zeros(len(me.vertices)*3,dtype=np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3)
vn=np.zeros(len(me.vertices)*3,dtype=np.float32);me.vertex_normals.foreach_get('vector',vn);vn=vn.reshape(-1,3)
uv=np.zeros(len(me.loops)*2,dtype=np.float32);me.uv_layers.active.data.foreach_get('uv',uv);uv=uv.reshape(-1,2)
vid=lv[lt];U=uv[lt]
key=np.concatenate([vid[:,None].astype(np.float64),np.round(U,6)],1)
_,first,inverse=np.unique(key,axis=0,return_index=True,return_inverse=True);inverse=inverse.ravel()
vid,U=vid[first],U[first]
J4=np.zeros((len(me.vertices),4),dtype=np.int32);W4=np.zeros((len(me.vertices),4),dtype=np.float32);maxinfl=0;lost=[]
for v in me.vertices:
    gs=sorted(((g.weight,int(ob.vertex_groups[g.group].name)) for g in v.groups if g.weight>0),reverse=True);maxinfl=max(maxinfl,len(gs))
    assert gs,'vertex without weight %d'%v.index
    tot=sum(w for w,_ in gs);lost.append(1-sum(w for w,_ in gs[:4])/tot)
    for k,(w,g) in enumerate(gs[:4]):J4[v.index,k]=g;W4[v.index,k]=w
    W4[v.index]/=W4[v.index].sum()
N=vn[vid];N=N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
meta={'source':os.path.basename(src),'trianglesBefore':int(before),'verticesBefore':int(len(P)),'weldedVertices':int(welded),'triangles':int(len(inverse)//3),'vertices':int(len(vid)),'meshVertices':int(len(me.vertices)),
 'influenceSetsBefore':len(sets),'maxInfluencesAfterDecimation':int(maxinfl),'weightDroppedMean':float(np.mean(lost)),'weightDroppedMax':float(np.max(lost)),
 'boundsBefore':[P.min(0).tolist(),P.max(0).tolist()],'bounds':[co.min(0).tolist(),co.max(0).tolist()],'blender':bpy.app.version_string,'ratio':target/before}
co[vid].astype('<f4').tofile(out+'/positions.bin');N.astype('<f4').tofile(out+'/normals.bin');U.astype('<f4').tofile(out+'/uvs.bin');J4[vid].astype('<u2').tofile(out+'/joints.bin');W4[vid].astype('<f4').tofile(out+'/weights.bin');inverse.astype('<u4').tofile(out+'/indices.bin')
json.dump(meta,open(out+'/meta.json','w'),indent=1);print(json.dumps(meta))
