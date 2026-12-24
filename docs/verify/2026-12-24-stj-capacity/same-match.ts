// The same match on two copies, tick by tick: where every body is, its health, its rounds.
//   node --experimental-transform-types --no-warnings same-match.ts <a.json> <b.json> <mode> <seed> <bots> <ticks>
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
await s.initPhysics();
await M.initNavigation();
const [fa, fb, mode, seed, bots, ticks] = process.argv.slice(2) as string[];
const run = (f: string) => {
  const map = s.loadMap(readFileSync(f, 'utf8')).map;
  const reader = (x: string) => { try { return new Uint8Array(readFileSync(new URL(`../../../packages/client/public/${x}`, import.meta.url))); } catch { return null; } };
  const m = new M.Match(map, { ...s.rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0, ...(mode === 'core.deathmatch' ? {} : { teamSizes: [Number(bots) / 2, Number(bots) / 2] }) }, Number(seed), { propMeshes: reader });
  for (let i = 0; i < Number(bots); i++) m.addBot(`Bot ${i}`, s.CORE_BOT_PROFILES?.[i % 4] ?? M.CORE_BOT_PROFILES[i % 4]);
  return m;
};
const list = (m: any) => m.combatants();
const state = (m: any) => list(m).map((c: any) => [c.move.pos.x, c.move.pos.y, c.move.pos.z, c.move.velY, c.health, c.alive, c.kills ?? c.score]);
const [a, b] = [run(fa!), run(fb!)];
let first = -1, moved = 0;
const start = JSON.stringify(state(a));
for (let t = 0; t < Number(ticks); t++) {
  a.step(); b.step();
  if (JSON.stringify(state(a)) !== JSON.stringify(state(b))) { first = t; break; }
}
const end = state(a);
JSON.parse(start).forEach((q: number[], i: number) => { if (end[i] && Math.hypot(end[i][0] - q[0]!, end[i][2] - q[2]!) > 1) moved++; });
console.log(`${mode}, seed ${seed}, ${end.length} bots, ${ticks} ticks: ${first < 0 ? 'the same in every tick' : `they part at tick ${first}`}; ${moved} of ${end.length} have gone over 1 m; ${end.reduce((n: number, c: any) => n + (c[6] ?? 0), 0)} kills; ${createHash('sha256').update(JSON.stringify(end)).digest('hex').slice(0, 8)}`);
process.exit(end.length && moved ? 0 : 1);
