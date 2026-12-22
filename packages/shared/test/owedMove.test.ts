/**
 * A big match steps the bots far from every player every other tick, two ticks' worth at a time (Match.relaxedMove).
 * The step a bot was owed when it died is not paid in its next life (S02, GPT's audit; it was: the first step after the
 * respawn covered two ticks).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, initPhysics } from '../src/index.ts';
import { BOT_FULL_RATE, Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Inner = { kill(c: Combatant, by: null, weapon: string): void; spawn(c: Combatant): void };

/** A yard 160 m long: the player at one end, everyone else's spawns past 90 m. */
const longYard = () => {
  const tiles = [];
  for (let x = 0; x < 20; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const spawns: [number, number, number][] = [];
  for (let x = 92; x < 156; x += 6) for (const z of [2, 7, 12, 17, 22]) spawns.push([x, 0, z]);
  return makeMap(tiles, spawns);
};

describe('a far bot\u2019s owed step', () => {
  it('is not paid in its next life: the first step after a respawn is one tick long', () => {
    const match = new Match(longYard(), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, 7);
    const me = match.addHuman('me')!;
    for (let i = 0; i < BOT_FULL_RATE + 4; i++) expect(match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal)).not.toBeNull();
    const at = (c: Combatant) => ({ ...c.move.pos });
    const gone = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
    // The bots walk about, 45 m and more from the player: one that moved on the last tick and not on this one owes a step.
    let owing: Combatant | undefined;
    for (let t = 0; t < 300 && !owing; t++) {
      me.move = { pos: { x: 2, y: 0, z: 12 }, velY: 0, grounded: true };
      const bots = match.combatants().filter((c) => c.bot && c.alive && c.move.pos.x > 80);
      const p0 = bots.map(at);
      match.step();
      const p1 = bots.map(at);
      match.step();
      owing = bots.find((c, i) => c.alive && c.move.grounded && gone(p0[i]!, p1[i]!) > 0.1 && gone(p1[i]!, at(c)) === 0);
    }
    expect(owing, 'a bot that owes a step').toBeDefined();
    const c = owing!;
    const inner = match as unknown as Inner;
    inner.kill(c, null, 'core.respawn');
    inner.spawn(c);
    // Off its brain and walking straight ahead, clear of everyone and still far from the player.
    c.bot = undefined;
    c.move = { pos: { x: 60, y: 0, z: 8 }, velY: 0, grounded: true };
    const steps = [0, 1].map(() => {
      const from = at(c);
      c.queue = [{ seq: c.lastSeq + 1, forward: 1, right: 0, yaw: 0, pitch: 0, buttons: 0 }];
      match.watchers.add(c.slot);
      match.step();
      return gone(from, at(c));
    });
    expect(steps[1]!, 'a step').toBeGreaterThan(0.05);
    expect(steps[0]!).toBeCloseTo(steps[1]!, 2);
    match.destroy();
  });
});
