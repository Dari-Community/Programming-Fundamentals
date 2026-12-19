"""Cycles CPU close-ups of the rigged model's head with each face texture swapped in (rest pose or a clip frame).
usage: blender -b --python face_check.py -- rigged.glb facedir who outdir [px=300] [faces=all] [views=front,q]"""
import os, sys, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'blender'))
from common import *
a = args(); src, fdir, who, outd = a[:4]; px = int(a[4]) if len(a) > 4 else 300
FACES = a[5].split(',') if len(a) > 5 and a[5] != 'all' else ['neutral','smile','smile_blink','grin','grin_blink','laugh','blink','sad','sad_blink','surprised']
VIEWS = a[6].split(',') if len(a) > 6 else ['front', 'q']
reset(); new, meshes = import_glb(src)
rig = [o for o in new if o.type == 'ARMATURE']
if rig and rig[0].animation_data: rig[0].animation_data.action = None
for o in new:
    if o.animation_data:
        for tr in o.animation_data.nla_tracks: tr.mute = True
bpy.context.scene.frame_set(0)
if rig:
    for pb in rig[0].pose.bones: pb.matrix_basis.identity()
mn, mx = world_bounds(meshes[0]); H = mx.z - mn.z
cz = mn.z + 0.85 * H
img_node = None
for n in meshes[0].active_material.node_tree.nodes:
    if n.type == 'BSDF_PRINCIPLED':
        img_node = n.inputs['Base Color'].links[0].from_node
        if os.environ.get('NONORMAL') and n.inputs['Normal'].links:
            meshes[0].active_material.node_tree.links.remove(n.inputs['Normal'].links[0])
        if os.environ.get('NORMALMAP') and n.inputs['Normal'].links:   # swap in an edited normal map
            nm = n.inputs['Normal'].links[0].from_node.inputs['Color'].links[0].from_node
            nm.image = bpy.data.images.load(os.environ['NORMALMAP']); nm.image.colorspace_settings.name = 'Non-Color'
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 10; sc.cycles.use_denoising = False; sc.cycles.threads = 1
sc.render.resolution_x = sc.render.resolution_y = px
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 1.1
w.node_tree.nodes['Background'].inputs[0].default_value = (0.92, 0.92, 0.95, 1)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 0.36 * H
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun); sun.rotation_euler = (math.radians(50), 0, math.radians(-15)); sun.data.energy = 2.5
os.makedirs(outd, exist_ok=True)
for f in FACES:
    im = bpy.data.images.load(os.path.join(fdir, f'{who}-face-{f}.jpg')); img_node.image = im
    for v in VIEWS:
        ang = 0 if v == 'front' else math.radians(30); d = 4
        cam.location = (d * math.sin(ang), -d * math.cos(ang), cz); cam.rotation_euler = (math.radians(90), 0, ang)
        sc.render.filepath = os.path.join(outd, f'{f}_{v}.png'); bpy.ops.render.render(write_still=True)
    print('DONE', f)
