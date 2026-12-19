#!/bin/bash
# three.js load check + MP4 per clip + contact sheet.  usage: preview.sh <name> [clip ...]
# (needs: cd ../out && python3 -m http.server 8765 ; playwright in /tmp/pw). Takes ~30-40 s per clip.
set -e
HERE=$(cd "$(dirname "$0")" && pwd); N=$1; shift; CL=${@:-idle_1 cheer_1 wave_1 dance_1 sad_1}
cp "$HERE/rig.mjs" "$HERE/still.mjs" /tmp/pw/
declare -A VIEW=([wave_1]=ql [dance_1]=front)
for c in $CL; do
  (cd /tmp/pw && CLIPS=$c VIEW=${VIEW[$c]:-q} node rig.mjs $N-rigged.glb /tmp/frames_$N 30 640 | grep -E "FRAMES|E:")
  ffmpeg -y -v error -framerate 30 -i /tmp/frames_$N/$c/f%04d.png -c:v libx264 -preset veryfast -crf 22 -pix_fmt yuv420p -movflags +faststart "$HERE/../out/$N-$c.mp4"
done
python3 "$HERE/contact.py" /tmp/frames_$N "$HERE/../out/$N-contact.png" 8 200 $CL
