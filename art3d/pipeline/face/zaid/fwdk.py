"""Front-ortho face render sampling the atlas -> <who>_front.png + projection. usage: fwdk.py who x0 x1 y0 y1 R"""
import numpy as np, sys, time
from PIL import Image
sys.path.insert(0, __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..')); from raster import raster
who = sys.argv[1]; X0, X1, Y0, Y1, R = map(float, sys.argv[2:7]); D = '/tmp/face/'
M = np.load(D + who + '_mesh.npz'); V, F, UV = M['v'], M['f'], M['uv']
tex = np.asarray(Image.open(D + who + '_tex0.png').convert('RGB')).astype(np.float32) / 255; TH = tex.shape[0]
W = int((X1 - X0) * R); H = int((Y1 - Y0) * R)
P = np.stack([(V[:, 0] - X0) * R, (Y1 - V[:, 1]) * R, V[:, 2]], 1)
sel = np.all(V[F][:, :, 1] > Y0 - 0.02, 1)
uvp, dep, tid = raster(P, F[sel], UV.astype(np.float32), H, W)
u = uvp[..., 0]; v = uvp[..., 1]
px = np.clip((u * TH).astype(int), 0, TH - 1); py = np.clip(((1 - v) * TH).astype(int), 0, TH - 1)
img = tex[py, px]; img[tid < 0] = [0.95, 0.93, 0.9]
Image.fromarray((img * 255).astype(np.uint8)).save(D + who + '_front.png')
np.savez(D + who + '_proj.npz', dep=dep, tid=tid, X0=X0, Y1=Y1, R=R)
print(who, W, H, 'tris', sel.sum())
