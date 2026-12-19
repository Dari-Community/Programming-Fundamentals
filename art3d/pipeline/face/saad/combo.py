# Saad: *_blink faces (base face + blink's eye region), neutral face, and his small cheek mole on every face
# (the reference photos show a small mole on his left cheek, below the eye; the Hunyuan texture lost it).
import numpy as np, cv2
from PIL import Image
L=lambda p:np.asarray(Image.open(p)).astype(np.float32)/255
S=lambda a,p:Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(p)
o=L('face_front.png'); H,W=o.shape[:2]
MOLE=(650,758)
yy,xx=np.mgrid[0:H,0:W]; r=np.hypot(xx-MOLE[0],(yy-MOLE[1])*1.1)
mole_a=np.clip((5.6-r)/2.2,0,1)*0.85; mole_c=np.array([0.36,0.22,0.16],np.float32)
zone=np.clip((26-r)/8,0,1)   # around the mole: restore his own skin so model specks vanish
def finish(f,m):
    # clear any specks the image model painted near the mole (inpaint from the face's own skin), then the mole
    u8=(np.clip(f,0,1)*255).astype(np.uint8); hole=((r<24)&(np.abs(f-o).max(2)>0.03)).astype(np.uint8)
    if hole.sum()==0: f=f*(1-mole_a[...,None])+mole_c*mole_a[...,None]; return f,np.maximum(m,np.clip((10-r)/3,0,1))
    hole=cv2.dilate(hole,np.ones((7,7),np.uint8))&(r<26).astype(np.uint8)
    inp=cv2.inpaint(u8,hole,9,cv2.INPAINT_TELEA).astype(np.float32)/255
    hz=cv2.GaussianBlur(hole.astype(np.float32),(0,0),2); f=f*(1-hz[...,None])+inp*hz[...,None]
    f=f*(1-mole_a[...,None])+mole_c*mole_a[...,None]
    return f,np.maximum(m,np.clip((30-r)/6,0,1)*np.maximum(hz,np.clip((10-r)/3,0,1)))
fb=L('gen/face_blink.png'); mb=L('gen/mask_blink.png').copy(); mb[680:]=0
for base in ['smile','grin','sad']:
    f=L(f'gen/face_{base}.png'); m=L(f'gen/mask_{base}.png')
    S(f*(1-mb[...,None])+fb*mb[...,None],f'gen/face_{base}_blink.png'); S(np.maximum(m,mb),f'gen/mask_{base}_blink.png')
for n in ['neutral','smile','smile_blink','grin','grin_blink','laugh','blink','sad','sad_blink','surprised']:
    if n=='neutral': f,m=o.copy(),np.zeros((H,W),np.float32)
    else: f,m=L(f'gen/face_{n}.png'),L(f'gen/mask_{n}.png')
    f,m=finish(f,m); S(f,f'gen/final_{n}.png'); S(m,f'gen/finalmask_{n}.png')
