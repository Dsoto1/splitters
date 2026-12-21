// SPAWN-STACK (Ancient Suns study AS-B4, 2026-12-20): the squad spawn put two teammates respawning on one tick on the
// very same spot beside a calm teammate (1.0–6.1 % of respawns on the Dynasty maps landed on a living teammate). The
// spot beside a teammate now skips places someone already stands; a full squad still always gets a spot.
import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_RULES, initPhysics } from '../src/index.ts';
import { SPAWN_TAKEN } from '../src/sim/spawns.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A 40 × 16 m walled yard, both spawns at its west end (the squad spawn is what puts them beside me). */
const yard = () => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [0, 0, 12]]);
};
const kill = (m: Match, victim: Combatant) => (m as unknown as { kill: (v: Combatant, k: Combatant, w: string) => void }).kill(victim, victim, 'core.rifle');
const flat = (a: Combatant, b: Combatant) => Math.hypot(a.move.pos.x - b.move.pos.x, a.move.pos.z - b.move.pos.z);

/** Me standing calm at (20, 10) with `mates` teammates (bots), no enemy; the squad spawn always chosen (the 70 % roll). */
const squad = (mates: number) => {
  const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [mates + 1, mates + 1], respawnDelayTicks: 1 });
  const me = match.addHuman('me')!;
  const bots = Array.from({ length: 2 * mates + 1 }, (_, i) => match.addBot(`b${i}`, CORE_BOT_PROFILES[1]!)!);
  for (const b of bots) if (b.faction !== me.faction) match.remove(b.slot);
  const team = bots.filter((b) => b.faction === me.faction);
  expect(team.length).toBe(mates);
  for (let i = 0; i < 5; i++) match.step();
  // Every roll low: the squad spawn wins its 70 % (and the shuffles still run).
  (match as unknown as { rng: () => number }).rng = () => 0.1;
  const here = () => (me.move = { pos: { x: 20, y: 0, z: 10 }, velY: 0, grounded: true });
  here();
  // Calm: not hurt for a while.
  for (let i = 0; i < 60 * 5; i++) {
    here();
    match.queueInputs(me.slot, [{ seq: i + 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
    match.step();
  }
  return { match, me, team, here };
};

describe('respawning beside a teammate', () => {
  it('two teammates respawning on one tick beside the same teammate get places of their own', () => {
    const { match, me, team, here } = squad(2);
    for (const b of team) kill(match, b);
    for (let i = 0; i < 5 && !team.every((b) => b.alive); i++) {
      here();
      match.step();
    }
    expect(team.every((b) => b.alive)).toBe(true);
    // Both beside me (the squad spawn), not on each other.
    for (const b of team) expect(flat(b, me)).toBeLessThan(2);
    expect(flat(team[0]!, team[1]!)).toBeGreaterThanOrEqual(SPAWN_TAKEN);
  });

  it('a full squad still always gets a spot beside the teammate', () => {
    const { match, me, team, here } = squad(9);
    for (const b of team) kill(match, b);
    for (let i = 0; i < 5 && !team.every((b) => b.alive); i++) {
      here();
      match.step();
    }
    expect(team.every((b) => b.alive)).toBe(true);
    for (const b of team) expect(flat(b, me)).toBeLessThan(2);
    // Six places round a teammate: the first few apart, the rest where the squad spawn put them before.
    const apart = team.filter((b, i) => team.slice(0, i).every((o) => flat(o, b) >= SPAWN_TAKEN)).length;
    expect(apart).toBeGreaterThanOrEqual(3);
  });
});
