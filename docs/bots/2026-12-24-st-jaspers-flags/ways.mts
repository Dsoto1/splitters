// By hand: along Embers' ways to Tide's flag (the bots' own routes from each of their starts), how far from each Tide start one first sees somebody standing there.
import { readFileSync } from 'node:fs';
const [repo, file] = process.argv.slice(2);
const sh = await import(`${repo}/packages/shared/src/index.ts`), nm = await import(`${repo}/packages/shared/src/match.ts`), mn = await import(`${repo}/packages/shared/src/sim/mapNav.ts`);
await Promise.all([sh.initPhysics(), nm.initNavigation()]);
const map = sh.loadMap(readFileSync(file!, 'utf8')).map, b = mn.mapNavigation(map), at = (e: any) => ({ x: e.position[0], y: e.position[1], z: e.position[2] });
const st = map.entities.filter((e: any) => e.kind === 'spawn'), em = st.filter((e: any) => e.faction === 'embers'), ti = st.filter((e: any) => e.faction === 'tide');
const flags = map.entities.filter((e: any) => e.kind === 'flag'); console.log('flags', flags.map((f: any) => `${f.id} ${f.faction} ${f.position.map((v: number) => v.toFixed(1))}`).join(' | '));
const flag = at(flags.find((f: any) => f.id === 'flag_2937'));
const routes = em.map((e: any) => { const p = b.nav.findPath(at(e), flag); if (!p) return null; const out: any[] = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[i]!, c = p[i + 1]!, l = Math.hypot(c.x - a.x, c.z - a.z), n = Math.max(1, Math.ceil(l)); for (let k = 0; k < n; k++) { const t = k / n, q = { x: a.x + (c.x - a.x) * t, y: a.y + (c.y - a.y) * t, z: a.z + (c.z - a.z) * t }, f = b.nav.closestPoint(q, { x: 1, y: 3, z: 1 }) ?? q; out.push({ x: q.x, y: f.y, z: q.z }); } } return out; });
console.log('routes', routes.map((r: any) => (r ? r.length : 'none')).join(' '));
for (const t of ti) {
  const s = at(t), chest = { x: s.x, y: s.y + 1.2, z: s.z }; let inSight = 0, n = 0, ways = 0; const first: number[] = [], near: number[] = [];
  for (const r of routes) { if (!r) continue; let f = -1, m = Infinity, k = 0; for (const p of r) { const d = Math.hypot(p.x - s.x, p.z - s.z); m = Math.min(m, d); if (d > 120) continue; if (b.physics.lineOfSight({ x: p.x, y: p.y + 1.5, z: p.z }, chest)) { k++; if (f < 0) f = d; } } inSight += k; n++; near.push(m); if (f >= 0) { ways++; first.push(f); } }
  first.sort((x, y) => x - y); near.sort((x, y) => x - y);
  console.log(`WAY ${t.id} (${s.x.toFixed(0)}, ${s.z.toFixed(0)}) seen on ${ways} of ${n} ways, for ${(inSight / n).toFixed(0)} m of the way on average, first seen from ${first.length ? first[0]!.toFixed(0) + ' to ' + first[first.length - 1]!.toFixed(0) : '-'} m, the ways pass it at ${near[0]!.toFixed(0)} m at the nearest; nearest each: ${near.map((d: number) => d.toFixed(0)).join(" ")}`);
}
