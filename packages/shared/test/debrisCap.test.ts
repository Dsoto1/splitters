import { describe, expect, it } from 'vitest';
import { debrisOverCap } from '../src/index.ts';

describe('debris lying about is capped (a busy fight\'s blasts threw hundreds, a body and a draw each)', () => {
  it('takes the oldest chunks over the cap, first thrown first', () => {
    const list = Array.from({ length: 7 }, () => ({}));
    expect(debrisOverCap(list, 5)).toEqual([0, 1]);
    expect(debrisOverCap(list, 7)).toEqual([]);
    expect(debrisOverCap([], 5)).toEqual([]);
  });

  it('neither counts nor takes spent cases and glass shards (capped on their own)', () => {
    const list = [{ shared: true }, {}, { shared: true }, {}, {}, { shared: true }];
    expect(debrisOverCap(list, 3)).toEqual([]);
    expect(debrisOverCap(list, 1)).toEqual([1, 3]);
    expect(debrisOverCap(list, 0)).toEqual([1, 3, 4]);
  });

  it('keeps a burst of a hundred blasts to the cap', () => {
    const list: { shared?: boolean }[] = [];
    for (let blast = 0; blast < 100; blast++) {
      for (let k = 0; k < 12; k++) list.push({});
      const over = new Set(debrisOverCap(list, 160));
      const kept = list.filter((_, i) => !over.has(i));
      list.length = 0;
      list.push(...kept);
    }
    expect(list.length).toBe(160);
  });
});
