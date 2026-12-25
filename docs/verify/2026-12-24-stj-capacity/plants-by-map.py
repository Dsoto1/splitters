# How many hand-set plants with one level of detail (flowers, tufts, pebbles …) each map file holds: these are the ones wide-squares.patch
# draws by wider squares.
#   python3 plants-by-map.py [git revision, origin/main] [how many maps to print, 10]
# The maps of the campaign's third sector, and of a convergence that names it, stay unopened and unnamed.
import collections, glob, json, os, struct, subprocess, sys

REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'))
REV = sys.argv[1] if len(sys.argv) > 1 else 'origin/main'
TOP = int(sys.argv[2]) if len(sys.argv) > 2 else 10
git = lambda *a: subprocess.run(['git', '-C', REPO, *a], capture_output=True, check=True).stdout


def model(path):
    """(levels, parts of the first, its triangles) of a plant's model file."""
    b = open(path, 'rb').read()
    g = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]])
    nodes = [n for n in g['nodes'] if 'mesh' in n]
    first = min(nodes, key=lambda n: n.get('extras', {}).get('distance', 0))
    parts = g['meshes'][first['mesh']]['primitives']
    return len(nodes), len(parts), sum(g['accessors'][p['indices']]['count'] // 3 for p in parts)


SPECIES = {}
for f in sorted(glob.glob(f'{REPO}/packages/client/public/env/*.glb')):
    name = 'env.' + '.'.join(os.path.basename(f).split('.')[:2])
    SPECIES.setdefault(name, model(f))
one = {k for k, v in SPECIES.items() if v[0] == 1}
print(f'{len(SPECIES)} kinds of plants and stones, {len(one)} with one level: ' + ', '.join(f'{k[4:]} ({SPECIES[k][2]} triangles, {SPECIES[k][1]} part{"s" * (SPECIES[k][1] > 1)})' for k in sorted(one)))
c = json.loads(git('show', f'{REV}:content/campaign.json'))
third = c['sectors'][2]
ids = lambda maps: {m if isinstance(m, str) else m.get('map', m.get('id')) for m in maps}
shut = ids(third['maps']).union(*(ids(v['maps']) for v in c['convergences'] if third['id'] in v['sectors']))
files = [f for f in git('ls-tree', '--name-only', REV, 'maps/').decode().split() if f.endswith('.json')]
rows = []
for f in files:
    if f[5:-5] in shut: continue
    es = [e for e in json.loads(git('show', f'{REV}:{f}'))['entities'] if e['kind'] == 'prop' and e.get('model', '').startswith('env.')]
    mine = collections.Counter(e['model'] for e in es if e['model'] in one)
    squares = {(e['model'], e.get('variant', 0), e['position'][0] // 64, e['position'][2] // 64) for e in es if e['model'] in one}
    rows.append((sum(mine.values()), f[5:-5], len(es), sum(n * SPECIES[m][2] for m, n in mine.items()), sum(SPECIES[m][1] for m, *_ in squares), mine))
rows.sort(reverse=True, key=lambda r: r[0])
print(f'{len(files)} maps, {len(files) - len(rows)} left out unopened; {sum(r[0] > 0 for r in rows)} hold such plants')
print('map | with one level | all plants | their triangles | draws at most, squares of 64 m | the most common')
for n, name, every, tris, draws, mine in rows[:TOP]: print(f'{name} | {n} | {every} | {tris} | {draws} | ' + ', '.join(f'{m[4:]} {k}' for m, k in mine.most_common(5)))
