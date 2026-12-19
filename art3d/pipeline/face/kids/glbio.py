"""Minimal GLB reader: mesh (world-space rest pose, Y-up), UVs, faces, and embedded images. numpy only."""
import json, struct, numpy as np
CT = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def load(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n])
    o = 20 + n; bn = struct.unpack('<I', b[o:o + 4])[0]; bin_ = b[o + 8:o + 8 + bn]
    return j, bin_
def view(j, bin_, i):
    bv = j['bufferViews'][i]; s = bv.get('byteOffset', 0); return bin_[s:s + bv['byteLength']]
def acc(j, bin_, i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; s = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    dt = CT[a['componentType']]; nc = NC[a['type']]; st = bv.get('byteStride')
    if st and st != nc * np.dtype(dt).itemsize:
        raw = np.frombuffer(bin_, np.uint8, a['count'] * st, s).reshape(a['count'], st)
        return raw[:, :nc * np.dtype(dt).itemsize].copy().view(dt).reshape(a['count'], nc)
    return np.frombuffer(bin_, dt, a['count'] * nc, s).reshape(a['count'], nc).copy()
def node_mat(nd):
    if 'matrix' in nd: return np.array(nd['matrix']).reshape(4, 4).T
    t = np.array(nd.get('translation', [0, 0, 0])); r = nd.get('rotation', [0, 0, 0, 1]); s = np.array(nd.get('scale', [1, 1, 1]))
    x, y, z, w = r
    R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
    M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = t; return M
def mesh(path):
    j, b = load(path)
    parent = {c: i for i, nd in enumerate(j['nodes']) for c in nd.get('children', [])}
    def world(i):
        M = node_mat(j['nodes'][i])
        while i in parent: i = parent[i]; M = node_mat(j['nodes'][i]) @ M
        return M
    mi = next(i for i, nd in enumerate(j['nodes']) if 'mesh' in nd)
    p = j['meshes'][j['nodes'][mi]['mesh']]['primitives'][0]
    V = acc(j, b, p['attributes']['POSITION']).astype(np.float64); UV = acc(j, b, p['attributes']['TEXCOORD_0'])
    F = acc(j, b, p['indices']).reshape(-1, 3).astype(np.int64)
    M = world(mi); V = V @ M[:3, :3].T + M[:3, 3]
    return V, F, UV, j, b
def image_bytes(path, which='base'):
    j, b = load(path); m = j['materials'][0]
    ti = m['pbrMetallicRoughness']['baseColorTexture']['index'] if which == 'base' else m['normalTexture']['index']
    return view(j, b, j['images'][j['textures'][ti]['source']]['bufferView'])
