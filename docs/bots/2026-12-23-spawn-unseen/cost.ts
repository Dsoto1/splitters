// What the spawn choice costs when many fall at once (SPAWN-UNSEEN; own probe, not for a commit).
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, DEFAULT_RULES, ProfileDealer, initPhysics, loadMap } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { SPAWN_PROBE } from '../../packages/shared/src/sim/spawns.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
const [id, mode, count] = [process.argv[2]!, process.argv[3] as 'core.deathmatch', Number(process.argv[4])];
const l = loadMap(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8'));
if (!l.ok) throw new Error('map');
const match = new Match(l.map, { ...DEFAULT_RULES[mode], scoreLimit: 0, timeLimitSeconds: 0 }, 1, { propMeshes: readPropMesh });
const m = match as any;
const deal = new ProfileDealer();
for (let i = 0; i < count; i++) match.addBot(`b${i}`, deal.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
for (let i = 0; i < 1200; i++) match.step();
SPAWN_PROBE.count = true;
const one: number[][] = [], tick: number[][] = [];
for (let k = 0; k < 40; k++) {
  const all = m.combatants().filter((c: any) => c.alive);
  for (const c of all.slice(0, Math.floor(all.length / 2))) m.kill(c, null, 'core.knife');
  for (let i = 0; i < 30; i++) match.step();
  for (const c of m.combatants()) if (!c.alive) c.respawnTick = m.tick + 2;
  SPAWN_PROBE.picks = [];
  for (let i = 0; i < 4; i++) match.step();
  const by = new Map<number, number[]>();
  for (const p of SPAWN_PROBE.picks) { one.push(p); const t = by.get(p[0]!) ?? [0, 0, 0]; t[0]! += 1; t[1]! += p[2]!; t[2]! += p[3]!; by.set(p[0]!, t); }
  const top = [...by.values()].sort((a, b) => b[0]! - a[0]!)[0];
  if (top) tick.push(top);
  for (let i = 0; i < 90; i++) match.step();
}
const q = (v: number[], p: number) => { v = [...v].sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.floor(p * v.length))]!; };
const r = (v: number) => Math.round(v * 1000) / 1000;
console.log(`COST ${process.env.SPAWN_LOOK ?? 'on'} ${id} ${mode} ${count}: ${one.length} starts of ${q(one.map((p) => p[1]!), 0.5)} points; a start: rays median ${q(one.map((p) => p[2]!), 0.5)}, 95th ${q(one.map((p) => p[2]!), 0.95)}, most ${q(one.map((p) => p[2]!), 1)}; looked at median ${q(one.map((p) => p[4]!), 0.5)}, most ${q(one.map((p) => p[4]!), 1)}; ms median ${r(q(one.map((p) => p[3]!), 0.5))}, 95th ${r(q(one.map((p) => p[3]!), 0.95))}, most ${r(q(one.map((p) => p[3]!), 1))} | a tick: starts median ${q(tick.map((t) => t[0]!), 0.5)}, rays median ${q(tick.map((t) => t[1]!), 0.5)}, most ${q(tick.map((t) => t[1]!), 1)}; ms median ${r(q(tick.map((t) => t[2]!), 0.5))}, most ${r(q(tick.map((t) => t[2]!), 1))}`);
process.exit(0);
