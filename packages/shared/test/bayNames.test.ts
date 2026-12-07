import { describe, expect, it } from 'vitest';
import { bayFrame, bayFromName, bayName, bayNameAt, bayRangeName, baySize, mapSizeInBays, rowIndex, rowLetters, UNBOUNDED_BAYS } from '../src/editor/bayNames.ts';
import { newTerrain } from '../src/index.ts';

const terrain = (size: number) => ({ bounds: null, terrain: newTerrain(size, 2, [0, 0]) });

describe('bay names (MapMaker 2a)', () => {
  it('letters rows like a spreadsheet', () => {
    expect([0, 1, 25, 26, 27, 51, 52].map(rowLetters)).toEqual(['A', 'B', 'Z', 'AA', 'AB', 'AZ', 'BA']);
    for (const i of [0, 7, 25, 26, 99]) expect(rowIndex(rowLetters(i))).toBe(i);
  });

  it('names a 160 m map 40 × 40 bays, A1 at its north-west corner', () => {
    const doc = terrain(160);
    const f = bayFrame(doc);
    expect([f.cols, f.rows]).toEqual([40, 40]);
    expect(mapSizeInBays(doc)).toBe('40 × 40 bays · 160 × 160 m');
    expect(bayNameAt(doc, -78, 78)).toBe('A1');
    expect(bayNameAt(doc, 78, -78)).toBe('AN40');
    expect(bayNameAt(doc, 78, 78)).toBe('A40');
    expect(bayNameAt(doc, 200, 0)).toBeNull();
  });

  it('turns names back into bays and names a rectangle by its corners', () => {
    const doc = terrain(96);
    const f = bayFrame(doc);
    const at = bayFromName(f, 'c4')!;
    expect(bayName(doc, at[0], at[1])).toBe('C4');
    expect(bayFromName(f, 'ZZ99')).toBeNull();
    expect(bayRangeName(doc, at[0], at[1], at[0] + 2, at[1] - 1)).toBe('C4 to D6');
    expect(bayRangeName(doc, at[0], at[1], at[0], at[1])).toBe('C4');
  });

  it('names the middle 160 m of a map with no boundary', () => {
    const f = bayFrame({ bounds: null, terrain: null });
    expect([f.cols, f.rows]).toEqual([UNBOUNDED_BAYS, UNBOUNDED_BAYS]);
    expect(mapSizeInBays({ bounds: null, terrain: null })).toBeNull();
    expect(bayNameAt({ bounds: null, terrain: null }, 1, 1)).toBe('T21');
  });

  it('says sizes in bays and metres', () => {
    expect(baySize(6, 4)).toBe('6 × 4 bays · 24 × 16 m');
    expect(baySize(1, 1)).toBe('1 × 1 bay · 4 × 4 m');
  });
});
