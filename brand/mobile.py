#!/usr/bin/env python3
"""Gera os ícones e a imagem de abertura dos modelos de Android, iOS e macOS em brand/out/mobile/.
Os caminhos repetem os do código-fonte, para o rebrand.py só copiar por cima. Uso: python3 brand/mobile.py"""
import pathlib
from PIL import Image

OUT = pathlib.Path(__file__).resolve().parent / "out"
DARK, LIGHT = (11, 11, 15, 255), (245, 245, 247, 255)
full = Image.open(OUT / "icon-1024.png").convert("RGBA")
# o símbolo sozinho: o que é claro dentro do ícone (o "play" fica vazado)
gray = full.convert("L").point(lambda v: max(0, min(255, int((v - 11) * 255 / 234))))
box = gray.getbbox()
mask = gray.crop(box)

def symbol(size, share, color=LIGHT, background=(0, 0, 0, 0), width=None):
    w, h = width or size, size
    canvas = Image.new("RGBA", (w, h), background)
    side = int(min(w, h) * share)
    m = mask.copy(); m.thumbnail((side, side), Image.LANCZOS)
    canvas.paste(Image.new("RGBA", m.size, color), ((w - m.width) // 2, (h - m.height) // 2), m)
    return canvas

def save(image, path, **options):
    path = OUT / "mobile" / path
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, **options)

RES = "platform/android/java/lib/src/main/res"
for folder, scale in {"mipmap": 1, "mipmap-mdpi": 1, "mipmap-hdpi": 1.5, "mipmap-xhdpi": 2, "mipmap-xxhdpi": 3, "mipmap-xxxhdpi": 4}.items():
    legacy = 192 if folder == "mipmap" else int(48 * scale)
    adaptive = int(108 * scale)
    web = dict(lossless=True)
    save(full.resize((legacy, legacy), Image.LANCZOS), f"{RES}/{folder}/icon.webp", **web)
    save(symbol(adaptive, 0.46), f"{RES}/{folder}/icon_foreground.webp", **web)
    save(Image.new("RGBA", (adaptive, adaptive), DARK), f"{RES}/{folder}/icon_background.webp", **web)
    save(symbol(adaptive, 0.46, (255, 255, 255, 255)), f"{RES}/{folder}/icon_monochrome.webp", **web)
save(symbol(432, 0.4), f"{RES}/drawable/splash_icon.webp", lossless=True)
save(Image.new("RGBA", (100, 100), (0, 0, 0, 0)), f"{RES}/drawable/splash_branding_image.webp", lossless=True)

SPLASH = "misc/dist/apple_embedded_xcode/godot_apple_embedded/Images.xcassets/SplashImage.imageset"
for name in ("splash@2x.png", "splash@3x.png"):
    save(symbol(600, 0.34, background=DARK, width=800), f"{SPLASH}/{name}")
save(full, "misc/dist/macos_template.app/Contents/Resources/icon.icns", format="ICNS")
print("Imagens geradas")
