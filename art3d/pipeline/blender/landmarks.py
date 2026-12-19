"""Find joint positions from a normalized mesh (1 m tall, feet at z=0, facing -Y, left=+X).
system python3 (numpy+scipy).  usage: python3 landmarks.py mesh.npz out.json [--tail] [--override o.json]
Output: dict of joint name -> [x,y,z] (Blender coords) + 'tail': [[x,y,z]...] chain points."""
import numpy as np, json, sys, heapq
from scipy.spatial import cKDTree
from scipy.sparse.csgraph import connected_components, dijkstra
import scipy.sparse as sp

argv = sys.argv[1:]
d = np.load(argv[0]); V = d['v']; F = d['f']; out = argv[1]
TAIL = '--tail' in argv
OV = json.load(open(argv[argv.index('--override') + 1])) if '--override' in argv else {}

def clusters(P, gap=0.02, minn=5):
    if len(P) < 2: return []
    t = cKDTree(P); pr = t.query_pairs(gap, output_type='ndarray'); n = len(P)
    k, l = connected_components(sp.coo_matrix((np.ones(len(pr)), (pr[:, 0], pr[:, 1])), shape=(n, n)), directed=False)
    return [np.where(l == i)[0] for i in range(k) if (l == i).sum() >= minn]

mask = np.ones(len(V), bool)  # vertices that belong to the body (not tail)
L = {}
# ---------------- tail (optional): tip = farthest low vertex behind/aside the feet; centreline by geodesic rings
if TAIL:
    E = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    w = np.linalg.norm(V[E[:, 0]] - V[E[:, 1]], axis=1)
    G = sp.coo_matrix((w, (E[:, 0], E[:, 1])), shape=(len(V), len(V))).tocsr(); G = G.maximum(G.T)
    # candidate tip: in the lower 40% height, the vertex farthest (in xy) from the body column (x=0,y=0)
    low = np.where(V[:, 2] < 0.4)[0]
    if 'tail_tip' in OV:
        tip = low[np.argmin(np.linalg.norm(V[low] - OV['tail_tip'], axis=1))]
    else:
        # behind the body (y>0) and far in xy
        cand = low[V[low, 1] > 0.0]
        tip = cand[np.argmax(np.hypot(V[cand, 0], V[cand, 1] * 1.0))]
    dist = dijkstra(G, indices=tip, limit=1.2)
    step = 0.035; pts = []; widths = []
    for k in range(60):
        ring = np.where((dist >= k * step) & (dist < (k + 1) * step))[0]
        if len(ring) < 4: break
        c = V[ring].mean(0); r = np.linalg.norm(V[ring] - c, axis=1).mean()
        pts.append(c); widths.append(r)
    pts = np.array(pts); widths = np.array(widths)
    # stop where the ring blows up (we've entered the torso): radius > 1.8x median tail radius
    med = np.median(widths[1:6]); stop = len(pts)
    for k in range(3, len(pts)):
        if widths[k] > 1.8 * med: stop = k; break
    chain = pts[:stop][::-1]       # root -> tip
    root_ring = stop
    L['_tail_rings'] = len(chain); L['_tail_radius'] = float(med)
    # push the root a bit into the body along the chain direction
    dir0 = chain[0] - chain[1]; dir0 /= np.linalg.norm(dir0)
    root = chain[0] + dir0 * med * 1.0
    chain = np.vstack([root, chain])
    # tail vertices: geodesic distance from tip below the stop ring
    mask[dist < (stop + 0.5) * step] = False
    L['tail_chain_raw'] = chain.tolist()

B = V[mask]
np.save(out.replace('.json','_tailmask.npy'), ~mask)
# ---------------- feet / legs / crotch
z = B[:, 2]
crotch = None; legs = {}
for zz in np.arange(0.02, 0.6, 0.01):
    s = np.where((z >= zz) & (z < zz + 0.012) & (np.abs(B[:, 0]) < 0.35))[0]
    cs = clusters(B[s][:, :2], 0.02)
    spans = [c for c in cs if B[s][c, 0].min() < -0.04 and B[s][c, 0].max() > 0.04]
    if spans: crotch = zz; break
    for sd in (1, -1):   # below the crotch each leg is simply the points on its side of x=0
        P = B[s][sd * B[s][:, 0] > 0.0]
        if len(P) < 5: continue
        c = np.array([(P[:, 0].min() + P[:, 0].max()) / 2, (P[:, 1].min() + P[:, 1].max()) / 2, zz])
        legs.setdefault(sd, []).append((zz, c))
L['_crotch_z'] = float(crotch)
foot = {}
for sd, nm in ((1, 'Left'), (-1, 'Right')):
    P = B[(B[:, 2] < 0.03) & (sd * B[:, 0] > 0.0) & (np.abs(B[:, 0]) < 0.3)]
    foot[nm] = P
hip_z = crotch + 0.035
ankle_z = float(np.clip(0.3 * crotch, 0.035, 0.065))
for sd, nm in ((1, 'Left'), (-1, 'Right')):
    lg = legs[sd]
    def legc(zq):
        best = min(lg, key=lambda t: abs(t[0] - zq)); return best[1]
    up = legc(crotch - 0.02)
    hip = np.array([up[0], up[1], hip_z])
    ank = legc(ankle_z); ank = np.array([ank[0], ank[1] + 0.01, ankle_z])
    knee_z = (hip_z + ankle_z) / 2; kn = legc(knee_z); kn = np.array([kn[0], kn[1] - 0.01, knee_z])
    P = foot[nm]; ymin = P[:, 1].min(); ymax = P[:, 1].max()
    toe = np.array([P[:, 0].mean(), ymin + 0.35 * (ymax - ymin) * 0.6, 0.02])
    toe_end = np.array([P[:, 0].mean(), ymin, 0.02])
    L[f'{nm}UpLeg'] = hip.tolist(); L[f'{nm}Leg'] = kn.tolist(); L[f'{nm}Foot'] = ank.tolist()
    L[f'{nm}ToeBase'] = toe.tolist(); L[f'{nm}Toe_End'] = toe_end.tolist()

# ---------------- neck: narrowest x-width slice between 45% and 75% of the way crotch->top (body only)
top = B[:, 2].max()
best = None
for zz in np.arange(crotch + 0.3 * (top - crotch), crotch + 0.75 * (top - crotch), 0.01):
    s = B[(B[:, 2] >= zz) & (B[:, 2] < zz + 0.012)]
    if len(s) < 5: continue
    w = s[:, 0].max() - s[:, 0].min()          # full slice width (torso+arms): minimum at the neck
    if best is None or w < best[0]: best = (w, zz, s.mean(0))
neck_z = best[1]; L['_neck_z'] = float(neck_z)
# head top excluding ears: highest point near x=0
hc = B[np.abs(B[:, 0]) < 0.06]; head_top = hc[:, 2].max()
s = B[(B[:, 2] > neck_z - 0.01) & (B[:, 2] < neck_z + 0.01)]
yc = (s[:, 1].min() + s[:, 1].max()) / 2
hs = B[(B[:, 2] > neck_z + 0.1 * (head_top - neck_z))]
L['Head'] = [0.0, float(yc) + 0.0, float(neck_z + 0.08 * (head_top - neck_z))]
L['HeadTop_End'] = [0.0, float(yc), float(head_top)]
L['Neck'] = [0.0, float(yc) + 0.005, float(neck_z - 0.04 * (neck_z - crotch))]
hipsz = crotch + 0.06
s = B[(B[:, 2] > hipsz - 0.01) & (B[:, 2] < hipsz + 0.01) & (np.abs(B[:, 0]) < 0.08)]
hy = (s[:, 1].min() + s[:, 1].max()) / 2
L['Hips'] = [0.0, float(hy), float(hipsz)]
sp_len = L['Neck'][2] - hipsz
for i, (nm, f) in enumerate((('Spine', 0.25), ('Spine1', 0.5), ('Spine2', 0.75))):
    zz = hipsz + f * sp_len
    s = B[(B[:, 2] > zz - 0.01) & (B[:, 2] < zz + 0.01) & (np.abs(B[:, 0]) < 0.08)]
    L[nm] = [0.0, float((s[:, 1].min() + s[:, 1].max()) / 2 + 0.01), float(zz)]

# ---------------- arms: centreline from x-slices of the outer arm, fit z(x), y(x) lines
for sd, nm in ((1, 'Left'), (-1, 'Right')):
    R = B[(B[:, 2] > crotch) & (B[:, 2] < neck_z) & (sd * B[:, 0] > 0)]
    xmax = (sd * R[:, 0]).max()
    xs = []; cz = []; cy = []
    for xx in np.arange(xmax * 0.62, xmax - 0.01, 0.01):
        s = R[(sd * R[:, 0] >= xx) & (sd * R[:, 0] < xx + 0.01)]
        cs = clusters(s[:, 1:], 0.02)
        if not cs: continue
        c = s[max(cs, key=len)]
        xs.append(xx + 0.005); cz.append((c[:, 2].min() + c[:, 2].max()) / 2); cy.append((c[:, 1].min() + c[:, 1].max()) / 2)
    xs, cz, cy = map(np.array, (xs, cz, cy))
    az, bz = np.polyfit(xs, cz, 1); ay, by = np.polyfit(xs, cy, 1)
    sh_z = neck_z - 0.22 * (neck_z - crotch)
    sh_x = (sh_z - bz) / az
    # hand tip: lowest arm vertex beyond 80% xmax
    Hn = R[sd * R[:, 0] > 0.8 * xmax]; tipv = Hn[np.argmin(Hn[:, 2])]
    tip = np.array([tipv[0], ay * sd * tipv[0] + by, tipv[2]])
    sh = np.array([sd * sh_x, ay * sh_x + by, sh_z])
    vec = tip - sh
    L[f'{nm}Arm'] = sh.tolist()
    L[f'{nm}ForeArm'] = (sh + 0.45 * vec + np.array([0, 0.012, 0])).tolist()   # slight back-bend for the elbow
    L[f'{nm}Hand'] = (sh + 0.72 * vec).tolist()
    L[f'{nm}Hand_End'] = tip.tolist()
    L[f'{nm}Shoulder'] = [sd * 0.035, L['Spine2'][1], float(sh_z + 0.02)]
if '--ears' in argv:   # animal ears: blobs above the skull on each side
    for sd, nm in ((1, 'Left'), (-1, 'Right')):
        E_ = B[(B[:, 2] > head_top - 0.10) & (sd * B[:, 0] > 0.10)]
        if len(E_) < 10: continue
        tipv = E_[np.argmax(E_[:, 2])]
        c = E_.mean(0)
        L[f'{nm}Ear'] = [float(c[0] * 0.92), float(c[1]), float(c[2] - 0.04)]
        L[f'{nm}Ear_End'] = [float(c[0] * 1.05), float(c[1]), float(tipv[2])]
for k, v in OV.items():
    if k != 'tail_tip': L[k] = v
json.dump(L, open(out, 'w'), indent=1)
for k, v in L.items():
    if not k.startswith('_') and k != 'tail_chain_raw': print(f'{k:14s}', np.round(v, 3))
    else: print(k, np.round(v, 3) if not isinstance(v, list) else len(v))
