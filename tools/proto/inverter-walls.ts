/**
 * PROTOTYPE, by hand (proto/inverter-cues): how far each of the Gravity Inverter's three triggers reaches through walls
 * (it asks only for the distance, today's too). Where bots lay them in matches with today's trigger, the same places for
 * all three: how much of the floor someone can stand on within the trigger lies behind a wall as seen from the device
 * (something solid between at shin and at head height; `low`: at shin height only, a crate, a ledge, a parapet).
 *
 *   packages/server/node_modules/.bin/tsx tools/proto/inverter-walls.ts <map,map> <seeds, 1,2> <minutes>
 */
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, onReach, playableModes, rulesFromSetup } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
type Any = any;
const [maps = 'iron_compound', seeds = '1,2', minutes = '8'] = process.argv.slice(2);
const STEP = 0.2, TRIGGERS = [['today', 1.4, undefined], ['circle', 2, undefined], ['square', 2, 0.6]] as const;
const sum: Record<string, { places: number; through: number; floor: number; behind: number; low: number; throughLow: number }> = {};
for (const mapId of maps.split(',')) {
  const doc = JSON.parse(readFileSync(new URL(`../../maps/${mapId}.json`, import.meta.url), 'utf8'));
  const pickups = doc.entities.filter((e: Any) => e.kind === 'pickup');
  const swap = pickups.filter((e: Any) => ['core.grenades', 'core.mines', 'core.sandbags', 'core.armor_small'].includes(e.item));
  const gun = pickups.find((e: Any) => /^core\.weapon_/.test(e.item) && !swap.includes(e));
  for (const e of [...swap, ...(gun ? [gun] : [])]) e.item = 'core.inverter_mines';
  const map = (loadMap(JSON.stringify(doc)) as Any).map;
  const places: { x: number; y: number; z: number }[] = [];
  let physics: Any;
  for (const seed of seeds.split(',').map(Number)) {
    const { rules, fill } = rulesFromSetup(normalizeSetup({ map: mapId, mode: 'core.tdm', bots: 11, scoreAuto: true, timeAuto: true }, playableModes(map))!, map);
    const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
    const dealer = new ProfileDealer();
    for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
    const seen = new Set<number>();
    for (let t = 0; t < +minutes * 60 * TICK_RATE && (match as Any).phase !== 'ended'; t++) {
      match.step();
      for (const p of (match as Any).projectiles) if (p.weapon === 'core.inverter' && p.armAt !== undefined && !seen.has(p.id)) { seen.add(p.id); places.push({ ...p.pos }); }
    }
    physics = (match as Any).physics;
  }
  const ray = (o: Any, d: Any, l: number): number | null => physics.raycastWorld(o, d, l);
  /** The feet's height of someone standing at (x, z) within the trigger's reach in height (-0.6 to +0.9 m), or null: no floor, or no room for a body 0.8 m wide. */
  const stand = (x: number, y: number, z: number): number | null => {
    const down = ray({ x, y: y + 0.85, z }, { x: 0, y: -1, z: 0 }, 1.4);
    if (down === null || down < 0.02) return null;
    const feet = y + 0.85 - down;
    for (let k = 0; k < 8; k++) if (ray({ x, y: feet + 0.9, z }, { x: Math.cos((k * Math.PI) / 4), y: 0, z: Math.sin((k * Math.PI) / 4) }, 0.4) !== null) return null;
    return feet;
  };
  for (const [name, r, corner] of TRIGGERS) {
    const s = { places: 0, through: 0, floor: 0, behind: 0, low: 0, throughLow: 0 };
    for (const p of places) {
      let floor = 0, behind = 0, low = 0;
      for (let dx = -r; dx <= r + 1e-6; dx += STEP) for (let dz = -r; dz <= r + 1e-6; dz += STEP) {
        if (!onReach(dx, dz, r, corner)) continue;
        const feet = stand(p.x + dx, p.y, p.z + dz);
        if (feet === null) continue;
        floor++;
        const d = [dx, feet - p.y, dz], l = Math.hypot(d[0]!, d[1]!, d[2]!), shut = (up: number) => ray({ x: p.x, y: p.y + up, z: p.z }, { x: d[0]! / l, y: d[1]! / l, z: d[2]! / l }, l - 0.05) !== null;
        if (l > 0.3 && shut(0.4)) shut(1.5) ? behind++ : low++;
      }
      s.places++; s.floor += floor * STEP * STEP; s.behind += behind * STEP * STEP; s.low += low * STEP * STEP;
      if (behind * STEP * STEP >= 0.25) s.through++;
      else if (low * STEP * STEP >= 0.25) s.throughLow++;
    }
    const all = (sum[name] ??= { places: 0, through: 0, floor: 0, behind: 0, low: 0, throughLow: 0 });
    for (const k of ['places', 'through', 'floor', 'behind', 'low', 'throughLow'] as const) all[k] += s[k];
    console.log('WALLS', mapId, name, JSON.stringify({ places: s.places, through: s.through, throughLow: s.throughLow, floor: +(s.floor / s.places).toFixed(2), behind: +(s.behind / s.places).toFixed(2), low: +(s.low / s.places).toFixed(2) }));
  }
}
for (const [name, s] of Object.entries(sum)) console.log('WALLS all', name, JSON.stringify({ places: s.places, through: s.through, throughLow: s.throughLow, share: `${((100 * s.through) / s.places).toFixed(1)} %`, floor: +(s.floor / s.places).toFixed(2), behind: +(s.behind / s.places).toFixed(2), low: +(s.low / s.places).toFixed(2), behindShare: `${((100 * s.behind) / s.floor).toFixed(1)} %` }));
process.exit(0);
