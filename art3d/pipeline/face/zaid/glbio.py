import json,struct,numpy as np
CT={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(fn):
    b=open(fn,'rb').read(); l=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+l])
    o=20+l; bl=struct.unpack('<I',b[o:o+4])[0]; bin_=bytearray(b[o+8:o+8+bl]); return j,bin_
def acc(j,bin_,i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]; off=bv.get('byteOffset',0)+a.get('byteOffset',0)
    n=a['count']*NC[a['type']]; dt=CT[a['componentType']]
    assert bv.get('byteStride',0) in (0,np.dtype(dt).itemsize*NC[a['type']])
    return np.frombuffer(bin_,dt,n,off).reshape(a['count'],-1), off
def save(fn,j,bin_):
    js=json.dumps(j,separators=(',',':')).encode(); js+=b' '*((4-len(js)%4)%4)
    bb=bytes(bin_); bb+=b'\0'*((4-len(bb)%4)%4)
    out=b'glTF'+struct.pack('<II',2,12+8+len(js)+8+len(bb))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(bb),b'BIN\0')+bb
    open(fn,'wb').write(out)
def replace_image(j,bin_,img_index,data):
    """Swap an embedded image's bytes; rebuilds the BIN chunk, shifting later bufferViews (4-byte aligned)."""
    tgt=j['images'][img_index]['bufferView']; views=j['bufferViews']
    order=sorted(range(len(views)),key=lambda i:views[i].get('byteOffset',0))
    out=bytearray()
    for i in order:
        v=views[i]; o=v.get('byteOffset',0); chunk=bytes(data) if i==tgt else bytes(bin_[o:o+v['byteLength']])
        while len(out)%4: out+=b'\0'
        v['byteOffset']=len(out); v['byteLength']=len(chunk); out+=chunk
    j['buffers'][0]['byteLength']=len(out); return out
def get_image(j,bin_,img_index):
    v=j['bufferViews'][j['images'][img_index]['bufferView']]; o=v.get('byteOffset',0); return bytes(bin_[o:o+v['byteLength']])
