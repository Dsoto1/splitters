/**
 * City Pavement (`core.city_pavement`, materials/patterns.ts `pavement`): the picture on City Street's and City
 * Crossroads' pavements. Quiet, without direction, wrapping, its tone in the picture itself.
 */
import { describe, expect, it } from 'vitest';
import { coreMaterials, coreCatalog } from '@tiletrigger/shared';
import { materialPixels, patternSize } from '../src/materials/patterns.ts';

const def = coreMaterials.get('core.city_pavement')!;
const S = patternSize(def);
const px = materialPixels(def, S);
const luma = (x: number, y: number) => { const i = ((((y % S) + S) % S) * S + (((x % S) + S) % S)) * 4; return 0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!; };

describe('City Pavement', () => {
  it('is the pavement of both street tiles, and neither borrows the walls\' plaster for it', () => {
    for (const id of ['city.street', 'city.crossroads']) {
      const used = new Set(coreCatalog.get(id)!.solids!.map((s) => s.surface?.material));
      expect([...used].sort(), id).toEqual(['core.city_asphalt', 'core.city_pavement', 'core.city_road_paint']);
    }
  });

  it('is 512 px and wraps both ways', () => {
    expect(S).toBe(512);
    let seam = 0, inside = 0;
    for (let k = 0; k < S; k++) { seam += Math.abs(luma(S - 1, k) - luma(0, k)) + Math.abs(luma(k, S - 1) - luma(k, 0)); inside += Math.abs(luma(255, k) - luma(256, k)) + Math.abs(luma(k, 255) - luma(k, 256)); }
    expect(seam).toBeLessThan(inside * 1.3);
  });

  it('stays quiet: its broad patches within a fifth of its mean, and as uneven across as along', () => {
    const n = 16, step = S / n, cells: number[][] = [];
    for (let r = 0; r < n; r++) { cells.push([]); for (let c = 0; c < n; c++) { let s = 0; for (let y = 0; y < step; y += 2) for (let x = 0; x < step; x += 2) s += luma(c * step + x, r * step + y); cells[r]!.push(s / (step / 2) ** 2); } }
    const all = cells.flat(), mean = all.reduce((a, b) => a + b) / all.length;
    expect(Math.min(...all)).toBeGreaterThan(mean * 0.8);
    expect(Math.max(...all)).toBeLessThan(mean * 1.2);
    expect(Math.max(...all) - Math.min(...all)).toBeGreaterThan(mean * 0.08);
    let across = 0, along = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { across += Math.abs(luma(x, y) - luma(x + 1, y)); along += Math.abs(luma(x, y) - luma(x, y + 1)); }
    expect(across / along).toBeGreaterThan(0.85);
    expect(across / along).toBeLessThan(1.18);
  });
});
