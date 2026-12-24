// The metres of the bots' shortest way between named places, on several maps side by side ("none" where the way doesn't end there).
//   node --experimental-transform-types --no-warnings lengths.mts <tree> <lengths.json> <map.json> [<map.json> …]
// lengths.json: {"places": {"name": [x, y, z], …}, "pairs": [["a", "b"], …]}. The floor is the one a match builds for its bots (doors, links and
// drops in): built without them, long ways over open lawn came out up to 18 m off.
import { readFileSync } from 'node:fs';

const [tree, file, ...maps] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`);
const M: any = await import(`${tree}/packages/shared/src/match.ts`);
await S.initPhysics();
await M.initNavigation();
const { places, pairs } = JSON.parse(readFileSync(file!, 'utf8')) as { places: Record<string, number[]>; pairs: [string, string][] };
const V = ([x, y, z]: number[]) => ({ x, y, z });
const far = (a: any, b: any) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const rows = pairs.map(([a, b]) => [`${a} -> ${b}`]);
for (const m of maps) {
  const map = S.loadMap(readFileSync(m, 'utf8')).map;
  const { nav } = new M.Match(map, { ...S.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1);
  pairs.forEach(([a, b], i) => {
    const way = nav.findPath(V(places[a]!), V(places[b]!));
    const there = way && far(way.at(-1), V(places[b]!)) < 1.4;
    rows[i]!.push(there ? way.reduce((sum: number, p: any, k: number) => (k ? sum + far(p, way[k - 1]) : 0), 0).toFixed(1) : 'none');
  });
}
for (const r of rows) console.log(r.join(' | '));
process.exit(0);
