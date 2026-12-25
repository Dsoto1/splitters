// Places in every room of some buildings, for walks.ts: found on the bots' floor, not picked by hand.
//   node --experimental-transform-types --no-warnings rooms.mts <map.json> <folder of buildings.mts> <out.json> [metres, 5] <building> …
// In each building's box the floor is looked at every metre, on every storey. A place is taken as long as one is left that lies more than so many metres on foot
// from all those taken already (the first is the building's `outside`), so no spot of floor is further than that from a place, and a room behind a door gets its own.
// The pairs: from outside to every place, and from every place to the three nearest on foot, so every doorway is passed. What lies in the box without a way from
// outside (mostly roofs) is counted and named.
import { readFileSync, writeFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
await s.initPhysics();
await M.initNavigation();
const [file, folder, out, ...rest] = process.argv.slice(2) as string[];
const far = Number.isFinite(+rest[0]!) ? +rest.shift()! : 5;
const map = s.loadMap(readFileSync(file!, 'utf8')).map;
const match = new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1);
const long = (w: any[]) => w.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - w[i].x, q.y - w[i].y, q.z - w[i].z), 0);
/** Metres on foot, or null without a way (one that ends elsewhere is none). */
const way = (a: any, b: any) => {
  const w = match.nav.findPath(a, b, 0, false, 0, false, false) as any[] | null;
  return w && Math.hypot(w.at(-1).x - b.x, w.at(-1).z - b.z) < 0.6 && Math.abs(w.at(-1).y - b.y) < 1 ? long(w) : null;
};
const places: Record<string, number[]> = {};
const pairs: string[][] = [];
for (const name of rest) {
  const { places: { outside }, box: { x0, x1, y0, y1, z0, z1 } } = JSON.parse(readFileSync(`${folder}/${name}.json`, 'utf8'));
  const home = match.nav.closestPoint({ x: outside[0], y: outside[1], z: outside[2] }, { x: 1, y: 1, z: 1 });
  const spots = new Map<string, any>();
  for (let x = x0 + 0.5; x < x1; x++) for (let z = z0 + 0.5; z < z1; z++) for (let y = y0; y <= y1; y += 0.8) {
    const p = match.nav.closestPoint({ x, y, z }, { x: 0.45, y: 0.5, z: 0.45 });
    if (p && p.y >= y0 - 0.3 && p.y <= y1) spots.set(`${x},${z},${Math.round(p.y * 2)}`, { ...p });
  }
  const left: { p: any; near: number }[] = [];
  const shut: any[] = [];
  for (const p of spots.values()) { const w = way(home, p); if (w === null) shut.push(p); else left.push({ p, near: w }); }
  const mine = [`${name} outside`];
  places[mine[0]!] = [home.x, home.y, home.z];
  for (let n = 1; left.length; n++) {
    left.sort((a, b) => b.near - a.near);
    if (left[0]!.near <= far) break;
    const { p } = left.shift()!;
    const id = `${name} ${n}`;
    mine.push(id);
    places[id] = [p.x, p.y, p.z];
    // (On foot it is never shorter than straight, which saves most of the ways.)
    for (const o of left) if (Math.hypot(o.p.x - p.x, o.p.y - p.y, o.p.z - p.z) < o.near) o.near = Math.min(o.near, way(p, o.p) ?? Infinity);
  }
  const at = (id: string) => ({ x: places[id]![0]!, y: places[id]![1]!, z: places[id]![2]! });
  const seen = new Set<string>();
  for (const a of mine.slice(1)) {
    const near = mine.slice(1).filter((b) => b !== a).map((b) => ({ b, d: way(at(a), at(b)) ?? Infinity })).sort((p, q) => p.d - q.d).slice(0, 3);
    for (const b of [mine[0]!, ...near.map((n) => n.b)]) { const k = [a, b].sort().join('|'); if (!seen.has(k)) { seen.add(k); pairs.push([b, a]); } }
  }
  const levels = new Map<number, number>();
  for (const id of mine.slice(1)) { const l = Math.round(places[id]![1]!); levels.set(l, (levels.get(l) ?? 0) + 1); }
  console.log(`${name}: ${spots.size} spots of floor, ${mine.length - 1} places (at height ${[...levels].sort((a, b) => a[0] - b[0]).map(([l, n]) => `${l} m: ${n}`).join(', ')}); ${shut.length} spots without a way from outside${shut.length ? `, for example ${shut.slice(0, 4).map((p) => `(${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`).join(' ')}` : ''}`);
}
writeFileSync(out!, JSON.stringify({ places, pairs }));
console.log(`${Object.keys(places).length} places, ${pairs.length} pairs`);
process.exit(0);
