# Headless Blender rig + animate pipeline (Blender 4.3.2, CPU, aarch64)

One command per character:

    bash build_character.sh barfi ../out/barfi-stand.glb --tail 5 --ears   # mascot with tail + ears
    bash build_character.sh ali   ../out/ali-stand.glb                     # humanoid kid: no tail/ears

Then previews (needs `python3 -m http.server 8765` in ../out, playwright in /tmp/pw):

    cp rig.mjs still.mjs /tmp/pw/        # anim.html lives in ../out
    cd /tmp/pw && CLIPS=idle_1 VIEW=q node rig.mjs ali-rigged.glb /tmp/frames 30 640    # one clip per call (<2 min)
    ffmpeg -y -framerate 30 -i /tmp/frames/idle_1/f%04d.png -c:v libx264 -preset veryfast -crf 22 -pix_fmt yuv420p ../out/ali-idle_1.mp4
    python3 contact.py /tmp/frames ../out/ali-contact.png 8 200 idle_1 cheer_1 wave_1 dance_1 sad_1
    node still.mjs ali-rigged.glb /tmp/st.png cheer_1 0.2,0.6,1.0 front,q 300           # quick stills

Steps
- step1_normalize.py: import GLB, join, merge UV-seam duplicates, drop loose bits, scale to 1.0 m, feet at z=0,
  centred on the torso, faces -Y. Writes norm.blend + mesh.npz.
- landmarks.py (system python3, numpy+scipy): joints from cross-sections: crotch = first slice spanning x=0,
  legs = per-side slice centres, neck = narrowest full-width slice, arms = x-slice centreline fit + lowest hand
  point, tail = geodesic rings from the tail tip until the ring radius blows up, ears = blobs above the skull.
  Put hand fixes in work_<name>/override.json ({"LeftArm":[x,y,z], ...}); landmarks.png shows the result.
- step2_rig.py: Mixamo names (`mixamorig:` prefix; three.js strips the colon -> `mixamorigHips`), optional
  TailN / LeftEar / RightEar. Heat weights; falls back to a voxel-remeshed proxy + Data Transfer if >1% of verts
  get no weight (or with --proxy). Smooth, limit 4, normalize.
- posetest.py: Cycles CPU renders of arms-up / crouch poses to /tmp/pt_*.png.
- clips.py: procedural clips (idle_1, cheer_1, wave_1, dance_1, sad_1) baked per frame at 30 fps into one Action +
  NLA track each. Rotations are written about armature axes, so they don't depend on bone roll; missing bones
  (no tail / no ears) are skipped. Add a clip = write `def x(c, t) -> Pose` and register it in CLIPS.
- step4_export.py: GLB, Y-up, textures downscaled to 1024, no cameras/lights, one animation per action.

Blender's python (3.13) has no numpy; the glTF importer needs it. common.py adds ./pylib (numpy 2.2.6 cp313
aarch64 wheel unpacked) to sys.path. Kid characters: big heads hide straight-up arms, so arm angles in clips.py
are tuned for chibi proportions; check stills and adjust per character if needed.

## Getting Blender on an aarch64 sandbox without root (free)

blender.org has no Linux ARM build; Debian trixie ships Blender 4.3.2 for arm64. Download it and its
dependencies with apt into a user dir and unpack them (`apt-get -o Dir::State=/tmp/apt/state -o Dir::Cache=/tmp/apt/cache
-o Dir::State::status=/var/lib/dpkg/status install --download-only --no-install-recommends blender`, then
`dpkg-deb -x` each .deb into /tmp/blroot). Run it with LD_LIBRARY_PATH=/tmp/blroot/usr/lib/aarch64-linux-gnu,
PYTHONHOME=/usr (the system python3.13 stdlib) and BLENDER_SYSTEM_RESOURCES=/tmp/blroot/usr/share/blender.
numpy for its python 3.13: `pip download --only-binary=:all: --python-version 3.13 --platform manylinux2014_aarch64 numpy==2.2.6`
and unzip the wheel into ./pylib.

- rebake.py: re-bake every clip in clips.py onto an existing rigged GLB (keeps mesh, skin, textures):
  `blender -b --python rebake.py -- ../../models/barfi-rigged.glb out.glb`
- sheet_render.py: Cycles CPU stills of clips for a quick check.
- Moods (3 clips each, 30 in all): idle, cheer, celebrate, wave, dance, sad, think, surprised, clap, encourage.
