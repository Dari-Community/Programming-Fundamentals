"""Step 2: build a Mixamo-named armature from landmarks.json and skin the mesh.
usage: blender -b work/norm.blend --python step2_rig.py -- work_dir [--tail N] [--ears] [--proxy]
writes work_dir/rigged.blend"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bmesh, numpy as np

a = args(); wd = a[0]
NTAIL = int(a[a.index('--tail') + 1]) if '--tail' in a else 0
EARS = '--ears' in a
FORCE_PROXY = '--proxy' in a
P = 'mixamorig:'
L = json.load(open(os.path.join(wd, 'landmarks.json')))
V = lambda k: Vector(L[k])
body = bpy.data.objects['Body']

arm_data = bpy.data.armatures.new('Armature')
rig = bpy.data.objects.new('Armature', arm_data)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
eb = arm_data.edit_bones
def bone(name, head, tail, parent=None, connect=False, roll_up=Vector((0, -1, 0)), deform=True):
    b = eb.new(P + name); b.head = head; b.tail = tail
    if parent: b.parent = eb[P + parent]; b.use_connect = connect
    d = (tail - head).normalized()
    up = roll_up if abs(d.dot(roll_up)) < 0.9 else Vector((0, 0, 1))
    b.align_roll(up); b.use_deform = deform
    return b
bone('Hips', V('Hips'), V('Spine'))
bone('Spine', V('Spine'), V('Spine1'), 'Hips', True)
bone('Spine1', V('Spine1'), V('Spine2'), 'Spine', True)
bone('Spine2', V('Spine2'), V('Neck'), 'Spine1', True)
bone('Neck', V('Neck'), V('Head'), 'Spine2', True)
bone('Head', V('Head'), V('HeadTop_End'), 'Neck', True)
for s in ('Left', 'Right'):
    bone(f'{s}Shoulder', V(f'{s}Shoulder'), V(f'{s}Arm'), 'Spine2')
    bone(f'{s}Arm', V(f'{s}Arm'), V(f'{s}ForeArm'), f'{s}Shoulder', True)
    bone(f'{s}ForeArm', V(f'{s}ForeArm'), V(f'{s}Hand'), f'{s}Arm', True)
    bone(f'{s}Hand', V(f'{s}Hand'), V(f'{s}Hand_End'), f'{s}ForeArm', True)
    bone(f'{s}UpLeg', V(f'{s}UpLeg'), V(f'{s}Leg'), 'Hips')
    bone(f'{s}Leg', V(f'{s}Leg'), V(f'{s}Foot'), f'{s}UpLeg', True)
    bone(f'{s}Foot', V(f'{s}Foot'), V(f'{s}ToeBase'), f'{s}Leg', True, roll_up=Vector((0, 0, 1)))
    bone(f'{s}ToeBase', V(f'{s}ToeBase'), V(f'{s}Toe_End'), f'{s}Foot', True, roll_up=Vector((0, 0, 1)))
    if EARS and f'{s}Ear' in L:
        bone(f'{s}Ear', V(f'{s}Ear'), V(f'{s}Ear_End'), 'Head')
if NTAIL:
    ch = np.array(L['tail_chain_raw'])
    seg = np.linalg.norm(np.diff(ch, axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(seg)])
    # bones get slightly shorter toward the tip (more resolution where it curls)
    w = np.array([1.0 - 0.35 * i / max(1, NTAIL - 1) for i in range(NTAIL)]); w = np.concatenate([[0], np.cumsum(w)]) / w.sum()
    pts = [Vector(np.array([np.interp(t * cum[-1], cum, ch[:, k]) for k in range(3)])) for t in w]
    for i in range(NTAIL):
        bone(f'Tail{i+1}', pts[i], pts[i + 1], 'Hips' if i == 0 else f'Tail{i}', i > 0, roll_up=Vector((0, 0, 1)))
bpy.ops.object.mode_set(mode='OBJECT')
print('BONES', len(arm_data.bones))

def skin_direct():
    bpy.ops.object.select_all(action='DESELECT')
    body.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    # heat failure leaves vertices with no weights
    n0 = sum(1 for v in body.data.vertices if not any(g.weight > 1e-4 for g in v.groups))
    return n0

def skin_proxy(voxel=0.006):
    prox = body.copy(); prox.data = body.data.copy(); prox.name = 'Proxy'
    bpy.context.scene.collection.objects.link(prox)
    prox.vertex_groups.clear()
    for m in list(prox.modifiers): prox.modifiers.remove(m)
    prox.parent = None
    r = prox.modifiers.new('rm', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel
    bpy.context.view_layer.objects.active = prox
    bpy.ops.object.modifier_apply(modifier='rm')
    bpy.ops.object.select_all(action='DESELECT')
    prox.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    body.vertex_groups.clear()
    for g in prox.vertex_groups: body.vertex_groups.new(name=g.name)
    dt = body.modifiers.new('dt', 'DATA_TRANSFER'); dt.object = prox
    dt.use_vert_data = True; dt.data_types_verts = {'VGROUP_WEIGHTS'}
    dt.vert_mapping = 'POLYINTERP_NEAREST'
    dt.layers_vgroup_select_src = 'ALL'; dt.layers_vgroup_select_dst = 'NAME'
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.modifier_move_to_index(modifier='dt', index=0)
    bpy.ops.object.modifier_apply(modifier='dt')
    bpy.data.objects.remove(prox)
    if not any(m.type == 'ARMATURE' for m in body.modifiers):
        m = body.modifiers.new('Armature', 'ARMATURE'); m.object = rig
    body.parent = rig

zero = None
if not FORCE_PROXY:
    zero = skin_direct()
    print('UNWEIGHTED after heat:', zero)
if FORCE_PROXY or zero > 0.01 * len(body.data.vertices):
    print('FALLBACK: voxel proxy + data transfer')
    for m in list(body.modifiers): body.modifiers.remove(m)
    body.vertex_groups.clear(); body.parent = None
    skin_proxy()

# clean up: smooth a little, limit 4 influences, normalize
bpy.context.view_layer.objects.active = body
bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
bpy.ops.object.vertex_group_smooth(group_select_mode='BONE_DEFORM', factor=0.5, repeat=2)
bpy.ops.object.vertex_group_limit_total(group_select_mode='BONE_DEFORM', limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode='BONE_DEFORM', lock_active=False)
bpy.ops.object.mode_set(mode='OBJECT')
n0 = sum(1 for v in body.data.vertices if not any(g.weight > 1e-4 for g in v.groups))
print('UNWEIGHTED final:', n0)
# weight report per bone
cnt = {g.name: 0 for g in body.vertex_groups}
for v in body.data.vertices:
    if v.groups:
        g = max(v.groups, key=lambda g: g.weight); cnt[body.vertex_groups[g.group].name] += 1
print('DOMINANT', {k.replace(P, ''): c for k, c in cnt.items()})
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(wd, 'rigged.blend'))
print('SAVED')
