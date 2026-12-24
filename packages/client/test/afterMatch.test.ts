import { describe, expect, it } from 'vitest';
import { afterChoices, nextPoolMap } from '../src/game/afterMatch.ts';

const ids = (s: Parameters<typeof afterChoices>[0]) => afterChoices(s).map((c) => c.id);

describe('after the match (P5)', () => {
  it('offline: Play again · Next map · Edit a copy in MapMaker · Menu, Play again the main one', () => {
    const c = afterChoices({ offline: true, vote: false, edit: 'copy' });
    expect(c.map((x) => x.label)).toEqual(['Play again', 'Next map', 'Edit a copy in MapMaker', 'Menu']);
    expect(c.filter((x) => x.primary).map((x) => x.id)).toEqual(['am-again']);
  });

  it('offline with the vote open: Next map reads Vote', () => {
    expect(afterChoices({ offline: true, vote: true, edit: null }).map((x) => x.label)).toEqual(['Play again', 'Vote', 'Menu']);
  });

  it('online: Ready (and Vote while it is open) instead of Play again and Next map', () => {
    expect(ids({ offline: false, vote: false, edit: 'copy' })).toEqual(['am-ready', 'am-edit', 'am-menu']);
    expect(ids({ offline: false, vote: true, edit: null })).toEqual(['am-ready', 'am-vote', 'am-menu']);
  });

  it('your own map: Edit in MapMaker; a map MapMaker cannot take: no edit', () => {
    expect(afterChoices({ offline: true, vote: false, edit: 'edit' }).find((c) => c.id === 'am-edit')?.label).toBe('Edit in MapMaker');
    expect(ids({ offline: true, vote: false, edit: null })).not.toContain('am-edit');
  });
});

describe('after a Story match (STORY-RETURN)', () => {
  it('Play again and Back to Story: no ordinary map, no plain Menu', () => {
    const c = afterChoices({ offline: true, vote: false, edit: 'copy', story: true });
    expect(c.map((x) => [x.id, x.label])).toEqual([['am-again', 'Play again'], ['am-story', 'Back to Story'], ['am-edit', 'Edit a copy in MapMaker']]);
    expect(c.filter((x) => x.primary).map((x) => x.id)).toEqual(['am-again']);
  });

  it('online (friends hosted into it): the host card as ever', () => {
    expect(afterChoices({ offline: false, vote: false, edit: null, story: true }).map((x) => x.id)).toEqual(['am-ready', 'am-menu']);
  });
});

describe('Next map with an empty rotation', () => {
  const pool = [
    { map: 'sandgate', max: 16 },
    { map: 'tiny', max: 2 },
    { map: 'canyon', max: 24 },
    { map: 'apex', max: 12 },
  ];

  it('the map after this one in the ballot order, round to the start', () => {
    expect(nextPoolMap(pool, 'sandgate', 1)).toBe('tiny');
    expect(nextPoolMap(pool, 'apex', 1)).toBe('sandgate');
  });

  it('past maps too small for the people here', () => {
    expect(nextPoolMap(pool, 'sandgate', 4)).toBe('canyon');
    expect(nextPoolMap(pool, 'canyon', 20)).toBe(null);
  });

  it('a map not in the pool (your own): the first that fits', () => {
    expect(nextPoolMap(pool, 'mine', 3)).toBe('sandgate');
  });

  it('nothing else: null (this map again)', () => {
    expect(nextPoolMap([{ map: 'sandgate', max: 16 }], 'sandgate', 1)).toBe(null);
    expect(nextPoolMap([], 'sandgate', 1)).toBe(null);
  });
});
