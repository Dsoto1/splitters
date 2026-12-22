# Before/after frame strips for CQ01-RECOIL R2 (from lane B's strips.py): one row per (run, crop), one column per
# frame; each frame labelled with its number, the rounds fired so far, SHOT on a frame a round left the gun, and the
# kick's amount (single-shot peaks). JPEG out.
#   python3 strips2.py <name> <rows json: [[run dir, label, [x0,y0,x1,y1]], ...]> <frames json> <out.jpg> [scale]
import json, sys
from PIL import Image, ImageDraw
name, rows_spec, frames, outp = sys.argv[1], json.loads(sys.argv[2]), json.loads(sys.argv[3]), sys.argv[4]
scale = float(sys.argv[5]) if len(sys.argv) > 5 else 2
data = {}
for run, _, _ in rows_spec:
    if run not in data: data[run] = json.load(open(f'{run}/{name}.json'))
W = max(int((b[2] - b[0]) * scale) for _, _, b in rows_spec)
H = [int((b[3] - b[1]) * scale) for _, _, b in rows_spec]
LBL = 34
sheet = Image.new('RGB', (110 + W * len(frames), sum(H) + LBL * len(rows_spec)), 'white')
g = ImageDraw.Draw(sheet)
y = 0
for (run, label, box), h in zip(rows_spec, H):
    d = data[run]; sh = d['shooter']; rows = d['rows']; mag0 = rows[0]['mag'][sh]
    g.text((4, y + LBL + h // 2 - 6), label, fill='black')
    for i, f in enumerate(frames):
        im = Image.open(f'{run}/{name}-f{f:03d}.png').convert('RGB')
        a = im.crop(tuple(box)).resize((int((box[2] - box[0]) * scale), h), Image.LANCZOS)
        sheet.paste(a, (110 + i * W, y + LBL))
        r = rows[f]; av = r['av'][sh]
        shot = f > 0 and r['mag'][sh] < rows[f - 1]['mag'][sh]
        g.text((110 + i * W + 4, y + 2), f"f{f} rd {mag0 - r['mag'][sh]}{' SHOT' if shot else ''}", fill='red' if shot else 'black')
        g.text((110 + i * W + 4, y + 17), f"kick {av.get('kick', 0):.2f}", fill='black')
    y += h + LBL
sheet.save(outp, quality=88)
print(outp, sheet.size)
