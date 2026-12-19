# Gulnaz: front-ortho (+Z) render of the face sampling the rigged GLB's 1024 atlas -> face_front.png + face_proj.npz
import numpy as np
from PIL import Image
from raster import raster
M=np.load('gulnaz-rigged_mesh.npz'); V,F,UV=M['v'],M['f'],M['uv']
tex=np.asarray(Image.open('gulnaz-rigged_tex0.png').convert('RGB')).astype(np.float32)/255; TH=tex.shape[0]
X0,X1,Y0,Y1=-0.13,0.13,0.74,0.97; R=4000
W=int(round((X1-X0)*R)); H=int(round((Y1-Y0)*R))
P=np.stack([(V[:,0]-X0)*R,(Y1-V[:,1])*R,V[:,2]],1)
sel=np.all(V[F][:,:,1]>Y0-0.02,1)
uvp,dep,tid=raster(P,F[sel],UV.astype(np.float32),H,W)
# bilinear atlas sample
import cv2
mx=(uvp[...,0]*TH-0.5).astype(np.float32); my=((1-uvp[...,1])*TH-0.5).astype(np.float32)
img=cv2.remap(tex,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); img[tid<0]=[0.95,0.93,0.9]
Image.fromarray((np.clip(img,0,1)*255+.5).astype(np.uint8)).save('face_front.png')
np.savez('face_proj.npz',dep=dep,tid=tid,X0=X0,Y1=Y1,R=R)
print(W,H)
