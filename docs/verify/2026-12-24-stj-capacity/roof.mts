// Is a roof closed? Rays straight down and from eight sides at 45 degrees over a box: none may reach a point below the eaves.
//   node --experimental-transform-types --no-warnings roof.mts <map.json> <x0,x1,z0,z1> <eaves, m> [step, 0.05] [round, 0]
// round: the radius of the box's two corners at x1 (a round corner's own rays only). Ends with 1 if a ray gets below.
import { readFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
await s.initPhysics();
const [file, box, eaves, step = '0.05', round = '0'] = process.argv.slice(2) as string[];
const [x0, x1, z0, z1] = box!.split(',').map(Number) as number[], E = Number(eaves), G = Number(step);
const map = s.loadMap(readFileSync(file!, 'utf8')).map;
const world = new s.PhysicsWorld([...s.buildMapGeometry(map), ...s.propBoxes(map, true), ...s.blockBoxes(map, true)], s.mapTerrainMesh(map), s.environmentShapes(map));
let n = 0; const low: number[][] = []; const heights: number[] = [];
const c = Math.SQRT1_2;
for (const [dx, dz] of [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)])] as number[][]) {
  const d = dx || dz ? { x: dx! * c, y: -c, z: dz! * c } : { x: 0, y: -1, z: 0 }, up = 14, g = dx || dz ? G * 2 : G;
  for (let x = x0! + g / 2; x < x1!; x += g) for (let z = z0! + g / 2; z < z1!; z += g) {
    const r = Number(round), cx = x1! - r, cz = z < z0! + r ? z0! + r : z > z1! - r ? z1! - r : z;
    if (r && x > cx && cz !== z && Math.hypot(x - cx, z - cz) > r) continue; // outside a rounded corner
    const t = up / -d.y, from = { x: x - d.x * t, y: E + up, z: z - d.z * t };
    const h = world.raycastWorld(from, d, 60); n++;
    const y = h === null ? -99 : from.y + d.y * h; if (!dx && !dz) heights.push(y);
    if (y < E - 0.02) low.push([dx!, dz!, x, y, z]);
  }
}
heights.sort((a, b) => a - b);
console.log(`${file!.split('/').pop()} over x ${x0}..${x1}, z ${z0}..${z1}: ${n} rays, ${low.length} get below ${E} m, ${low.filter((q) => !q[0] && !q[1]).length} of them straight down; straight down the lowest hit is ${heights[0]!.toFixed(2)} m, the middle one ${heights[heights.length >> 1]!.toFixed(2)}`);
const spots = new Map<string, number>(); for (const [dx, dz, x, y, z] of low) { const k = `${dx || dz ? 'slanting' : 'straight'}, ${Math.round(x! * 2) / 2}, ${Math.round(z! * 2) / 2} (hit at ${y!.toFixed(1)})`; spots.set(k, (spots.get(k) ?? 0) + 1); }
for (const [k, m] of [...spots].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`   ${m} at ${k}`);
process.exit(low.length ? 1 : 0);
