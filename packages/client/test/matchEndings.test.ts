import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, DEFAULT_TEAMS, TICK_RATE, initPhysics, type Faction, type GameEvent, type MapDocument, type MatchRules } from '@tiletrigger/shared';
import { Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { CareerTally, endReason, matchResult } from '../src/game/careerTally.ts';

/**
 * Match endings (GPT audit, docs/audits/gpt/MATCH-ENDINGS.md ME01-ME03; owner's rules, 2026-12-15): the whole final
 * tick counts before the result. Every credit scored in that tick applies, then the higher score wins and a level one
 * is a draw; nothing scores after the result; the board, the winner and each player's career summary agree, whatever
 * the slot order. The audit's fixtures: three rooms, seed 5, four people R0-R3 (TDM: Embers, Tide, Embers, Tide),
 * clocks and credits seeded, one real step.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [E, T] = DEFAULT_TEAMS as [Faction, Faction];
const SEED = 5;
const TDM_CAP = 40;
const DM_CAP = 15;

function rooms(): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_m', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, -2], [-2, 0, 2], [18, 0, -2], [18, 0, 2]],
  );
  map.metadata.supportedModes = ['core.tdm', 'core.deathmatch'];
  return map;
}

type Inner = { kill(v: Combatant, k: Combatant | null, w: string): void; spawn(c: Combatant): void; phaseEndTick: number };
const inner = (m: Match) => m as unknown as Inner;
type Mode = 'tdm' | 'dm';

/**
 * The four roles, added in `order` (slot i holds role order[i]), R1 and R2 one point short of the cap through real
 * kills (R1 downs R0, R2 downs R3), everyone else at 0, everyone alive and standing apart.
 */
export function fixture(mode: Mode, reversed: boolean, extra: Partial<MatchRules> = {}) {
  const rules: MatchRules = mode === 'tdm' ? { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: TDM_CAP, timeLimitSeconds: 900, ...extra } : { ...DEFAULT_RULES['core.deathmatch'], scoreLimit: DM_CAP, timeLimitSeconds: 900, ...extra };
  const m = new Match(rooms(), rules, SEED);
  const order = reversed ? [3, 2, 1, 0] : [0, 1, 2, 3];
  const R: Combatant[] = [];
  for (const r of order) R[r] = m.addHuman(`R${r}`, undefined, mode === 'tdm' ? (r % 2 === 0 ? E.id : T.id) : undefined)!;
  expect(R.map((c) => c.slot)).toEqual(reversed ? [3, 2, 1, 0] : [0, 1, 2, 3]);
  m.step();
  // One point short of the usual cap (TDM 40, DM 15), whatever this match's limit.
  const cap = mode === 'tdm' ? TDM_CAP : DM_CAP;
  for (let i = 0; i < cap - 1; i++) {
    inner(m).kill(R[0]!, R[1]!, 'core.rifle');
    inner(m).spawn(R[0]!);
    inner(m).kill(R[3]!, R[2]!, 'core.rifle');
    inner(m).spawn(R[3]!);
  }
  // (Those kills' events go out with this tick: the final tick's events are its own.)
  m.step();
  R.forEach((c, i) => {
    c.move = { pos: { x: 2 + i * 4, y: 0, z: 0 }, velY: 0, grounded: true };
    c.shieldUntil = 0;
    c.armor = 0;
  });
  expect(m.phase).toBe('playing');
  return { m, R };
}

/** `c` goes over the edge this tick (at killY + 0.01, falling at 6 m/s), knocked off lately by `by` (their kill). */
function falls(m: Match, c: Combatant, by: Combatant): void {
  c.move = { pos: { x: c.move.pos.x, y: m.killY + 0.01, z: 0 }, velY: -6, grounded: false };
  c.knockedBy = { by, side: by.faction, tick: m.tick, weapon: 'core.disc' };
}

/** One step with a neutral input from everyone (as the audit queued them). */
function finalTick(m: Match, R: Combatant[]): GameEvent[] {
  for (const c of R) m.queueInputs(c.slot, [{ seq: m.tick + 1, forward: 0, right: 0, yaw: c.yaw, pitch: 0, buttons: 0 }]);
  return m.step();
}

const roundEnds = (ev: GameEvent[]) => ev.filter((e): e is Extract<GameEvent, { e: 'round_end' }> => e.e === 'round_end');

/** The board as the HUD shows it: team scores (TDM) or each role's kills (DM). */
function board(m: Match, mode: Mode, R: Combatant[]): number[] {
  if (mode === 'tdm') return [E.id, T.id].map((t) => m.teamScores().get(t) ?? 0);
  return R.map((c) => c.kills);
}

/** Each role's career summary from this tick's events (CareerTally, as the session feeds it). */
function careers(m: Match, mode: Mode, R: Combatant[], ev: GameEvent[]) {
  return R.map((c) => {
    const t = new CareerTally(
      () => c.slot,
      (a, b) => m.hostile(m.slots[a]!, m.slots[b]!),
      0,
    );
    for (const e of ev) {
      if (e.e === 'round_end') {
        const s = t.finish(e, mode === 'tdm' ? 'core.tdm' : 'core.deathmatch', mode === 'tdm' ? c.faction : null, 10 * 60_000)!;
        return { kills: s.kills, deaths: s.deaths, result: s.result };
      }
      t.event(e);
    }
    return null;
  });
}

/**
 * The checks for one ending: exactly one round_end, every kill before it, the board then frozen (another tick scores
 * nothing), the winner `want` (TDM: a team, DM: a role index; null: a draw), and each role's career kills, deaths and
 * result agreeing with them.
 */
function expectEnding(m: Match, mode: Mode, R: Combatant[], ev: GameEvent[], want: { board: number[]; winner: string | number | null; kills: number[]; deaths: number[] }) {
  const ends = roundEnds(ev);
  expect(ends).toHaveLength(1);
  const at = ev.indexOf(ends[0]!);
  expect(ev.slice(at + 1).some((e) => e.e === 'kill')).toBe(false);
  expect(board(m, mode, R)).toEqual(want.board);
  if (mode === 'tdm') expect(ends[0]).toMatchObject({ team: want.winner });
  else expect(ends[0]!.winner).toBe(want.winner === null ? null : R[want.winner as number]!.slot);
  const results = R.map((c) => matchResult(ends[0]!, c.slot, mode === 'tdm' ? c.faction : null));
  const expected = R.map((c, i) => (want.winner === null ? 'draw' : mode === 'tdm' ? (c.faction === want.winner ? 'win' : 'loss') : i === want.winner ? 'win' : 'loss'));
  expect(results).toEqual(expected);
  // The final board's top line has the word for it too.
  expect(endReason(ends[0]!, false)).toBe(want.winner === null ? 'draw' : null);
  expect(careers(m, mode, R, ev)).toEqual(R.map((_, i) => ({ kills: want.kills[i], deaths: want.deaths[i], result: expected[i] })));
  // Nothing scores after the result.
  const after = run(m, TICK_RATE);
  expect(roundEnds(after)).toHaveLength(0);
  expect(board(m, mode, R)).toEqual(want.board);
}

const run = (m: Match, n: number): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...m.step());
  return out;
};

describe('ME01: the whole final tick counts, then the result', () => {
  for (const reversed of [false, true]) {
    const order = reversed ? 'slots 3, 2, 1, 0' : 'slots 0, 1, 2, 3';
    it(`TDM at 39-39, three falls in one tick (R1 over R0, R2 over R1, R2 over R3), ${order}: Embers 41-40 win`, () => {
      const { m, R } = fixture('tdm', reversed);
      expect(board(m, 'tdm', R)).toEqual([39, 39]);
      falls(m, R[0]!, R[1]!);
      falls(m, R[1]!, R[2]!);
      falls(m, R[3]!, R[2]!);
      const ev = finalTick(m, R);
      expectEnding(m, 'tdm', R, ev, { board: [41, 40], winner: E.id, kills: [0, 1, 2, 0], deaths: [1, 1, 0, 1] });
    });

    it(`DM at 14-14, the same three falls, ${order}: R2 16 wins over R1 15`, () => {
      const { m, R } = fixture('dm', reversed);
      falls(m, R[0]!, R[1]!);
      falls(m, R[1]!, R[2]!);
      falls(m, R[3]!, R[2]!);
      const ev = finalTick(m, R);
      expectEnding(m, 'dm', R, ev, { board: [0, 15, 16, 0], winner: 2, kills: [0, 1, 2, 0], deaths: [1, 1, 0, 1] });
    });

    it(`reciprocal falls at the cap (R1 over R2, R2 over R1), ${order}: TDM 40-40 and DM 15-15 are draws`, () => {
      for (const mode of ['tdm', 'dm'] as const) {
        const { m, R } = fixture(mode, reversed);
        falls(m, R[2]!, R[1]!);
        falls(m, R[1]!, R[2]!);
        const ev = finalTick(m, R);
        expectEnding(m, mode, R, ev, { board: mode === 'tdm' ? [40, 40] : [0, 15, 15, 0], winner: null, kills: [0, 1, 1, 0], deaths: [0, 1, 1, 0] });
      }
    });

    it(`a single fall at the cap (R1 over R0), ${order}: Tide 40-39 (TDM), R1 (DM)`, () => {
      for (const mode of ['tdm', 'dm'] as const) {
        const { m, R } = fixture(mode, reversed);
        falls(m, R[0]!, R[1]!);
        const ev = finalTick(m, R);
        expectEnding(m, mode, R, ev, { board: mode === 'tdm' ? [39, 40] : [0, 15, 14, 0], winner: mode === 'tdm' ? T.id : 1, kills: [0, 1, 0, 0], deaths: [1, 0, 0, 0] });
      }
    });

    it(`three points short with the clock running out, the three falls, ${order}: every credit counts, the higher wins`, () => {
      for (const mode of ['tdm', 'dm'] as const) {
        const { m, R } = fixture(mode, reversed, { scoreLimit: (mode === 'tdm' ? TDM_CAP : DM_CAP) + 2 });
        inner(m).phaseEndTick = m.tick + 1;
        falls(m, R[0]!, R[1]!);
        falls(m, R[1]!, R[2]!);
        falls(m, R[3]!, R[2]!);
        const ev = finalTick(m, R);
        expectEnding(m, mode, R, ev, { board: mode === 'tdm' ? [41, 40] : [0, 15, 16, 0], winner: mode === 'tdm' ? E.id : 2, kills: [0, 1, 2, 0], deaths: [1, 1, 0, 1] });
      }
    });
  }
});

/** `c` is on 0.01 health, burning, its last burn tick credited to `by`. */
function burning(c: Combatant, by: Combatant): void {
  c.health = 0.01;
  c.burnTicks = 1;
  c.statusBy = { by, side: by.faction };
  c.statusWeapon = 'core.flamethrower';
}

describe('ME03: reciprocal status at the cap counts both ways', () => {
  for (const reversed of [false, true]) {
    const order = reversed ? 'slots 3, 2, 1, 0' : 'slots 0, 1, 2, 3';
    it(`R1 and R2 one short, each burning on the other's fire: both score, a draw (TDM 40-40, DM 15-15), ${order}`, () => {
      for (const mode of ['tdm', 'dm'] as const) {
        const { m, R } = fixture(mode, reversed);
        burning(R[1]!, R[2]!);
        burning(R[2]!, R[1]!);
        const ev = finalTick(m, R);
        expectEnding(m, mode, R, ev, { board: mode === 'tdm' ? [40, 40] : [0, 15, 15, 0], winner: null, kills: [0, 1, 1, 0], deaths: [0, 1, 1, 0] });
      }
    });

    it(`control: three points short and the clock running out, the same burns: both score, a draw, ${order}`, () => {
      for (const mode of ['tdm', 'dm'] as const) {
        const { m, R } = fixture(mode, reversed, { scoreLimit: (mode === 'tdm' ? TDM_CAP : DM_CAP) + 2 });
        inner(m).phaseEndTick = m.tick + 1;
        burning(R[1]!, R[2]!);
        burning(R[2]!, R[1]!);
        const ev = finalTick(m, R);
        expectEnding(m, mode, R, ev, { board: mode === 'tdm' ? [40, 40] : [0, 15, 15, 0], winner: null, kills: [0, 1, 1, 0], deaths: [0, 1, 1, 0] });
      }
    });
  }
});

describe("why a match ended as it did (the final board's top line)", () => {
  it('a tie-break is named; no winner is a draw, but not in a mission or a wave match, where everyone is on one side', () => {
    expect(endReason({ e: 'round_end', winner: null, team: E.id, why: 'flag' }, false)).toBe('flag');
    expect(endReason({ e: 'round_end', winner: null, team: null }, false)).toBe('draw');
    expect(endReason({ e: 'round_end', winner: null }, false)).toBe('draw');
    expect(endReason({ e: 'round_end', winner: null }, true)).toBe(null);
    expect(endReason({ e: 'round_end', winner: null, outcome: 'defeat' }, false)).toBe(null);
  });
});
