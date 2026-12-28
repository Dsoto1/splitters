import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapDocument } from '@tiletrigger/shared';
import { seaAroundWater, seaColour } from '../src/borderCoast.ts';

// The sea past the border and the map's own water in it (borderCoast.ts seaAroundWater): one surface, not two 2 cm apart.
const water = (x: number, z: number, w: number, d: number, liquid = 'water') => ({ id: `w${x}`, kind: 'water', liquid, position: [x, -3, z], size: [w, 3, d] }) as unknown as MapDocument['entities'][number];
/** A flat sea 100 × 100 m about 0, of two triangles, as low as the border draws it beside water whose top is 0. */
const flat = () => ({ p: [-50, -0.05, -50, 50, -0.05, -50, 50, -0.05, 50, -50, -0.05, 50], c: Array.from({ length: 16 }, () => 0.5), i: [0, 1, 2, 0, 2, 3] });
/** Its triangles: middle, height and area. */
const parts = (s: ReturnType<typeof flat>) =>
  Array.from({ length: s.i.length / 3 }, (_, k) => {
    const v = [0, 1, 2].map((n) => s.p.slice(s.i[k * 3 + n]! * 3, s.i[k * 3 + n]! * 3 + 3) as [number, number, number]);
    const [a, b, c] = v as [[number, number, number], [number, number, number], [number, number, number]];
    return { x: (a[0] + b[0] + c[0]) / 3, z: (a[2] + b[2] + c[2]) / 3, y: v.map((q) => q[1]), area: Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2 };
  });
const area = (p: { area: number }[]) => p.reduce((n, q) => n + q.area, 0);

describe('the sea outside round the map’s own water', () => {
  beforeEach(() => vi.stubGlobal('localStorage', { getItem: () => 'high', setItem: () => {}, removeItem: () => {} }));
  afterEach(() => vi.unstubAllGlobals());

  it('is as high as that water beside it, and well under it beneath', () => {
    const sea = flat();
    seaAroundWater(sea, -0.05, [water(20, 0, 30, 20)]);
    const all = parts(sea);
    const under = all.filter((p) => p.x > 5 && p.x < 35 && Math.abs(p.z) < 10);
    const beside = all.filter((p) => !under.includes(p));
    expect(area(under)).toBeCloseTo(600, 6);
    expect(area(beside)).toBeCloseTo(9400, 6);
    for (const p of under) for (const y of p.y) expect(y).toBeLessThan(-2);
    for (const p of beside) for (const y of p.y) expect(y).toBeCloseTo(-0.03, 6);
  });

  it('is cut round two waters, and left alone by a lower one and by lava', () => {
    const sea = flat();
    seaAroundWater(sea, -0.05, [water(-30, 0, 20, 20), water(30, 0, 20, 20)]);
    expect(area(parts(sea).filter((p) => p.y[0]! < -2))).toBeCloseTo(800, 6);
    expect(area(parts(sea))).toBeCloseTo(10000, 6);
    const same = flat();
    seaAroundWater(same, -4, [water(0, 0, 20, 20), water(30, 0, 20, 20, 'lava')]);
    expect(same).toEqual(flat());
  });

  it.each(['low', 'medium'])('stays as it was on %s', (quality) => {
    vi.stubGlobal('localStorage', { getItem: () => quality, setItem: () => {}, removeItem: () => {} });
    const sea = flat();
    seaAroundWater(sea, -0.05, [water(20, 0, 30, 20)]);
    expect(sea).toEqual(flat());
  });

  it('has the colour of the water it meets, the widest one’s if several do', () => {
    const tinted = (w: MapDocument['entities'][number], tint: string) => ({ ...w, tint }) as MapDocument['entities'][number];
    const hex = (level: number, e: MapDocument['entities']) => seaColour([level], e).toHexString().toLowerCase();
    expect(hex(-0.05, [tinted(water(-30, 0, 20, 20), '#112233'), tinted(water(30, 0, 40, 20), '#3e6a5c')])).toBe('#3e6a5c');
    expect(hex(-0.05, [water(20, 0, 30, 20)])).toBe('#3f8fb0');
    // A pond lower down says nothing about the sea.
    expect(hex(-4, [tinted(water(0, 0, 20, 20), '#3e6a5c')])).toBe('#3f8fb0');
  });
});
