// Shots from the side at the chapel's two rounded rear corners, from 0.3 to 3.6 m high, square on and 30 degrees off: does one get into the room?
//   node --experimental-transform-types --no-warnings corner.mts <map.json>            ends with 1 if one does
import { readFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
await s.initPhysics();
const map = s.loadMap(readFileSync(process.argv[2]!, 'utf8')).map;
const w = new s.PhysicsWorld([...s.buildMapGeometry(map), ...s.propBoxes(map, true), ...s.blockBoxes(map, true)], s.mapTerrainMesh(map), s.environmentShapes(map));
let n = 0; const hits: string[] = [];
for (const [cx, cz, sg] of [[10, 38, -1], [10, 74, 1]] as const) for (let a = 0; a <= 90; a += 1) for (let y = 0.3; y < 3.7; y += 0.1) for (const lean of [-30, 0, 30]) {
  const t = (a * Math.PI) / 180, dir = { x: Math.cos(t), z: sg * Math.sin(t) }, on = { x: cx + dir.x * 1.97, z: cz + dir.z * 1.97 }, l = t + (lean * Math.PI) / 180, back = { x: Math.cos(l), z: sg * Math.sin(l) };
  const from = { x: on.x + back.x * 6, y, z: on.z + back.z * 6 }, h = w.raycastWorld(from, { x: -back.x, y: 0, z: -back.z }, 30); n++;
  if (h === null || h > 6.6) hits.push(`${on.x.toFixed(1)}, ${y.toFixed(1)}, ${on.z.toFixed(1)} from ${lean}: ${h === null ? 'through' : h.toFixed(1)}`);
}
console.log(n, 'shots,', hits.length, 'get deeper than 0.6 m behind the wall', hits.slice(0, 8).join(' | '));
process.exit(hits.length ? 1 : 0);
