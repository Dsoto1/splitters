// sight.mts <map>[=dx,dy,dz] …: which of the fixed starts a player on the red tower's deck sees. The eyes stand on a grid over the whole deck (54 places, 1.62 m up), as in
// tower-matches.mts; a start counts if its head (1.5 m) or hip (0.9 m) is seen from any of them. dx,dy,dz: how far the tower stands from its first place (steps 41 and 42). Leaves hide nobody.
import { readFileSync } from 'node:fs';
const S: any = await import('../../../../packages/shared/src/index.ts'); await S.initPhysics();
for (const a of process.argv.slice(2)) { const [file, p] = a.split('=') as [string, string | undefined]; const [dx, dy, dz] = (p ?? '0,0,0').split(',').map(Number) as [number, number, number]; const map = S.loadMap(readFileSync(file, 'utf8')).map;
  const W = new S.PhysicsWorld([...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)], S.mapTerrainMesh(map), S.environmentShapes(map));
  const eyes: any[] = []; for (let x = -183.6; x <= -179.4; x += 0.7) for (let z = -43.8; z <= -37; z += 0.85) eyes.push({ x: x + dx, y: 7.77 + 1.62 + dy, z: z + dz });
  const spawns = map.entities.filter((e: any) => e.kind === 'spawn'); const seen: [number, string, number][] = [];
  for (const e of spawns) { const [x, y, z] = e.position; const n = eyes.filter((q) => W.lineOfSight(q, { x, y: y + 1.5, z }) || W.lineOfSight(q, { x, y: y + 0.9, z })); if (n.length) seen.push([Math.min(...n.map((q) => Math.hypot(q.x - x, q.z - z))), e.id, n.length]); }
  seen.sort((q, r) => q[0] - r[0]); console.log(file.split('/').pop(), `${eyes.length} eyes, sees ${seen.length} of ${spawns.length}:`, seen.map(([d, i, n]) => `${i.replace('spawn_', '')} ${d.toFixed(0)} m (${n})`).join(', ')); }
