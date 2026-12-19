"""glTF skin fix for arm/dress contact "strings" (Gulnaz). Pure numpy, no Blender.
Where a sleeve cuff was fused to the dress side by image-to-3D, heat weights interleave arm and Spine verts in a
tiny patch; raising the arms pulls those triangles into long thin strings. Below YCUT (under the armpit) this
splits the patch into clean weight islands (arm verts -> arm chain only, dress verts -> no arm weight, moved
weight goes to the nearest spine bone by height) and collapses the few contact triangles that join the two
islands into degenerate ones. Only WEIGHTS_0/JOINTS_0 of the touched verts and those index triples change; the
JSON, positions, normals, UVs, textures, skeleton and animations stay byte-identical.
usage: python3 gltf_contact_fix.py in.glb out.glb [ycut=0.45]"""
import json, struct, numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(p):
    b=open(p,'rb').read(); assert b[:4]==b'glTF'
    off=12; js=None; bin_=None
    while off<len(b):
        L,T=struct.unpack_from('<II',b,off); c=b[off+8:off+8+L]
        if T==0x4E4F534A: js=json.loads(c)
        else: bin_=bytearray(c)
        off+=8+L
    return js,bin_
def acc(js,bn,i):
    a=js['accessors'][i]; bv=js['bufferViews'][a['bufferView']]
    dt=np.dtype(CT[a['componentType']]); n=NC[a['type']]
    o=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride',0)
    if st and st!=dt.itemsize*n:
        raw=np.frombuffer(bn,np.uint8,count=st*(a['count']-1)+dt.itemsize*n,offset=o)
        arr=np.lib.stride_tricks.as_strided(raw,(a['count'],dt.itemsize*n),(st,1)).copy().view(dt).reshape(a['count'],n)
    else:
        arr=np.frombuffer(bn,dt,count=a['count']*n,offset=o).reshape(a['count'],n).copy()
    return arr,o,st
def save(p,js,bn):
    j=json.dumps(js,separators=(',',':')).encode(); j+=b' '*((4-len(j)%4)%4)
    bn=bytes(bn); bn+=b'\0'*((4-len(bn)%4)%4)
    out=struct.pack('<III',0x46546C67,2,12+8+len(j)+8+len(bn))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(bn),0x004E4942)+bn
    open(p,'wb').write(out)
import sys
src,dst=sys.argv[1],sys.argv[2]; YCUT=float(sys.argv[3]) if len(sys.argv)>3 else 0.45
js,bn=load(src); pr=js['meshes'][0]['primitives'][0]; A=pr['attributes']
P=acc(js,bn,A['POSITION'])[0]; J,jo,jst=acc(js,bn,A['JOINTS_0']); W,wo,wst=acc(js,bn,A['WEIGHTS_0']); I,io,ist=acc(js,bn,pr['indices'])
assert not jst and not wst and not ist
J=J.astype(int); I=I.reshape(-1,3).astype(np.int64); W=W.copy()
sk=js['skins'][0]; names=[js['nodes'][j]['name'].split(':')[1] for j in sk['joints']]; ni={n:i for i,n in enumerate(names)}
IB=acc(js,bn,sk['inverseBindMatrices'])[0].reshape(-1,4,4); jp=np.array([np.linalg.inv(m.T)[:3,3] for m in IB])
SPINE=[ni[k] for k in ('Hips','Spine','Spine1','Spine2')]
def dense(J,W):
    D=np.zeros((len(J),len(names))); np.add.at(D,(np.arange(len(J))[:,None].repeat(4,1),J),W); return D
D=dense(J,W)
ndeg=0; nw=0
for s,sg in (('Left',1),('Right',-1)):
    arm=[ni[s+k] for k in ('Arm','ForeArm','Hand')]
    aw=D[:,arm].sum(1)
    region=(P[:,1]<YCUT)&(P[:,0]*sg>0.08)&(P[:,1]>0.30)
    isarm=aw>0.5
    # 1) clean cross-weights inside the region: arm verts pure arm chain, body verts no arm chain
    for v in np.where(region)[0]:
        row=D[v].copy()
        if isarm[v]: keep=np.zeros_like(row); keep[arm]=row[arm]
        else:
            keep=row.copy(); moved=keep[arm].sum(); keep[arm]=0
            if moved>0:
                tgt=SPINE[int(np.argmin(abs(jp[SPINE,1]-P[v,1])))]; keep[tgt]+=moved
        keep/=keep.sum()
        if not np.allclose(keep,row,atol=1e-6): nw+=1
        D[v]=keep
    # 2) contact triangles that join the arm island to the dress -> degenerate (vertex data untouched)
    c=P[I].mean(1); lab=isarm[I]
    mixed=(lab.any(1)&~lab.all(1))&(c[:,1]<YCUT)&(c[:,0]*sg>0.08)&(c[:,1]>0.30)
    for f in np.where(mixed)[0]: I[f]=I[f,0]; ndeg+=1
    print(s,'contact tris degenerated',mixed.sum())
# back to top-4 sparse
o=np.argsort(-D,1)[:,:4]; Wn=np.take_along_axis(D,o,1); Wn/=Wn.sum(1,keepdims=True); Jn=np.where(Wn>0,o,0)
Wn=Wn.astype(np.float32)
chg0=np.where(~(np.isclose(dense(J,W),dense(Jn,Wn),atol=1e-6).all(1)))[0]
chg=chg0; Jo=J.copy(); Wo=W.copy(); Jo[chg]=Jn[chg]; Wo[chg]=Wn[chg]; Jn,Wn=Jo,Wo.astype(np.float32)
print('verts reweighted',len(chg),'tris degenerated',ndeg)
jt=CT[js['accessors'][A['JOINTS_0']]['componentType']]
bn[jo:jo+Jn.size*np.dtype(jt).itemsize]=Jn.astype(jt).tobytes()
bn[wo:wo+Wn.nbytes]=Wn.tobytes()
it=CT[js['accessors'][pr['indices']]['componentType']]
bn[io:io+I.size*np.dtype(it).itemsize]=I.astype(it).tobytes()
save(dst,js,bn)
