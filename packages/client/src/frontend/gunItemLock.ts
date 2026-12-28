import { gunItemState, openPicks } from '@tiletrigger/shared';
import { myUnlockProgress, unlocksActive } from '../careerStats.ts';

/**
 * What a gun item (a sight, a stock, a charm, a finish) still asks of you, for the Armory, the Gunsmith and the pause menu's Loadout. The rules, their words
 * and what counts are lane B's (shared net/gunItems.ts); here is only how the screens say it. In split screen it is the career of whose browser it is, for
 * every seat.
 */
export interface PickLock {
  /** What it asks ("Level 8", "10 wins"), with how far you are where it counts ("10 wins (3 of 10)"). */
  need: string;
  /** How it opens, after its name ("opens with 10 wins, 3 of 10 so far"). */
  opens: string;
  /** Where it counts: how far you are, 0 to 1. */
  far?: number;
}

/** Asks each item in turn against your career as it is now: null, it is yours. */
export function pickLocks(): (id: string) => PickLock | null {
  if (!unlocksActive()) return () => null;
  const you = myUnlockProgress();
  return (id) => {
    const { open, need, count, goal } = gunItemState(id, you);
    if (open) return null;
    if (count === undefined || !goal) return { need, opens: `opens at ${need}` };
    const n = (x: number) => x.toLocaleString('en');
    return { need: `${need} (${n(count)} of ${n(goal)})`, opens: `opens with ${need}, ${n(count)} of ${n(goal)} so far`, far: count / goal };
  };
}

/** The same for one item in a list of them; `waits`: it was picked before and is kept in your list until it opens. */
export const lockedLine = (l: PickLock, waits: boolean): string => `Locked: ${l.need}${waits ? ' · kept for you' : ''}`;

/** Of a list of picks what is on the gun: a locked one stays in the list and waits, its place as if it weren't there. */
export const picksInUse = (picks: Readonly<Record<string, string>>): Readonly<Record<string, string>> => (unlocksActive() ? openPicks(picks, myUnlockProgress()) : picks);
