// BOT-UPSTAIRS (own probe): bot time on places no route leads home from, in whole matches, and time spent on a crossing (escape) there.
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, DEFAULT_RULES, ProfileDealer, TICK_RATE, initPhysics, loadMap } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
const [id, seeds] = [process.argv[2]!, process.argv[3]!.split(',').map(Number)];
const l = loadMap(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8'));
if (!l.ok) throw new Error(id);
for (const mode of ['core.tdm', 'core.deathmatch'] as const) for (const seed of seeds) {
  const m = new Match(l.map, { ...DEFAULT_RULES[mode], scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh }) as any;
  const deal = new ProfileDealer();
  for (let i = 0; i < 16; i++) m.addBot(`b${i}`, deal.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  let all = 0, cut = 0, esc = 0; const at: Record<string, number> = {}; const stays: number[] = []; const run = new Map<number, number>();
  for (let t = 0; t < 480 * TICK_RATE; t++) {
    m.step();
    if (t % 15) continue;
    for (const c of m.combatants()) {
      const p = c.move.pos, on = c.alive && c.move.grounded && m.nav.stranded(p, true) && !m.inPlay(p, true);
      if (c.alive) all++;
      if (on) { cut++; if (c.bot?.escape) esc++; const k = [p.x, p.y, p.z].map((v) => Math.round(v / 2) * 2).join(','); at[k] = (at[k] ?? 0) + 1; run.set(c.slot, (run.get(c.slot) ?? 0) + 1); }
      else if (run.has(c.slot) && (!c.alive || c.move.grounded)) { stays.push(run.get(c.slot)! / 4); run.delete(c.slot); }
    }
  }
  stays.push(...[...run.values()].map((v) => v / 4)); stays.sort((a, b) => b - a);
  console.log(JSON.stringify({ id, mode, seed, share: +(100 * cut / all).toFixed(3), cutSeconds: cut / 4, escSeconds: esc / 4, stays: stays.length, longest: stays.slice(0, 5), at: Object.entries(at).sort((a, b) => b[1] - a[1]).slice(0, 4) }));
  m.destroy();
}
process.exit(0);
