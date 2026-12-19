# *_blink faces = base face with blink's eye region. usage: python3 combo.py EYE_Y_MAX (face_front rows above it count as eyes)
import numpy as np, sys
from PIL import Image
L = lambda p: np.asarray(Image.open(p)).astype(np.float32) / 255
ymax = int(sys.argv[1])
mb = L('gen/mask_blink.png').copy(); mb[ymax:] = 0; fb = L('gen/face_blink.png')
for base in ['smile', 'grin', 'sad']:
    f = L(f'gen/face_{base}.png'); m = L(f'gen/mask_{base}.png')
    out = f * (1 - mb[..., None]) + fb * mb[..., None]
    Image.fromarray((out * 255 + .5).astype(np.uint8)).save(f'gen/face_{base}_blink.png')
    Image.fromarray((np.maximum(m, mb) * 255).astype(np.uint8)).save(f'gen/mask_{base}_blink.png')
