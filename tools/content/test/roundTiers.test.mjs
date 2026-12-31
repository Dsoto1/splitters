// Seating tiers bent round a fountain (kit/tiers.mjs; docs/coordination/2026-12-30-round-tiers.md): one centre for every
// tier, sections that meet face to face, ends that close, and boxes that follow what is drawn.
import { describe, expect, it } from 'vitest';
import { KINDS, load, validate } from '../kitprops.mjs';

const { families } = validate(load());
const family = (id) => families.find((f) => f.id === id);
const made = (id, level = 0) => {
  const f = family(id);
  const v = f.variants[0];
  return KINDS[f.generator.kind](v.seed, f.size, { ...f.generator, ...(v.set ?? {}) }, v.look, level);
};
const verts = (m) => Array.from({ length: m.P.length / 3 }, (_, i) => m.P.slice(i * 3, i * 3 + 3));

/** The height of the highest face over (x, z), or 0. */
const topAt = (m) => (x, z) => {
  let y = 0;
  for (let t = 0; t < m.I.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => m.P.slice(m.I[t + k] * 3, m.I[t + k] * 3 + 3));
    const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
    if (Math.abs(area) < 1e-9) continue;
    const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / area;
    const v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / area;
    if (u >= 0 && v >= 0 && u + v <= 1) y = Math.max(y, a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
  }
  return y;
};
const boxTop = (boxes) => (x, z) => Math.max(0, ...boxes.filter((b) => x > b[0] && x < b[3] && z > b[2] && z < b[5]).map((b) => b[4]));

describe('seating tiers round a fountain', () => {
  it('one section, turned a step at a time round its centre, meets the next one exactly, at every level', () => {
    const { at, turn, from, deep, count } = family('kit.seat.tiers_round').generator;
    expect(360 % turn).toBe(0);
    for (const level of [0, 1, 2]) {
      const m = made('kit.seat.tiers_round', level);
      const half = (turn * Math.PI) / 360;
      /** The outline on the end at angle `a`: [distance from the centre, height] of the points on it. */
      const end = (a) => {
        const on = verts(m).map(([x, y, z]) => ({ off: x * Math.cos(a) - (at - z) * Math.sin(a), r: Math.hypot(x, at - z), y }));
        return [...new Set(on.filter((p) => Math.abs(p.off) < 1e-6).map((p) => `${p.r.toFixed(4)} ${p.y.toFixed(4)}`))].sort();
      };
      expect(end(half).length).toBeGreaterThan(count);
      expect(end(half), `level ${level}`).toEqual(end(-half));
      for (const [x, , z] of verts(m)) expect(Math.abs(x) - (at - z) * Math.tan(half)).toBeLessThan(1e-6); // (Nothing past either end.)
      const r = verts(m).map(([x, , z]) => Math.hypot(x, at - z));
      expect(Math.max(...r)).toBeCloseTo(from + deep * count, 4);
    }
  });

  it("the round corner's three tiers have the fountain's own middle as their centre, and its wall and fountain are the old corner's", () => {
    const [now, old] = ['kit.monument.fountain_round', 'kit.monument.fountain_corner'].map(family);
    const { at, tiers: T } = now.generator;
    expect({ at, wall: now.generator.wall }).toEqual({ at: old.generator.at, wall: old.generator.wall });
    const m = made(now.id);
    const y = topAt(m);
    for (let k = 0; k < T.count; k++) for (const deg of [-40, -22, -7, 7, 22, 40]) {
      const a = (deg * Math.PI) / 180;
      const p = (r) => y(r * Math.sin(a), at - r * Math.cos(a));
      // (A flat facet stands up to 1 cm inside the true circle.)
      expect(p(T.from + T.deep * k + 0.05), `tier ${k} at ${deg}°`).toBeCloseTo(T.high * (k + 1), 3);
      if (k === 0) expect(p(T.from - 0.08)).toBe(0);
    }
    // What isn't a tier collides as it did.
    const rest = (f) => made(f.id).boxes.filter((b) => b[2] > at - 6).map(String).sort();
    expect(rest(now)).toEqual(rest(old));
    expect(rest(now).length).toBeGreaterThan(8);
  });

  it('they collide where they are drawn: the same height but within a hand of an edge', () => {
    for (const [id, tolerance] of [['kit.seat.tiers_round', 0.11], ['kit.monument.fountain_round', 0.16]]) {
      const f = family(id);
      const g = f.generator;
      const T = g.tiers ?? g;
      const m = made(id);
      const [drawn, solid] = [topAt(m), boxTop(m.boxes)];
      const half = ((T.turn * (T.sections ?? 1)) / 360) * Math.PI;
      let tried = 0;
      for (let r = T.from - 0.5; r < T.from + T.deep * T.count + 0.5; r += 0.05) for (let a = -half - 0.08; a < half + 0.08; a += 0.011) {
        const edge = Math.min(...Array.from({ length: T.count + 1 }, (_, k) => Math.abs(r - T.from - T.deep * k)), Math.abs(half - Math.abs(a)) * r);
        if (edge < tolerance) continue;
        const [x, z] = [r * Math.sin(a), g.at - r * Math.cos(a)];
        tried++;
        expect(solid(x, z), `${id} at ${r.toFixed(2)} m, ${((a * 180) / Math.PI).toFixed(1)}°`).toBeCloseTo(drawn(x, z), 2);
      }
      expect(tried).toBeGreaterThan(300);
    }
  });
});
