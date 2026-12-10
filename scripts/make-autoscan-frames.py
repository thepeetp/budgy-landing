#!/usr/bin/env python3
"""Turn two app captures into the hero's auto-scan frames and card close-ups.

Input: 780x1688 captures (390x844 @2x) of the Widgetbook Home use case in Thai, scrolled 1050px:
reading.png = "Home — scanning slips", found.png = "Home". For the capture only (do not commit),
in the budgy repo: fixtureSlipScanRunning yields 2 of 3 with 2 found; statementImportListProvider
returns []; slipInboxProvider returns [] while scanning. Statement import is a different feature
from auto-scan, so its card below the slip block is painted out here.
Usage: python3 scripts/make-autoscan-frames.py <dir with the two captures>
then put the new ?v= hashes in index.html (npm test prints them).
"""
import subprocess
import sys
from PIL import Image, ImageDraw, ImageFilter

# name, y where the slip block ends, close-up box; logical px
FRAMES = [("reading", 550, (22, 487, 368, 543)), ("found", 628, (22, 507, 368, 620))]
NAV_TOP, CLEAN_HEADER_ROW = 761, 56

for name, clear_from, box in FRAMES:
    im = Image.open(f"{sys.argv[1]}/{name}.png").convert("RGB")
    im.crop([v * 2 for v in box]).save(f"assets/screens/th-auto-{name}-card.png", optimize=True)
    draw = ImageDraw.Draw(im)
    draw.rectangle([0, clear_from * 2, im.width, NAV_TOP * 2], fill=im.getpixel((8, clear_from * 2)))
    # The scrolled-off summary card leaves stripes under the status bar: cover it with the header.
    row = im.crop((0, CLEAN_HEADER_ROW * 2, im.width, CLEAN_HEADER_ROW * 2 + 1))
    row = row.resize((im.width, 41)).filter(ImageFilter.BoxBlur(12)).crop((0, 20, im.width, 21))
    im.paste(row.resize((im.width, CLEAN_HEADER_ROW * 2)), (0, 0))
    out = f"assets/screens/th-auto-{name}.png"
    im.resize((600, 1298), Image.LANCZOS).save(out, optimize=True)
    subprocess.run([sys.executable, "scripts/add-device-chrome.py", out], check=True)
