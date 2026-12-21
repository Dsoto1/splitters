# PROTO ART02-G2 (pictures only): the frieze sheets from tools/proto/art02-g2-pictures.mjs's raw captures.
#   python3 -I tools/proto/art02-g2-sheets.py <raw dir> <out dir>
import sys
from PIL import Image, ImageDraw, ImageOps
raw, out = sys.argv[1], sys.argv[2]
Q = ['low', 'medium', 'high']
W = 640
def load(q, stop, k, w=W):
    im = Image.open(f'{raw}/{q}-{stop}-{k}.png').convert('RGB')
    return im.resize((w, im.height * w // im.width), Image.LANCZOS)
def label(im, text):
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 8 + 7 * len(text), 18], fill=(0, 0, 0))
    d.text((4, 3), text, fill=(255, 255, 255))
    return im
def grid(cells, name):
    w, h = cells[0][0].width, cells[0][0].height
    sheet = Image.new('RGB', (len(cells[0]) * (w + 6) - 6, len(cells) * (h + 6) - 6), (40, 40, 40))
    for r, row in enumerate(cells):
        for c, im in enumerate(row):
            sheet.paste(im, (c * (w + 6), r * (h + 6)))
    sheet.save(f'{out}/{name}', quality=88)
STOP = {'near': '6 m', 'far': '18 m', 'inside': 'inside'}
# Jade: without and with the frieze, per stop, rows Low / Medium / High.
for stop, dist in STOP.items():
    grid([[label(load(q, stop, 'j0'), f'ochre plaster, {dist}, {q}: no frieze'), label(load(q, stop, 'j1'), f'ochre plaster, {dist}, {q}: jade frieze')] for q in Q], f'art02g2-jade-{stop}.jpg')
# Lapis: the three stops side by side, rows Low / Medium / High.
grid([[label(load(q, stop, 'l1', 480), f'ivory tile + lapis frieze, {dist}, {q}') for stop, dist in STOP.items()] for q in Q], 'art02g2-lapis.jpg')
# The band at 6.20 m (jL, lifted 3.2 m) beside the same house on the ground (j1), High, each stop.
grid([[label(load('high', stop, 'j1'), f'jade frieze, foot 3.00 m, {dist}, high'), label(load('high', stop, 'jL'), f'jade frieze, foot 6.20 m (lifted 3.2), {dist}, high')] for stop, dist in STOP.items()], 'art02g2-lift-620.jpg')
# The band over the door at 6 m, High, 2x: ground and lifted, jade and lapis.
crops = []
for k, t in (('j1', 'jade, foot 3.00 m'), ('jL', 'jade, foot 6.20 m'), ('l1', 'lapis, foot 3.00 m')):
    im = Image.open(f'{raw}/high-near-{k}.png').convert('RGB')
    w, h = im.size
    crops.append(label(im.crop((w // 4, h // 5, w // 4 + w // 2, h // 5 + h // 2)).resize((w, h), Image.LANCZOS), f'{t}: band over the door, 6 m, high, 2x'))
grid([crops[:2], [crops[2], Image.new('RGB', crops[2].size, (40, 40, 40))]], 'art02g2-band-2x.jpg')
# Greyscale at 18 m, High.
grid([[label(ImageOps.grayscale(load('high', 'far', k)).convert('RGB'), f'{t}, 18 m, high, grey') for k, t in (('j0', 'no frieze'), ('j1', 'jade frieze'), ('l1', 'lapis frieze'))]], 'art02g2-far-grey.jpg')
print('SHEETS_OK')
