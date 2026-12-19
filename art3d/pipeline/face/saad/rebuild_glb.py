"""Saad: write the face-ready rigged GLB: smoothed eye/lip relief (from smooth_face.py output), base colour = the
neutral face (with his cheek mole), normal map flattened over the face-edit area, roughness/metallic evened there
(the original eyes' gloss ringed the closed lids). Skin, UVs, clips untouched.
usage: python3 rebuild_glb.py smoothed.glb out.glb"""
import sys, json, struct, io, numpy as np, cv2
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]
raw=open(src,'rb').read(); jl=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+jl]); b0=20+jl; bl=struct.unpack('<I',raw[b0:b0+4])[0]; B=raw[b0+8:b0+8+bl]
def vbytes(i): bv=j['bufferViews'][i]; o=bv.get('byteOffset',0); return B[o:o+bv['byteLength']]
mat=j['materials'][0]; tsrc=lambda t:j['textures'][t['index']]['source']
iBase=tsrc(mat['pbrMetallicRoughness']['baseColorTexture']); iN=tsrc(mat['normalTexture']); iMR=tsrc(mat['pbrMetallicRoughness']['metallicRoughnessTexture'])
m=np.asarray(Image.open('atlas/normal_mask.png')).astype(np.float32)/255
# roughness/metallic: inpaint the zone from the surrounding skin
mr=np.asarray(Image.open(io.BytesIO(vbytes(j['images'][iMR]['bufferView']))).convert('RGB'))
hole=(m>0.05).astype(np.uint8); mr2=cv2.inpaint(mr,cv2.dilate(hole,np.ones((3,3),np.uint8)),7,cv2.INPAINT_TELEA)
mr2=(mr*(1-m[...,None])+mr2*m[...,None]).astype(np.uint8)
def enc(arr_or_path,fmt):
    im=Image.open(arr_or_path) if isinstance(arr_or_path,str) else Image.fromarray(arr_or_path)
    bio=io.BytesIO(); im.convert('RGB').save(bio,fmt,**({'quality':90} if fmt=='JPEG' else {'optimize':True})); return bio.getvalue()
new={iBase:(enc('atlas/saad-face-neutral.jpg','JPEG'),'image/jpeg'), iN:(enc('atlas/saad-face-normal.jpg','PNG'),'image/png'), iMR:(enc(mr2,'PNG'),'image/png')}
Image.fromarray(mr2).save('atlas/saad-mr.png')
repl={j['images'][i]['bufferView']:(b,mt,i) for i,(b,mt) in new.items()}
out=bytearray()
for k,bv in enumerate(j['bufferViews']):
    data=repl[k][0] if k in repl else vbytes(k)
    while len(out)%4: out+=b'\0'
    bv['byteOffset']=len(out); bv['byteLength']=len(data); out+=data
for k,(b,mt,i) in repl.items(): j['images'][i]['mimeType']=mt
while len(out)%4: out+=b'\0'
j['buffers'][0]['byteLength']=len(out)
js=json.dumps(j,separators=(',',':')).encode();
while len(js)%4: js+=b' '
glb=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(out))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(out),0x004E4942)+bytes(out)
open(dst,'wb').write(glb); print('wrote',dst,len(glb))
