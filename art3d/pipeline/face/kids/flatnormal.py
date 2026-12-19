# The GLB's normal map carries the ORIGINAL eyes, brows and lip line as relief, which ghosts under every new
# expression. This writes <who>-face-normal.png: the same normal map with the face-edit area (atlas/changed.png,
# dilated + feathered) faded to flat tangent-space normal, so the geometry's own shading stays and the ghosts go.
# usage (in work_<who>_face/): python3 flatnormal.py <who>
import numpy as np, cv2, sys
from PIL import Image
who = sys.argv[1]
n = np.asarray(Image.open(f'{who}_nrm.png').convert('RGB')).astype(np.float32) / 255
ch = (np.asarray(Image.open('atlas/changed.png')) > 0).astype(np.uint8)
m = cv2.dilate(ch, np.ones((9, 9), np.uint8)).astype(np.float32); m = np.clip(cv2.GaussianBlur(m, (0, 0), 3) * 1.3, 0, 1)
flat = np.array([0.5, 0.5, 1.0], np.float32)
out = n * (1 - m[..., None]) + flat * m[..., None]
Image.fromarray((out * 255 + .5).astype(np.uint8)).save(f'atlas/{who}-face-normal.png', optimize=True)
Image.fromarray((out * 255 + .5).astype(np.uint8)).save(f'atlas/{who}-face-normal.jpg', quality=92)
print('flattened texels', int((m > 0.5).sum()))
