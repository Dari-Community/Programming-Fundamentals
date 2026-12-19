# smile: keep the generated mouth/dimples/eye-squint, drop its muddy blush over the cheek spots, add a soft procedural blush on light fur only
import numpy as np, cv2
from PIL import Image
L=lambda p:np.asarray(Image.open(p).convert('RGB')).astype(np.float32)/255
o=L('face_front.png'); f=L('gen/face_smile_ai.png'); m=np.asarray(Image.open('gen/mask_smile_ai.png')).astype(np.float32)/255
H,W=m.shape
cheek=np.zeros((H,W),np.float32)
for cx in (165,835): cv2.ellipse(cheek,(cx,668),(105,55),0,0,360,1,-1)
cheek=cv2.GaussianBlur(cheek,(0,0),9)
m2=m*(1-cheek)
out=o*(1-m2[...,None])+f*m2[...,None]
# blush: pink tint, strongest on light pixels (leaves the dark spots dark)
blush=np.zeros((H,W),np.float32)
for cx in (215,805): cv2.ellipse(blush,(cx,630),(85,48),0,0,360,1,-1)
blush=cv2.GaussianBlur(blush,(0,0),22)*0.38
lum=out.mean(2); light=np.clip((lum-0.35)/0.3,0,1)
pink=np.array([0.95,0.55,0.6],np.float32)
a=(blush*light)[...,None]
out=out*(1-a)+(out*pink*1.05)*a
mask=np.maximum(m2,blush/0.38*0.9)
Image.fromarray((np.clip(out,0,1)*255+.5).astype(np.uint8)).save('gen/face_smile.png')
Image.fromarray((np.clip(mask,0,1)*255).astype(np.uint8)).save('gen/mask_smile.png')
Image.fromarray((np.clip(out,0,1)*255+.5).astype(np.uint8)).crop((100,450,940,820)).save('gen/smile_crop.png')
