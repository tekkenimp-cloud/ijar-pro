import os
from PIL import Image

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = os.path.join(root, "public", "pwa-512x512.png")
splash_src = os.path.join(root, "assets", "splash.png")
res_root = os.path.join(root, "android", "app", "src", "main", "res")

densities = {
    "mipmap-mdpi": (48, 108),
    "mipmap-hdpi": (72, 162),
    "mipmap-xhdpi": (96, 216),
    "mipmap-xxhdpi": (144, 324),
    "mipmap-xxxhdpi": (192, 432),
}

base = Image.open(src).convert("RGBA")
for folder, (launcher_sz, fg_sz) in densities.items():
    d = os.path.join(res_root, folder)
    os.makedirs(d, exist_ok=True)
    resized = base.resize((launcher_sz, launcher_sz), Image.Resampling.LANCZOS)
    resized.save(os.path.join(d, "ic_launcher.png"), "PNG")
    resized.save(os.path.join(d, "ic_launcher_round.png"), "PNG")
    fg = base.resize((fg_sz, fg_sz), Image.Resampling.LANCZOS)
    fg.save(os.path.join(d, "ic_launcher_foreground.png"), "PNG")

if os.path.exists(splash_src):
    splash = Image.open(splash_src).convert("RGBA")
    for folder in ["drawable", "drawable-port-hdpi", "drawable-port-xhdpi", "drawable-port-xxhdpi", "drawable-port-xxxhdpi"]:
        d = os.path.join(res_root, folder)
        if os.path.isdir(d):
            splash.save(os.path.join(d, "splash.png"), "PNG")

print("Updated all Android mipmap icons and splash assets successfully.")
