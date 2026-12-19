"""glTF skin fix for Aida's arm/dress contact "wings". Pure numpy, no Blender.

Image-to-3D fused Aida's sleeves to the dress sides from the cuff (y~0.41) up to the armpit (y~0.55). Unlike
Gulnaz (a small cuff patch, see gltf_contact_fix.py) the whole inner wall of each sleeve tube was heat-weighted
to Spine1, so raising the arms left that wall on the dress and stretched ~160 triangles into dark wing-like
sheets (up to 0.36 m). This script:
  1. own split: solves a harmonic field on the welded mesh graph inside the contact band (1 on the sleeve,
     0 on the torso, free in between). Body-weighted verts that land on the sleeve side (the sleeve's inner
     wall) are relabelled as sleeve; arm-weighted verts are never moved to the body.
  2. gives each relabelled vert the arm-chain weights (Arm/ForeArm/Hand only) of its 6 nearest original
     sleeve verts, inverse-distance mixed, so the inner wall rides with the outer sleeve and the tube closes.
  3. any triangle still joining sleeve and dress below YPIT is collapsed to a degenerate one (with the split
     above there are none for Aida, so no holes are cut).
  4. armpit blend: around the remaining sleeve/dress joint (at and above YPIT, the armpit) the full weight
     vectors are diffused over RINGS rings for ITER relaxed Jacobi steps, so the armpit fold stretches over
     several triangles instead of tearing or creasing one strip.
Only WEIGHTS_0/JOINTS_0 of touched verts (and, if step 3 fires, index triples) change. JSON, positions,
normals, UVs, textures, bone names and all animations stay byte-identical; nothing above y=0.67 (face) or
inside |x|<0.06 is touched.
usage: python3 gltf_contact_fix_aida.py in.glb out.glb [ypit=0.50] [rings=4] [iters=80]"""
import json, struct, sys, numpy as np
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

src,dst=sys.argv[1],sys.argv[2]
YPIT=float(sys.argv[3]) if len(sys.argv)>3 else 0.50   # armpit: joint kept and blended at/above, split below
RINGS=int(sys.argv[4]) if len(sys.argv)>4 else 4
ITER=int(sys.argv[5]) if len(sys.argv)>5 else 80
Y0,Y1=0.33,0.62        # contact band (rest pose, metres; feet at 0, head top at 1)
XIN,XARM=0.088,0.137   # |x| inside which a vert is surely torso / outside which an arm-weighted one is surely sleeve
YREL=0.56              # relabel sleeve-wall verts only below this (the shoulder above keeps its own blend)

js,bn=load(src); pr=js['meshes'][0]['primitives'][0]; A=pr['attributes']
P=acc(js,bn,A['POSITION'])[0].astype(float); J,jo,jst=acc(js,bn,A['JOINTS_0']); W,wo,wst=acc(js,bn,A['WEIGHTS_0']); I,io,ist=acc(js,bn,pr['indices'])
assert not jst and not wst and not ist
J=J.astype(int); I=I.reshape(-1,3).astype(np.int64); I0=I.copy()
sk=js['skins'][0]; names=[js['nodes'][j]['name'].split(':')[1] for j in sk['joints']]; ni={n:i for i,n in enumerate(names)}
NB=len(names)
D=np.zeros((len(P),NB)); np.add.at(D,(np.arange(len(P))[:,None].repeat(4,1),J),W); D0=D.copy()
# weld coincident verts (UV seams) so labels and weights stay identical across seams
_,wid=np.unique(np.round(P,5),axis=0,return_inverse=True); wid=wid.ravel(); nw=wid.max()+1
WP=np.zeros((nw,3)); WP[wid]=P
e=wid[np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]])]; e=np.unique(np.sort(e,1),axis=0); e=e[e[:,0]!=e[:,1]]
deg=np.bincount(e.ravel(),minlength=nw).astype(float)
DW=np.zeros((nw,NB)); DW[wid]=D
stats={}
for s,sg in (('Left',1),('Right',-1)):
    arm=[ni[s+k] for k in ('Arm','ForeArm','Hand')]
    aw=DW[:,arm].sum(1); sx=WP[:,0]*sg; y=WP[:,1]
    reg=(sx>0.06)&(y>Y0)&(y<Y1)
    # 1) harmonic split
    fixed=~reg|((aw>0.5)&(sx>XARM))|(sx<XIN); fr=~fixed
    h=np.where(aw>0.5,1.0,0.0)
    for it in range(6000):
        nb=np.zeros(nw); np.add.at(nb,e[:,0],h[e[:,1]]); np.add.at(nb,e[:,1],h[e[:,0]])
        hn=np.where(fr,nb/np.maximum(deg,1),h)
        if np.abs(hn-h).max()<1e-7: h=hn; break
        h=hn
    newarm=reg&(aw<0.5)&(h>0.5)&(y<YREL)
    # 2) sleeve weights for the relabelled verts
    srcv=np.where(reg&(aw>0.5)&(y<YREL+0.02))[0]
    for v in np.where(newarm)[0]:
        d=np.linalg.norm(WP[srcv]-WP[v],axis=1); k=np.argsort(d)[:6]; ww=1/(d[k]+2e-3)
        row=(DW[srcv[k]]*ww[:,None]).sum(0); keep=np.zeros(NB); keep[arm]=row[arm]
        if keep.sum()<1e-6: keep[ni[s+'Arm']]=1
        DW[v]=keep/keep.sum()
    lab=(aw>0.5)|newarm
    # 3) contact triangles still joining sleeve and dress below the armpit -> degenerate
    L=lab[wid][I]; c=P[I].mean(1)
    mixed=(L.any(1)&~L.all(1))&(c[:,0]*sg>0.06)&(c[:,1]>Y0)&(c[:,1]<YPIT)
    I[mixed]=I[mixed][:,:1]
    # 4) armpit blend around the joint that stays
    m=(lab[e[:,0]]!=lab[e[:,1]])&(WP[e,0].mean(1)*sg>0.06)&(WP[e,1].mean(1)>=YPIT-0.005)&(WP[e,1].mean(1)<YREL)
    zone=np.zeros(nw,bool); zone[e[m].ravel()]=True
    for _ in range(RINGS):
        z2=zone.copy(); z2[e[zone[e[:,0]],1]]=True; z2[e[zone[e[:,1]],0]]=True; zone=z2
    zone&=(sx>0.06)&(y>=YPIT-0.02)
    for _ in range(ITER):
        nb=np.zeros((nw,NB)); np.add.at(nb,e[:,0],DW[e[:,1]]); np.add.at(nb,e[:,1],DW[e[:,0]])
        DW[zone]=0.5*DW[zone]+0.5*nb[zone]/np.maximum(deg[zone],1)[:,None]
    stats[s]={'harmonic_iters':it,'sleeve_wall_verts_relabelled':int(newarm.sum()),
              'contact_tris_degenerated':int(mixed.sum()),'armpit_blend_verts':int(zone.sum())}
D=DW[wid]
# back to top-4 sparse, only for verts that changed
chg=np.where(np.abs(D-D0).max(1)>1e-6)[0]
o=np.argsort(-D[chg],1)[:,:4]; Wn=np.take_along_axis(D[chg],o,1); Wn/=Wn.sum(1,keepdims=True)
J2=J.copy(); W2=W.copy(); J2[chg]=np.where(Wn>0,o,0); W2[chg]=Wn.astype(np.float32)
print('verts reweighted',len(chg),'tris degenerated',int((I!=I0).any(1).sum()),stats)
jt=CT[js['accessors'][A['JOINTS_0']]['componentType']]
bn[jo:jo+J2.size*np.dtype(jt).itemsize]=J2.astype(jt).tobytes()
bn[wo:wo+W2.nbytes]=W2.astype(np.float32).tobytes()
it_=CT[js['accessors'][pr['indices']]['componentType']]
bn[io:io+I.size*np.dtype(it_).itemsize]=I.astype(it_).tobytes()
save(dst,js,bn)
