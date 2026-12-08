import { describe, expect, it } from 'vitest';
import { CardList, ageOut } from '../src/game/patchFire.ts';

describe("the fires' frame without new arrays (big battles step 4)", () => {
  it('ages puffs out in place, in order, as the filter did', () => {
    const make = () => Array.from({ length: 50 }, (_, i) => ({ age: (i % 7) / 7, life: 0.5 + (i % 3) * 0.25, id: i }));
    const a = make();
    const b = make();
    const list = a;
    for (let f = 0; f < 6; f++) {
      ageOut(a, 0.05);
      const want = b.filter((p) => (p.age += 0.05 / p.life) < 1);
      b.length = 0;
      b.push(...want);
      expect(a.map((p) => [p.id, p.age])).toEqual(b.map((p) => [p.id, p.age]));
    }
    expect(a).toBe(list);
  });

  it("keeps a frame's card numbers in one buffer, grown when needed and reused after", () => {
    const l = new CardList();
    const first = l.a;
    for (let i = 0; i < 20; i++) l.push8(i, 1, 2, 3, 4, 5, 6, 7.25);
    expect(l.n).toBe(160);
    expect(l.a).toBe(first);
    for (let i = 0; i < 30; i++) l.push12(i, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0.1);
    const grown = l.a;
    expect(grown).not.toBe(first);
    // What was there before it grew is kept, and float64 as the plain arrays were.
    expect([...l.a.subarray(152, 160)]).toEqual([19, 1, 2, 3, 4, 5, 6, 7.25]);
    expect(l.a[160 + 11]).toBe(0.1);
    l.reset();
    expect(l.n).toBe(0);
    for (let i = 0; i < 30; i++) l.push12(i, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11);
    expect(l.a).toBe(grown);
  });
});
