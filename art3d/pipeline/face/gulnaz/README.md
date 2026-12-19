# Gulnaz face expressions (Barfi's face pipeline, ported; no Blender needed)

Same method as `pipeline/face` (Barfi): edit a front projection of the head, bake back through the mesh UVs.
Everything runs in system python3 (numpy, opencv, scipy, Pillow) from a work dir (e.g. `art3d/work_gulnaz/`, not committed).

1. `glb_extract.py ../models/gulnaz-rigged.glb gulnaz-rigged` -> bind-pose mesh `gulnaz-rigged_mesh.npz` + the 1024 base-colour atlas
   `gulnaz-rigged_tex0.png` (identical to gulnaz-stand.glb's atlas). Needs `../pipeline/face/raster.py` copied next to it.
2. `fwd.py`: front-ortho (+Z) face window x -0.13..0.13, y 0.74..0.97, 4000 px/m -> `face_front.png` (1040x920) + depth.
3. `gen/gen_<face>.png` (committed as pipeline/face/gulnaz/gen/gen_<face>.jpg, with the gulnaz_front.png they were made from): image-model edits of face_front.png for smile, grin, laugh, blink, sad, surprised. The prompt keeps
   framing, headscarf, hair, skin tone, brows, eyes and nose identical and changes only the mouth/eyes/brows, so the face stays
   true to her original app art (characters/gulnaz-in-flat.png, gulnaz-in.png, public/img/char-gulnaz.webp).
4. `align.py`: ECC-affine align to face_front on the unedited area, colour match, mask = changed area inside eye/brow, mouth and
   cheek ROIs (tuned to Gulnaz's face layout).  `combo.py`: smile_blink, grin_blink, sad_blink = base face + blink's eyes.
5. `bake.py`: each visible front-facing head texel takes lerp(atlas, edit, mask), pushed 6 px into UV gutters -> 1024 JPEG q85
   `atlas/gulnaz-face-*.jpg` (neutral = the untouched atlas re-encoded the same way). Copy to `faces/`.
6. `verify.py out.png`: re-renders the mesh with every baked atlas, front and 3/4, to check the faces through the real UVs.
6b. The GLB normal map carries her original eyes, brows and lip line as relief, which ghosts under new expressions:
   extract it to `gulnaz_nrm.png` (normalTexture of gulnaz-rigged.glb) and run `python3 ../pipeline/face/kids/flatnormal.py gulnaz`
   -> `atlas/gulnaz-face-normal.jpg` (flattened over atlas/changed.png); FaceController sets it once via the json's `normalMap`.
7. From art3d/: `python3 pipeline/face/gulnaz/faces_json.py` -> `faces/gulnaz-faces.json` (shared timelines + confetti events
   from faces/timelines.json, checked against the clip lengths in gulnaz-rigged.glb).

## Preview reel (faces + confetti through the real web code)

`web/gulnaz-anim.html` = `web/anim2.html` pointed at `models/gulnaz-rigged.glb` + `faces/gulnaz-faces.json`, driving the unchanged
`web/faces.js` (FaceController) and `web/confetti.js`; preview-only tweaks: a `hero` camera, confetti stepped at 60 Hz between
captured frames and cleared on clip change, and `seek(..., noRender)` so `reel.mjs` can resume mid-clip.
`reel.mjs <outdir> 360 12 hero <clips>` runs headless Chromium (Playwright, SwiftShader WebGL) and serves art3d/ through
page.route (no web server). On this aarch64 sandbox the headless shell needs libatk1.0-0t64, libatspi2.0-0t64, libxcomposite1 and
libxdamage1 unpacked from apt `download` into a lib dir on LD_LIBRARY_PATH. Then ffmpeg the frames into `previews/gulnaz-v2-reel.mp4`.
Previews: `previews/gulnaz-faces.png` (all 10 baked faces on the mesh, front + 3/4), `gulnaz-v2-contact.jpg`, `gulnaz-v2-reel.mp4`
(one clip per mood: idle_2 wave_1 cheer_1 celebrate_1 dance_1 clap_3 encourage_2 surprised_1 think_3 sad_1).
