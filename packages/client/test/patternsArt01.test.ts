/**
 * ART01 Natural Terrain: the Rippled Sand painter (`ripples`, materials/patterns.ts). Our own code: the same pixels
 * every time, a 128 px tile that wraps on all four sides, eight ripples running across v with a lit windward face
 * and a darker lee, and a light enough hand that the tile stays one sand colour (static: nothing animated).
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
