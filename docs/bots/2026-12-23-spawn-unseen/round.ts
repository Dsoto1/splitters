// The longest tick when everybody comes in at once (SPAWN-UNSEEN; own probe, not for a commit).
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, DEFAULT_RULES, ProfileDealer, initPhysics, loadMap } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { respawnEveryone } from '../../packages/shared/src/sim/modes/roundStart.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
const [id, mode, count] = [process.argv[2]!, process.argv[3] as 'core.deathmatch', Number(process.argv[4])];
const l = loadMap(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8'));
if (!l.ok) throw new Error('map');
const match = new Match(l.map, { ...DEFAULT_RULES[mode], scoreLimit: 0, timeLimitSeconds: 0 }, 1, { propMeshes: readPropMesh });
const m = match as any;
const deal = new ProfileDealer();
for (let i = 0; i < count; i++) match.addBot(`b${i}`, deal.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
for (let i = 0; i < 900; i++) match.step();
const host = { combatants: () => m.combatants(), respawn: (c: any) => m.spawn(c) } as any;
const all: number[] = [], begin: number[] = [], after: number[] = [], usual: number[] = []; let alive = 0;
const time = (f: () => void) => { const t = performance.now(); f(); return performance.now() - t; };
for (let k = 0; k < 60; k++) {
  const both = k % 2 ? begin : all;
  const t = time(() => (k % 2 ? m.startRound() : respawnEveryone(host)));
  if (k > 7) both.push(t);
  if (!(k % 2)) alive += m.combatants().filter((c: any) => c.alive).length;
  let worst = 0; for (let i = 0; i < 40; i++) worst = Math.max(worst, time(() => match.step()));
  if (k > 7) after.push(worst);
  for (let i = 0; i < 60; i++) { const u = time(() => match.step()); if (k > 7) usual.push(u); }
}
const q = (v: number[], p: number) => { v = [...v].sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.floor(p * v.length))]!.toFixed(1); };
const s = (n: string, v: number[]) => `${n} ${q(v, 0.5)} / ${q(v, 0.9)} / ${q(v, 1)}`;
console.log(`${process.env.ARM} ${id} ${mode} ${count} in ${alive / 30} | ms median/9 of 10/most: ${s('everybody at once', all)} | ${s('match begins', begin)} | ${s('worst of the next 40 ticks', after)} | ${s('usual tick', usual)}`);
process.exit(0);
