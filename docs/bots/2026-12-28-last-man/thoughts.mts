/**
 * The slowest single thought of a bot in Last Man Standing, alone on the machine:
 *   cd packages/server && LIFE=1 npx tsx ../../docs/bots/2026-12-28-last-man/thoughts.mts <players> <seconds> <seed> <times> <map>
 * The same match <times> times over (it goes the same way each time); each thought counts at its fastest, so a pause of
 * the machine or of the garbage collector doesn't count as a thought. LIFE=0: without the one-life rules.
 */
import { readFileSync } from 'node:fs';
const [players, secs, seed, times, id] = process.argv.slice(2);
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { BotBrain }: any = await import(`${root}packages/shared/src/bots/brain.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const map = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8')).map;
const best: number[] = [], at: string[] = [];
let k = 0, now = 0, same = true;
const think = BotBrain.prototype.think;
BotBrain.prototype.think = function (view: any, ...rest: any[]) {
  const t0 = performance.now();
  const r = think.call(this, view, ...rest);
  const ms = performance.now() - t0, key = `${now}:${view.self.slot}`;
  if (at[k] === undefined) [at[k], best[k]] = [key, ms];
  else if (at[k] !== key) same = false;
  else best[k] = Math.min(best[k]!, ms);
  k++;
  return r;
};
for (let t = 0; t < Number(times); t++) {
  const m: any = new Match(map, { ...rulesForMode(map, 'core.lastman'), scoreLimit: 0, timeLimitSeconds: 0 }, Number(seed), { propMeshes: readPropMesh });
  const dealer = new ProfileDealer();
  for (let i = 0; i < Number(players); i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  if (process.env.LIFE === '0') m.mode.lastLife = false;
  k = 0;
  for (now = 0; now < Number(secs) * TICK_RATE; now++) m.step();
}
const s = [...best].sort((a, b) => a - b), q = (p: number) => +s[Math.min(s.length - 1, Math.floor(s.length * p))]!.toFixed(3);
console.log(JSON.stringify({ map: id, life: process.env.LIFE ?? '1', seed: Number(seed), same, thoughts: s.length, middle: q(0.5), p99: q(0.99), p999: q(0.999), slowest: s.slice(-5).reverse().map((x) => +x.toFixed(2)), when: at[best.indexOf(s.at(-1)!)] }));
process.exit(0);
