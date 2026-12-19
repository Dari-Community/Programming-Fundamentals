"""Shared helpers for the Blender character pipeline (Blender 4.3, headless)."""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
PYLIB = os.path.join(HERE, 'pylib')
if PYLIB not in sys.path:
    sys.path.insert(0, PYLIB)          # numpy for Blender's bundled python 3.13 (glTF importer needs it)
import bpy
from mathutils import Vector

def args():
    a = sys.argv
    return a[a.index('--') + 1:] if '--' in a else []

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def import_glb(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == 'MESH']
    return new, meshes

def world_bounds(obj):
    mw = obj.matrix_world
    vs = [mw @ v.co for v in obj.data.vertices]
    mn = Vector([min(v[i] for v in vs) for i in range(3)])
    mx = Vector([max(v[i] for v in vs) for i in range(3)])
    return mn, mx
