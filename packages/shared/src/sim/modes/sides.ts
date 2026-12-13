/**
 * Bomb and Hostage Rescue: the sides swap at half (owner, 2026-12-13). The first team attacks (plants the bomb,
 * rescues the hostages) in the first half, the second team in the second; each team keeps its rounds won.
 *
 * Every round of these modes has a winner (no draws), so first to N rounds is decided in at most 2N - 1 rounds; the
 * sides swap after half of those, rounded up: after round ceil((2N - 1) / 2) = N (first to 4: after round 4 of a
 * possible 7; the modes' own standard, first to 7: after round 7 of 13). A match decided by then (N - 0) ends
 * without a swap. Without a score limit there is no half to find, and no swap.
 */
export function sidesSwapAfter(scoreLimit: number): number | null {
  if (!(scoreLimit > 0)) return null;
  const regulation = 2 * scoreLimit - 1;
  return Math.ceil(regulation / 2);
}

/** The attacking team's index (0 or 1) in round `round` (1-based) of a match with this score limit. */
export function attackIndexIn(round: number, scoreLimit: number): 0 | 1 {
  const half = sidesSwapAfter(scoreLimit);
  return half !== null && round > half ? 1 : 0;
}
