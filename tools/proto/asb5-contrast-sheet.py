#!/usr/bin/env python3
# PROTO AS-B5/B6 JADE-D, contrast part: one sheet from the pictures of tools/proto/asb5-contrast-run.mjs.
#   python3 -B tools/proto/asb5-contrast-sheet.py <raw dir> <out.jpg> [quality] [seats] [hour]
# Rows: the four walls. Columns: fighters and pickups on the pale floor at 6 m, flags and pickups on the dark floor
# at 6 m, everything at 18 m (the middle of the picture, enlarged twice). Two seats: the first seat's view.
import sys
from PIL import Image, ImageDraw
RAW, OUT = sys.argv[1], sys.argv[2]
Q = sys.argv[3] if len(sys.argv) > 3 else 'high'; SEATS = sys.argv[4] if len(sys.argv) > 4 else '1'; HOUR = sys.argv[5] if len(sys.argv) > 5 else '12.25'
WALLS = [('ochre', 'ochre plaster (core.plaster #e8c078)'), ('clay', 'red clay (core.red_clay)'), ('ivory', 'ivory plaster (core.plaster #f1dab2)'), ('lapis', 'lapis (core.lapis)')]
CW, CH = 640, 360 if SEATS == '1' else 180
sheet = Image.new('RGB', (CW * 3, (CH + 22) * 4 + 26), (24, 24, 24))
d = ImageDraw.Draw(sheet)
d.text((6, 6), f'Players, flags and pickups before plain walls: {Q}, {"one view" if SEATS == "1" else "two views (seat 1)"}, hour {HOUR}. Software rendering. Left: 6 m, pale floor. Middle: 6 m, dark floor. Right: 18 m (enlarged twice).', fill=(235, 235, 235))
for r, (w, label) in enumerate(WALLS):
    y = 26 + r * (CH + 22)
    d.text((6, y + 4), label, fill=(235, 235, 235))
    for c, shot in enumerate(['west-6', 'east-6', 'all-18']):
        try: im = Image.open(f'{RAW}/c-{Q}-s{SEATS}-h{HOUR}-{w}-{shot}-a.png')
        except FileNotFoundError: continue
        W, H = im.size
        if SEATS != '1': im = im.crop((0, 0, W, H // 2)); H //= 2
        if shot == 'all-18': im = im.crop((W // 4, H // 4 + H // 8, W * 3 // 4, H * 3 // 4 + H // 8))
        sheet.paste(im.resize((CW, CH), Image.LANCZOS), (c * CW, y + 22))
sheet.save(OUT, quality=88)
print(OUT, sheet.size)
