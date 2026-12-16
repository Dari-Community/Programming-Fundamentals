#!/usr/bin/env python3
"""Make the Android launcher icons and splash images from the web icons (needs Pillow).

    python3 scripts/android-icons.py

Reads public/img/icon-512.png and public/img/icon-maskable-512.png and writes android/app/src/main/res/.
Run it again whenever the web icons change.
"""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android/app/src/main/res"
ICON = Image.open(ROOT / "public/img/icon-512.png").convert("RGBA")
MASK = Image.open(ROOT / "public/img/icon-maskable-512.png").convert("RGBA")
DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def circle(im: Image.Image) -> Image.Image:
    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).ellipse((0, 0, im.size[0] - 1, im.size[1] - 1), fill=255)
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (0, 0), m)
    return out


for name, k in DENSITIES.items():
    d = RES / f"mipmap-{name}"
    d.mkdir(parents=True, exist_ok=True)
    legacy = round(48 * k)
    ICON.resize((legacy, legacy), Image.LANCZOS).save(d / "ic_launcher.png")
    circle(ICON.resize((legacy, legacy), Image.LANCZOS)).save(d / "ic_launcher_round.png")
    # Adaptive icon layer: 108dp, of which the launcher shows the middle 72dp (the maskable icon keeps its art in that zone).
    fg = round(108 * k)
    MASK.resize((fg, fg), Image.LANCZOS).save(d / "ic_launcher_foreground.png")

# Splash: Android 12+ shows windowSplashScreenAnimatedIcon (288dp, the middle 192dp circle visible) on the blue background.
dr = RES / "drawable-nodpi"
dr.mkdir(parents=True, exist_ok=True)
MASK.resize((864, 864), Image.LANCZOS).save(dr / "splash_icon.png")
# Older Android: a full-screen image (light and dark) with the logo in the middle and the community badge at the bottom
# (drawable*/splash.png). Run scripts/splash-assets.py first: it makes the badge these images use.
BACKGROUNDS = {"": (247, 249, 252, 255), "night-": (21, 27, 38, 255)}
for night, bg in BACKGROUNDS.items():
    branding_path = RES / f"drawable-{night}xxhdpi/splash_branding.png"
    branding = Image.open(branding_path).convert("RGBA") if branding_path.exists() else None
    folders = {f"drawable-{night}port-{n}": (round(320 * k), round(480 * k)) for n, k in DENSITIES.items()}
    folders.update({f"drawable-{night}land-{n}": (round(480 * k), round(320 * k)) for n, k in DENSITIES.items()})
    folders[f"drawable{'-night' if night else ''}"] = (480, 800)
    for folder, size in folders.items():
        p = RES / folder
        p.mkdir(parents=True, exist_ok=True)
        img = Image.new("RGBA", size, bg)
        s = round(min(size) * 0.42)
        img.alpha_composite(circle(MASK.resize((s, s), Image.LANCZOS)), ((size[0] - s) // 2, (size[1] - s) // 2 - round(size[1] * 0.04)))
        if branding:
            bw = round(min(size) * 0.62)
            b = branding.resize((bw, round(branding.height * bw / branding.width)), Image.LANCZOS)
            img.alpha_composite(b, ((size[0] - b.width) // 2, size[1] - b.height - round(size[1] * 0.06)))
        img.convert("RGB").save(p / "splash.png")
print("Android icons and splash written to", RES)
