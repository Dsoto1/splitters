import { describe, expect, it } from 'vitest';
import { AT, GAVE, curveAt, curveNumbers, sampleCurve } from '../src/game/muzzleFlash.ts';

/** The curve as it was worked out before its numbers were kept in one array (docs/perf/2026-12-29-garbage-2). */
function before(points: readonly number[][] | null, x: number, fallback: number): number {
  if (!points?.length) return fallback;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  if (x <= first[0]!) return first[1]!;
  if (x >= last[0]!) return last[1]!;
  for (let i = 0; i + 1 < points.length; i++) {
    const [x0, y0, , r0] = points[i] as [number, number, number, number];
    const [x1, y1, l1] = points[i + 1] as [number, number, number, number];
    if (x > x1) continue;
    const d = x1 - x0;
    const t = d > 0 ? (x - x0) / d : 0;
    const c1 = y0 + (r0 * d) / 3;
    const c2 = y1 - (l1 * d) / 3;
    const u = 1 - t;
    return u * u * u * y0 + 3 * u * u * t * c1 + 3 * u * t * t * c2 + t * t * t * y1;
  }
  return last[1]!;
}

describe("a particle's curves, their numbers kept in one array", () => {
  it('give the same to the last digit, and leave where they were asked at alone', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const curves: (number[][] | null)[] = [null, [], [[0.3, 0.7, 0, 0]]];
    for (let k = 0; k < 60; k++) {
      let x = rnd() * 0.2;
      curves.push(Array.from({ length: 2 + Math.floor(rnd() * 5) }, () => [(x += rnd() * 0.3 * (rnd() < 0.1 ? 0 : 1)), rnd() * 3 - 1, rnd() * 8 - 4, rnd() * 8 - 4]));
    }
    for (const c of curves)
      for (let i = 0; i < 200; i++) {
        const x = i === 0 && c?.length ? c[0]![0]! : rnd() * 1.4 - 0.2;
        for (const fallback of [0, 1, Infinity]) {
          curveNumbers[AT] = x;
          curveAt(c, fallback);
          expect(Object.is(curveNumbers[GAVE], before(c, x, fallback))).toBe(true);
          expect(curveNumbers[AT]).toBe(x);
          expect(Object.is(sampleCurve(c, x, fallback), before(c, x, fallback))).toBe(true);
        }
      }
  });
});
