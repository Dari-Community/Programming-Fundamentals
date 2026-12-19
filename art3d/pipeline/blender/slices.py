# print horizontal cross-section clusters of the point cloud (system python3)
import numpy as np, sys
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
v=np.load(sys.argv[1])['v']; step=float(sys.argv[2]) if len(sys.argv)>2 else 0.025
def clusters(pts,gap):
    t=cKDTree(pts); pr=t.query_pairs(gap,output_type='ndarray')
    import scipy.sparse as sp
    n=len(pts); g=sp.coo_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),shape=(n,n))
    k,l=connected_components(g,directed=False); return [pts[l==i] for i in range(k)]
for z in np.arange(0.0,1.0,step):
    s=v[(v[:,2]>=z)&(v[:,2]<z+step)]
    if len(s)<3: continue
    cs=[c for c in clusters(s[:,:2],0.02) if len(c)>4]
    cs.sort(key=lambda c:c[:,0].mean())
    print(f"z={z:.3f} "+" | ".join(f"x[{c[:,0].min():+.3f},{c[:,0].max():+.3f}] y[{c[:,1].min():+.3f},{c[:,1].max():+.3f}] n{len(c)}" for c in cs))
