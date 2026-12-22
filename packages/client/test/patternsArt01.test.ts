/**
 * ART01 Natural Terrain: the painters of its library grounds (materials/patterns.ts): Rippled Sand (`ripples`) first,
 * then Red Clay (`clay`) and River Silt (`silt`) below. Our own code: the same pixels every time, 128 px tiles that
 * wrap on all four sides, and a light enough hand that each tile stays one ground colour (static: nothing animated).
 * Rippled Sand: eight ripples running across v with a lit windward face and a darker lee.
 */
import { describe, expect, it } from 'vitest';
import { coreMaterials } from '@tiletrigger/shared';
import { materialPixels, patternSize } from '../src/materials/patterns.ts';

const def = coreMaterials.get('core.rippled_sand')!;
const S = 128;
const px = materialPixels(def, S);
const luma = (x: number, y: number) => { const i = (((y % S) + S) % S * S + (((x % S) + S) % S)) * 4; return 0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!; };
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

describe('Rippled Sand pattern', () => {
  it('is a 128 px tile, opaque, the same every time', () => {
    expect(patternSize(def)).toBe(128);
    expect(px.length).toBe(S * S * 4);
    for (let i = 3; i < px.length; i += 4) expect(px[i]).toBe(255);
    expect(Array.from(materialPixels({ ...def, id: 'core.rippled_sand_again' }, S))).toEqual(Array.from(px));
  });

  it('wraps: no seam where the tile meets itself', () => {
    // The step across each edge is like the steps between neighbouring columns (u) and rows (v) inside the tile.
    const mean = (a: number[]) => a.reduce((t, v) => t + v, 0) / a.length;
    const stepU = (x: number) => mean(Array.from({ length: S }, (_, k) => Math.abs(luma(x, k) - luma(x + 1, k))));
    const stepV = (y: number) => mean(Array.from({ length: S }, (_, k) => Math.abs(luma(k, y) - luma(k, y + 1))));
    const insideU = [20, 40, 60, 80, 100].map(stepU), insideV = [20, 40, 60, 80, 100].map(stepV);
    expect(stepU(S - 1)).toBeLessThan(Math.max(...insideU) * 1.25);
    expect(stepV(S - 1)).toBeLessThan(Math.max(...insideV) * 1.25);
  });

  it('runs eight ripples across the repeat, each with a darker lee', () => {
    // Down a column, the brightness falls sharply (crest to lee) about eight times.
    let drops = 0;
    for (const x of [8, 40, 72, 104]) {
      let last = -9;
      for (let y = 0; y < S; y++) {
        const d = luma(x, y + 2) - luma(x, y);
        if (d < -9 && y - last > 6) { drops++; last = y; }
      }
    }
    expect(drops / 4).toBeGreaterThanOrEqual(6);
    expect(drops / 4).toBeLessThanOrEqual(10);
    // Along the ripples (u) the tile changes far less than across them (v).
    let along = 0, across = 0;
    for (let y = 0; y < S; y += 3) for (let x = 0; x < S; x += 3) { along += Math.abs(luma(x + 2, y) - luma(x, y)); across += Math.abs(luma(x, y + 2) - luma(x, y)); }
    expect(across).toBeGreaterThan(along * 1.5);
  });

  it('stays one sand colour: its mean near the base, a modest value range', () => {
    const [br, bg, bb] = hex(def.base);
    const base = 0.2126 * br! + 0.7152 * bg! + 0.0722 * bb!;
    let s = 0, q = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = luma(x, y); s += v; q += v * v; }
    const mean = s / (S * S), sd = Math.sqrt(q / (S * S) - mean * mean);
    expect(mean).toBeGreaterThan(base * 0.8);
    expect(mean).toBeLessThan(base * 1.02);
    expect(sd / 255).toBeGreaterThan(0.02);
    expect(sd / 255).toBeLessThan(0.09);
  });
});

/**
 * Red Clay (`clay`) and River Silt (`silt`): the painters of the ART01-a study's third round (proto/art01-study
 * 86e9dd6cd; docs/CONTENT_PIPELINE.md, "A new ground"), which lane B measured in play. The figures below are the
 * study's own tiles' (the port paints the same pixels): a change that moves them is a different ground from the one
 * that was measured and looked at, and needs its pictures and lane B's readout again.
 */
const STUDY = [
  // id, the tile's greyscale mean and standard deviation (0..1), and how far each may drift.
  { id: 'core.red_clay', mean: 0.4183, sd: 0.0384, meanTol: 0.004, sdTol: 0.002 },
  { id: 'core.river_silt', mean: 0.3586, sd: 0.0221, meanTol: 0.004, sdTol: 0.001 }, // PROTOTYPE: the flow version (shipped: 0.3466, 0.0056)
] as const;

for (const want of STUDY) {
  const d = coreMaterials.get(want.id)!;
  const p = materialPixels(d, S);
  const l = (x: number, y: number) => { const i = (((y % S) + S) % S * S + (((x % S) + S) % S)) * 4; return (0.2126 * p[i]! + 0.7152 * p[i + 1]! + 0.0722 * p[i + 2]!) / 255; };
  const stats = () => {
    let s = 0, q = 0, lo = 1, hi = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = l(x, y); s += v; q += v * v; lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const mean = s / (S * S);
    return { mean, sd: Math.sqrt(q / (S * S) - mean * mean), lo, hi };
  };

  describe(`${d.displayName} pattern`, () => {
    it('is a 128 px tile, opaque, the same every time', () => {
      expect(patternSize(d)).toBe(128);
      expect(p.length).toBe(S * S * 4);
      for (let i = 3; i < p.length; i += 4) expect(p[i]).toBe(255);
      expect(Array.from(materialPixels({ ...d, id: `${d.id}_again` }, S))).toEqual(Array.from(p));
      // Painting another pattern in between changes nothing (the cell table and the noise hold no state).
      materialPixels({ ...def, id: 'core.rippled_sand_between' }, S);
      expect(Array.from(materialPixels({ ...d, id: `${d.id}_once_more` }, S))).toEqual(Array.from(p));
    });

    it('is the study\'s painter: its greyscale mean and standard deviation are the measured tile\'s', () => {
      const { mean, sd } = stats();
      expect(Math.abs(mean - want.mean)).toBeLessThan(want.meanTol);
      expect(Math.abs(sd - want.sd)).toBeLessThan(want.sdTol);
    });

    it('wraps: no seam where the tile meets itself', () => {
      const mean = (a: number[]) => a.reduce((t, v) => t + v, 0) / a.length;
      const stepU = (x: number) => mean(Array.from({ length: S }, (_, k) => Math.abs(l(x, k) - l(x + 1, k))));
      const stepV = (y: number) => mean(Array.from({ length: S }, (_, k) => Math.abs(l(k, y) - l(k, y + 1))));
      const inside = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110];
      expect(stepU(S - 1)).toBeLessThan(Math.max(...inside.map(stepU)) * 1.25);
      expect(stepV(S - 1)).toBeLessThan(Math.max(...inside.map(stepV)) * 1.25);
    });
  });
}

describe('Red Clay and River Silt beside their neighbours', () => {
  const tile = (id: string) => {
    const d = coreMaterials.get(id)!, p = materialPixels(d, patternSize(d));
    const v: number[] = [];
    for (let i = 0; i < p.length; i += 4) v.push((0.2126 * p[i]! + 0.7152 * p[i + 1]! + 0.0722 * p[i + 2]!) / 255);
    const mean = v.reduce((t, x) => t + x, 0) / v.length;
    return { v, mean, sd: Math.sqrt(v.reduce((t, x) => t + (x - mean) ** 2, 0) / v.length), base: (() => { const [r, g, b] = hex(d.base); return (0.2126 * r! + 0.7152 * g! + 0.0722 * b!) / 255; })() };
  };
  const clay = tile('core.red_clay'), silt = tile('core.river_silt'), sand = tile('core.rippled_sand');

  it('clay has a value range: patches paler than its base and darker, dark cracks in part of the tile only', () => {
    expect(clay.sd).toBeGreaterThan(0.03);
    const paler = clay.v.filter((x) => x > clay.base + 0.02).length / clay.v.length;
    const darker = clay.v.filter((x) => x < clay.base - 0.02).length / clay.v.length;
    expect(paler).toBeGreaterThan(0.15);
    expect(darker).toBeGreaterThan(0.1);
    // Crack cores: well under the accent's own value; a few per cent of the tile, never a net over all of it.
    const cracks = clay.v.filter((x) => x < clay.base * 0.7).length / clay.v.length;
    expect(cracks).toBeGreaterThan(0.002);
    expect(cracks).toBeLessThan(0.06);
  });

  it('silt stays calm and parts from sand and clay by value: darker than both, one tone', () => {
    expect(silt.sd).toBeLessThan(0.025); // PROTOTYPE: 0.01 for the shipped tile
    expect(silt.mean).toBeLessThan(clay.mean - 0.05);
    expect(silt.mean).toBeLessThan(sand.mean - 0.15);
    // And it is the damp one: more shine than the sand or the clay.
    expect(coreMaterials.get('core.river_silt')!.shine).toBeGreaterThan(coreMaterials.get('core.rippled_sand')!.shine! + 0.05);
    expect(coreMaterials.get('core.river_silt')!.shine).toBeGreaterThan(coreMaterials.get('core.red_clay')!.shine! + 0.05);
  });

  it('a pale limestone path stays the lightest ground beside all three', () => {
    const path = tile('core.pbr_limestone');
    for (const g of [clay, silt, sand]) expect(Math.max(...g.v.slice().sort((a, b) => a - b).slice(0, Math.floor(g.v.length * 0.99)))).toBeLessThan(path.base);
  });
});
