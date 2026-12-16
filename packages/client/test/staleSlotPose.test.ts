import { describe, expect, it } from 'vitest';
import type { PlayerSnapshot } from '@tiletrigger/shared';
import { Interpolator } from '../src/game/interpolation.ts';

/**
 * GPT audit N09 (docs/audits/gpt/ARCH-RECOVERY.md on wip/gpt-engine-audit 2749213d; lane B's review:
 * docs/perf/2026-12-15-gpt-arch-review.md). In a big match (interest management, over 32 players) a far player is
 * often "held": left out of a snapshot but still there. The interpolator draws a held slot from the frames that have
 * it, and skips every frame that doesn't, including frames where the slot was neither sent nor held: the player had
 * left. A new occupant of that slot who arrives held is then drawn at the previous occupant's last place until their
 * own first full entry comes.
 *
 * `it.fails`: the defect as it stands on main 6842bdc8. Whoever fixes it turns these into `it` (they then pass).
 */
const at = (s: number, x: number): PlayerSnapshot => ({ s, p: [x, 0, 0], yaw: 0, pitch: 0, alive: 1, g: 1, w: 1, pu: 0 }) as unknown as PlayerSnapshot;

/** Snapshot n: tick 2n, arriving at n/30 s. Slot 0 (the viewer) and slot 2 always; slot 1 as `slot1(n)` says. */
function run(slot1: (n: number) => 'old' | 'gone' | 'held' | 'new', last: number): { n: number; x: number | null }[] {
  const interp = new Interpolator();
  const seen: { n: number; x: number | null }[] = [];
  for (let n = 1; n <= last; n++) {
    const now = (n * 1000) / 30;
    const state = slot1(n);
    const players = [at(0, 0), at(2, 170)];
    if (state === 'old') players.push(at(1, 180));
    if (state === 'new') players.push(at(1, 190));
    interp.push(2 * n, players, [], state === 'held' ? [1] : undefined, now);
    const pose = interp.sample(now).find((p) => p.slot === 1);
    seen.push({ n, x: pose ? pose.x : null });
  }
  return seen;
}

describe('a reused slot after a departure (GPT audit N09)', () => {
  it('draws a held slot through an ordinary hold (the behaviour a fix keeps)', () => {
    // Present 4-7, held 8-11 (still there, left out to save bandwidth), back in full at 12.
    const seen = run((n) => (n < 4 ? 'gone' : n <= 7 ? 'old' : n <= 11 ? 'held' : 'old'), 12);
    // Once drawn, the held player stays drawn where they were (carried from the frames that have them).
    for (const s of seen.filter((s) => s.n >= 8 && s.n <= 11)) expect(s.x).toBe(180);
  });

  it.fails("never draws a slot's new occupant at the previous occupant's place", () => {
    // The old occupant 4-7, nobody 8-11 (neither sent nor held: gone), the new occupant held 12-14, in full at 15.
    const seen = run((n) => (n < 4 ? 'gone' : n <= 7 ? 'old' : n <= 11 ? 'gone' : n <= 14 ? 'held' : 'new'), 16);
    // On main: snapshots 12-14 draw slot 1 at 180 m (the old occupant), then 190 m from 15.
    for (const s of seen.filter((s) => s.n >= 12)) expect(s.x).not.toBe(180);
  });
});
