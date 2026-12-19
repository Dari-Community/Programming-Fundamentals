"""Extract bind-pose mesh (positions, faces, UVs) and the base-colour texture from a GLB, no Blender needed.
usage: python3 glb_extract.py <in.glb> <out_prefix>  -> <prefix>_mesh.npz (v,f,uv), <prefix>_tex0.png"""
import json, struct, sys, numpy as np, io
from PIL import Image
CT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n])
    o = 20 + n; bl = struct.unpack('<I', b[o:o + 4])[0]; bin_ = b[o + 8:o + 8 + bl]
    def acc(i):
        a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); dt = CT[a['componentType']]; nc = NC[a['type']]
        stride = bv.get('byteStride', 0); isz = np.dtype(dt).itemsize * nc
        if stride and stride != isz:
            raw = np.frombuffer(bin_, np.uint8, a['count'] * stride, off).reshape(a['count'], stride)[:, :isz]
            return raw.copy().view(dt).reshape(a['count'], nc)
        return np.frombuffer(bin_, dt, a['count'] * nc, off).reshape(a['count'], nc)
    return j, bin_, acc
if __name__ == '__main__':
    j, bin_, acc = load(sys.argv[1]); pre = sys.argv[2]
    p = j['meshes'][0]['primitives'][0]
    v = acc(p['attributes']['POSITION']).astype(np.float64); uv = acc(p['attributes']['TEXCOORD_0']).astype(np.float64)
    f = acc(p['indices']).reshape(-1, 3).astype(np.int64)
    # apply node transform of the mesh node (scale/rot/translation) if any
    for nd in j['nodes']:
        if nd.get('mesh') == 0:
            print('mesh node', {k: nd[k] for k in nd if k in ('translation', 'rotation', 'scale', 'matrix')})
    uv[:, 1] = 1 - uv[:, 1]  # glTF uv (top-left origin) -> blender-style (v up), matching fwd.py/bake.py
    np.savez(pre + '_mesh.npz', v=v, f=f, uv=uv)
    mat = j['materials'][p.get('material', 0)]; ti = mat['pbrMetallicRoughness']['baseColorTexture']['index']
    img = j['images'][j['textures'][ti]['source']]; bv = j['bufferViews'][img['bufferView']]
    data = bin_[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
    im = Image.open(io.BytesIO(data)).convert('RGB'); im.save(pre + '_tex0.png')
    print('verts', len(v), 'faces', len(f), 'tex', im.size, 'bbox', v.min(0).round(3), v.max(0).round(3))
