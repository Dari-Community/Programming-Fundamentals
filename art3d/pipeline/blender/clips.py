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


# ------------------------------------------------------------------ v3 building blocks (Dec 2026: 3+ clips per mood)
LR = (('Left', 1), ('Right', -1))

def add_loc(p, x=0.0, y=0.0, z=0.0):
    lx, ly, lz = p.get('loc', (0, 0, 0)); p['loc'] = (lx + x, ly + y, lz + z)

def jump_track(s, air=0.54, apex=0.17, big=1.0):
    """One cartoon jump. s = time since the anticipation starts (take-off at 0.32 s, lands at 0.32 + air, settled
    0.74 s after landing). Returns (hips z, squash, knee bend 0..1, spine lean deg)."""
    take = 0.32; land = take + air
    if s <= 0 or s >= land + 0.8: return 0.0, 1.0, 0.0, 0.0
    if s < take:
        z = keys(s, [(0, 0), (0.24, -0.055 * big, 'out'), (take, -0.03 * big, 'in')])
    elif s < land:
        u = (s - take) / air; z = -0.03 * big * (1 - u) + 4 * apex * u * (1 - u)
    else:
        z = keys(s, [(land, 0), (land + 0.12, -0.06 * big, 'out'), (land + 0.30, 0.008, 'io'), (land + 0.52, -0.006, 'io'), (land + 0.74, 0, 'io')])
    sq = keys(s, [(0, 1), (0.24, 0.9, 'out'), (0.34, 1.08, 'out'), (take + air * 0.4, 1.0), (land - 0.02, 1.06, 'in'),
                  (land + 0.09, 0.84 + 0.1 * (1 - big), 'out'), (land + 0.26, 1.04, 'io'), (land + 0.44, 0.98, 'io'), (land + 0.62, 1.0)])
    bend = keys(s, [(0, 0), (0.24, 0.85 * big, 'out'), (0.36, 0.0, 'out'), (take + air * 0.5, 0.35, 'io'), (land, 0.05, 'in'),
                    (land + 0.12, 0.9 * big, 'out'), (land + 0.32, 0.0, 'io'), (land + 0.54, 0.12), (land + 0.74, 0)])
    lean = keys(s, [(0, 0), (0.24, 16, 'out'), (0.4, -12, 'out'), (take + air * 0.8, -8), (land + 0.12, 10, 'out'), (land + 0.39, -2), (land + 0.74, 0)])
    return z, sq, bend, lean

def do_jump(p, t, start, air=0.54, apex=0.17, big=1.0, lean_k=1.0):
    z, sq, bend, lean = jump_track(t - start, air, apex, big)
    squash_legs(p, bend); add_loc(p, z=z); p['squash'] = p.get('squash', 1.0) * sq
    p.addv('Spine', x=lean * 0.45 * lean_k); p.addv('Spine1', x=lean * 0.35 * lean_k); p.addv('Spine2', x=lean * 0.3 * lean_k)
    return z

def arms_v(p, up, fwd=22, pump=0.0, spread=108):
    """Both arms thrown up into a wide V (a chibi's straight-up arms would hide behind the head)."""
    for s, sg in LR:
        p.addv(f'{s}Arm', y=-sg * spread * up, x=-fwd * up - 8 * pump)
        p.addv(f'{s}ForeArm', y=-sg * 12 * up)
        p.addv(f'{s}Hand', y=-sg * 10 * up)
        p.addv(f'{s}Shoulder', y=-sg * 12 * up)

def arm_up(p, side, up, pump=0.0, fwd=18):
    sg = 1 if side == 'Left' else -1
    p.addv(f'{side}Arm', y=-sg * 112 * up, x=-fwd * up - 10 * pump)
    p.addv(f'{side}ForeArm', y=-sg * (14 * up - 30 * pump))
    p.addv(f'{side}Hand', y=-sg * 10 * up)
    p.addv(f'{side}Shoulder', y=-sg * 14 * up)

def fist_pump(p, side, amt, pull):
    """'Yes!': forearm up beside the head (like the wave), pulled down sharply by `pull` (0..1): elbow drops, fist
    folds in to the shoulder."""
    sg = 1 if side == 'Left' else -1
    p.addv(f'{side}Shoulder', y=-sg * 10 * amt * (1 - pull))
    p.addv(f'{side}Arm', y=-sg * (72 - 52 * pull) * amt, x=-(20 + 12 * pull) * amt)
    p.addv(f'{side}ForeArm', y=-sg * (55 + 40 * pull) * amt, x=-(10 + 20 * pull) * amt)
    p.addv(f'{side}Hand', y=-sg * 10 * amt)

def clap_arms(p, amt, close):
    """Paws in front of the chest; close=1 paws together, 0 apart. The arm first hangs down (y), then swings forward
    (x), then turns in (z): x on a sideways arm would only twist it."""
    for s, sg in LR:
        p.addv(f'{s}Arm', y=sg * 38 * amt, x=-(70 + 6 * close) * amt, z=-sg * (6 + 14 * close) * amt)
        p.addv(f'{s}ForeArm', x=-(30 + 10 * close) * amt, z=-sg * (30 + 34 * close) * amt)
        p.addv(f'{s}Hand', z=-sg * 12 * amt)

def head(p, x=0.0, y=0.0, z=0.0, neck=0.35):
    p.addv('Neck', x=x * neck, y=y * neck, z=z * neck); p.addv('Head', x=x * (1 - neck), y=y * (1 - neck), z=z * (1 - neck))

def tail_whip(c, p, t, keys_lift, keys_swish, lag=0.06):
    for i, b in enumerate(c.tail):
        k = (i + 1) / max(1, len(c.tail)); d = lag * (i + 1)
        p.add(b, 'lift', keys(t - d, keys_lift) * (0.4 + 0.6 * k)); p.add(b, 'z', keys(t - d, keys_swish) * k)

def chin_hand(p, side, amt, tap=0.0):
    """Paw up under the chin (thinking): arm down and forward, forearm folded up and in."""
    sg = 1 if side == 'Left' else -1
    p.addv(f'{side}Arm', y=sg * 30 * amt, x=-50 * amt, z=-sg * 14 * amt)
    p.addv(f'{side}ForeArm', x=-(112 + 8 * tap) * amt, z=-sg * 36 * amt)
    p.addv(f'{side}Hand', x=(-15 + 14 * tap) * amt)

def hug_self(p, amt, side=None):
    """Paws held together low in front of the tummy (sad, shy). side='Left'/'Right' moves only that arm."""
    for s, sg in LR:
        if side and s != side: continue
        p.addv(f'{s}Arm', y=sg * 36 * amt, x=-30 * amt, z=-sg * 10 * amt)
        p.addv(f'{s}ForeArm', x=-48 * amt, z=-sg * 52 * amt)

# ------------------------------------------------------------------ cheer (2.6-3.2 s, one-shot)
def cheer_1(c, t):
    """The approved jump-and-V cheer, now with two fist pumps at the top and a second little hop."""
    p = base_idle(c, t)
    do_jump(p, t, 0.0)
    do_jump(p, t, 1.55, air=0.34, apex=0.07, big=0.55, lean_k=0.6)
    hx = keys(t, [(0, 0), (0.28, 10, 'out'), (0.48, -18, 'out'), (0.8, -15), (1.02, 8, 'out'), (1.3, -6), (1.62, 4), (1.95, -12, 'out'), (2.45, -4), (2.9, 0)])
    hz = keys(t, [(0, 0), (0.45, 10, 'io'), (0.9, -6), (1.4, 3), (1.9, -8), (2.4, 4), (2.9, 0)])
    head(p, x=hx, y=hz)
    up = keys(t, [(0, 0), (0.22, -0.18, 'out'), (0.44, 1.0, 'back'), (0.9, 0.95), (1.1, 0.8, 'io'), (1.6, 0.55, 'io'), (1.9, 1.0, 'back'), (2.35, 0.9), (2.9, 0.0, 'io')])
    back = keys(t, [(0, 0), (0.22, 1, 'out'), (0.4, 0, 'out'), (2.9, 0)])
    pump = keys(t, [(0.44, 0), (0.6, 1), (0.74, 0), (0.86, 1), (1.0, 0), (1.95, 0), (2.08, 1), (2.2, 0), (2.32, 1), (2.45, 0)])
    arms_v(p, up, pump=pump)
    for s, sg in LR:
        p.addv(f'{s}Arm', x=35 * back)
    tail_whip(c, p, t, [(0, 0), (0.25, -25), (0.5, 55, 'out'), (0.85, 30), (1.05, -20, 'out'), (1.3, 10), (1.75, 30, 'out'), (2.2, -10), (2.9, 0)],
              [(0, 0), (0.45, 25, 'out'), (0.9, -20), (1.25, 12), (1.8, -18), (2.3, 10), (2.9, 0)])
    eu = keys(t, [(0, 0), (0.25, -10), (0.45, 22, 'out'), (0.9, 15), (1.0, -25, 'out'), (1.3, 6), (1.9, 16, 'out'), (2.3, -10), (2.9, 0)])
    ears(c, p, x=eu * 0.6, out=-eu * 0.3)
    return p

def cheer_2(c, t):
    """'Yes!': crouch, a big double fist pump with the right paw, then both paws, a bounce on the knees."""
    p = base_idle(c, t)
    crouch = keys(t, [(0, 0), (0.25, 0.55, 'out'), (0.5, 0.2, 'out'), (0.62, 0.45), (0.75, 0.2), (0.88, 0.45), (1.0, 0.15),
                      (1.6, 0.15), (1.72, 0.5, 'out'), (1.86, 0.15), (1.98, 0.5, 'out'), (2.12, 0.15), (2.6, 0.05), (3.0, 0)])
    squash_legs(p, crouch); add_loc(p, z=-0.05 * crouch); p['squash'] = 1 - 0.06 * crouch
    lean = keys(t, [(0, 0), (0.25, 14, 'out'), (0.55, 4), (1.0, 6), (1.6, 2), (1.75, 12), (2.1, 8), (3.0, 0)])
    p.addv('Spine', x=lean * 0.4); p.addv('Spine1', x=lean * 0.35)
    tw = keys(t, [(0, 0), (0.3, -14, 'out'), (1.1, -10), (1.5, 0), (3.0, 0)])            # body turns into the pump
    p.addv('Spine1', z=tw * 0.5); p.addv('Spine2', z=tw * 0.5)
    r_amt = keys(t, [(0, 0), (0.28, 1, 'back'), (1.3, 1), (1.55, 0.2, 'io'), (2.6, 0.2), (3.0, 0)])
    r_pull = keys(t, [(0, 0), (0.28, 0), (0.42, 1, 'out'), (0.56, 0.1), (0.7, 1, 'out'), (0.84, 0.1), (0.98, 1, 'out'), (1.3, 0.3)])
    fist_pump(p, 'Right', r_amt, r_pull)
    both = keys(t, [(0, 0), (1.45, 0), (1.65, 1, 'back'), (2.5, 1), (2.95, 0, 'io')])
    pull = keys(t, [(1.65, 0), (1.78, 1, 'out'), (1.9, 0.1), (2.02, 1, 'out'), (2.16, 0.1), (2.3, 0.6)])
    fist_pump(p, 'Left', both, pull)
    head(p, x=keys(t, [(0, 0), (0.3, 12, 'out'), (0.5, -10, 'out'), (1.0, -6), (1.6, 6), (1.8, -14, 'out'), (2.4, -8), (3.0, 0)]),
         y=keys(t, [(0, 0), (0.4, -8), (1.3, -6), (1.7, 6), (2.5, 4), (3.0, 0)]))
    tail_whip(c, p, t, [(0, 0), (0.3, 30, 'out'), (0.7, 10), (1.0, 35), (1.7, 40, 'out'), (2.2, 15), (3.0, 0)],
              [(0, 0), (0.5, 30), (1.0, -25), (1.5, 20), (2.0, -25), (2.5, 15), (3.0, 0)], lag=0.07)
    eu = keys(t, [(0, 0), (0.3, 18, 'out'), (1.2, 12), (1.7, 22, 'out'), (2.5, 10), (3.0, 0)])
    ears(c, p, x=eu * 0.6, out=-eu * 0.2, twitch_l=twitch(t, 0.9, 0.24, -12))
    return p

def cheer_3(c, t):
    """Three happy claps, then a jump with both paws thrown up and a wiggle on landing."""
    p = base_idle(c, t)
    clap_on = keys(t, [(0, 0), (0.25, 1, 'back'), (1.2, 1), (1.4, 0.2, 'io')])
    close = 0.0
    for tc in (0.35, 0.68, 1.01):
        u = (t - tc + 0.12) / 0.24
        if 0 <= u <= 1: close = max(close, math.sin(math.pi * u))
    clap_arms(p, clap_on, close)
    bob = sum(max(0.0, math.sin(math.pi * (t - tc + 0.12) / 0.24)) for tc in (0.35, 0.68, 1.01) if 0 <= (t - tc + 0.12) <= 0.24)
    squash_legs(p, 0.18 * bob); add_loc(p, z=-0.012 * bob)
    head(p, x=keys(t, [(0, 0), (0.3, 6), (1.1, 4), (1.35, 0)]) + 3 * bob, y=keys(t, [(0, 0), (0.6, 8), (1.0, -6), (1.4, 0)]))
    do_jump(p, t, 1.2, air=0.56, apex=0.18)
    up = keys(t, [(0, 0), (1.3, 0), (1.48, -0.2, 'out'), (1.66, 1.0, 'back'), (2.3, 0.9), (2.75, 0.0, 'io')])
    arms_v(p, up, pump=keys(t, [(1.7, 0), (1.85, 1), (2.0, 0)]))
    land = 1.2 + 0.32 + 0.56
    wig = math.sin(TAU * (t - land) / 0.3) * smooth((t - land) / 0.1) * smooth((land + 0.75 - t) / 0.2) if land < t < land + 0.75 else 0.0
    p.addv('Hips', z=7 * wig); p.addv('Spine2', z=-6 * wig); p.addv('Head', y=6 * wig)
    hx = keys(t, [(1.2, 0), (1.5, 10, 'out'), (1.7, -18, 'out'), (2.1, -12), (2.4, 4), (2.9, 0)])
    head(p, x=hx)
    tail_whip(c, p, t, [(0, 0), (0.5, 15), (1.2, 10), (1.5, -20), (1.75, 55, 'out'), (2.2, 25), (2.6, 10), (3.0, 0)],
              [(0, 0), (0.4, 15), (0.8, -15), (1.2, 10), (1.8, 25), (2.3, -20), (2.7, 10), (3.0, 0)])
    eu = keys(t, [(0, 0), (0.3, 10), (1.2, 8), (1.5, -10), (1.7, 22, 'out'), (2.3, 12), (3.0, 0)])
    ears(c, p, x=eu * 0.6, out=-eu * 0.3)
    return p

# ------------------------------------------------------------------ celebrate (3.8-4.4 s, one-shot, the big one)
def celebrate_1(c, t):
    """A big jump with a full spin in the air, a ta-da landing with both arms out, then a fist-pump bounce."""
    p = base_idle(c, t)
    air = 0.72
    z = do_jump(p, t, 0.15, air=air, apex=0.24, big=1.15)
    take = 0.15 + 0.32
    spin = keys(t, [(take - 0.05, 0), (take + air, 360, 'io')])
    p.addv('Hips', z=spin)
    up = keys(t, [(0, 0), (0.37, -0.2, 'out'), (0.6, 1.0, 'back'), (take + air - 0.05, 0.85), (take + air + 0.25, 0.55, 'io'),
                  (2.2, 0.6), (2.45, 1.0, 'back'), (3.4, 0.95), (4.1, 0.0, 'io')])
    pump = keys(t, [(2.45, 0), (2.6, 1), (2.75, 0), (2.9, 1), (3.05, 0), (3.2, 1), (3.35, 0)])
    arms_v(p, up, pump=pump, spread=keys(t, [(0, 108), (1.4, 108), (1.7, 80), (2.3, 80), (2.5, 108)]))
    land = take + air
    for k, tb in enumerate((2.45, 2.75, 3.05)):
        u = (t - tb) / 0.3
        if 0 < u < 1:
            b = math.sin(math.pi * u); squash_legs(p, 0.3 * b); add_loc(p, z=-0.02 * b + 0.03 * max(0.0, math.sin(math.pi * u * 2 - math.pi)))
    hx = keys(t, [(0, 0), (0.4, 10, 'out'), (0.65, -20, 'out'), (land, -10), (land + 0.15, 8, 'out'), (land + 0.5, -14), (2.5, -16, 'out'), (3.4, -10), (4.2, 0)])
    head(p, x=hx, y=keys(t, [(0, 0), (land + 0.4, 6), (2.6, -6), (3.0, 6), (3.4, -4), (4.2, 0)]))
    tail_whip(c, p, t, [(0, 0), (0.4, -25), (0.7, 60, 'out'), (1.2, 40), (land + 0.15, -20, 'out'), (2.0, 20), (2.6, 45, 'out'), (3.4, 20), (4.2, 0)],
              [(0, 0), (0.8, 40, 'out'), (1.3, -30), (2.0, 20), (2.6, -25), (3.2, 20), (3.8, -10), (4.2, 0)])
    eu = keys(t, [(0, 0), (0.4, -10), (0.65, 24, 'out'), (land + 0.1, -22, 'out'), (2.0, 8), (2.5, 22, 'out'), (3.5, 10), (4.2, 0)])
    ears(c, p, x=eu * 0.6, out=-eu * 0.3)
    return p

def celebrate_2(c, t):
    """Hop-hop-HOP: two small hops with paws pumping, a big final jump into a V, then a happy wiggle and clap."""
    p = base_idle(c, t)
    do_jump(p, t, 0.0, air=0.34, apex=0.07, big=0.6, lean_k=0.6)
    do_jump(p, t, 0.62, air=0.34, apex=0.08, big=0.6, lean_k=0.6)
    do_jump(p, t, 1.24, air=0.62, apex=0.22, big=1.1)
    pump_l = keys(t, [(0, 0), (0.3, 1, 'back'), (0.62, 0.2), (0.9, 0.3), (1.2, 0.3)])
    pump_r = keys(t, [(0, 0), (0.3, 0.2), (0.62, 0.3), (0.9, 1, 'back'), (1.2, 0.3)])
    arm_up(p, 'Left', pump_l * keys(t, [(1.2, 1), (1.45, 0)])); arm_up(p, 'Right', pump_r * keys(t, [(1.2, 1), (1.45, 0)]))
    up = keys(t, [(1.2, 0), (1.42, -0.2, 'out'), (1.62, 1.0, 'back'), (2.5, 0.9), (2.75, 0.2, 'io')])
    arms_v(p, up, pump=keys(t, [(1.7, 0), (1.85, 1), (2.0, 0), (2.15, 1), (2.3, 0)]))
    clap_on = keys(t, [(2.6, 0), (2.85, 1, 'back'), (3.7, 1), (4.1, 0, 'io')])
    close = 0.0
    for tc in (3.0, 3.3, 3.6):
        u = (t - tc + 0.12) / 0.24
        if 0 <= u <= 1: close = max(close, math.sin(math.pi * u))
    clap_arms(p, clap_on, close)
    land = 1.24 + 0.32 + 0.62
    wig = math.sin(TAU * (t - land) / 0.36) * smooth((t - land) / 0.15) * smooth((land + 1.0 - t) / 0.3) if land < t < land + 1.0 else 0.0
    p.addv('Hips', z=8 * wig, y=4 * wig); p.addv('Spine2', z=-7 * wig); p.addv('Head', y=7 * wig)
    head(p, x=keys(t, [(0, 0), (0.2, -8), (0.6, 4), (0.8, -8), (1.3, 6), (1.6, -20, 'out'), (2.3, -12), (2.9, 4), (3.7, 2), (4.2, 0)]),
         y=keys(t, [(0, 0), (0.3, 8), (0.9, -8), (1.3, 0), (3.0, 6), (3.6, -6), (4.2, 0)]))
    tail_whip(c, p, t, [(0, 0), (0.3, 30), (0.6, 0), (0.9, 30), (1.3, -15), (1.7, 60, 'out'), (2.4, 25), (3.2, 30), (4.2, 0)],
              [(0, 0), (0.4, 25), (1.0, -25), (1.6, 15), (2.3, -25), (2.9, 25), (3.5, -15), (4.2, 0)])
    eu = keys(t, [(0, 0), (0.3, 12), (0.9, 12), (1.4, -10), (1.65, 24, 'out'), (2.6, 12), (4.2, 0)])
    ears(c, p, x=eu * 0.6, out=-eu * 0.3, twitch_r=twitch(t, 3.1, 0.26, -14))
    return p

def celebrate_3(c, t):
    """A victory shimmy: shoulders and hips shake with paws up, a big jump with a half twist and back, arms wide."""
    p = base_idle(c, t)
    shim_on = keys(t, [(0, 0), (0.25, 1, 'back'), (1.5, 1), (1.7, 0.3)])
    sh = math.sin(TAU * t / 0.25) * shim_on
    p.addv('Spine1', z=7 * sh); p.addv('Spine2', z=9 * sh); p.addv('Hips', z=-6 * sh)
    for s, sg in LR:
        p.addv(f'{s}Shoulder', z=sg * 6 * sh)
    squash_legs(p, 0.25 * shim_on); add_loc(p, z=-0.018 * shim_on + 0.008 * abs(sh))
    up_s = keys(t, [(0, 0), (0.3, 0.7, 'back'), (1.4, 0.7), (1.6, 0.2)])
    for s, sg in LR:
        p.addv(f'{s}Arm', y=-sg * 85 * up_s, x=-30 * up_s)
        p.addv(f'{s}ForeArm', y=-sg * 55 * up_s, x=-20 * up_s)
    head(p, x=keys(t, [(0, 0), (0.3, -6), (1.5, -6), (1.8, 8, 'out'), (2.0, -20, 'out'), (2.8, -10), (3.4, 0), (4.2, 0)]),
         y=6 * math.sin(TAU * t / 0.5) * shim_on)
    air = 0.66
    do_jump(p, t, 1.55, air=air, apex=0.21, big=1.1)
    take = 1.55 + 0.32
    p.addv('Hips', z=keys(t, [(take - 0.02, 0), (take + air * 0.5, 120, 'out'), (take + air, 0, 'in')]))
    up = keys(t, [(1.5, 0), (1.72, -0.2, 'out'), (1.95, 1.0, 'back'), (take + air, 0.8), (3.0, 0.0, 'io')])
    arms_v(p, up)
    wide = keys(t, [(take + air - 0.05, 0), (take + air + 0.3, 1, 'back'), (3.7, 1), (4.2, 0, 'io')])   # ta-da
    for s, sg in LR:
        p.addv(f'{s}Arm', y=-sg * 62 * wide, x=-26 * wide); p.addv(f'{s}ForeArm', y=-sg * 14 * wide); p.addv(f'{s}Hand', y=-sg * 25 * wide)
    p.addv('Spine2', x=-6 * wide); head(p, x=-8 * wide, y=-5 * wide)
    tail_whip(c, p, t, [(0, 0), (0.5, 25), (1.5, 25), (1.8, -20), (2.1, 60, 'out'), (2.8, 30), (3.6, 15), (4.2, 0)],
              [(0, 0), (0.25, 20), (0.5, -20), (0.75, 20), (1.0, -20), (1.25, 20), (1.5, -10), (2.5, 25), (3.3, -15), (4.2, 0)])
    eu = keys(t, [(0, 0), (0.3, 12), (1.5, 12), (1.8, -12), (2.0, 24, 'out'), (3.0, 12), (4.2, 0)])
    ears(c, p, x=eu * 0.6, out=-eu * 0.3)
    return p

# ------------------------------------------------------------------ wave (2.6-3.0 s, one-shot)
def wave_1(c, t):
    """The approved right-paw wave, held a beat longer, with a friendly head tilt."""
    p = base_idle(c, t)
    raise_ = keys(t, [(0, 0), (0.32, 1.0, 'back'), (2.3, 1.0), (2.8, 0, 'io')])
    wv = math.sin(TAU * (t - 0.32) / 0.42) if 0.3 < t < 2.35 else 0.0
    wv *= smooth((t - 0.3) / 0.15) * smooth((2.35 - t) / 0.2)
    p.addv('RightShoulder', y=12 * raise_, z=-4 * raise_)
    p.addv('RightArm', y=70 * raise_, x=-22 * raise_)
    p.addv('RightForeArm', y=48 * raise_ + 24 * wv, x=-12 * raise_)
    p.addv('RightHand', y=12 * raise_ + 16 * math.sin(TAU * (t - 0.38) / 0.42) * (raise_ > 0.5) * smooth((2.35 - t) / 0.2))
    p.addv('Spine', y=4 * raise_); p.addv('Spine2', y=3 * raise_ + 1.2 * wv)
    tilt = keys(t, [(0, 0), (0.35, 1, 'back'), (1.3, 1), (1.6, -0.4, 'io'), (2.2, -0.4), (2.8, 0)])
    p.addv('Head', y=-9 * tilt + 2 * wv, z=-6 * raise_, x=-5 * raise_)
    p.addv('LeftArm', y=4 * raise_, x=-3 * raise_); p.addv('LeftForeArm', x=-10 * raise_)
    p.addv('Hips', y=-2.5 * raise_)
    tail_wave(c, p, t, T=2.8, amp=raise_, swish=16, cycles=3)
    e = keys(t, [(0, 0), (0.3, 1, 'back'), (2.3, 1), (2.8, 0)])
    ears(c, p, x=8 * e, out=6 * e, twitch_l=twitch(t, 1.1, 0.25, -12), twitch_r=twitch(t, 1.9, 0.25, -12))
    return p

def wave_2(c, t):
    """An excited hello: both paws up waving over the head, a little hop on the spot."""
    p = base_idle(c, t)
    up = keys(t, [(0, 0), (0.35, 1.0, 'back'), (2.3, 1.0), (2.85, 0, 'io')])
    for s, sg in LR:
        ph = 0 if sg > 0 else 0.5
        wv = math.sin(TAU * ((t - 0.35) / 0.5 + ph)) * smooth((t - 0.3) / 0.2) * smooth((2.35 - t) / 0.25) if 0.3 < t < 2.35 else 0.0
        p.addv(f'{s}Shoulder', y=-sg * 12 * up)
        p.addv(f'{s}Arm', y=-sg * (95 * up + 14 * wv), x=-18 * up)
        p.addv(f'{s}ForeArm', y=-sg * (30 * up + 22 * wv))
        p.addv(f'{s}Hand', y=-sg * 14 * wv)
    do_jump(p, t, 0.75, air=0.36, apex=0.07, big=0.55, lean_k=0.5)
    sway = math.sin(TAU * (t - 0.35) / 1.0) * up
    p.addv('Hips', y=3 * sway); p.addv('Spine2', y=-4 * sway)
    head(p, x=keys(t, [(0, 0), (0.4, -10, 'out'), (2.3, -8), (2.85, 0)]), y=-7 * sway)
    tail_wave(c, p, t, T=2.85, amp=up, swish=22, cycles=3, lift=12)
    e = keys(t, [(0, 0), (0.3, 1, 'back'), (2.3, 1), (2.85, 0)])
    ears(c, p, x=12 * e, out=8 * e, twitch_r=twitch(t, 1.6, 0.25, -14))
    return p

def wave_3(c, t):
    """A shy left-paw wave with a lean to the side, then a small polite nod."""
    p = base_idle(c, t)
    raise_ = keys(t, [(0, 0), (0.4, 1.0, 'back'), (1.9, 1.0), (2.3, 0, 'io')])
    wv = math.sin(TAU * (t - 0.4) / 0.5) * smooth((t - 0.38) / 0.15) * smooth((1.95 - t) / 0.2) if 0.38 < t < 1.95 else 0.0
    p.addv('LeftShoulder', y=-12 * raise_, z=4 * raise_)
    p.addv('LeftArm', y=-70 * raise_, x=-22 * raise_)
    p.addv('LeftForeArm', y=-(48 * raise_ + 24 * wv), x=-12 * raise_)
    p.addv('LeftHand', y=-(12 * raise_ + 12 * wv))
    lean = keys(t, [(0, 0), (0.45, 1, 'io'), (1.9, 1), (2.3, 0)])
    p.addv('Hips', y=4 * lean); p.addv('Spine', y=-5 * lean); p.addv('Spine2', y=-4 * lean - 1.2 * wv)
    hug = keys(t, [(0, 0), (0.45, 1), (1.9, 1), (2.3, 0)])
    hug_self(p, hug, 'Right')
    nod = keys(t, [(0, 0), (2.2, 0), (2.4, 1, 'out'), (2.6, 0.2), (2.75, 0.6), (3.0, 0, 'io')])
    head(p, x=-4 * lean + 14 * nod, y=10 * lean, z=6 * lean)
    p.addv('Spine1', x=5 * nod)
    tail_wave(c, p, t, T=3.0, amp=1.0, swish=10, cycles=2)
    e = keys(t, [(0, 0), (0.4, 1, 'back'), (2.2, 1), (2.6, -0.6), (3.0, 0)])
    ears(c, p, x=6 * e, out=4 * e, twitch_l=twitch(t, 0.9, 0.25, -12))
    return p

# ------------------------------------------------------------------ sad (2.6-3.0 s, one-shot, gentle)
def sad_1(c, t):
    """The approved slump, a touch slower, ending with a small brave sniff upward."""
    p = base_idle(c, t, amp=keys(t, [(0, 1), (1.6, 0.35)]))
    sigh = keys(t, [(0, 0), (0.35, 1, 'io'), (0.6, 1), (1.3, 0, 'in')])
    d = keys(t, [(0, 0), (0.45, -0.08, 'io'), (1.45, 1.0, 'out'), (1.8, 0.95, 'io'), (2.3, 1.0, 'io'), (2.8, 0.85, 'io')])
    p.addv('Spine2', x=-4 * sigh); p.addv('Head', x=-5 * sigh)
    p.addv('Spine', x=6 * d); p.addv('Spine1', x=6 * d); p.addv('Spine2', x=6 * d)
    hd = keys(t, [(0, 0), (0.6, -0.05), (1.6, 1.0, 'out'), (1.85, 0.92, 'io'), (2.3, 1.0), (2.8, 0.75, 'io')])
    p.addv('Neck', x=8 * hd); p.addv('Head', x=17 * hd, y=-8 * hd, z=-7 * hd)
    squash_legs(p, 0.15 * d)
    add_loc(p, z=-0.012 * d)
    for s, sg in LR:
        p.addv(f'{s}Shoulder', x=8 * d, y=sg * 6 * d)
        p.addv(f'{s}Arm', y=sg * 14 * d, x=-10 * d)
        p.addv(f'{s}ForeArm', x=-20 * d, z=sg * 10 * d)
        p.addv(f'{s}Hand', x=-8 * d)
    for i, b in enumerate(c.tail):
        k = (i + 1) / max(1, len(c.tail)); dd = keys(t - 0.08 * i, [(0, 0), (0.5, -0.1), (1.6, 1, 'out'), (2.8, 1)])
        p.add(b, 'lift', -6 * dd * k); p.add(b, 'z', -10 * dd * k)
    ears(c, p, x=-30 * hd, out=22 * hd)
    return p

def sad_2(c, t):
    """Looks down, scuffs a foot on the ground twice, a little sigh with the shoulders."""
    p = base_idle(c, t, amp=0.6)
    d = keys(t, [(0, 0), (0.6, 1, 'io'), (2.4, 1), (3.0, 0.7, 'io')])
    head(p, x=16 * d, y=6 * d, z=10 * d, neck=0.4)
    p.addv('Spine1', x=5 * d); p.addv('Spine2', x=4 * d)
    hug_self(p, keys(t, [(0, 0), (0.6, 0.8, 'io'), (2.5, 0.8), (3.0, 0.5)]))
    # right foot scuffs: lift the knee a little and swing the toes back and forth
    for tc in (0.9, 1.6):
        u = (t - tc) / 0.6
        if 0 < u < 1:
            b = math.sin(math.pi * u); sw = math.sin(TAU * u)
            p.addv('RightUpLeg', x=-14 * b, z=-8 * sw); p.addv('RightLeg', x=18 * b); p.addv('RightFoot', x=6 * b, z=12 * sw)
            p.addv('Hips', y=-2 * b)
    sigh = keys(t, [(0, 0), (2.1, 0), (2.35, 1, 'out'), (2.7, -0.3, 'io'), (3.0, 0)])
    for s, sg in LR:
        p.addv(f'{s}Shoulder', z=sg * 8 * sigh, x=6 * d)
    p.addv('Spine2', x=-3 * sigh)
    for i, b in enumerate(c.tail):
        k = (i + 1) / max(1, len(c.tail)); dd = keys(t - 0.08 * i, [(0, 0), (0.7, 1, 'out'), (3.0, 1)])
        p.add(b, 'lift', -5 * dd * k); p.add(b, 'z', 12 * dd * k * (0.5 + 0.5 * math.sin(TAU * t / 1.5 - i * 0.5)))
    ears(c, p, x=-26 * d, out=18 * d)
    return p

def sad_3(c, t):
    """A slow 'oh no' head shake with the ears folding back, paws together, then a deep breath to try again."""
    p = base_idle(c, t, amp=0.7)
    d = keys(t, [(0, 0), (0.5, 1, 'io'), (2.2, 1), (3.0, 0.4, 'io')])
    shake = math.sin(TAU * (t - 0.5) / 0.75) * smooth((t - 0.45) / 0.2) * smooth((2.0 - t) / 0.3) if 0.45 < t < 2.0 else 0.0
    head(p, x=12 * d, z=14 * shake, y=-4 * d)
    p.addv('Spine2', x=4 * d, z=-3 * shake)
    hug_self(p, d)
    for s, sg in LR:
        p.addv(f'{s}Shoulder', x=6 * d)
    squash_legs(p, 0.1 * d); add_loc(p, z=-0.008 * d)
    br = keys(t, [(0, 0), (2.1, 0), (2.5, 1, 'io'), (3.0, 0, 'io')])           # deep breath in, chin up a bit
    p.addv('Spine2', x=-6 * br); p.addv('Spine1', x=-3 * br); head(p, x=-10 * br)
    for s, sg in LR:
        p.addv(f'{s}Shoulder', z=sg * 6 * br)
    for i, b in enumerate(c.tail):
        k = (i + 1) / max(1, len(c.tail)); dd = keys(t - 0.08 * i, [(0, 0), (0.6, 1, 'out'), (2.4, 1), (3.0, 0.6)])
        p.add(b, 'lift', -6 * dd * k); p.add(b, 'z', -8 * dd * k)
    ears(c, p, x=-34 * d + 8 * br, out=24 * d)
    return p

# ------------------------------------------------------------------ think (3.0-3.6 s, loops)
def think_1(c, t):
    """Paw on the chin, head tilted, taps the chin, eyes up (loop)."""
    T = 3.6
    p = base_idle(c, t, amp=0.6, T=T)
    chin_hand(p, 'Right', 1.0, tap=max(0.0, math.sin(TAU * t / 0.6)) * (0.5 + 0.5 * cos(t, T)))
    hug_self(p, 0.9, 'Left')     # other paw across the tummy, under the elbow
    head(p, x=-8 + 3 * sin(t, T), y=12 + 4 * sin(t, T, 0.2), z=-6 * sin(t, T, 0.1))
    p.addv('Spine2', y=3)
    tail_wave(c, p, t, T=T, amp=1.0, swish=18, cycles=2)
    ears(c, p, x=4, out=3, twitch_l=twitch(t, 1.2, 0.26, -12), twitch_r=twitch(t, 2.7, 0.26, -10))
    return p

def think_2(c, t):
    """Looks up and to one side, then the other, scratching the head (loop)."""
    T = 3.6
    p = base_idle(c, t, amp=0.6, T=T)
    look = cos(t, T)                    # +1 at the loop seam: looking to his left
    head(p, x=-12, z=18 * look, y=8 * look)
    p.addv('Spine2', z=4 * look)
    scr = math.sin(TAU * t / 0.3) * 0.5 + 0.5
    p.addv('LeftShoulder', y=-10); p.addv('LeftArm', y=-100, x=-28, z=8)
    p.addv('LeftForeArm', y=-70 - 10 * scr, x=-30); p.addv('LeftHand', x=-20)
    p.addv('RightArm', y=-4, x=-12); p.addv('RightForeArm', x=-30)
    tail_wave(c, p, t, T=T, amp=1.0, swish=14)
    ears(c, p, x=6 * look, out=4, twitch_r=twitch(t, 0.8, 0.26, -12))
    return p

def think_3(c, t):
    """Hmm... paw on chin, a slow sway, then 'aha!': finger up and a little hop, back to thinking (loop)."""
    T = 3.6
    p = base_idle(c, t, amp=0.6, T=T)
    aha = keys(t, [(0, 0), (1.9, 0), (2.1, 1, 'back'), (2.9, 1), (3.35, 0, 'io')])
    chin_hand(p, 'Right', 1 - aha)
    # 'aha': right paw up beside the head, one finger raised
    p.addv('RightShoulder', y=10 * aha); p.addv('RightArm', y=82 * aha, x=-20 * aha); p.addv('RightForeArm', y=55 * aha, x=-10 * aha)
    hug_self(p, 0.9 * (1 - aha), 'Left')
    sway = math.sin(TAU * t / 1.8) * (1 - aha)
    head(p, x=-6 * (1 - aha) - 10 * aha, y=10 * (1 - aha) * (0.6 + 0.4 * sway) - 4 * aha, z=4 * sway)
    p.addv('Hips', y=2 * sway)
    u = (t - 2.0) / 0.4
    if 0 < u < 1:
        h = math.sin(math.pi * u); add_loc(p, z=0.03 * h); p['squash'] = 1 + 0.04 * h
    tail_wave(c, p, t, T=T, amp=1.0, swish=14 + 10 * aha, cycles=2)
    ears(c, p, x=4 + 16 * aha, out=3)
    return p

# ------------------------------------------------------------------ idle (loops)
def idle_2(c, t):
    """Looks around: a glance to the left, back, a glance to the right, with ear flicks (4 s loop)."""
    T = 4.0
    p = base_idle(c, t, T=T)
    g = keys(t, [(0, 0), (0.5, 1, 'io'), (1.3, 1), (1.8, 0, 'io'), (2.3, -1, 'io'), (3.1, -1), (3.6, 0, 'io'), (4.0, 0)])
    head(p, z=22 * g, y=4 * g, x=-3 * abs(g))
    p.addv('Spine2', z=5 * g)
    ears(c, p, twitch_l=twitch(t, 0.6, 0.26, -14), twitch_r=twitch(t, 2.4, 0.26, -14))
    return p

def idle_3(c, t):
    """Rocks on the heels with paws clasped in front, tail swishing wide (4 s loop)."""
    T = 4.0
    p = base_idle(c, t, amp=0.8, T=T)
    rock = sin(t, T / 2)
    hug_self(p, 0.75)
    p.addv('Hips', x=-2 * rock); p.addv('Spine', x=3 * rock)
    for s, _ in LR:
        p.addv(f'{s}Foot', x=-5 * max(0.0, rock)); p.addv(f'{s}ToeBase', x=4 * max(0.0, -rock))
    add_loc(p, z=0.006 * abs(rock))
    head(p, y=6 * sin(t, T, 0.2), x=-3 * rock)
    tail_wave(c, p, t, T=T, amp=1.0, swish=24, lift=8, cycles=2)
    ears(c, p, twitch_l=twitch(t, 1.4, 0.26, -12))
    return p

# ------------------------------------------------------------------ dance (loops)
def dance_2(c, t):
    """Disco: paws pointing up-and-down in turn while the hips sway (3 s loop, 4 beats)."""
    T = 3.0; beat = T / 4
    p = base_idle(c, t, amp=0.4)
    sway = math.sin(TAU * t / (T / 2))
    bounce = abs(math.sin(math.pi * t / beat)); down = 1 - bounce
    add_loc(p, x=0.025 * sway, z=-0.02 * down ** 2)
    squash_legs(p, 0.3 * down ** 2)
    p.addv('Hips', y=-8 * sway, z=5 * sway)
    p.addv('Spine', y=6 * sway); p.addv('Spine2', y=4 * sway, z=-6 * sway)
    point = math.sin(TAU * t / T * 2)      # which paw points up
    for s, sg in LR:
        u = 0.5 + 0.5 * point * sg
        p.addv(f'{s}Shoulder', y=-sg * 12 * u)
        p.addv(f'{s}Arm', y=-sg * (20 + 100 * u), x=-25 * (1 - u) - 10 * u)
        p.addv(f'{s}ForeArm', y=-sg * 20 * u, x=-40 * (1 - u))
    head(p, y=-8 * sway, x=-4 * bounce + 2, z=10 * point)
    tail_wave(c, p, t, T=T, amp=1.0, swish=26, lag=0.12, lift=10, cycles=2)
    ears(c, p, x=5 * math.sin(TAU * t / beat * 0.5), out=5)
    return p

def dance_3(c, t):
    """Raise-the-roof bounce with a twist: paws push up on every beat, the body twists side to side (3 s loop)."""
    T = 3.0; beat = T / 6
    p = base_idle(c, t, amp=0.4)
    bounce = abs(math.sin(math.pi * t / beat)); down = 1 - bounce
    add_loc(p, z=-0.03 * down ** 2 + 0.012 * bounce ** 3)
    squash_legs(p, 0.4 * down ** 2)
    p['squash'] = 1 - 0.04 * down ** 3
    tw = math.sin(TAU * t / (T / 2))
    p.addv('Hips', z=14 * tw); p.addv('Spine1', z=-6 * tw); p.addv('Spine2', z=-8 * tw)
    for s, _ in LR:
        p.addv(f'{s}UpLeg', z=-10 * tw); p.addv(f'{s}Foot', z=-4 * tw)
    push = 0.6 + 0.4 * bounce
    for s, sg in LR:
        p.addv(f'{s}Shoulder', y=-sg * 10 * push)
        p.addv(f'{s}Arm', y=-sg * 88 * push, x=-15)
        p.addv(f'{s}ForeArm', y=-sg * 70 * push, x=-15)
        p.addv(f'{s}Hand', x=25 * push)
    head(p, x=6 * down - 6, z=-10 * tw, y=6 * math.sin(TAU * t / T * 3))
    tail_wave(c, p, t, T=T, amp=1.0, swish=28, lag=0.12, lift=12, cycles=3)
    ears(c, p, x=8 * down, out=5)
    return p

# ------------------------------------------------------------------ surprised (2.5-3.0 s, one-shot)
def surprised_1(c, t):
    """A startled little jump back: paws fly up beside the face, body leans away, then relaxes with a laugh-bounce."""
    p = base_idle(c, t, amp=keys(t, [(0, 1), (0.2, 0.3), (2.0, 0.3), (2.8, 1)]))
    jolt = keys(t, [(0, 0), (0.12, 1, 'out'), (1.5, 0.85), (2.3, 0, 'io')])
    hop = (t - 0.05) / 0.32
    if 0 < hop < 1: add_loc(p, z=0.045 * math.sin(math.pi * hop), y=0.03 * hop)
    else: add_loc(p, y=0.03 * clamp01(1 - (t - 0.37) / 1.9) if t >= 0.37 else 0)
    p.addv('Spine', x=-8 * jolt); p.addv('Spine1', x=-6 * jolt); p.addv('Spine2', x=-4 * jolt)
    head(p, x=-10 * jolt + 6 * keys(t, [(0, 0), (1.6, 0), (1.8, 1, 'out'), (2.0, 0), (2.2, 0.7), (2.5, 0)]), y=keys(t, [(0, 0), (0.6, 0), (1.0, 6), (1.5, -4), (2.0, 0)]))
    for s, sg in LR:
        p.addv(f'{s}Shoulder', y=-sg * 10 * jolt)
        p.addv(f'{s}Arm', y=-sg * 62 * jolt, x=-30 * jolt)
        p.addv(f'{s}ForeArm', y=-sg * 70 * jolt, x=-24 * jolt)
        p.addv(f'{s}Hand', y=-sg * 14 * jolt)
    squash_legs(p, 0.25 * keys(t, [(0, 0), (0.36, 0), (0.45, 1, 'out'), (0.7, 0.2), (2.3, 0)]))
    tail_whip(c, p, t, [(0, 0), (0.12, 55, 'out'), (1.4, 40), (2.4, 0)], [(0, 0), (0.3, 10), (0.8, -10), (1.4, 8), (2.4, 0)])
    ears(c, p, x=20 * jolt, out=-6 * jolt, twitch_l=twitch(t, 1.9, 0.25, -12))
    return p

def surprised_2(c, t):
    """'Whoa!': a double take. Looks, looks away, snaps back with a gasp, both paws to the cheeks."""
    p = base_idle(c, t)
    look = keys(t, [(0, 0), (0.35, 1, 'io'), (0.65, 1), (0.9, -0.2, 'io'), (1.05, 1.1, 'out'), (2.2, 1), (2.9, 0, 'io')])
    gasp = keys(t, [(0, 0), (0.95, 0), (1.1, 1, 'back'), (2.25, 1), (2.9, 0, 'io')])
    head(p, z=22 * look * (1 - 0.6 * gasp), x=-12 * gasp, y=-4 * look)
    p.addv('Spine2', z=6 * look, x=-5 * gasp); p.addv('Spine1', x=-4 * gasp)
    for s, sg in LR:
        p.addv(f'{s}Arm', y=sg * 18 * gasp, x=-58 * gasp, z=-sg * 12 * gasp)
        p.addv(f'{s}ForeArm', x=-112 * gasp, z=-sg * 30 * gasp)
        p.addv(f'{s}Hand', x=-10 * gasp)
    add_loc(p, z=0.02 * keys(t, [(0, 0), (1.0, 0), (1.12, 1, 'out'), (1.35, 0)]))
    tail_whip(c, p, t, [(0, 0), (1.0, 0), (1.1, 50, 'out'), (2.3, 35), (2.9, 0)], [(0, 0), (0.4, 15), (0.9, -10), (1.5, 10), (2.9, 0)])
    ears(c, p, x=18 * gasp, out=-4 * gasp, twitch_r=twitch(t, 0.5, 0.25, -12))
    return p

def surprised_3(c, t):
    """Wide-eyed freeze, then a delighted 'oh!' hop with arms flung wide."""
    p = base_idle(c, t, amp=keys(t, [(0, 1), (0.15, 0.1), (1.0, 0.1), (1.3, 1)]))
    freeze = keys(t, [(0, 0), (0.12, 1, 'out'), (0.95, 1), (1.15, 0, 'io')])
    p.addv('Spine2', x=-6 * freeze); head(p, x=-8 * freeze)
    for s, sg in LR:
        p.addv(f'{s}Arm', y=-sg * 16 * freeze, x=10 * freeze)
        p.addv(f'{s}ForeArm', x=-10 * freeze)
    do_jump(p, t, 0.9, air=0.42, apex=0.1, big=0.75, lean_k=0.6)
    wide = keys(t, [(0, 0), (1.05, 0), (1.3, 1, 'back'), (2.3, 0.9), (2.9, 0, 'io')])
    for s, sg in LR:
        p.addv(f'{s}Shoulder', y=-sg * 8 * wide)
        p.addv(f'{s}Arm', y=-sg * 72 * wide, x=-14 * wide)
        p.addv(f'{s}ForeArm', y=-sg * 18 * wide)
    head(p, x=keys(t, [(1.0, 0), (1.3, -14, 'out'), (2.3, -8), (2.9, 0)]), y=keys(t, [(1.4, 0), (1.9, 7), (2.4, -5), (2.9, 0)]))
    tail_whip(c, p, t, [(0, 0), (0.12, 40, 'out'), (1.0, 30), (1.4, 55, 'out'), (2.2, 20), (2.9, 0)], [(0, 0), (1.3, 20), (1.9, -20), (2.4, 12), (2.9, 0)])
    ears(c, p, x=22 * freeze + 14 * wide, out=-4 * freeze)
    return p

# ------------------------------------------------------------------ clap (2.8-3.2 s, one-shot)
def _claps(t, times, w=0.22):
    close = 0.0; bob = 0.0
    for tc in times:
        u = (t - tc + w / 2) / w
        if 0 <= u <= 1: s = math.sin(math.pi * u); close = max(close, s); bob = max(bob, s)
    return close, bob

def clap_1(c, t):
    """Steady applause: six claps in front of the chest with a happy head bob."""
    p = base_idle(c, t)
    on = keys(t, [(0, 0), (0.3, 1, 'back'), (2.5, 1), (2.95, 0, 'io')])
    close, bob = _claps(t, [0.45 + 0.34 * i for i in range(6)])
    clap_arms(p, on, close)
    squash_legs(p, 0.14 * bob); add_loc(p, z=-0.01 * bob)
    head(p, x=4 * bob + keys(t, [(0, 0), (0.4, -6), (2.4, -6), (2.9, 0)]), y=keys(t, [(0, 0), (0.8, 7), (1.6, -7), (2.4, 5), (2.9, 0)]))
    tail_wave(c, p, t, T=3.0, amp=on, swish=18, cycles=3)
    ears(c, p, x=8 * on, out=4 * on, twitch_l=twitch(t, 1.3, 0.25, -12))
    return p

def clap_2(c, t):
    """Excited clapping up high beside the head, bouncing on the toes."""
    p = base_idle(c, t)
    on = keys(t, [(0, 0), (0.3, 1, 'back'), (2.5, 1), (3.0, 0, 'io')])
    close, bob = _claps(t, [0.4 + 0.27 * i for i in range(8)], 0.2)
    clap_arms(p, on, close)
    for s, sg in LR:   # lift the clap up toward the chin
        p.addv(f'{s}Arm', x=-24 * on); p.addv(f'{s}ForeArm', x=-26 * on)
    bounce = abs(math.sin(TAU * (t - 0.3) / 0.54)) * on
    add_loc(p, z=0.022 * bounce); p.addv('Spine2', y=3 * math.sin(TAU * t / 1.08) * on)
    head(p, x=-8 * on + 3 * bob, y=6 * math.sin(TAU * t / 1.08) * on)
    tail_wave(c, p, t, T=3.0, amp=on, swish=24, cycles=4, lift=10)
    ears(c, p, x=12 * on, out=6 * on)
    return p

def clap_3(c, t):
    """Three slow claps, a little turn of the body, then three quick claps and paws out: 'ta-da!'."""
    p = base_idle(c, t)
    on = keys(t, [(0, 0), (0.3, 1, 'back'), (2.2, 1), (2.45, 0.0, 'io')])
    close, bob = _claps(t, [0.45, 0.9, 1.35, 1.75, 1.95, 2.15], 0.2)
    clap_arms(p, on, close)
    turn = keys(t, [(0, 0), (0.5, 1, 'io'), (1.4, -1, 'io'), (2.1, 0, 'io')])
    p.addv('Spine1', z=6 * turn); p.addv('Spine2', z=5 * turn); head(p, z=8 * turn, x=3 * bob)
    tada = keys(t, [(0, 0), (2.25, 0), (2.5, 1, 'back'), (2.95, 1), (3.2, 0.6, 'io')])
    for s, sg in LR:
        p.addv(f'{s}Arm', y=-sg * 55 * tada, x=-20 * tada)
        p.addv(f'{s}ForeArm', y=-sg * 20 * tada)
    head(p, x=-10 * tada)
    tail_whip(c, p, t, [(0, 0), (0.5, 15), (2.2, 10), (2.5, 50, 'out'), (3.2, 20)], [(0, 0), (0.6, 18), (1.4, -18), (2.1, 10), (3.2, 0)])
    ears(c, p, x=8 * on + 18 * tada, out=4)
    return p

# ------------------------------------------------------------------ encourage (2.8-3.2 s, one-shot, warm "you can do it")
def encourage_1(c, t):
    """A warm nod and a thumbs-up style fist held out toward the learner."""
    p = base_idle(c, t)
    out = keys(t, [(0, 0), (0.4, 1, 'back'), (2.4, 1), (2.95, 0, 'io')])
    p.addv('RightShoulder', y=8 * out)
    p.addv('RightArm', y=30 * out, x=-62 * out, z=4 * out)
    p.addv('RightForeArm', y=40 * out, x=-28 * out)
    p.addv('RightHand', y=10 * out)
    p.addv('LeftArm', y=4 * out); hug_self(p, 0.5 * out, 'Left')
    nod = keys(t, [(0, 0), (0.6, 0), (0.85, 1, 'out'), (1.1, 0.1), (1.35, 0.8, 'out'), (1.6, 0)])
    head(p, x=14 * nod - 4 * out, y=-8 * out)
    p.addv('Spine', x=5 * out); p.addv('Spine2', y=3 * out)
    tail_wave(c, p, t, T=3.0, amp=1.0, swish=16, cycles=2)
    ears(c, p, x=8 * out, out=4 * out, twitch_r=twitch(t, 2.0, 0.25, -12))
    return p

def encourage_2(c, t):
    """'Come on, you've got this!': both fists pump at chest height twice, a lean in and a bounce."""
    p = base_idle(c, t)
    amt = keys(t, [(0, 0), (0.35, 1, 'back'), (2.5, 1), (3.0, 0, 'io')])
    pull = keys(t, [(0.35, 0), (0.55, 1, 'out'), (0.75, 0.15), (0.95, 1, 'out'), (1.15, 0.15), (1.9, 0.15), (2.05, 1, 'out'), (2.3, 0.3)])
    for s, sg in LR:
        p.addv(f'{s}Arm', y=sg * (30 - 10 * pull) * amt, x=-(55 + 10 * pull) * amt, z=-sg * 8 * amt)
        p.addv(f'{s}ForeArm', x=-(80 + 25 * pull) * amt, z=-sg * 20 * amt)
    lean = keys(t, [(0, 0), (0.4, 1, 'io'), (2.4, 1), (3.0, 0)])
    p.addv('Spine', x=7 * lean); p.addv('Spine1', x=4 * lean)
    squash_legs(p, 0.22 * pull * amt); add_loc(p, z=-0.012 * pull * amt)
    head(p, x=-6 * lean + 6 * pull, y=keys(t, [(0, 0), (1.2, 6), (2.0, -4), (3.0, 0)]))
    tail_wave(c, p, t, T=3.0, amp=1.0, swish=20, cycles=3, lift=8)
    ears(c, p, x=14 * amt, out=4)
    return p

def encourage_3(c, t):
    """An open-armed 'you can!': arms open wide toward the learner, a slow nod, then a gentle hop."""
    p = base_idle(c, t)
    op = keys(t, [(0, 0), (0.45, 1, 'io'), (2.0, 1), (2.6, 0.2, 'io'), (3.1, 0)])
    for s, sg in LR:
        p.addv(f'{s}Arm', y=-sg * 40 * op, x=-38 * op)
        p.addv(f'{s}ForeArm', y=-sg * 10 * op, x=-22 * op)
        p.addv(f'{s}Hand', y=-sg * 14 * op)
    nod = keys(t, [(0, 0), (0.7, 0), (1.0, 1, 'io'), (1.35, 0.2), (1.65, 0.8, 'io'), (2.0, 0)])
    head(p, x=12 * nod - 4 * op, y=keys(t, [(0, 0), (0.6, 8), (1.8, 8), (2.4, 0)]))
    p.addv('Spine', x=4 * op)
    do_jump(p, t, 2.0, air=0.3, apex=0.05, big=0.45, lean_k=0.4)
    tail_wave(c, p, t, T=3.1, amp=1.0, swish=14, cycles=2)
    ears(c, p, x=6 * op, out=6 * op)
    return p

CLIPS = {  # name: (function, duration s, loops)
    'idle_1': (idle_1, 3.0, True),
    'idle_2': (idle_2, 4.0, True),
    'idle_3': (idle_3, 4.0, True),
    'cheer_1': (cheer_1, 2.9, False),
    'cheer_2': (cheer_2, 3.0, False),
    'cheer_3': (cheer_3, 3.0, False),
    'celebrate_1': (celebrate_1, 4.2, False),
    'celebrate_2': (celebrate_2, 4.2, False),
    'celebrate_3': (celebrate_3, 4.2, False),
    'wave_1': (wave_1, 2.8, False),
    'wave_2': (wave_2, 2.9, False),
    'wave_3': (wave_3, 3.0, False),
    'dance_1': (dance_1, 3.0, True),
    'dance_2': (dance_2, 3.0, True),
    'dance_3': (dance_3, 3.0, True),
    'sad_1': (sad_1, 2.8, False),
    'sad_2': (sad_2, 3.0, False),
    'sad_3': (sad_3, 3.0, False),
    'think_1': (think_1, 3.6, True),
    'think_2': (think_2, 3.6, True),
    'think_3': (think_3, 3.6, True),
    'surprised_1': (surprised_1, 2.8, False),
    'surprised_2': (surprised_2, 2.9, False),
    'surprised_3': (surprised_3, 2.9, False),
    'clap_1': (clap_1, 3.0, False),
    'clap_2': (clap_2, 3.0, False),
    'clap_3': (clap_3, 3.2, False),
    'encourage_1': (encourage_1, 3.0, False),
    'encourage_2': (encourage_2, 3.0, False),
    'encourage_3': (encourage_3, 3.1, False),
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
