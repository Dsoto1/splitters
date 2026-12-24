// The metres of the bots' shortest way between named places, on several maps side by side ("none" where the way doesn't end there).
//   node --experimental-transform-types --no-warnings lengths.mts <tree> <lengths.json> <map.json> [<map.json> …]
// lengths.json: {"places": {"name": [x, y, z], …}, "pairs": [["a", "b"], …]}.
import { readFileSync } from 'node:fs';

const [tree, file, ...maps] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`);
const N: any = await import(`${tree}/packages/shared/src/nav/index.ts`);
await S.initPhysics();
await N.initNavigation();
const { places, pairs } = JSON.parse(readFileSync(file!, 'utf8')) as { places: Record<string, number[]>; pairs: [string, string][] };
const V = ([x, y, z]: number[]) => ({ x, y, z });
const far = (a: any, b: any) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const rows = pairs.map(([a, b]) => [`${a} -> ${b}`]);
for (const m of maps) {
  const map = S.loadMap(readFileSync(m, 'utf8')).map;
  const solid = [...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)];
  const world = new S.PhysicsWorld(solid, S.mapTerrainMesh(map), S.environmentShapes(map));
  const nav = N.NavWorld.build(solid, S.mapTerrainMesh(map), S.navLinks(map.entities, world));
  pairs.forEach(([a, b], i) => {
    const way = nav.findPath(V(places[a]!), V(places[b]!));
    const there = way && far(way.at(-1), V(places[b]!)) < 1.4;
    rows[i]!.push(there ? way.reduce((sum: number, p: any, k: number) => (k ? sum + far(p, way[k - 1]) : 0), 0).toFixed(1) : 'none');
  });
}
for (const r of rows) console.log(r.join(' | '));
process.exit(0);
