#!/bin/bash
# Copies the 3D characters' face textures and face sets from the art3d/handoff branch into the app:
#   art3d/faces/<who>-face-*.jpg -> public/3d/faces/,  art3d/faces/<who>-faces.json -> src/three/faceSets/<who>.json
# usage: scripts/sync-3d-faces.sh [ref=origin/art3d/handoff] [who ...]   (default: every character whose faces landed)
set -e
REF=${1:-origin/art3d/handoff}; shift || true
cd "$(git rev-parse --show-toplevel)"
mkdir -p public/3d/faces src/three/faceSets
WHO=${*:-$(git ls-tree --name-only "$REF" art3d/faces/ | sed -n 's#^art3d/faces/\([a-z]*\)-faces\.json$#\1#p')}
for w in $WHO; do
  git show "$REF:art3d/faces/$w-faces.json" | python3 -c '
import json, sys
j = json.load(sys.stdin)
out = {k: j[k] for k in ("files", "faces", "events", "normalMap") if k in j}
json.dump(out, sys.stdout, ensure_ascii=False, separators=(",", ":"))' > "src/three/faceSets/$w.json"
  for f in $(git ls-tree --name-only "$REF" art3d/faces/ | grep "^art3d/faces/$w-face-.*\.jpg$"); do git show "$REF:$f" > "public/3d/faces/${f##*/}"; done
  echo "synced $w: $(ls public/3d/faces/$w-face-*.jpg | wc -l) textures"
done
