import { beforeAll, describe, expect, it } from 'vitest';
import { CTF_SPAWN_CLEAR, DEFAULT_CTF_RULES, DEFAULT_TEAMS, TICK_RATE, horizontalDistance, ctfSpawnIssues, initPhysics, validateMap, type Faction, type MapDocument } from '../src/index.ts';
import { CtfMode, Match, ctfSpawnSpots, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

// Spawns off the flag (owner, 2026-12-13): in CTF a team never spawns within 20 m of its own flag's base (its spawn
// points, or beside a teammate); a team whose spawn points are all that close uses the farther half of them.

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [A, B] = DEFAULT_TEAMS as [Faction, Faction];
const FLAG_A = { x: -1, y: 0, z: 0 };

/** Six rooms in a row (x -4..44): A's flag at the west end with a spawn beside it and one 25 m off; B's mirrored. */
function ctfMap(spawns: [number, number, number][] = [[-2, 0, -2], [24, 0, 2], [42, 0, -2], [16, 0, 2]]): MapDocument {
  const map = makeMap(
    [0, 1, 2, 3, 4, 5].map((x) => ({ id: `room_${x}`, tile: 'core.room', x, y: 0, z: 0, rotation: 0 })),
    spawns,
  );
  map.metadata.supportedModes = ['core.ctf'];
  const half = spawns.length / 2;
  map.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = i < half ? A.id : B.id;
  });
  map.entities.push({ id: 'flag_a', kind: 'flag', position: [-1, 0, 0], yaw: 0, team: A.id }, { id: 'flag_b', kind: 'flag', position: [41, 0, 0], yaw: 0, team: B.id });
  return map;
}
const place = (c: Combatant, x: number, z = 0) => {
  c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true };
};
const kill = (m: Match, c: Combatant) => (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(c, null, 'core.knife');
const steps = (m: Match, n: number) => {
  for (let i = 0; i < n; i++) m.step();
};

describe('CTF spawns off the flag', () => {
  it('picks a team\'s own spawn points clear of its flag, else the farther half of them', () => {
    const at = (x: number, team: string | null) => ({ pos: { x, y: 0, z: 0 }, team });
    const spots = [at(0, A.id), at(10, A.id), at(25, A.id), at(30, B.id), at(40, null)];
    expect(ctfSpawnSpots(spots, A.id, FLAG_A).map((s) => s.pos.x)).toEqual([25]);
    // All within 20 m: the farther half (rounded up).
    const close = [at(0, A.id), at(5, A.id), at(15, A.id), at(10, A.id), at(-30, B.id)];
    expect(ctfSpawnSpots(close, A.id, FLAG_A).map((s) => s.pos.x)).toEqual([15, 10]);
    expect(ctfSpawnSpots([at(30, B.id)], A.id, FLAG_A)).toEqual([]);
    // Flat distance: a spot high above the flag is still beside it.
    expect(ctfSpawnSpots([{ pos: { x: 0, y: 30, z: 0 }, team: A.id }, at(21, A.id)], A.id, FLAG_A).map((s) => s.pos.x)).toEqual([21]);
  });

  it('a team never respawns within 20 m of its own flag, at a spawn point or beside a teammate guarding it', () => {
    const match = new Match(ctfMap(), DEFAULT_CTF_RULES);
    const a = match.addHuman('a')!;
    const b = match.addHuman('b')!;
    const guard = match.addHuman('a2')!;
    expect(a.faction).toBe(A.id);
    expect(guard.faction).toBe(A.id);
    place(b, 30, 2);
    steps(match, 2);
    expect(match.mode).toBeInstanceOf(CtfMode);
    const seen: number[] = [];
    for (let i = 0; i < 12; i++) {
      // A teammate stands guard by the flag, out of any fight: the squad spawn would put `a` beside it.
      place(guard, 0, 2);
      kill(match, a);
      for (let t = 0; t < 6 * TICK_RATE && !a.alive; t++) steps(match, 1);
      expect(a.alive).toBe(true);
      seen.push(horizontalDistance(a.move.pos, FLAG_A));
      place(a, 10, 3);
    }
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(CTF_SPAWN_CLEAR - 3);
  });

  it('a team whose spawns are all near its flag uses the farther ones', () => {
    const match = new Match(ctfMap([[-2, 0, -2], [12, 0, 2], [42, 0, -2], [28, 0, 2]]), DEFAULT_CTF_RULES);
    const a = match.addHuman('a')!;
    const b = match.addHuman('b')!;
    place(b, 30, 2);
    steps(match, 2);
    for (let i = 0; i < 8; i++) {
      kill(match, a);
      for (let t = 0; t < 6 * TICK_RATE && !a.alive; t++) steps(match, 1);
      expect(horizontalDistance(a.move.pos, FLAG_A)).toBeGreaterThan(10);
      place(a, 20, 3);
    }
  });

  it('MapMaker warns about a CTF team\'s spawns within 20 m of its flag', () => {
    const issues = ctfSpawnIssues(ctfMap());
    expect(issues.map((i) => [i.severity, i.targetId])).toEqual([
      ['warning', 'spawn_0'],
      ['warning', 'spawn_2'],
    ]);
    expect(issues[0]!.message).toContain('spawn_0 (2 m)');
    expect(ctfSpawnIssues(ctfMap([[30, 0, -2], [24, 0, 2], [10, 0, -2], [16, 0, 2]]))).toEqual([]);
    // MapMaker's own check: the map still loads and validates clean (the rule handles such spawns in play).
    expect(validateMap(ctfMap()).some((i) => i.code === 'ctf.spawn_near_flag')).toBe(false);
    // Not on a map without Capture the Flag.
    const tdm = ctfMap();
    tdm.metadata.supportedModes = ['core.tdm'];
    expect(ctfSpawnIssues(tdm)).toEqual([]);
  });
});
