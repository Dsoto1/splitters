// Every way a bot would take from each start to each flag, hill, pickup, mounted gun and bomb site, and flag to flag:
//   node --experimental-transform-types --no-warnings ways.ts <out folder> <map.json> …      writes <map>.ways.json, prints a line
//   … ways.ts compare <a.ways.json> <b.ways.json>                                           what changed, by kind of goal
// The match builds the floor itself (doors, links, drops in). A way counts as found only if its last point lies within 1 m
// of the goal's own place on the bots' floor (0.8 m up or down). A goal with no
// floor within 1.5 m is told apart from one with no way to it.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

const args = process.argv.slice(2);
if (args[0] === 'compare') {
  const [a, b] = args.slice(1).map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const both = Object.keys(a.ways).filter((k) => a.ways[k] !== null && b.ways[k] != null);
  const list = (n: string, k: string[]) => console.log(`${n}: ${k.length}${k.length ? `  e.g. ${k.slice(0, 4).join('; ')}` : ''}`);
  const lost = Object.keys(a.ways).filter((k) => a.ways[k] !== null && b.ways[k] === null);
  list('found before, not now', lost);
  list('not before, found now', Object.keys(a.ways).filter((k) => a.ways[k] === null && b.ways[k] != null));
  list('only on one map', [...Object.keys(a.ways).filter((k) => !(k in b.ways)), ...Object.keys(b.ways).filter((k) => !(k in a.ways))]);
  for (const kind of ['all', ...new Set(Object.values(a.kind) as string[])]) {
    const d = both.filter((k) => kind === 'all' || a.kind[k.split(' -> ')[1]!] === kind).map((k) => ({ k, d: b.ways[k] - a.ways[k], a: a.ways[k], b: b.ways[k] })).sort((x, y) => x.d - y.d);
    if (!d.length) continue;
    const say = (x: any) => `${x.d > 0 ? '+' : ''}${x.d.toFixed(1)} m (${x.a.toFixed(0)} to ${x.b.toFixed(0)}, ${x.k})`;
    console.log(`${kind}: ${d.length} ways, mean ${(d.reduce((n, x) => n + x.d, 0) / d.length).toFixed(2)} m; changed by over 1 cm ${d.filter((x) => Math.abs(x.d) > 0.01).length}; over 5 m longer ${d.filter((x) => x.d > 5).length}, shorter ${d.filter((x) => x.d < -5).length}; most ${say(d.at(-1))}, least ${say(d[0])}`);
  }
  process.exit(lost.length ? 1 : 0);
}
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
await s.initPhysics();
await M.initNavigation();
const [out, ...files] = args as [string, ...string[]];
const v = (p: number[]) => ({ x: p[0]!, y: p[1]!, z: p[2]! });
for (const f of files) {
  const map = s.loadMap(readFileSync(f, 'utf8')).map;
  const has = (k: string) => map.entities.some((e: any) => e.kind === k);
  const match = new M.Match(map, { ...s.rulesForMode(map, has('flag') ? 'core.ctf' : 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [2, 2] }, 1);
  match.step();
  const nav = match.nav;
  const ends = map.entities.filter((e: any) => ['flag', 'hill', 'bombsite', 'pickup', 'objective', 'mount'].includes(e.kind));
  const starts = map.entities.filter((e: any) => e.kind === 'spawn');
  const floor = new Map(ends.map((e: any) => [e.id, nav.closestPoint(v(e.position), { x: 1.5, y: 1.5, z: 1.5 })]));
  const ways: Record<string, number | null> = {};
  let short = 0;
  const way = (a: any, b: any) => {
    const goal: any = floor.get(b.id);
    const p = goal ? nav.findPath(v(a.position), goal) : null;
    const end = p?.at(-1);
    const there = end && Math.hypot(end.x - goal.x, end.z - goal.z) < 1 && Math.abs(end.y - goal.y) < 0.8;
    if (end && !there) short++;
    ways[`${a.id} -> ${b.id}`] = there ? Math.round(p.slice(1).reduce((n: number, q: any, i: number) => n + Math.hypot(q.x - p[i].x, q.y - p[i].y, q.z - p[i].z), 0) * 100) / 100 : null;
  };
  for (const a of starts) for (const b of ends) way(a, b);
  const flags = ends.filter((e: any) => e.kind === 'flag');
  for (const a of flags) for (const b of flags) if (a !== b) way(a, b);
  const name = basename(f, '.json');
  const got = Object.values(ways);
  const none = Object.keys(ways).filter((k) => ways[k] === null);
  writeFileSync(`${out}/${name}.ways.json`, JSON.stringify({ map: name, ways, kind: Object.fromEntries(ends.map((e: any) => [e.id, e.kind])) }));
  console.log(`${name}: ${starts.length} starts, ${ends.length} goals, ${got.length} ways; ${none.length} not found (${short} of them end short); goals off the floor: ${ends.filter((e: any) => !floor.get(e.id)).map((e: any) => e.id).join(', ') || 'none'}; all together ${(got.reduce((n: number, x) => n + (x ?? 0), 0) / 1000).toFixed(1)} km${none.length ? `; e.g. ${none.slice(0, 3).join('; ')}` : ''}`);
}
process.exit(0);
