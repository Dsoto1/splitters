import type { Faction, RosterEntry, ScoreEntry } from '@tiletrigger/shared';

/**
 * Team scores for the scorebar, the board and the announcer (HU02): an objective mode's points (snapshot `md.ts`),
 * else Team Deathmatch's ledger from the host (snapshot `tw.ts`, in team order: what each team earned, so a player
 * who switches team doesn't take their kills with them), else, from a host that sends no ledger, kills per team
 * summed from the per-player scores under each player's team now.
 */
export function teamTotals(
  teams: readonly Faction[] | null,
  roster: ReadonlyMap<number, Pick<RosterEntry, 'team'>>,
  scores: readonly ScoreEntry[],
  modeScores: readonly number[] | null,
  ledger: readonly number[] | null,
): Map<string, number> {
  if (!teams) return new Map();
  const ordered = modeScores ?? (ledger && ledger.length === teams.length ? ledger : null);
  if (ordered) return new Map(teams.map((t, i) => [t.id, ordered[i] ?? 0]));
  const out = new Map<string, number>(teams.map((t) => [t.id, 0]));
  for (const s of scores) {
    const t = roster.get(s.s)?.team;
    if (t && out.has(t)) out.set(t, out.get(t)! + Math.max(0, s.k));
  }
  return out;
}
