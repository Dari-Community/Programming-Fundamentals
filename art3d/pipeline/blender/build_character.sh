#!/bin/bash
# Full pipeline: raw GLB -> normalized -> landmarks -> rig+skin -> clips -> GLB (+ three.js check, previews)
# usage: build_character.sh <name> <input.glb> [--tail N] [--ears] [--armfix]
#   --armfix: kids whose hands touch the tunic; strips arm weights from clothing beside the arms
#   e.g. build_character.sh barfi ../out/barfi-stand.glb --tail 5 --ears
#        build_character.sh ali   ../out/ali-stand.glb             (humanoid kid, no tail)
set -e
HERE=$(cd "$(dirname "$0")" && pwd); NAME=$1; IN=$(realpath "$2"); shift 2
TAILN=0; EARS=""; ARMFIX=""
while [ $# -gt 0 ]; do case $1 in --tail) TAILN=$2; shift 2;; --ears) EARS=--ears; shift;; --armfix) ARMFIX=1; shift;; *) shift;; esac; done
WD=$HERE/../work_$NAME; OUT=$HERE/../out; mkdir -p "$WD"
blender -b --python "$HERE/step1_normalize.py" -- "$IN" "$WD" 1.0 2>&1 | grep -E "ISLANDS|NONMAN|BOUNDS|rror" || true
LMARGS=""; [ "$TAILN" != "0" ] && LMARGS="--tail"
[ -f "$WD/override.json" ] && LMARGS="$LMARGS --override $WD/override.json"
python3 "$HERE/landmarks.py" "$WD/mesh.npz" "$WD/landmarks.json" $LMARGS $EARS
python3 "$HERE/sil.py" "$WD/mesh.npz" "$WD/landmarks.png" "$WD/landmarks.json" 600
RIGARGS=""; [ "$TAILN" != "0" ] && RIGARGS="--tail $TAILN"
blender -b "$WD/norm.blend" --python "$HERE/step2_rig.py" -- "$WD" $RIGARGS $EARS 2>&1 | grep -E "BONES|UNWEIGHT|FALLBACK|rror" || true
[ -n "$ARMFIX" ] && blender -b "$WD/rigged.blend" --python "$HERE/fix_arm_weights.py" -- "$WD" 0.025 2>&1 | grep -E "ARMFIX|rror" || true
blender -b "$WD/rigged.blend" --python "$HERE/posetest.py" -- x 2>&1 | grep -E "rror" || true
blender -b "$WD/rigged.blend" --python "$HERE/step3_animate.py" -- "$WD" 2>&1 | grep -E "CLIP|rror" || true
blender -b "$WD/animated.blend" --python "$HERE/step4_export.py" -- "$OUT/$NAME-rigged.glb" 1024 2>&1 | grep -E "EXPORTED|rror" || true
echo "next: bash $HERE/preview.sh $NAME"
