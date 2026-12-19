# Saad: bake edited front-projection faces (gen/final_*.png + gen/finalmask_*.png) back through the mesh into the
# base-colour atlas (2048 from saad-stand's 4096 map; UVs shared with saad-rigged.glb) -> atlas/saad-face-*.jpg 1024.
import numpy as np, cv2, sys, os
from PIL import Image
from raster import raster
M=np.load('saad_mesh.npz'); V,F,UV=M['v'],M['f'],M['uv']
fp=np.load('face_proj.npz'); dep=fp['dep']; X0=float(fp['X0']); Y1=float(fp['Y1']); R=float(fp['R'])
tex=np.asarray(Image.open('saad_atlas2048.png').convert('RGB')).astype(np.float32)/255; T=tex.shape[0]
Hf,Wf=dep.shape
if not os.path.exists('uvpos.npz'):
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); vn=np.zeros_like(V)
    for k in range(3): np.add.at(vn,F[:,k],fn)
    vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-12
    sel=np.all(V[F][:,:,1]>0.74,1)  # head only
    P=np.stack([UV[:,0]*T,UV[:,1]*T,np.zeros(len(V))],1)   # glTF UV: row = v*T
    pm,_,tid=raster(P,F[sel],np.concatenate([V,vn],1).astype(np.float32),T,T,zbuf=False)
    np.savez('uvpos.npz',pm=pm,cov=tid>=0)
d=np.load('uvpos.npz'); pm=d['pm']; cov=d['cov']
X,Y,Z,NZ=pm[...,0],pm[...,1],pm[...,2],pm[...,5]
fx=(X-X0)*R; fy=(Y1-Y)*R
inside=cov&(fx>=0)&(fx<Wf-1)&(fy>=0)&(fy<Hf-1)
fxi=np.clip(fx.astype(int),0,Wf-1); fyi=np.clip(fy.astype(int),0,Hf-1)
vis=inside&(Z>=dep[fyi,fxi]-0.005)&(NZ>-0.05)
os.makedirs('atlas',exist_ok=True)
# front pixel -> uv map, for the splat pass (thin sliver triangles around the eyes cover no texel centre in the
# UV-space raster, so the front view of them still showed the old eye; splatting each front pixel into the four
# 1024 texels the GPU's bilinear filter reads for it fixes that)
Pf=np.stack([(V[:,0]-X0)*R,(Y1-V[:,1])*R,V[:,2]],1); self_=np.all(V[F][:,:,1]>0.745,1)
uvf,_,tidf=raster(Pf,F[self_],UV.astype(np.float32),Hf,Wf)
def splat(small,face,m,T=1024):
    ok=(tidf>=0)&(m>0.02); ys,xs=np.nonzero(ok)
    u=uvf[ys,xs,0]*T-0.5; v=uvf[ys,xs,1]*T-0.5; x0=np.floor(u).astype(int); y0=np.floor(v).astype(int); fu=u-x0; fv=v-y0
    acc=np.zeros((T,T,3),np.float32); wsum=np.zeros((T,T),np.float32); msum=np.zeros((T,T),np.float32)
    for dx,dy,w in ((0,0,(1-fu)*(1-fv)),(1,0,fu*(1-fv)),(0,1,(1-fu)*fv),(1,1,fu*fv)):
        xx=np.clip(x0+dx,0,T-1); yy=np.clip(y0+dy,0,T-1)
        np.add.at(acc,(yy,xx),face[ys,xs]*w[:,None]); np.add.at(wsum,(yy,xx),w); np.add.at(msum,(yy,xx),m[ys,xs]*w)
    hit=wsum>0.05; tgt=acc[hit]/wsum[hit][:,None]; mm=(msum[hit]/wsum[hit])[:,None]
    out=small.copy(); out[hit]=small[hit]*(1-mm)+tgt*mm
    return out
def bake(name):
    face=np.asarray(Image.open(f'gen/final_{name}.png').convert('RGB')).astype(np.float32)/255
    m=np.asarray(Image.open(f'gen/finalmask_{name}.png')).astype(np.float32)/255
    mx=fx.astype(np.float32); my=fy.astype(np.float32)
    samp=cv2.remap(face,mx-0.5,my-0.5,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    ms=cv2.remap(m,mx-0.5,my-0.5,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=0)
    ms=np.where(vis,ms,0)*np.clip((NZ+0.05)/0.12,0,1)   # eye sockets have steep walls: keep edits there
    delta=(samp-tex)*ms[...,None]
    acc=delta.copy(); k=np.ones((3,3),np.float32)
    # texels the front view can't see (island borders, socket walls) and the UV gutter take their neighbours' edit
    filled=vis&(NZ>-0.02); acc[~filled]=0
    for _ in range(14):
        s=cv2.filter2D(acc*filled[...,None],-1,k,borderType=cv2.BORDER_CONSTANT); c=cv2.filter2D(filled.astype(np.float32),-1,k,borderType=cv2.BORDER_CONSTANT)
        new=(~filled)&(c>0); acc[new]=s[new]/c[new][:,None]; filled=filled|new
    out=np.clip(tex+acc,0,1); big=(out*255+.5).astype(np.uint8)
    if os.environ.get('SAVE2K'): Image.fromarray(big).save(f'atlas/{name}_2048.png')
    small=np.asarray(Image.fromarray(big).resize((1024,1024),Image.LANCZOS)).astype(np.float32)/255
    small=splat(small,face,m)
    Image.fromarray((small*255+.5).astype(np.uint8)).save(f'atlas/saad-face-{name}.jpg',quality=85,optimize=True)
    ch=np.abs(acc).max(2)>0.01
    print(name,'changed texels',ch.sum(),'jpg',os.path.getsize(f'atlas/saad-face-{name}.jpg'))
    return ch
names=sys.argv[1:] or ['neutral','smile','smile_blink','grin','grin_blink','laugh','blink','sad','sad_blink','surprised']
allch=None
for n in names:
    ch=bake(n); allch=ch if allch is None else allch|ch
Image.fromarray((allch*255).astype(np.uint8)).save('atlas/changed.png')
