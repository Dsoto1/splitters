// PICKUP-VARIETY, which guns each side can reach first at the opening: node <this> <worktree> <seeds> <maps.json with id,set>? Route lengths from each side's own starts to every weapon spot, then the guns those spots open with.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const [, , W, nSeeds, outFile] = process.argv;
const I = (await import(`${W}/packages/shared/src/index.ts`)) as any;
const { Match, initNavigation } = await import(`${W}/packages/shared/src/match.ts`);
await I.initPhysics();
await initNavigation();
const rows: any[] = [];
for (const f of readdirSync(`${W}/maps`).filter((f) => f.endsWith('.json') && !f.startsWith('test_')).sort()) {
  const map = (I.loadMap(readFileSync(`${W}/maps/${f}`, 'utf8')) as any).map;
  const set = map.weaponSet;
  if (!set || set === 'standard') continue;
  let way: number[][] | null = null;
  const row: any = { map: f.slice(0, -5), seeds: [] };
  for (let seed = 1; seed <= +nSeeds!; seed++) {
    const m = new Match(map, { ...I.DEFAULT_TDM_RULES, weaponSet: set }, seed) as any;
    const P = m.pickups.filter((p: any) => p.pool && p.pool[0].effect.kind === 'weapon');
    if (P.length < 2) { m.destroy(); break; }
    if (!way) {
      const team = (s: any) => s.faction ?? s.team;
      const sides = [...new Set(m.spawnPoints.map(team).filter(Boolean))].slice(0, 2);
      if (sides.length < 2) { m.destroy(); break; }
      way = P.map((p: any) => sides.map((q) => {
        const near = m.spawnPoints.filter((s: any) => team(s) === q).map((s: any) => ({ s, d: Math.hypot(s.pos.x - p.pos.x, s.pos.z - p.pos.z) })).sort((a: any, b: any) => a.d - b.d).slice(0, 5);
        let best = Infinity;
        for (const { s } of near) {
          const r = m.nav.findPath(s.pos, p.pos);
          if (!r) continue;
          let len = 0;
          for (let i = 1; i < r.length; i++) len += Math.hypot(r[i].x - r[i - 1].x, r[i].y - r[i - 1].y, r[i].z - r[i - 1].z);
          best = Math.min(best, len);
        }
        return best;
      }));
      row.way = way!.map((w) => w.map((v) => (Number.isFinite(v) ? +v.toFixed(1) : null)));
    }
    row.seeds.push(P.map((p: any) => p.item.effect.weapon));
    m.destroy();
  }
  if (row.seeds.length) rows.push(row);
}
writeFileSync(outFile!, JSON.stringify(rows));
console.log(rows.length, 'maps');
