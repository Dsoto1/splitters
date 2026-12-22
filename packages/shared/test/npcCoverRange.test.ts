/**
 * NPC-COVER-RANGE (docs/BOTS.md, "NPCs and cover"): an NPC with a short-range gun closes to its reach rather than taking
 * cover out of it, where it never fires. Player Bots play as they did.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, TICK_RATE, getWeapon, initPhysics, rulesForMode, weaponCode, type EncounterEntity, type GameEvent, type MatchRules } from '../src/index.ts';
import { BOT_SWITCHES } from '../src/bots/brain.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';
import { Driver, loaded } from './kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** One NPC of `role` `dist` m down an open 40 m lane from a player standing in the open; its shots in 15 s. */
function shotsIn15s(role: string, dist: number): { shots: number; closest: number } {
  const tiles = [];
  for (let x = 0; x < 5; x++) tiles.push({ id: `room_${x}`, tile: 'core.room', x, y: 0, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  map.entities.push({ id: 'enc_cover', kind: 'encounter', position: [dist, 0, 0], yaw: 0, faction: 'syndicate', roster: { trooper: 0, gunner: 0, heavy: 0, [role]: 1 }, activeCap: 1, reinforcements: 0, perPlayer: 0, respawnSeconds: 4, radius: 1, order: 'attack', orderTarget: null, startActive: true, difficulty: 'normal' } as EncounterEntity);
  const match = new Match(loaded(map), { ...rulesForMode(loaded(map), 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules, 7);
  const me = match.addHuman('me')!;
  const d = new Driver(match, me);
  d.place(0, 0, 0);
  let shots = 0;
  let closest = Infinity;
  for (let k = 0; k < 15 * TICK_RATE; k++) {
    d.input();
    me.health = me.maxHealth ?? 100;
    const npc = [...match.npcs.values()][0];
    for (const ev of d.events.splice(0) as GameEvent[]) if (ev.e === 'shot' && npc && ev.s === npc.slot) shots++;
    if (npc) closest = Math.min(closest, Math.hypot(npc.move.pos.x - me.move.pos.x, npc.move.pos.z - me.move.pos.z));
  }
  return { shots, closest };
}

describe('NPC-COVER-RANGE · a short-range NPC closes to its gun\'s reach rather than sitting in cover out of it', () => {
  // Today: Pirate 1 shot (holds at 13.4 m), Gunner 1 (holds at ~20 m), Boglurker 0 (holds at ~21 m).
  it.each([
    ['pirate', 10],
    ['gunner', 25],
    ['boglurker', 25],
  ])('%s from %i m against a player standing in the open gets within its gun\'s reach and fires repeatedly', (role, dist) => {
    const r = shotsIn15s(role as string, dist as number);
    expect(r.closest).toBeLessThan(9);
    expect(r.shots).toBeGreaterThanOrEqual(3);
  });

  it('is the NPCs\' rule only: a Player Bot with the same gun plays the same with it and without', () => {
    const play = (on: boolean) => {
      BOT_SWITCHES.npcCloseIn = on;
      try {
        const tiles = [];
        for (let x = 0; x < 5; x++) tiles.push({ id: `room_${x}`, tile: 'core.room', x, y: 0, z: 0, rotation: 0 as const });
        const map = loaded(makeMap(tiles, [[0, 0, 0]]));
        const match = new Match(map, { ...rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules, 7);
        const d = new Driver(match, match.addHuman('me')!);
        const bot = match.addBot('bot', CORE_BOT_PROFILES[1]!)!;
        const def = getWeapon('core.shotgun');
        d.place(0, 0, 0);
        bot.move = { ...bot.move, pos: { x: 25, y: 0, z: 0 }, velY: 0, grounded: true };
        bot.weapons.clear();
        bot.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: 0 });
        bot.current = weaponCode(def);
        const way: string[] = [];
        for (let k = 0; k < 8 * TICK_RATE; k++) {
          d.input();
          if (k % 10 === 0) way.push(`${bot.move.pos.x.toFixed(3)},${bot.move.pos.z.toFixed(3)}`);
        }
        return way;
      } finally {
        BOT_SWITCHES.npcCloseIn = true;
      }
    };
    expect(play(true)).toEqual(play(false));
  });
});
