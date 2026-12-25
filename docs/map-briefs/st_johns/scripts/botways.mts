// botways.mts <tree> <map> <places.json>: the bots' way between named places and the least headroom over each way (rays up from its floor,
// in the middle and 0.35 m to each side). places.json: { "places": { "name": [x, y, z], … }, "pairs": [["a", "b"], …] }; without pairs: every pair, both ways.
import { readFileSync } from 'node:fs';
const [tree, file, pf] = process.argv.slice(2) as string[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`); await S.initPhysics(); await M.initNavigation?.();
const map = S.loadMap(readFileSync(file!, 'utf8')).map; const match = new M.Match(map, { ...S.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [2, 2] }, 1); match.step(); const nav = (match as any).nav;
const W = new S.PhysicsWorld([...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)], S.mapTerrainMesh(map), S.environmentShapes(map));
const hit = (x: number, y: number, z: number, up: number, far: number) => { const d = W.raycastWorld({ x, y, z }, { x: 0, y: up, z: 0 }, far); return d === null || d === undefined ? null : typeof d === 'number' ? d : d.distance ?? d.toi; };
const Q = JSON.parse(readFileSync(pf!, 'utf8')); const P: Record<string, number[]> = Q.places; const N = Object.keys(P);
const c = Object.fromEntries(N.map((n) => [n, nav.closestPoint({ x: P[n]![0], y: P[n]![1], z: P[n]![2] }, { x: 0.8, y: 0.9, z: 0.8 })])); console.log("not on the bots' floor:", N.filter((n) => !c[n]).join(', ') || 'none');
const pairs: string[][] = Q.pairs ?? N.flatMap((a) => N.filter((b) => b !== a).map((b) => [a, b])); let none = 0, least = 99, leastAt = '';
for (const [a, b] of pairs) {
  const p = c[a!] && c[b!] ? nav.findPath(c[a!], c[b!]) : null; const e = p?.at(-1);
  if (!p || Math.hypot(e.x - c[b!].x, e.z - c[b!].z) > 0.6 || Math.abs(e.y - c[b!].y) > 0.8) { none++; console.log(`${a} -> ${b}: NO WAY`); continue; }
  let len = 0, low = 99, at = '';
  for (let i = 1; i < p.length; i++) {
    const q = p[i - 1], r = p[i], l = Math.hypot(r.x - q.x, r.y - q.y, r.z - q.z); len += l; const n = Math.max(1, Math.ceil(l / 0.25));
    for (let k = 0; k <= n; k++) for (const [dx, dz] of [[0, 0], [0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]] as const) {
      const x = q.x + ((r.x - q.x) * k) / n + dx, y = q.y + ((r.y - q.y) * k) / n, z = q.z + ((r.z - q.z) * k) / n + dz;
      const f = hit(x, y + 0.6, z, -1, 1.6); if (f === null) continue; const fy = y + 0.6 - f; const u = hit(x, fy + 0.05, z, 1, 12); const h = u === null ? 12 : u + 0.05;
      if (h > 1 && h < low) { low = h; at = `${x.toFixed(1)}, ${fy.toFixed(2)}, ${z.toFixed(1)}`; }
    }
  }
  if (low < least) { least = low; leastAt = `${a} -> ${b} at ${at}`; }
  if (Q.pairs || pairs.length <= 90) console.log(`${a} -> ${b}: ${len.toFixed(1)} m, headroom ${low.toFixed(2)} m at ${at}`);
}
console.log(`${pairs.length} ways, ${none} missing; least headroom ${least.toFixed(2)} m (${leastAt}); a large body stands ${(S.PLAYER.height * S.BODY_SIZES.large.scale).toFixed(2)} m`); process.exit(0);
