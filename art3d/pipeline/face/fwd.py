# front-ortho face render sampling atlas -> face image; and uv-space position map
import numpy as np, time
from PIL import Image
from raster import raster
M=np.load('barfi-rigged_mesh.npz'); V,F,UV=M['v'],M['f'],M['uv']
tex=np.asarray(Image.open('barfi-stand_tex0.jpg').convert('RGB')).astype(np.float32)/255; TH=tex.shape[0]
# face window
X0,X1,Y0,Y1=-0.26,0.26,0.52,1.02; R=2000 # px per m
W=int((X1-X0)*R); H=int((Y1-Y0)*R)
P=np.stack([(V[:,0]-X0)*R,(Y1-V[:,1])*R,V[:,2]],1)
t=time.time()
sel=np.all(V[F][:,:,1]>Y0-0.02,1)
uvp,dep,tid=raster(P,F[sel],UV.astype(np.float32),H,W)
print('face raster',time.time()-t, W,H)
u=uvp[...,0]; v=uvp[...,1]
px=np.clip((u*TH).astype(int),0,TH-1); py=np.clip(((1-v)*TH).astype(int),0,TH-1)
img=tex[py,px]; img[tid<0]=[0.95,0.93,0.9]
Image.fromarray((img*255).astype(np.uint8)).save('face_front.png')
np.savez('face_proj.npz',dep=dep,tid=tid,X0=X0,Y1=Y1,R=R)
