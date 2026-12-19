# Saad: ECC-align image-model edits of face_front.png, colour match, mask = changed area inside eye/brow/mouth ROIs.
import numpy as np, cv2, sys
from PIL import Image
from scipy.ndimage import binary_fill_holes
o=np.asarray(Image.open('face_front.png').convert('RGB')).astype(np.float32)/255
H,W=o.shape[:2]; og=cv2.cvtColor(o,cv2.COLOR_RGB2GRAY)
def ell(c,a):
    r=np.zeros((H,W),np.float32); cv2.ellipse(r,c,a,0,0,360,1,-1); return r
EYE=np.maximum(ell((362,600),(140,62)),ell((648,600),(140,62)))      # eyes only (lids, lashes, whites)
BROW=np.maximum(ell((360,525),(150,55)),ell((650,525),(150,55)))     # brows (below the fringe)
MOUTH=ell((505,862),(170,74)); CHEEK=np.maximum(ell((330,760),(95,60)),ell((680,760),(95,60)))  # mouth starts below the nostrils; CHEEK=np.maximum(ell((330,760),(95,60)),ell((680,760),(95,60)))
ROI=cv2.GaussianBlur(np.clip(EYE+BROW+MOUTH+CHEEK,0,1),(0,0),10)
ROIS={'eye':EYE,'brow':BROW,'mouth':MOUTH,'cheek':CHEEK}
def proc(name, parts=('eye','brow','mouth','cheek')):
    g=np.asarray(Image.open(f'gen/gen_{name}.png').convert('RGB').resize((W,H),Image.LANCZOS)).astype(np.float32)/255
    gg=cv2.cvtColor(g,cv2.COLOR_RGB2GRAY)
    k=((ROI<0.02)&(og<0.93)&(og>0.03))
    w=np.eye(2,3,dtype=np.float32)
    cc,w=cv2.findTransformECC(og,gg,w,cv2.MOTION_AFFINE,(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,200,1e-6),k.astype(np.uint8),5)
    ga=cv2.warpAffine(g,w,(W,H),flags=cv2.INTER_LINEAR+cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    # colour: linear per channel fit on skin pixels near the face (not hair) outside the ROIs
    skin=k&(og>0.35)&(cv2.GaussianBlur(ell((505,700),(260,300)),(0,0),3)>0.5)
    for c in range(3):
        A=np.stack([ga[...,c][skin],np.ones(skin.sum())],1); s,b=np.linalg.lstsq(A,o[...,c][skin],rcond=None)[0]
        ga[...,c]=np.clip(ga[...,c]*s+b,0,1)
    allow=np.clip(sum(ROIS[p] for p in parts),0,1)
    if 'eye' not in parts: allow=allow*(1-cv2.GaussianBlur(ell((362,605),(140,66))+ell((648,605),(140,66)),(0,0),4))  # keep his own eyes
    d=np.abs(ga-o).max(2); d=cv2.GaussianBlur(d,(0,0),3)*allow
    m=(d>0.05).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((15,15),np.uint8))
    n,lab,st,_=cv2.connectedComponentsWithStats(m); keep=np.zeros_like(m)
    for i in range(1,n):
        if st[i,4]>300: keep[lab==i]=1
    keep=binary_fill_holes(cv2.dilate(keep,np.ones((9,9),np.uint8))).astype(np.uint8)
    m=cv2.dilate(keep,np.ones((21,21),np.uint8)).astype(np.float32)
    m=cv2.GaussianBlur(m,(0,0),7)*cv2.GaussianBlur(allow,(0,0),8)
    out=o*(1-m[...,None])+ga*m[...,None]
    print(name,'ecc',round(cc,4),'shift',w[:,2].round(2),'scale',w[0,0].round(4),w[1,1].round(4),'mask px',int((m>0.5).sum()))
    Image.fromarray((out*255+.5).astype(np.uint8)).save(f'gen/face_{name}.png')
    Image.fromarray((m*255).astype(np.uint8)).save(f'gen/mask_{name}.png')
PARTS={'smile':('mouth','cheek','eye'),'grin':('mouth','cheek','eye','brow'),'laugh':('mouth','cheek','eye','brow'),
       'blink':('eye',),'sad':('mouth','eye','brow'),'surprised':('mouth','brow')}   # surprised keeps his own eyes
for n in (sys.argv[1:] or PARTS): proc(n,PARTS[n])
