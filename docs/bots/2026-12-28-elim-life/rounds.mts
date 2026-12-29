/**
 * Elimination's rounds with bots only, with and without the one-life rules (LIFE=0):
 *   cd packages/server && LIFE=1 npx tsx ../../docs/bots/2026-12-28-elim-life/rounds.mts <players> <rounds> <seed,seed> <out.jsonl> <map>
 * One line a round: its length, how it ended, which side won (0 or 1 in the match's order, -1 nobody) and how many stood.
 */
import { appendFileSync, readFileSync } from 'node:fs';
const [players, want, seeds, out, id] = process.argv.slice(2);
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const map = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8')).map;
const n = Number(players), life = process.env.LIFE ?? '1';
for (const seed of seeds!.split(',').map(Number)) {
  const m: any = new Match(map, { ...rulesForMode(map, 'core.elim'), scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh });
  const dealer = new ProfileDealer();
  for (let i = 0; i < n; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  if (life === '0') m.mode.lastLife = false;
  const teams = m.mode.host.teams.map((t: any) => t.id);
  let from = m.tick, done = 0, ms = 0, ticks = 0, at60: number[] | null = null;
  while (done < Number(want)) {
    const t0 = performance.now();
    const events = m.step();
    ms += performance.now() - t0;
    ticks++;
    if (!at60 && m.tick - from >= 60 * TICK_RATE) at60 = m.mode.alive();
    for (const e of events) {
      if (e.e !== 'elim') continue;
      if (e.a === 'win') {
        done++;
        appendFileSync(out!, `${JSON.stringify({ map: id, players: n, seed, round: e.round, life, secs: +((m.tick - from) / TICK_RATE).toFixed(1), why: e.why ?? (e.team === null ? 'both' : 'last'), won: e.team === null ? -1 : teams.indexOf(e.team), left: m.mode.alive(), at60, ms: +(ms / ticks).toFixed(3) })}\n`);
      } else [from, ms, ticks, at60] = [m.tick, 0, 0, null];
    }
  }
}
process.exit(0);
