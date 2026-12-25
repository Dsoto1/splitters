/**
 * PROTOTYPE, by hand (proto/inverter-cues): how many Gravity Inverters lie about at once where the game hands them out at
 * random: bots' matches with the weapon sets that have them (every life's grenade and every grenade pickup is dealt from
 * the set's own), on maps as they are. Once a second: how many lie, how many of them within 30 m of a living fighter.
 *
 *   packages/server/node_modules/.bin/tsx tools/proto/inverter-supply.ts <map,map> <seeds, 1,2> <minutes> [scifi,chaos,mixed] [bots, 11]
 */
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
type Any = any;
const [maps = 'iron_compound', seeds = '1,2', minutes = '8', sets = 'scifi,chaos,mixed', bots = '11'] = process.argv.slice(2);
const NEAR = 30;
const share = (h: number[], n: number) => h.map((k) => `${((100 * k) / Math.max(1, n)).toFixed(1)} %`);
for (const mapId of maps.split(',')) {
  const map = (loadMap(readFileSync(new URL(`../../maps/${mapId}.json`, import.meta.url), 'utf8')) as Any).map;
  for (const weaponSet of sets.split(',')) {
    // `lying`, `near`: how many of the seconds (of the fighters' seconds) had 0, 1, 2 … 8 or more.
    const all = { matches: 0, fighters: 0, minutes: 0, kills: 0, laid: 0, lifts: 0, popped: 0, lying: new Array(9).fill(0), near: new Array(9).fill(0), seconds: 0, looks: 0, most: 0, mostNear: 0, liftsAtOnce: 0, life: 0 };
    for (const seed of seeds.split(',').map(Number)) {
      const setup = normalizeSetup({ map: mapId, mode: 'core.tdm', bots: +bots, scoreAuto: true, timeAuto: true, weaponSet }, playableModes(map))!;
      const { rules, fill } = rulesFromSetup(setup, map);
      if (rules.weaponSet !== weaponSet) throw new Error(`the match plays ${rules.weaponSet}, not ${weaponSet}`);
      const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
      const dealer = new ProfileDealer();
      for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
      const born = new Map<number, number>(), until: number[] = [];
      let t = 0;
      for (; t < +minutes * 60 * TICK_RATE; t++) {
        for (const e of match.step() as Any[]) {
          if (e.e === 'kill') all.kills++;
          if (e.e !== 'float') continue;
          if (e.pop) { all.popped++; continue; }
          all.lifts++; until.push(t + 2 * TICK_RATE);
        }
        while (until.length && until[0]! <= t) until.shift();
        all.liftsAtOnce = Math.max(all.liftsAtOnce, until.length);
        const down = (match as Any).projectiles.filter((p: Any) => p.weapon === 'core.inverter' && p.armAt !== undefined);
        const here = new Set<number>(down.map((p: Any) => p.id));
        for (const id of here) if (!born.has(id)) { born.set(id, t); all.laid++; }
        for (const [id, at] of born) if (at >= 0 && !here.has(id)) { all.life += (t - at) / TICK_RATE; born.set(id, -1); }
        if (t % TICK_RATE === 0) {
          all.seconds++; all.most = Math.max(all.most, down.length); all.lying[Math.min(8, down.length)]++;
          for (const c of match.combatants() as Any[]) {
            if (!c.alive) continue;
            const n = down.filter((p: Any) => Math.hypot(p.pos.x - c.move.pos.x, p.pos.y - c.move.pos.y, p.pos.z - c.move.pos.z) <= NEAR).length;
            all.looks++; all.near[Math.min(8, n)]++; all.mostNear = Math.max(all.mostNear, n);
          }
        }
        if ((match as Any).phase === 'ended') break;
      }
      for (const at of born.values()) if (at >= 0) all.life += (t - at) / TICK_RATE;
      all.matches++; all.fighters = fill; all.minutes += t / TICK_RATE / 60;
      console.log(mapId, weaponSet, 'seed', seed, `${(t / TICK_RATE / 60).toFixed(1)} min`, JSON.stringify({ laid: all.laid, lifts: all.lifts, popped: all.popped, most: all.most, mostNear: all.mostNear }));
    }
    console.log('SUPPLY', mapId, weaponSet, JSON.stringify({ ...all, minutes: +all.minutes.toFixed(1), life: +(all.life / Math.max(1, all.laid)).toFixed(1), lying: share(all.lying, all.seconds), near: share(all.near, all.looks) }));
  }
}
