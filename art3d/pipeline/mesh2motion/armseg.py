import numpy as np, scipy.sparse as sp
from scipy.sparse.csgraph import dijkstra
P=np.fromfile('pos.bin',np.float32).reshape(-1,3); I=np.fromfile('idx.bin',np.uint32).reshape(-1,3)
key=np.round(P/1e-5).astype(np.int64); _,uid,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
U=P[uid]; F=inv[I]
e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); w=np.linalg.norm(U[e[:,0]]-U[e[:,1]],axis=1)
G=sp.coo_matrix((w,(e[:,0],e[:,1])),shape=(len(U),len(U))).tocsr(); G=G.maximum(G.T)
out={}
for side,sg in [('l',1),('r',-1)]:
    cand=np.where((U[:,0]*sg>0.4)&(U[:,1]<0.5))[0]
    tip=cand[np.argmin(U[cand,1])]
    d=dijkstra(G,indices=tip)
    print(side,'tip',U[tip])
    # sample landmarks
    for name,pt in [('wrist',(0.50,0.63,0.0)),('elbow-outer',(0.52,0.80,-0.03)),('armpit',(0.32,0.82,0.0)),('shoulder-top',(0.36,1.0,-0.03)),('hip-side',(0.33,0.5,0.0)),('chest',(0.2,0.8,0.25))]:
        q=np.array(pt)*[sg,1,1]; k=np.argmin(np.linalg.norm(U-q,axis=1)); print('  ',name,np.round(U[k],2),round(d[k],3))
    out[side]=d[inv]
np.savez('armgeo.npz',**out)
