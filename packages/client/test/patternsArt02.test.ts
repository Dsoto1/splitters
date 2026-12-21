/**
 * ART02 Architecture & Interiors: the two band finishes' painters (materials/patterns.ts), Jade Stepped Band
 * (`stepped_band`) and Lapis Fan Tile (`fan_tile`). Our own code, the study's pixels (proto/art02-study): the same
 * pixels every time, 128 px tiles that wrap left to right, and both colours taken from the entry, so another entry can
 * restyle the band without new code.
 */
import { describe, expect, it } from 'vitest';
import { coreMaterials, type MaterialDefinition } from '@tiletrigger/shared';
import { materialPixels, patternSize } from '../src/materials/patterns.ts';

const S = 128;
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const at = (px: Uint8Array, x: number, y: number) => { const i = ((((y % S) + S) % S) * S + (((x % S) + S) % S)) * 4; return [px[i]!, px[i + 1]!, px[i + 2]!] as const; };
const luma = (c: readonly number[]) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
/** Nearer the accent than the base (by colour distance). */
const isAccent = (c: readonly number[], def: MaterialDefinition) => {
  const d = (h: string) => { const t = hex(h); return Math.hypot(c[0]! - t[0], c[1]! - t[1], c[2]! - t[2]); };
  return d(def.accent) < d(def.base);
};

for (const id of ['core.jade_band', 'core.lapis_fan']) {
  const def = coreMaterials.get(id)!;
  const px = materialPixels(def, S);

  describe(`${def.displayName} (${id})`, () => {
    it('is a 128 px tile, opaque, the same every time, a stone-impact Tile', () => {
      expect(def.category).toBe('Tile');
      expect(def.surface).toBe('stone');
      expect(patternSize(def)).toBe(128);
      expect(px.length).toBe(S * S * 4);
      for (let i = 3; i < px.length; i += 4) expect(px[i]).toBe(255);
      expect(Array.from(materialPixels({ ...def, id: `${id}_again` }, S))).toEqual(Array.from(px));
    });

    it('wraps left to right: no seam where the tile meets itself', () => {
      let edge = 0, inside = 0;
      for (let y = 0; y < S; y++) { edge += Math.abs(luma(at(px, S - 1, y)) - luma(at(px, 0, y))); inside += Math.abs(luma(at(px, 63, y)) - luma(at(px, 64, y))); }
      expect(edge).toBeLessThanOrEqual(inside * 1.25 + S * 4);
    });

    it('takes both colours from the entry: another accent restyles it, the layout unchanged', () => {
      const other = materialPixels({ ...def, id: `${id}_restyled`, accent: '#7a2a2a' }, S);
      let same = 0, changed = 0;
      for (let y = 0; y < S; y += 2) for (let x = 0; x < S; x += 2) {
        const a = at(px, x, y), b = at(other, x, y);
        if (isAccent(a, def)) { if (a.some((v, k) => v !== b[k])) changed++; } else if (a.every((v, k) => v === b[k])) same++;
      }
      expect(changed).toBeGreaterThan(200);
      expect(same).toBeGreaterThan(200);
    });
  });
}

describe('Jade Stepped Band layout', () => {
  const def = coreMaterials.get('core.jade_band')!;
  const px = materialPixels(def, S);
  const accentShare = (y: number) => { let n = 0; for (let x = 0; x < S; x++) if (isAccent(at(px, x, y), def)) n++; return n / S; };

  it('is one 0.5 m band unit: rules top and bottom, a pyramid that narrows upward (v runs up the wall)', () => {
    expect(def.scale).toBe(0.5);
    expect(accentShare(4)).toBe(1);
    expect(accentShare(S - 5)).toBe(1);
    // Rows are indexed from the tile's first row, which is v near 0 (the foot of the band on a wall).
    const steps = [0.2, 0.4, 0.6, 0.8].map((v) => accentShare(Math.floor(v * S)));
    for (let k = 1; k < steps.length; k++) expect(steps[k]).toBeLessThan(steps[k - 1]!);
    expect(steps[0]).toBeGreaterThan(0.7);
    expect(steps[3]).toBeLessThan(0.35);
  });
});

describe('Lapis Fan Tile layout', () => {
  const def = coreMaterials.get('core.lapis_fan')!;
  const px = materialPixels(def, S);

  it('is ivory tile with fans: the fans about half of it (the approved sample), the mean a light tile', () => {
    let accent = 0, sum = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const c = at(px, x, y); if (isAccent(c, def)) accent++; sum += luma(c); }
    const share = accent / (S * S);
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.7);
    expect(sum / (S * S)).toBeGreaterThan(luma(hex(def.accent)) + 60);
  });

  it('opens each fan upward: the accent above each tile row\'s foot, plain tile just over the foot', () => {
    // 2 × 2 tiles a repeat, 64 px each. Just over a tile's foot is plain tile; across its middle the blades run.
    let low = 0, mid = 0;
    for (const row of [0, 64]) for (let x = 0; x < S; x++) {
      if (isAccent(at(px, x, row + 3), def)) low++;
      if (isAccent(at(px, x, row + 30), def)) mid++;
    }
    expect(low).toBeLessThan(mid / 3);
  });
});
