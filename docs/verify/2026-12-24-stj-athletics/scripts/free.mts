// Are named places free and level? For each, over a disc every 0.25 m: how far the floor rises and falls, the least room over it, and what
// stands higher than a knee (0.5 m over the place's own floor).
//   node --experimental-transform-types --no-warnings free.mts <tree> <free.json> <map.json> [<map.json> …]
// free.json: {"places": {"name": [x, y, z, radius], …}}.
import { readFileSync } from 'node:fs';

const [tree, file, ...maps] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`);
await S.initPhysics();
const P = JSON.parse(readFileSync(file!, 'utf8')).places;
for (const m of maps) {
  const map = S.loadMap(readFileSync(m, 'utf8')).map;
  const world = new S.PhysicsWorld([...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)], S.mapTerrainMesh(map), S.environmentShapes(map));
  const ray = (x: number, y: number, z: number, dy: number, far: number) => world.raycastWorld({ x, y, z }, { x: 0, y: dy, z: 0 }, far);
  console.log(`== ${m.split('/').pop()}`);
  for (const [name, [x, y, z, r]] of Object.entries<any>(P)) {
    const own = y + 1.2 - (ray(x, y + 1.2, z, -1, 4) ?? 9);
    let [low, high, room] = [9, -9, 99];
    const tall: string[] = [];
    for (let a = -r; a <= r; a += 0.25) for (let b = -r; b <= r; b += 0.25) {
      if (Math.hypot(a, b) > r) continue;
      const top = own + 2.3 - (ray(x + a, own + 2.3, z + b, -1, 6) ?? 9);
      if (top > own + 0.5) { tall.push(`${(x + a).toFixed(1)}, ${(z + b).toFixed(1)} (${(top - own).toFixed(1)} m)`); continue; }
      [low, high] = [Math.min(low, top), Math.max(high, top)];
      room = Math.min(room, (ray(x + a, top + 0.1, z + b, 1, 40) ?? 40) + 0.1);
    }
    console.log(`${name}: floor ${own.toFixed(2)}, within ${r} m from ${(low - own).toFixed(2)} to +${(high - own).toFixed(2)} m, room over it ${room >= 40 ? 'open sky' : `${room.toFixed(1)} m`}, higher than a knee: ${tall.length ? `${tall.length} spots, ${tall.slice(0, 4).join('; ')}` : 'nothing'}`);
  }
}
process.exit(0);
