import { describe, expect, it } from 'vitest';
import { builtInSetPieces, expandSetPieces, MapActions, newMapDocument, type MapEntity } from '@tiletrigger/shared';
import { isCutAway } from '../src/editor/surfaceBoxes.ts';

/** What a click goes through on the level being edited: a building's parts on the levels cut away over it, no other. */
describe('a building’s parts over the level being edited', () => {
  const m = new MapActions({ ...newMapDocument('House', new Date(0)), entities: [] });
  m.doc = { ...m.doc, classicStructure: { ...m.doc.classicStructure, tiles: [] } };
  m.step({ op: 'room', rect: [0, 0, 1, 1] });
  m.step({ op: 'opening', edge: [0, 0, 'S'], style: 'door' });
  const { map } = expandSetPieces(m.doc, builtInSetPieces());
  const blocks = map.entities.filter((e): e is Extract<MapEntity, { kind: 'block' }> => e.kind === 'block');
  const over = (level: number) => blocks.filter((e) => isCutAway(map, e, level));

  it('on the Ground its ceiling is cut away, so a click reaches the things in the room; its floor and walls are not', () => {
    const cut = over(0);
    expect(cut.length).toBeGreaterThan(0);
    // (Slabs whose top is Level 1's floor line, nothing that stands in the room.)
    for (const e of cut) expect(e.position[1] + e.size[1], `${e.id} at ${e.position}`).toBeGreaterThanOrEqual(4);
    const kept = blocks.filter((e) => !cut.includes(e));
    expect(kept.some((e) => e.position[1] < 0.01 && e.size[1] > 2)).toBe(true);
    expect(kept.some((e) => e.position[1] + e.size[1] < 0.01)).toBe(true);
  });

  it('on Level 1 nothing of it is: its roof is what one stands on there', () => expect(over(1)).toEqual([]));

  it('a deck belongs to the storey it stands on, however high it is', () => {
    const slab = over(0)[0]!;
    expect(isCutAway(map, slab, 0, new Map([[slab.id, 0]]))).toBe(false);
  });
});
