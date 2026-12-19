# Re-render the head through each baked atlas (front + 3/4 views) and tile them with the reference art.
# usage (in work_<who>_face/): python3 verify.py <who> <ref.png> <out.png>
import numpy as np, sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from PIL import Image, ImageDraw
from raster import raster
who, ref, outp = sys.argv[1:4]
M = np.load(f'{who}_mesh.npz'); V, F, UV = M['v'], M['f'], M['uv']
names = ['neutral', 'smile', 'smile_blink', 'grin', 'grin_blink', 'laugh', 'blink', 'sad', 'sad_blink', 'surprised']
fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); vn = np.zeros_like(V)
for k in range(3): np.add.at(vn, F[:, k], fn)
vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-12
def view(ang, R=1300, X0=-0.17, X1=0.17, Y0=0.62, Y1=1.02):
    a = np.radians(ang); Ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    Vr = V @ Ry.T; N = vn @ Ry.T
    W = int((X1 - X0) * R); H = int((Y1 - Y0) * R)
    P = np.stack([(Vr[:, 0] - X0) * R, (Y1 - Vr[:, 1]) * R, Vr[:, 2]], 1)
    sel = np.all(V[F][:, :, 1] > Y0 - 0.03, 1)
    at, _, tid = raster(P, F[sel], np.concatenate([UV, N], 1).astype(np.float32), H, W)
    L = np.array([0.3, 0.5, 0.8]); L /= np.linalg.norm(L)
    sh = 0.55 + 0.45 * np.clip((at[..., 2:5] @ L), 0, 1)
    return at[..., 0], at[..., 1], tid, sh
views = [view(0), view(35)]
tiles = []
for n in names:
    tex = np.asarray(Image.open(f'atlas/{who}-face-{n}.jpg').convert('RGB')).astype(np.float32) / 255; T = tex.shape[0]
    row = []
    for u, v, tid, sh in views:
        img = tex[np.clip((v * T).astype(int), 0, T - 1), np.clip((u * T).astype(int), 0, T - 1)] * sh[..., None]
        img[tid < 0] = [0.96, 0.94, 0.9]; row.append(Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)))
    tiles.append((n, row))
w, h = tiles[0][1][0].size
r = Image.open(ref).convert('RGB'); r.thumbnail((w * 2, h * 2))
sheet = Image.new('RGB', (w * 5 * 2 + 10 * 5, (h + 20) * 2 + r.size[1] + 10), 'white'); d = ImageDraw.Draw(sheet)
for i, (n, row) in enumerate(tiles):
    x = (i % 5) * (2 * w + 10); y = (i // 5) * (h + 20)
    d.text((x + 4, y + 3), n, fill='black'); sheet.paste(row[0], (x, y + 18)); sheet.paste(row[1], (x + w, y + 18))
sheet.paste(r, (0, (h + 20) * 2 + 10)); sheet.save(outp); print('wrote', outp, sheet.size)
