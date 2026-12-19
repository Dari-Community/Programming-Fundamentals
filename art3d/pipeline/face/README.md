# Barfi face expressions (texture swaps)

The face (eyes, brows, nose, mouth) is painted into the body's base-colour atlas, split across ~30 UV islands
scattered over the whole atlas (see atlas/changed.png). So faces are edited in a *front-projection* of the head
and baked back through the mesh, which keeps every island seamless:

1. fwd.py: rasterise barfi-rigged mesh front-ortho (x -0.26..0.26, y 0.52..1.02, 2000 px/m), sampling the 2048 px
   atlas from barfi-stand.glb -> face_front.png (1040x1000) + depth (face_proj.npz).
2. gen/gen_<face>.png: image-model edits of face_front.png (only mouth/eyes/brows changed).
3. align.py: ECC-affine align each edit to face_front (on unedited fur), per-channel colour match, mask = changed
   area (blurred diff > 0.06, filled, dilated, feathered 8 px) limited to eye/brow/muzzle/cheek ROIs -> gen/face_*.png, gen/mask_*.png.
   smilefix.py (smile only): drops the model's muddy blush over the cheek spots, adds a soft procedural blush on light fur.
   combo.py: *_blink = base face with blink's eye region (smile_blink, grin_blink, sad_blink).
4. bake.py: UV-space position map of the head (uvpos.npz); each visible, front-facing texel takes
   lerp(atlas, edited face, mask); edits are pushed 12 px into the UV gutters; 2048 -> 1024 JPEG q85 -> atlas/barfi-face-*.jpg.
Order to rebuild: fwd.py, align.py, cp gen/face_smile.png gen/face_smile_ai.png (+mask) once, smilefix.py, combo.py, bake.py.
Works for any mesh with the same UVs (barfi-rigged.glb, barfi-stand.glb, barfi-m2m.glb all share them).
