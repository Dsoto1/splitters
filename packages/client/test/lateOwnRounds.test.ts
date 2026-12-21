/**
 * A late own shot settles its round and draws nothing (lane B review of the splitscreen10 fix, 2026-12-16). A page
 * drawing a frame every second or so got the match's `shot` for a round it already drew in a snapshot over a second
 * old: BR03 stripped it as a visual, so the round record took the shot for one never fired and took its hole away.
 * Kept and marked late (snapshotMerge.ts lateEvents), it must only settle the record: no sound, marker, tracer, splash
 * or hole drawn, so a long stall doesn't fire a burst of the player's own automatic fire (BR03; Reduce flashing).
 */
import { describe, expect, it, vi } from 'vitest';
import type { GameEvent } from '@tiletrigger/shared';
import { OwnRounds, landed, settleLate } from '../src/game/ownRounds.ts';
import type { HoleRef } from '../src/game/impactVisuals.ts';

const hole = (n: number) => ({ n }) as unknown as HoleRef;

function rounds() {
  const holes = { removeHole: vi.fn(), moveHole: vi.fn(() => true) };
  return { holes, own: new OwnRounds(holes) };
}

describe('settleLate: a late own round settles its record and returns nothing to draw', () => {
  it('a late shot keeps the hole its page drew (before: no answer, the hole went)', () => {
    const { holes, own } = rounds();
    const [r] = own.fired(41, 0, [{ x: 3, y: 1, z: 0 }], 1000);
    landed(r!, hole(1));
    const shot = { e: 'shot', s: 1, w: 'pistol', q: 41, from: [0, 1, 0], to: [[3, 1, 0]], hit: [null], pn: [[2, 1, 0]] } as unknown as GameEvent;
    expect(settleLate(shot, own, 1100)).toBeUndefined();
    // (The surface no round of this page reached, `pn`, is not drawn late either.)
    expect(own.tally).toMatchObject({ kept: 1, dropped: 0, drawn: 0 });
    // Past the time an unanswered shot waits, the hole stays: the match's word came.
    own.fired(90, 0, [], 1000 + 5000);
    expect(holes.removeHole).not.toHaveBeenCalled();
  });

  it("a round this page drew stopping on a wall the match's went through keeps its hole (`pn`)", () => {
    const { holes, own } = rounds();
    const [r] = own.fired(12, 0, [{ x: 2, y: 1, z: 0 }], 1000);
    landed(r!, hole(2));
    settleLate({ e: 'shot', s: 1, w: 'revolver', q: 12, from: [0, 1, 0], to: [[6, 1, 0]], hit: [null], pn: [[2, 1, 0]] } as unknown as GameEvent, own, 1100);
    expect(own.tally).toMatchObject({ kept: 1, dropped: 0, drawn: 0 });
    expect(holes.removeHole).not.toHaveBeenCalled();
  });

  it('without settling, the same shot loses its hole (the bug)', () => {
    const { holes, own } = rounds();
    const [r] = own.fired(41, 0, [{ x: 3, y: 1, z: 0 }], 1000);
    landed(r!, hole(1));
    own.fired(90, 0, [], 1000 + 5000);
    expect(holes.removeHole).toHaveBeenCalledTimes(1);
  });

  it('a late impact settles the flying round', () => {
    const { own } = rounds();
    own.fired(7, 0, [{ x: 30, y: 1, z: 0 }], 1000);
    own.shot(7, 0, [{ kind: 'flying' }], [], 1050);
    const impact = { e: 'impact', s: 1, w: 'rifle', q: 7, from: [0, 1, 0], to: [30, 1, 0], hit: null } as unknown as GameEvent;
    expect(settleLate(impact, own, 1200)).toBeUndefined();
    expect(own.tally.kept + own.tally.dropped).toBe(1);
  });

  it("a round nobody on this screen fired (no record), or any other event, does nothing", () => {
    const { own } = rounds();
    expect(() => settleLate({ e: 'shot', s: 5, w: 'pistol', q: 3, from: [0, 0, 0], to: [[1, 0, 0]], hit: [null] } as unknown as GameEvent, null, 0)).not.toThrow();
    settleLate({ e: 'hurt', s: 1 } as unknown as GameEvent, own, 0);
    expect(own.tally).toEqual({ kept: 0, slid: 0, dropped: 0, drawn: 0 });
  });
});
