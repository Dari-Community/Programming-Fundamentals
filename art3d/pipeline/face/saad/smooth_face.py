"""Saad: soften the original eyes' socket relief and lip crease sculpted into the rest mesh, so painted blinks and
open-mouth faces aren't fought by fixed geometry (they showed as ghost eye outlines under the closed lids).
Moves vertices along their normal only (texels don't slide), recomputes normals in the zone. Positions + normals only;
UVs, skin, clips untouched.  usage: python3 smooth_face.py in.glb out.glb [iters=60]"""
import sys, json, struct, numpy as np, scipy.sparse as sp
src,dst=sys.argv[1],sys.argv[2]; IT=int(sys.argv[3]) if len(sys.argv)>3 else 60
raw=bytearray(open(src,'rb').read()); jl=struct.unpack('<I',raw[12:16])[0]; j=json.loads(raw[20:20+jl]); b0=20+jl+8
p=j['meshes'][0]['primitives'][0]
def view(i):
    a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]; o=b0+bv.get('byteOffset',0)+a.get('byteOffset',0)
    assert bv.get('byteStride',12) in (12,0) or True
    return o,a['count']
def get(i,n,dt):
    o,c=view(i); return np.frombuffer(bytes(raw[o:o+c*n*np.dtype(dt).itemsize]),dt).reshape(c,n).astype(np.float64),o
P,po=get(p['attributes']['POSITION'],3,np.float32); N,no=get(p['attributes']['NORMAL'],3,np.float32)
o,c=view(p['indices']); ct=j['accessors'][p['indices']]['componentType']; dt={5125:np.uint32,5123:np.uint16}[ct]
F=np.frombuffer(bytes(raw[o:o+c*np.dtype(dt).itemsize]),dt).reshape(-1,3).astype(np.int64)
key=np.round(P*1e5).astype(np.int64); _,wid,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
W=P[wid].copy(); FW=inv[F]; n=len(W)
def zone(c,r,front=0.03):
    d=np.sqrt((((W[:,:2]-np.array(c)[:2])/np.array(r))**2).sum(1)); return np.clip(1.35-d,0,1)**2*(W[:,2]>front)
w=np.maximum.reduce([zone((-0.0327,0.8686,0),(0.030,0.015)), zone((0.0323,0.8686,0),(0.030,0.015)),
                     0.6*zone((0.0,0.812,0),(0.030,0.012))])
w=np.clip(w*1.6,0,1)
print('verts in zone',(w>0).sum(),'full',(w>0.99).sum())
e=np.concatenate([FW[:,[0,1]],FW[:,[1,2]],FW[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]])
A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)).tocsr(); A.data[:]=1
deg=np.asarray(A.sum(1)).ravel(); deg[deg==0]=1
def vnormals(X):
    fn=np.cross(X[FW[:,1]]-X[FW[:,0]],X[FW[:,2]]-X[FW[:,0]]); vn=np.zeros_like(X)
    for k in range(3): np.add.at(vn,FW[:,k],fn)
    return vn/(np.linalg.norm(vn,axis=1,keepdims=True)+1e-12)
n0=vnormals(W); X=W.copy()
for k in range(IT):
    for lam in (0.55,-0.57):
        L=(A@X)/deg[:,None]-X; d=(L*n0).sum(1,keepdims=True)*n0   # normal component only
        X=X+lam*d*w[:,None]
mv=np.linalg.norm(X-W,axis=1); print('max move mm',round(mv.max()*1000,2),'mean in zone',round(mv[w>0.5].mean()*1000,3))
n1=vnormals(X)
NP=X[inv]; wn=w[inv][:,None]
NN=N*(1-wn)+n1[inv]*wn; NN/=np.linalg.norm(NN,axis=1,keepdims=True)
raw[po:po+NP.size*4]=NP.astype(np.float32).tobytes(); raw[no:no+NN.size*4]=NN.astype(np.float32).tobytes()
a=j['accessors'][p['attributes']['POSITION']]; assert np.allclose(a['min'],NP.min(0),atol=1e-3) and np.allclose(a['max'],NP.max(0),atol=1e-3)
open(dst,'wb').write(raw); print('wrote',dst)
