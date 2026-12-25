// From how many places in the halls' corridors, on a 25 cm grid at eye height (1.65 m), does one see a toilet within 14 m?
//   node --experimental-transform-types --no-warnings toiletsight.mts <tree> <map.json>
// Eleven points on each toilet's outline, from 0.42 m up; the toilets themselves are left out of the solids, so that none hides itself.
// What it doesn't count: the foot of a toilet through the gap of 15 cm under a stall's door.
import { readFileSync } from 'node:fs';

const [tree, file] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`);
await S.initPhysics();
const map = S.loadMap(readFileSync(file!, 'utf8')).map;
const CORRIDORS: [string, number, number, number, number, number][] = [
  ['Harlan Pryce, ground floor', 0, -122, -104, -78.2, -75.2],
  ['Harlan Pryce, second floor', 4, -122, -104, -78.2, -75.2],
  ['Harlan Pryce, third floor', 8, -122, -104, -78.2, -75.2],
  ['Aldergrove, ground floor', 0, 40, 52, 35.1, 37.2],
  ['Aldergrove, second floor', 4, 40, 52, 35.1, 37.2],
  ['Wexcombe, second floor', 4, 10, 22, -86.4, -84.2],
  ['Wexcombe, third floor', 8, 10, 22, -86.4, -84.2],
  ['Brennock, top floor with its stair hall', 8, -14, 3.4, -77.4, -71.4],
];
const OUTLINE = [[0.32, 0, 0.42], [0.25, 0.18, 0.42], [0.25, -0.18, 0.42], [0.05, 0.22, 0.42], [0.05, -0.22, 0.42], [0, 0, 0.48],
  [-0.2, 0.24, 0.85], [-0.2, -0.24, 0.85], [-0.2, 0, 0.87], [-0.1, 0.18, 0.7], [-0.1, -0.18, 0.7]]; // to its front, to its side, up
const at = (e: any): number[] => (Array.isArray(e.position) ? e.position : [e.position.x, e.position.y, e.position.z]);
const isToilet = (e: any) => e.kind === 'prop' && /toilet/.test(e.model);
const rest = { ...map, entities: map.entities.filter((e: any) => !isToilet(e)) };
const world = new S.PhysicsWorld([...S.buildMapGeometry(rest), ...S.propBoxes(rest, true), ...S.blockBoxes(rest, true)], S.mapTerrainMesh(map), S.environmentShapes(map));
const toilets = map.entities.filter(isToilet).map((e: any) => {
  const [x, y, z] = at(e) as [number, number, number], s = Math.sin(e.yaw ?? 0), c = Math.cos(e.yaw ?? 0);
  return { x, y, z, points: OUTLINE.map(([a, b, h]) => [x + s * a! + c * b!, y + h!, z + c * a! - s * b!]) };
});
const sees = (from: number[], to: number[]) => {
  const d = [to[0]! - from[0]!, to[1]! - from[1]!, to[2]! - from[2]!], l = Math.hypot(d[0]!, d[1]!, d[2]!);
  const hit = world.raycastWorld({ x: from[0], y: from[1], z: from[2] }, { x: d[0]! / l, y: d[1]! / l, z: d[2]! / l }, l);
  return hit === null || hit > l - 0.02;
};
let total = 0;
for (const [name, y, x0, x1, z0, z1] of CORRIDORS) {
  let places = 0, seen = 0;
  const where: string[] = [];
  for (let x = x0; x <= x1; x += 0.25) for (let z = z0; z <= z1; z += 0.25) {
    const down = { x: 0, y: -1, z: 0 };
    if (world.raycastWorld({ x, y: y + 1.65, z }, down, 1.6) !== null || world.raycastWorld({ x, y: y + 1, z }, down, 2) === null) continue; // something stands here, or no floor
    places++;
    if (!toilets.some((t: any) => Math.abs(t.y - y) < 0.6 && Math.hypot(t.x - x, t.z - z) < 14 && t.points.some((p: number[]) => sees([x, y + 1.65, z], p)))) continue;
    seen++;
    if (where.length < 4) where.push(`(${x}, ${z})`);
  }
  total += places;
  console.log(`${name}: a toilet in sight from ${seen} of ${places} places`, where.join(' '));
}
console.log(`${total} places in all`);
process.exit(0);
