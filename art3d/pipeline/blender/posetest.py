"""Render test poses with Cycles CPU. usage: blender -b rigged.blend --python posetest.py -- out.png [--tail]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from animlib import *
a = args(); out = a[0]; TAIL = '--tail' in a
rig = bpy.data.objects['Armature']; body = bpy.data.objects['Body']
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 12; sc.cycles.use_denoising = False
sc.render.resolution_x = 360; sc.render.resolution_y = 400
w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.9, 0.88, 0.85, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
sc.world = w
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 3; sun.rotation_euler = (0.8, 0.2, 0.5); sc.collection.objects.link(sun)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.35
def shoot(view, path):
    import math
    if view == 'front': cam.location = (0, -3, 0.5); cam.rotation_euler = (math.pi / 2, 0, 0)
    if view == 'side': cam.location = (3, 0, 0.5); cam.rotation_euler = (math.pi / 2, 0, math.pi / 2)
    if view == 'back': cam.location = (0.0, 3, 0.5); cam.rotation_euler = (math.pi / 2, 0, math.pi)
    if view == 'q': cam.location = (2.2, -2.2, 0.9); cam.rotation_euler = (math.radians(78), 0, math.radians(45))
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)
poses = {
 'rest': {},
 'armsup': {'LeftArm': [('y', -110)], 'RightArm': [('y', 110)], 'LeftForeArm': [('y', -20)], 'RightForeArm': [('y', 20)],
            'Head': [('z', 35), ('x', -15)], 'Spine1': [('x', -10)], 'Tail2': [('z', 35)], 'Tail3': [('z', 30)], 'Tail4': [('z', 25)]},
 'crouch': {'LeftUpLeg': [('x', -60)], 'RightUpLeg': [('x', -60)], 'LeftLeg': [('x', 100)], 'RightLeg': [('x', 100)],
            'LeftFoot': [('x', -40)], 'RightFoot': [('x', -40)], 'Spine': [('x', 15)], 'Neck': [('y', 25)], 'Head': [('y', 20)],
            'LeftArm': [('x', 60)], 'RightArm': [('x', -60), ('z', 30)], 'Tail1': [('x', -40)], 'Tail2': [('x', -30)], 'LeftEar': [('x', 40)]},
}
VIEWS={'rest':('front','side'),'armsup':('q','back'),'crouch':('side','q')}
sc.render.resolution_x = 500; sc.render.resolution_y = 560
outs = []
for nm, pz in poses.items():
    reset_pose(rig)
    for bn, r in pz.items(): set_rot(rig, bn, r)
    if nm == 'crouch': set_loc_world(rig, 'Hips', (0, 0, -0.07))
    bpy.context.view_layer.update()
    for v in VIEWS.get(nm, ('front', 'side')):
        pth = f'/tmp/pt_{nm}_{v}.png'; shoot(v, pth); outs.append(pth)
open('/tmp/pt_list.txt', 'w').write('\n'.join(outs))
