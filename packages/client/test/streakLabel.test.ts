import { describe, expect, it } from 'vitest';
import { streakLabel } from '../src/game/streakLabel.ts';

describe('the kill streak on the status line (every player on the screen, their own)', () => {
  it('says how many and what comes next', () => {
    expect(streakLabel(4, {})).toMatch(/^STREAK 4 · .+ at \d+$/);
    expect(streakLabel(999, null)).toBe('STREAK 999');
  });

  it('says nothing without a streak, or with streaks off', () => {
    expect(streakLabel(0, {})).toBe('');
    expect(streakLabel(4, { killstreaks: false })).toBe('');
  });
});
