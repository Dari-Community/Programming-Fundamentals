# contact sheet: one row per clip, N evenly spaced frames. usage: python3 contact.py frames_dir out.png [N=8] [tile=200] [clips...]
import sys, os, glob
from PIL import Image, ImageDraw
d, out = sys.argv[1], sys.argv[2]; N = int(sys.argv[3]) if len(sys.argv) > 3 else 8; T = int(sys.argv[4]) if len(sys.argv) > 4 else 200
clips = sys.argv[5:] or sorted(os.listdir(d))
sheet = Image.new('RGB', (N * T, len(clips) * (T + 18)), 'white'); dr = ImageDraw.Draw(sheet)
for r, c in enumerate(clips):
    fs = sorted(glob.glob(f'{d}/{c}/f*.png'))
    for k in range(N):
        f = fs[round(k * (len(fs) - 1) / (N - 1))]
        im = Image.open(f).convert('RGB').resize((T, T)); sheet.paste(im, (k * T, r * (T + 18) + 18))
        dr.text((k * T + 4, r * (T + 18) + 20), os.path.basename(f)[1:5], fill='gray')
    dr.text((4, r * (T + 18) + 3), c, fill='black')
sheet.save(out)
