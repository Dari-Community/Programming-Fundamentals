# Re-render the mesh with each baked atlas (front and 3/4) to check the faces through the real UVs; contact sheet.
import numpy as np, cv2, sys
from PIL import Image, ImageDraw
from raster import raster
M=np.load('gulnaz-rigged_mesh.npz'); V,F,UV=M['v'],M['f'],M['uv']
FACES=['neutral','smile','smile_blink','grin','grin_blink','laugh','blink','sad','sad_blink','surprised']
def view(ang, X0=-0.15,X1=0.15,Y0=0.70,Y1=1.0,R=1200):
    a=np.radians(ang); c,s=np.cos(a),np.sin(a)
    x=V[:,0]*c+V[:,2]*s; z=-V[:,0]*s+V[:,2]*c
    P=np.stack([(x-X0)*R,(Y1-V[:,1])*R,z],1); W=int((X1-X0)*R); H=int((Y1-Y0)*R)
    sel=np.all(V[F][:,:,1]>Y0-0.02,1)
    uvp,dep,tid=raster(P,F[sel],UV.astype(np.float32),H,W)
    # simple lambert shade from normals
    return uvp,tid
views=[view(0),view(35)]
rows=[]
for nm in FACES:
    tex=np.asarray(Image.open(f'atlas/gulnaz-face-{nm}.jpg').convert('RGB')).astype(np.float32)/255; T=tex.shape[0]
    tiles=[]
    for uvp,tid in views:
        mx=(uvp[...,0]*T-0.5).astype(np.float32); my=((1-uvp[...,1])*T-0.5).astype(np.float32)
        img=cv2.remap(tex,mx,my,cv2.INTER_LINEAR); img[tid<0]=[0.95,0.93,0.9]
        tiles.append(Image.fromarray((np.clip(img,0,1)*255).astype(np.uint8)))
    w,h=tiles[0].size; t=Image.new('RGB',(w*2,h+22),'white'); t.paste(tiles[0],(0,22)); t.paste(tiles[1],(w,22))
    ImageDraw.Draw(t).text((6,4),nm,fill='black'); rows.append(t)
w,h=rows[0].size; sheet=Image.new('RGB',(w*5,h*2),'white')
for i,r in enumerate(rows): sheet.paste(r,((i%5)*w,(i//5)*h))
sheet=sheet.resize((sheet.width//2,sheet.height//2),Image.LANCZOS); sheet.save(sys.argv[1] if len(sys.argv)>1 else 'verify.png'); print(sheet.size)
