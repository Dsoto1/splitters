import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_RESPAWN,
  DEFAULT_CTF_RULES,
  DEFAULT_DEATHMATCH_RULES,
  DEFAULT_TDM_RULES,
  RESPAWN_KEY_CALM_SECONDS,
  TICK_RATE,
  initPhysics,
  type GameEvent,
  type MatchRules,
} from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/** The respawn key doesn't take a kill from an enemy: not for five seconds after their last hit (docs/GAME_MODES.md). */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const CALM = RESPAWN_KEY_CALM_SECONDS * TICK_RATE;
const tiles = Array.from({ length: 6 }, (_, x) => ({ id: `y${x}`, tile: 'core.yard', x, y: 0, z: 0, rotation: 0 as const }));

type Inner = { damage(v: Combatant, amount: number, a: Combatant | null, w: string): void; kill(v: Combatant, k: Combatant | null, w: string): void };

/** Two people playing, neither moving; `press` is one tick with the respawn key down. */
function duel(rules: MatchRules = { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 30 }) {
  const match = new Match(makeMap(tiles, [[0, 0, 4], [30, 0, 4], [10, 0, 6], [40, 0, 6]]), rules, 7);
  const me = match.addHuman('me')!;
  const foe = match.addHuman('foe')!;
  for (let i = 0; i < TICK_RATE * 20 && (match.phase !== 'playing' || !me.alive || !foe.alive); i++) match.step();
  // (Spawn protection over.)
  for (let i = 0; i < TICK_RATE * 4; i++) match.step();
  expect(me.alive && foe.alive).toBe(true);
  const inner = match as unknown as Inner;
  let seq = 0;
  const press = (): GameEvent[] => {
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_RESPAWN }]);
    return match.step();
  };
  const wait = (ticks: number) => {
    for (let i = 0; i < ticks; i++) match.step();
  };
  return { match, me, foe, press, wait, hit: (by: Combatant | null, n = 5) => inner.damage(me, n, by, 'core.pistol'), inner };
}

const inTeams = (rules: MatchRules): MatchRules => ({ ...rules, respawnDelayTicks: 30, friendlyFire: 'on' });

describe('the respawn key under fire', () => {
  it('is five seconds', () => expect(RESPAWN_KEY_CALM_SECONDS).toBe(5));

  it.each([['Deathmatch', DEFAULT_DEATHMATCH_RULES], ['Team Deathmatch', DEFAULT_TDM_RULES], ['Capture the Flag', DEFAULT_CTF_RULES]] as const)(
    'waits until the tick five seconds after an enemy hit you: %s',
    (_, rules) => {
      const { match, me, foe, press, wait, hit } = duel({ ...rules, respawnDelayTicks: 30 });
      hit(foe);
      expect(match.privateState(me.slot)!.rw).toBe(5);
      press();
      expect(me.alive).toBe(true);
      expect(me.deaths).toBe(0);
      // The last tick it is still refused, and the first it isn't.
      wait(CALM - 3);
      expect(match.privateState(me.slot)!.rw).toBe(1);
      press();
      expect(me.alive).toBe(true);
      const events = press();
      expect(me.alive).toBe(false);
      expect(events.some((e) => e.e === 'kill' && e.victim === me.slot && e.killer === null && e.weapon === 'core.respawn')).toBe(true);
    },
  );

  it('counts from the last hit, not the first, and a key refused is not remembered', () => {
    const { match, me, foe, press, wait, hit } = duel();
    hit(foe);
    wait(CALM - 60);
    press();
    hit(foe);
    expect(match.privateState(me.slot)!.rw).toBe(5);
    wait(CALM - 2);
    press();
    expect(me.alive).toBe(true);
    press();
    expect(me.alive).toBe(false);
    const later = duel();
    later.hit(later.foe);
    later.press();
    later.wait(CALM * 2);
    expect(later.me.alive).toBe(true);
    expect(later.match.privateState(later.me.slot)!.rw).toBeUndefined();
  });

  it('is not held back, or held back longer, by what no enemy did', () => {
    const { match, me, foe, press, wait, hit } = duel();
    hit(null);
    hit(me);
    expect(match.privateState(me.slot)!.rw).toBeUndefined();
    hit(foe);
    wait(CALM - 60);
    hit(null);
    hit(me);
    expect(match.privateState(me.slot)!.rw).toBe(1);
    wait(60);
    press();
    expect(me.alive).toBe(false);
  });

  it('is not held back by a teammate, friendly fire on', () => {
    const { match, me, foe, press, inner } = duel(inTeams(DEFAULT_TDM_RULES));
    foe.faction = me.faction;
    const before = me.health;
    inner.damage(me, 5, foe, 'core.pistol');
    expect(me.health).toBeLessThan(before);
    expect(match.privateState(me.slot)!.rw).toBeUndefined();
    press();
    expect(me.alive).toBe(false);
  });

  it('leaves the kill to the enemy, and is free again in the next life', () => {
    const { match, me, foe, press, wait, hit } = duel();
    hit(foe, me.health - 1);
    press();
    expect(foe.kills).toBe(0);
    hit(foe, 50);
    expect(me.alive).toBe(false);
    expect(foe.kills).toBe(1);
    expect(me.selfKills).toBe(0);
    for (let i = 0; i < CALM - 60 && !me.alive; i++) wait(1);
    expect(me.alive).toBe(true);
    expect(match.privateState(me.slot)!.rw).toBeUndefined();
    press();
    expect(me.alive).toBe(false);
  });
});
