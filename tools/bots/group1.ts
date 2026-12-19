/**
 * Bots with the group 1 weapons in random spawns (HANDOFF, "group-1 weapons join random spawns"): a team deathmatch of
 * bots with the host's mix-up on (Standard set), so a map's placed special pickups roll among the specials, the
 * Stormvolt, Hyper Lumen and Repulsion Cannon included. Per seed and weapon: pickups bots took, shots they fired and
 * kills (and hits, and a charge gun's summed charge at release); and every special's kills, for comparison.
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/group1.ts [map id, default cinder_foundry] [--seeds=1,2,3,4] [--cap=minutes] [--set=standard]
 */
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, CORE_WEAPONS, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const opt = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const seeds = opt('seeds', '1,2,3,4').split(',').map(Number);
const capMin = Number(opt('cap', '8'));
const weaponSet = opt('set', 'standard');
const mapId = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'cinder_foundry';
const map = (loadMap(readFileSync(new URL(`../../maps/${mapId}.json`, import.meta.url), 'utf8')) as Any).map;
const GROUP1 = ['core.stormvolt', 'core.lumen', 'core.repulsion'];
const special = (w: string) => CORE_WEAPONS[w]?.category === 'special';
for (const seed of seeds) {
  const setup = normalizeSetup({ map: mapId, mode: 'core.tdm', bots: 7, scoreAuto: true, timeAuto: true }, playableModes(map))!;
  const { rules, fill } = rulesFromSetup(setup, map);
  const match = new Match(map, { ...rules, mixPickups: true, weaponSet }, seed, { propMeshes: readPropMesh });
  const dealer = new ProfileDealer();
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const per: Record<string, { lay: number; took: number; shots: number; kills: number; hits?: number; charge?: number }> = {};
  const row = (w: string) => (per[w] ??= { lay: 0, took: 0, shots: 0, kills: 0 });
  let kills = 0;
  const lying = new Map<string, string>();
  for (let t = 0; t < capMin * 60 * TICK_RATE; t++) {
    const ev = match.step() as Any[];
    for (const p of (match as Any).pickups as Any[]) {
      const w = p.item?.effect?.kind === 'weapon' ? p.item.effect.weapon : null;
      if (w && special(w) && lying.get(p.id) !== w) { lying.set(p.id, w); row(w).lay++; }
    }
    for (const e of ev) {
      if (e.e === 'pickup') { const w = /^core\.weapon_(.+)$/.exec(e.item)?.[1]; if (w && special(`core.${w}`)) row(`core.${w}`).took++; }
      if (e.e === 'shot' && special(e.w)) {
        const r = row(e.w);
        r.shots++;
        // Shots that struck someone, and (a charge gun) the charge it was let go at: QA48 P2's measure.
        if ((e.hit ?? []).some((h: unknown) => typeof h === 'number')) r.hits = (r.hits ?? 0) + 1;
        if (e.c !== undefined) r.charge = Math.round(((r.charge ?? 0) + e.c) * 100) / 100;
      }
      if (e.e === 'kill' && e.killer !== null && e.killer !== e.victim) { kills++; if (special(e.weapon)) row(e.weapon).kills++; }
    }
    if ((match as Any).phase === 'ended') break;
  }
  const g = Object.fromEntries(GROUP1.map((w) => [w.slice(5), per[w] ?? { lay: 0, took: 0, shots: 0, kills: 0 }]));
  const others = Object.entries(per).filter(([w]) => !GROUP1.includes(w)).map(([w, r]) => `${w.slice(5)} ${r.took}/${r.shots}/${r.kills}`).join(', ');
  console.log(JSON.stringify({ seed, map: mapId, set: weaponSet, kills, group1: g }), '| other specials took/shots/kills:', others);
}
