// DYERS-TOOLS D (docs/design/art/2026-12-30-dyers-tools): one tint, or one material, for the blocks and props selected.
import { describe, expect, it } from 'vitest';
import { applyCommand, invertCommand, loadMap, newMapDocument, selectionFinish, selectionFinishCommand, serializeMap, type MapDocument } from '../src/index.ts';

const block = (id: string, o: object = {}) => ({ id, kind: 'block', position: [0, 0, 0], size: [2, 2, 2], yaw: 0, material: 'core.pbr_limestone', tint: null, ...o });
const doc = (): MapDocument => {
  const d = newMapDocument('finish', new Date(0));
  const r = loadMap({ ...d, entities: [...d.entities, block('rock'), block('brick', { material: 'core.pbr_brick_red', tint: '#ccbbaa' }), block('floor', { material: null }), block('cover', { material: null, paint: 'solids' }), block('field', { field: true, tint: '#5ad8ff' }), { id: 'jars', kind: 'prop', model: 'kit.vessel.urn', position: [4, 0, 4], yaw: 0, scale: 1 }] } as never, undefined, { forEditing: true, openWithErrors: true });
  if (!r.ok) throw new Error(r.issues[0]!.message);
  return r.map;
};
const ALL = ['rock', 'brick', 'floor', 'cover', 'field', 'jars'];
const of = (d: MapDocument, id: string) => d.entities.find((e) => e.id === id) as { material?: string | null; tint?: string | null; paint?: string };

describe('the finish of several things', () => {
  it('a tint goes on every block and prop that can take one, each in its own material', () => {
    const d = doc();
    const after = applyCommand(d, selectionFinishCommand(d, ALL, { tint: '#AA3322' })!);
    expect(['rock', 'brick', 'jars'].map((id) => of(after, id).tint)).toEqual(['#aa3322', '#aa3322', '#aa3322']);
    expect(['rock', 'brick'].map((id) => of(after, id).material)).toEqual(['core.pbr_limestone', 'core.pbr_brick_red']);
    // The theme's paint and a force field's glow are left.
    for (const id of ['floor', 'cover', 'field']) expect(of(after, id)).toEqual(of(d, id));
  });

  it('a material goes on the blocks alone and keeps their tints; the theme\'s paints too', () => {
    const d = doc();
    const after = applyCommand(d, selectionFinishCommand(d, ALL, { material: 'core.stucco' })!);
    expect(['rock', 'brick', 'floor', 'cover'].map((id) => [of(after, id).material, of(after, id).tint ?? null, of(after, id).paint])).toEqual([['core.stucco', null, undefined], ['core.stucco', '#ccbbaa', undefined], ['core.stucco', null, undefined], ['core.stucco', null, undefined]]);
    expect([of(after, 'field'), of(after, 'jars')]).toEqual([of(d, 'field'), of(d, 'jars')]);
    const cover = applyCommand(d, selectionFinishCommand(d, ['rock'], { material: '@solids' })!);
    expect([of(cover, 'rock').material, of(cover, 'rock').paint]).toEqual([null, 'solids']);
  });

  it('is one step, undone to the same file, and nothing at all when nothing changes', () => {
    const d = doc();
    for (const set of [{ tint: '#aa3322' }, { tint: null }, { material: 'core.stucco' }] as const) {
      const cmd = selectionFinishCommand(d, ALL, set)!;
      expect(serializeMap(applyCommand(applyCommand(d, cmd), invertCommand(cmd)))).toBe(serializeMap(d));
    }
    expect(selectionFinishCommand(d, ['rock', 'jars'], { tint: '#ffffff' })).toBeNull();
    expect(selectionFinishCommand(d, ['rock'], { material: 'core.pbr_limestone' })).toBeNull();
    expect(selectionFinishCommand(d, ['floor', 'field'], { tint: '#aa3322' })).toBeNull();
  });

  it('says what they share, and where they differ', () => {
    const d = doc();
    expect(selectionFinish(d, ALL)).toEqual({ blocks: 4, props: 1, themed: 2, material: undefined, tint: undefined });
    expect(selectionFinish(d, ['rock', 'jars'])).toEqual({ blocks: 1, props: 1, themed: 0, material: 'core.pbr_limestone', tint: null });
    expect(selectionFinish(d, ['cover', 'field'])).toEqual({ blocks: 1, props: 0, themed: 1, material: '@solids', tint: undefined });
  });
});
