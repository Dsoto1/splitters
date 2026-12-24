// What a copy costs the match itself: the time of a tick, bots, bodies, rounds and all, as the server or the page's worker pays it.
//   node --experimental-transform-types --no-warnings ticks.ts <a.json> <b.json> [seeds, 1,2,3] [seconds each, 40] [bots, 32]
// The same seeds on both copies, two matches side by side in one process and in turns of 15 ticks, the first five seconds left out: what
// disturbs this machine disturbs both. The matches don't stay the same (other ways, other fights), so look at the spread over the seeds.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
const { readPropMesh }: any = await import('../../../packages/server/src/propMeshes.ts');
const [a, b, seeds = '1,2,3', seconds = '40', bots = '32'] = process.argv.slice(2) as string[];
await Promise.all([s.initPhysics(), M.initNavigation()]);
const files = [a!, b!];
const maps = files.map((f) => s.loadMap(readFileSync(f, 'utf8')).map);
const all: number[][] = [[], []];
const at = (v: number[], p: number) => v[Math.min(v.length - 1, Math.floor(v.length * p))]!;
const say = (v: number[]) => { const o = [...v].sort((x, y) => x - y); return `mean ${(v.reduce((x, y) => x + y, 0) / v.length).toFixed(2)}, half under ${at(o, 0.5).toFixed(2)}, 95 % ${at(o, 0.95).toFixed(2)}, 99 % ${at(o, 0.99).toFixed(2)}, most ${o.at(-1)!.toFixed(1)}`; };
for (const seed of seeds.split(',').map(Number)) {
  const ms: number[][] = [[], []];
  const matches = maps.map((map) => {
    const rules = { ...s.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 };
    if (rules.teamSizes?.length === 2) rules.teamSizes = [Number(bots) / 2, Number(bots) / 2];
    const m = new M.Match(map, rules, seed, { propMeshes: readPropMesh });
    const dealer = new s.ProfileDealer();
    for (let i = 0; i < Number(bots); i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), s.BOT_DIFFICULTIES.normal, true);
    return m;
  });
  const ticks = Number(seconds) * s.TICK_RATE, warm = 5 * s.TICK_RATE;
  for (let t = 0; t < ticks; t += 15) for (const i of (t / 15) % 2 ? [1, 0] : [0, 1]) for (let k = 0; k < 15; k++) { const t0 = performance.now(); matches[i].step(); if (t >= warm) ms[i]!.push(performance.now() - t0); }
  for (const i of [0, 1]) { console.log(`seed ${seed}, ${basename(files[i]!)}: ${say(ms[i]!)}`); all[i]!.push(...ms[i]!); }
}
for (const i of [0, 1]) console.log(`${basename(files[i]!)}, ${all[i]!.length} ticks of ${bots} bots, ms: ${say(all[i]!)}`);
process.exit(0);
