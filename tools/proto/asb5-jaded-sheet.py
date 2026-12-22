#!/usr/bin/env python3
# PROTO AS-B5/B6 JADE-D (independent review, never merged): picture sheets from the PNGs of
# tools/proto/asb5-jaded-run.mjs: tiles side by side, each with its label, readable on a phone.
#   python3 -B tools/proto/asb5-jaded-sheet.py <out.jpg> <columns> <tile width> [--title "..."] <label>=<png>[@x0,y0,x1,y1] ...
# A tile may be cut out of its picture (@x0,y0,x1,y1 in pixels); a cut-out is scaled to the tile width without
# smoothing when it is enlarged, so a pixel stays a pixel.
import sys
from PIL import Image, ImageDraw, ImageFont

out, cols, tw = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
args = sys.argv[4:]
title = None
if args and args[0] == '--title':
    title = args[1]; args = args[2:]
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 20)
    small = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 17)
except Exception:
    font = small = ImageFont.load_default()
tiles = []
for a in args:
    label, path = a.split('=', 1)
    box = None
    if '@' in path:
        path, b = path.rsplit('@', 1); box = tuple(int(x) for x in b.split(','))
    im = Image.open(path).convert('RGB')
    if box: im = im.crop(box)
    h = round(im.height * tw / im.width)
    im = im.resize((tw, h), Image.NEAREST if tw > im.width else Image.LANCZOS)
    tiles.append((label, im))
LAB = 28
th = max(t[1].height for t in tiles)
rows = (len(tiles) + cols - 1) // cols
top = 34 if title else 0
sheet = Image.new('RGB', (cols * tw + (cols + 1) * 6, top + rows * (th + LAB + 6) + 6), (24, 24, 26))
d = ImageDraw.Draw(sheet)
if title: d.text((8, 6), title, fill=(255, 255, 255), font=font)
for i, (label, im) in enumerate(tiles):
    x = 6 + (i % cols) * (tw + 6); y = top + 6 + (i // cols) * (th + LAB + 6)
    d.text((x + 2, y + 3), label, fill=(235, 235, 235), font=small)
    sheet.paste(im, (x, y + LAB))
sheet.save(out, quality=88)
print(out, sheet.size)
