/**
 * Lengths of rounds in Last Man Standing with bots only:
 *   cd packages/server && npx tsx ../../docs/bots/2026-12-28-last-man/rounds.mts <players> <rounds> <seed,seed> <out.jsonl> <map> [map …]
 * One line a round: its length, how it ended, how many stood every 15 s, and how long the last two took. With CLOCK=<seconds> the
 * round's clock is that long (rounds that would have been longer show how long they really take). SET=<weapon set> plays that set.
 */
import { appendFileSync, readFileSync } from 'node:fs';
const [players, want, seeds, out, ...maps] = process.argv.slice(2);
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, GAME_MODES, ProfileDealer, TICK_RATE, initPhysics, loadMap, playableModes, rulesForMode }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
for (const id of maps) for (const seed of seeds!.split(',').map(Number)) {
  const map = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8')).map;
  const rules = { ...rulesForMode(map, 'core.lastman'), scoreLimit: 0, timeLimitSeconds: 0, ...(process.env.SET ? { weaponSet: process.env.SET } : {}) };
  const m: any = new Match(map, rules, seed, { propMeshes: readPropMesh });
  const n = Number(players);
  const dealer = new ProfileDealer();
  for (let i = 0; i < n; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  if (process.env.LIFE === '0') m.mode.lastLife = false;
  if (process.env.CLOCK) m.mode.roundSeconds = () => Number(process.env.CLOCK);
  let from = 0, two = -1, stood: number[] = [], done = 0, ms = 0, ticks = 0;
  while (done < Number(want)) {
    const t0 = performance.now();
    const events = m.step();
    ms += performance.now() - t0;
    ticks++;
    const left = m.mode.snapshot().lm[2];
    const s = (m.tick - from) / TICK_RATE;
    if (left > 0 && s >= stood.length * 15) stood.push(left);
    if (two < 0 && left <= 2) two = s;
    for (const e of events) {
      if (e.e !== 'last') continue;
      if (e.a === 'win') {
        done++;
        const w = e.s === null ? null : m.combatants().find((c: any) => c.slot === e.s);
        appendFileSync(out!, `${JSON.stringify({ map: id, players: n, seed, round: e.round, secs: +s.toFixed(1), why: e.why ?? (e.s === null ? 'both' : 'last'), won: e.s !== null, left, two: two < 0 ? null : +(s - two).toFixed(1), stood, by: w?.bot?.profile?.id ?? null, ms: +(ms / ticks).toFixed(3) })}\n`);
      } else [from, two, stood, ms, ticks] = [m.tick, -1, [], 0, 0];
    }
  }
}
process.exit(0);
