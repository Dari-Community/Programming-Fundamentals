import numpy as np, json
P=np.fromfile('pos.bin',np.float32).reshape(-1,3); d=np.load('geo.npy')
J=np.fromfile('joints.bin',np.uint16).reshape(-1,4); W=np.fromfile('weights.bin',np.float32).reshape(-1,4)
D0=0.97  # tail root (geodesic from tip)
ds=[0.97,0.76,0.56,0.37,0.19,0.0]  # joint params: tail_0..tail_4 heads, tip end
pts=[]
for t in ds:
    s=np.abs(d-t)<0.03
    if t==0.0: s=d<0.03
    pts.append(P[s].mean(0).tolist())
print('joint pts',np.round(pts,3))
nb=5; mids=[(ds[k]+ds[k+1])/2 for k in range(nb)]
newJ=J.copy().astype(np.int32); newW=W.copy()
TB=66  # first tail joint index (appended)
PELVIS=1
cnt=0
for v in np.where(d<1.12)[0]:
    t=d[v]
    # hat weights over segment mids
    w=np.zeros(nb)
    if t>=mids[0]: w[0]=1
    elif t<=mids[-1]: w[-1]=1
    else:
        for k in range(nb-1):
            if mids[k+1]<=t<=mids[k]:
                f=(mids[k]-t)/(mids[k]-mids[k+1]); w[k]=1-f; w[k+1]=f
    if t<=D0:
        js=[TB+k for k in range(nb) if w[k]>0][:2]; ws=[w[k] for k in range(nb) if w[k]>0][:2]
        js+= [0]*(4-len(js)); ws+=[0]*(4-len(ws))
        newJ[v]=js; newW[v]=ws
    else:
        # blend zone: tail_0 -> pelvis
        f=(t-D0)/(1.12-D0)  # 0 at root, 1 at end of blend
        f=f*f*(3-2*f)
        a=1-f
        old=dict()
        for j,ww in zip(J[v],W[v]): 
            if ww>0: old[int(j)]=old.get(int(j),0)+ww*f
        # pull leg/arm influence near butt to pelvis
        mix={TB:a}
        for j,ww in old.items(): mix[j]=mix.get(j,0)+ww
        items=sorted(mix.items(),key=lambda x:-x[1])[:4]
        s=sum(x[1] for x in items); items=[(j,ww/s) for j,ww in items]
        items+= [(0,0.0)]*(4-len(items))
        newJ[v]=[x[0] for x in items]; newW[v]=[x[1] for x in items]
    cnt+=1
# any remaining tail-area verts weighted to arms/hands? report
arm=set(range(8,56))
bad=[v for v in range(len(P)) if d[v]<1.4 and any(int(j) in arm and w>0.01 for j,w in zip(newJ[v],newW[v]))]
print('modified',cnt,'remaining arm-weighted verts near tail',len(bad))
newJ.astype(np.uint16).tofile('joints_new.bin'); newW.astype(np.float32).tofile('weights_new.bin')
json.dump({'pts':pts},open('tailpts.json','w'))
