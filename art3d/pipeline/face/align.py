import numpy as np, cv2, sys
from PIL import Image
o=np.asarray(Image.open('face_front.png').convert('RGB')).astype(np.float32)/255
H,W=o.shape[:2]
og=cv2.cvtColor(o,cv2.COLOR_RGB2GRAY)
# ROI: eyes+brows band and muzzle (where edits are allowed)
roi=np.zeros((H,W),np.float32)
cv2.ellipse(roi,(250,430),(200,190),0,0,360,1,-1)   # left eye+brow
cv2.ellipse(roi,(740,430),(200,190),0,0,360,1,-1)   # right eye+brow
cv2.ellipse(roi,(500,740),(300,170),0,0,360,1,-1)   # muzzle/mouth
cv2.ellipse(roi,(170,690),(150,110),0,0,360,1,-1)   # cheeks (blush)
cv2.ellipse(roi,(830,690),(150,110),0,0,360,1,-1)
roi=cv2.GaussianBlur(roi,(0,0),15)
def proc(name, extra_mask=None):
    g=np.asarray(Image.open(f'gen/gen_{name}.png').convert('RGB').resize((W,H),Image.LANCZOS)).astype(np.float32)/255
    gg=cv2.cvtColor(g,cv2.COLOR_RGB2GRAY)
    w=np.eye(2,3,dtype=np.float32)
    inv=((roi<0.05)&(og<0.99)).astype(np.uint8)  # align on unedited area
    cc,w=cv2.findTransformECC(og,gg,w,cv2.MOTION_AFFINE,(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,200,1e-6),inv,5)
    ga=cv2.warpAffine(g,w,(W,H),flags=cv2.INTER_LINEAR+cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE)
    # colour correction: per-channel linear fit on unedited fur pixels
    k=(roi<0.05)&(og<0.99)
    for c in range(3):
        A=np.stack([ga[...,c][k],np.ones(k.sum())],1); s,b=np.linalg.lstsq(A,o[...,c][k],rcond=None)[0]
        ga[...,c]=np.clip(ga[...,c]*s+b,0,1)
    d=np.abs(ga-o).max(2); d=cv2.GaussianBlur(d,(0,0),3)
    m=(d>0.06).astype(np.uint8)
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((15,15),np.uint8))
    # drop tiny specks
    n,lab,st,_=cv2.connectedComponentsWithStats(m)
    keep=np.zeros_like(m)
    for i in range(1,n):
        if st[i,4]>400: keep[lab==i]=1
    from scipy.ndimage import binary_fill_holes
    keep=binary_fill_holes(cv2.dilate(keep,np.ones((9,9),np.uint8))).astype(np.uint8)
    m=cv2.dilate(keep,np.ones((25,25),np.uint8)).astype(np.float32)
    m=cv2.GaussianBlur(m,(0,0),8)*roi
    out=o*(1-m[...,None])+ga*m[...,None]
    print(name,'ecc',round(cc,4),'shift',w[:,2].round(2),'scale',w[0,0].round(4),w[1,1].round(4),'mask px',int((m>0.5).sum()))
    Image.fromarray((out*255+.5).astype(np.uint8)).save(f'gen/face_{name}.png')
    Image.fromarray((m*255).astype(np.uint8)).save(f'gen/mask_{name}.png')
    return out,m
names=sys.argv[1:] or ['smile','grin','laugh','blink','sad','surprised']
for n in names: proc(n)
