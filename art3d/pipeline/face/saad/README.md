# Saad face expressions (texture swaps) + face-ready rig

Same idea as Barfi's and the kids' pipelines (`../`, `../kids/`): edit the face in a front projection of the head,
bake it back through the mesh into the base-colour atlas, one full 1024 JPEG per face (`faces/saad-face-*.jpg`),
timelines + confetti in `faces/saad-faces.json` (shared `faces/timelines.json`, checked against his 30 clips by
`../kids/faces_json.py saad`). Works with `web/faces.js` (FaceController, incl. the `normalMap` key) and `web/confetti.js`.

Keeping him true to his photos (`characters/saad-face.png`): every edit only touches eyes, brows, mouth and cheeks
(ROI masks in `align.py`), so the fringe, ears, nose, skin tone and proportions stay the model's own. Surprised keeps
his own eyes (the image model enlarged them), only brows + an "oh" mouth change. His small cheek mole (left cheek,
below the eye, in the photos) was lost by image-to-3D; `combo.py` paints it back on every face, neutral included.

Run in a work dir (e.g. `art3d/work_saad/`, not committed) with the ORIGINAL rigged GLB
(`git show 90950c1:art3d/models/saad-rigged.glb > saad-rigged-orig.glb`) and saad-stand.glb:
1. extract: `glbio.py` -> `saad_mesh.npz` (rest mesh, glTF UVs, v down) + the 4096 base map of saad-stand.glb resized to
   `saad_atlas2048.png` (same UVs as the rigged mesh).
2. `fwd.py`: front-ortho head (x -0.115..0.115, y 0.765..1.005, 4400 px/m) -> `face_front.png` + depth.
3. `gen/gen_<face>.jpg`: image-model edits of face_front (smile, grin, laugh, blink, sad, surprised; kept here).
4. `align.py` (ECC affine + colour match + changed-area masks inside ROIs), `combo.py` (*_blink faces, mole) -> `gen/final_*`.
5. `smooth_face.py orig.glb smooth.glb 250`: the mesh had the original eye sockets and lip crease sculpted in, which
   ringed the painted closed lids; flattens them along the normal only (UVs, skin, clips untouched).
6. `bake.py` with `MESH/PROJ/UVPOS` pointing at the smoothed mesh: remap bake at 2048 (loose depth test, socket walls
   included, non-visible texels + gutter take neighbours' edit), downscale to 1024, then a splat pass that writes each
   front pixel into the four 1024 texels the GPU's bilinear filter reads (thin sliver triangles round the eyes cover no
   texel centre otherwise) -> `atlas/saad-face-*.jpg`.
7. `flatnormal.py` -> `saad-face-normal.jpg` (normal map flattened where any face differs); `rebuild_glb.py smooth.glb out.glb`
   -> `models/saad-rigged.glb`: smoothed relief, neutral face (with mole) as the embedded base colour, flattened normal
   map, roughness/metallic evened over the face (the old eyes' gloss also ringed the lids).
8. Checks: `verify.py` (bake reprojection next to the photo, `previews/saad-faces-bake.jpg`), `zoomcheck.py`,
   `render_faces.py` (Blender Cycles stills), and three.js close-ups through `web/kid-faces-preview.html`
   (`previews/saad-faces-3d.jpg`).

Known limits: a faint trace of the old eye contour can still show on closed lids under strong side light; the
eye-area UV islands are small (Hunyuan atlas), so lids and lashes are soft at 1024.

## Confetti + previews
Confetti events come from the shared `faces/timelines.json` (celebrate_1-3 twice each, cheer_1-3, dance_1-3 once at
the start, clap_3 at the finale: 13 events in 10 clips) and play through `web/confetti.js`. Checked headless in
three.js (`web/kid-faces-preview.html?who=saad`, `../kids/rec.mjs`): all 30 clips load and switch faces, all 13 events
fire, 0 page errors. `previews/saad-v2-reel.mp4` (one clip per mood, 15 fps, 480 px, face name on screen) and
`previews/saad-v2-contact.jpg` (8 frames per clip) were made with `CLIPS=<clip> VIEW=reel node rec.mjs saad <dir> 15 480`
(fresh page per clip so confetti from one clip doesn't drift into the next).
