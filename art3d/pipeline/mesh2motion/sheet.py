import sys,os,glob,json
from PIL import Image,ImageDraw
src,out,clips=sys.argv[1],sys.argv[2],sys.argv[3].split(',')
cw=200; rows=[]
for c in clips:
    fs=sorted(glob.glob(f'{src}/{c}/*.png'))
    row=Image.new('RGB',(cw*len(fs),cw),'white')
    for i,f in enumerate(fs): row.paste(Image.open(f).resize((cw,cw)),(i*cw,0))
    ImageDraw.Draw(row).text((4,4),c,fill=(200,0,0)); rows.append(row)
W=max(r.width for r in rows); img=Image.new('RGB',(W,cw*len(rows)),'white')
for i,r in enumerate(rows): img.paste(r,(0,i*cw))
img.save(out)
