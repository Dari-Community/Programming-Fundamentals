# Front-ortho render of a kid's head, sampling the base-colour atlas -> face_front.png + face_proj.npz.
# usage (in work_<who>_face/): python3 fwd.py <who> X0 X1 Y0 Y1 R
import numpy as np, sys, os, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from PIL import Image
from raster import raster
who = sys.argv[1]; X0, X1, Y0, Y1, R = map(float, sys.argv[2:7])
M = np.load(f'{who}_mesh.npz'); V, F, UV = M['v'], M['f'], M['uv']
tex = np.asarray(Image.open(f'{who}_tex0.png').convert('RGB')).astype(np.float32) / 255; TH = tex.shape[0]
W = int((X1 - X0) * R); H = int((Y1 - Y0) * R)
P = np.stack([(V[:, 0] - X0) * R, (Y1 - V[:, 1]) * R, V[:, 2]], 1)   # glTF: +Z faces the viewer
sel = np.all(V[F][:, :, 1] > Y0 - 0.02, 1) & np.all(V[F][:, :, 2] > -0.05, 1)
t = time.time(); uvp, dep, tid = raster(P, F[sel], UV.astype(np.float32), H, W); print('raster', round(time.time() - t, 1), W, H)
u = uvp[..., 0]; v = uvp[..., 1]
px = np.clip((u * TH).astype(int), 0, TH - 1); py = np.clip((v * TH).astype(int), 0, TH - 1)   # glTF uv: v down
img = tex[py, px]; img[tid < 0] = [0.95, 0.93, 0.9]
Image.fromarray((img * 255).astype(np.uint8)).save('face_front.png')
np.savez('face_proj.npz', dep=dep, tid=tid, X0=X0, Y1=Y1, R=R, uv=uvp)
