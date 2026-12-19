# Barfi 3D characters: handoff (Dec 19, 2026)

This branch (`art3d/handoff`) holds all the 3D character work so far. **Nothing here is wired into the app yet.** The app's `main` already has the 3D plumbing (PRs #58 and #59).

## What's already live on `main` (web)

- **#58 (88b9f97): live 3D streak flame.** A three.js shader flame at the lesson-end streak step and in the daily streak and milestone dialogs. The owner likes it.
- **#58: `src/three/CharacterStage`.** Takes `who` and `mood`, plays a random `<mood>_<n>` clip from `public/3d/<who>.glb`, and never repeats the last clip. The picking logic is in `src/three/moods.ts`. It loads three.js lazily.
- **#59 (5549aa5): combo drop.** Barfi drops in only when `public/3d/barfi.glb` exists and loads. With no model, no WebGL or reduced motion, there is no Barfi, just the badge and confetti. Committing a GLB at `public/3d/barfi.glb` switches it on.

## Owner's rules for characters

- Characters must be **real 3D and genuinely live**. Never a flat 2D picture moved, spun or wiggled with CSS. Where 3D can't run, show a static picture or nothing.
- **At least 3 clips per mood**, picked at random, never repeating the last one.
- **Expressive faces:** open-mouth grins, laughs, smiles and blinks, not a permanently shut mouth. **Confetti** on celebrations.
- Every reaction should be **a little longer** (cheer, wave and sad about 2.5–3.5 s; celebrate about 3.5–4.5 s; idle and dance loop) and each one **used in its own place**. Suggested mapping:

  | Moment | Mood |
  |---|---|
  | Combo 5 | cheer |
  | Combo 10 and 15 | dance |
  | Combo 20+ | celebrate |
  | Lesson complete | celebrate, with confetti |
  | Streak and milestone dialogs | celebrate or cheer |
  | Wrong answer | short gentle sad, never blocking |
  | Lesson start or home | wave |
  | Hints | thinking |
  | Barfi's Friends card | idle with blinks, cheer on tap |

- After all characters are done, the **دوستان برفی (Barfi's Friends)** section shows every character full body, standing and animated in 3D.
- Free tools only. Never name any other language-learning app in code, commits or text.

## Character roster (renames decided by the owner)

| Old | New | Notes |
|---|---|---|
| Barfi | Barfi | Snow-leopard mascot with a teal scarf |
| Ali | **Saad** | Face from photos of a real boy (about 8): heavy black fringe, strong brows, small cheek mole, calm half-smile, mauve perahan tunban |
| Aryan | **Zaid** | Face from photos of a real boy (about 6): dark-brown fringe, prominent ears, sly smile, white perahan tunban with a red velvet mirror-work vest |
| Gulnaz | Gulnaz | Re-rendered from the flat art as 3D (`characters/gulnaz-in.png`; the original is `gulnaz-in-flat.png`) |
| Aida | Aida | Re-rendered from the flat art as 3D (`characters/aida-in.png`) |

- **Open question for the owner:** they said "make Zaid (then Aryan) the main character instead of Gulnaz". The app has no lead guide (each guide has about 8 units in `content/characters.json`). Ask what "main" means.
- The in-app rename (characters.json `fa`/`ps` names, bios, `char-*.webp` art) is **not done**. Ali's old bio says Hazara from Bamyan, so the bio needs rewriting for Saad.
- Pashto strings need a native-speaker check.

## Files on this branch

- `characters/`: full-body A-pose inputs (and face close-ups for Saad and Zaid) used for image-to-3D.
- `models/`:
  - `barfi-stand.glb`: Barfi's static mesh from Hunyuan3D 2.1.
  - `barfi-rigged.glb` (3.0 MB): **the owner-approved Blender rig.** 29 Mixamo-named bones plus a 5-bone tail and 2 ears. Clips idle_1 3.0 s loop, cheer_1 1.8 s, wave_1 2.0 s, dance_1 3.0 s loop, sad_1 2.0 s.
  - `barfi-m2m.glb` (3.3 MB): a Mesh2Motion rig with a different skeleton. 27 mocap clips in 7 moods (`barfi-m2m-clips.json`). Known issues: a possible hip sliver in dance_2, sad_1 and thinking_1; toes sinking slightly; armpit slits with the arms high.
  - `saad-stand.glb` (about 29 MB, 50k faces, 3 PNG textures): Saad's static mesh from Hunyuan3D v3.1. **Compress the textures to 1024 JPEG before any use.**
- `faces/`: 10 swappable face textures for Barfi (neutral, smile, smile_blink, grin, grin_blink, laugh, blink, sad, sad_blink, surprised), 1024 JPEG at about 180 KB each. `barfi-faces.json` holds the face timelines for the Blender clips, plus confetti events. Both Barfi rigs share UVs, so the faces work on either.
- `web/`: `faces.js` (FaceController: swaps the material map per timeline; `only` and `lowMemory` options), `confetti.js` (one instanced draw, up to 150 pieces, app palette), and test pages.
- `previews/`: MP4 reels and contact sheets.
  - `barfi-v2-reel.mp4`: Blender rig with faces and confetti. The owner loved it.
  - `barfi-m2m-reel.mp4`: Mesh2Motion clips.
  - `combo-drop.mp4` and `streak-flame.mp4` (#58).
- `pipeline/blender/`: `build_character.sh <name> <stand.glb> [--tail N --ears]`. Normalize, then landmarks from geometry, then rig with automatic weights, then procedural clips (`clips.py`), then export. Blender 4.3's Python needs numpy unpacked into `pipeline/blender/pylib` (not committed; unpack the numpy wheel there).
- `pipeline/face/`: renders the head front-on, edits the expressions, and bakes them back into the atlas through the mesh. See its README.
- `pipeline/mesh2motion/`: drives Mesh2Motion (pinned to commit eef2de9) headless via its `window.m2m` bridge, plus weight and tail fixes.

## Generation tools that worked (free)

- **Tencent Hunyuan 3D global, https://hy3d.tencent.ai** (best quality: model V3.1). Email plus code sign-in; 5 free generations a day; GLB download is free. Use 50k faces with PBR, then compress the textures.
- **Hugging Face Space tencent/Hunyuan3D-2.1** ("Gen Textured Shape"): about one textured run per free account per day of ZeroGPU time.

## Next steps

1. Make Zaid, Gulnaz and Aida 3D (Saad and Barfi are done). Check each from the front, side and back.
2. Rig and animate each kid. Give each one moods with 3+ clips per mood, plus face expressions (port the face pipeline) and confetti.
3. Give Barfi 3+ clips per mood on the approved Blender rig, either by retargeting the best Mesh2Motion clips or by authoring more in `clips.py`. Add a `celebrate` and a `thinking` mood, and make the reactions longer.
4. Put Barfi in the app: `public/3d/barfi.glb` plus the faces and confetti as TS modules in `src/three`, with each mood in its own place (table above). Runtime-cache the 3D assets rather than precaching them in the service worker. Keep the low-end paths from #58.
5. Do the in-app renames and Barfi's Friends full-body 3D section.
6. Merge rules: the full vitest suite (`--maxWorkers=2 --testTimeout=60000`, with streakRepair.test.ts in its own process), `npm run build`, the rules-of-hooks lint over src/, and a signed-in preview smoke test with 0 page errors, all passing on the branch rebased onto main. Squash-merge. CHANGELOG under [Unreleased] in Keep a Changelog format. No manual Vercel deploys.
7. Android: the next APK is 0.15.3 (versionCode 1503) and must be release-signed locally. It's not cut yet.
