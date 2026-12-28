import { describe, expect, it } from 'vitest';
import { applyCommand, copySelection, duplicateCommand, groupCommand, loadMap, MAX_MAP_GROUPS, newMapDocument, pasteCommand, serializeMap, withCopiedGroups, type MapDocument } from '../src/index.ts';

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
    expect(groupCommand(doc, { tiles: [], entities: ['thing_512', 'thing_513'] })).toEqual({ error: expect.stringMatching(/256 groups, the most it can hold/) });
    // Two groups made one: that is one fewer.
    const r = groupCommand(doc, { tiles: [], entities: ['thing_0', 'thing_2'] });
    if ('error' in r) throw new Error(r.error);
    const after = applyCommand(doc, r.command);
    expect(after.groups).toHaveLength(255);
    opens(after);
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
});
