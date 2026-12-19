"""glTF skin fix for Zaid's arm/vest contact ("arms still connected to the clothes"). Pure numpy + Pillow, no Blender.

Same class of bug as Aida (gltf_contact_fix_aida.py): image-to-3D fused each sleeve's inner wall to the torso side
under the armpit (y~0.46-0.60), and heat weights put the red vest panels next to it on LeftArm/RightArm (~0.2-0.9).
The first fix (gltf_contact_fix.py --vest, 4050166) blended the vest band harmonically, which kept every triangle
under 10 cm of stretch but let a smooth red vest sheet ride up the raised arm, so the vest still read as glued to
the arms. Here the shared wall is the only side wall the torso has (a split + collapse, Aida's step 3, opens
see-through holes in his side: checked with a one-sided render), so the fix is weights only:
  1. vest = verts red in the base-color texture (strict red, plus any vert with R-(G+B)/2 > SAT and G~B, i.e. the
     shaded/trim vest tones), cleaned by 2 majority passes on the position-welded mesh graph. Inside the contact band
     (|x|>0.04, Y0<y<Y1) every vest vert (except hand/forearm skin) follows the torso only: arm-chain share 0.
  2. sleeve verts (arm-weighted, not vest) more than K rings from the vest follow the arm chain only (share 1); hand
     verts are pinned to their original weights.
  3. the white kameez in between (sleeve inner wall + side wall, K rings) gets a harmonic arm share between 0 and 1,
     solved on the welded graph, so the armpit stretch spreads over ~K triangles of white fabric instead of a vest flap.
     Each vert's weights are a*(its arm-chain weights, normalised) + (1-a)*(its body weights, normalised).
Only WEIGHTS_0/JOINTS_0 change (top-4, renormalised); JSON, indices, positions, normals, UVs, textures (face incl.),
bone names and all 30 clips stay byte-identical. Nothing outside 0.39<y<0.60 is touched (face is above y=0.67).
Input is the heat-weighted rig before the vest fix: git show 4050166^:art3d/models/zaid-rigged.glb
usage: python3 gltf_contact_fix_zaid.py in.glb out.glb   (env overrides: Y0=0.36 Y1=0.60 K=9 SAT=28)"""
import io, json, os, struct, sys, numpy as np
from PIL import Image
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
    assert not st or st==dt.itemsize*n
    return np.frombuffer(bn,dt,count=a['count']*n,offset=o).reshape(a['count'],n).copy(),o
def save(p,js,bn):
    j=json.dumps(js,separators=(',',':')).encode(); j+=b' '*((4-len(j)%4)%4)
    bn=bytes(bn); bn+=b'\0'*((4-len(bn)%4)%4)
    out=struct.pack('<III',0x46546C67,2,12+8+len(j)+8+len(bn))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(bn),0x004E4942)+bn
    open(p,'wb').write(out)

Y0=float(os.environ.get('Y0',0.36)); Y1=float(os.environ.get('Y1',0.60)); K=int(os.environ.get('K',9)); SAT=float(os.environ.get('SAT',28))
js,bn=load(sys.argv[1]); pr=js['meshes'][0]['primitives'][0]; A=pr['attributes']
P=acc(js,bn,A['POSITION'])[0].astype(float); UV=acc(js,bn,A['TEXCOORD_0'])[0]
J,jo=acc(js,bn,A['JOINTS_0']); W,wo=acc(js,bn,A['WEIGHTS_0']); I=acc(js,bn,pr['indices'])[0].reshape(-1,3).astype(np.int64)
J=J.astype(int); sk=js['skins'][0]; names=[js['nodes'][j]['name'].split(':')[1] for j in sk['joints']]; ni={n:i for i,n in enumerate(names)}; NB=len(names)
D=np.zeros((len(P),NB)); np.add.at(D,(np.arange(len(P))[:,None].repeat(4,1),J),W); D0=D.copy()
# base-color texture sampled at each vert's UV
m=js['materials'][pr.get('material',0)]; im=js['images'][js['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
bv=js['bufferViews'][im['bufferView']]; o=bv.get('byteOffset',0)
T=np.asarray(Image.open(io.BytesIO(bytes(bn[o:o+bv['byteLength']]))).convert('RGB')); h,w=T.shape[:2]
C=T[np.clip((UV[:,1]%1)*h,0,h-1).astype(int),np.clip((UV[:,0]%1)*w,0,w-1).astype(int)].astype(float)
sat=C[:,0]-(C[:,1]+C[:,2])/2
red=((C[:,0]>60)&(C[:,1]<40)&(C[:,2]<45)&(C[:,0]>1.8*C[:,1]+20))|((sat>SAT)&(abs(C[:,1]-C[:,2])<20))
# weld coincident verts (UV seams) so twins keep identical weights
_,wid=np.unique(np.round(P,5),axis=0,return_inverse=True); wid=wid.ravel(); nw=wid.max()+1
WP=np.zeros((nw,3)); WP[wid]=P; DW=np.zeros((nw,NB)); DW[wid]=D
R=np.zeros(nw); np.add.at(R,wid,red.astype(float)); R=R/np.bincount(wid,minlength=nw)>0.5
e=wid[np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]])]; e=np.unique(np.sort(e,1),axis=0); e=e[e[:,0]!=e[:,1]]
deg=np.bincount(e.ravel(),minlength=nw).astype(float)
for _ in range(2):
    s_=np.zeros(nw); np.add.at(s_,e[:,0],R[e[:,1]]); np.add.at(s_,e[:,1],R[e[:,0]]); f=s_/np.maximum(deg,1)
    R=np.where(f>0.6,True,np.where(f<0.4,False,R))
st={}
for s,sg in (('Left',1),('Right',-1)):
    arm=[ni[s+k] for k in ('Arm','ForeArm','Hand')]; aw=DW[:,arm].sum(1); sx=WP[:,0]*sg; y=WP[:,1]
    reg=(sx>0.04)&(y>Y0)&(y<Y1)
    fh=DW[:,[ni[s+'ForeArm'],ni[s+'Hand']]].sum(1)
    vest=reg&R&(fh<0.2)
    near=vest.copy()
    for _ in range(K):
        n2=near.copy(); n2[e[near[e[:,0]],1]]=True; n2[e[near[e[:,1]],0]]=True; near=n2
    a=aw.copy(); a[vest]=0
    fixed=~reg|vest|(~near&(aw>0.5))|(DW[:,ni[s+'Hand']]>0.3); fr=~fixed
    for it in range(3000):
        nb=np.zeros(nw); np.add.at(nb,e[:,0],a[e[:,1]]); np.add.at(nb,e[:,1],a[e[:,0]])
        an=np.where(fr,nb/np.maximum(deg,1),a)
        if np.abs(an-a).max()<1e-6: a=an; break
        a=an
    ch=reg&(np.abs(a-aw)>1e-4)
    for v in np.where(ch)[0]:
        row=DW[v]; am=row[arm].sum(); bm=1-am
        na=np.zeros(NB); nb_=row.copy(); nb_[arm]=0
        if am>1e-6: na[arm]=row[arm]/am
        else: na[ni[s+'Arm']]=1
        if bm>1e-6: nb_/=bm
        else: nb_=np.zeros(NB); nb_[ni['Spine2']]=1
        DW[v]=a[v]*na+(1-a[v])*nb_
    st[s]=dict(vest_to_torso=int(vest.sum()),blended=int(fr.sum()),reweighted=int(ch.sum()),harmonic_iters=it)
D=DW[wid]; chg=np.where(np.abs(D-D0).max(1)>1e-6)[0]
o=np.argsort(-D[chg],1)[:,:4]; Wn=np.take_along_axis(D[chg],o,1); Wn/=Wn.sum(1,keepdims=True)
J2=J.copy(); W2=W.copy(); J2[chg]=np.where(Wn>0,o,0); W2[chg]=Wn.astype(np.float32)
jt=CT[js['accessors'][A['JOINTS_0']]['componentType']]
bn[jo:jo+J2.size*np.dtype(jt).itemsize]=J2.astype(jt).tobytes(); bn[wo:wo+W2.nbytes]=W2.astype(np.float32).tobytes()
save(sys.argv[2],js,bn); print('verts reweighted',len(chg),st)
