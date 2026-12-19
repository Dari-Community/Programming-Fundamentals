# Zaid face expressions (texture swaps) and confetti

Same idea as Barfi's pipeline (../README.md): the face is painted into the body's base-colour atlas, so each
expression is a full 1024 JPEG copy of that atlas with only the eyes/brows/mouth texels changed, edited in a
front projection of the head and baked back through the mesh.

Outputs: `faces/zaid-face-<face>.jpg` (neutral smile smile_blink grin grin_blink laugh blink sad sad_blink surprised),
`faces/zaid-faces.json` (files + the shared face timelines and confetti events from `faces/timelines.json`, checked
against Zaid's 30 clips), `previews/zaid-faces.png` (every face on the rigged model, front and 3/4, next to the
reference art), `previews/zaid-v2-reel.mp4` + `previews/zaid-v2-contact.png` (all 30 clips, 10 moods x 3, with faces and confetti; captured with `reel.mjs`, 360 px at 15 fps).

Identity rule: every expression is an edit of Zaid's own rendered face (`gen/zaid_front.png`): same dark-brown
fringe, prominent ears, skin tone and proportions; only the eyes, brows and mouth change. Neutral is the original
texture (his sly half-smile). Compare `previews/zaid-faces.png` against `characters/zaid-face.png` after any change.

Steps (Blender 4.3 headless, system python3 with numpy/scipy/opencv):
1. `dump_mesh.py` (Blender): rest mesh with per-corner UVs + base-colour texture -> `zaid_mesh.npz`, `zaid_tex0.png`.
2. `fwdk.py zaid -0.14 0.14 0.71 0.99 3200`: front-ortho head render -> `zaid_front.png` + `zaid_proj.npz`.
3. `gen/zaid_gen_<face>.jpg`: image-model edits of the front render (only eyes/brows/mouth changed).
4. `facekit.py zaid <workdir> <gendir>`: ECC-align each edit, colour-match on skin, mask; *_blink combos; bake
   through the mesh into the atlas -> `<workdir>/atlas/zaid-face-*.jpg`.
   Zaid-specific fixes: a touched region (eyes / mouth) is replaced whole, so the old smile line never peeks
   through holes in a diff mask; texels in the smile crease face sideways (normal z ~0.15), so the facing fade
   starts at -0.1 instead of 0.05.
5. `smooth_mouth.py in.glb out.glb 80 0.6 <workdir>/zaid_uvpos.npz`: the image-to-3D mesh had his smile sculpted
   into the geometry, normal map and roughness map, which fought the sad/surprised/laugh paint. This flattens the
   crease along the surface normal only (texels don't slide, so the painted faces keep their shape), flattens the
   normal map and evens the lip gloss in the same zone. Positions/normals/2 textures only; skin, UVs and clips are
   untouched. `models/zaid-rigged.glb` has had this applied.
6. `python3 faces_json.py` -> `faces/zaid-faces.json`.
7. Checks: `face_check.py` (Blender Cycles close-ups per face; NONORMAL=1 / NORMALMAP=<png> for diagnosis),
   `reel.mjs` + `../../../web/zaid-anim.html` (three.js + faces.js + confetti.js, headless Chromium) for the reel.

Known minor issue: a faint UV-seam line can show at the right mouth corner in extreme close-ups of sad/surprised
(not visible at in-app sizes).

Confetti: `faces/zaid-faces.json` `events` (same as Barfi's): two bursts in each celebrate clip, one in each cheer,
one at the start of each dance (once per play, not per loop), one at the clap_3 finale. `web/confetti.js` is
character-agnostic (origin at shoulder height of a ~1 m character, which fits Zaid's normalised rig).
The reel run checks that every burst fired at the timeline's time in all 30 clips.
Reel: `ART_ROOT=<repo>/art3d node reel.mjs <outdir> 360 15 reel` (run from a dir with playwright + three
installed; resumable, ~95 s per call), then label + ffmpeg (see the commit that added zaid-v2-reel.mp4).
