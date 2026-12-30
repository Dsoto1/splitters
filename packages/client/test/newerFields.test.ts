// STYLE-TRIM (docs/design/art/2026-12-29-style-trim/FORMAT.md, section 3): pieces and styles of your own outside a map carry no
// map format number, so one that uses a newer field is wrapped where it is kept: in this browser, in a file, on the
// clipboard. An older build leaves it alone instead of dropping the field (tried on that build: older-builds.test.ts.txt).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAP_FORMAT_VERSION, NEWER_BUILD, STYLE_TRIM_FORMAT, SetPieceDefinition, SetPieceLookDef, copySelection, loadMap, newMapDocument, parseClipboard, pasteRefusal, serializeMap, type MapDocument } from '@tiletrigger/shared';
import { importSetPieceFile, keepLooksOf, listLooks, listSetPieces, renameLook, saveLook, saveSetPiece, deleteLook, deleteSetPiece, setPieceFile } from '../src/editor/storage.ts';

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  let n = 0;
  vi.spyOn(Date.prototype, 'toISOString').mockImplementation(() => `2026-12-29T00:00:${String(n++).padStart(2, '0')}.000Z`);
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const stored = (k: string) => JSON.parse(kept.get(k) ?? '[]') as { def?: unknown; look?: unknown }[];
const file = (text: string) => new File([text], 'wall.setpiece.json');

const PLAIN = SetPieceLookDef.parse({ id: 'my_jade', displayName: 'Jade', roles: { stone: { material: 'core.pbr_concrete', tint: null } } });
const JADE = SetPieceLookDef.parse({ ...PLAIN, building: { trim: { frieze: { material: 'core.jade_band' }, damp: { role: 'stone', shade: '#8a8a80' } } } });
const wall = (id: string, mark = true): SetPieceDefinition => SetPieceDefinition.parse({ id, displayName: 'Wall', category: 'walls', blurb: 'A wall', family: 'custom', packs: [], footprint: { cells: [[0, 0]], levels: [0, 0] }, mirror: 'free', ports: [], parts: [{ kind: 'block', position: [0, 0, 0], yaw: 0, size: [8, 4, 0.5], material: { role: 'stone' }, ...(mark ? { wall: { faces: ['front', 'back'] } } : {}) }] });

describe('what older builds would cut is wrapped, the rest stored as ever', () => {
  it('My set pieces and My styles: read back whole; an older reader sees neither, nor their ids', () => {
    saveSetPiece(wall('local.marked'));
    saveSetPiece(wall('local.plain', false));
    saveLook(JADE);
    saveLook({ ...PLAIN, id: 'my_plain' });
    expect(listSetPieces().map((s) => s.def)).toEqual([wall('local.plain', false), wall('local.marked')]);
    expect(listLooks().map((s) => s.look)).toEqual([{ ...PLAIN, id: 'my_plain' }, JADE]);
    expect(stored('cs.setpieces').map((s) => s.def)).toEqual([wall('local.plain', false), { needs: STYLE_TRIM_FORMAT, def: wall('local.marked') }]);
    expect(stored('cs.looks').map((s) => s.look)).toEqual([{ ...PLAIN, id: 'my_plain' }, { needs: STYLE_TRIM_FORMAT, look: JADE }]);
    // (As the older reader reads: the entry itself, by the schema.)
    expect(SetPieceDefinition.safeParse(stored('cs.setpieces')[1]!.def).success).toBe(false);
    expect(SetPieceLookDef.safeParse(stored('cs.looks')[1]!.look).success).toBe(false);
  });

  it('updated, renamed and deleted by its id, wrapped or not; the mark taken off, it is stored plainly again', () => {
    saveSetPiece(wall('local.w'));
    saveSetPiece(wall('local.w', false));
    expect(stored('cs.setpieces').map((s) => s.def)).toEqual([wall('local.w', false)]);
    saveSetPiece(wall('local.w'));
    expect(stored('cs.setpieces')).toHaveLength(1);
    deleteSetPiece('local.w');
    expect(stored('cs.setpieces')).toEqual([]);
    saveLook(JADE);
    renameLook(JADE.id, 'Jade house');
    expect(listLooks().map((s) => s.look)).toEqual([{ ...JADE, displayName: 'Jade house' }]);
    expect(stored('cs.looks')[0]!.look).toHaveProperty('needs', STYLE_TRIM_FORMAT);
    deleteLook(JADE.id);
    expect(stored('cs.looks')).toEqual([]);
  });

  it('two of one id (an older page made a second): the newest is listed, and a save leaves one', () => {
    kept.set('cs.looks', JSON.stringify([{ look: PLAIN, savedAt: '2026-01-01' }, { look: { needs: STYLE_TRIM_FORMAT, look: JADE }, savedAt: '2026-01-02' }]));
    expect(listLooks().map((s) => s.look)).toEqual([JADE]);
    saveLook(JADE);
    expect(stored('cs.looks')).toHaveLength(1);
  });

  it('one that needs a newer build than this: not listed, kept as it is, and named on import', async () => {
    const [look, def] = [{ look: { needs: MAP_FORMAT_VERSION + 1, look: JADE }, savedAt: '1' }, { def: { needs: MAP_FORMAT_VERSION + 1, def: wall('local.x') }, savedAt: '1' }];
    kept.set('cs.looks', JSON.stringify([look]));
    kept.set('cs.setpieces', JSON.stringify([def]));
    expect([listLooks(), listSetPieces()]).toEqual([[], []]);
    saveLook({ ...PLAIN, id: 'my_other' });
    saveSetPiece(wall('local.other'));
    expect(stored('cs.looks')).toContainEqual(look);
    expect(stored('cs.setpieces')).toContainEqual(def);
    const r = await importSetPieceFile(file(JSON.stringify({ needs: MAP_FORMAT_VERSION + 1, piece: wall('local.x') })));
    expect([r.defs, r.problems]).toEqual([[], [`piece 1: ${NEWER_BUILD}`]]);
    for (const needs of ['x', null, {}]) expect((await importSetPieceFile(file(JSON.stringify({ needs, piece: wall('local.x') })))).defs).toEqual([]);
  });

  it('a file: wrapped for a marked wall or a style with trim, and read back whole; else the file it always was', async () => {
    const styled = SetPieceDefinition.parse({ ...wall('local.s', false), building: undefined });
    expect(setPieceFile(styled)).toBe(`${JSON.stringify(styled, null, 2)}\n`);
    const marked = JSON.parse(setPieceFile(wall('local.m')));
    expect(marked).toEqual({ needs: STYLE_TRIM_FORMAT, piece: wall('local.m') });
    const r = await importSetPieceFile(file(setPieceFile(wall('local.m'))));
    expect([r.defs, r.problems]).toEqual([[wall('local.m')], []]);
  });

  it('a style kept with a piece: one with the same materials and another trim is another style', () => {
    saveLook(PLAIN);
    const house = { ...wall('local.h', false), building: { roof: 'flat', style: 'my_jade', storeys: [{ z: 0, bays: ['0,0'], stairs: [] }] } } as unknown as SetPieceDefinition;
    expect(keepLooksOf([house], [JADE]).note).toContain('isn’t the one in My styles');
    expect(keepLooksOf([house], [PLAIN]).note).toBe('');
  });
});

describe('on a map', () => {
  const map = (extra: object = {}): MapDocument => {
    const r = loadMap({ ...newMapDocument('m', new Date(0)), setPieceDefs: [wall('local.w')], lookDefs: [JADE], setPieces: [{ id: 'sp_1', piece: 'local.w', x: 4, y: 4, z: 0, rotation: 0, pack: 'my_jade' }], ...extra } as never, undefined, { forEditing: true, openWithErrors: true });
    if (!r.ok) throw new Error(r.issues[0]!.message);
    return r.map;
  };
  const copied = (doc: MapDocument) => {
    const c = copySelection(doc, { tiles: [], entities: [], setPieces: ['sp_1'] });
    if ('error' in c) throw new Error(c.error);
    return c;
  };

  it('both fields are the same after Save and reopen; without them a map of the format before is the same map', () => {
    const doc = map();
    expect([doc.setPieceDefs![0]!.parts[0], doc.lookDefs]).toEqual([wall('local.w').parts[0], [JADE]]);
    expect(map(JSON.parse(serializeMap(doc)) as object)).toEqual(doc);
    const old = { ...(JSON.parse(serializeMap(map({ setPieceDefs: [wall('local.w', false)], lookDefs: [PLAIN] }))) as Record<string, unknown>) };
    const r = loadMap({ ...old, formatVersion: STYLE_TRIM_FORMAT - 1 }, undefined, { forEditing: true, openWithErrors: true });
    expect(r.ok && JSON.parse(serializeMap(r.map))).toEqual(old);
  });

  it('a copy: version 2 with the new fields, 1 without; pasted beside the same style with another trim it is refused', () => {
    const c = copied(map());
    expect([c.version, parseClipboard(JSON.parse(JSON.stringify(c)))]).toEqual([2, c]);
    expect(copied(map({ setPieceDefs: [wall('local.w', false)], lookDefs: [PLAIN] })).version).toBe(1);
    expect(copied(map({ setPieceDefs: [wall('local.w', false)] })).version).toBe(2);
    expect(pasteRefusal(map(), c)).toBeNull();
    expect(pasteRefusal(map({ lookDefs: [PLAIN] }), c)).toContain('a different look of that name');
  });
});
