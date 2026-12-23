import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, DEFAULT_TEAMS, TICK_RATE, initPhysics, type Faction, type GameEvent, type MapDocument } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { LAST_ROUND_TEXT } from '../src/sim/modes/roundStart.ts';
import { makeMap } from './helpers.ts';

/**
 * A change of host in a round mode (MODE-03 F2; docs/GAME_MODES.md, "A new round"): the round in play, or the one the
 * break led to, is played from its start with everyone in it. Whoever was down in the old host's match used to come
 * over down, into a new round: the side that had just lost one lost another on the first tick.
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [A, B] = DEFAULT_TEAMS as [Faction, Faction];
type Mode = 'core.bomb' | 'core.hostage' | 'core.elim';
const MODES: Mode[] = ['core.elim', 'core.bomb', 'core.hostage'];

/** Three rooms in a row (x 0..16): team A spawns in the west room, B in the east; a bomb site, or a hostage and a rescue zone. */
function sidedMap(mode: Mode): MapDocument {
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
  if (mode === 'core.hostage') {
    map.entities.push({ id: 'hostage_1', kind: 'hostage', position: [12, 0, 0], yaw: 0 } as MapDocument['entities'][number]);
    map.entities.push({ id: 'rescue_1', kind: 'rescue', position: [0, 0, 0], radius: 2 } as MapDocument['entities'][number]);
  }
  return map;
}

const make = (mode: Mode, n = 2, scoreLimit = 3) => {
  const match = new Match(sidedMap(mode), { ...DEFAULT_RULES[mode], scoreLimit, timeLimitSeconds: 600, teamSizes: [n, n] });
  for (let i = 0; i < 2 * n; i++) match.addHuman(`p${i}`);
  return match;
};
const kill = (m: Match, c: Combatant) => (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(c, null, 'core.knife');
const team = (m: Match, f: Faction) => m.combatants().filter((c) => c.faction === f.id);
const wins = (m: Match) => [A, B].map((t) => m.mode!.teamScores!().get(t.id));
const round = (m: Match) => m.mode!.snapshot().el![0];
const standing = (m: Match) => [A, B].map((t) => team(m, t).filter((c) => c.alive).length);
const run = (m: Match, n: number) => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...m.step());
  return out;
};
const won = (ev: GameEvent[]) => ev.filter((e) => e.e === 'elim' && e.a === 'win').length;

/** The old host's match, `won` rounds each, and `down` of team B down for a second. */
const before = (mode: Mode, down: number, had: [number, number] = [0, 0], limit = 3) => {
  const m = make(mode, 2, limit);
  run(m, 5);
  m.mode!.restoreScores!(new Map([[A.id, had[0]], [B.id, had[1]]]));
  run(m, 60);
  for (const c of team(m, B).slice(0, down)) kill(m, c);
  run(m, 60);
  return m;
};
/** The new host's match, from the old one's record (matchHost: everyone is added, then restored, then it resumes). */
const after = (old: Match, mode: Mode, o: { limit?: number; timeLeft?: number; phase?: 'playing' | 'countdown'; who?: (c: Combatant) => boolean } = {}) => {
  const m = make(mode, 2, o.limit ?? 3);
  const places = old.checkpointPlayers(() => null, -1);
  old.combatants().forEach((c, i) => m.restoreCombatant(m.combatants().find((x) => x.name === c.name)!, places[i]!));
  for (const c of m.combatants()) if (o.who && !o.who(c)) m.remove(c.slot);
  m.resume(o.phase ?? 'playing', o.timeLeft ?? 500, [...old.mode!.teamScores!()]);
  return m;
};

describe.each(MODES)('a change of host in %s', (mode) => {
  it('in the break after a won round: that win counts once, and the next round starts with everyone', () => {
    const m = after(before(mode, 2), mode);
    const ev = run(m, 5 * TICK_RATE);
    expect([wins(m), won(ev), round(m), standing(m)]).toEqual([[1, 0], 0, 2, [2, 2]]);
    // The new round is a real one: it is won once.
    for (const c of team(m, B)) kill(m, c);
    expect(won(run(m, 60))).toBe(1);
    expect(wins(m)).toEqual([2, 0]);
  });

  it('one win from the match: it isn\'t over with a round nobody played', () => {
    const m = after(before(mode, 2, [1, 0]), mode);
    run(m, 5 * TICK_RATE);
    expect([wins(m), m.phase, round(m)]).toEqual([[2, 0], 'playing', 3]);
  });

  it('in a round: the round again from its start, everyone in, said once', () => {
    const m = after(before(mode, 1, [1, 0]), mode);
    const ev = run(m, 5 * TICK_RATE);
    expect([wins(m), round(m), standing(m)]).toEqual([[1, 0], 2, [2, 2]]);
    expect(ev.filter((e) => e.e === 'elim' && e.a === 'start')).toMatchObject([{ round: 2 }]);
    // From then on the fallen wait as ever.
    kill(m, team(m, B)[0]!);
    run(m, 10 * TICK_RATE);
    expect(standing(m)).toEqual([2, 1]);
  });

  it('one side empty on the new host: no award, and the round is whole once both have someone', () => {
    const m = after(before(mode, 2), mode, { who: (c) => c.faction === A.id });
    expect(won(run(m, 3 * TICK_RATE))).toBe(0);
    m.addHuman('late', undefined, B.id);
    run(m, 3 * TICK_RATE);
    expect([wins(m), round(m), standing(m)]).toEqual([[1, 0], 2, [2, 1]]);
  });

  it('between two matches: the results stay, and the next match starts from nothing', () => {
    const old = before(mode, 2, [2, 1]);
    expect([old.phase, wins(old)]).toEqual(['intermission', [3, 1]]);
    const m = make(mode);
    m.resume('intermission', 5, [...old.mode!.teamScores!()]);
    run(m, TICK_RATE);
    expect([m.phase, wins(m)]).toEqual(['intermission', [3, 1]]);
    const ev = run(m, 10 * TICK_RATE);
    expect([m.phase, wins(m), round(m), standing(m)]).toEqual(['playing', [0, 0], 1, [2, 2]]);
    expect(ev.filter((e) => e.e === 'elim' && e.a === 'start')).toEqual([]);
  });

  it('a record from before play: the first round starts once, as in a new match', () => {
    const old = make(mode);
    const m = after(old, mode, { phase: 'countdown' });
    const ev = run(m, 20 * TICK_RATE);
    expect([m.phase, wins(m), round(m), standing(m)]).toEqual(['playing', [0, 0], 1, [2, 2]]);
    expect(ev.filter((e) => e.e === 'elim' && e.a === 'start')).toEqual([]);
  });
});

describe('Elimination rounds nobody won', () => {
  const drawn = () => {
    const old = before('core.elim', 0, [1, 0]);
    for (const c of old.combatants()) kill(old, c);
    run(old, 60);
    return old;
  };

  it("the record's number is the round to play; without one it is counted from the rounds won", () => {
    const old = drawn();
    expect([wins(old), round(old), old.mode!.roundToPlay!()]).toEqual([[1, 0], 2, 3]);
    const m = make('core.elim');
    m.handedRound = old.mode!.roundToPlay!();
    m.resume('playing', 500, [...old.mode!.teamScores!()]);
    run(m, 60);
    expect([wins(m), round(m), m.mode!.roundToPlay!(), m.handedRound]).toEqual([[1, 0], 3, 3, null]);
    const without = after(old, 'core.elim');
    run(without, 60);
    expect(round(without)).toBe(2);
  });
});

describe.each(['core.bomb', 'core.hostage'] as const)('a change of host in %s', (mode) => {
  it('in the last round, its time already up: that round again, said, then the match ends', () => {
    const m = after(before(mode, 1), mode, { timeLeft: 0 });
    const ev = run(m, 5 * TICK_RATE);
    expect([m.phase, wins(m), standing(m)]).toEqual(['playing', [0, 0], [2, 2]]);
    expect(ev.filter((e) => e.e === 'msg' && e.text === LAST_ROUND_TEXT)).toHaveLength(1);
    for (const c of team(m, B)) kill(m, c);
    const end = run(m, 60);
    expect([won(end), wins(m), m.phase]).toEqual([1, [1, 0], 'intermission']);
  });

  it('at the first round of the second half: the sides are the ones the old host would have played', () => {
    // First to 4: the sides swap after the third round.
    const old = before(mode, 2, [1, 1], 4);
    const m = after(old, mode, { limit: 4 });
    run(m, TICK_RATE);
    run(old, 6 * TICK_RATE);
    expect([round(m), round(old)]).toEqual([4, 4]);
    expect(m.mode!.snapshot().sd).toBe(1);
    expect(m.mode!.snapshot().sd).toBe(old.mode!.snapshot().sd);
    for (const c of m.combatants()) expect(c.faction).toBe(old.combatants().find((x) => x.name === c.name)!.faction);
  });
});
