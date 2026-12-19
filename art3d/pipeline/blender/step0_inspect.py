import bpy, bmesh, sys
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-1])
for o in bpy.data.objects:
    print(o.name,o.type,o.location[:],o.rotation_mode,tuple(o.rotation_euler),o.scale[:],o.parent)
    if o.type=='MESH':
        me=o.data; mw=o.matrix_world
        vs=[mw@v.co for v in me.vertices]
        mn=Vector([min(v[i] for v in vs) for i in range(3)]);mx=Vector([max(v[i] for v in vs) for i in range(3)])
        print(' verts',len(me.vertices),'faces',len(me.polygons),'bounds',mn[:],mx[:])
        bm=bmesh.new();bm.from_mesh(me)
        nm=sum(1 for e in bm.edges if not e.is_manifold);print(' nonmanifold edges',nm)
        # islands
        bm.verts.ensure_lookup_table()
        seen=set();isl=[]
        for v in bm.verts:
            if v.index in seen: continue
            st=[v];seen.add(v.index);n=0
            while st:
                x=st.pop();n+=1
                for e in x.link_edges:
                    y=e.other_vert(x)
                    if y.index not in seen: seen.add(y.index);st.append(y)
            isl.append(n)
        print(' islands',sorted(isl,reverse=True)[:10],len(isl))
        print(' mats',[m.name for m in me.materials], 'uv',[u.name for u in me.uv_layers])
        for m in me.materials:
            for n in m.node_tree.nodes:
                if n.type=='TEX_IMAGE': print('  img',n.image.name,n.image.size[:])
