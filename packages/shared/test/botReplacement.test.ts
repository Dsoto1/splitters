import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_CTF_RULES, DEFAULT_RULES, DEFAULT_TEAMS, TICK_RATE, initPhysics, type Faction, type GameEvent, type MapDocument, type MatchRules } from '../src/index.ts';
import { BotFiller, Match, initNavigation, type Combatant, type CtfMode } from '../src/match.ts';
import { parseCheckpoint } from '../src/net/handoff.ts';
import { makeMap } from './helpers.ts';

/**
 * GPT audit BT03 (docs/audits/gpt/BOT-TRANSITIONS.md): a person taking a bot's place never changes the winner. 2v2:
 * the host and a guest on Embers, a guest and a bot on Tide; Embers scores once, the bot twice; with one tick left a
 * fourth person takes the bot's place (BotFiller.join), or nobody does (the control). Tide wins every time; the
 * newcomer starts at 0.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [E, T] = DEFAULT_TEAMS as [Faction, Faction];
const SEED = 5;

const run = (m: Match, n: number): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...m.step());
  return out;
};
type Inner = { kill(v: Combatant, k: Combatant | null, w: string): void; phaseEndTick: number };
const inner = (m: Match) => m as unknown as Inner;
const kill = (m: Match, victim: Combatant, killer: Combatant) => {
  inner(m).kill(victim, killer, 'core.rifle');
  victim.respawnTick = m.tick;
};
const roundEnds = (evs: GameEvent[]) => evs.filter((e): e is Extract<GameEvent, { e: 'round_end' }> => e.e === 'round_end');
const place = (c: Combatant, x: number, z = 0) => {
  c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true };
};

/** Three rooms in a row (packages/shared/test/ctfOvertime.test.ts): Embers' flag and spawns west, Tide's east. */
function rooms(): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_m', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, -2], [-2, 0, 2], [18, 0, -2], [18, 0, 2]],
  );
  map.metadata.supportedModes = ['core.ctf', 'core.tdm'];
  map.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = i < 2 ? E.id : T.id;
  });
  map.entities.push({ id: 'flag_a', kind: 'flag', position: [-1, 0, 0], yaw: 0, team: E.id }, { id: 'flag_b', kind: 'flag', position: [17, 0, 0], yaw: 0, team: T.id });
  return map;
}

/** The 2v2, scored: Embers 1 (the host downs the Tide guest), the Tide bot 2 (both Embers players). */
function twoVsTwo(rules: MatchRules) {
  const m = new Match(rooms(), { ...rules, teamSizes: [2, 2] }, SEED);
  const host = m.addHuman('Host', undefined, E.id)!;
  const g1 = m.addHuman('Gia', undefined, E.id)!;
  const g2 = m.addHuman('Gus', undefined, T.id)!;
  const filler = new BotFiller(m);
  filler.rebalance(4);
  const bot = m.combatants().find((c) => c.kind === 'bot')!;
  expect(bot.faction).toBe(T.id);
  const people = [host, g1, g2];
  // Away from both flags.
  people.forEach((c, i) => place(c, 6 + i, 3));
  place(bot, 10, 3);
  run(m, 2);
  kill(m, g2, host);
  kill(m, host, bot);
  kill(m, g1, bot);
  run(m, 2);
  for (const c of [...people, bot]) place(c, 6 + c.slot, 3);
  return { m, filler, host, g1, g2, bot };
}

/** With one tick left, a fourth person takes the bot's place (`join`), or nobody does. */
function lastTick(m: Match, filler: BotFiller, join: boolean): Combatant | null {
  if (!join) return null;
  const dee = filler.join('Dee', undefined, 4);
  expect(dee?.kind).toBe('human');
  expect(dee?.faction).toBe(T.id);
  expect(dee?.kills).toBe(0);
  expect(m.combatants().filter((c) => c.kind === 'bot')).toHaveLength(0);
  return dee;
}

describe('BT03: a person taking a bot’s place keeps the winner', () => {
  for (const join of [false, true]) {
    it(`Team Deathmatch, ${join ? 'a fourth person takes the bot’s place' : 'control'} with a tick left: Tide wins 1-2`, () => {
      const { m, filler } = twoVsTwo(DEFAULT_RULES['core.tdm']);
      expect(m.teams!.map((t) => m.teamScores().get(t.id))).toEqual([1, 2]);
      inner(m).phaseEndTick = m.tick + 1;
      lastTick(m, filler, join);
      const end = roundEnds(run(m, 2));
      expect(m.teams!.map((t) => m.teamScores().get(t.id))).toEqual([1, 2]);
      expect(end).toEqual([expect.objectContaining({ team: T.id })]);
    });

    it(`CTF at overtime's end, ${join ? 'a fourth person takes the bot’s place' : 'control'}: captures and flag time level, Tide wins on kills 1-2`, () => {
      const { m, filler } = twoVsTwo({ ...DEFAULT_CTF_RULES, timeLimitSeconds: 600 });
      const ctf = m.mode as unknown as CtfMode;
      // Regulation runs out level: overtime; then its last tick.
      inner(m).phaseEndTick = m.tick + 2;
      run(m, 3);
      expect(ctf.overtimeEnd).not.toBeNull();
      ctf.overtimeEnd = m.tick + 1;
      lastTick(m, filler, join);
      const ev = run(m, 2);
      expect(roundEnds(ev)).toEqual([expect.objectContaining({ team: T.id, why: 'kills' })]);
      expect(ev.some((e) => e.e === 'msg' && e.text.includes('on kills (2 to 1;'))).toBe(true);
    });
  }

  it('CTF: a capture still beats kills, and more flag time still beats kills', () => {
    // A capture in overtime: Embers win, Tide's kills notwithstanding.
    {
      const { m, filler, g1 } = twoVsTwo({ ...DEFAULT_CTF_RULES, timeLimitSeconds: 600 });
      inner(m).phaseEndTick = m.tick + 2;
      run(m, 3);
      lastTick(m, filler, true);
      place(g1, 17, 0);
      run(m, 1);
      place(g1, -1, 0.4);
      expect(roundEnds(run(m, 2))).toEqual([expect.objectContaining({ team: E.id })]);
    }
    // Overtime runs out level on captures; Embers carried the flag longer: Embers on flag time.
    {
      const { m, filler } = twoVsTwo({ ...DEFAULT_CTF_RULES, timeLimitSeconds: 600 });
      const ctf = m.mode as unknown as CtfMode;
      inner(m).phaseEndTick = m.tick + 2;
      run(m, 3);
      ctf.carryTicks.set(E.id, 90);
      ctf.carryTicks.set(T.id, 30);
      ctf.overtimeEnd = m.tick + 1;
      lastTick(m, filler, true);
      expect(roundEnds(run(m, 2))).toEqual([expect.objectContaining({ team: E.id, why: 'flag' })]);
    }
  });

  it('CTF: the side kills clear for a new match, and a handoff checkpoint carries them (`kt`)', () => {
    const { m, filler } = twoVsTwo({ ...DEFAULT_CTF_RULES, timeLimitSeconds: 600 });
    const ctf = m.mode as unknown as CtfMode;
    lastTick(m, filler, true);
    expect(ctf.sideKills()).toEqual([[E.id, 1], [T.id, 2]]);
    // Carried through a checkpoint's `kt` (bounded, by team), and back in a fresh match.
    const cp = parseCheckpoint(JSON.stringify({ v: 1, map: 'test_map', rules: m.rules, phase: 'playing', timeLeft: 100, fill: 4, skill: 'normal', players: [], kt: ctf.sideKills() }));
    expect(cp?.kt).toEqual([[E.id, 1], [T.id, 2]]);
    const next = new Match(rooms(), m.rules, SEED);
    next.resume('playing', 100, [], undefined, false, false, cp!.kt);
    expect((next.mode as unknown as CtfMode).sideKills()).toEqual([[E.id, 1], [T.id, 2]]);
    // An older checkpoint (no `kt`): the restored players' kills, as before.
    const old = new Match(rooms(), m.rules, SEED);
    const a = old.addHuman('A', undefined, E.id)!;
    a.kills = 3;
    old.resume('playing', 100, []);
    expect((old.mode as unknown as CtfMode).sideKills()).toEqual([[E.id, 3], [T.id, 0]]);
    // A new match: back to 0.
    m.endMatch();
    run(m, 1);
    m.restartMatch();
    expect(ctf.sideKills()).toEqual([[E.id, 0], [T.id, 0]]);
  });
});
