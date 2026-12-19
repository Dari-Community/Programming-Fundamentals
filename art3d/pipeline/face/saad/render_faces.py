"""Cycles stills of Saad's head with each face texture swapped in (the real 3D model, normal map and all).
blender -b --python-use-system-env --python render_faces.py -- rigged.glb facesdir outdir px face1,face2,..."""
import bpy, sys, os, math
a=sys.argv[sys.argv.index('--')+1:]; src,fd,outd,px,names=a[0],a[1],a[2],int(a[3]),a[4].split(',')
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
mesh=[o for o in bpy.data.objects if o.type=='MESH'][0]; mat=mesh.active_material
texnode=[n for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and any(l.to_socket.name=='Base Color' for l in n.outputs[0].links)][0]
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.samples=10; sc.cycles.use_denoising=False; sc.render.threads_mode='FIXED'; sc.render.threads=2
sc.render.resolution_x=px; sc.render.resolution_y=px; sc.view_settings.view_transform='Standard'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(0.93,0.92,0.95,1); bg.inputs[1].default_value=0.9
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.type='ORTHO'; cam.data.ortho_scale=0.27
sun=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN')); sc.collection.objects.link(sun); sun.rotation_euler=(math.radians(50),0,math.radians(-25)); sun.data.energy=2.5
os.makedirs(outd,exist_ok=True)
views={'front':0,'q':25} if len(sys.argv)<0 else {'front':0}
nrm=None
if os.path.exists(os.path.join(fd,'saad-face-normal.jpg')):
    nt=[x for x in mat.node_tree.nodes if x.type=='TEX_IMAGE' and x is not texnode and any(l.to_node.type=='NORMAL_MAP' for l in x.outputs[0].links)]
    if nt: im=bpy.data.images.load(os.path.join(fd,'saad-face-normal.jpg')); im.colorspace_settings.name='Non-Color'; nt[0].image=im; print('NORMAL swapped')
for n in names:
    img=bpy.data.images.load(os.path.join(fd,f'saad-face-{n}.jpg')); texnode.image=img
    for v,ang in views.items():
        r=math.radians(ang); d=3
        cam.location=(d*math.sin(r),-d*math.cos(r),0.885); cam.rotation_euler=(math.radians(90),0,r)
        sc.render.filepath=os.path.join(outd,f'{n}_{v}.png'); bpy.ops.render.render(write_still=True)
    print('DONE',n,flush=True)
