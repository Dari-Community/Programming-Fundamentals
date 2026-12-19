# Saad: the GLB normal map carries the original eyes/brows/lip line as relief, which ghosts under other expressions.
# Union of what every face changed (vs the neutral face; plus the mole) -> fade those texels to flat tangent normal.
import numpy as np, cv2, io
from PIL import Image
from glbio import load
j,acc,img=load('../models/saad-rigged.glb')
ni=j['materials'][0]['normalTexture']['index']; n=np.asarray(img(j['textures'][ni]['source']).convert('RGB')).astype(np.float32)/255
N=['smile','smile_blink','grin','grin_blink','laugh','blink','sad','sad_blink','surprised']
base=np.asarray(Image.open('atlas/saad-face-neutral.jpg').convert('RGB')).astype(np.float32)
orig=np.asarray(Image.open('saad_atlas2048.png').convert('RGB').resize((1024,1024),Image.LANCZOS)).astype(np.float32)
ch=np.zeros(base.shape[:2],np.uint8)
for f in N:
    a=np.asarray(Image.open(f'atlas/saad-face-{f}.jpg').convert('RGB')).astype(np.float32)
    ch|=(cv2.GaussianBlur(np.abs(a-base).max(2),(0,0),1.5)>6).astype(np.uint8)
ch|=(cv2.GaussianBlur(np.abs(base-orig).max(2),(0,0),1.5)>10).astype(np.uint8)
k=cv2.connectedComponentsWithStats(ch); keep=np.zeros_like(ch)
for i in range(1,k[0]):
    if k[2][i,4]>=4: keep[k[1]==i]=1
m=cv2.dilate(keep,np.ones((5,5),np.uint8)).astype(np.float32); m=np.clip(cv2.GaussianBlur(m,(0,0),2)*1.3,0,1)
out=n*(1-m[...,None])+np.array([0.5,0.5,1.0],np.float32)*m[...,None]
Image.fromarray((out*255+.5).astype(np.uint8)).save('atlas/saad-face-normal.jpg',quality=92)
Image.fromarray((m*255).astype(np.uint8)).save('atlas/normal_mask.png')
print('flattened texels',int((m>0.5).sum()), n.shape)
