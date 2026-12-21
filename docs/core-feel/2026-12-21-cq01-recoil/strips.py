# Frame strips for CQ01: crops round the shooter in each seat's view, a row per view, a column per frame,
# each frame labelled with its number, the rounds fired so far and the clip playing.
import json, sys
from PIL import Image, ImageDraw
run, name, own_box, watch_box, frames, outp = sys.argv[1], sys.argv[2], json.loads(sys.argv[3]), json.loads(sys.argv[4]), json.loads(sys.argv[5]), sys.argv[6]
d = json.load(open(f'{run}/{name}.json')); sh = d['shooter']; rows = d['rows']
mag0 = rows[0]['mag'][sh]
scale = 2
cw = (own_box[2] - own_box[0]) * scale; ch1 = (own_box[3] - own_box[1]) * scale; ch2 = (watch_box[3] - watch_box[1]) * scale
cw2 = (watch_box[2] - watch_box[0]) * scale
W = max(cw, cw2)
sheet = Image.new('RGB', (W * len(frames), ch1 + ch2 + 40), 'white')
g = ImageDraw.Draw(sheet)
for i, f in enumerate(frames):
    im = Image.open(f'{run}/{name}-f{f:03d}.png')
    a = im.crop(tuple(own_box)).resize((cw, ch1), Image.NEAREST)
    b = im.crop(tuple(watch_box)).resize((cw2, ch2), Image.NEAREST)
    sheet.paste(a, (i * W, 40)); sheet.paste(b, (i * W, 40 + ch1))
    r = rows[f]; av = r['av'][sh]
    trig = [e for e in d['log'] if e['k'] == 'trigger' and e['f'] == f and e['s'] == d['slots'][sh]]
    label = f"f{f} rounds {mag0 - r['mag'][sh]}{' SHOT' if f > 0 and r['mag'][sh] < rows[f-1]['mag'][sh] else ''}{' trig' if trig else ''}"
    g.text((i * W + 4, 4), label, fill='black'); g.text((i * W + 4, 20), f"clip {(av['clip'] or '-')[-10:]}", fill='black')
sheet.save(outp)
print(outp, sheet.size)
