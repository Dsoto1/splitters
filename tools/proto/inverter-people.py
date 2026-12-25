# PROTOTYPE, by hand (proto/inverter-cues): how much light lies over the heads and chests of the people standing in it, from inverter-cost.mjs's IC_LEVELS pictures.
# python3 tools/proto/inverter-people.py <folder of level-*.png>. The outer curtain's own share is the picture at twice the strength less the one at once
# (it rises in a straight line: the light is added to the picture); without it is where nothing of the light is left.
import sys
from PIL import Image
D = sys.argv[1].rstrip('/') + '/'
# Heads and chests of the five in full view, in a 960 x 540 picture (the same marks and eyes on every floor).
BOX = [(66, 206, 150, 300), (462, 266, 508, 330), (812, 240, 905, 320), (246, 240, 286, 300), (680, 245, 722, 300)]
def mean(f):
    i = Image.open(f).convert('RGB'); w, h = i.size; k = w / 960; out = []
    for b in BOX:
        c = i.crop(tuple(int(v * k) for v in b)); px = c.load()
        out += [0.2126 * px[x, y][0] + 0.7152 * px[x, y][1] + 0.0722 * px[x, y][2] for y in range(c.size[1]) for x in range(c.size[0])]
    return sum(out) / len(out)
for q, floor in (('low', 'dark'), ('high', 'sand'), ('high', 'snow')):
    full, one, half, two = (mean(f'{D}level-{q}-1-{floor}-{k}.png') for k in ('full', 'lean-1', 'lean-1.5', 'lean-2')); none = 2 * one - two
    print(f'{floor}, {q}: as it is {full - none:.1f} of 255; leaner {one - none:.1f}, at 60 % {half - none:.1f}, at 80 % {two - none:.1f}')
