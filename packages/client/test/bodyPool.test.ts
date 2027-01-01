import { afterEach, describe, expect, it } from 'vitest';
import { BODY_POOL_BIG, BODY_POOL_MOST, BODY_POOL_SMALL, bodyPoolTotal, bodyToDrop } from '../src/game/bodyPool.ts';

describe('body pool size (bodyPool.ts)', () => {
  afterEach(() => {
    delete (globalThis as { __bodyPoolTotal?: number }).__bodyPoolTotal;
  });

  it('keeps 16 in a small match', () => {
    for (const n of [0, 1, 8, 16, 24, 32]) expect(bodyPoolTotal(n, true)).toBe(BODY_POOL_SMALL);
  });

  it('keeps one for every two players in a big match, up to 32, on a phone or tablet or where every life is dealt another look', () => {
    expect(bodyPoolTotal(40, true)).toBe(20);
    expect(bodyPoolTotal(47, true)).toBe(24);
    expect(bodyPoolTotal(63, true)).toBe(BODY_POOL_BIG);
    expect(bodyPoolTotal(64, true)).toBe(BODY_POOL_BIG);
    expect(bodyPoolTotal(200, true)).toBe(BODY_POOL_BIG);
  });

  it('keeps three for every four players on a computer, up to 48, and no more than before in a small match', () => {
    for (const n of [0, 8, 16, 21]) expect(bodyPoolTotal(n, true, true)).toBe(BODY_POOL_SMALL);
    expect(bodyPoolTotal(32, true, true)).toBe(BODY_POOL_SMALL);
    expect(bodyPoolTotal(40, true, true)).toBe(30);
    expect(bodyPoolTotal(63, true, true)).toBe(BODY_POOL_MOST);
    expect(bodyPoolTotal(200, true, true)).toBe(BODY_POOL_MOST);
    expect(BODY_POOL_MOST).toBe(48);
    expect(bodyPoolTotal(64, false, true)).toBe(BODY_POOL_SMALL);
  });

  it('never shrinks as the match grows', () => {
    let last = 0;
    for (let n = 0; n <= 128; n++) {
      const t = bodyPoolTotal(n, true, true);
      expect(t).toBeGreaterThanOrEqual(bodyPoolTotal(n, true));
      expect(t).toBeGreaterThanOrEqual(last);
      last = t;
    }
  });

  it('keeps the old 16 with ?perfoff=bodypool, whatever the match', () => {
    expect(bodyPoolTotal(64, false)).toBe(BODY_POOL_SMALL);
    (globalThis as { __bodyPoolTotal?: number }).__bodyPoolTotal = 24;
    expect(bodyPoolTotal(64, false)).toBe(BODY_POOL_SMALL);
  });

  it("takes a measurement's own size when one is set", () => {
    (globalThis as { __bodyPoolTotal?: number }).__bodyPoolTotal = 24;
    expect(bodyPoolTotal(64, true)).toBe(24);
    expect(bodyPoolTotal(4, true)).toBe(24);
  });
});

describe('which body goes when the pool is full (bodyToDrop)', () => {
  const pool = (...looks: string[]) => new Map(looks.map((look, i) => [`body${i}`, look] as const));

  it("the longest-kept of a look that has another one kept: no look loses its only body while one has two", () => {
    expect(bodyToDrop(pool('abe', 'cat', 'elf', 'cat', 'elf'), true)).toBe('body1');
    expect(bodyToDrop(pool('abe', 'cat', 'elf', 'elf'), true)).toBe('body2');
  });

  it('the longest-kept of all when no look has two, and always with ?perfoff=bodyspare', () => {
    expect(bodyToDrop(pool('abe', 'cat', 'elf'), true)).toBe('body0');
    expect(bodyToDrop(pool('abe', 'cat', 'elf', 'cat'), false)).toBe('body0');
  });

  it('none from an empty pool', () => {
    expect(bodyToDrop(new Map(), true)).toBeUndefined();
  });
});
