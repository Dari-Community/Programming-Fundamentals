"""Blender: dump a rigged GLB's rest mesh (glTF axes: x left->right as seen from the front... y up, z toward the viewer)
with per-corner UVs, plus its base-colour texture. usage: blender -b --python dump_mesh.py -- in.glb out_prefix"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'blender'))
from common import *
import numpy as np
a = args(); src, pre = a[0], a[1]
reset(); new, meshes = import_glb(src)
m = meshes[0]; me = m.data
me.calc_loop_triangles()
co = np.array([v.co[:] for v in me.vertices], np.float32)
mw = np.array(m.matrix_world, np.float32)
co = (np.c_[co, np.ones(len(co))] @ mw.T)[:, :3]
uvl = me.uv_layers.active.data
tris = me.loop_triangles
F = np.array([t.vertices[:] for t in tris], np.int64); L = np.array([t.loops[:] for t in tris], np.int64)
UVc = np.array([d.uv[:] for d in uvl], np.float32)
# one vertex per corner (keeps UV seams exact)
V = co[F.reshape(-1)]; UV = UVc[L.reshape(-1)]; FF = np.arange(len(V)).reshape(-1, 3)
Vg = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)   # blender z-up -> gltf y-up, front = +z
np.savez(pre + '_mesh.npz', v=Vg, f=FF, uv=UV, vid=F.reshape(-1))
mat = m.active_material
img = None
for n in mat.node_tree.nodes:
    if n.type == 'BSDF_PRINCIPLED':
        l = n.inputs['Base Color'].links
        if l: img = l[0].from_node.image
img.filepath_raw = pre + '_tex0.png'; img.file_format = 'PNG'; img.save()
print('DUMP', len(FF), 'tris', 'bounds', Vg.min(0).round(3), Vg.max(0).round(3), 'tex', img.size[:], img.name)
