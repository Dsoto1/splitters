# Rest and peak of a round laid over each other (cyan: at rest, red: at the kick's peak), panels in a grid. JPEG out.
#   python3 onion2.py <out.jpg> <columns> '<[[run dir, label, [x0,y0,x1,y1], scale, rest frame, peak frame], ...]>'
# A frame given as null: rest = the run's round 2 frame, peak = the frame of the largest kick in the 6 after it.
import json, sys
from PIL import Image, ImageDraw
name = 'B-seat2-shoots'
out, cols, spec = sys.argv[1], int(sys.argv[2]), json.loads(sys.argv[3])
panels = []
for run, label, box, scale, rest, peak in spec:
    j = json.load(open(f'{run}/{name}.json')); sh = j['shooter']; rows = j['rows']
    rounds = [f for f in range(1, len(rows)) if rows[f]['mag'][sh] < rows[f - 1]['mag'][sh]]
    if rest is None: rest = rounds[1]
    if peak is None: peak = max(range(rest, rest + 7), key=lambda f: rows[f]['av'][sh].get('kick', 0))
    a = Image.open(f'{run}/{name}-f{rest:03d}.png').convert('L').crop(box)
    b = Image.open(f'{run}/{name}-f{peak:03d}.png').convert('L').crop(box)
    im = Image.merge('RGB', (a, b, b))
    im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
    panels.append((label, f'cyan f{rest} at rest, red f{peak} (kick {rows[peak]["av"][sh].get("kick", 0):.2f})', im))
rows_n = (len(panels) + cols - 1) // cols
cw = max(p[2].width for p in panels); ch = max(p[2].height for p in panels); top = 40; gap = 14
canvas = Image.new('RGB', (cols * cw + (cols - 1) * gap, rows_n * (ch + top) + (rows_n - 1) * gap), 'white')
d = ImageDraw.Draw(canvas)
for i, (l1, l2, im) in enumerate(panels):
    x = (i % cols) * (cw + gap); y = (i // cols) * (ch + top + gap)
    canvas.paste(im, (x, y + top)); d.text((x + 4, y + 4), l1, fill='black'); d.text((x + 4, y + 21), l2, fill='black')
canvas.save(out, quality=86); print(out, canvas.size)
