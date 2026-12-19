"""Pose/keyframe helpers. Rotations are given about ARMATURE-space axes (X = character's left,
Y = back, Z = up) and converted to each bone's local frame, so clip code never depends on bone roll."""
import bpy, math
from mathutils import Vector, Quaternion, Matrix
P = 'mixamorig:'
AX = {'x': Vector((1, 0, 0)), 'y': Vector((0, 1, 0)), 'z': Vector((0, 0, 1))}

def pb(rig, name):
    return rig.pose.bones.get(P + name)

def local_quat(rig, name, rots):
    """rots: list of (axis 'x'|'y'|'z' or Vector, degrees), applied in order, in armature rest space."""
    b = rig.data.bones[P + name]
    R = b.matrix_local.to_3x3()
    Rinv = R.inverted()
    q = Quaternion()
    for ax, deg in rots:
        v = AX[ax] if isinstance(ax, str) else Vector(ax)
        q = Quaternion((Rinv @ v).normalized(), math.radians(deg)) @ q
    return q

def reset_pose(rig):
    for p in rig.pose.bones:
        p.rotation_mode = 'QUATERNION'
        p.rotation_quaternion = Quaternion(); p.location = (0, 0, 0); p.scale = (1, 1, 1)

def set_rot(rig, name, rots):
    p = pb(rig, name)
    if p is None: return None
    p.rotation_mode = 'QUATERNION'
    p.rotation_quaternion = local_quat(rig, name, rots)
    return p

def set_loc_world(rig, name, offset):
    """translate a bone by an armature-space offset (used for Hips)."""
    b = rig.data.bones[P + name]; p = pb(rig, name)
    p.location = b.matrix_local.to_3x3().inverted() @ Vector(offset)
    return p
