#!/bin/bash
# re-bake clips + export + still frames.  usage: quick.sh <name> <clip> <times> [views]
cd /workspace/work/3d/work_$1 && blender -b rigged.blend --python ../blender/step3_animate.py -- . 2>&1 | grep -E "rror|Trace|line [0-9]" ; blender -b animated.blend --python ../blender/step4_export.py -- /workspace/work/3d/out/$1-rigged.glb 1024 2>&1 | grep -E "rror"; cd /tmp/pw && timeout 100 node still.mjs $1-rigged.glb /tmp/st.png $2 $3 ${4:-q} 300
