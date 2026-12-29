import { describe, expect, it } from 'vitest';
import { sideBySide } from '../src/game/twoLayout.ts';
import { seatBoxes } from '../src/game/viewSeats.ts';
import { shorterHalfTan, viewRects } from '../src/game/viewsProbe.ts';

describe('two players: one above the other, or side by side', () => {
  it('automatic is top and bottom up to 2:1 and side by side on a wider window', () => {
    expect(sideBySide(2, 'auto', 1920, 1080)).toBe(false);
    expect(sideBySide(2, 'auto', 2000, 1000)).toBe(false);
    expect(sideBySide(2, 'auto', 2560, 1080)).toBe(true);
    expect(sideBySide(2, 'auto', 3440, 1440)).toBe(true);
  });

  it('automatic is side by side on every phone played by touch, whatever its shape, and by shape on a tablet', () => {
    for (const [w, h] of [[667, 375], [640, 360], [568, 320], [844, 390]] as const) expect(sideBySide(2, 'auto', w, h, true), `${w} x ${h}`).toBe(true);
    expect(sideBySide(2, 'auto', 667, 375)).toBe(false);
    expect(sideBySide(2, 'auto', 1180, 820, true)).toBe(false);
    expect(sideBySide(2, 'stacked', 667, 375, true)).toBe(false);
  });

  it('a choice holds whatever the window, and only two players have one', () => {
    expect(sideBySide(2, 'side', 1280, 720)).toBe(true);
    expect(sideBySide(2, 'stacked', 3440, 1440)).toBe(false);
    for (const n of [1, 3, 4]) expect(sideBySide(n, 'side', 3440, 1440)).toBe(false);
  });

  it('the first view is the left half, the second the right; other counts are laid out as before', () => {
    expect(viewRects(2, true).map((v) => [v.x, v.y, v.width, v.height])).toEqual([[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]]);
    expect(seatBoxes(2, true)).toEqual([{ x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 1 }]);
    for (const n of [1, 3, 4]) expect(viewRects(n, true)).toEqual(viewRects(n));
  });

  it("the scope's marks are measured on the view as drawn: to its shorter side, at the angle a wide view narrows to", () => {
    const tan = Math.tan(0.2 / 2);
    expect(shorterHalfTan(0.2, 16 / 9)).toBeCloseTo(tan);
    expect(shorterHalfTan(0.2, 8 / 9)).toBeCloseTo((tan * 8) / 9);
    expect(shorterHalfTan(0.2, 32 / 9)).toBeCloseTo((tan * 21) / 32);
  });
});
