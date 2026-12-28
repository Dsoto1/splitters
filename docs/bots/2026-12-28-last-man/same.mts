/** A mark of every other mode's match (places, looks, health, kills, tick for tick), to hold two revisions side by side: npx tsx same.mts [seconds] (from packages/server, as rounds.mts). */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, GAME_MODES, ProfileDealer, TICK_RATE, initPhysics, loadMap, playableModes, rulesForMode }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const secs = Number(process.argv[2] ?? 60);
// (Those after them for Breakthrough, Co-op and Discs, which the first ones don't offer: `node ... same.mts 60 rest`.)
const REST = ['iron_coast', 'test_breakthrough', 'blackout', 'dead_reel', 'm4_outpost', 'mercy_ward', 'primeval_park', 'erosion', 'grid_rings', 'sushi_belt_sumo'];
for (const id of process.argv[3] === 'rest' ? REST : ['crossroads', 'market_town', 'st_johns', 'sky_islands', 'citadel', 'sunken_kingdom', 'riot_junction']) {
  const map = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8')).map;
  for (const mode of GAME_MODES) {
    if (mode === 'core.lastman' || !(mode === 'core.horde' || playableModes(map).includes(mode))) continue;
    const rules = rulesForMode(map, mode);
    const m: any = new Match(map, rules, 7, { propMeshes: readPropMesh });
    const n = rules.teamSizes?.length ? rules.teamSizes.reduce((a, b) => a + b, 0) : 16;
    const dealer = new ProfileDealer();
    for (let i = 0; i < n; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
    const h = createHash('sha256');
    for (let t = 0; t < secs * TICK_RATE; t++) {
      h.update(JSON.stringify(m.step()));
      for (const c of m.combatants()) h.update(`${c.slot},${c.move.pos.x},${c.move.pos.y},${c.move.pos.z},${c.yaw},${c.health},${c.armor},${c.kills},${c.alive};`);
    }
    console.log(id, mode, n, h.digest('hex').slice(0, 16));
  }
}
process.exit(0);
