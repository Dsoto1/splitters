import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, SnapshotBinaryDecoder, SnapshotBinaryEncoder, initPhysics, type Faction, type RosterEntry, type ScoreEntry, type SnapshotMessage } from '@tiletrigger/shared';
import { BotFiller, Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { Hud } from '../src/game/hud.ts';
import { teamTotals } from '../src/game/teamTotals.ts';

// HU02: a player who switches team took their kills with them: the scorebar, the board and the announcer summed
// per-player kills under each player's team now. Team Deathmatch's host sends the teams' own points (snapshot
// `tw.ts`, in team order); older hosts don't, and keep the sum.
const teams: Faction[] = [
  { id: 'red', name: 'Red', color: '#f00' },
  { id: 'blue', name: 'Blue', color: '#00f' },
] as Faction[];
const score = (s: number, k: number): ScoreEntry => ({ s, k, d: 0 }) as ScoreEntry;
// Slot 0 made 3 kills for Red, then switched to Blue; slot 1 (Blue) has 1, slot 2 (Red) 2.
const scores = [score(0, 3), score(1, 1), score(2, 2)];
const roster = new Map<number, Pick<RosterEntry, 'team'>>([
  [0, { team: 'blue' }],
  [1, { team: 'blue' }],
  [2, { team: 'red' }],
]);
const ledger = [5, 1];

/** The Hud's own totals (the scorebar's, the board's and the announcer's), with its state set as a snapshot leaves it. */
function hudTotals(state: { ledger?: readonly number[] | null; modeScores?: readonly number[] | null }): Map<string, number> {
  const hud = Object.create(Hud.prototype) as Hud;
  Object.assign(hud, { teams, roster, modeScores: state.modeScores ?? null });
  if (state.ledger !== undefined) hud.setTeamLedger(state.ledger);
  return hud.teamTotals(scores);
}

describe('team totals (HU02)', () => {
  it("a switcher's old kills stay with the team that earned them: the host's ledger", () => {
    expect([...hudTotals({ ledger })]).toEqual([
      ['red', 5],
      ['blue', 1],
    ]);
  });

  it('an older host with no ledger: kills summed under each player’s team now, as before', () => {
    expect([...hudTotals({ ledger: null })]).toEqual([
      ['red', 2],
      ['blue', 4],
    ]);
    expect([...teamTotals(teams, roster, scores, null, null)]).toEqual([
      ['red', 2],
      ['blue', 4],
    ]);
  });

  it("an objective mode's points come first", () => {
    expect([...hudTotals({ ledger, modeScores: [2, 7] })]).toEqual([
      ['red', 2],
      ['blue', 7],
    ]);
  });

  it('a ledger that does not match the teams (a host change mid-reset) falls back to the sum', () => {
    expect([...teamTotals(teams, roster, scores, null, [9])]).toEqual([
      ['red', 2],
      ['blue', 4],
    ]);
  });

  it('no teams: nothing', () => {
    expect(teamTotals(null, roster, scores, null, ledger).size).toBe(0);
  });
});

// The real path: the host's Match, its snapshot through the binary codec, the HUD's totals.
describe('team totals from a real Team Deathmatch snapshot (HU02)', () => {
  beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
  const yard = () => {
    const tiles = [];
    for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
    return makeMap(tiles, [[0, 0, 4], [30, 0, 4], [10, 0, 10], [20, 0, 10]]);
  };
  type Inner = { kill(v: Combatant, k: Combatant | null, w: string): void };
  const kill = (m: Match, killer: Combatant, victim: Combatant, n: number) => {
    for (let i = 0; i < n; i++) {
      // A victim already down stands up first (a death counts once: a body can't be killed again).
      if (!victim.alive) Object.assign(victim, { alive: true, health: victim.maxHealth });
      (m as unknown as Inner).kill(victim, killer, 'core.rifle');
    }
  };
  /** What a client reads: the snapshot through the wire's binary codec, and the roster. */
  const wire = (m: Match) => {
    const msg = new SnapshotBinaryDecoder().decode(new SnapshotBinaryEncoder().encode({ t: 'snapshot', ack: 0, ...m.snapshot([]) } as SnapshotMessage)!)!;
    return { msg, roster: new Map(m.roster().map((r) => [r.slot, r])) };
  };
  const hudFrom = (m: Match, msg: SnapshotMessage, roster: Map<number, RosterEntry>, sendsLedger = true) => {
    const hud = Object.create(Hud.prototype) as Hud;
    Object.assign(hud, { teams: m.teams, roster, modeScores: null });
    hud.setTeamLedger(sendsLedger ? (msg.tw?.ts ?? null) : null);
    return [...hud.teamTotals(msg.score)].map(([, n]) => n);
  };

  it("a switcher's kills stay with the team that earned them; their next kill is the new team's", () => {
    // Lane A's table (matchIntegrity.test.ts): two teams of three, slots 0-4 people, slot 5 a bot on B to balance a switch.
    const m = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [3, 3] }, 3);
    const [A, B] = m.teams!.map((t) => t.id) as [string, string];
    const p = [0, 1, 2, 3, 4].map((i) => m.addHuman(`P${i}`, undefined, i % 2 ? B : A)!);
    new BotFiller(m).rebalance(6);
    const bot = m.slots[5]!;
    kill(m, p[0]!, p[1]!, 5);
    kill(m, p[1]!, p[0]!, 2);
    const before = wire(m);
    expect(hudFrom(m, before.msg, before.roster)).toEqual([5, 2]);
    // Slot 0 switches to B (applied at their next spawn).
    expect(m.switchTeam(0, 1)).toBe(true);
    for (const c of [p[0]!, bot]) {
      c.alive = false;
      c.respawnTick = m.tick;
    }
    for (let i = 0; i < 2; i++) m.step();
    expect(p[0]!.faction).toBe(B);
    const after = wire(m);
    expect(after.msg.tw?.ts).toEqual([5, 2]);
    expect(hudFrom(m, after.msg, after.roster)).toEqual([5, 2]);
    // The old sum (an older host, no ledger) credited B with slot 0's five: the bug the ledger fixes.
    expect(hudFrom(m, after.msg, after.roster, false)).toEqual([0, 7]);
    kill(m, p[0]!, p[2]!, 1);
    const next = wire(m);
    expect(hudFrom(m, next.msg, next.roster)).toEqual([5, 3]);
  });
});
