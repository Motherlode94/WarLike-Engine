"""Upgrade one generated AN.02 GLB in place. Input geometry is already in a half-grip T pose."""
import json
import struct
import sys
from pathlib import Path
import numpy as np


def articulate(path):
    raw = path.read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20+size])
    data = bytearray(raw[28+size:])
    nodes, skin = doc['nodes'], doc['skins'][0]
    if len(skin['joints']) != 22:
        raise ValueError('Expected an AN.02 soldier with 22 joints')
    names = {nodes[i]['name']: i for i in skin['joints']}

    def array(index):
        a = doc['accessors'][index]
        view = doc['bufferViews'][a['bufferView']]
        cols = dict(MAT4=16, VEC4=4, VEC3=3, SCALAR=1)[a['type']]
        assert 'byteStride' not in view and a['componentType'] in (5121, 5126)
        start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.frombuffer(data, 'u1' if a['componentType']==5121 else '<f4',
                             a['count']*cols, start).reshape(-1,cols).copy()

    def put(values, kind, index=None):
        values = np.asarray(values, dtype='<f4')
        view = len(doc['bufferViews'])
        doc['bufferViews'].append(dict(buffer=0, byteOffset=len(data), byteLength=values.nbytes))
        data.extend(values.tobytes())
        a = dict(bufferView=view, componentType=5126, count=len(values), type=kind)
        if kind == 'SCALAR':
            a.update(min=[float(values.min())], max=[float(values.max())])
        if index is None:
            index = len(doc['accessors'])
            doc['accessors'].append(a)
        else:
            doc['accessors'][index] = a
        return index

    attr = doc['meshes'][0]['primitives'][0]['attributes']
    P,J,W = (array(attr[k]) for k in ('POSITION','JOINTS_0','WEIGHTS_0'))
    inv = list(array(skin['inverseBindMatrices']))
    assert np.allclose(np.array(inv)[:,:12], np.eye(4).ravel()[:12])
    fingers = []
    for side, sign in [('Left',1),('Right',-1)]:
        hand = names[side+'Hand']
        wrist = -inv[hand][12:15]
        # Fit the fan of knuckles to each glove. The thumb lies on the +Z side.
        rows = np.flatnonzero(((J==hand)&(W>.4)).any(axis=1))
        points = P[rows]
        X,Y,Z = points.T
        low, high = np.quantile(X*sign,[.02,.99])
        depth = np.quantile(Z,[.03,.97])
        u = (X*sign-low)/(high-low)
        v = (Z-depth[0])/(depth[1]-depth[0])
        coeff = np.zeros((len(rows),15))
        for digit, name in enumerate(['Thumb','Index','Middle','Ring','Little']):
            axis = [.91,.70,.48,.27,.07][digit]
            start, end = (.22,.73) if digit==0 else (.43, .91 if digit==4 else .99)
            parent, origin = hand, wrist
            for k in range(3):
                t = start+(end-start)*k/3
                dist = ((u-t)/.10)**2+((v-axis)/.12)**2
                center = np.median(points[np.argsort(dist)[:9]],axis=0)
                center[0] = sign*(low+t*(high-low))
                center[2] = depth[0]+axis*(depth[1]-depth[0])
                node = len(nodes)
                nodes.append(dict(name=side+'Hand'+name+str(k+1),translation=(center-origin).tolist()))
                nodes[parent].setdefault('children',[]).append(node)
                parent,origin = node,center
                bind = np.eye(4).ravel()
                bind[12:15] = -center
                inv.append(bind)
                skin['joints'].append(node)
                fingers.append((node,sign,digit,k))
                # Blend between adjacent phalanges instead of splitting the glove mesh.
                d = np.clip((u-start)*3/(end-start)-.43,0,2)
                coeff[:,3*digit+k] = np.exp(-.5*((v-axis)/.10)**2)*np.maximum(0,1-abs(d-k))*np.clip((u-start+.10)/.18,0,1)
        for i, weights in zip(rows,coeff):
            if weights.sum()<1e-4:
                continue
            old = np.bincount(J[i],weights=W[i],minlength=52)
            share = old[hand]*min(1.,weights.sum())
            old[hand]-=share
            old[len(inv)-15:len(inv)] = weights*share/weights.sum()
            top = np.argsort(-old)[:4]
            J[i],W[i] = top,old[top]/old[top].sum()
        # The PMC boots end behind the original toe pivots. Fit to the actual sole.
        foot,toe = names[side+'Foot'],names[side+'ToeBase']
        if not W[J==toe].any():
            rows,slots = np.where((J==foot)&(W>.5))
            z = P[rows,2]
            pivot,tip = np.quantile(z,[.63,.98])
            offset = pivot+inv[toe][14]
            nodes[toe]['translation'][2] += float(offset)
            inv[toe][14] = -pivot
            for i,k,t in zip(rows,slots,np.clip((z-pivot)/(tip-pivot),0,1)):
                if t<=0:
                    continue
                spare = W[i].argmin()
                W[i,spare] = W[i,k]*t
                J[i,spare] = toe
                W[i,k] *= 1-t
                W[i] /= W[i].sum()

    assert np.allclose(W.sum(1),1) and len(np.unique(J[W>0]))==52
    for key, values in [('JOINTS_0',J),('WEIGHTS_0',W)]:
        a = doc['accessors'][attr[key]]
        start = doc['bufferViews'][a['bufferView']]['byteOffset']+a.get('byteOffset',0)
        data[start:start+values.nbytes] = values.tobytes()
    put(inv,'MAT4',skin['inverseBindMatrices'])

    clips = {c['name']:c for c in doc['animations']}
    def track(clip,node,prop,times,values):
        clip['channels'].append(dict(sampler=len(clip['samplers']),target=dict(node=node,path=prop)))
        clip['samplers'].append(dict(input=times,output=put(values,'VEC4' if prop=='rotation' else 'VEC3'),interpolation='LINEAR'))

    # Keep Jump untouched for manual playback. In the graph physics supplies elevation.
    for name,start,end in [('Jump_Air',.27,.79),('Land',.81,1.10)]:
        clip = dict(name=name,channels=[],samplers=[])
        doc['animations'].append(clip)
        for c in clips['Jump']['channels']:
            s = clips['Jump']['samplers'][c['sampler']]
            t = array(s['input']).ravel()
            sel = (t>=start-1e-5)&(t<=end+1e-5)
            v = array(s['output'])[sel]
            if c['target']['path']=='translation':
                if name=='Jump_Air':
                    v[:,1] = -inv[0][13]
                else:
                    v[:,1] = np.minimum(v[:,1],-inv[0][13])
            track(clip,c['target']['node'],c['target']['path'],put(t[sel]-t[sel][0],'SCALAR'),v)

    # Sprint legs and rifle upper body. Both cycles use the same normalized phase.
    armed = dict(name='Sprint_Rifle',channels=[],samplers=[])
    doc['animations'].append(armed)
    for c in clips['Sprint']['channels']:
        node = c['target']['node']
        src = clips['Run_Rifle'] if node in range(1,10) or node in range(14,18) else clips['Sprint']
        ref = next(x for x in src['channels'] if x['target']==c['target'])
        s = src['samplers'][ref['sampler']]
        times = array(s['input'])
        track(armed,node,c['target']['path'],put(times*.56/times[-1],'SCALAR'),array(s['output']))

    for clip in doc['animations']:
        duration = max(array(s['input'])[-1,0] for s in clip['samplers'])
        times = put([0,duration*.5,duration],'SCALAR')
        closed = clip['name'].endswith('_Rifle') or clip['name'] in ('Aim','Attack','Carry')
        for node,sign,digit,k in fingers:
            angle = (-1 if closed else 1)*sign*[5,7,4][k]*(.55 if digit==0 else 1)
            if closed and digit==1 and sign==-1:
                angle = 2
            mid = -angle if clip['name']=='Interact' else angle*.85
            h = np.radians([angle,mid,angle])/2
            values = np.zeros((3,4))
            values[:,1 if digit==0 else 2] = np.sin(h)
            values[:,3] = np.cos(h)
            track(clip,node,'rotation',times,values)

    doc['asset']['extras']['warlikeAnimation']['clips'] = [clip['name'] for clip in doc['animations']]
    doc['buffers'][0]['byteLength'] = len(data)
    header = json.dumps(doc,separators=(',',':')).encode()
    header += b' '*(-len(header)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(data),len(header),b'JSON')+
                     header+struct.pack('<I4s',len(data),b'BIN\0')+data)


if __name__=='__main__':
    for filename in sys.argv[1:]:
        articulate(Path(filename))
