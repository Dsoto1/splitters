# Before (main) and after (R1 + R2), the same frames and crop, a red line on the muzzle's height at rest.
# beforeafter.py <before run> <after run> <name> <box json> <rest-line y> <frames json> <out>
import json, sys
from PIL import Image, ImageDraw
b, a, name, box, ly, frames, out = sys.argv[1], sys.argv[2], sys.argv[3], json.loads(sys.argv[4]), float(sys.argv[5]), json.loads(sys.argv[6]), sys.argv[7]
k = 4; w, h = (box[2] - box[0]) * k, (box[3] - box[1]) * k
sheet = Image.new('RGB', (w * len(frames), 2 * (h + 24)), 'white'); g = ImageDraw.Draw(sheet)
for row, (run, lab) in enumerate(((b, 'BEFORE'), (a, 'AFTER'))):
    d = json.load(open(f'{run}/{name}.json')); sh = d['shooter']
    for i, f in enumerate(frames):
        im = Image.open(f'{run}/{name}-f{f:03d}.png').convert('RGB').crop(tuple(box)).resize((w, h), Image.LANCZOS)
        y = row * (h + 24); sheet.paste(im, (i * w, y + 24)); m = [r['mag'][sh] for r in d['rows']]
        g.line([(i * w, y + 24 + (ly - box[1]) * k), ((i + 1) * w - 3, y + 24 + (ly - box[1]) * k)], fill='red')
        g.text((i * w + 4, y + 6), f"{lab} f{f} round {m[0]-m[f]}{' SHOT' if m[f] < m[f-1] else ''}", fill='black')
sheet.save(out); print(sheet.size)
