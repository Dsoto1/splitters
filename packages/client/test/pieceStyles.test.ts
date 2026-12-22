// A structure of your own names the style it wears (My styles) and doesn't hold it. Its file (Export… and Import…)
// carries the style along: until 2026-12-22 a structure brought into another browser went to the theme's look.
// Deleting a style says which of your structures wear it: it took the style off them unsaid.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildingDefinition, parseSetPiece, type BuildingData, type SetPieceDefinition, type SetPieceLookDef } from '@tiletrigger/shared';
import { LOOK_LIBRARY_MAX, LOOKS_FULL, deleteLookQuestion, importSetPieceFile, keepLooksOf, listLooks, saveImportedSetPieces, saveLook, saveSetPiece, setPieceFile } from '../src/editor/storage.ts';

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, String(v));
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}
beforeEach(() => vi.stubGlobal('localStorage', new MemoryStorage()));
afterEach(() => vi.unstubAllGlobals());

const look = (id: string, displayName: string, tint: string | null = null): SetPieceLookDef => ({ id, displayName, roles: { stone: { material: 'core.pbr_brick_red', tint } } });
const BRICK = look('my_harbour_brick', 'Harbour Brick', '#cc4411');
const SLATE = look('my_slate', 'Slate', '#445566');
const OTHER = look('my_other', 'Other');
/** A two-storey house; `style` is the building's, `upper` its upper storey's. */
const house = (name: string, style?: string, upper?: string): SetPieceDefinition => {
  const building: BuildingData = {
    roof: 'flat',
    ...(style ? { style } : {}),
    storeys: [0, 1].map((z) => ({ z, bays: ['0,0', '1,0'], ...(z ? {} : { edges: { '0,0:S': 'door' as const } }), stairs: [], ...(z && upper ? { style: upper } : {}) })),
  };
  const r = parseSetPiece({ ...buildingDefinition(`local.${name.toLowerCase().replace(/ /g, '_')}`, name, building), category: 'My structures' });
  if (!r.ok) throw new Error(r.problems.join('; '));
  return r.def;
};
const file = (text: string) => new File([text], 'pieces.json', { type: 'application/json' });
const mine = () => listLooks().map((l) => l.look);

describe("a structure's file takes the styles of your own it wears along", () => {
  it('Export writes the ones it names, each once: the map’s before your library’s', () => {
    const def = house('Harbour Office', SLATE.id, BRICK.id);
    const inMap = { ...BRICK, displayName: 'Harbour Brick (map)' };
    const out = JSON.parse(setPieceFile(def, [inMap, OTHER, BRICK, SLATE]));
    expect(out.looks).toEqual([inMap, SLATE]);
    expect({ ...out, looks: undefined }).toEqual({ ...def, looks: undefined });
  });

  it('a piece that wears none has the file it always had', () => {
    for (const def of [house('Plain House'), house('Medieval House', 'medieval')]) expect(setPieceFile(def, [BRICK, SLATE])).toBe(`${JSON.stringify(def, null, 2)}\n`);
  });

  it('Import reads the piece as it was, and its styles beside it', async () => {
    const def = house('Harbour Office', undefined, BRICK.id);
    const r = await importSetPieceFile(file(setPieceFile(def, [BRICK, SLATE])));
    expect(r.problems).toEqual([]);
    expect(r.defs).toEqual([def]);
    expect(r.looks).toEqual([BRICK]);
  });

  it('untrusted data: a style that can’t be read is named and the piece comes in, one it doesn’t wear stays out', async () => {
    const def = house('Harbour Office', SLATE.id, BRICK.id);
    const r = await importSetPieceFile(file(JSON.stringify({ ...def, looks: [{ id: 'my_slate', roles: 7 }, OTHER, BRICK, 'x'] })));
    expect(r.defs).toEqual([def]);
    expect(r.looks).toEqual([BRICK]);
    expect(r.problems).toEqual(['Harbour Office: 2 of its styles can’t be read']);
    for (const looks of [undefined, null, 'x', {}, 12]) expect((await importSetPieceFile(file(JSON.stringify({ ...def, looks })))).defs).toEqual([def]);
  });

  it('the styles of what was saved go into My styles; the toast says so', async () => {
    const a = house('Harbour Office', undefined, BRICK.id);
    const b = house('Slate House', SLATE.id);
    const bad = house('Broken', OTHER.id);
    const r = await importSetPieceFile(file(JSON.stringify([a, b, bad].map((d) => JSON.parse(setPieceFile(d, [BRICK, SLATE, OTHER]))))));
    const done = saveImportedSetPieces(r.defs, r.total, r.problems, (d) => (d.id === bad.id ? 'no' : null));
    expect(done.ids).toEqual([a.id, b.id]);
    const kept = keepLooksOf(r.defs.filter((d) => done.ids.includes(d.id)), r.looks, 'the file');
    expect(kept).toEqual({ kept: 2, note: ', their styles "Harbour Brick" and "Slate" in My styles' });
    expect(mine().map((l) => l.id).sort()).toEqual([BRICK.id, SLATE.id]);
  });
});

describe('a style that comes with a structure never replaces one of yours', () => {
  it('the same one: nothing to say', () => {
    saveLook(BRICK);
    expect(keepLooksOf([house('Harbour Office', BRICK.id)], [{ ...BRICK, displayName: 'Another name' }])).toEqual({ kept: 0, note: '' });
    expect(mine()).toEqual([BRICK]);
  });

  it('another one under that id: yours stays, and it says so', () => {
    saveLook(BRICK);
    const r = keepLooksOf([house('Harbour Office', BRICK.id)], [{ ...BRICK, roles: { stone: { material: 'core.pbr_brick_old', tint: null } } }], 'the file');
    expect(r).toEqual({ kept: 0, note: ' · its style "Harbour Brick" isn’t the one in My styles: yours stays' });
    expect(mine()).toEqual([BRICK]);
  });

  it('My styles is full: it says where the style still is', () => {
    for (let n = 0; n < LOOK_LIBRARY_MAX; n++) saveLook(look(`my_l${n}`, `Look ${n}`));
    expect(keepLooksOf([house('Harbour Office', BRICK.id)], [BRICK]).note).toBe(` · its style "Harbour Brick" stays in this map only: ${LOOKS_FULL}`);
    expect(keepLooksOf([house('Harbour Office', BRICK.id)], [BRICK], 'the file').note).toBe(` · its style "Harbour Brick" stays in the file only: ${LOOKS_FULL}`);
    expect(mine()).toHaveLength(LOOK_LIBRARY_MAX);
  });
});

describe('Delete asks with your structures in view', () => {
  const q = (...defs: SetPieceDefinition[]) => deleteLookQuestion(BRICK, defs);
  const plain = 'Delete your style "Harbour Brick" from this browser? Maps whose pieces wear it keep their copy.';
  it('none of yours wears it: the question as it was', () => {
    expect(q()).toBe(plain);
    expect(q(house('Plain House'), house('Slate House', SLATE.id))).toBe(plain);
  });
  it('names those that do (their upper storeys too), and what happens to them', () => {
    expect(q(house('Harbour Office', undefined, BRICK.id), house('Plain House'))).toBe(`${plain} "Harbour Office" in My structures wears it too: placed on another map it takes the theme's look.`);
    expect(q(house('A', BRICK.id), house('B', undefined, BRICK.id))).toBe(`${plain} "A" and "B" in My structures wear it too: placed on another map they take the theme's look.`);
    expect(q(...['A', 'B', 'C', 'D', 'E'].map((n) => house(n, BRICK.id)))).toBe(`${plain} "A", "B" and 3 more in My structures wear it too: placed on another map they take the theme's look.`);
  });
  it('a piece saved in the library reads the same', () => {
    saveSetPiece(house('Harbour Office', BRICK.id));
    expect(q(house('Harbour Office', BRICK.id))).toMatch(/"Harbour Office" in My structures/);
  });
});
