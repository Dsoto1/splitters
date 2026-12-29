import { describe, expect, it } from 'vitest';
import { FrameWay, beforeFrame, byTheWay, wayBack, writtenFor } from '../src/game/frameFit.ts';

type Rgb = [number, number, number];
/** High's frame on a clear night (exposure, contrast; the grade's middle, highlights, shadows). */
const NIGHT = [1.05, 1.15, 0.9225, 0.99, 1.125, 0.88, 0.0886, 0.0686, 0, -0.176, 0.0731, 0.0717, 0, 0];
const NONE = new Array<number>(14).fill(0);

/** What the frame shows for a colour written (Babylon's imageProcessingFunctions). */
function shown(f: readonly number[], c: Rgb): Rgb {
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const e = c.map((v) => v * f[0]!);
  const a = [0.59719 * e[0]! + 0.35458 * e[1]! + 0.04823 * e[2]!, 0.076 * e[0]! + 0.90834 * e[1]! + 0.01566 * e[2]!, 0.0284 * e[0]! + 0.13383 * e[1]! + 0.83777 * e[2]!].map((v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081));
  const o = [1.60475 * a[0]! - 0.53108 * a[1]! - 0.07367 * a[2]!, -0.10208 * a[0]! + 1.10813 * a[1]! - 0.00605 * a[2]!, -0.00327 * a[0]! - 0.07276 * a[1]! + 1.07602 * a[2]!].map((v) => {
    const x = clamp(v) ** (1 / 2.2);
    return clamp(x + (f[1]! - 1) * (3 * x * x - 2 * x * x * x - x));
  });
  const l = 0.2126 * o[0]! + 0.7152 * o[1]! + 0.0722 * o[2]!;
  const hi = clamp(l * 3 - 1.5);
  const lo = clamp(l * -3 + 1.5);
  const g = [0, 1, 2, 3].map((k) => f[2 + k]! + hi * f[6 + k]! - lo * f[10 + k]!);
  const t = o.map((v, k) => v * g[k]!);
  const m = 0.2126 * t[0]! + 0.7152 * t[1]! + 0.0722 * t[2]!;
  return t.map((v) => clamp(m + (v - m) * g[3]!)) as Rgb;
}
function hue([r, g, b]: Rgb): number {
  const hi = Math.max(r, g, b);
  const d = hi - Math.min(r, g, b);
  return 60 * (hi === r ? (((g - b) / d) % 6 + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4);
}

describe("an effect's colour through High's frame", () => {
  it('the way back undoes the tone map', () => {
    for (const c of [[0.4, 0.3, 0.2], [0.2, 0.2, 0.2], [0.6, 0.35, 0.15], [0.3, 0.5, 0.2]] as Rgb[]) shown(NIGHT, beforeFrame(NIGHT, c)).forEach((v, k) => expect(v).toBeCloseTo(c[k]!, 1.7));
  });

  it('fire stays orange, and nothing is written brighter than it was', () => {
    for (const c of [[1, 0.59, 0.1], [0.87, 0.45, 0.11], [0.94, 0.67, 0.31], [0.88, 0.45, 0.37]] as Rgb[]) {
      const w = writtenFor(NIGHT, c);
      expect(Math.max(...w)).toBeLessThanOrEqual(Math.max(...c) + 1e-9);
      expect(Math.abs(hue(shown(NIGHT, w)) - hue(c)), `${c}`).toBeLessThan(5);
    }
    // White is as bright as it was.
    writtenFor(NIGHT, [1, 1, 1]).forEach((v) => expect(v).toBeCloseTo(1, 6));
  });

  it("the sum's numbers are the ones they were before the fit stopped making arrays for every colour", () => {
    wayBack(NIGHT).slice(0, 6).forEach((v, i) => expect(v).toBeCloseTo([0.7401626353582589,0.13449299507132295,0.06277327126123772,-0.37350605777518986,1.0763175254851323,0.2875302815012444][i]!, 12));
    // And no look leaves anything behind for the next.
    const night = wayBack(NIGHT);
    wayBack(NIGHT.map((v) => v * 1.1));
    expect(wayBack(NIGHT)).toEqual(night);
  });

  it('the short sum keeps the colours of fire, smoke and poison', () => {
    const way = wayBack(NIGHT);
    for (const c of [[1, 0.59, 0.1], [0.87, 0.45, 0.11], [0.94, 0.67, 0.31], [0.88, 0.45, 0.37], [0.63, 0.91, 0], [0.47, 0.16, 0.04], [0.24, 0.24, 0.24], [1, 1, 1]] as Rgb[]) {
      const w = byTheWay(way, c);
      expect(Math.max(...w)).toBeLessThanOrEqual(Math.max(...c) + 1e-9);
      const want = shown(NIGHT, writtenFor(NIGHT, c));
      shown(NIGHT, w).forEach((v, k) => expect(Math.abs(v - want[k]!), `${c}`).toBeLessThan(0.08));
      if (Math.max(...c) - Math.min(...c) > 0.2) expect(Math.abs(hue(shown(NIGHT, w)) - hue(c)), `${c}`).toBeLessThan(11);
    }
  });

  it("a fire's pale core stays bright: near what white can show on High, and no brighter than it was", () => {
    const light = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const way = wayBack(NIGHT);
    for (const c of [[0.99, 0.93, 0.59], [0.97, 0.91, 0.61], [1, 0.94, 0.71]] as Rgb[]) {
      const now = shown(NIGHT, byTheWay(way, c));
      expect(light(now), `${c}`).toBeGreaterThan(0.87 * light(shown(NIGHT, [1, 1, 1])));
      expect(light(now), `${c}`).toBeLessThan(light(shown(NIGHT, c)));
      expect(Math.abs(hue(now) - hue(c)), `${c}`).toBeLessThan(11);
    }
  });

  it('is worked out again only when the look changed, and is off without a tone map', () => {
    const w = new FrameWay();
    expect(w.follow(NONE).version).toBe(0);
    expect(w.follow(NIGHT).version).toBe(1);
    const way = w.way;
    expect(w.follow(NIGHT.map((v) => v + 0.001)).way).toBe(way);
    expect(w.follow(NIGHT.map((v, i) => (i === 2 ? v + 0.05 : v))).version).toBe(2);
    expect(w.way).not.toBe(way);
    expect(w.follow(NONE).version).toBe(0);
    expect(w.follow(NIGHT).version).toBe(3);
  });
});
