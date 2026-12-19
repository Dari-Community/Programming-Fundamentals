# Kid face expressions (texture swaps), glTF-native port of ../ (Barfi's face pipeline)

Same idea as Barfi: edit the face in a front projection of the head, bake it back through the mesh into the
base-colour atlas, one full 1024 JPEG per face. Differences for the kids:
- Reads the rigged GLB directly (`glbio.py`, numpy only, no Blender): rest-pose mesh, glTF UVs (v down), the
  embedded base-colour and normal maps.
- `align.py` colour-matches with a low-frequency, skin-weighted correction, so the edit keeps the model's own skin
  tone and shading (only the features change). ROIs live in `<who>/roi.json`.
- `bake.py` uses a loose depth test so crease walls (lip line, eye sockets) take the edit too.
- `flatnormal.py`: the GLB normal map carries the original eyes, brows and lip line as relief, which would ghost under
  every other expression. `<who>-face-normal.jpg` flattens it over the edited area; set it once as the material's
  normalMap (faces.js does this when the json has `normalMap`).
- `verify.py`: re-renders the head through every baked atlas (front + 3/4) next to the reference art.

Rebuild one kid (example: Aida), in `art3d/work_aida_face/`:

    python3 -c "import sys,io,numpy as np; sys.path.insert(0,'../pipeline/face/kids'); import glbio; from PIL import Image; \
      V,F,UV,_,_=glbio.mesh('../models/aida-rigged.glb'); np.savez('aida_mesh.npz',v=V,f=F,uv=UV); \
      Image.open(io.BytesIO(glbio.image_bytes('../models/aida-rigged.glb'))).convert('RGB').save('aida_tex0.png'); \
      Image.open(io.BytesIO(glbio.image_bytes('../models/aida-rigged.glb','normal'))).convert('RGB').save('aida_nrm.png')"
    python3 ../pipeline/face/kids/fwd.py aida -0.15 0.15 0.62 1.0 2400      # -> face_front.png
    # gen/gen_<face>.png: image-model edits of face_front.png (only mouth/eyes/brows changed); Aida's are in aida/
    python3 ../pipeline/face/kids/align.py ../pipeline/face/kids/aida/roi.json
    python3 ../pipeline/face/kids/combo.py 400                               # smile_blink, grin_blink, sad_blink
    python3 ../pipeline/face/kids/bake.py aida && python3 ../pipeline/face/kids/flatnormal.py aida
    python3 ../pipeline/face/kids/verify.py aida refs.png ../previews/aida-faces.png
    cp atlas/aida-face-*.jpg ../faces/ && python3 ../pipeline/face/kids/faces_json.py aida

Known limit: the mesh itself has a shallow lip crease and eye-socket bulges from the original face, so under strong
side light a faint trace of the original lip line can show on the open-mouth faces. Texture-only faces can't remove it.

## Previews (three.js, the same FaceController + Confetti the app will use)

Serve a folder holding `models/ faces/ web/` (symlinks to art3d/) plus `three/` (npm three), e.g. on port 8791, with
playwright + chromium installed (headless chromium on aarch64 needs libatk/libatk-bridge/libatspi/libxcomposite/
libxdamage unpacked from Debian debs onto LD_LIBRARY_PATH, and PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1). Then:

    CLIPS=celebrate_1 VIEW=reel node rec.mjs aida /tmp/frames 15 400     # PNG frames + faces.json per clip
    node facestills.mjs aida /tmp/fs 300 head                              # every face, pinned, close-up

`web/kid-faces-preview.html?who=<who>` loads models/<who>-rigged.glb and faces/<who>-faces.json; views include
`head`, `headq`, `upper` and `reel`. Aida's results: previews/aida-v2-reel.mp4 (one clip per mood, 15 fps),
previews/aida-v2-contact.png, previews/aida-faces-3d.png (three.js close-ups), previews/aida-faces.png (bake check).
