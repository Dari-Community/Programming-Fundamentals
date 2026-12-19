import trimesh,numpy as np,json
s=trimesh.load('/workspace/work/3d/out/barfi-stand.glb',force='scene')
m=s.dump(concatenate=True)
v=np.array(m.vertices)
mn,mx=v.min(0),v.max(0)
off=np.array([-(mn[0]+mx[0])/2,-mn[1],-(mn[2]+mx[2])/2]); v=v+off
print('faces',len(m.faces),'offset',off)
np.save('verts.npy',v)
def islands(xs,gap=0.03):
    xs=np.sort(xs); out=[[xs[0],xs[0]]]
    for x in xs[1:]:
        if x-out[-1][1]>gap: out.append([x,x])
        else: out[-1][1]=x
    return out
for y in np.arange(0.0,2.0,0.05):
    sel=v[(v[:,1]>=y)&(v[:,1]<y+0.05)]
    if len(sel)==0: continue
    isl=islands(sel[:,0])
    desc=[]
    for a,b in isl:
        ss=sel[(sel[:,0]>=a)&(sel[:,0]<=b)]
        desc.append(f"x[{a:.2f},{b:.2f}] z[{ss[:,2].min():.2f},{ss[:,2].max():.2f}] n{len(ss)}")
    print(f"y{y:.2f}: "+' | '.join(desc))
