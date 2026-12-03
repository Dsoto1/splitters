import { describe, expect, it } from 'vitest';
import { bayer4, fadeDraws, fadeInValue, fadeOutValue } from '../src/game/propFade.ts';

describe('the dither of a prop fade (game/propFade.ts)', () => {
  it('a 4×4 ordered pattern: sixteen distinct thresholds, repeating every 4 pixels', () => {
    const seen = new Set<number>();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) seen.add(bayer4(x + 0.5, y + 0.5));
    expect([...seen].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => (i + 0.5) / 16));
    expect(bayer4(5.5, 9.5)).toBe(bayer4(1.5, 1.5));
  });

  it('every pixel is drawn by exactly one of the two levels at any moment, and changes only once (a dissolve, no blink)', () => {
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const b = bayer4(x, y);
        let changes = 0;
        let last = false;
        for (let f = 0; f <= 18; f++) {
          const t = f / 18;
          const inDraws = fadeDraws(fadeInValue(t), b);
          const outDraws = fadeDraws(fadeOutValue(t), b);
          expect(inDraws !== outDraws).toBe(true);
          if (f > 0 && inDraws !== last) changes++;
          last = inDraws;
        }
        expect(last).toBe(true);
        expect(changes).toBe(1);
      }
    }
    // At the start the old level alone, at the end the new one alone.
    expect(fadeDraws(fadeInValue(0), bayer4(0, 0))).toBe(false);
    expect(fadeDraws(fadeOutValue(1), bayer4(3, 3))).toBe(false);
  });
});
