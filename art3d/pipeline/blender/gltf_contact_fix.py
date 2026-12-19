"""glTF skin fix for arm/dress contact "strings" (Gulnaz). Pure numpy, no Blender.
Where a sleeve cuff was fused to the dress side by image-to-3D, heat weights interleave arm and Spine verts in a
tiny patch; raising the arms pulls those triangles into long thin strings. Below YCUT (under the armpit) this
splits the patch into clean weight islands (arm verts -> arm chain only, dress verts -> no arm weight, moved
weight goes to the nearest spine bone by height) and collapses the few contact triangles that join the two
islands into degenerate ones. Only WEIGHTS_0/JOINTS_0 of the touched verts and those index triples change; the
JSON, positions, normals, UVs, textures, skeleton and animations stay byte-identical.
usage: python3 gltf_contact_fix.py in.glb out.glb [ycut=0.45]

--vest mode (Zaid): python3 gltf_contact_fix.py in.glb out.glb --vest [y0=0.40] [y1=0.58] [rings=3]
Here the vest side panels under the armpit are one fused surface with the sleeves, and heat weights interleave
LeftArm/RightArm (~0.65) with Spine (0) verts on the vest, so raising the arms stretches the vest flaps. A split
plus collapse would open holes, so instead, between y0 and y1 on each side: vest verts (red in the base-color
texture) more than `rings` edges from the sleeve follow the torso only (arm weight 0), sleeve verts (not red, arm
weight > 0.95) follow the arm chain only, and the arm share of the band in between is solved as a harmonic
(Laplacian) blend so it ramps over several edges instead of jumping. No triangles are removed; only
WEIGHTS_0/JOINTS_0 change, and the JSON, indices, positions, normals, UVs, textures, skeleton and animations stay
byte-identical. Needs Pillow to read the texture."""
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
src,dst=sys.argv[1],sys.argv[2]; VEST='--vest' in sys.argv; args=[a for a in sys.argv[3:] if a!='--vest']
YCUT=float(args[0]) if args and not VEST else 0.45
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
def vest_fix(D):
    import io
    from PIL import Image
    Y0,Y1,K=(float(args[0]) if len(args)>0 else 0.40),(float(args[1]) if len(args)>1 else 0.58),(int(args[2]) if len(args)>2 else 3)
    UV=acc(js,bn,A['TEXCOORD_0'])[0]; m=js['materials'][pr.get('material',0)]
    im=js['images'][js['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; bv=js['bufferViews'][im['bufferView']]
    T=np.asarray(Image.open(io.BytesIO(bytes(bn[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]))).convert('RGB')); h,w=T.shape[:2]
    C=T[np.clip((UV[:,1]%1)*h,0,h-1).astype(int),np.clip((UV[:,0]%1)*w,0,w-1).astype(int)].astype(int)
    redv=(C[:,0]>60)&(C[:,1]<40)&(C[:,2]<45)&(C[:,0]>1.8*C[:,1]+20)
    # work on position-welded nodes: UV seams duplicate verts, and seam twins must keep identical weights (no cracks)
    _,wid=np.unique(np.round(P/1e-5).astype(np.int64),axis=0,return_inverse=True); wid=wid.ravel(); nV=wid.max()+1
    red=np.bincount(wid,weights=redv,minlength=nV)/np.bincount(wid,minlength=nV)>=0.5
    Pn=np.zeros((nV,3)); Pn[wid]=P
    E=wid[np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]])]; E=E[E[:,0]!=E[:,1]]; E=np.unique(np.concatenate([E,E[:,::-1]]),axis=0)
    deg=np.bincount(E[:,0],minlength=nV).astype(float)
    for s,sg in (('Left',1),('Right',-1)):
        arm=[ni[s+k] for k in ('Arm','ForeArm','Hand')]; a0=np.zeros(nV); a0[wid]=D[:,arm].sum(1)
        reg=(Pn[:,0]*sg>0.05)&(Pn[:,1]>Y0)&(Pn[:,1]<Y1)
        near=~red&(a0>0.5)
        for _ in range(K): d=near.copy(); d[E[near[E[:,0]],1]]=True; near=d
        fix0=reg&red&~near; fix1=reg&~red&(a0>0.95); free=reg&~fix0&~fix1
        a=a0.copy(); a[fix0]=0; a[fix1]=1
        for _ in range(200): a[free]=(np.bincount(E[:,0],weights=a[E[:,1]],minlength=nV)/np.maximum(deg,1))[free]
        for v in np.where(reg[wid])[0]:
            row=D[v]; am=row[arm].sum(); na=np.zeros_like(row); nb=row.copy(); nb[arm]=0
            if am>1e-6: na[arm]=row[arm]/am
            else: na[ni[s+'Arm']]=1
            if 1-am>1e-6: nb/=1-am
            else: nb=np.zeros_like(row); nb[SPINE[int(np.argmin(abs(jp[SPINE,1]-P[v,1])))]]=1
            D[v]=a[wid[v]]*na+(1-a[wid[v]])*nb
        print(s,'vest->torso',int(fix0.sum()),'sleeve->arm',int(fix1.sum()),'blended',int(free.sum()))
    return D
if VEST: D=vest_fix(D)
for s,sg in (() if VEST else (('Left',1),('Right',-1))):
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
