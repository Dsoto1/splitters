// The chapel's rear from above and from outside: does anything fall or fly through its roofs and walls? argv: tree map … (the chapel's own measures)
import { readFileSync } from 'node:fs';
const T = process.argv[2]!; const S: any = await import(T + '/packages/shared/src/index.ts'); await S.initPhysics();
for (const f of process.argv.slice(3)) {
  const m = S.loadMap(readFileSync(f, 'utf8')).map; const W = new S.PhysicsWorld([...S.buildMapGeometry(m)], S.mapTerrainMesh(m), S.environmentShapes(m));
  // Straight down over the low range and both aisle ends: how high the first thing is (outside a rounded corner there is no roof).
  let n = 0, low = 0; const H: Record<string, [number, number]> = {}; const bad: string[] = [];
  const over = (x0: number, x1: number, z0: number, z1: number, name: string) => { let lo = 99, hi = -99; for (let x = x0; x < x1; x += 0.07) for (let z = z0; z < z1; z += 0.07) { if (x > 10 && (z < 38 || z > 74) && Math.hypot(x - 10, z - (z < 38 ? 38 : 74)) > 1.97) continue; n++; const d = W.raycastWorld({ x, y: 30, z }, { x: 0, y: -1, z: 0 }, 60); const y = d == null ? -99 : 30 - d; if (y < 3.99) { low++; if (bad.length < 6) bad.push(`${x.toFixed(2)},${z.toFixed(2)}:${y.toFixed(2)}`); } lo = Math.min(lo, y); hi = Math.max(hi, y); } H[name] = [+lo.toFixed(2), +hi.toFixed(2)]; };
  over(4.02, 11.98, 36.02, 75.98, 'range'); over(-3.98, 3.98, 36.02, 43.6, 'south end'); over(-3.98, 3.98, 68.4, 75.98, 'north end');
  console.log(f.split('/').pop(), 'down', n, 'below the roof', low, bad.join(' '), JSON.stringify(H));
  // From all round, aimed at points in the rooms behind: how deep a bullet gets where there is no door or window.
  let shots = 0, inn = 0; const where: string[] = []; const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let i = 0; i < 60000; i++) {
    const a = rnd() * Math.PI * 2, r = 45 + rnd() * 20, eye = { x: 6 + Math.cos(a) * r, y: 6 + rnd() * 30, z: 56 + Math.sin(a) * r };
    const to = { x: -3.5 + rnd() * 15, y: 0.3 + rnd() * 3.1, z: 36.7 + rnd() * 38.6 }; if (to.x < 4.6 && to.z > 43.5 && to.z < 68.5) continue;
    const v = { x: to.x - eye.x, y: to.y - eye.y, z: to.z - eye.z }, L = Math.hypot(v.x, v.y, v.z); const d = W.raycastWorld(eye, { x: v.x / L, y: v.y / L, z: v.z / L }, L); shots++;
    if (d == null || d > L - 0.05) { // it got there: through which height of which side?
      inn++; const k = (e: any, ax: 'x' | 'z', c: number) => { const t = (c - e[ax]) / (v[ax] || 1e-9); return t > 0 && t < 1 ? [e.x + v.x * t, e.y + v.y * t, e.z + v.z * t] : null; };
      const y4 = (4 - eye.y) / v.y; const p = [eye.x + v.x * y4, 4, eye.z + v.z * y4];
      if (p[0]! > -4 && p[0]! < 12 && p[2]! > 36 && p[2]! < 76 && where.length < 8) where.push(`roof at ${p[0]!.toFixed(2)},${p[2]!.toFixed(2)}`); }
  }
  console.log('  shots from above at the rooms', shots, 'reach', inn, where.join(' '));
}
