import { describe, expect, it } from 'vitest';
import { sheetPictures } from '../palette-sheets.mjs';

const item = (key) => ({ key, hash: `${key}1` });
const groups = [['props-a', ['a1', 'a2', 'a3'].map(item)], ['props-b', ['b1', 'b2'].map(item)]];

describe('the palette’s sheets', () => {
  it('a sheet with a new picture is drawn whole: its old pictures aren’t packed a second time', () => {
    const { take, draw } = sheetPictures(groups, (it) => (it.key === 'a2' ? undefined : `old ${it.key}`));
    expect(draw.map((it) => it.key)).toEqual(['a1', 'a2', 'a3']);
    expect([...take]).toEqual([['b1', 'old b1'], ['b2', 'old b2']]);
  });

  it('a sheet whose pictures are all there is put together from them, nothing drawn', () => {
    const { take, draw } = sheetPictures(groups, (it) => `old ${it.key}`);
    expect(draw).toEqual([]);
    expect(take.size).toBe(5);
  });
});
