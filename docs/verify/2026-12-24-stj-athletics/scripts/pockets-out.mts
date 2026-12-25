// pockets-out.mts <checkout> <map.json> <out.json> <part>/<parts> <seconds> <pockets.json …>: how long does a bot take out of the places pockets.mts found?
// Thirty bots to a match, each with a body of the size its place was found for. They start as in any match and are set down in their places after a second, as if a blast had thrown
// them there; each is timed until it stands on the ground within 0.3 m of the bots' own floor (0.8 m off everything solid), is killed, or the time is up.
import { readFileSync, writeFileSync } from 'node:fs';
const [tree, file, out, part = '1/1', secs = '15', ...lists] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${tree}/packages/server/src/propMeshes.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const [k, n] = part.split('/').map(Number) as [number, number], text = readFileSync(file!, 'utf8');
const looks: Record<string, string[]> = { small: [], standard: [], large: [] };
for (const l of S.LOOK_IDS ?? S.CORE_LOOKS ?? []) { const id = typeof l === 'string' ? l : l.id, z = S.lookStats(id, { sizes: true, stats: true }).size; looks[z < 0.9 ? 'small' : z > 1.09 ? 'large' : 'standard']!.push(id); }
const all = lists.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as any[]).filter((p) => p.area >= 0.1), jobs: any[][] = [];
for (const size of ['small', 'standard', 'large']) { const of = all.filter((p) => p.size === size); for (let i = 0; i < of.length; i += 30) jobs.push(of.slice(i, i + 30)); }
const result: any[] = [];
for (const [j, job] of jobs.entries()) {
  if (j % n !== k - 1) continue;
  const map = S.loadMap(text).map;
  const match = new M.Match(map, { ...S.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1, { propMeshes: readPropMesh }), dealer = new S.ProfileDealer(), nav = match.nav, HZ = S.TICK_RATE;
  const own = looks[job[0].size]!;
  for (let i = 0; i < job.length; i++) match.addBot(`bot${i}`, dealer.deal(null), S.BOT_DIFFICULTIES.normal, true, { look: own[i % own.length] });
  for (let t = 0; t < HZ; t++) match.step();
  const crew: any[] = match.combatants().filter((c: any) => c.bot), life = new Map<any, any>();
  const off = (c: any) => { const q = nav.closestPoint(c.move.pos); return q && Math.abs(q.y - c.move.pos.y) < 1 ? Math.hypot(q.x - c.move.pos.x, q.z - c.move.pos.z) : 9; };
  crew.forEach((c, i) => { if (!c.alive) return; const p = job[i]!; c.move.pos = { x: p.at[0], y: p.y + 0.05, z: p.at[1] }; c.move.velY = 0; life.set(c, { place: p, how: off(c) < 0.3 ? 'on its floor at once' : null, s: 0 }); });
  for (let t = 1; t <= Number(secs) * HZ; t++) {
    match.step();
    for (const [c, l] of life) {
      if (l.how) continue;
      l.s = t / HZ;
      if (!c.alive) l.how = 'killed'; else if (c.move.grounded && off(c) < 0.3) l.how = 'out';
    }
  }
  for (const l of life.values()) result.push({ building: l.place.building, y: l.place.y, at: l.place.at, size: l.place.size, area: l.place.area, behind: l.place.behind, how: l.how ?? 'still in', s: Number(l.s.toFixed(2)) });
}
writeFileSync(out!, JSON.stringify(result));
console.log(`${out}: ${result.length} places`);
process.exit(0);
