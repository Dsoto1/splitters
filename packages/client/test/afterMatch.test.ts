import { describe, expect, it } from 'vitest';
import { afterChoices, cardResult, nextPoolMap } from '../src/game/afterMatch.ts';
import type { BoardData, BoardRow } from '../src/game/scoreBoard.ts';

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

  const order = (result: 'win' | 'loss' | 'draw', story = true) => afterChoices({ offline: true, vote: false, edit: null, story, result }).map((x) => (x.primary ? `*${x.id}` : x.id));
  it('won: Back to Story stands first and is the main one', () => {
    expect(order('win')).toEqual(['*am-story', 'am-again']);
    expect(order('win', false)).toEqual(['*am-again', 'am-next', 'am-menu']);
  });

  it('lost: Play again stays first', () => {
    expect(order('loss')).toEqual(['*am-again', 'am-story']);
  });

  it('drawn: Play again stays first', () => {
    expect(order('draw')).toEqual(['*am-again', 'am-story']);
  });

  it('online (friends hosted into it): the host card as ever', () => {
    expect(afterChoices({ offline: false, vote: false, edit: null, story: true }).map((x) => x.id)).toEqual(['am-ready', 'am-menu']);
  });

  const row = (name: string, k: number, me = false) => ({ name, k, me }) as BoardRow;
  const teams = (a: number, b: number): Pick<BoardData, 'kind' | 'groups'> => ({ kind: 'teams', groups: [{ id: 'response', name: 'Response', color: '#0af', score: a, lead: a >= b, rows: [row('You', 3, true)] }, { id: 'hijackers', name: 'Hijackers', color: '#f60', score: b, lead: b >= a, rows: [] }] });

  it('says how the mission ended, with the numbers of the scoreboard in its order', () => {
    expect(cardResult('win', teams(150, 134), true)).toEqual({ title: 'Mission won', kind: 'win', score: [{ name: 'Response', n: 150, color: '#0af' }, { name: 'Hijackers', n: 134, color: '#f60' }] });
    expect(cardResult('loss', teams(131, 150), true)?.title).toBe('Mission lost');
    expect(cardResult('draw', teams(90, 90), true)?.title).toBe('Mission drawn');
  });

  it('everyone for themselves: you and the best of the others, in the order of the board', () => {
    const board: Pick<BoardData, 'kind' | 'groups'> = { kind: 'ffa', groups: [{ id: 'all', name: '', color: '', score: 0, lead: false, rows: [row('Ana', 20), row('Bo', 12), row('Me', 9, true)] }] };
    expect(cardResult('loss', board, true)?.score.map((x) => [x.name, x.n])).toEqual([['Ana', 20], ['You', 9]]);
    board.groups[0]!.rows = [row('Me', 21, true), row('Ana', 20)];
    expect(cardResult('win', board, true)?.score.map((x) => [x.name, x.n])).toEqual([['You', 21], ['Ana', 20]]);
  });

  it('an ordinary match says it too, in its own words, with the same numbers', () => {
    expect(cardResult('win', teams(150, 134), false)).toEqual({ title: 'Match won', kind: 'win', score: [{ name: 'Response', n: 150, color: '#0af' }, { name: 'Hijackers', n: 134, color: '#f60' }] });
    expect(cardResult('loss', teams(131, 150), false)).toMatchObject({ title: 'Match lost', kind: 'loss' });
    expect(cardResult('draw', teams(90, 90), false)).toMatchObject({ title: 'Match drawn', kind: 'draw' });
  });

  it("against the game's own enemies the words alone: there is no second score", () => {
    const coop: Pick<BoardData, 'kind' | 'groups'> = { ...teams(12, 0), kind: 'coop' };
    expect(cardResult('win', coop, false)).toEqual({ title: 'Match won', kind: 'win', score: [] });
    expect(cardResult('loss', coop, false)).toEqual({ title: 'Match lost', kind: 'loss', score: [] });
  });

  it('nothing for a match without a result, a Story match or not', () => {
    for (const story of [true, false]) expect(cardResult('none', teams(0, 0), story)).toBeNull();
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
