import { describe, expect, it } from 'vitest';
import type { Faction, RosterEntry, ScoreEntry } from '@tiletrigger/shared';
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
