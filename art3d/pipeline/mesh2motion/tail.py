import numpy as np, scipy.sparse as sp
from scipy.sparse.csgraph import dijkstra
P=np.fromfile('pos.bin',np.float32).reshape(-1,3); I=np.fromfile('idx.bin',np.uint32).reshape(-1,3)
# weld
key=np.round(P/1e-5).astype(np.int64); _,uid,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
U=P[uid]; F=inv[I]
e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); w=np.linalg.norm(U[e[:,0]]-U[e[:,1]],axis=1)
G=sp.coo_matrix((w,(e[:,0],e[:,1])),shape=(len(U),len(U))).tocsr(); G=G.maximum(G.T)
tip=np.argmin(U[:,0]); print('tip',U[tip])
d=dijkstra(G,indices=tip)
np.save('geo.npy',d[inv]); np.save('inv.npy',inv)
for t in np.arange(0,1.6,0.05):
    s=(d>=t)&(d<t+0.05)
    if s.sum()==0: continue
    c=U[s].mean(0); r=np.linalg.norm(U[s]-c,axis=1)
    print(f"{t:.2f} n{s.sum():5d} c{np.round(c,3)} rmean{r.mean():.3f} rmax{r.max():.3f}")
