"""Gera os arquivos de marca da Bethel (SVG com texto em curvas, PNG e ICO)."""
import math, pathlib, json
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen

root = pathlib.Path(__file__).resolve().parent
out = root / "out"; out.mkdir(exist_ok=True)
OUT = [(413,145,30),(940,145,34),(1108,312,28),(987,485,18),(1141,636,30),(962,858,34),(413,858,30)]
PLAY = [(610,342,22),(887,503,20),(610,675,22)]

def path(pts):
    d = []
    for i, (x, y, r) in enumerate(pts):
        a, b = pts[i-1], pts[(i+1) % len(pts)]
        def toward(t):
            l = math.hypot(t[0]-x, t[1]-y); return (x+(t[0]-x)*r/l, y+(t[1]-y)*r/l)
        p, q = toward(a), toward(b)
        d.append(("M" if i == 0 else "L") + "%.1f %.1f Q%d %d %.1f %.1f" % (*p, x, y, *q))
    return "".join(d) + "Z"

MARK = path(OUT) + path(PLAY)
font = TTFont(root / "jakarta800.woff2")
glyphs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font["head"].unitsPerEm

def width(s, size, track):
    return sum(glyphs[cmap[ord(c)]].width * size / upm + size * track for c in s)

def text(s, size, x, baseline, fill, track=-0.04):
    k, parts = size / upm, []
    for ch in s:
        g = glyphs[cmap[ord(ch)]]
        if ch != " ":
            pen = SVGPathPen(glyphs); g.draw(pen)
            parts.append(f'<path fill="{fill}" transform="translate({x:.2f} {baseline}) scale({k:.5f} {-k:.5f})" d="{pen.getCommands()}"/>')
        x += g.width * k + size * track
    return "".join(parts)

def mark(x, y, size, fill):
    return f'<path fill="{fill}" fill-rule="evenodd" transform="translate({x:.2f} {y:.2f}) scale({size/729:.5f}) translate(-413 -137)" d="{MARK}"/>'

def svg(w, h, body, vb=None):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{vb or f"0 0 {w} {h}"}">{body}</svg>\n'

def icon(size):
    return svg(size, size, '<rect width="128" height="128" rx="28" fill="#0b0b0f"/>' + mark(22, 22, 84, "#f5f5f7"), "0 0 128 128")

def lockup(w, h, fill, mark_size, font_size):
    gap = font_size * .3
    x = (w - mark_size - gap - width("bethel", font_size, -.04)) / 2
    return mark(x, (h - mark_size) / 2, mark_size, fill) + text("bethel", font_size, x + mark_size + gap, round(h/2 + font_size * .27, 2), fill)

tag = "Home of creation."
files = {
    "Logo.svg": svg(187, 69, lockup(187, 69, "#ffffff", 38, 36)),
    "TitleBarLogo.svg": svg(100, 24, lockup(100, 24, "#e0e0e0", 17, 18)),
    "DefaultProjectIcon.svg": icon(128),
    "Godot.svg": svg(16, 16, mark(1, 1, 14, "#ffffff")),
    "GodotMonochrome.svg": svg(16, 16, mark(1, 1, 14, "#e0e0e0")),
    "GodotFile.svg": svg(16, 16, mark(1, 1, 14, "#e0e0e0")),
    "icon.svg": icon(1024),
    "splash.svg": svg(800, 600, lockup(800, 600, "#f5f5f7", 112, 112) + text(tag, 26, (800 - width(tag, 26, -.01)) / 2, 415, "#9a9aa6", -.01)),
}
for name, content in files.items():
    (out / name).write_text(content)
(root / "render.json").write_text(json.dumps([
    ["splash.svg", "splash.png", 800, 600], ["icon.svg", "app_icon.png", 128, 128],
    ["icon.svg", "icon-256.png", 256, 256], ["icon.svg", "icon-1024.png", 1024, 1024]]))
