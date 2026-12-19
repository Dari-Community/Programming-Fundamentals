"""Kids' face expressions (texture swaps), generalised from Barfi's align/combo/bake.
usage: python3 facekit.py <who> [workdir=/tmp/face] [gendir=/workspace/work/facegen]
Needs: <work>/<who>_mesh.npz + <who>_tex0.png (dump_mesh.py), <who>_front.png + <who>_proj.npz (fwdk.py, window below),
<gen>/<who>_gen_<face>.png image-model edits of <who>_front.png (only eyes/brows/mouth changed).
Writes <work>/atlas/<who>-face-<face>.jpg (1024 JPEG q85) for the 10 faces."""
import numpy as np, cv2, sys, os
from PIL import Image
from scipy.ndimage import binary_fill_holes
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from raster import raster
# per character: fwdk window (x0 x1 y0 y1 px/m) and edit regions in front-image pixels: eyes (cx,cy,rx,ry) x2, mouth
CFG = {
  'saad':   {'win': (-0.11, 0.11, 0.775, 0.995, 4000), 'eyes': [(305, 470, 115, 88), (565, 470, 115, 88)], 'mouth': (440, 725, 155, 92)},
  'zaid':   {'win': (-0.14, 0.14, 0.71, 0.99, 3200), 'eyes': [(330, 445, 122, 98), (560, 445, 122, 98)], 'mouth': (450, 665, 160, 92)},
  'gulnaz': {'win': (-0.165, 0.165, 0.62, 0.95, 2700), 'eyes': [(325, 265, 122, 98), (562, 265, 122, 98)], 'mouth': (445, 462, 150, 88)},
  'aida':   {'win': (-0.165, 0.165, 0.63, 0.96, 2700), 'eyes': [(340, 250, 128, 102), (560, 250, 128, 102)], 'mouth': (450, 437, 150, 88)},
}
EDITS = ['smile', 'grin', 'laugh', 'blink', 'sad', 'surprised']
who = sys.argv[1]; WD = sys.argv[2] if len(sys.argv) > 2 else '/tmp/face'; GD = sys.argv[3] if len(sys.argv) > 3 else '/workspace/work/facegen'
cfg = CFG[who]; os.makedirs(f'{WD}/gen_{who}', exist_ok=True); os.makedirs(f'{WD}/atlas', exist_ok=True)
G = f'{WD}/gen_{who}'
o = np.asarray(Image.open(f'{WD}/{who}_front.png').convert('RGB')).astype(np.float32) / 255
H, W = o.shape[:2]; og = cv2.cvtColor(o, cv2.COLOR_RGB2GRAY)
def ell(shapes, blur=12):
    r = np.zeros((H, W), np.float32)
    for cx, cy, rx, ry in shapes: cv2.ellipse(r, (int(cx), int(cy)), (int(rx), int(ry)), 0, 0, 360, 1, -1)
    return cv2.GaussianBlur(r, (0, 0), blur)
EYES = ell(cfg['eyes']); MOUTH = ell([cfg['mouth']]); ROI = np.maximum(EYES, MOUTH)
bg = (np.abs(o - np.array([0.95, 0.93, 0.9])).max(2) < 0.01)
def proc(name):
    g = np.asarray(Image.open(f'{GD}/{who}_gen_{name}.png').convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    gg = cv2.cvtColor(g, cv2.COLOR_RGB2GRAY)
    inv = ((ROI < 0.05) & ~bg).astype(np.uint8)
    w = np.eye(2, 3, dtype=np.float32)
    try:
        cc, w = cv2.findTransformECC(og, gg, w, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), inv, 5)
    except cv2.error: cc = -1
    ga = cv2.warpAffine(g, w, (W, H), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    # colour match on skin around the edits (a ring outside the ROI, inside the face), per-channel linear fit
    ring = (cv2.GaussianBlur(ROI, (0, 0), 40) > 0.15) & (ROI < 0.05) & ~bg
    k = ring if ring.sum() > 2000 else inv.astype(bool)
    for c in range(3):
        A = np.stack([ga[..., c][k], np.ones(k.sum())], 1); s, b = np.linalg.lstsq(A, o[..., c][k], rcond=None)[0]
        ga[..., c] = np.clip(ga[..., c] * s + b, 0, 1)
    roi = EYES if name == 'blink' else ROI
    d = cv2.GaussianBlur(np.abs(ga - o).max(2), (0, 0), 3)
    m = (d > 0.05).astype(np.uint8) * (roi > 0.3).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m); keep = np.zeros_like(m)
    for i in range(1, n):
        if st[i, 4] > 250: keep[lab == i] = 1
    keep = binary_fill_holes(cv2.dilate(keep, np.ones((9, 9), np.uint8))).astype(np.uint8)
    m = cv2.dilate(keep, np.ones((21, 21), np.uint8)).astype(np.float32)
    m = cv2.GaussianBlur(m, (0, 0), 7)
    # Zaid fix: never leave the old mouth line / eye shapes peeking through holes or gaps in a diff mask:
    # each region the edit touches is replaced whole (ECC-aligned + colour-matched, so the seam is invisible)
    for reg in ([EYES] if name == 'blink' else [EYES, MOUTH]):
        if (m * (reg > 0.3)).sum() > 500: m = np.maximum(m, np.clip(reg * 1.6, 0, 1))
    m = m * roi
    out = o * (1 - m[..., None]) + ga * m[..., None]
    print(who, name, 'ecc', round(float(cc), 4), 'shift', w[:, 2].round(1), 'scale', w[0, 0].round(3), w[1, 1].round(3), 'mask px', int((m > 0.5).sum()))
    Image.fromarray((out * 255 + .5).astype(np.uint8)).save(f'{G}/face_{name}.png'); Image.fromarray((m * 255).astype(np.uint8)).save(f'{G}/mask_{name}.png')
for n in EDITS: proc(n)
# *_blink = the base face with the blink's eye region
L = lambda p: np.asarray(Image.open(p)).astype(np.float32) / 255
mb = L(f'{G}/mask_blink.png') * (EYES > 0.05); fb = L(f'{G}/face_blink.png')
for base in ('smile', 'grin', 'sad'):
    f = L(f'{G}/face_{base}.png'); m = L(f'{G}/mask_{base}.png')
    out = f * (1 - mb[..., None]) + fb * mb[..., None]
    Image.fromarray((out * 255 + .5).astype(np.uint8)).save(f'{G}/face_{base}_blink.png'); Image.fromarray((np.maximum(m, mb) * 255).astype(np.uint8)).save(f'{G}/mask_{base}_blink.png')
# bake through the mesh back into the UV atlas
M = np.load(f'{WD}/{who}_mesh.npz'); V, F, UV = M['v'], M['f'], M['uv']
fp = np.load(f'{WD}/{who}_proj.npz'); dep = fp['dep']; X0 = float(fp['X0']); Y1 = float(fp['Y1']); R = float(fp['R'])
tex = np.asarray(Image.open(f'{WD}/{who}_tex0.png').convert('RGB')).astype(np.float32) / 255; T = tex.shape[0]
up = f'{WD}/{who}_uvpos.npz'
if not os.path.exists(up):
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); vn = np.zeros_like(V)
    vid = M['vid']; acc = np.zeros((vid.max() + 1, 3), np.float32)   # smooth normals across UV seams
    for k in range(3): np.add.at(acc, vid[F[:, k]], fn)
    vn = acc[vid]; vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
    sel = np.all(V[F][:, :, 1] > cfg['win'][2] - 0.02, 1)
    P = np.stack([UV[:, 0] * T, (1 - UV[:, 1]) * T, np.zeros(len(V))], 1)
    pm, _, tid = raster(P, F[sel], np.concatenate([V, vn], 1).astype(np.float32), T, T, zbuf=False)
    np.savez(up, pm=pm, cov=tid >= 0)
d = np.load(up); pm = d['pm']; cov = d['cov']
X, Y, Z, NZ = pm[..., 0], pm[..., 1], pm[..., 2], pm[..., 5]
Hf, Wf = dep.shape; fx = (X - X0) * R; fy = (Y1 - Y) * R
inside = cov & (fx >= 0) & (fx < Wf - 1) & (fy >= 0) & (fy < Hf - 1)
fxi = np.clip(fx.astype(int), 0, Wf - 1); fyi = np.clip(fy.astype(int), 0, Hf - 1)
vis = inside & (Z >= dep[fyi, fxi] - 0.003) & (NZ > -0.1)   # Zaid: crease texels face sideways; still visible from the front
def save(img, name):
    Image.fromarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(f'{WD}/atlas/{who}-face-{name}.jpg', quality=85, optimize=True)
allch = np.zeros((T, T), bool)
for name in EDITS + ['smile_blink', 'grin_blink', 'sad_blink']:
    face = L(f'{G}/face_{name}.png')[..., :3]; m = L(f'{G}/mask_{name}.png')
    mx = fx.astype(np.float32); my = fy.astype(np.float32)
    samp = cv2.remap(face, mx - 0.5, my - 0.5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    ms = cv2.remap(m, mx - 0.5, my - 0.5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    ms = np.where(vis, ms, 0) * np.clip((NZ + 0.1) / 0.15, 0, 1)
    delta = (samp - tex) * ms[..., None]
    acc = delta.copy(); k = np.ones((3, 3), np.float32); filled = cov.copy()
    for _ in range(8):
        s = cv2.filter2D(acc * filled[..., None], -1, k, borderType=cv2.BORDER_CONSTANT); c = cv2.filter2D(filled.astype(np.float32), -1, k, borderType=cv2.BORDER_CONSTANT)
        new = (~filled) & (c > 0); acc[new] = s[new] / c[new][:, None]; filled = filled | new
    out = tex + acc; ch = np.abs(acc).max(2) > 0.01; allch |= ch
    save(out, name); print(who, name, 'changed texels', int(ch.sum()))
save(tex, 'neutral')
Image.fromarray((allch * 255).astype(np.uint8)).save(f'{WD}/atlas/{who}-changed.png')
