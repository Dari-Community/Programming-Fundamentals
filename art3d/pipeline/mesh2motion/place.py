exec(open('rig.py').read())
import json
J = {  # left side + center, world, model translated so body centered at x=0
 'root':[0,0,0],
 'pelvis':[0,0.50,0.0], 'spine_01':[0,0.62,0.0], 'spine_02':[0,0.76,-0.01], 'spine_03':[0,0.90,-0.02],
 'neck_01':[0,1.02,-0.03], 'head':[0,1.13,-0.02], 'head_leaf':[0,1.95,0.0],
 'clavicle_l':[0.06,0.95,0.0], 'upperarm_l':[0.29,0.94,-0.03], 'lowerarm_l':[0.44,0.78,-0.03], 'hand_l':[0.50,0.63,0.0],
 'thigh_l':[0.15,0.46,0.02], 'calf_l':[0.17,0.28,0.04], 'foot_l':[0.19,0.12,0.0], 'ball_l':[0.19,0.03,0.14], 'ball_leaf_l':[0.19,0.02,0.23],
}
HAND_TIP_L=[0.53,0.42,0.02]
for k in list(J):
    if k.endswith('_l'): x,y,z=J[k]; J[k[:-2]+'_r']=[-x,y,z]
def R_between(a,b):
    a=np.array(a,float);b=np.array(b,float);a/=np.linalg.norm(a);b/=np.linalg.norm(b)
    v=np.cross(a,b);c=a@b
    if np.linalg.norm(v)<1e-9: return np.eye(3)
    vx=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]])
    return np.eye(3)+vx+vx@vx*(1/(1+c))
rots=[]
for s,sign in [('l',1),('r',-1)]:
    tip=[sign*HAND_TIP_L[0],HAND_TIP_L[1],HAND_TIP_L[2]]
    chain=[(f'upperarm_{s}',J[f'lowerarm_{s}'],J[f'upperarm_{s}']),(f'lowerarm_{s}',J[f'hand_{s}'],J[f'lowerarm_{s}']),(f'hand_{s}',tip,J[f'hand_{s}'])]
    Wpar=world(name[f'clavicle_{s}'])[:3,:3]
    for b,child,me in chain:
        L=local(name[b])[:3,:3]; L=L/np.linalg.norm(L,axis=0)
        W=Wpar@L
        d=W@np.array([0,1,0])
        R=R_between(d,np.array(child)-np.array(me))
        Wn=R@W
        Ln=Wpar.T@Wn
        e=Rot.from_matrix(Ln).as_euler('XYZ',degrees=True)
        rots.append({'name':b,'rotation_deg':[round(float(x),3) for x in e]})
        print(b,'angle',round(np.degrees(np.arccos(np.clip((np.trace(R)-1)/2,-1,1))),1))
        Wpar=Wn
order=['root','pelvis','spine_01','spine_02','spine_03','neck_01','head','head_leaf','clavicle_l','clavicle_r','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','hand_l','hand_r','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r','ball_l','ball_r','ball_leaf_l','ball_leaf_r']
pos=[{'name':k,'position':J[k]} for k in order]
json.dump({'rot':{'bones':rots,'mirror':False},'pos':{'bones':pos,'mirror':False}},open('place.json','w'))
print(json.dumps(rots))
