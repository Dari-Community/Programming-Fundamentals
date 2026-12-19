import numpy as np, sys
from PIL import Image
from raster import raster
M=np.load('saad_mesh.npz'); V,F,UV=M['v'],M['f'],M['uv']
X0,Y1,R=-0.115,1.005,4400; x0,x1,y0,y1=230,790,480,940
P=np.stack([(V[:,0]-X0)*R-x0,(Y1-V[:,1])*R-y0,V[:,2]],1); sel=np.all(V[F][:,:,1]>0.745,1)
uvp,dep,tid=raster(P,F[sel],UV.astype(np.float32),y1-y0,x1-x0)
tiles=[]
for n in sys.argv[2:]:
    t=np.asarray(Image.open(f'atlas/saad-face-{n}.jpg').convert('RGB')).astype(np.float32); T=t.shape[0]
    # bilinear like the GPU
    u=uvp[...,0]*T-0.5; v=uvp[...,1]*T-0.5; x0_=np.floor(u).astype(int); y0_=np.floor(v).astype(int); fx=(u-x0_)[...,None]; fy=(v-y0_)[...,None]
    g=lambda yy,xx:t[np.clip(yy,0,T-1),np.clip(xx,0,T-1)]
    im=(g(y0_,x0_)*(1-fx)*(1-fy)+g(y0_,x0_+1)*fx*(1-fy)+g(y0_+1,x0_)*(1-fx)*fy+g(y0_+1,x0_+1)*fx*fy)
    tiles.append(Image.fromarray(im.astype(np.uint8)).resize((280,230)))
o=Image.new('RGB',(280*min(5,len(tiles)),230*((len(tiles)+4)//5)))
for k,t in enumerate(tiles): o.paste(t,((k%5)*280,(k//5)*230))
o.save(sys.argv[1])
