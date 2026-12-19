import numpy as np, time
from PIL import Image
from raster import raster
M=np.load('saad_mesh.npz'); V,F,UV=M['v'],M['f'],M['uv']
tex=np.asarray(Image.open('saad_atlas2048.png').convert('RGB')).astype(np.float32)/255; TH=tex.shape[0]
X0,X1,Y0,Y1=-0.115,0.115,0.765,1.005; R=4400
W=int(round((X1-X0)*R)); H=int(round((Y1-Y0)*R))
P=np.stack([(V[:,0]-X0)*R,(Y1-V[:,1])*R,V[:,2]],1)
sel=np.all(V[F][:,:,1]>Y0-0.02,1)
t=time.time(); uvp,dep,tid=raster(P,F[sel],UV.astype(np.float32),H,W); print('raster',time.time()-t,W,H)
u=uvp[...,0]; v=uvp[...,1]
px=np.clip((u*TH).astype(int),0,TH-1); py=np.clip((v*TH).astype(int),0,TH-1)
img=tex[py,px]; img[tid<0]=[0.95,0.93,0.9]
Image.fromarray((img*255).astype(np.uint8)).save('face_front.png')
np.savez('face_proj.npz',dep=dep,tid=tid,X0=X0,Y1=Y1,R=R)
