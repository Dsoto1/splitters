/**
 * Figured Damask (`damask`, materials/patterns.ts): leaves round a fruit in an ogee. The same pixels every time, a tile that
 * wraps both ways, two motifs set half over, both colours from the entry, the figure close to the ground so that it neither
 * shimmers nor shows its repeat from afar; and the older Damask Wallpaper (stripes) as it was.
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { coreMaterials } from '@tiletrigger/shared';
import { materialPixels, patternSize } from '../src/materials/patterns.ts';

const S = 256;
const [red, ivory] = [coreMaterials.get('core.damask_red')!, coreMaterials.get('core.damask_ivory')!];
const luma = (px: Uint8Array, x: number, y: number) => { const i = ((((y % S) + S) % S) * S + (((x % S) + S) % S)) * 4; return 0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!; };
/** The figure alone: black ground, white figure. */
const mask = materialPixels({ ...red, id: 'test.damask_mask', base: '#000000', accent: '#ffffff' }, S);
const on = (x: number, y: number) => luma(mask, x, y) > 128;

describe('Figured Damask', () => {
  it('is a 256 px tile of wall cloth, opaque, the same every time', () => {
    for (const def of [red, ivory]) {
      expect(def).toMatchObject({ pattern: 'damask', category: 'Fabric', surface: 'plaster', scale: 0.8 });
      expect(patternSize(def)).toBe(S);
      const px = materialPixels(def, S);
      for (let i = 3; i < px.length; i += 4) expect(px[i]).toBe(255);
      expect(Buffer.from(materialPixels({ ...def, id: `${def.id}_again` }, S)).equals(Buffer.from(px))).toBe(true);
    }
  });

  it('is drawn about as quickly as the slowest other pattern: the game stands still meanwhile', () => {
    // (It took 4 s a colour, 13 times the graffiti; a ratio, so that a slow machine changes nothing.)
    const ms = (id: string) => {
      const def = coreMaterials.all().find((m) => m.id === id)!;
      return Math.min(...[1, 2, 3].map((k) => { const from = performance.now(); materialPixels({ ...def, id: `test.time_${id}_${k}` }, 128); return performance.now() - from; }));
    };
    expect(ms('core.damask_red') / ms(coreMaterials.all().find((m) => m.pattern === 'graffiti')!.id)).toBeLessThan(6);
  });

  it('wraps both ways: no seam where the tile meets itself', () => {
    let [seamX, seamY, inside] = [0, 0, 0];
    for (let k = 0; k < S; k++) {
      seamX += Math.abs(luma(mask, S - 1, k) - luma(mask, 0, k));
      seamY += Math.abs(luma(mask, k, S - 1) - luma(mask, k, 0));
      for (const at of [37, 90, 151, 214]) inside += (Math.abs(luma(mask, at, k) - luma(mask, at + 1, k)) + Math.abs(luma(mask, k, at) - luma(mask, k, at + 1))) / 8;
    }
    expect(seamX).toBeLessThan(inside * 2);
    expect(seamY).toBeLessThan(inside * 2);
  });

  it('two motifs a repeat, the second half over and half up; each the same left and right, and not upside down', () => {
    let [half, mirror, flip, figure] = [0, 0, 0, 0];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      if (on(x, y)) figure++;
      if (on(x, y) !== on(x + S / 2, y + S / 2)) half++;
      if (on(x, y) !== on(S - 1 - x, y)) mirror++;
      if (on(x, y) !== on(x, S - 1 - y)) flip++;
    }
    const n = S * S;
    expect(half / n).toBeLessThan(0.01);
    expect(mirror / n).toBeLessThan(0.04); // (The edges' smoothing leans a little.)
    expect(flip / n).toBeGreaterThan(0.15);
    expect(figure / n).toBeGreaterThan(0.3);
    expect(figure / n).toBeLessThan(0.6);
  });

  it('is calm: the figure a tone off the ground, and each sixteenth of the tile about as bright as the next', () => {
    for (const def of [red, ivory]) {
      const px = materialPixels(def, S);
      const cells: number[] = [];
      for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
        let sum = 0;
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) sum += luma(px, cx * 64 + x, cy * 64 + y);
        cells.push(sum / 4096);
      }
      expect(Math.max(...cells) - Math.min(...cells), def.id).toBeLessThan(12);
    }
  });

  it('the older Damask Wallpaper is stripes, pixel for pixel as it was', () => {
    const old = coreMaterials.get('core.wallpaper_damask')!;
    expect(old).toMatchObject({ displayName: 'Damask Wallpaper', pattern: 'stripes', base: '#5a1a24', accent: '#44121a', scale: 0.6, shine: 0.05 });
    expect(createHash('sha256').update(materialPixels(old, 128)).digest('hex').slice(0, 16)).toBe('bfef42ef769c7e11');
  });
});
