import { describe, expect, it } from 'vitest';
import { addCeilingCommand, addSupportsCommand, applyCommand, copySelection, duplicateCommand, groupCommand, loadMap, MapEntity, MAX_MAP_GROUPS, newMapDocument, newTerrain, pasteCommand, serializeMap, ungroupCommand, withCopiedGroups, type MapDocument } from '../src/index.ts';

/** A map holds so many groups (map/schema.ts) and no more: with one over, the file couldn't be opened again. */
const full = (groups = MAX_MAP_GROUPS): MapDocument => {
  const doc = newMapDocument('Full', new Date(0));
  const things = Array.from({ length: groups * 2 + 2 }, (_, i) => ({ id: `thing_${i}`, kind: 'prop' as const, model: 'kit.crate.wood', position: [(i % 40) - 20, 0, Math.floor(i / 40) - 7] as [number, number, number], yaw: 0, scale: 1, solid: true, tint: null }));
  return { ...doc, entities: [...doc.entities, ...things], groups: Array.from({ length: groups }, (_, i) => ({ id: `group_${i}`, members: [`thing_${i * 2}`, `thing_${i * 2 + 1}`] })) };
};
const opens = (doc: MapDocument) => {
  const r = loadMap(serializeMap(doc));
  expect(r.ok ? [] : r.issues.map((i) => i.message)).toEqual([]);
};
const pair = (doc: MapDocument, i: number) => ({ tiles: [], entities: doc.groups![i]!.members });

describe('a map with as many groups as it can hold', () => {
  it('opens', () => opens(full()));

  it('Ctrl+G says why it makes no more', () => {
    const doc = full();
    expect(groupCommand(doc, { tiles: [], entities: ['thing_2048', 'thing_2049'] })).toEqual({ error: expect.stringMatching(/1,024 groups, the most it can hold/) });
    // Two groups put in one: that is one more, too.
    expect('error' in groupCommand(doc, { tiles: [], entities: ['thing_0', 'thing_2'] })).toBe(true);
    const r = ungroupCommand(doc, { tiles: [], entities: ['thing_0'] });
    if ('error' in r) throw new Error(r.error);
    const less = applyCommand(doc, r.command);
    expect('error' in groupCommand(less, { tiles: [], entities: ['thing_2', 'thing_4'] })).toBe(false);
    opens(less);
  });

  it('Duplicate and Paste still copy the things, without a group round them', () => {
    const doc = full();
    const d = duplicateCommand(doc, pair(doc, 0));
    if ('error' in d) throw new Error(d.error);
    const twice = applyCommand(doc, withCopiedGroups(doc, pair(doc, 0), d).command);
    expect(twice.entities).toHaveLength(doc.entities.length + 2);
    opens(twice);
    const clip = copySelection(doc, pair(doc, 0));
    if ('error' in clip) throw new Error(clip.error);
    const p = pasteCommand(doc, clip, [0, 0], 0);
    if ('error' in p) throw new Error(p.error);
    const pasted = applyCommand(doc, p.command);
    expect(pasted.entities).toHaveLength(doc.entities.length + 2);
    opens(pasted);
  });

  it('with room for one, one of two copied is a group again', () => {
    const doc = full(MAX_MAP_GROUPS - 1);
    const sel = { tiles: [], entities: [...doc.groups![0]!.members, ...doc.groups![1]!.members] };
    const d = duplicateCommand(doc, sel);
    if ('error' in d) throw new Error(d.error);
    const after = applyCommand(doc, withCopiedGroups(doc, sel, d).command);
    expect(after.groups).toHaveLength(MAX_MAP_GROUPS);
    opens(after);
  });

  it('Add ceiling and Supports still put their blocks down, without a group round them', () => {
    const doc = full();
    const wall = (id: string, position: [number, number, number], size: [number, number, number]) => MapEntity.parse({ id, kind: 'block', position, size });
    const walls = [wall('wall_0', [60, 1.5, -3], [6, 3, 0.2]), wall('wall_1', [60, 1.5, 3], [6, 3, 0.2]), wall('wall_2', [57, 1.5, 0], [0.2, 3, 6]), wall('wall_3', [63, 1.5, 0], [0.2, 3, 6])];
    const ids = walls.map((w) => w.id);
    const built = applyCommand(doc, { kind: 'addEntities', entities: walls });
    const up = applyCommand({ ...doc, terrain: newTerrain(96) }, { kind: 'addEntities', entities: [wall('slab', [30, 8, 0], [8, 0.3, 8])] });
    for (const [on, r] of [
      [built, addCeilingCommand(built, { tiles: [], entities: ids }, 'skylight')],
      [up, addSupportsCommand(up, { tiles: [], entities: ['slab'] })],
    ] as const) {
      if ('error' in r) throw new Error(r.error);
      const after = applyCommand(on, r.command);
      expect(after.entities.length).toBeGreaterThan(on.entities.length + 1);
      expect(after.groups).toHaveLength(MAX_MAP_GROUPS);
      opens(after);
    }
  });
});
