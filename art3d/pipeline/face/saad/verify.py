# re-render the baked 1024 atlases front-on through the mesh (what the model will show), next to the reference photo
import numpy as np
from PIL import Image
from raster import raster
M=np.load('saad_mesh.npz'); V,F,UV=M['v'],M['f'],M['uv']
X0,X1,Y0,Y1=-0.115,0.115,0.765,1.005; R=2200
W=int(round((X1-X0)*R)); H=int(round((Y1-Y0)*R))
P=np.stack([(V[:,0]-X0)*R,(Y1-V[:,1])*R,V[:,2]],1); sel=np.all(V[F][:,:,1]>Y0-0.02,1)
uvp,dep,tid=raster(P,F[sel],UV.astype(np.float32),H,W)
N=['neutral','smile','smile_blink','grin','grin_blink','laugh','blink','sad','sad_blink','surprised']
ref=Image.open('ref_saad-face.jpg').convert('RGB'); ref=ref.crop((90,30,430,480)).resize((int(H*340/450),H))
tiles=[ref]
for n in N:
    t=np.asarray(Image.open(f'atlas/saad-face-{n}.jpg').convert('RGB')); T=t.shape[0]
    px=np.clip((uvp[...,0]*T).astype(int),0,T-1); py=np.clip((uvp[...,1]*T).astype(int),0,T-1)
    im=t[py,px].copy(); im[tid<0]=[242,238,232]; tiles.append(Image.fromarray(im))
cols=6; tw=max(t.size[0] for t in tiles); out=Image.new('RGB',(tw*cols,H*2),(242,238,232))
for k,t in enumerate(tiles): out.paste(t,((k%cols)*tw,(k//cols)*H))
out.save('verify_faces.jpg',quality=88); print(out.size)
