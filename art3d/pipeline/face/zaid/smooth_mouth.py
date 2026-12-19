"""Soften the sculpted smile crease around Zaid's mouth in the rigged GLB's rest mesh so painted expressions
(sad, surprised, laugh) aren't fought by a fixed geometric smile. Positions+normals only; UVs, skin, clips untouched.
usage: python3 smooth_mouth.py in.glb out.glb [iters=12] [lam=0.5]"""
import sys,numpy as np
sys.path.insert(0,__import__('os').path.dirname(__file__)); from glbio import *
src,dst=sys.argv[1],sys.argv[2]; IT=int(sys.argv[3]) if len(sys.argv)>3 else 12; LAM=float(sys.argv[4]) if len(sys.argv)>4 else 0.5
j,b=load(src); p=j['meshes'][0]['primitives'][0]
P,po=acc(j,b,p['attributes']['POSITION']); N,no=acc(j,b,p['attributes']['NORMAL']); I,_=acc(j,b,p['indices'])
P=P.astype(np.float64).copy(); F=I.reshape(-1,3).astype(np.int64)
# weld co-located verts (UV seams) so smoothing moves them together
key=np.round(P*1e5).astype(np.int64); _,wid,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
W=P[wid].copy(); FW=inv[F]
# mouth zone weight: ellipsoid around the mouth on the front of the face, smooth falloff
c=np.array([0.0,0.781,0.0]); r=np.array([0.075,0.045,1])
d=np.sqrt((((W-c)/r)[:,:2]**2).sum(1)); front=(W[:,2]>0.035)
w=np.clip(1.4-d,0,1)**2*front
# keep the nose: fade to zero between the upper lip and the nostrils
w*=np.clip((0.803-W[:,1])/0.008,0,1)
print('verts in zone',(w>0).sum(),'full',(w>0.9).sum())
# adjacency (uniform laplacian)
import scipy.sparse as sp
n=len(W); e=np.concatenate([FW[:,[0,1]],FW[:,[1,2]],FW[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]])
A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr(); A.data[:]=1
deg=np.asarray(A.sum(1)).ravel(); deg[deg==0]=1
# move only along the surface normal: the crease flattens but texels don't slide (painted faces keep their shape)
fn0=np.cross(W[FW[:,1]]-W[FW[:,0]],W[FW[:,2]]-W[FW[:,0]]); n0=np.zeros_like(W)
for k in range(3): np.add.at(n0,FW[:,k],fn0)
n0/=np.linalg.norm(n0,axis=1,keepdims=True)+1e-12
for k in range(IT):   # Taubin: shrink then inflate
    for f in (LAM,-LAM*1.03):
        L=(A@W)/deg[:,None]-W; L=(L*n0).sum(1,keepdims=True)*n0; W=W+(f*w)[:,None]*L
mv=np.linalg.norm(W-P[wid],axis=1); print('max move mm',round(mv.max()*1000,2),'mean in zone',round(mv[w>0].mean()*1000,3))
Pn=W[inv]
# recompute normals for touched verts (area-weighted on welded mesh), keep originals elsewhere
fn=np.cross(W[FW[:,1]]-W[FW[:,0]],W[FW[:,2]]-W[FW[:,0]]); vn=np.zeros_like(W)
for k in range(3): np.add.at(vn,FW[:,k],fn)
vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12
touched=(w[inv]>0)
bw=np.clip(w[inv]*4,0,1)[:,None]; Nn=N.astype(np.float64)*(1-bw)+vn[inv]*bw; Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)
b[po:po+Pn.size*4]=Pn.astype(np.float32).tobytes(); b[no:no+Nn.size*4]=Nn.astype(np.float32).tobytes()
a=j['accessors'][p['attributes']['POSITION']]; a['min']=Pn.min(0).tolist(); a['max']=Pn.max(0).tolist()
# flatten the normal map's baked smile crease in the same zone (texel 3D positions from the face pipeline's uvpos.npz)
UVP=sys.argv[5] if len(sys.argv)>5 else None
if UVP:
    import io, cv2; from PIL import Image
    d=np.load(UVP); pm=d['pm']; cov=d['cov']; X=pm[...,:3]
    dd=np.sqrt((((X-c)/r)[...,:2]**2).sum(-1)); wt=np.clip(1.4-dd,0,1)**2*(X[...,2]>0.035)*np.clip((0.803-X[...,1])/0.008,0,1)*cov
    wt=np.clip(wt*3,0,1).astype(np.float32); wt=np.maximum(wt,cv2.dilate(wt,np.ones((5,5),np.uint8))*(~cov))  # into gutters
    ni=j['textures'][j['materials'][0]['normalTexture']['index']]['source']
    im=np.asarray(Image.open(io.BytesIO(get_image(j,b,ni))).convert('RGB')).astype(np.float32)
    assert im.shape[:2]==wt.shape, (im.shape, wt.shape)
    flat=np.array([128,128,255],np.float32); im=im*(1-wt[...,None])+flat*wt[...,None]
    buf=io.BytesIO(); Image.fromarray((im+.5).astype(np.uint8)).save(buf,'PNG',optimize=True)
    b=replace_image(j,b,ni,buf.getvalue()); print('normal map flattened texels',int((wt>0.05).sum()))
    # roughness/metal map: the old lips are glossier; fill the zone with the surrounding skin's value
    mi=j['textures'][j['materials'][0]['pbrMetallicRoughness']['metallicRoughnessTexture']['index']]['source']
    mr=np.asarray(Image.open(io.BytesIO(get_image(j,b,mi))).convert('RGB')).astype(np.float32)
    ring=cov&(wt<0.02)&(dd<2.4)&(pm[...,5]>0.3)&(X[...,1]<0.80)&(X[...,1]>0.73)
    print('ring',int(ring.sum()), mr.shape)
    skin=np.median(mr[ring],0); print('skin MR',skin)
    wr=np.clip(1.5-dd,0,1)**2*(X[...,2]>0.03)*np.clip((0.812-X[...,1])/0.012,0,1)*cov
    wr=np.clip(wr*3,0,1).astype(np.float32); wr=np.maximum(wr,cv2.dilate(wr,np.ones((5,5),np.uint8))*(~cov))
    mr=mr*(1-wr[...,None])+skin*wr[...,None]
    buf=io.BytesIO(); Image.fromarray((mr+.5).astype(np.uint8)).save(buf,'PNG',optimize=True); b=replace_image(j,b,mi,buf.getvalue())
save(dst,j,b); print('wrote',dst)
