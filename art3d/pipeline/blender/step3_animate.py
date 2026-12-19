"""Step 3: bake the clips onto the rig. usage: blender -b rigged.blend --python step3_animate.py -- work_dir [clip ...]"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import importlib, clips
a = args(); wd = a[0]; names = a[1:] or None
rig = bpy.data.objects['Armature']
info = clips.bake(rig, names)
for k, v in info.items(): print('CLIP', k, '%.2fs' % v[0], v[1], 'frames')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(wd, 'animated.blend'))
print('SAVED')
