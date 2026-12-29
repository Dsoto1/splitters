// The marks on the floor (kit.hull.mark_*, tools/content/kit/tricks.mjs) can't flicker, against the floor or against themselves: every level is one plane
// 2 cm over the ground, farther than the depth buffer's step at 180 m, its shapes cut into the patch side by side: none lies over another and none is missing.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { KINDS } from '../kitprops.mjs';
import { closeLayers, depthStep, onePlane } from '../kit/coplanar.mjs';

const marks = JSON.parse(readFileSync(new URL('../../../content/kitprops/hull.json', import.meta.url), 'utf8')).props.filter((p) => p.generator.kind === 'floormark');

test('there are four marks', () => expect(marks.map((p) => p.generator.mark).sort()).toEqual(['cross', 'dashes', 'round', 'warning']));

test.each(marks.flatMap((p) => p.variants.flatMap((v) => p.lods.map((_, level) => [`${p.id}#${v.name}, level ${level}`, p, v, level]))))('%s lies in one plane, clear of the floor', (_name, p, v, level) => {
  const m = KINDS.floormark(v.seed, p.size, p.generator, v.look, level);
  const [w, high, d] = p.size;
  const V = (i) => m.P.slice(i * 3, i * 3 + 3);
  let area = 0;
  for (let i = 0; i < m.I.length; i += 3) {
    const [a, b, c] = [V(m.I[i]), V(m.I[i + 1]), V(m.I[i + 2])];
    if ([a, b, c].some((q) => q[1] < high - 1e-6)) continue; // (the slope round it)
    const twice = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    expect(twice, 'faces up').toBeGreaterThan(0);
    area += twice / 2;
  }
  // As much paint and patch as the patch is large: nothing twice, no hole. (Two outlines over each other would be more.)
  // (The patch ends 12 mm inside its edge, where the slope begins.)
  expect(Math.abs(area / ((w - 0.024) * (d - 0.024)) - 1)).toBeLessThan(0.002);
  // Every edge inside the patch belongs to two triangles, corner on corner: no speck of the floor shows between two of them.
  const edges = new Map();
  const key = (i) => V(m.I[i]).map((q) => q.toFixed(5)).join();
  for (let i = 0; i < m.I.length; i += 3) for (let k = 0; k < 3; k++) { const e = [key(i + k), key(i + ((k + 1) % 3))].sort().join('|'); edges.set(e, (edges.get(e) ?? 0) + 1); }
  expect([...edges].filter(([, n]) => n !== 2).length, 'edges with one side only: the outline').toBe(4);
  expect(onePlane(m)).toEqual([]);
  expect(closeLayers(m, high * 0.95)).toEqual([]);
  expect(high).toBeGreaterThan(depthStep(180));
});
