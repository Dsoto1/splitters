import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { planetMesh } from '../kit/planet.mjs';

const f = JSON.parse(readFileSync(new URL('../../../content/kitprops/planet.json', import.meta.url), 'utf8')).props[0];
const v = f.variants[0];
const m = planetMesh(v.seed, f.size, f.generator, v.look);
// The radius of the disc the map sees.
const [R, mid] = [f.size[1] / 2 / (1 + f.generator.air), f.size[1] / 2];
const at = (i) => [m.P[i * 3], m.P[i * 3 + 1] - mid, m.P[i * 3 + 2]];
const light = (i) => 0.2126 * m.C[i * 3] + 0.7152 * m.C[i * 3 + 1] + 0.0722 * m.C[i * 3 + 2];
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const every = Array.from({ length: m.P.length / 3 }, (_, i) => i);

describe('the far planet', () => {
  it('collides with nothing and fills its size across, seen from the map', () => {
    expect(f.collide).toBe('none');
    const xs = every.map((i) => at(i)[0]);
    expect(Math.max(...xs)).toBeCloseTo(f.size[0] / 2, 1);
    expect(Math.min(...xs)).toBeCloseTo(-f.size[0] / 2, 1);
  });

  it('ends where the map sees its edge: nothing of it stands behind its own curve, the thin air least of all', () => {
    // From `from` radii off its middle, on the +Z side: the ball's edge must be the widest thing seen but for the air round it.
    const ball = R / Math.sin(Math.acos(1 / f.generator.from));
    const eye = Math.max(...every.map((i) => at(i)[2])) + ball * (f.generator.from - 1);
    const wide = (i) => Math.hypot(at(i)[0], at(i)[1]) / (eye - at(i)[2]);
    const disc = every.filter((i) => Math.hypot(at(i)[0], at(i)[1]) <= R * 1.0001);
    const air = every.filter((i) => Math.hypot(at(i)[0], at(i)[1]) > R * 1.0001);
    expect(Math.min(...air.map(wide))).toBeGreaterThan(Math.max(...disc.map(wide)));
  });

  it('shows every face to the map (+Z)', () => {
    let back = 0;
    for (let t = 0; t < m.I.length; t += 3) {
      const [a, b, c] = [at(m.I[t]), at(m.I[t + 1]), at(m.I[t + 2])];
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < -1e-9) back++;
    }
    expect(back).toBe(0);
  });

  it('has a bright side toward its light and a dark one away from it', () => {
    const [lx, ly] = f.generator.light;
    const l = Math.hypot(lx, ly);
    const along = (i) => (at(i)[0] * lx + at(i)[1] * ly) / l / R;
    const disc = every.filter((i) => Math.hypot(at(i)[0], at(i)[1]) < 0.9 * R);
    const day = mean(disc.filter((i) => along(i) > 0.4).map(light));
    const night = mean(disc.filter((i) => along(i) < -0.6).map(light));
    expect(day).toBeGreaterThan(0.12);
    expect(night).toBeLessThan(day / 10);
  });

  it('is brightest at its lit edge, and the air past it ends in the dark of the sky', () => {
    const [lx, ly] = f.generator.light;
    const lit = (i) => at(i)[0] * lx + at(i)[1] * ly > 0.8 * Math.hypot(lx, ly) * Math.hypot(at(i)[0], at(i)[1]);
    const r = (i) => Math.hypot(at(i)[0], at(i)[1]) / R;
    const edge = mean(every.filter((i) => lit(i) && r(i) > 0.995 && r(i) < 1.001).map(light));
    const inside = mean(every.filter((i) => lit(i) && r(i) > 0.4 && r(i) < 0.8).map(light));
    expect(edge).toBeGreaterThan(1.5 * inside);
    expect(Math.max(...every.filter((i) => r(i) > 1 + f.generator.air - 0.001).map(light))).toBeLessThan(0.002);
  });

  it('takes the map’s light evenly: every normal points up', () => {
    expect(every.every((i) => m.N[i * 3 + 1] === 1)).toBe(true);
  });
});
