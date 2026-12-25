// Athletics' script (wip/stj-athletics, docs/verify/2026-12-24-stj-athletics/scripts/), taken over. New here: it ends with 1 if a body has
// too little room or no way; and a way that is too low only with the trees and rocks in it is named apart and is no fault. A ray that starts
// inside a trunk beside the way comes out at its top, which reads as a ceiling (whether a trunk stands in the way is for walks.ts).
// The least room over the bots' ways, for each body as wide as it is: the highest floor under any part of the body against the lowest
// ceiling over any part of it, every 0.1 m of the way, both ways.
//   node --experimental-transform-types --no-warnings headroom.mts <tree> <map.json> <places.json>
// places.json: {"places": {"name": [x, y, z], …}, "pairs": [["a", "b"], …]} (every pair when none are named).
// A ray over one point misses a body that already stands on the next step while its back is still under the lintel.
import { readFileSync } from 'node:fs';

const [tree, file, places] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`);
const N: any = await import(`${tree}/packages/shared/src/nav/index.ts`);
await S.initPhysics();
await N.initNavigation();
const map = S.loadMap(readFileSync(file!, 'utf8')).map;
const boxes = [...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)];
const world = new S.PhysicsWorld(boxes, S.mapTerrainMesh(map), S.environmentShapes(map));
const bare = new S.PhysicsWorld(boxes, S.mapTerrainMesh(map), []); // no trees, no rocks
const nav = N.NavWorld.build(boxes, S.mapTerrainMesh(map), S.navLinks(map.entities, world));

const V = ([x, y, z]: number[]) => ({ x, y, z });
const ray = (inside: any, x: number, y: number, z: number, up: 1 | -1, far: number): number | null => {
  const h = inside.raycastWorld({ x, y, z }, { x: 0, y: up, z: 0 }, far);
  return h === null || h === undefined ? null : typeof h === 'number' ? h : (h.distance ?? h.toi);
};
const Q = JSON.parse(readFileSync(places!, 'utf8'));
const P: Record<string, number[]> = Q.places;
const named: string[][] = Q.pairs ?? Object.keys(P).flatMap((a, i) => Object.keys(P).slice(i + 1).map((b) => [a, b]));
const ways = named.flatMap(([a, b]) => [[a!, b!], [b!, a!]]);
const STEP = S.PLAYER.maxStepHeight + 0.01;

/** The least room over a way for a body that touches these spots round its middle, and where. */
function least(inside: any, p: any[], spots: [number, number][]): { room: number; at: string } {
  let room = 99;
  let at = '';
  for (let i = 1; i < p.length; i++) {
    const [from, to] = [p[i - 1], p[i]];
    const l = Math.hypot(to.x - from.x, to.z - from.z);
    if (l < 1.3 && Math.abs(to.y - from.y) > 1.6) continue; // a ladder
    const n = Math.max(1, Math.ceil(l / 0.1));
    for (let k = 0; k <= n; k++) {
      const [x, y, z] = ['x', 'y', 'z'].map((c) => from[c] + ((to[c] - from[c]) * k) / n) as [number, number, number];
      // (Between two corners a way is a straight line; the ground of a ramp or a slope isn't. The navmesh's own height counts where it has
      // one here: Architecture's cure for a false alarm at a ramp.)
      const q = nav.closestPoint({ x, y: y + 1.2, z });
      const on = q && Math.hypot(q.x - x, q.z - z) < 0.2 ? q.y : y;
      const under = ray(inside, x, on + 0.7, z, -1, 2);
      if (under === null) continue;
      const middle = on + 0.7 - under;
      const floors = spots.map(([dx, dz]) => {
        const d = ray(inside, x + dx, middle + 0.6, z + dz, -1, 1.2);
        const h = d === null || d <= 0 ? null : middle + 0.6 - d;
        return h === null || h > middle + STEP ? null : h;
      });
      const floor = Math.max(middle, ...floors.map((h) => h ?? -99));
      spots.forEach(([dx, dz], j) => {
        if (floors[j] === null) return;
        const from2 = Math.max(floors[j]!, middle) + 0.3;
        const up = ray(inside, x + dx, from2, z + dz, 1, 12);
        if (up !== null && from2 + up - floor < room) {
          room = from2 + up - floor;
          at = [x, floor, z].map((v) => v.toFixed(2)).join(', ');
        }
      });
    }
  }
  return { room, at };
}

let bad = 0;
for (const [size, { scale }] of Object.entries(S.BODY_SIZES) as [string, { scale: number }][]) {
  const r = S.PLAYER.radius * scale;
  const need = S.PLAYER.height * scale;
  const spots: [number, number][] = [[0, 0]];
  for (const q of [0.5, 0.97]) for (let k = 0; k < 12; k++) spots.push([Math.sin((k / 6) * Math.PI) * r * q, Math.cos((k / 6) * Math.PI) * r * q]);
  let lowest = 99;
  let where = '';
  let none = 0;
  const low: string[] = [];
  const trunks = new Set<string>();
  for (const [a, b] of ways) {
    const p = nav.findPath(V(P[a!]!), V(P[b!]!), 0, false, 0, false, scale > 1.1);
    const end = p?.at(-1);
    if (!end || Math.hypot(end.x - P[b!]![0]!, end.z - P[b!]![2]!) > 1.3) {
      none++;
      continue;
    }
    let { room, at } = least(world, p, spots);
    if (room < need) {
      const without = least(bare, p, spots);
      if (without.room >= need) trunks.add(at);
      ({ room, at } = without);
    }
    if (room < need) low.push(`${a} -> ${b}: ${room.toFixed(2)} m at ${at}`);
    if (room < lowest) {
      lowest = room;
      where = `${a} -> ${b} at ${at}`;
    }
  }
  console.log(`${size}: needs ${need.toFixed(2)} m; least over ${ways.length} ways ${lowest.toFixed(2)} m (${where}); too low on ${low.length}, no way on ${none}${trunks.size ? `; a tree or a rock beside the way at ${[...trunks].slice(0, 4).join(' | ')}` : ''}`);
  for (const l of low.slice(0, 6)) console.log('  ', l);
  bad += low.length + none;
}
process.exit(bad ? 1 : 0);
