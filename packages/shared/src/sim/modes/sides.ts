/**
 * Bomb and Hostage Rescue: the sides swap at half (owner, 2026-12-13). The first team attacks (plants the bomb,
 * rescues the hostages) in the first half, the second team in the second; each team keeps its rounds won.
 *
 * Every round of these modes has a winner (no draws), so first to N is decided in at most 2N - 1 rounds. The sides
 * swap after round N - 1 (owner, 2026-12-13: "swap one round earlier so every hostage match plays both sides"): nobody
 * can reach N in N - 1 rounds, so every match plays both sides (first to 4: after round 3 of a possible 7, a 3-0 too;
 * the modes' own standard, first to 7: after round 6 of 13). First to 1 has no second half: no swap. Without a score
 * limit there is no half to find, and no swap.
 */
export function sidesSwapAfter(scoreLimit: number): number | null {
  if (!(scoreLimit > 1)) return null;
  return scoreLimit - 1;
}

/** The attacking team's index (0 or 1) in round `round` (1-based) of a match with this score limit. */
export function attackIndexIn(round: number, scoreLimit: number): 0 | 1 {
  const half = sidesSwapAfter(scoreLimit);
  return half !== null && round > half ? 1 : 0;
}
