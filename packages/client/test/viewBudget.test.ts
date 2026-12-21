// Split screen's view budget (game/viewBudget.ts; docs/SPLIT_SCREEN.md section 8) and each seat's own shadow casters
// (game/viewSeats.ts seatShadowCuts).
import { describe, expect, it } from 'vitest';
import { squareWithin, viewBudget } from '../src/game/viewBudget.ts';
import { seatShadowCuts, withinSeatCut } from '../src/game/viewSeats.ts';

describe('the view budget', () => {
  it('one view is the game as it always was; two and four give up what the table says', () => {
    expect(viewBudget(1)).toMatchObject({ bloom: 1, propReach: 1, castersPerView: 12, seatShadowSize: 2048, effects: 1, terrainStep: 1, glassReach: Infinity });
    expect(viewBudget(2)).toMatchObject({ bloom: 0.5, propReach: 0.75, castersPerView: 6, seatShadowSize: 2048, effects: 0.5, terrainStep: 1, glassReach: 150 });
    expect(viewBudget(3)).toEqual(viewBudget(4));
    expect(viewBudget(4)).toMatchObject({ bloom: 0, propReach: 0.5, castersPerView: 4, seatShadowSize: 1024, effects: 0.25, terrainStep: 2, glassReach: 100 });
  });
  it('?perfoff=viewbudget: every view at one view\'s budget', () => {
    expect(viewBudget(4, false)).toEqual(viewBudget(1));
  });
});

describe('each seat its own shadow casters', () => {
  const eyes = [{ x: 0, y: 0, z: 0 }, { x: 100, y: 0, z: 0 }];
  it('a seat in a crowd does not take every caster: the far seat keeps its own nearest', () => {
    // Six characters round the first seat, two round the second.
    const pts = [...Array.from({ length: 6 }, (_, i) => ({ x: i + 1, z: 0 })), { x: 98, z: 0 }, { x: 103, z: 0 }];
    const cuts = seatShadowCuts(eyes, pts, 4);
    expect(cuts[0]).toBe(16);
    // (The second seat's four nearest: its own two, then the crowd's two nearest it.)
    expect(cuts[1]).toBe(95 ** 2);
    const casting = pts.filter((p) => withinSeatCut(eyes, cuts, p.x, p.z));
    expect(casting.map((p) => p.x)).toEqual([1, 2, 3, 4, 5, 6, 98, 103]);
    // The screen's nearest four alone (the rule before): the second seat's two would cast nothing.
    expect(seatShadowCuts([eyes[0]!], pts, 4)[0]).toBe(16);
  });
});

describe('the glass each view draws (squareWithin)', () => {
  it('keeps a chunk any of whose square is within reach, from inside it too', () => {
    // A 32 m square from (0, 0): the camera in it, beside it, and past its far corner.
    expect(squareWithin(0, 0, 32, 10, 10, 100)).toBe(true);
    expect(squareWithin(0, 0, 32, 132, 16, 100)).toBe(true);
    expect(squareWithin(0, 0, 32, 133, 16, 100)).toBe(false);
    expect(squareWithin(0, 0, 32, 32 + 80, 32 + 80, 100)).toBe(false);
    expect(squareWithin(0, 0, 32, 32 + 70, 32 + 70, 100)).toBe(true);
    expect(squareWithin(0, 0, 32, 5000, 5000, Infinity)).toBe(true);
  });
});
