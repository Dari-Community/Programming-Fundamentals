"""Strip arm-bone weights from verts far from the arm chain (tunic/vest flaps beside the hands).
usage: blender -b work/rigged.blend --python fix_arm_weights.py -- work_dir [radius=0.045]
Reassigns stripped weight to the nearest spine bone by height, then re-normalizes and saves rigged.blend."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import common  # noqa: adds pylib
import bpy
from mathutils import Vector
from mathutils.geometry import intersect_point_line
a = sys.argv[sys.argv.index('--') + 1:]
wd = a[0]; R = float(a[1]) if len(a) > 1 else 0.025
L = json.load(open(os.path.join(wd, 'landmarks.json')))
mesh = next(o for o in bpy.data.objects if o.type == 'MESH' and o.find_armature())
P = 'mixamorig:'
def chain(s):
    pts = [Vector(L[s + k]) for k in ('Arm', 'ForeArm', 'Hand', 'Hand_End')]
    return list(zip(pts[:-1], pts[1:]))
def dist(p, segs):
    best = 1e9
    for h, t in segs:
        q, f = intersect_point_line(p, h, t); f = min(max(f, 0), 1)
        best = min(best, (p - (h + (t - h) * f)).length)
    return best
spine = [(L[k][2], P + k) for k in ('Hips', 'Spine', 'Spine1', 'Spine2')]
gi = {g.name: g.index for g in mesh.vertex_groups}
mw = mesh.matrix_world
moved = 0
ARMPIT = {s: L[s + 'Arm'][2] - 0.03 for s in ('Left', 'Right')}
def chain_x(z, side):
    pts = [L[side + k] for k in ('Arm', 'ForeArm', 'Hand', 'Hand_End')]
    for (x0, _, z0), (x1, _, z1) in zip(pts[:-1], pts[1:]):
        if min(z0, z1) <= z <= max(z0, z1) and z0 != z1:
            return x0 + (x1 - x0) * (z - z0) / (z1 - z0)
    return pts[-1][0] if z < pts[-1][2] else pts[0][0]
def keep(p, side):
    if dist(p, chain(side)) > 0.09: return False
    if p.z >= ARMPIT[side]: return True
    sx = 1 if side == 'Left' else -1
    return sx * p.x >= abs(chain_x(p.z, side)) - R
for side in ('Left', 'Right'):
    names = [P + side + k for k in ('Arm', 'ForeArm', 'Hand')]
    idx = {gi[n] for n in names if n in gi}
    segs = chain(side)
    for v in mesh.data.vertices:
        ws = [(g.group, g.weight) for g in v.groups if g.group in idx and g.weight > 0]
        if not ws: continue
        p = mw @ v.co
        if keep(p, side): continue
        tot = sum(w for _, w in ws)
        for g, _ in ws: mesh.vertex_groups[g].remove([v.index])
        tgt = min(spine, key=lambda s: abs(s[0] - p.z))[1]
        mesh.vertex_groups[tgt].add([v.index], tot, 'ADD')
        moved += 1
print('ARMFIX moved', moved, 'R', R)
bpy.context.view_layer.objects.active = mesh
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.vertex_group_normalize_all(group_select_mode='BONE_DEFORM', lock_active=False)
bpy.ops.wm.save_mainfile(filepath=os.path.join(wd, 'rigged.blend'))
