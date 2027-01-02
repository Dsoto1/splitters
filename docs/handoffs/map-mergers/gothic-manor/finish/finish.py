# finish.py <steps.json> <out>: Thornwick Manor's steps with the owner's finish standard of 1 January worked in (README.md).
import json, sys
s = json.load(open(sys.argv[1])); n = 0
W, T, D = 'Width (X)', 'Thickness', 'Depth (Z)'
def at(x, y, z, w=None, t=None, d=None):
    r = [k for k in s if k['op'] == 'place' and 'fields' in k and W in k['fields'] and all(abs(a - b) < .012 for a, b in zip(k['pos'], (x, y, z)))
         and all(v is None or abs(k['fields'][f] - v) < .012 for f, v in ((W, w), (T, t), (D, d)))]
    assert len(r) == 1, (x, y, z, len(r)); return r[0]
def deeper(k, by):
    global n; n += 1; k['pos'] = [k['pos'][0], round(k['pos'][1] - by, 3), k['pos'][2]]; k['fields'] = {**k['fields'], T: round(k['fields'][T] + by, 3)}
def span(k, axis, a, b):
    global n; n += 1; i, f = ((0, W), (2, D))[axis == 'z']; k['pos'] = [*k['pos']]; k['pos'][i] = round((a + b) / 2, 3); k['fields'] = {**k['fields'], f: round(b - a, 3)}
new = []
def add(x0, x1, y0, y1, z0, z1, mat, tint, what=None):
    new.append({'op': 'place', 'pick': 'scenario:block:solid', 'pos': [round((x0 + x1) / 2, 3), y0, round((z0 + z1) / 2, 3)],
                'fields': {W: round(x1 - x0, 3), T: round(y1 - y0, 3), D: round(z1 - z0, 3)}, 'rowSelects': {'Material': mat}, 'tint': tint, **({'what': what} if what else {})})

# 1. The base course goes down into the ground (the cellars' cut lowers the lawn beside the walls by up to half a metre).
stone = ('core.pbr_castle_stone', '#dfe3ec'); lo, hi = -.85, -.01
for i, c in enumerate([(-28.1, 16.2, 19.87, 20.23), (-28.23, -27.87, -.1, 20.1), (-28.1, -24.1, -.23, .13), (-24.23, -23.87, -16.1, 0), (-24.1, -11.4, -16.23, -15.87), (12.3, 16.1, -16.23, -15.87),
          (15.87, 16.23, -16.1, -12), (16.1, 16.43, -12, -3.9), (16.1, 16.43, 11, 12.3), (15.87, 16.23, 12.3, 20.1),
          (23.9, 36.1, 11.87, 12.23), (35.87, 36.23, -.1, 12.1), (23.9, 36.1, -.23, .13)]):
    add(c[0], c[1], lo, hi, c[2], c[3], *stone, 'The base course on into the ground, round the house and the chapel' if not i else None)
# 2. The front's towers, piers and corner stones stood on y = 0 over lawn that lies 4 to 9 cm lower.
for k in s:
    if k['op'] == 'place' and 'fields' in k and W in k['fields'] and k.get('rowSelects', {}).get('Material') in ('core.pbr_castle_stone', 'core.stone_trim') and abs(k['pos'][1]) < .001 and k['fields'][T] > .5:
        x, z = k['pos'][0], k['pos'][2]
        if z < -15.9 or x > 15.85 or z > 19.7 or x < -23.85: deeper(k, .3)
deeper(at(-28, -.1, 12.2, t=3.7), .6)
# 3. The stone kerb across the side room's garden door ends at the door.
span(at(-28.05, -.2, 16.3), 'z', 15.45, 20.1)
# 4. Hedges, park walls and the wall by the marsh reach the ground all along.
for p, by in (((-27, -.15, -25), .95), ((20.85, -.7, -28), .8), ((58, -.85, -16), .8), ((58, -1.2, -61), .5), ((-58, -.85, -14), .4), ((19.3, -1.2, -39.5), .6), ((21.3, -1.2, -39.5), .6),
              ((17.5, -1.2, -38.25), .45), ((17.5, -1.2, -56), .4), ((17.46, -1.2, -45.1), .4), ((17.44, -1.2, -52.03), .4), ((20.6, -1.5, -38.5), .3)): deeper(at(*p), by)
# 5. Lining posts that came through to the other side of their wall, as a thin strip of wood in the stone.
for p, axis, a, b in (((15.93, .01, -8), 'x', 15.57, 15.72), ((15.93, .01, -4.25), 'x', 15.57, 15.72), ((15.93, .01, 8.25), 'x', 15.57, 15.72), ((15.8, .01, 12), 'x', 15.42, 15.72),
                      ((-23.8, .01, .13), 'x', -23.72, -23.41), ((-23.93, .01, 12.07), 'x', -23.72, -23.57), ((-27.63, .01, 12.07), 'z', 12.28, 12.43)): span(at(*p, t=3.47), axis, a, b)
add(-24.29, -23.72, .01, 3.48, 12.28, 12.43, 'core.dark_wood', '#ffb49c', 'The lining of the corner by the garden door')
# 6. The handrails end on their posts.
for x, z in ((11.47, -4.56), (-4.53, -11.44), (-4.53, -8.56)): add(x - .06, x + .2, .97, 1.1, z - .06, z + .06, 'core.dark_wood', '#ffb49c', 'The handrail on to its post')
# 7. The sheds' posts stand on a foot of stone.
for x in (-16, -12.2, -8.4, 4.4, 8.2, 12): add(x - .21, x + .21, -1.25, -.83, -75.81, -75.39, 'core.pbr_castle_stone', '#dfe3ec', 'Foot of a shed post')
json.dump(s + new, open(sys.argv[2], 'w'), indent=None); print(n, 'changed,', len(new), 'new')
