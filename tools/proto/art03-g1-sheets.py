# PROTO ART03-G1 (pictures only): the comparison sheets from tools/proto/art03-g1-pictures.mjs's raw captures.
#   python3 -I tools/proto/art03-g1-sheets.py <raw dir> <out dir>
# One sheet per stop and finish: rows Low, Medium, High; columns without and with the bands. Plus a crop of the wall
# foot at 6 m on High (2x), and a greyscale of the 18 m High pair.
import sys
from PIL import Image, ImageDraw, ImageOps
raw, out = sys.argv[1], sys.argv[2]
Q = ['low', 'medium', 'high']
FIN = {'plaster': ('p0', 'p1', 'ochre plaster'), 'sandstone': ('s0', 's1', 'sandstone ashlar (Desert City)')}
W = 640
def load(q, stop, k):
    im = Image.open(f'{raw}/{q}-{stop}-{k}.png').convert('RGB')
    return im.resize((W, im.height * W // im.width), Image.LANCZOS)
def label(im, text):
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 8 + 7 * len(text), 18], fill=(0, 0, 0))
    d.text((4, 3), text, fill=(255, 255, 255))
    return im
for name, (a, b, title) in FIN.items():
    for stop, dist in (('near', '6 m'), ('far', '18 m')):
        cells = [[label(load(q, stop, a), f'{title}, {dist}, {q}: without'), label(load(q, stop, b), f'{title}, {dist}, {q}: damp + salt bands')] for q in Q]
        h = cells[0][0].height
        sheet = Image.new('RGB', (2 * W + 6, 3 * h + 12), (40, 40, 40))
        for r, row in enumerate(cells):
            for c, im in enumerate(row):
                sheet.paste(im, (c * (W + 6), r * (h + 6)))
        sheet.save(f'{out}/art03g1-{name}-{stop}.jpg', quality=88)
    # The wall foot at 6 m on High, the lower middle of the frame at 2x.
    pair = []
    for k, t in ((a, 'without'), (b, 'damp + salt bands')):
        im = Image.open(f'{raw}/high-near-{k}.png').convert('RGB')
        w, h = im.size
        crop = im.crop((w // 5, h * 3 // 8, w // 5 + w // 2, h * 3 // 8 + h // 2)).resize((w, h), Image.LANCZOS)
        pair.append(label(crop, f'{title}, 6 m, high, wall foot 2x: {t}'))
    sheet = Image.new('RGB', (2 * pair[0].width + 6, pair[0].height), (40, 40, 40))
    sheet.paste(pair[0], (0, 0)); sheet.paste(pair[1], (pair[0].width + 6, 0))
    sheet.save(f'{out}/art03g1-{name}-foot-2x.jpg', quality=88)
    grey = [ImageOps.grayscale(load('high', 'far', k)).convert('RGB') for k in (a, b)]
    sheet = Image.new('RGB', (2 * W + 6, grey[0].height), (40, 40, 40))
    sheet.paste(label(grey[0], f'{title}, 18 m, high, grey: without'), (0, 0)); sheet.paste(label(grey[1], f'{title}, 18 m, high, grey: bands'), (W + 6, 0))
    sheet.save(f'{out}/art03g1-{name}-far-grey.jpg', quality=88)
print('SHEETS_OK')
