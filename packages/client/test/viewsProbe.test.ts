import { describe, expect, it } from 'vitest';
import { viewRects } from '../src/game/viewsProbe.ts';

describe('?views=N, the split screen measuring switch', () => {
  it('two views split top and bottom, the first on top', () => {
    const [top, bottom] = viewRects(2);
    expect([top!.x, top!.y, top!.width, top!.height]).toEqual([0, 0.5, 1, 0.5]);
    expect([bottom!.x, bottom!.y, bottom!.width, bottom!.height]).toEqual([0, 0, 1, 0.5]);
  });

  it('three and four views are quarters, read left to right from the top', () => {
    expect(viewRects(3)).toHaveLength(3);
    const four = viewRects(4);
    expect(four.map((v) => [v.x, v.y])).toEqual([[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]]);
    for (const v of four) expect([v.width, v.height]).toEqual([0.5, 0.5]);
  });

  it('views never overlap and cover the screen (three leave one quarter empty)', () => {
    for (const n of [1, 2, 3, 4]) {
      const area = viewRects(n).reduce((s, v) => s + v.width * v.height, 0);
      expect(area).toBeCloseTo(n === 3 ? 0.75 : 1);
    }
  });
});
