"""Step 4: export skinned mesh + textures + every clip as a GLB (Y-up, no cameras/lights).
usage: blender -b animated.blend --python step4_export.py -- out.glb [tex_px=1024]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
a = args(); out = a[0]; px = int(a[1]) if len(a) > 1 else 1024
for o in list(bpy.data.objects):
    if o.type in ('CAMERA', 'LIGHT'): bpy.data.objects.remove(o)
for img in bpy.data.images:
    if img.size[0] > px:
        img.scale(px, px)
rig = bpy.data.objects['Armature']
for tr in rig.animation_data.nla_tracks: tr.mute = False
rig.animation_data.action = None
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', use_selection=False,
    export_yup=True, export_apply=False, export_cameras=False, export_lights=False,
    export_skins=True, export_animations=True, export_animation_mode='ACTIONS',
    export_force_sampling=True, export_frame_step=1, export_optimize_animation_size=os.environ.get("OPT","1")=="1",
    export_anim_single_armature=True, export_reset_pose_bones=True,
    export_def_bones=True, export_leaf_bone=False, export_influence_nb=4, export_all_influences=False,
    export_image_format='AUTO', export_jpeg_quality=88, export_materials='EXPORT',
    export_texcoords=True, export_normals=True, export_tangents=False)
print('EXPORTED', out, os.path.getsize(out))
