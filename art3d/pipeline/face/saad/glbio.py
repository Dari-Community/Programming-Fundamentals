import json,struct,numpy as np,io
from PIL import Image
CT={5126:np.float32,5125:np.uint32,5123:np.uint16,5121:np.uint8}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def load(p):
    f=open(p,'rb').read(); l=struct.unpack('<I',f[12:16])[0]; j=json.loads(f[20:20+l])
    b0=20+l; bl=struct.unpack('<I',f[b0:b0+4])[0]; bin_=f[b0+8:b0+8+bl]
    def acc(i):
        a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]; o=bv.get('byteOffset',0)+a.get('byteOffset',0)
        n=NC[a['type']]; dt=CT[a['componentType']]; st=bv.get('byteStride',0)
        if st and st!=n*np.dtype(dt).itemsize:
            raw=np.frombuffer(bin_,np.uint8,a['count']*st,o).reshape(-1,st)[:,:n*np.dtype(dt).itemsize]
            return np.ascontiguousarray(raw).view(dt).reshape(a['count'],n)
        return np.frombuffer(bin_,dt,a['count']*n,o).reshape(a['count'],n)
    def img(i):
        bv=j['bufferViews'][j['images'][i]['bufferView']]; o=bv.get('byteOffset',0)
        return Image.open(io.BytesIO(bin_[o:o+bv['byteLength']]))
    return j,acc,img
