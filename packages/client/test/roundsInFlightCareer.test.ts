import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '@tiletrigger/shared';
import { initNavigation } from '../../shared/src/match.ts';
import { WATCH, ffa } from '../../shared/test/roundsInFlightScene.ts';
import { CareerTally } from '../src/game/careerTally.ts';

/**
 * Audit A3 / BT04: the scoreboard, the kill feed and a person's career agree about a round that was in flight when
 * its shooter's slot changed hands. The career is counted on each person's own page from the match's events
 * (careerTally.ts: `impact` and `kill` by their slot), so the match's own events of the 100 m pistol fixture are fed
 * to the newcomer's tally.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

describe('a round in flight and the career of whoever has its shooter\'s slot (A3 / BT04)', () => {
  it('the newcomer\'s career counts no hit, kill or streak for a round they never fired, as their scoreboard row does', () => {
    const { filler, ann, tom, run } = ffa();
    const slot = ann.slot;
    filler.leave(slot, 1);
    const cid = filler.join('Cid', undefined, 2)!;
    expect(cid.slot).toBe(slot);
    // Cid's page: their tally starts as they join.
    const career = new CareerTally(() => slot, () => true, 0);
    const ev = run(WATCH);
    for (const e of ev) career.event(e);
    expect(tom.alive).toBe(false);
    expect({ shots: career.shots, hits: career.hits, kills: career.kills, best: career.bestStreak }).toEqual({ shots: 0, hits: 0, kills: 0, best: 0 });
    expect({ kills: cid.kills, streak: cid.streak ?? 0 }).toEqual({ kills: career.kills, streak: career.bestStreak });
    // The feed line the scoreboard and the career both follow.
    expect(ev.filter((e) => e.e === 'kill')).toEqual([expect.objectContaining({ killer: null, victim: tom.slot })]);
  });

  it('control: the shooter who stays has the hit and the kill in their career and on the scoreboard', () => {
    const { ann, tom, run, fired } = ffa();
    const career = new CareerTally(() => ann.slot, () => true, 0);
    for (const e of [...fired, ...run(WATCH)]) career.event(e);
    expect(tom.alive).toBe(false);
    expect({ shots: career.shots, hits: career.hits, kills: career.kills, best: career.bestStreak }).toEqual({ shots: 1, hits: 1, kills: 1, best: 1 });
    expect({ kills: ann.kills, streak: ann.streak }).toEqual({ kills: 1, streak: 1 });
  });
});
