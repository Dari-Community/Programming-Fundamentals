"""Procedural keyframe clips for the Mixamo-named rig (works with or without tail / ear bones).
Each clip is a function  pose(t) -> Pose  that is baked every frame into its own Action + NLA track.
Axes are ARMATURE space: x = character's left, y = backward, z = up (character faces -Y).
Sign cheat-sheet (degrees):
  Spine/Neck/Head  x+ = lean/nod forward, x- = look up;  y+ = lean to his left;  z+ = turn to his left
  LeftArm   y- = raise sideways, x- = swing forward;   RightArm mirror: y+ = raise
  ForeArm   same axes as the arm (bend toward the body front = x-)
  UpLeg     x- = thigh forward;  Leg x+ = knee bend;  Foot x- = toes up
  Tail      z = swish sideways (around the up axis), 'lift' = raise the bone off the floor
  Ears      x- = flatten back,  y = tilt outward (Left y+, Right y-)
"""
import math, bpy
from mathutils import Vector, Quaternion
from animlib import P, local_quat, pb, reset_pose

FPS = 30
TAU = 2 * math.pi
def sin(t, period, phase=0.0): return math.sin(TAU * (t / period - phase))
def cos(t, period, phase=0.0): return math.cos(TAU * (t / period - phase))
def clamp01(x): return max(0.0, min(1.0, x))
def smooth(x): x = clamp01(x); return x * x * (3 - 2 * x)
def ease_out(x): x = clamp01(x); return 1 - (1 - x) ** 3
def ease_in(x): x = clamp01(x); return x ** 3
def ease_out_back(x, s=1.9): x = clamp01(x) - 1; return 1 + (s + 1) * x ** 3 + s * x ** 2
EASE = {'io': smooth, 'out': ease_out, 'in': ease_in, 'back': ease_out_back, 'lin': clamp01}

def keys(t, ks):
    """pose-to-pose track. ks = [(time, value[, ease into this key])] sorted. Holds outside the range."""
    if t <= ks[0][0]: return ks[0][1]
    for a, b in zip(ks, ks[1:]):
        if t <= b[0]:
            e = EASE[b[2] if len(b) > 2 else 'io']((t - a[0]) / (b[0] - a[0]))
            return a[1] + (b[1] - a[1]) * e
    return ks[-1][1]

class Pose(dict):
    """{(bone, axis): degrees}, plus 'loc' (armature-space hips offset) and 'squash' (z scale, volume kept)."""
    def add(self, bone, axis, deg):
        self[(bone, axis)] = self.get((bone, axis), 0.0) + deg; return self
    def addv(self, bone, **ax):
        for a, d in ax.items(): self.add(bone, a, d)
        return self
    def mix(self, other, w):
        out = Pose()
        for k in set(self) | set(other):
            if k in ('loc',):
                a = self.get(k, (0, 0, 0)); b = other.get(k, (0, 0, 0)); out[k] = tuple(x + (y - x) * w for x, y in zip(a, b))
            elif k == 'squash':
                a = self.get(k, 1.0); b = other.get(k, 1.0); out[k] = a + (b - a) * w
            else:
                a = self.get(k, 0.0); b = other.get(k, 0.0); out[k] = a + (b - a) * w
        return out

class Ctx:
    def __init__(self, rig):
        self.rig = rig
        self.tail = sorted([b.name[len(P):] for b in rig.data.bones if b.name.startswith(P + 'Tail')], key=lambda n: int(n[4:]))
        self.ears = [n for n in ('LeftEar', 'RightEar') if (P + n) in rig.data.bones]
        self.hips_h = rig.data.bones[P + 'Hips'].head_local.z
        self.lift_axis = {}
        for n in self.tail + self.ears:
            b = rig.data.bones[P + n]; d = (b.tail_local - b.head_local).normalized()
            a = d.cross(Vector((0, 0, 1)))
            self.lift_axis[n] = a.normalized() if a.length > 1e-4 else Vector((1, 0, 0))

# ------------------------------------------------------------------ shared building blocks
def base_idle(c, t, amp=1.0, T=3.0):
    """The calm 'alive' layer (loops every T s). Every clip starts/ends near base_idle(t=0)."""
    p = Pose()
    br = sin(t, T)                         # breathing
    p.addv('Spine1', x=-1.2 * br * amp); p.addv('Spine2', x=-1.6 * br * amp)
    p.addv('LeftShoulder', z=0.8 * br * amp); p.addv('RightShoulder', z=-0.8 * br * amp)
    sw = sin(t, T, 0.25)                   # side sway, upper body lags the hips (overlap)
    p.addv('Hips', y=1.6 * sw * amp)
    p['loc'] = (0.004 * sw * amp, 0, -0.003 * (0.5 + 0.5 * br) * amp)
    p.addv('Spine', y=-1.0 * sin(t, T, 0.32) * amp)
    p.addv('Spine2', y=-0.8 * sin(t, T, 0.40) * amp)
    p.addv('Neck', y=-0.6 * sin(t, T, 0.45) * amp)
    p.addv('Head', y=2.0 * sin(t, T, 0.5) * amp, z=2.5 * sin(t, T, 0.1) * amp, x=-1.0 * br * amp)
    # arms hang a touch closer than the A-pose and drift with the breath
    for s, sg in (('Left', 1), ('Right', -1)):
        p.addv(f'{s}Arm', y=sg * (10 + 1.5 * br) * amp, x=-2 * sin(t, T, 0.3 if sg > 0 else 0.8) * amp)
        p.addv(f'{s}ForeArm', x=-6 * amp - 2 * sin(t, T, 0.4 if sg > 0 else 0.9) * amp)
        p.addv(f'{s}Hand', x=-3 * sin(t, T, 0.5) * amp)
        p.addv(f'{s}UpLeg', y=-1.6 * sw * amp)      # keep feet planted against the hip roll
    tail_wave(c, p, t, T=T, amp=amp)
    return p

def tail_wave(c, p, t, T=3.0, amp=1.0, swish=14.0, lag=0.09, lift=4.0, cycles=1):
    n = len(c.tail)
    for i, b in enumerate(c.tail):
        k = (i + 1) / n
        p.add(b, 'z', amp * swish * (0.35 + 0.65 * k) * sin(t, T / cycles, 0.1 + i * lag))
        p.add(b, 'lift', amp * lift * k * (0.6 + 0.4 * sin(t, T / cycles, 0.35 + i * lag)))

def ears(c, p, x=0.0, out=0.0, twitch_l=0.0, twitch_r=0.0):
    if 'LeftEar' in c.ears: p.addv('LeftEar', x=x + twitch_l, y=out)
    if 'RightEar' in c.ears: p.addv('RightEar', x=x + twitch_r, y=-out)

def twitch(t, at, dur=0.28, deg=-18):
    """quick double flick starting at time `at`."""
    u = (t - at) / dur
    if u < 0 or u > 1: return 0.0
    return deg * math.sin(u * TAU) * (1 - u) * 1.4 if u < 1 else 0.0

def squash_legs(p, d):
    """bend knees by d (0..1) keeping feet roughly flat (hips also needs to drop)."""
    for s in ('Left', 'Right'):
        p.addv(f'{s}UpLeg', x=-38 * d); p.addv(f'{s}Leg', x=70 * d); p.addv(f'{s}Foot', x=-32 * d)

# ------------------------------------------------------------------ clips
def idle_1(c, t):
    p = base_idle(c, t)
    ears(c, p, twitch_l=twitch(t, 1.05), twitch_r=twitch(t, 2.25, 0.24, -12))
    return p

def cheer_1(c, t):
    D = 1.8
    p = base_idle(c, t)
    # vertical: anticipation dip -> launch -> ballistic arc -> landing squash -> settle
    t_take, t_land, apex = 0.32, 0.86, 0.17
    if t < t_take:
        z = keys(t, [(0, 0), (0.24, -0.055, 'out'), (t_take, -0.03, 'in')])
    elif t < t_land:
        u = (t - t_take) / (t_land - t_take)
        z = -0.03 * (1 - u) + 4 * apex * u * (1 - u)
    else:
        z = keys(t, [(t_land, 0), (0.98, -0.06, 'out'), (1.16, 0.008, 'io'), (1.38, -0.006, 'io'), (1.6, 0, 'io')])
    sq = keys(t, [(0, 1), (0.24, 0.9, 'out'), (0.34, 1.08, 'out'), (0.55, 1.0), (t_land - 0.02, 1.06, 'in'),
                  (0.95, 0.84, 'out'), (1.12, 1.04, 'io'), (1.3, 0.98, 'io'), (1.48, 1.0)])
    bend = keys(t, [(0, 0), (0.24, 0.85, 'out'), (0.36, 0.0, 'out'), (0.6, 0.35, 'io'), (t_land, 0.05, 'in'),
                    (0.98, 0.9, 'out'), (1.18, 0.0, 'io'), (1.4, 0.12), (1.6, 0)])
    squash_legs(p, bend)
    lx, ly, lz = p['loc']; p['loc'] = (lx, ly, lz + z); p['squash'] = sq
    # spine: lean in for the dip, arch back on the way up
    lean = keys(t, [(0, 0), (0.24, 16, 'out'), (0.4, -12, 'out'), (0.75, -8), (0.98, 10, 'out'), (1.25, -2), (1.6, 0)])
    p.addv('Spine', x=lean * 0.45); p.addv('Spine1', x=lean * 0.35); p.addv('Spine2', x=lean * 0.3)
    # head lags the spine and tilts back with joy
    hx = keys(t, [(0, 0), (0.28, 10, 'out'), (0.48, -18, 'out'), (0.8, -15), (1.02, 8, 'out'), (1.3, -4), (1.75, 0)])
    hz = keys(t, [(0, 0), (0.45, 10, 'io'), (0.9, -6), (1.4, 3), (1.8, 0)])
    p.addv('Neck', x=hx * 0.35); p.addv('Head', x=hx * 0.65, y=hz)
    # arms: swing back on the dip, punch straight up on take-off, flop down after landing
    up = keys(t, [(0, 0), (0.22, -0.18, 'out'), (0.44, 1.0, 'back'), (0.9, 0.95), (1.1, 0.8, 'io'), (1.6, 0.0, 'io'), (1.8, 0)])
    back = keys(t, [(0, 0), (0.22, 1, 'out'), (0.4, 0, 'out'), (1.8, 0)])
    elbow = keys(t, [(0, 0), (0.3, 30), (0.5, 5, 'out'), (0.95, 25, 'out'), (1.2, 10), (1.8, 0)])
    pump = keys(t, [(0.44, 0), (0.6, 1), (0.74, 0), (0.86, 1)])  # little fist pumps at the top
    for s, sg in (('Left', 1), ('Right', -1)):
        # big-head chibi: straight-up arms hide behind the head, so throw them into a wide V, a bit forward
        p.addv(f'{s}Arm', y=-sg * 108 * up, x=35 * back - 22 * up - 6 * pump * (up > 0.5))
        p.addv(f'{s}ForeArm', y=-sg * (12 * up + elbow * 0.5), x=-elbow * 0.6)
        p.addv(f'{s}Hand', y=-sg * 10 * up)
        p.addv(f'{s}Shoulder', y=-sg * 12 * up)
    # tail whip: a delayed, amplified copy of the body's vertical motion (follow-through)
    for i, b in enumerate(c.tail):
        k = (i + 1) / max(1, len(c.tail)); d = 0.06 * (i + 1)
        w = keys(t - d, [(0, 0), (0.25, -25), (0.5, 55, 'out'), (0.85, 30), (1.05, -20, 'out'), (1.3, 10), (1.7, 0)])
        s = keys(t - d, [(0, 0), (0.45, 25, 'out'), (0.9, -20), (1.25, 12), (1.7, 0)])
        p.add(b, 'lift', w * (0.4 + 0.6 * k)); p.add(b, 'z', s * k)
    eu = keys(t, [(0, 0), (0.25, -10), (0.45, 22, 'out'), (0.9, 15), (1.0, -25, 'out'), (1.3, 6), (1.7, 0)])
    ears(c, p, x=eu * 0.6, out=-eu * 0.3)
    return p

def wave_1(c, t):
    D = 2.0
    p = base_idle(c, t)
    raise_ = keys(t, [(0, 0), (0.32, 1.0, 'back'), (1.55, 1.0), (1.95, 0, 'io')])
    wv = math.sin(TAU * (t - 0.32) / 0.42) if 0.3 < t < 1.6 else 0.0
    wv *= smooth((t - 0.3) / 0.15) * smooth((1.6 - t) / 0.2)
    p.addv('RightShoulder', y=12 * raise_, z=-4 * raise_)
    p.addv('RightArm', y=70 * raise_, x=-22 * raise_)                        # elbow out to the side, a bit forward
    p.addv('RightForeArm', y=48 * raise_ + 24 * wv, x=-12 * raise_)       # forearm up beside the face, wave side to side
    p.addv('RightHand', y=12 * raise_ + 16 * math.sin(TAU * (t - 0.38) / 0.42) * (raise_ > 0.5) * smooth((1.6 - t) / 0.2))
    p.addv('Spine', y=4 * raise_); p.addv('Spine2', y=3 * raise_ + 1.2 * wv)
    p.addv('Head', y=-9 * raise_ + 2 * wv, z=-6 * raise_, x=-5 * raise_)
    p.addv('LeftArm', y=4 * raise_, x=-3 * raise_); p.addv('LeftForeArm', x=-10 * raise_)
    p.addv('Hips', y=-2.5 * raise_)
    tail_wave(c, p, t, T=2.0, amp=raise_, swish=16, cycles=2)
    e = keys(t, [(0, 0), (0.3, 1, 'back'), (1.6, 1), (1.95, 0)])
    ears(c, p, x=8 * e, out=6 * e, twitch_l=twitch(t, 1.1, 0.25, -12))
    return p

def dance_1(c, t):
    T = 3.0; beat = T / 4          # 4 beats per loop: step L, together, step R, together
    p = base_idle(c, t, amp=0.4)
    sway = math.sin(TAU * t / (T / 2) * 0.5 * 1.0 * 2 / 2)  # one full side-to-side per 3 s
    sway = math.sin(TAU * t / T)
    bounce = abs(math.sin(math.pi * t / beat))             # 0 on each beat (the 'down')
    down = 1 - bounce
    lx = 0.05 * sway
    p['loc'] = (lx, 0, -0.035 * down ** 2 + 0.01 * bounce)
    p['squash'] = 1.0 - 0.05 * down ** 3 + 0.02 * bounce ** 4
    squash_legs(p, 0.45 * down ** 2)
    # the leading leg lifts while travelling (knee up) on beats 1 and 3
    for s, sg in (('Left', 1), ('Right', -1)):
        lift = max(0.0, sg * math.sin(TAU * t / T)) * bounce
        p.addv(f'{s}UpLeg', x=-28 * lift, y=sg * 6 * lift); p.addv(f'{s}Leg', x=45 * lift); p.addv(f'{s}Foot', x=-12 * lift)
    p.addv('Hips', y=-7 * sway, z=6 * math.sin(TAU * t / T - 0.6))
    p.addv('Spine', y=6 * math.sin(TAU * t / T - 0.5)); p.addv('Spine2', y=5 * math.sin(TAU * t / T - 0.9), z=-6 * sway)
    p.addv('Head', y=-10 * math.sin(TAU * t / T - 1.3), x=-5 * bounce + 3, z=8 * math.sin(TAU * t / T - 1.1))
    # arms: bent 'running man' swings, alternating, pumping on the beat
    for s, sg in (('Left', 1), ('Right', -1)):
        ph = math.sin(TAU * t / T * 2 + (0 if sg > 0 else math.pi))
        p.addv(f'{s}Arm', y=-sg * (38 + 22 * bounce), x=-40 * ph)
        p.addv(f'{s}ForeArm', x=-70 - 10 * down, y=-sg * 10)
        p.addv(f'{s}Hand', x=-15 * math.sin(TAU * t / T * 2 - 0.8 + (0 if sg > 0 else math.pi)))
    tail_wave(c, p, t, T=T, amp=1.0, swish=26, lag=0.12, lift=10)
    ears(c, p, x=6 * math.sin(TAU * t / beat * 0.5 - 1.2), out=5)
    return p

def sad_1(c, t):
    p = base_idle(c, t, amp=keys(t, [(0, 1), (1.6, 0.35)]))
    sigh = keys(t, [(0, 0), (0.35, 1, 'io'), (0.6, 1), (1.3, 0, 'in')])        # small in-breath first
    d = keys(t, [(0, 0), (0.45, -0.08, 'io'), (1.35, 1.0, 'out'), (1.65, 0.95, 'io'), (2.0, 1.0, 'io')])
    p.addv('Spine2', x=-4 * sigh); p.addv('Head', x=-5 * sigh)
    p.addv('Spine', x=6 * d); p.addv('Spine1', x=6 * d); p.addv('Spine2', x=6 * d)
    hd = keys(t, [(0, 0), (0.6, -0.05), (1.5, 1.0, 'out'), (1.75, 0.92, 'io'), (2.0, 1.0)])   # head lags the body
    p.addv('Neck', x=8 * hd); p.addv('Head', x=17 * hd, y=-8 * hd, z=-7 * hd)
    squash_legs(p, 0.15 * d)
    lx, ly, lz = p['loc']; p['loc'] = (lx, ly, lz - 0.012 * d)
    for s, sg in (('Left', 1), ('Right', -1)):
        p.addv(f'{s}Shoulder', x=8 * d, y=sg * 6 * d)     # shoulders roll forward and drop
        p.addv(f'{s}Arm', y=sg * 14 * d, x=-10 * d)
        p.addv(f'{s}ForeArm', x=-20 * d, z=sg * 10 * d)
        p.addv(f'{s}Hand', x=-8 * d)
    # tail: goes limp, tip curls in toward the feet
    for i, b in enumerate(c.tail):
        k = (i + 1) / max(1, len(c.tail)); dd = keys(t - 0.08 * i, [(0, 0), (0.5, -0.1), (1.5, 1, 'out'), (2.0, 1)])
        p.add(b, 'lift', -6 * dd * k); p.add(b, 'z', -10 * dd * k)
    ears(c, p, x=-30 * hd, out=22 * hd)
    return p

CLIPS = {  # name: (function, duration s, loops)
    'idle_1': (idle_1, 3.0, True),
    'cheer_1': (cheer_1, 1.8, False),
    'wave_1': (wave_1, 2.0, False),
    'dance_1': (dance_1, 3.0, True),
    'sad_1': (sad_1, 2.0, False),
}

# ------------------------------------------------------------------ baking
def apply_pose(c, pose):
    rig = c.rig; reset_pose(rig)
    per = {}
    for k, v in pose.items():
        if isinstance(k, tuple): per.setdefault(k[0], []).append((k[1], v))
    order = {'y': 0, 'x': 1, 'lift': 1, 'z': 2}
    for b, rots in per.items():
        if (P + b) not in rig.data.bones: continue
        rots = sorted(rots, key=lambda r: order[r[0]])
        rr = [(c.lift_axis[b] if a == 'lift' else a, d) for a, d in rots if abs(d) > 1e-6]
        pb(rig, b).rotation_quaternion = local_quat(rig, b, rr)
    hb = rig.data.bones[P + 'Hips']; hp = pb(rig, 'Hips')
    s = pose.get('squash', 1.0); k = 1 / math.sqrt(s)
    off = Vector(pose.get('loc', (0, 0, 0))) + Vector((0, 0, -c.hips_h * (1 - s)))   # keep the feet on the floor
    hp.location = hb.matrix_local.to_3x3().inverted() @ off
    hp.scale = (k, s, k)    # Hips' local Y is world up

def bake(rig, names=None, fps=FPS):
    c = Ctx(rig)
    sc = bpy.context.scene; sc.render.fps = fps
    if rig.animation_data is None: rig.animation_data_create()
    ad = rig.animation_data
    for tr in list(ad.nla_tracks): ad.nla_tracks.remove(tr)
    info = {}
    for name, (fn, dur, loop) in CLIPS.items():
        if names and name not in names: continue
        act = bpy.data.actions.get(name)
        if act: bpy.data.actions.remove(act)
        act = bpy.data.actions.new(name); act.use_fake_user = True
        ad.action = act
        n = int(round(dur * fps))
        for f in range(n + 1):
            t = f / fps
            if loop and f == n: t = 0.0          # exact seam
            pose = fn(c, t)
            apply_pose(c, pose)
            for p in rig.pose.bones:
                p.keyframe_insert('rotation_quaternion', frame=f)
                if p.name == P + 'Hips':
                    p.keyframe_insert('location', frame=f); p.keyframe_insert('scale', frame=f)
        for fc in act.fcurves:
            for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'
        ad.action = None
        tr = ad.nla_tracks.new(); tr.name = name
        st = tr.strips.new(name, 0, act); st.name = name
        tr.mute = True
        info[name] = (n / fps, n + 1)
    reset_pose(rig)
    return info
