// How high does a body get that runs and jumps at a building's walls from the ground? argv: tree map size x0 x1 z0 z1 [spots] [seconds]
// The box holds the building and the strip of ground round it; bodies start on that ground and mostly run at the building. RND=<n> for other starts.
// The last number is the highest place a body stood; the paths of the first five that stood above 3 m are printed.
import { readFileSync } from 'node:fs';
const [tree, file, size, ...n] = process.argv.slice(2) as string[]; const [x0, x1, z0, z1, spots = 240, secs = 12] = n.map(Number) as number[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`); await S.initPhysics(); const map = S.loadMap(readFileSync(file!, 'utf8')).map;
const W = new S.PhysicsWorld([...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)], S.mapTerrainMesh(map), S.environmentShapes(map));
const scale = S.BODY_SIZES[size!].scale, HZ = S.TICK_RATE, c = W.createPlayerCollider(); let sd = Number(process.env.RND ?? 4711); const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
const step = (s: any, k: number, yaw: number, b: number) => S.stepMovement(W, c, s, { ...S.emptyInput(k), forward: 1, right: 0, yaw, buttons: b }, 1, undefined, 1, { scale });
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, Math.min(a + 10, (a + b) / 2)), Math.max(b - 10, (a + b) / 2)); // toward the building's middle strip
let best = -9, at = ''; const H: Record<string, number> = {}; let tried = 0; const over: string[] = [], paths: string[] = [];
for (let i = 0; i < spots; i++) {
  let x = 0, z = 0, y = 0, ok = false; for (let t = 0; t < 40 && !ok; t++) { x = x0 + rnd() * (x1 - x0); z = z0 + rnd() * (z1 - z0); const d = W.raycastWorld({ x, y: 25, z }, { x: 0, y: -1, z: 0 }, 40); if (d == null) continue; y = 25 - d; ok = y < 0.4 && y > -0.6; }
  if (!ok) continue; tried++;
  let path: string[] = [], how = ''; let s: any = { pos: { x, y: y + 0.03, z }, velY: 0, grounded: true }, yaw = rnd() * 6.283, top = -9, stand = -9;
  for (let k = 0; k < secs * HZ; k++) { if (k % 45 === 0) yaw = rnd() < 0.7 ? Math.atan2(clamp(s.pos.x + (rnd() - 0.5) * 6, x0!, x1!) - s.pos.x, clamp(s.pos.z + (rnd() - 0.5) * 6, z0!, z1!) - s.pos.z) + (rnd() - 0.5) : rnd() * 6.283; s = step(s, k + 1, yaw, 128 | (k % 12 < 4 ? 1 : 0)); if (s.pos.y > top) top = s.pos.y; if (s.grounded && s.pos.y > 0.8) { const q = `${s.pos.x.toFixed(1)},${s.pos.y.toFixed(1)},${s.pos.z.toFixed(1)}`; if (path[path.length - 1] !== q) path.push(q); } else if (s.grounded) path = []; if (s.grounded && s.pos.y > stand) { stand = s.pos.y; how = path.slice(-14).join(' > '); } }
  if (stand > 3 && paths.length < 5) paths.push(how);
  H[Math.floor(stand * 2) / 2] = (H[Math.floor(stand * 2) / 2] ?? 0) + 1; if (stand > 0.9 && over.length < 6) over.push(`${stand.toFixed(2)} from ${x.toFixed(1)},${z.toFixed(1)} ends ${s.pos.x.toFixed(1)},${s.pos.y.toFixed(1)},${s.pos.z.toFixed(1)}`); if (stand > best) { best = stand; at = `${x.toFixed(1)},${z.toFixed(1)}`; }
}
console.log(size, 'bodies', tried, 'highest they stood', best.toFixed(2), 'from', at, JSON.stringify(H), over.join(' | ')); for (const p of paths) console.log('   up:', p);
