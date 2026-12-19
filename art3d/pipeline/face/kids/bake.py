# Bake edited front-projection faces back into the base-colour atlas through the mesh (glTF UVs, v down).
# usage (in work_<who>_face/): python3 bake.py <who> [names...]  -> atlas/<who>-face-<name>.jpg (1024, q85)
import numpy as np, cv2, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from PIL import Image
from raster import raster
who = sys.argv[1]
M = np.load(f'{who}_mesh.npz'); V, F, UV = M['v'], M['f'], M['uv']
fp = np.load('face_proj.npz'); dep = fp['dep']; X0 = float(fp['X0']); Y1 = float(fp['Y1']); R = float(fp['R'])
tex = np.asarray(Image.open(f'{who}_tex0.png').convert('RGB')).astype(np.float32) / 255; T = tex.shape[0]
Hf, Wf = dep.shape
Ymin = Y1 - Hf / R
if not os.path.exists('uvpos.npz'):
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); vn = np.zeros_like(V)
    for k in range(3): np.add.at(vn, F[:, k], fn)
    vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
    sel = np.all(V[F][:, :, 1] > Ymin - 0.02, 1)
    P = np.stack([UV[:, 0] * T, UV[:, 1] * T, np.zeros(len(V))], 1)
    pm, _, tid = raster(P, F[sel], np.concatenate([V, vn], 1).astype(np.float32), T, T, zbuf=False)
    np.savez('uvpos.npz', pm=pm, cov=tid >= 0)
d = np.load('uvpos.npz'); pm = d['pm']; cov = d['cov']
X, Y, Z, NZ = pm[..., 0], pm[..., 1], pm[..., 2], pm[..., 5]
fx = (X - X0) * R; fy = (Y1 - Y) * R
inside = cov & (fx >= 0) & (fx < Wf - 1) & (fy >= 0) & (fy < Hf - 1)
fxi = np.clip(fx.astype(int), 0, Wf - 1); fyi = np.clip(fy.astype(int), 0, Hf - 1)
ZT = float(os.environ.get("ZTOL", 0.012)); NZ0 = float(os.environ.get("NZ0", -0.2))
vis = inside & (Z >= dep[fyi, fxi] - ZT) & (NZ > NZ0)   # loose: crease walls (lip line, eye sockets) must take the edit too
os.makedirs('atlas', exist_ok=True)
def bake(name):
    face = np.asarray(Image.open(f'gen/face_{name}.png').convert('RGB')).astype(np.float32) / 255
    m = np.asarray(Image.open(f'gen/mask_{name}.png')).astype(np.float32) / 255
    mx = fx.astype(np.float32); my = fy.astype(np.float32)
    samp = cv2.remap(face, mx - 0.5, my - 0.5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    ms = cv2.remap(m, mx - 0.5, my - 0.5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    ms = np.where(vis, ms, 0) * np.clip((NZ - NZ0) / 0.3, 0, 1)
    delta = (samp - tex) * ms[..., None]
    acc = delta.copy(); k = np.ones((3, 3), np.float32); filled = cov.copy()
    for _ in range(6):   # push the edit into UV gutters (1024 atlas: 6 px)
        s = cv2.filter2D(acc * filled[..., None], -1, k, borderType=cv2.BORDER_CONSTANT)
        c = cv2.filter2D(filled.astype(np.float32), -1, k, borderType=cv2.BORDER_CONSTANT)
        new = (~filled) & (c > 0); acc[new] = s[new] / c[new][:, None]; filled = filled | new
    out = np.clip(tex + acc, 0, 1)
    Image.fromarray((out * 255 + .5).astype(np.uint8)).save(f'atlas/{who}-face-{name}.jpg', quality=85, optimize=True)
    ch = np.abs(acc).max(2) > 0.01; ys, xs = np.nonzero(ch)
    print(name, 'changed texels', ch.sum(), 'bbox', xs.min(), ys.min(), xs.max(), ys.max(), 'jpg', os.path.getsize(f'atlas/{who}-face-{name}.jpg'))
    return ch
allch = None
for n in sys.argv[2:] or ['smile', 'smile_blink', 'grin', 'grin_blink', 'laugh', 'blink', 'sad', 'sad_blink', 'surprised']:
    ch = bake(n); allch = ch if allch is None else allch | ch
Image.fromarray((allch * 255).astype(np.uint8)).save('atlas/changed.png')
Image.fromarray((tex * 255 + .5).astype(np.uint8)).save(f'atlas/{who}-face-neutral.jpg', quality=85, optimize=True)
