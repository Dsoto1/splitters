import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CTF_RULES, DEFAULT_TEAMS, TICK_RATE, initPhysics, parseCheckpoint, type Faction, type GameEvent, type MapDocument } from '../src/index.ts';
import { CtfMode, Match, ctfTieBreak, ctfTieBreakText, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

// CTF's tie-break after overtime (owner, 2026-12-13): still level on captures when overtime runs out, the side whose
// players carried the enemy flag longest wins, then the side with more kills; a draw only if all three are level.
// round_end says which decided it (`why`), for the result banner; a host handoff keeps the carry times.

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [A, B] = DEFAULT_TEAMS as [Faction, Faction];

/** Three rooms in a row (x 0..16): A's flag and spawns in the west room, B's in the east (as ctfOvertime.test.ts). */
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
/** `killer` scores `n` kills on `victim` (the match's kill path: the side's kills count them), each back at once (a death counts once: the victim stands up first). */
const scores = (m: Match, killer: Combatant, victim: Combatant, n: number) => {
  for (let i = 0; i < n; i++) {
    if (!victim.alive) Object.assign(victim, { alive: true, health: victim.maxHealth });
    (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(victim, killer, 'core.knife');
    victim.respawnTick = m.tick;
  }
  steps(m, 1);
  place(victim, victim.faction === A.id ? 6 : 8, 2);
};
const roundEnd = (ev: GameEvent[]) => ev.find((e): e is Extract<GameEvent, { e: 'round_end' }> => e.e === 'round_end');
const lastMsg = (ev: GameEvent[]) => ev.filter((e): e is Extract<GameEvent, { e: 'msg' }> => e.e === 'msg').pop()?.text;

function setup() {
  const match = new Match(ctfMap(), { ...DEFAULT_CTF_RULES, timeLimitSeconds: LIMIT });
  const a = match.addHuman('a')!;
  const b = match.addHuman('b')!;
  place(a, 6, 2);
  place(b, 8, 2);
  steps(match, 2);
  return { match, a, b, ctf: match.mode as CtfMode };
}
/** `c` takes the enemy flag and carries it for `secs`, then dies (it lies out, then a defender sends it home). */
function carry(match: Match, c: Combatant, defender: Combatant, secs: number): void {
  const enemyBase = c.faction === A.id ? 17 : -1;
  place(c, enemyBase, 0);
  steps(match, 1);
  place(c, 8, -2);
  steps(match, Math.round(secs * TICK_RATE));
  kill(match, c);
  steps(match, 1);
  place(defender, 8.3, -2);
  steps(match, 2);
  place(defender, defender.faction === A.id ? 6 : 8, 2);
}
/** Runs the clock and overtime out; the events of overtime. */
const throughOvertime = (m: Match): GameEvent[] => {
  steps(m, LIMIT * TICK_RATE);
  return steps(m, 120 * TICK_RATE + 1);
};

describe('CTF tie-break after overtime', () => {
  it('the order: flag time first, then kills, then a draw', () => {
    expect(ctfTieBreak(['a', 300, 2], ['b', 200, 40])).toMatchObject({ team: 'a', why: 'flag' });
    expect(ctfTieBreak(['a', 200, 40], ['b', 201, 2])).toMatchObject({ team: 'b', why: 'flag' });
    expect(ctfTieBreak(['a', 300, 12], ['b', 300, 11])).toMatchObject({ team: 'a', why: 'kills' });
    expect(ctfTieBreak(['a', 0, 3], ['b', 0, 9])).toMatchObject({ team: 'b', why: 'kills' });
    expect(ctfTieBreak(['a', 300, 9], ['b', 300, 9])).toMatchObject({ team: null, why: null });
    expect(ctfTieBreak(['a', 0, 0], ['b', 0, 0])).toMatchObject({ team: null, why: null });
  });

  it('says what decided it', () => {
    expect(ctfTieBreakText('Red', ctfTieBreak(['a', 83 * TICK_RATE, 2], ['b', 58 * TICK_RATE, 40]))).toBe('Overtime over: Red win on flag time (83 s to 58 s)');
    // Whole seconds that would look level show tenths.
    expect(ctfTieBreakText('Blue', ctfTieBreak(['a', 12.1 * TICK_RATE, 0], ['b', 12.3 * TICK_RATE, 0]))).toBe('Overtime over: Blue win on flag time (12.3 s to 12.1 s)');
    expect(ctfTieBreakText('Red', ctfTieBreak(['a', 0, 12], ['b', 0, 11]))).toBe('Overtime over: Red win on kills (12 to 11; flag time level)');
    expect(ctfTieBreakText(null, ctfTieBreak(['a', 0, 4], ['b', 0, 4]))).toBe('Overtime over: a draw (captures, flag time and kills all level)');
  });

  it("counts each side's time carrying the enemy flag, not the time its own flag lay out", () => {
    const { match, a, b, ctf } = setup();
    carry(match, b, a, 2);
    // B carried A's flag about 2 s; A's flag then lay out a tick or so more; A carried nothing.
    expect(ctf.carryTicks.get(B.id)).toBe(2 * TICK_RATE);
    expect(ctf.carryTicks.get(A.id) ?? 0).toBe(0);
  });

  it('the side that carried the enemy flag longer wins on flag time, even with fewer kills', () => {
    const { match, a, b } = setup();
    carry(match, a, b, 3);
    carry(match, b, a, 1);
    scores(match, b, a, 5);
    const ev = throughOvertime(match);
    expect(roundEnd(ev)).toMatchObject({ team: A.id, why: 'flag' });
    expect(lastMsg(ev)).toBe(`Overtime over: ${A.name} win on flag time (3 s to 1 s)`);
  });

  it('flag time level: the side with more kills wins, on kills', () => {
    const { match, a, b } = setup();
    scores(match, a, b, 2);
    scores(match, b, a, 3);
    const ev = throughOvertime(match);
    expect(roundEnd(ev)).toMatchObject({ team: B.id, why: 'kills' });
    expect(lastMsg(ev)).toBe(`Overtime over: ${B.name} win on kills (3 to 2; flag time level)`);
  });

  it('captures, flag time and kills all level: a draw, with no reason', () => {
    const { match, a, b } = setup();
    scores(match, a, b, 4);
    scores(match, b, a, 4);
    const ev = throughOvertime(match);
    const end = roundEnd(ev)!;
    expect(end.team).toBeNull();
    expect(end.why).toBeUndefined();
  });

  it('a capture in overtime still wins outright (no reason given)', () => {
    const { match, a, b } = setup();
    carry(match, a, b, 3);
    steps(match, LIMIT * TICK_RATE);
    place(b, -1, 0);
    steps(match, 1);
    place(b, 17, 0.4);
    const end = roundEnd(steps(match, 2))!;
    expect(end.team).toBe(B.id);
    expect(end.why).toBeUndefined();
  });

  it('a host handoff keeps the carry times: checkpoint, parse, resume', () => {
    const { match, a, b, ctf } = setup();
    carry(match, b, a, 2);
    expect(ctf.carryTimes()).toEqual([
      [A.id, 0],
      [B.id, 2],
    ]);
    const cp = parseCheckpoint(JSON.parse(JSON.stringify({ v: 1, map: 'test', rules: match.rules, phase: 'playing', timeLeft: 3, fill: 2, skill: 'normal', players: [], carry: [[B.id, 2], ['bad id!', 4], [A.id, -1]] })));
    expect(cp?.carry).toEqual([[B.id, 2]]);
    const next = new Match(ctfMap(), match.rules);
    next.addHuman('a');
    next.addHuman('b');
    next.resume('playing', 3, [], cp!.carry);
    expect((next.mode as CtfMode).carryTicks.get(B.id)).toBe(2 * TICK_RATE);
  });
});
