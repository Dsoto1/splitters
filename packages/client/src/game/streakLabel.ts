import { STREAK_REWARDS, type MatchRules } from '@tiletrigger/shared';

/** "STREAK 4 · Supply Pulse at 5", while streaks are on and the player has one (every player on the screen, their own). */
export function streakLabel(streak: number, rules: Pick<MatchRules, 'killstreaks'> | null | undefined): string {
  if (!streak || rules?.killstreaks === false) return '';
  const next = STREAK_REWARDS.find((r) => r.kills > streak);
  return `STREAK ${streak}${next ? ` · ${next.name} at ${next.kills}` : ''}`;
}
