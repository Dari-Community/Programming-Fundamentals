"""Re-bake every clip in clips.py onto an existing rigged GLB (keeps its mesh, skin and textures).
usage: blender -b --python rebake.py -- in-rigged.glb out.glb [clip ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import clips
a = args(); src, out = a[0], a[1]; names = a[2:] or None
reset()
new, meshes = import_glb(src)
rig = [o for o in new if o.type == 'ARMATURE'][0]
rig.name = 'Armature'
for act in list(bpy.data.actions): bpy.data.actions.remove(act)
if rig.animation_data:
    for tr in list(rig.animation_data.nla_tracks): rig.animation_data.nla_tracks.remove(tr)
    rig.animation_data.action = None
print('BONES', len(rig.data.bones), 'TAIL/EARS', [b.name for b in rig.data.bones if 'Tail' in b.name or 'Ear' in b.name])
info = clips.bake(rig, names)
for k, v in info.items(): print('CLIP', k, '%.2fs' % v[0])
for tr in rig.animation_data.nla_tracks: tr.mute = False
rig.animation_data.action = None
bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', export_yup=True, export_apply=False, export_cameras=False, export_lights=False,
    export_skins=True, export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
    export_frame_step=1, export_optimize_animation_size=True, export_anim_single_armature=True,
    export_reset_pose_bones=True, export_def_bones=False, export_leaf_bone=False, export_influence_nb=4,
    export_image_format='AUTO', export_jpeg_quality=88, export_materials='EXPORT', export_texcoords=True,
    export_normals=True, export_tangents=False)
print('EXPORTED', out, os.path.getsize(out))
