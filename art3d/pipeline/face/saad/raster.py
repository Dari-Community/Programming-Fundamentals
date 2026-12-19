import numpy as np
def raster(P, F, attrs, H, W, zbuf=True):
    """P: (N,3) screen coords (x px, y px, depth: larger = closer). F: (M,3) tris. attrs: (N,C).
    Returns (img (H,W,C), depth (H,W), triid (H,W))."""
    C = attrs.shape[1]
    out = np.zeros((H, W, C), np.float32); dep = np.full((H, W), -np.inf, np.float32); tid = np.full((H, W), -1, np.int32)
    T = P[F]  # M,3,3
    mn = np.floor(T[:, :, :2].min(1)).astype(int); mx = np.ceil(T[:, :, :2].max(1)).astype(int)
    ok = (mx[:, 0] >= 0) & (mn[:, 0] < W) & (mx[:, 1] >= 0) & (mn[:, 1] < H)
    for i in np.nonzero(ok)[0]:
        x0, y0 = max(mn[i, 0], 0), max(mn[i, 1], 0); x1, y1 = min(mx[i, 0], W - 1), min(mx[i, 1], H - 1)
        if x1 < x0 or y1 < y0: continue
        a, b, c = T[i]
        ys, xs = np.mgrid[y0:y1 + 1, x0:x1 + 1]; px = xs + 0.5; py = ys + 0.5
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-12: continue
        w0 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / d
        w1 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / d
        w2 = 1 - w0 - w1
        e = -1e-4
        m = (w0 >= e) & (w1 >= e) & (w2 >= e)
        if not m.any(): continue
        z = w0 * a[2] + w1 * b[2] + w2 * c[2]
        yy, xx = ys[m], xs[m]; z = z[m]
        if zbuf:
            k = z > dep[yy, xx]; yy, xx, z = yy[k], xx[k], z[k]
            wsel = (w0[m][k], w1[m][k], w2[m][k])
        else:
            wsel = (w0[m], w1[m], w2[m])
        fa = attrs[F[i]]
        out[yy, xx] = wsel[0][:, None] * fa[0] + wsel[1][:, None] * fa[1] + wsel[2][:, None] * fa[2]
        dep[yy, xx] = z; tid[yy, xx] = i
    return out, dep, tid
