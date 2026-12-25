/**
 * PROTOTYPE, by hand (proto/inverter-cues): bots' matches with the Gravity Inverter's three triggers, the same seeds and
 * the same map each (its throwable pickups and one gun swapped for Inverters in memory, as tools/bots/inverters.ts --place).
 *
 *   packages/server/node_modules/.bin/tsx tools/proto/inverter-play.ts <map> <seeds, 1,2,3> <minutes> [today,circle,square]
 */
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup, setInverterTrial } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
type Any = any;
const [mapId = 'iron_compound', seedList = '1,2,3', minutes = '8', triggers = 'today,circle,square'] = process.argv.slice(2);
const doc = JSON.parse(readFileSync(new URL(`../../maps/${mapId}.json`, import.meta.url), 'utf8'));
const pickups = doc.entities.filter((e: Any) => e.kind === 'pickup');
const swap = pickups.filter((e: Any) => ['core.grenades', 'core.mines', 'core.sandbags', 'core.armor_small'].includes(e.item));
const gun = pickups.find((e: Any) => /^core\.weapon_/.test(e.item) && !swap.includes(e));
for (const e of [...swap, ...(gun ? [gun] : [])]) e.item = 'core.inverter_mines';
const map = (loadMap(JSON.stringify(doc)) as Any).map;
for (const trigger of triggers.split(',')) {
  setInverterTrial(`cue,${trigger}`);
  const all: Any = { matches: 0, laid: 0, lifts: 0, most: 0, enemies: 0, mates: 0, selves: 0, walled: 0, wall: 0, uneven: 0, shot: 0, atOnce: [0, 0, 0, 0, 0], killedFloating: 0, kills: 0, waitSeconds: 0, longestWait: 0, minutes: 0 };
  for (const seed of seedList.split(',').map(Number)) {
    const setup = normalizeSetup({ map: mapId, mode: 'core.tdm', bots: 11, scoreAuto: true, timeAuto: true }, playableModes(map))!;
    const { rules, fill } = rulesFromSetup(setup, map);
    const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
    const dealer = new ProfileDealer();
    for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
    const side = (slot: number) => match.combatants().find((c) => c.slot === slot)?.faction;
    const until: number[] = [], waits = new Map<number, number>();
    const m: Any = { laid: 0, lifts: 0, enemies: 0, mates: 0, selves: 0, walled: 0, wall: 0, uneven: 0, shot: 0, kills: 0, killedFloating: 0, wait: 0 };
    let floating = new Set<number>(), t = 0;
    for (; t < +minutes * 60 * TICK_RATE; t++) {
      for (const e of match.step() as Any[]) {
        if (e.e === 'kill') { m.kills++; if (floating.has(e.victim)) m.killedFloating++; }
        if (e.e !== 'float') continue;
        if (e.pop) { m.shot++; continue; }
        m.lifts++; until.push(t + 2 * TICK_RATE); all.most = Math.max(all.most, (e.t ?? []).length);
        for (const v of e.t ?? []) {
          v === e.s ? m.selves++ : side(v) === side(e.s) ? m.mates++ : m.enemies++;
          // A wall between the device and whoever it lifts (at shin height, where the cue is), and feet over half a metre above or below it.
          const feet = match.combatants().find((c) => c.slot === v)!.move.pos, [x, y, z] = e.p, d = [feet.x - x, feet.y - y, feet.z - z], l = Math.hypot(...(d as [number, number, number]));
          if (l > 0.3 && (match as Any).physics.raycastWorld({ x, y: y + 0.4, z }, { x: d[0]! / l, y: d[1]! / l, z: d[2]! / l }, l - 0.1) !== null) {
            m.walled++;
            // (Shut at head height too: a wall, not a crate or a ledge.)
            const high = (match as Any).physics.raycastWorld({ x, y: y + 1.5, z }, { x: d[0]! / l, y: d[1]! / l, z: d[2]! / l }, l - 0.1) !== null;
            if (high) m.wall++;
            console.log('  BETWEEN', trigger, 'seed', seed, high ? 'a wall' : 'something low', JSON.stringify({ at: [x, y, z].map((v: number) => +v.toFixed(2)), feet: [feet.x, feet.y, feet.z].map((v) => +v.toFixed(2)) }));
          }
          if (Math.abs(d[1]!) > 0.5) m.uneven++;
        }
      }
      while (until.length && until[0]! <= t) until.shift();
      all.atOnce[Math.min(4, until.length)]++;
      floating = new Set(match.combatants().filter((c: Any) => c.float).map((c) => c.slot));
      for (const c of match.combatants() as Any[]) {
        const w = c.alive && c.bot && c.bot.blockedSince >= 0 ? (waits.get(c.slot) ?? 0) + 1 : 0;
        if (w) { m.wait++; all.longestWait = Math.max(all.longestWait, w / TICK_RATE); }
        waits.set(c.slot, w);
      }
      if ((match as Any).phase === 'ended') break;
    }
    for (const c of match.combatants() as Any[]) if (c.bot) m.laid += c.bot.invertersLaid ?? 0;
    all.matches++; all.minutes += t / TICK_RATE / 60; all.waitSeconds += m.wait / TICK_RATE;
    for (const k of ['laid', 'lifts', 'enemies', 'mates', 'selves', 'walled', 'wall', 'uneven', 'shot', 'kills', 'killedFloating']) all[k] += m[k];
    console.log(trigger, 'seed', seed, `${(t / TICK_RATE / 60).toFixed(1)} min`, JSON.stringify(m));
  }
  const total = all.atOnce.reduce((a: number, b: number) => a + b, 0);
  console.log('SUM', mapId, trigger, JSON.stringify({ ...all, atOnce: all.atOnce.map((n: number) => `${((100 * n) / total).toFixed(2)} %`), minutes: +all.minutes.toFixed(1), waitSeconds: +all.waitSeconds.toFixed(1), longestWait: +all.longestWait.toFixed(1) }));
}
