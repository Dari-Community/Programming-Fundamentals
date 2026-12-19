# quick orthographic point-splat silhouettes (front XZ, side YZ, top XY) for analysis; system python3
import numpy as np, sys
from PIL import Image, ImageDraw
d=np.load(sys.argv[1]); v=d['v']; out=sys.argv[2]
marks=[]
if len(sys.argv)>3:
    import json; marks=json.load(open(sys.argv[3]))  # {name:[x,y,z]}
S=int(sys.argv[4]) if len(sys.argv)>4 else 400; W=S*3
img=Image.new('RGB',(W,S),'white'); dr=ImageDraw.Draw(img)
views=[(0,2,1,'front X-Z'),(1,2,-1,'side Y-Z'),(0,1,1,'top X-Y')]
for k,(a,b,sg,nm) in enumerate(views):
    def P(p): return (k*S+S/2+p[a]*S*0.9*(1 if a!=1 else 1), S-20-p[b]*S*0.9 if b==2 else S/2-p[b]*S*0.9)
    for p in v[::2]:
        x,y=P(p); img.putpixel((int(x)%W,int(y)%S),(120,120,120))
    dr.text((k*S+5,5),nm,fill='black')
    for n,p in (marks.items() if marks else []):
        if n.startswith('_'): continue
        pts = p if isinstance(p[0],list) else [p]
        for q in pts:
            x,y=P(q); dr.ellipse((x-3,y-3,x+3,y+3),fill='blue' if isinstance(p[0],list) else 'red')
img.save(out)
