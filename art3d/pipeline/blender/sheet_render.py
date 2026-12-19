"""Cycles CPU stills of clips for a quick visual check.
usage: blender -b --python sheet_render.py -- rigged.glb outdir clip1,clip2 0.25,0.5,0.8 [px=220]"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
a = args(); src, outd, clipl, fr = a[0], a[1], a[2].split(','), [float(x) for x in a[3].split(',')]; px = int(a[4]) if len(a) > 4 else 220
reset(); new, meshes = import_glb(src)
rig = [o for o in new if o.type == 'ARMATURE'][0]
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 6; sc.cycles.use_denoising = False
sc.render.resolution_x = sc.render.resolution_y = px; sc.render.film_transparent = False
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
w.node_tree.nodes['Background'].inputs[0].default_value = (0.92, 0.92, 0.95, 1)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.35
ang = math.radians(25); d = 4
cam.location = (d * math.sin(ang) * -1 * -1, -d * math.cos(ang), 0.55); cam.rotation_euler = (math.radians(90), 0, ang)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun); sun.rotation_euler = (math.radians(40), 0, math.radians(20)); sun.data.energy = 3
os.makedirs(outd, exist_ok=True)
for cl in clipl:
    act = bpy.data.actions.get(cl) or next(x for x in bpy.data.actions if x.name.startswith(cl + '_') or x.name == cl)
    rig.animation_data_create(); rig.animation_data.action = act
    for tr in rig.animation_data.nla_tracks: tr.mute = True
    f0, f1 = act.frame_range
    for k in fr:
        sc.frame_set(int(f0 + (f1 - f0) * k)); sc.render.filepath = os.path.join(outd, f'{cl}_{int(k*100):03d}.png')
        bpy.ops.render.render(write_still=True)
    print('DONE', cl)
