#!/usr/bin/env python3
"""Add an iPhone status bar and home indicator to the hero screenshots.

The app captures have no safe areas, so inside the page's phone frame their
header sat under the curved corner. Run after re-capturing; framed files are
skipped. Then put the new ?v= hash on each src in index.html (npm test prints it).
Usage: python3 scripts/add-device-chrome.py assets/screens/th-*.png
"""
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, TOP, BOTTOM, S = 600, 1298, 82, 36, 4
FONT = "/usr/share/fonts/opentype/inter/Inter-Bold.otf"


def strip(row, height, flat_if_dominant):
    count, colour = max(row.getcolors(W))
    if flat_if_dominant and count > W * 0.2:  # page background: do not smear a card edge
        return Image.new("RGB", (W, height), colour)
    wide = row.resize((W, 41)).filter(ImageFilter.BoxBlur(6))  # no streaks
    return wide.crop((0, 20, W, 21)).resize((W, height))


def status_overlay():
    layer = Image.new("RGBA", (W * S, TOP * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    def box(x, y, w, h, r, **kw):
        d.rounded_rectangle([x * S, y * S, (x + w) * S, (y + h) * S], r * S, **kw)

    white = (255, 255, 255, 255)
    box(210, 16, 180, 52, 26, fill=(0, 0, 0, 255))  # island
    d.text((105 * S, 43 * S), "9:41", font=ImageFont.truetype(FONT, 27 * S), fill=white, anchor="mm")
    for i, h in enumerate((8, 12, 16, 20)):  # signal
        box(438 + i * 8, 52 - h, 5, h, 1.5, fill=white)
    for r in (19, 12, 5):  # wifi
        d.pieslice([(491 - r) * S, (52 - r) * S, (491 + r) * S, (52 + r) * S], 225, 315,
                   fill=white if r != 12 else (0, 0, 0, 0))
    box(515, 32, 40, 20, 6, outline=(255, 255, 255, 150), width=2 * S)
    box(519, 36, 28, 12, 3, fill=white)
    box(557, 38, 4, 8, 2, fill=(255, 255, 255, 150))
    return layer.resize((W, TOP), Image.LANCZOS)


def frame(path):
    shot = Image.open(path).convert("RGB")
    if shot.size == (W, H + TOP + BOTTOM):
        return print("already framed", path)
    if shot.size != (W, H):
        sys.exit(f"{path}: expected {W}x{H}, got {shot.size}")
    out = Image.new("RGB", (W, H + TOP + BOTTOM))
    top = strip(shot.crop((0, 0, W, 1)), TOP, False).convert("RGBA")
    top.alpha_composite(status_overlay())
    out.paste(top.convert("RGB"), (0, 0))
    out.paste(shot, (0, TOP))
    bottom = strip(shot.crop((0, H - 1, W, H)), BOTTOM, True)
    light = sum(bottom.resize((1, 1)).getpixel((0, 0))) > 600
    ImageDraw.Draw(bottom).rounded_rectangle([195, 17, 405, 25], 4, fill=(20, 20, 30) if light else (255, 255, 255))
    out.paste(bottom, (0, TOP + H))
    out.save(path, optimize=True)
    print("framed", path)


for p in sys.argv[1:]:
    frame(p)
