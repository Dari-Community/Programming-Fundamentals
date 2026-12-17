#!/usr/bin/env python3
"""Make the Laal Community logo used on the launch screens (web and Android) from the logo picture (needs Pillow with
libraqm for the Persian line, and numpy).

    python3 scripts/splash-assets.py path/to/laal-logo.jpg

The calligraphy sits on black in the source picture; the black is keyed out so only the logo shows, with no badge or
background behind it. Writes public/img/laal-logo.webp and .png (web launch screen) and the Android 12+ splash branding
images (android/app/src/main/res/drawable-xxhdpi/splash_branding.png and drawable-night-xxhdpi/, light and dark text):
the logo with "ساخته‌شده با ❤ توسط لعل کامیونیتی" under it.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
src = np.asarray(Image.open(sys.argv[1] if len(sys.argv) > 1 else ROOT.parent / "barfi-assets/laal-logo.jpg").convert("RGB")).astype(float)

# Black -> transparent: alpha from the brightest channel (soft edge between 18 and 140), colour un-premultiplied.
alpha = np.clip((src.max(axis=2) - 18) / (140 - 18), 0, 1)
rgb = np.clip(src / np.maximum(alpha[..., None], 1e-3), 0, 255) * (alpha[..., None] > 0)
logo = Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), "RGBA")
logo = logo.crop(logo.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())

H = 360
web = logo.resize((round(logo.width * H / logo.height), H), Image.LANCZOS)
web.save(ROOT / "public/img/laal-logo.webp", quality=92)
web.save(ROOT / "public/img/laal-logo.png", optimize=True)


def heart(d: ImageDraw.ImageDraw, x: float, y: float, s: float, color):
    r = s / 4
    d.ellipse((x, y, x + 2 * r, y + 2 * r), fill=color)
    d.ellipse((x + 2 * r, y, x + 4 * r, y + 2 * r), fill=color)
    d.polygon([(x + 0.1 * r, y + 1.35 * r), (x + 3.9 * r, y + 1.35 * r), (x + 2 * r, y + 3.6 * r)], fill=color)


font = ImageFont.truetype(str(ROOT / "scripts/fonts/Vazirmatn-arabic.ttf"), 30, layout_engine=ImageFont.Layout.RAQM)
font.set_variation_by_axes([600])
# Android 12+ branding image: 200 x 80 dp (600 x 240 px at xxhdpi), drawn at the bottom of the splash.
# Right to left: "ساخته‌شده با" · heart · "توسط لعل کامیونیتی".
first, last, h, sp = "ساخته‌شده با", "توسط لعل کامیونیتی", 26, 10
for folder, ink in (("drawable-xxhdpi", (60, 68, 84, 255)), ("drawable-night-xxhdpi", (225, 230, 238, 255))):
    img = Image.new("RGBA", (600, 240), (0, 0, 0, 0))
    b = logo.resize((round(logo.width * 160 / logo.height), 160), Image.LANCZOS)
    img.alpha_composite(b, ((600 - b.width) // 2, 4))
    d = ImageDraw.Draw(img)
    w1 = d.textlength(first, font=font, direction="rtl")
    w2 = d.textlength(last, font=font, direction="rtl")
    total = w1 + sp + h + sp + w2
    right = (600 + total) / 2
    y = 180
    d.text((right - w1, y), first, font=font, fill=ink, direction="rtl", language="fa")
    heart(d, right - w1 - sp - h, y + 14, h, (226, 52, 64, 255))
    d.text((right - total, y), last, font=font, fill=ink, direction="rtl", language="fa")
    out = ROOT / "android/app/src/main/res" / folder
    out.mkdir(parents=True, exist_ok=True)
    img.save(out / "splash_branding.png")
print("logo and branding written")
