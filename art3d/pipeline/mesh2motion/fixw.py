import numpy as np, json
P=np.fromfile('pos.bin',np.float32).reshape(-1,3); d=np.load('geo.npy')
J=np.fromfile('joints_raw.bin',np.uint16).reshape(-1,4).astype(np.int32); W=np.fromfile('weights_raw.bin',np.float32).reshape(-1,4).copy()
jp=json.load(open('jpos.json')); names=[j['name'] for j in jp]; idx={n:i for i,n in enumerate(names)}
pos=np.array([j['pos'] for j in jp]); par=[idx.get(j['parent'],-1) for j in jp]
def armchain(s):
    return [i for i,n in enumerate(names) if n.endswith('_'+s) and not n.startswith(('clavicle','thigh','calf','foot','ball'))]
ARM={'l':set(armchain('l')),'r':set(armchain('r'))}
ARMALL=ARM['l']|ARM['r']
SPINE=[idx[n] for n in ['pelvis','spine_01','spine_02','spine_03']]
def segdist(p,cands):
    best=None
    for c in cands:
        a=pos[c]; ch=[k for k in range(len(names)) if par[k]==c]
        b=pos[ch[0]] if ch else a
        ab=b-a; t=0 if ab@ab<1e-12 else np.clip((p-a)@ab/(ab@ab),0,1); dd=np.linalg.norm(p-(a+t*ab))
        if best is None or dd<best[0]: best=(dd,c)
    return best[1]
def setw(v,acc):
    it=sorted([x for x in acc.items() if x[1]>1e-4],key=lambda x:-x[1])[:4]; s=sum(w for _,w in it)
    it=[(j,w/s) for j,w in it]+[(0,0.0)]*(4-len(it)); J[v]=[j for j,_ in it]; W[v]=[w for _,w in it]
def segd(p,a,b):
    ab=b-a; t=np.clip((p-a)@ab/(ab@ab),0,1); return np.linalg.norm(p-(a+t*ab))
bx=[0.35,0.5,0.62,0.75,0.86]; bv=[0.40,0.385,0.355,0.33,0.30]
narm=nbody=nfb=0
for v in range(len(P)):
    if d[v]<1.12: continue
    x,y,z=P[v]
    if y>0.86 or y<0.33: continue
    s='l' if x>0 else 'r'
    acc={int(j):float(w) for j,w in zip(J[v],W[v]) if w>0}
    ra=min(segd(P[v],pos[idx[a+'_'+s]],pos[idx[b2+'_'+s]]) for a,b2 in [('upperarm','lowerarm'),('lowerarm','hand'),('hand','middle_04_leaf')])
    rt=np.sqrt((x/0.33)**2+(z/0.30)**2)
    if ra/0.115 < rt:
        new={j:w for j,w in acc.items() if j in ARM[s]}
        if not new: new={segdist(P[v],[c for c in ARM[s] if 'leaf' not in names[c]]):1.0}; nfb+=1
        if new!=acc: narm+=1
        setw(v,new)
    else:
        new={j:w for j,w in acc.items() if j not in ARMALL}
        cl=idx['clavicle_'+s]
        if cl in new:
            f=np.clip((y-0.74)/(0.86-0.74),0,1); f=f*f*(3-2*f)
            moved=new[cl]*(1-f); new[cl]*=f
            if moved>0: sp=segdist(P[v],SPINE); new[sp]=new.get(sp,0)+moved
        if not new: new={segdist(P[v],SPINE):1.0}; nfb+=1
        if new!=acc: nbody+=1
        setw(v,new)
# head blend
H=idx['head']; lo,hi=1.10,1.16
for v in np.where((P[:,1]>lo)&(d>1.2))[0]:
    f=min(1,(P[v,1]-lo)/(hi-lo)); f=f*f*(3-2*f)
    acc={}
    for j,w in zip(J[v],W[v]):
        if w>0: acc[int(j)]=acc.get(int(j),0)+w*(1-f)
    acc[H]=acc.get(H,0)+f; setw(v,acc)
J.astype(np.uint16).tofile('joints.bin'); W.astype(np.float32).tofile('weights.bin')
print('arm fixed',narm,'body fixed',nbody,'fallback',nfb)
