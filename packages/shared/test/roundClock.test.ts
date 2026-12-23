import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, TICK_RATE, initPhysics, type GameEvent, type MapDocument } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { LAST_ROUND_TEXT } from '../src/sim/modes/roundStart.ts';
import { makeMap } from './helpers.ts';

/** MODE-SCREEN 4: the seconds left of a round in the snapshot (ModeSnapshot.rs), for the modes a clock decides. */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type RoundMode = 'core.elim' | 'core.bomb' | 'core.hostage';
const SECONDS: Record<RoundMode, number> = { 'core.elim': 120, 'core.bomb': 115, 'core.hostage': 150 };

function yard(): MapDocument {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[2, 0, 4], [34, 0, 4]]);
  map.entities.push(
    { id: 'site_a', kind: 'bombsite', position: [20, 0, 8], label: 'A', radius: 4 } as MapDocument['entities'][number],
    { id: 'hostage_1', kind: 'hostage', position: [30, 0, 8], yaw: 0 } as MapDocument['entities'][number],
    { id: 'rescue_1', kind: 'rescue', position: [4, 0, 8], radius: 3 } as MapDocument['entities'][number],
  );
  return map;
}

const kill = (m: Match, c: Combatant) => (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(c, null, 'core.knife');
const rs = (m: Match) => m.snapshot([]).md?.rs;

function setup(mode: RoundMode, scoreLimit = 4) {
  const match = new Match(yard(), { ...DEFAULT_RULES[mode], scoreLimit, timeLimitSeconds: 0, teamSizes: [1, 1] });
  const events: GameEvent[] = [];
  const step = (n: number) => {
    for (let i = 0; i < n; i++) events.push(...match.step());
  };
  return { match, events, step };
}

describe('the clock that decides a round is in the snapshot', () => {
  for (const mode of Object.keys(SECONDS) as RoundMode[]) {
    it(`${mode}: none while one side is empty, then down to the tick the round ends on, none in the break, full again next round`, () => {
      const { match, events, step } = setup(mode);
      match.addHuman('a');
      step(3);
      expect(rs(match)).toBeUndefined();
      match.addHuman('b');
      step(2);
      expect(rs(match)).toBe(SECONDS[mode]);
      let before = SECONDS[mode];
      let ticks = 0;
      while (!events.some((e) => e.e === 'elim' && e.a === 'win') && ticks++ < 200 * TICK_RATE) {
        step(1);
        const now = rs(match);
        if (now === undefined) break;
        expect(before - now === 0 || before - now === 1).toBe(true);
        before = now;
      }
      expect(before).toBe(1);
      expect(events.filter((e) => e.e === 'elim' && e.a === 'win')).toEqual([expect.objectContaining({ round: 1, why: 'time' })]);
      expect(rs(match)).toBeUndefined();
      step(5 * TICK_RATE);
      expect(events.some((e) => e.e === 'elim' && e.a === 'start')).toBe(true);
      expect(rs(match)).toBeGreaterThan(SECONDS[mode] - 3);
    });

    it(`${mode}: none once the match is decided, and a round won by a wipe says no reason`, () => {
      const { match, events, step } = setup(mode, 1);
      const a = match.addHuman('a')!;
      match.addHuman('b');
      step(5);
      expect(rs(match)).toBe(SECONDS[mode]);
      kill(match, a);
      step(2);
      expect(events.find((e) => e.e === 'elim' && e.a === 'win')).not.toHaveProperty('why');
      expect(events.some((e) => e.e === 'round_end')).toBe(true);
      expect(rs(match)).toBeUndefined();
      step(TICK_RATE);
      expect(rs(match)).toBeUndefined();
    });

    it(`${mode}: the match's own time left is not the round's`, () => {
      const { match, step } = setup(mode);
      match.addHuman('a');
      match.addHuman('b');
      step(5);
      const plain = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], timeLimitSeconds: 0, teamSizes: [1, 1] });
      for (let i = 0; i < 5; i++) plain.step();
      expect(match.timeLeftSeconds()).toBe(plain.timeLeftSeconds());
    });
  }

  for (const mode of ['core.bomb', 'core.hostage'] as const) {
    it(`${mode}: still there and counting down in the last round, with the match's own clock at 0, until that round ends`, () => {
      const match = new Match(yard(), { ...DEFAULT_RULES[mode], scoreLimit: 4, timeLimitSeconds: 60, teamSizes: [1, 1] });
      match.addHuman('a');
      match.addHuman('b');
      const events: GameEvent[] = [];
      while (!events.some((e) => e.e === 'msg' && e.text === LAST_ROUND_TEXT) && match.tick < 100 * TICK_RATE) events.push(...match.step());
      expect(match.timeLeftSeconds()).toBe(0);
      const at = rs(match)!;
      expect(at).toBeGreaterThan(SECONDS[mode] - 62);
      expect(at).toBeLessThanOrEqual(SECONDS[mode] - 58);
      for (let i = 0; i < 10 * TICK_RATE; i++) events.push(...match.step());
      expect(match.timeLeftSeconds()).toBe(0);
      expect(rs(match)).toBe(at - 10);
      while (!events.some((e) => e.e === 'round_end') && match.tick < 200 * TICK_RATE) events.push(...match.step());
      expect(events.filter((e) => e.e === 'elim' && e.a === 'win')).toEqual([expect.objectContaining({ round: 1, why: 'time' })]);
      expect(rs(match)).toBeUndefined();
    });
  }

  it('Bomb: gone the moment the bomb is planted (its fuse decides then)', () => {
    const { match, step } = setup('core.bomb');
    match.addHuman('a');
    match.addHuman('b');
    step(5);
    expect(rs(match)).toBe(115);
    (match.mode as unknown as { state: number }).state = 2;
    (match.mode as unknown as { blowAt: number }).blowAt = Infinity;
    expect(rs(match)).toBeUndefined();
    step(1);
    expect(rs(match)).toBeUndefined();
  });
});
