#!/usr/bin/env python3
"""Make the community badge used on the launch screens (web and Android) from the Laal Community logo (needs Pillow).

    python3 scripts/splash-assets.py path/to/laal-logo.jpg

Writes public/img/laal-badge.webp (web launch screen) and the Android 12+ splash branding images
(android/app/src/main/res/drawable-xxhdpi/splash_branding.png and drawable-night-xxhdpi/, light and dark text).
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
src = Image.open(sys.argv[1] if len(sys.argv) > 1 else ROOT.parent / "barfi-assets/laal-logo.jpg").convert("RGB")

# The calligraphy and the "Laal | لعل" line sit in the middle of a black square: crop them into a dark rounded badge.
crop = src.crop((222, 40, 802, 960))
H = 216  # 72 px at 3x
W = round(crop.width * H / crop.height)
pad = 18
badge = Image.new("RGBA", (W + 2 * pad, H + 2 * pad), (0, 0, 0, 0))
mask = Image.new("L", badge.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((0, 0, badge.width - 1, badge.height - 1), radius=36, fill=255)
fill = Image.new("RGBA", badge.size, (0, 0, 0, 255))
fill.paste(crop.resize((W, H), Image.LANCZOS), (pad, pad))
badge.paste(fill, (0, 0), mask)
# a hairline so the black badge still has an edge on the dark theme
ImageDraw.Draw(badge).rounded_rectangle((0, 0, badge.width - 1, badge.height - 1), radius=36, outline=(255, 255, 255, 40), width=2)
badge.save(ROOT / "public/img/laal-badge.webp", quality=92)


def heart(d: ImageDraw.ImageDraw, x: float, y: float, s: float, color):
    r = s / 4
    d.ellipse((x, y, x + 2 * r, y + 2 * r), fill=color)
    d.ellipse((x + 2 * r, y, x + 4 * r, y + 2 * r), fill=color)
    d.polygon([(x + 0.1 * r, y + 1.35 * r), (x + 3.9 * r, y + 1.35 * r), (x + 2 * r, y + 3.6 * r)], fill=color)


font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 30)
# Android 12+ branding image: 200 x 80 dp (600 x 240 px at xxhdpi), drawn at the bottom of the splash.
for folder, ink in (("drawable-xxhdpi", (60, 68, 84, 255)), ("drawable-night-xxhdpi", (225, 230, 238, 255))):
    img = Image.new("RGBA", (600, 240), (0, 0, 0, 0))
    b = badge.resize((round(badge.width * 168 / badge.height), 168), Image.LANCZOS)
    img.alpha_composite(b, ((600 - b.width) // 2, 0))
    d = ImageDraw.Draw(img)
    a, h, c = "made with ", 28, " by Laal Community"
    wa, wc = d.textlength(a, font=font), d.textlength(c, font=font)
    x = (600 - (wa + h + wc)) / 2
    y = 186
    d.text((x, y), a, font=font, fill=ink)
    heart(d, x + wa, y + 7, h, (226, 52, 64, 255))
    d.text((x + wa + h, y), c, font=font, fill=ink)
    out = ROOT / "android/app/src/main/res" / folder
    out.mkdir(parents=True, exist_ok=True)
    img.save(out / "splash_branding.png")
print("badge and branding written")
