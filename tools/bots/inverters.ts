/**
 * Bots with the Gravity Inverter, measured (docs/BOTS.md, "Mines"): a team deathmatch of bots on a map whose throwable
 * pickups (grenades, mines, sandbags) and one weapon pickup are swapped, in memory only, for the Gravity Inverter pickup
 * (no map places it). Per seed: Inverters picked up and laid, who they lifted (enemies, teammates, the one who laid it),
 * and how many were shot. Without --place, the map as it is.
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/inverters.ts [map id, default iron_compound] --place [--seeds=1,2,3,4] [--cap=minutes]
 */
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
type Any = any;
const place = process.argv.includes('--place');
const seeds = (process.argv.find((a) => a.startsWith('--seeds='))?.slice(8) ?? '1,2,3,4').split(',').map(Number);
const capMin = Number(process.argv.find((a) => a.startsWith('--cap='))?.slice(6) ?? 8);
const mapId = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'iron_compound';
const doc = JSON.parse(readFileSync(new URL(`../../maps/${mapId}.json`, import.meta.url), 'utf8'));
if (place) {
  const pickups = doc.entities.filter((e: Any) => e.kind === 'pickup');
  const swap = pickups.filter((e: Any) => ['core.grenades', 'core.mines', 'core.sandbags', 'core.armor_small'].includes(e.item));
  const gun = pickups.find((e: Any) => /^core\.weapon_/.test(e.item) && !swap.includes(e));
  for (const e of [...swap, ...(gun ? [gun] : [])]) e.item = 'core.inverter_mines';
}
const map = (loadMap(JSON.stringify(doc)) as Any).map;
for (const seed of seeds) {
  const setup = normalizeSetup({ map: mapId, mode: 'core.tdm', bots: 7, scoreAuto: true, timeAuto: true }, playableModes(map))!;
  const { rules, fill } = rulesFromSetup(setup, map);
  const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
  const dealer = new ProfileDealer(seed);
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const s: Any = { pickups: 0, inverterThrows: 0, floatsEnemy: 0, floatsAlly: 0, floatsSelf: 0, pops: 0, kills: 0, proxThrows: 0, ends: '' };
  const side = (slot: number) => match.combatants().find((c) => c.slot === slot)?.faction;
  const seenProj = new Set<number>();
  for (let t = 0; t < capMin * 60 * TICK_RATE; t++) {
    const ev = match.step() as Any[];
    for (const e of ev) {
      if (e.e === 'pickup' && e.item === 'core.inverter_mines') s.pickups++;
      if (e.e === 'kill') s.kills++;
      if (e.e === 'float') {
        if (e.pop) { s.pops++; continue; }
        for (const v of e.t ?? []) {
          if (v === e.s) s.floatsSelf++; else if (side(v) === side(e.s)) s.floatsAlly++; else { s.floatsEnemy++; continue; }
          const c: Any = match.combatants().find((x) => x.slot === v);
          const b: Any = c?.bot;
          // A teammate's lift: what it was doing.
          s.detail = s.detail ?? [];
          s.detail.push({ t: Math.round(t / TICK_RATE), v, by: e.s, doing: b?.doing, hasTarget: !!b?.target, vel: c && Math.round(Math.hypot(c.move.vel?.x ?? 0, c.move.vel?.z ?? 0) * 10) / 10 });
        }
      }
      if (e.e === 'matchEnd' || e.e === 'end') s.ends = 'ended';
    }
    for (const p of (match as Any).projectiles) if (!seenProj.has(p.id)) { seenProj.add(p.id); if (p.spec?.float) s.inverterThrows++; else if (p.spec?.mine) s.proxThrows++; }
    if ((match as Any).phase === 'ended') { s.ends = `ended ${Math.round(t / TICK_RATE)} s`; break; }
  }
  let laid = 0, popped = 0;
  for (const c of match.combatants()) if (c.bot) { laid += (c.bot as Any).invertersLaid ?? 0; popped += (c.bot as Any).minesPopped ?? 0; }
  console.log(JSON.stringify({ seed, place, ...s, botLaid: laid, botPopped: popped }));
}
