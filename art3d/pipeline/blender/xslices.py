import numpy as np, sys
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
import scipy.sparse as sp
v=np.load(sys.argv[1])['v']; ax=int(sys.argv[2]); lo,hi,st=map(float,sys.argv[3:6]); zmin=float(sys.argv[6]) if len(sys.argv)>6 else -1; zmax=float(sys.argv[7]) if len(sys.argv)>7 else 9
oth=[i for i in range(3) if i!=ax]
v=v[(v[:,2]>=zmin)&(v[:,2]<=zmax)]
for x in np.arange(lo,hi,st):
    s=v[(v[:,ax]>=x)&(v[:,ax]<x+st)][:,oth]
    if len(s)<3: continue
    t=cKDTree(s); pr=t.query_pairs(0.02,output_type='ndarray'); n=len(s)
    k,l=connected_components(sp.coo_matrix((np.ones(len(pr)),(pr[:,0],pr[:,1])),shape=(n,n)),directed=False)
    cs=[s[l==i] for i in range(k) if (l==i).sum()>4]; cs.sort(key=lambda c:c[:,1].mean())
    print(f"{'xyz'[ax]}={x:+.3f} "+" | ".join(f"{'xyz'[oth[0]]}[{c[:,0].min():+.3f},{c[:,0].max():+.3f}] {'xyz'[oth[1]]}[{c[:,1].min():+.3f},{c[:,1].max():+.3f}]" for c in cs))
