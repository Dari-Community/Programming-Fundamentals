import json,struct,numpy as np
from scipy.spatial.transform import Rotation as Rot
f=open('/workspace/work/3d/m2m/static/rigs/rig-human.glb','rb').read()
l=struct.unpack('<I',f[12:16])[0]; g=json.loads(f[20:20+l])
N=g['nodes']; parent={}
for i,n in enumerate(N):
    for c in n.get('children',[]): parent[c]=i
def local(i):
    n=N[i]; q=n.get('rotation',[0,0,0,1]); t=n.get('translation',[0,0,0]); s=n.get('scale',[1,1,1])
    M=np.eye(4); M[:3,:3]=Rot.from_quat(q).as_matrix()*np.array(s); M[:3,3]=t; return M
def world(i):
    M=local(i)
    while i in parent: i=parent[i]; M=local(i)@M
    return M
name={n['name']:i for i,n in enumerate(N)}
