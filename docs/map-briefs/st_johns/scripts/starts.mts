// starts.mts <map>…: at every fixed start, can a body of each size stand there and walk off (16 directions, 1.6 m within 3 s)?
import { readFileSync } from 'node:fs';
const S: any = await import('../../../../packages/shared/src/index.ts'); await S.initPhysics();
const out: string[] = [];
for (const file of process.argv.slice(2)) {
  const map = S.loadMap(readFileSync(file, 'utf8')).map; const W = new S.PhysicsWorld([...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)], S.mapTerrainMesh(map), S.environmentShapes(map));
  const c = W.createPlayerCollider(); const spawns = map.entities.filter((e: any) => e.kind === 'spawn'); const res: Record<string, string[]> = {};
  for (const size of ['small', 'standard', 'large']) { const env = { scale: S.BODY_SIZES[size].scale }; res[size] = [];
    for (const e of spawns) { let ok = 0; for (let a = 0; a < 16; a++) { const yaw = a / 16 * Math.PI * 2; let s: any = { pos: { x: e.position[0], y: e.position[1] + 0.03, z: e.position[2] }, velY: 0, grounded: true };
      for (let k = 0; k < 3 * S.TICK_RATE; k++) { s = S.stepMovement(W, c, s, { ...S.emptyInput(k + 1), forward: 1, right: 0, yaw, buttons: 0 }, 1, undefined, 1, env); if (Math.hypot(s.pos.x - e.position[0], s.pos.z - e.position[2]) > 1.6) { ok++; break; } } }
      if (ok < 4) res[size]!.push(`${e.id} (${ok} of 16)`); } }
  console.log(file.split('/').pop(), spawns.length, 'starts; fewer than 4 of 16 ways off:', JSON.stringify(res));
}
