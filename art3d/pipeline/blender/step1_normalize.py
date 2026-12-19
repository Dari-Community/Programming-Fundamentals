"""Step 1: import a raw GLB (e.g. Hunyuan3D), clean it, normalize to target height,
feet at origin, facing -Y. Saves a .blend and dumps verts/faces to .npz for analysis.
usage: blender -b --python step1_normalize.py -- in.glb out_dir [height=1.0] [merge_dist=0.0001]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bmesh, numpy as np

a = args(); src, outd = a[0], a[1]
H = float(a[2]) if len(a) > 2 else 1.0
os.makedirs(outd, exist_ok=True)
reset()
new, meshes = import_glb(src)
# join all meshes into one, unparent, apply transforms
bpy.ops.object.select_all(action='DESELECT')
for m in meshes: m.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1: bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.data.objects):
    if o != obj: bpy.data.objects.remove(o)
obj.name = 'Body'; obj.data.name = 'Body'

# clean: merge UV-seam duplicates (keeps UVs as loop data), drop tiny loose islands
bm = bmesh.new(); bm.from_mesh(obj.data)
nv0 = len(bm.verts)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5 * 2)
bm.verts.ensure_lookup_table()
# islands
seen = set(); islands = []
for v in bm.verts:
    if v in seen: continue
    st = [v]; seen.add(v); isl = []
    while st:
        x = st.pop(); isl.append(x)
        for e in x.link_edges:
            y = e.other_vert(x)
            if y not in seen: seen.add(y); st.append(y)
    islands.append(isl)
islands.sort(key=len, reverse=True)
print('ISLANDS after merge:', [len(i) for i in islands[:8]], 'count', len(islands))
tot = sum(len(i) for i in islands)
kill = [v for isl in islands[1:] if len(isl) < 0.002 * tot for v in isl]
bmesh.ops.delete(bm, geom=kill, context='VERTS')
print('verts', nv0, '->', len(bm.verts), 'removed loose', len(kill))
nm = sum(1 for e in bm.edges if not e.is_manifold)
print('NONMANIFOLD edges after clean:', nm)
bm.to_mesh(obj.data); bm.free()

# normalize
mn, mx = world_bounds(obj)
s = H / (mx.z - mn.z)
obj.scale = (s, s, s)
bpy.ops.object.transform_apply(scale=True)
mn, mx = world_bounds(obj)
# center: x,y from the lowest 5% (feet) and the body column, not the tail
vs = np.array([v.co[:] for v in obj.data.vertices])
# torso band (40-60% height) excludes tails/props lying on the floor; arms are ~symmetric in x
z0 = mn.z
band = vs[(vs[:, 2] > z0 + 0.40 * H) & (vs[:, 2] < z0 + 0.60 * H)]
cx = (band[:, 0].min() + band[:, 0].max()) / 2
# y: centre of the feet (lowest 4%), restricted to |x - cx| < 0.25H so a floor tail is ignored
low = vs[(vs[:, 2] < z0 + 0.04 * H) & (np.abs(vs[:, 0] - cx) < 0.25 * H)]
# feet: take the two biggest clusters in x? simpler: median of the low band in y
cy = (np.percentile(low[:, 1], 5) + np.percentile(low[:, 1], 95)) / 2
obj.location = (-cx, -cy, -mn.z)
bpy.ops.object.transform_apply(location=True)
# facing: the tail/back sits on +Y; check mass centroid of points behind; glTF +Z fwd == Blender -Y
vs = np.array([v.co[:] for v in obj.data.vertices])
print('BOUNDS', vs.min(0), vs.max(0))
bpy.ops.object.shade_smooth()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(outd, 'norm.blend'))
fs = np.array([p.vertices[:] for p in obj.data.polygons if len(p.vertices) == 3])
np.savez(os.path.join(outd, 'mesh.npz'), v=vs, f=fs)
print('SAVED')
