import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CTF_RULES, DEFAULT_TEAMS, TICK_RATE, initPhysics, type Faction, type GameEvent, type MapDocument } from '../src/index.ts';
import { CTF_OVERTIME_TEXT, CtfMode, Match, ctfOvertimeSeconds, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

// CTF overtime (owner, 2026-12-13): the clock running out with the captures level plays on; the next capture wins,
// and if nobody captures in overtime the tie-break decides (ctfTieBreak.test.ts: flag time, then kills).

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [A, B] = DEFAULT_TEAMS as [Faction, Faction];

/** Three rooms in a row (x 0..16): A's flag and spawns in the west room, B's in the east. */
function ctfMap(): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_m', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, -2], [-2, 0, 2], [18, 0, -2], [18, 0, 2]],
  );
  map.metadata.supportedModes = ['core.ctf'];
  map.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = i < 2 ? A.id : B.id;
  });
  map.entities.push({ id: 'flag_a', kind: 'flag', position: [-1, 0, 0], yaw: 0, team: A.id }, { id: 'flag_b', kind: 'flag', position: [17, 0, 0], yaw: 0, team: B.id });
  return map;
}

const LIMIT = 5;
const place = (c: Combatant, x: number, z = 0) => {
  c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true };
};
const steps = (m: Match, n: number): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...m.step());
  return out;
};
const kill = (m: Match, c: Combatant) => (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(c, null, 'core.knife');

function setup() {
  const match = new Match(ctfMap(), { ...DEFAULT_CTF_RULES, timeLimitSeconds: LIMIT });
  const a = match.addHuman('a')!;
  const b = match.addHuman('b')!;
  place(a, 6, 2);
  place(b, 8, 2);
  steps(match, 2);
  return { match, a, b, ctf: match.mode as CtfMode };
}
/** Steps until the match clock has run out (overtime starts or the round ends), returning the events. */
const toTheClock = (m: Match): GameEvent[] => steps(m, LIMIT * TICK_RATE - 1);
const roundEnd = (ev: GameEvent[]) => ev.find((e): e is Extract<GameEvent, { e: 'round_end' }> => e.e === 'round_end');

describe('CTF overtime', () => {
  it('lasts a fifth of the match, between 2 and 3 minutes', () => {
    expect(ctfOvertimeSeconds(900)).toBe(180);
    expect(ctfOvertimeSeconds(1200)).toBe(180);
    expect(ctfOvertimeSeconds(750)).toBe(150);
    expect(ctfOvertimeSeconds(600)).toBe(120);
    expect(ctfOvertimeSeconds(LIMIT)).toBe(120);
  });

  it("the snapshot has each team's flag time in whole seconds, in overtime only", () => {
    const { match, ctf } = setup();
    ctf.carryTicks.set(B.id, 61 * TICK_RATE + 59);
    ctf.carryTicks.set(A.id, 0);
    expect(ctf.snapshot().ft).toBeUndefined();
    toTheClock(match);
    expect(ctf.snapshot().ft).toEqual([0, 61]);
  });

  it('the clock running out with the captures level starts overtime: no end, a message, overtime on the clock', () => {
    const { match, ctf } = setup();
    const ev = toTheClock(match);
    expect(roundEnd(ev)).toBeUndefined();
    expect(ev).toContainEqual({ e: 'msg', text: CTF_OVERTIME_TEXT, secs: 5 });
    expect(match.phase).toBe('playing');
    expect(ctf.overtimeEnd).not.toBeNull();
    expect(match.timeLeftSeconds()).toBe(120);
    steps(match, TICK_RATE * 10);
    expect(match.timeLeftSeconds()).toBe(110);
    // The message comes once.
    expect(steps(match, TICK_RATE).some((e) => e.e === 'msg')).toBe(false);
  });

  it('in overtime the next capture wins at once', () => {
    const { match, b } = setup();
    toTheClock(match);
    place(b, -1, 0);
    steps(match, 1);
    place(b, 17, 0.4);
    const ev = steps(match, 2);
    expect(ev).toContainEqual({ e: 'flag', a: 'capture', team: A.id, s: b.slot });
    expect(roundEnd(ev)).toMatchObject({ team: B.id });
    expect(match.phase).toBe('intermission');
  });

  it('a side ahead when the clock runs out wins as before (no overtime)', () => {
    const { match, b, ctf } = setup();
    place(b, -1, 0);
    steps(match, 1);
    place(b, 17, 0.4);
    steps(match, 2);
    expect(match.teamScores().get(B.id)).toBe(1);
    const ev = toTheClock(match);
    expect(roundEnd(ev)).toMatchObject({ team: B.id });
    expect(ev.some((e) => e.e === 'msg')).toBe(false);
    expect(ctf.overtimeEnd).toBeNull();
  });

  it('nobody captures in overtime: the side that carried the enemy flag longer wins, on flag time', () => {
    const { match, a, b } = setup();
    // B carries A's flag for a few seconds (taken, dropped, sent home by a defender).
    place(b, -1, 0);
    steps(match, 1);
    place(b, 8, -2);
    steps(match, TICK_RATE * 2);
    kill(match, b);
    steps(match, 1);
    place(a, 8.3, -2);
    steps(match, 2);
    place(a, 6, 2);
    expect(match.teamScores().get(A.id)).toBe(0);
    let ev = toTheClock(match);
    expect(roundEnd(ev)).toBeUndefined();
    ev = steps(match, 120 * TICK_RATE + 1);
    expect(roundEnd(ev)).toMatchObject({ team: B.id, why: 'flag' });
    expect(ev.some((e) => e.e === 'msg' && e.text.startsWith(`Overtime over: ${B.name} win on flag time`))).toBe(true);
  });

  it('nobody captures, neither flag was ever carried and the kills are level: a draw', () => {
    const { match } = setup();
    toTheClock(match);
    const ev = steps(match, 120 * TICK_RATE + 1);
    expect(roundEnd(ev)).toMatchObject({ team: null });
    expect(roundEnd(ev)!.why).toBeUndefined();
  });
});
