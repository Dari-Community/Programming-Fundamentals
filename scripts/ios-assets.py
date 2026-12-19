#!/usr/bin/env python3
"""Make the iOS app icon and launch screen images from the web icon and the Android splash branding (needs Pillow).

    python3 scripts/ios-assets.py

Reads public/img/icon-512.png, public/img/icon-maskable-512.png and the Android splash branding
(android/app/src/main/res/drawable-xxhdpi/ and drawable-night-xxhdpi/splash_branding.png, made by scripts/splash-assets.py)
and writes ios/App/App/Assets.xcassets: AppIcon (1024 x 1024, no alpha), SplashLogo, SplashBranding (light and dark)
and the SplashBackground colour. ios/App/App/Base.lproj/LaunchScreen.storyboard lays them out like the Android splash:
the logo in the middle, the community badge at the bottom.
"""
import json
import shutil
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
XC = ROOT / "ios/App/App/Assets.xcassets"
RES = ROOT / "android/app/src/main/res"
ICON = Image.open(ROOT / "public/img/icon-512.png").convert("RGBA")
MASK = Image.open(ROOT / "public/img/icon-maskable-512.png").convert("RGBA")
INFO = {"author": "xcode", "version": 1}


def write(folder: Path, contents: dict):
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "Contents.json").write_text(json.dumps(contents, indent=2) + "\n")


def circle(im: Image.Image) -> Image.Image:
    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).ellipse((0, 0, im.size[0] - 1, im.size[1] - 1), fill=255)
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.paste(im, (0, 0), m)
    return out


# App icon: one 1024 px image (Xcode 14+ makes every size from it). The App Store rejects icons with an alpha channel.
icon_dir = XC / "AppIcon.appiconset"
shutil.rmtree(icon_dir, ignore_errors=True)
icon_dir.mkdir(parents=True)
flat = Image.new("RGB", (1024, 1024), (59, 120, 194))
big = ICON.resize((1024, 1024), Image.LANCZOS)
flat.paste(big, (0, 0), big)
flat.save(icon_dir / "AppIcon-1024.png")
write(icon_dir, {"images": [{"filename": "AppIcon-1024.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}], "info": INFO})

# The old full-screen Splash image from the Capacitor template is replaced by the storyboard layout below.
shutil.rmtree(XC / "Splash.imageset", ignore_errors=True)

# Logo: 140 pt round icon, centred.
logo_dir = XC / "SplashLogo.imageset"
shutil.rmtree(logo_dir, ignore_errors=True)
logo_dir.mkdir(parents=True)
imgs = []
for k in (1, 2, 3):
    name = f"splash-logo@{k}x.png"
    circle(MASK.resize((140 * k, 140 * k), Image.LANCZOS)).save(logo_dir / name)
    imgs.append({"filename": name, "idiom": "universal", "scale": f"{k}x"})
write(logo_dir, {"images": imgs, "info": INFO})

# Branding: the Laal badge and "made with ♥ by Laal Community", 200 x 80 pt, light and dark text.
br_dir = XC / "SplashBranding.imageset"
shutil.rmtree(br_dir, ignore_errors=True)
br_dir.mkdir(parents=True)
imgs = []
for appearance, folder in ((None, "drawable-xxhdpi"), ("dark", "drawable-night-xxhdpi")):
    src = Image.open(RES / folder / "splash_branding.png").convert("RGBA")  # 600 x 240 = 200 x 80 pt at 3x
    for k in (2, 3):
        name = f"splash-branding{'-dark' if appearance else ''}@{k}x.png"
        (src if k == 3 else src.resize((200 * k, 80 * k), Image.LANCZOS)).save(br_dir / name)
        entry = {"filename": name, "idiom": "universal", "scale": f"{k}x"}
        if appearance:
            entry["appearances"] = [{"appearance": "luminosity", "value": "dark"}]
        imgs.append(entry)
write(br_dir, {"images": imgs, "info": INFO})


def rgb(r, g, b):
    return {"color-space": "srgb", "components": {"red": f"0x{r:02X}", "green": f"0x{g:02X}", "blue": f"0x{b:02X}", "alpha": "1.000"}}


# Background: the app's light and dark page colours (#f7f9fc, #151b26), as on Android.
write(XC / "SplashBackground.colorset", {"colors": [
    {"idiom": "universal", "color": rgb(247, 249, 252)},
    {"idiom": "universal", "appearances": [{"appearance": "luminosity", "value": "dark"}], "color": rgb(21, 27, 38)},
], "info": INFO})
print("iOS icon and launch screen images written to", XC)
