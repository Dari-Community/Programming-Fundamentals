import numpy as np, json
P=np.fromfile('pos.bin',np.float32).reshape(-1,3); I=np.fromfile('idx.bin',np.uint32).reshape(-1,3)
J=np.fromfile('joints_new.bin',np.uint16).reshape(-1,4); W=np.fromfile('weights_new.bin',np.float32).reshape(-1,4)
names=[j['name'] for j in json.load(open('jpos.json'))]
arm={i for i,n in enumerate(names) if n.endswith(('_l','_r')) and not n.startswith(('thigh','calf','foot','ball','clavicle'))}
aw=np.array([sum(w for j,w in zip(J[v],W[v]) if j in arm) for v in range(len(P))])
ta=aw[I]; yc=P[I].mean(1)[:,1]
cut=(ta.max(1)>0.5)&(ta.min(1)<0.5)&(yc<0.86)
print('removing',cut.sum(),'of',len(I))
I[~cut].astype(np.uint32).tofile('idx_new.bin')
