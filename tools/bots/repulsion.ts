/**
 * Bots with the Repulsion Cannon, measured (docs/BOTS.md, "The Repulsion Cannon"): a bot team deathmatch on a map
 * whose weapon pickups (shotgun, SMG, plasma, rockets, railgun) are swapped, in memory only, for the Repulsion Cannon's
 * pickup (no map places it). Per seed: Repulsion pickups taken, blasts, who they threw (enemies, teammates), throws
 * that killed within 4 s (out of the world, or otherwise) against plain hits, and wails heard and run from.
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/repulsion.ts [map id, default void_yard] [--seeds=1,2,3,4] [--cap=minutes]
 *
 * Reads the match from outside (wraps its blast, throw and fall-out steps), so the same file measures a branch
 * without the bots' Repulsion work for a before and after.
 */
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';

await Promise.all([initPhysics(), initNavigation()]);
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const opt = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const seeds = opt('seeds', '1,2,3,4').split(',').map(Number);
const capMin = Number(opt('cap', '8'));
const mapId = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'void_yard';
const doc = JSON.parse(readFileSync(new URL(`../../maps/${mapId}.json`, import.meta.url), 'utf8'));
for (const e of doc.entities) if (e.kind === 'pickup' && /^core\.weapon_(shotgun|smg|plasma|rockets|railgun)$/.test(e.item)) {
    // As placed, not rolled (random pickups would roll another weapon of the category).
    delete e.random;
    Object.assign(e, { item: 'core.weapon_repulsion', keepFixed: true });
  }
// No weapon set (Void Yard's is sci-fi): a set swaps out every weapon outside it, the Repulsion Cannon too.
delete doc.weaponSet;
const loaded = loadMap(JSON.stringify(doc)) as Any;
if (!loaded.ok) throw new Error(JSON.stringify(loaded.issues).slice(0, 600));
const map = loaded.map;

for (const seed of seeds) {
  const setup = normalizeSetup({ map: mapId, mode: 'core.tdm', bots: 7, scoreAuto: true, timeAuto: true }, playableModes(map))!;
  const { rules, fill } = rulesFromSetup(setup, map);
  const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
  const dealer = new ProfileDealer(seed);
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const m = match as Any;
  const s = { pickups: 0, blasts: 0, enemiesThrown: 0, matesThrown: 0, shoveKills: 0, shoveFallOuts: 0, plainHits: 0, fallOuts: 0 };
  // Who threw whom, and when (a death within 4 s of a throw is the throw's).
  let blaster: Any = null;
  const thrown = new Map<number, { by: number; tick: number }>();
  const coneBlast = m.coneBlast.bind(m);
  m.coneBlast = (shooter: Any, ...rest: Any[]) => {
    blaster = shooter;
    s.blasts++;
    coneBlast(shooter, ...rest);
    blaster = null;
  };
  const throwBy = m.throwBy.bind(m);
  m.throwBy = (c: Any, v: Any) => {
    if (blaster && c !== blaster) {
      if (c.faction && c.faction === blaster.faction) s.matesThrown++;
      else {
        s.enemiesThrown++;
        thrown.set(c.slot, { by: blaster.slot, tick: m.tick });
      }
    }
    throwBy(c, v);
  };
  const fallKill = m.fallKill.bind(m);
  m.fallKill = (c: Any) => {
    s.fallOuts++;
    const t = thrown.get(c.slot);
    if (t && m.tick - t.tick < TICK_RATE * 4) {
      s.shoveFallOuts++;
      s.shoveKills++;
      thrown.delete(c.slot);
    }
    fallKill(c);
  };
  const items = new Map<string, number>();
  for (let t = 0; t < capMin * 60 * TICK_RATE; t++) {
    for (const e of match.step() as Any[]) {
      if (e.e === 'pickup' && e.item === 'core.weapon_repulsion') s.pickups++;
      if (e.e === 'pickup' && process.argv.includes('--items')) items.set(e.item, (items.get(e.item) ?? 0) + 1);
      if (e.e === 'kill' || e.e === 'death') {
        const victim = e.v ?? e.victim ?? e.t;
        const th = thrown.get(victim);
        if (th && m.tick - th.tick < TICK_RATE * 4) {
          s.shoveKills++;
          thrown.delete(victim);
        }
      }
    }
    for (const [slot, th] of thrown) if (m.tick - th.tick >= TICK_RATE * 4) {
      s.plainHits++;
      thrown.delete(slot);
    }
    if (m.phase === 'ended') break;
  }
  let wailsDodged = 0;
  let shovesSeen = 0;
  for (const c of match.combatants()) if (c.bot) {
    wailsDodged += (c.bot as Any).wailsDodged ?? 0;
    shovesSeen += (c.bot as Any).shovesSeen ?? 0;
  }
  console.log(JSON.stringify({ map: mapId, seed, ...s, wailsDodged, shovesSeen, ...(items.size ? { items: Object.fromEntries(items) } : {}) }));
  if (process.argv.includes('--items')) console.log(JSON.stringify(m.pickups?.map?.((p: Any) => [p.id, p.item?.id, p.pool ? 'rolls' : 'fixed']) ?? []));
}
