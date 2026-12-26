// Can anybody climb up by a buttress, a sill or a turret? From each named place 180 straight tries: nine starts side by side, five angles, four rhythms
// of jumps, five seconds each. SEEN=1 lists where bodies stood above 1.4 m. argv: tree map size [names…]
import { readFileSync } from 'node:fs';
const [tree, file, size, ...only] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`); await S.initPhysics(); const map = S.loadMap(readFileSync(file!, 'utf8')).map;
const W = new S.PhysicsWorld([...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)], S.mapTerrainMesh(map), S.environmentShapes(map));
const scale = S.BODY_SIZES[size!].scale, HZ = S.TICK_RATE, c = W.createPlayerCollider();
const step = (s: any, k: number, yaw: number, b: number) => S.stepMovement(W, c, s, { ...S.emptyInput(k), forward: 1, right: 0, yaw, buttons: b }, 1, undefined, 1, { scale });
// PLACES=<file>: {"name": [x, z, the way to face, in radians: 0 is +z, 1.57 is +x]}; more names after the size pick those that hold them
const P: Record<string, [number, number, number]> = JSON.parse(readFileSync(process.env.PLACES!, 'utf8'));
const res: string[] = [], seen: Record<string, number> = {}; let tries = 0, up = 0;
for (const [n, [px, pz, y0]] of Object.entries(P)) {
  if (only.length && !only.some((o) => n.includes(o))) continue; let best = -9, over = 0;
  for (let off = -1.6; off <= 1.61; off += 0.4) for (let a = -0.9; a <= 0.91; a += 0.45) for (const period of [9, 14, 24, 40]) {
    const x = px + Math.cos(y0) * off, z = pz - Math.sin(y0) * off; const d = W.raycastWorld({ x, y: 9, z }, { x: 0, y: -1, z: 0 }, 12); if (d == null) continue; const y = 9 - d; if (y > 1) continue;
    let s: any = { pos: { x, y: y + 0.03, z }, velY: 0, grounded: true }, top = -9; tries++;
    for (let k = 0; k < 5 * HZ; k++) { const yaw = y0 + a * (k < 1.2 * HZ ? 1 : -1); s = step(s, k + 1, yaw, (k % 3 ? 128 : 0) | (k % period < 3 ? 1 : 0)); if (s.grounded && s.pos.y > 1.4) { const q = `${s.pos.x.toFixed(1)},${s.pos.y.toFixed(1)},${s.pos.z.toFixed(1)}`; seen[q] = (seen[q] ?? 0) + 1; } if (s.grounded && s.pos.y > top) top = s.pos.y; }
    if (top > best) best = top; if (top > 3) over++;
  }
  up += over; res.push(`${n} ${best.toFixed(2)}${over ? ` UP ${over}` : ''}`);
}
console.log(size, 'tries', tries, 'on the roof', up, '|', res.join(' | '));

const list = Object.entries(seen).sort((a, b) => b[1] - a[1]).slice(0, 24); if (process.env.SEEN) console.log('stood above 1.4 m at', list.map(([k, n]) => `${k} x${n}`).join(' | '));
