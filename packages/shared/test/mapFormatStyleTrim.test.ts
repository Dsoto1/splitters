// STYLE-TRIM's two fields (docs/design/art/2026-12-29-style-trim/FORMAT.md): the trim of a style of your own, and the wall
// mark on a block of a set piece of your own. The number is a stand-in, not claimed.
import { describe, expect, it } from 'vitest';
import { LookTrim, MAP_FORMAT_VERSION, SetPieceBlockPart, SetPieceLookDef, TRIM_KINDS, loadMap, mapFormatRefusal, newMapDocument, validateMap, type MapDocument } from '../src/index.ts';

const look = (trim: object) => ({ id: 'my_t', displayName: 'T', roles: {}, building: { trim } });
const block = (faces: unknown) => SetPieceBlockPart.safeParse({ kind: 'block', position: [0, 0, 0], yaw: 0, size: [8, 4, 0.5], wall: { faces } }).success;

describe("the trim of an own style and the wall mark", () => {
  it('a style takes every kind the trim code knows, each in a role or a material; nothing else', () => {
    expect(Object.keys(LookTrim.shape).sort()).toEqual([...TRIM_KINDS].sort());
    const ok = (t: object) => SetPieceLookDef.safeParse(look(t)).success;
    expect(ok({ frieze: { material: 'core.jade_band' }, damp: { role: 'stone', shade: '#8a8a80' }, cornice: { material: 'core.pbr_brick_red', tint: '#ffffff' } })).toBe(true);
    for (const bad of [{ frieze: {} }, { frieze: { role: 'glass' } }, { damp: { role: 'stone', shade: 'dark' } }, { crown: { role: 'trim' } }, { frieze: { role: 'stone', material: 'core.pbr_brick_red' } }]) expect(ok(bad), JSON.stringify(bad)).toBe(false);
  });

  it('a wall names one to four faces, none twice', () => {
    expect([['front'], ['front', 'back', 'left', 'right']].map(block)).toEqual([true, true]);
    expect([[], ['front', 'front'], ['top'], 'front', undefined].map(block)).toEqual([false, false, false, false, false]);
  });

  it('a build older than the number refuses the map, by its number', () => {
    expect(mapFormatRefusal(MAP_FORMAT_VERSION, MAP_FORMAT_VERSION - 1)).toContain(`v${MAP_FORMAT_VERSION}`);
    expect(loadMap({ ...newMapDocument('m', new Date(0)), formatVersion: MAP_FORMAT_VERSION + 1 } as never).ok).toBe(false);
  });

  it('a trim material the game has not got is said', () => {
    const doc = { ...newMapDocument('m', new Date(0)), lookDefs: [look({ frieze: { material: 'core.nothing' }, cornice: { material: 'core.pbr_brick_red' } })] } as unknown as MapDocument;
    expect(validateMap(doc).filter((i) => i.code === 'setpiece.look').map((i) => i.message)).toEqual(['the map\'s look "T" (my_t): its frieze is core.nothing, which is not a material (it is left out)']);
  });
});
