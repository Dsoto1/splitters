// A curved wall edited in MapMaker: the faces kept between edits are the ones a fresh drawing gives, after the edit and after its undo.
import { describe, expect, it } from 'vitest';
import { buildMapGeometry, updateVisibleFaces, visibleFaces, type RenderFace, type Rotation, type TilePlacement } from '@tiletrigger/shared';
import { makeMap } from '../../shared/test/helpers.ts';

/** All a face is drawn from (its round and its stretch too), in an order that doesn't matter. */
const text = (faces: readonly RenderFace[]) =>
  faces.map((f) => JSON.stringify(f, (_, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 + 0 : v))).sort();
const end = (id: string, x: number, rotation: Rotation = 0, y = 0) => ({ id, tile: 'core.hall_end_round', x, y, z: 0, rotation }) as TilePlacement;
const boxes = (...tiles: TilePlacement[]) => buildMapGeometry(makeMap(tiles, [[-4, 0, -4]]));

describe('a curved wall edited', () => {
  // (Enough round walls elsewhere that an edit keeps most faces instead of starting over.)
  const far = [end('far', 12), ...Array.from({ length: 30 }, (_, i) => end(`far${i}`, 20 + i * 4, (i % 4) as Rotation))];
  const before = [end('a', 0), ...far];
  it.each<[string, TilePlacement[]]>([
    ['turned', [end('a', 0, 1), ...far]],
    ['moved half into another', [end('a', 11), ...far]],
    ['raised', [end('a', 0, 0, 1), ...far]],
    ['taken away', far],
    ['doubled beside it', [end('a', 0), end('b', 1, 2), ...far]],
  ])('%s, and undone: the same as drawn afresh', (_, after) => {
    const [was, now] = [boxes(...before), boxes(...after)];
    const first = updateVisibleFaces(null, was);
    expect(first.faces.some((f) => f.curve)).toBe(true);
    const edited = updateVisibleFaces(first, now);
    expect(edited.full).toBe(false);
    expect(text(edited.faces)).toEqual(text(visibleFaces(now)));
    const undone = updateVisibleFaces(edited, boxes(...before));
    expect(undone.full).toBe(false);
    expect(text(undone.faces)).toEqual(text(visibleFaces(was)));
  });

  it('a wall whose round alone changes is drawn again', () => {
    const was = boxes(...before);
    const now = was.map((b) => (b.curve && b.sourceId === 'a' ? { ...b, curve: { ...b.curve, centre: [b.curve.centre[0] + 0.5, b.curve.centre[1]] as [number, number] } } : b));
    const edited = updateVisibleFaces(updateVisibleFaces(null, was), now);
    expect(edited.full).toBe(false);
    expect(text(edited.faces)).toEqual(text(visibleFaces(now)));
  });
});
