// The length of every way a bot would take from each spawn to each flag, hill, bomb site and pickup, on one tree's code. argv: tree outDir tag map...
import { readFileSync, writeFileSync } from 'node:fs'; const [tree, dir, tag, ...files] = process.argv.slice(2) as string[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`);
await S.initPhysics(); await M.initNavigation?.(); const V = (p: number[]) => ({ x: p[0], y: p[1], z: p[2] }); const len = (q: any[]) => q.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - q[i].x, p.y - q[i].y, p.z - q[i].z), 0);
for (const f of files) {
  const t0 = Date.now(), map = S.loadMap(readFileSync(f, 'utf8')).map, name = f.split('/').pop()!.replace('.json', ''), has = (k: string) => map.entities.some((e: any) => e.kind === k); const mode = has('flag') ? 'core.ctf' : 'core.tdm';
  const match = new M.Match(map, { ...S.rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [2, 2] }, 1); match.step(); const nav = (match as any).nav; const R: Record<string, number | null> = {};
  const ends = map.entities.filter((e: any) => ['flag', 'hill', 'bombsite', 'pickup', 'objective', 'mount'].includes(e.kind)), spawns = map.entities.filter((e: any) => e.kind === 'spawn');
  for (const s of spawns) for (const o of ends) { const p = nav.findPath(V(s.position), V(o.position)); R[`${s.id} -> ${o.id}`] = p ? Math.round(len(p) * 100) / 100 : null; }
  const flags = ends.filter((e: any) => e.kind === 'flag'); for (const a of flags) for (const b of flags) if (a !== b) { const p = nav.findPath(V(a.position), V(b.position)); R[`${a.id} -> ${b.id}`] = p ? Math.round(len(p) * 100) / 100 : null; }
  writeFileSync(`${dir}/${name}-${tag}.json`, JSON.stringify({ map: name, mode, spawns: spawns.length, ends: ends.length, R })); const n = Object.keys(R).length, no = Object.values(R).filter((x) => x === null).length; console.log(`${name} ${tag}: ${n} ways, ${no} not, ${((Date.now() - t0) / 1000).toFixed(1)} s`); match.destroy?.();
}
process.exit(0);
