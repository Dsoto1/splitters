import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, DEFAULT_TEAMS, TICK_RATE, initPhysics, type Faction, type GameEvent, type MapDocument } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import type { BombMode } from '../src/sim/modes/bomb.ts';
import type { HostageMode } from '../src/sim/modes/hostage.ts';
import { attackIndexIn, sidesSwapAfter } from '../src/sim/modes/sides.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [A, B] = DEFAULT_TEAMS as [Faction, Faction];

/** Three rooms in a row (x 0..16): team A spawns in the west room, B in the east; a bomb site, or a hostage and a rescue zone. */
function sidedMap(mode: 'core.bomb' | 'core.hostage'): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_m', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, -2], [-2, 0, 2], [18, 0, -2], [18, 0, 2]],
  );
  map.metadata.supportedModes = [mode];
  map.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = i < 2 ? A.id : B.id;
  });
  if (mode === 'core.bomb') map.entities.push({ id: 'site_a', kind: 'bombsite', position: [8, 0, 0], label: 'A', radius: 3 } as MapDocument['entities'][number]);
  else {
    map.entities.push({ id: 'hostage_1', kind: 'hostage', position: [12, 0, 0], yaw: 0 } as MapDocument['entities'][number]);
    map.entities.push({ id: 'rescue_1', kind: 'rescue', position: [0, 0, 0], radius: 2 } as MapDocument['entities'][number]);
  }
  return map;
}

const kill = (m: Match, c: Combatant) => (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(c, null, 'core.knife');

/** A 1 v 1 match of the mode, first to 4 rounds: `a` on team A (attacks first), `b` on team B. */
function setup(mode: 'core.bomb' | 'core.hostage') {
  const match = new Match(sidedMap(mode), { ...DEFAULT_RULES[mode], scoreLimit: 4, timeLimitSeconds: 0, teamSizes: [1, 1] });
  const p = match.addHuman('p')!;
  const q = match.addHuman('q')!;
  const a = p.faction === A.id ? p : q;
  const b = a === p ? q : p;
  const events: GameEvent[] = [];
  const steps = (n: number) => {
    for (let i = 0; i < n; i++) events.push(...match.step());
  };
  steps(5);
  /** One round, won by `winner`'s team: the other side's player goes down, then the break. */
  const round = (winner: Combatant) => {
    kill(match, winner === a ? b : a);
    steps(2);
    if (match.phase === 'playing') steps(5 * TICK_RATE);
  };
  return { match, a, b, events, steps, round };
}

describe('Bomb and Hostage: sides swap at half', () => {
  it('swaps after round N - 1 of first to N (every match plays both sides); never for first to 1 or without a limit', () => {
    expect(sidesSwapAfter(4)).toBe(3);
    expect(sidesSwapAfter(7)).toBe(6);
    expect(sidesSwapAfter(2)).toBe(1);
    expect(sidesSwapAfter(1)).toBeNull();
    expect(sidesSwapAfter(0)).toBeNull();
    expect([1, 2, 3, 4, 5, 6, 7].map((r) => attackIndexIn(r, 4))).toEqual([0, 0, 0, 1, 1, 1, 1]);
    expect(attackIndexIn(5, 1)).toBe(0);
    expect(attackIndexIn(20, 0)).toBe(0);
  });

  for (const mode of ['core.bomb', 'core.hostage'] as const) {
    it(`${mode}: after round 3 the roles, spawns and trips go to the other team; the scores stay`, () => {
      const { match, a, b, events, round } = setup(mode);
      const m = match.mode as BombMode | HostageMode;
      const attackers = () => (mode === 'core.bomb' ? (m as BombMode).attackers : (m as HostageMode).rescuers);
      expect(attackers()).toBe(A.id);
      // Rounds 1-3: A attacks; A wins two, B one.
      round(a);
      round(b);
      expect(events.some((e) => e.e === 'sides')).toBe(false);
      expect(attackers()).toBe(A.id);
      round(a);
      expect(match.phase).toBe('playing');
      // Round 4: B attacks, A defends, told so.
      const swap = events.find((e) => e.e === 'sides');
      expect(swap).toEqual({ e: 'sides', a: 'swap', round: 4, team: B.id });
      expect(attackers()).toBe(B.id);
      expect(match.snapshot([]).md?.sd).toBe(1);
      expect(match.snapshot([]).md?.el?.[0]).toBe(4);
      // The scores stay with the teams.
      expect(match.teamScores().get(A.id)).toBe(2);
      expect(match.teamScores().get(B.id)).toBe(1);
      // Spawns follow the role: B starts at the attackers' (west) end, A at the east.
      expect(b.move.pos.x).toBeLessThan(4);
      expect(a.move.pos.x).toBeGreaterThan(12);
      expect(m.spawnTeam(B.id)).toBe(A.id);
      // The bots' trips: B goes in as the attackers from the west, A holds from the east.
      const trips = m.botTrips();
      expect(trips.filter((t) => t.kind === 'attack').every((t) => t.team === B.id && t.from.x < 4)).toBe(true);
      expect(trips.filter((t) => t.kind === 'defend').every((t) => t.team === A.id && t.from.x > 12)).toBe(true);
      // Bomb: the bomb goes to the new attackers.
      if (mode === 'core.bomb') expect(match.snapshot([]).md?.bm?.[4]).toBe(b.slot);
      // B now wins as the attackers: its round counts for B.
      round(b);
      expect(match.teamScores().get(B.id)).toBe(2);
      expect(events.filter((e) => e.e === 'sides')).toHaveLength(1);
    });

    it(`${mode}: a 3-0 still swaps, and the leader must win a round on the other side`, () => {
      const { match, a, b, events, round } = setup(mode);
      for (let i = 0; i < 3; i++) round(a);
      expect(match.phase).toBe('playing');
      expect(events.filter((e) => e.e === 'sides')).toHaveLength(1);
      // A, now defending, wins round 4: the match ends 4-0 with A having played both sides.
      round(a);
      expect(match.phase).not.toBe('playing');
      expect(match.teamScores().get(A.id)).toBe(4);
      expect(b.faction).toBe(B.id);
    });

    it(`${mode}: first to 1 has no swap`, () => {
      const match = new Match(sidedMap(mode), { ...DEFAULT_RULES[mode], scoreLimit: 1, teamSizes: [1, 1] });
      match.addHuman('p');
      match.addHuman('q');
      const m = match.mode as BombMode | HostageMode;
      m.round = 9;
      expect(m.attackIndex).toBe(0);
    });

    it(`${mode}: host handoff carries the side with the scores`, () => {
      const match = new Match(sidedMap(mode), { ...DEFAULT_RULES[mode], scoreLimit: 4, teamSizes: [1, 1] });
      const p = match.addHuman('p')!;
      match.addHuman('q');
      match.resume('playing', 100, [
        [A.id, 3],
        [B.id, 2],
      ]);
      const m = match.mode as BombMode | HostageMode;
      expect(m.round).toBe(6);
      expect(m.attackIndex).toBe(1);
      expect(match.snapshot([]).md?.sd).toBe(1);
      if (mode === 'core.bomb') {
        const carrier = match.snapshot([]).md?.bm?.[4];
        expect(match.combatants().find((c) => c.slot === carrier)?.faction).toBe(B.id);
      }
      expect(p).toBeTruthy();
      // 2-0 resumes in round 3, still the first half.
      const early = new Match(sidedMap(mode), { ...DEFAULT_RULES[mode], scoreLimit: 4, teamSizes: [1, 1] });
      early.addHuman('p');
      early.addHuman('q');
      early.resume('playing', 100, [
        [A.id, 2],
        [B.id, 0],
      ]);
      expect((early.mode as BombMode | HostageMode).round).toBe(3);
      expect((early.mode as BombMode | HostageMode).attackIndex).toBe(0);
      expect(early.snapshot([]).md?.sd).toBeUndefined();
    });
  }
});
