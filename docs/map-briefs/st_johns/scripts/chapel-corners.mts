// The chapel's two rear corners: does a shot from straight above get under the roof, or one from the side through the turning wall? argv: tree map a|b (the version)
import { readFileSync } from 'node:fs'; const [T, f, v] = process.argv.slice(2) as string[];
const S: any = await import(T + '/packages/shared/src/index.ts'); await S.initPhysics(); const m = S.loadMap(readFileSync(f!, 'utf8')).map;
const W = new S.PhysicsWorld([...S.buildMapGeometry(m)], S.mapTerrainMesh(m), S.environmentShapes(m)); let n = 0, bad = 0, lo = 99, hi = 0; const where: string[] = [];
for (const [z0, z1, cz, out] of [[36.02, 44, 38, -1], [68, 75.98, 74, 1]] as const) for (let x = 4.02; x < 11.99; x += 0.045) for (let z = z0; z < z1; z += 0.045) {
  if (v === 'a' && x > 10 && (z - cz) * out > 0 && Math.hypot(x - 10, z - cz) > 1.97) continue;
  n++; const d = W.raycastWorld({ x, y: 30, z }, { x: 0, y: -1, z: 0 }, 60); const y = d == null ? -99 : 30 - d; lo = Math.min(lo, y); hi = Math.max(hi, y); if (y < 3.9) { bad++; if (where.length < 8) where.push(`${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`); } }
// and in from the side at the rounding, eye height to eaves, aimed at the middle of the corner room
let shots = 0, thru = 0; const holes: string[] = []; const len = (d: any) => d == null ? 99 : d; let least = 99, most = 0;
for (const [cz, out] of [[38, -1], [74, 1]] as const) for (let a = 2; a < 89; a += 0.5) for (let y = 0.1; y < 3.9; y += 0.08) { const A = a * Math.PI / 180, dx = Math.sin(A), dz = Math.cos(A) * out; shots++;
  const d = len(W.raycastWorld({ x: 10 + dx * 9, y, z: cz + dz * 9 }, { x: -dx, y: 0, z: -dz }, 12)); least = Math.min(least, d); most = Math.max(most, d); if (!(d < 7.55)) { thru++; if (holes.length < 8) holes.push(`${a}° y ${y.toFixed(1)} d ${d.toFixed(2)}`); } }
console.log(f!.split('/').pop(), 'down', n, 'under the roof', bad, where.join(' '), 'lowest', lo.toFixed(2), 'highest', hi.toFixed(2), '| from the side', shots, 'past the wall', thru, 'nearest', least.toFixed(2), 'farthest', most.toFixed(2), holes.join('; ')); process.exit(0);
