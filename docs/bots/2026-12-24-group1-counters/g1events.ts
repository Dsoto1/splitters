/** The raw events of tools/bots/group1.ts's matches, one JSON line each, for a count by other code. */
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
const [,, id, seeds, cap] = process.argv; const map = (loadMap(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8')) as any).map;
for (const seed of seeds!.split(',').map(Number)) {
  const { rules, fill } = rulesFromSetup(normalizeSetup({ map: id, mode: 'core.tdm', bots: 7, scoreAuto: true, timeAuto: true } as any, playableModes(map))!, map);
  const m = new Match(map, { ...rules, mixPickups: true, weaponSet: 'standard' } as any, seed, { propMeshes: readPropMesh } as any); const d = new ProfileDealer();
  for (let i = 0; i < fill; i++) m.addBot(`bot${i}`, d.deal((m as any).nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  for (let t = 0; t < +cap! * 60 * TICK_RATE; t++) { for (const e of m.step() as any[]) if (['shot', 'impact', 'land', 'wave', 'kill', 'pickup'].includes(e.e)) console.log(JSON.stringify({ seed, t, ...e })); if ((m as any).phase === 'ended') break; }
}
