# Align image-model face edits to face_front.png and cut a feathered mask of the changed area, limited to ROIs.
# usage (in work_<who>_face/): python3 align.py roi.json [names...]
# roi.json: {"ellipses": [[cx, cy, ax, ay], ...]} in face_front pixels (eyes+brows, mouth, cheeks).
import numpy as np, cv2, sys, json
from PIL import Image
from scipy.ndimage import binary_fill_holes
o = np.asarray(Image.open('face_front.png').convert('RGB')).astype(np.float32) / 255
H, W = o.shape[:2]; og = cv2.cvtColor(o, cv2.COLOR_RGB2GRAY)
cfg = json.load(open(sys.argv[1])); roi = np.zeros((H, W), np.float32)
for cx, cy, ax, ay in cfg['ellipses']: cv2.ellipse(roi, (cx, cy), (ax, ay), 0, 0, 360, 1, -1)
roi = cv2.GaussianBlur(roi, (0, 0), cfg.get('feather', 8))
bg = np.abs(o - np.array([0.95, 0.93, 0.9])).max(2) < 0.02
thr = cfg.get('thr', 0.06)
def proc(name):
    g = np.asarray(Image.open(f'gen/gen_{name}.png').convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32) / 255
    gg = cv2.cvtColor(g, cv2.COLOR_RGB2GRAY); w = np.eye(2, 3, dtype=np.float32)
    inv = ((roi < 0.05) & ~bg).astype(np.uint8)
    cc, w = cv2.findTransformECC(og, gg, w, cv2.MOTION_AFFINE, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), inv, 5)
    ga = cv2.warpAffine(g, w, (W, H), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    # colour match: low-frequency, skin-weighted (keeps the model's own skin tone and shading; features untouched)
    sk = np.array(cfg.get('skin', [0.80, 0.55, 0.42]), np.float32); tol = cfg.get('skin_tol', 0.16)
    wsk = ((np.abs(o - sk).max(2) < tol) & (np.abs(ga - sk).max(2) < tol * 1.4)).astype(np.float32)
    sig = cfg.get('lf_sigma', 25)
    bw = cv2.GaussianBlur(wsk, (0, 0), sig) + 1e-4
    lo = cv2.GaussianBlur(o * wsk[..., None], (0, 0), sig) / bw[..., None]
    lg = cv2.GaussianBlur(ga * wsk[..., None], (0, 0), sig) / bw[..., None]
    have = np.clip(bw / 0.15, 0, 1)[..., None]
    ga = np.clip(ga + (lo - lg) * have, 0, 1)
    d = cv2.GaussianBlur(np.abs(ga - o).max(2), (0, 0), 3)
    m = ((d > thr) & (roi > 0.3)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((11, 11), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m); keep = np.zeros_like(m)
    for i in range(1, n):
        if st[i, 4] > 150: keep[lab == i] = 1
    keep = binary_fill_holes(cv2.dilate(keep, np.ones((7, 7), np.uint8))).astype(np.uint8)
    m = cv2.dilate(keep, np.ones((17, 17), np.uint8)).astype(np.float32)
    m = cv2.GaussianBlur(m, (0, 0), 6) * roi
    out = o * (1 - m[..., None]) + ga * m[..., None]
    print(name, 'ecc', round(cc, 4), 'shift', w[:, 2].round(2), 'scale', w[0, 0].round(4), w[1, 1].round(4), 'mask px', int((m > 0.5).sum()))
    Image.fromarray((out * 255 + .5).astype(np.uint8)).save(f'gen/face_{name}.png')
    Image.fromarray((m * 255).astype(np.uint8)).save(f'gen/mask_{name}.png')
for n in sys.argv[2:] or ['smile', 'grin', 'laugh', 'blink', 'sad', 'surprised']: proc(n)
