// CL01 (GPT CREATOR-CAPACITY.md): My set pieces and My styles held 64 each (your set pieces and prop groups together 128
// since 27 December 2026, docs/MAPMAKER_BLOCKS.md 2.2). Saving one more used to drop the oldest
// while reporting success, and importing 64 new pieces into a full library left none of the originals. A full
// library now refuses a new item and says so; an update of one already there still saves; nothing is dropped quietly.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyCommand, newMapDocument, placeSetPieceCommand, propGroupUnknown, setPieceFromSelection, type SetPieceDefinition, type SetPieceLookDef } from '@tiletrigger/shared';
import {
  LOOK_LIBRARY_MAX,
  LOOKS_FULL,
  SET_PIECES_FULL,
  SET_PIECE_LIBRARY_MAX,
  importSetPieceFile,
  listLooks,
  listSetPieces,
  saveImportedSetPieces,
  saveLook,
  saveSetPiece,
} from '../src/editor/storage.ts';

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

let store: MemoryStorage;
beforeEach(() => {
  store = new MemoryStorage();
  vi.stubGlobal('localStorage', store);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-19T12:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
/** Each save a second after the last, so "newest first" is well defined. */
const tick = () => vi.setSystemTime(new Date(Date.now() + 1000));

const base = (() => {
  const doc = newMapDocument('t');
  const r = placeSetPieceCommand(doc, 'setpiece.carriageway_1', 3, 3, 0);
  if ('error' in r) throw new Error(r.error);
  const made = setPieceFromSelection(applyCommand(doc, r.command), { tiles: [], entities: [], setPieces: [r.placement.id] }, [3, 3, 0], { displayName: 'Gate House' });
  if ('error' in made) throw new Error(made.error);
  return made.definition;
})();
const piece = (n: number, name = `Piece ${n}`): SetPieceDefinition => ({ ...base, id: `local.p${String(n).padStart(3, '0')}`, displayName: name });
const look = (n: number, name = `Look ${n}`): SetPieceLookDef => ({ id: `my_l${String(n).padStart(3, '0')}`, displayName: name, roles: { glass: 'none' } });
const pieceIds = () => listSetPieces().map((p) => p.def.id).sort();
const lookIds = () => listLooks().map((l) => l.look.id).sort();
const file = (json: unknown) => new File([JSON.stringify(json)], 'pieces.json', { type: 'application/json' });

const fillPieces = () => {
  for (let n = 1; n <= SET_PIECE_LIBRARY_MAX; n++) {
    expect(saveSetPiece(piece(n))).toBe(true);
    tick();
  }
};
const fillLooks = () => {
  for (let n = 1; n <= LOOK_LIBRARY_MAX; n++) {
    expect(saveLook(look(n))).toBe(true);
    tick();
  }
};

describe('CL01: a full library refuses, it never drops what is in it', () => {
  it('holds 128 set pieces and prop groups, and 64 styles', () => expect([SET_PIECE_LIBRARY_MAX, LOOK_LIBRARY_MAX]).toEqual([128, 64]));

  it('a 129th set piece is refused and the 128 kept', () => {
    fillPieces();
    const before = pieceIds();
    expect(saveSetPiece(piece(129))).toBe(false);
    expect(pieceIds()).toEqual(before);
    expect(pieceIds()).not.toContain('local.p129');
  });

  it('a 65th style is refused and the 64 kept', () => {
    fillLooks();
    const before = lookIds();
    expect(saveLook(look(65))).toBe(false);
    expect(lookIds()).toEqual(before);
  });

  it('at capacity, updating a piece or a style already there still saves', () => {
    fillPieces();
    fillLooks();
    expect(saveSetPiece(piece(1, 'Renamed'))).toBe(true);
    expect(listSetPieces().find((p) => p.def.id === 'local.p001')?.def.displayName).toBe('Renamed');
    expect(saveLook(look(1, 'Renamed'))).toBe(true);
    expect(listLooks().find((l) => l.look.id === 'my_l001')?.look.displayName).toBe('Renamed');
    expect(pieceIds()).toHaveLength(SET_PIECE_LIBRARY_MAX);
    expect(lookIds()).toHaveLength(LOOK_LIBRARY_MAX);
  });

  it('importing 128 new pieces into a full library keeps all 128 originals', () => {
    fillPieces();
    const before = pieceIds();
    let saved = 0;
    for (let n = 201; n < 201 + SET_PIECE_LIBRARY_MAX; n++) if (saveSetPiece(piece(n))) saved++;
    expect(saved).toBe(0);
    expect(pieceIds()).toEqual(before);
  });

  it("a file's pieces past 128 are named as left out, not dropped quietly", async () => {
    const list = Array.from({ length: SET_PIECE_LIBRARY_MAX + 6 }, (_, i) => piece(i + 1));
    const r = await importSetPieceFile(file(list));
    expect(r.defs).toHaveLength(SET_PIECE_LIBRARY_MAX);
    expect(r.problems.join(' ')).toMatch(/pieces 129–134 left out/);
  });

  it("Import's count is what was really saved: 10 new into a library with 124 saves 4, says 6 didn't fit, keeps all 124", () => {
    for (let n = 1; n <= 124; n++) saveSetPiece(piece(n));
    const before = pieceIds();
    const defs = Array.from({ length: 10 }, (_, i) => piece(201 + i));
    const r = saveImportedSetPieces(defs, defs.length);
    expect([r.saved, r.full, r.ok]).toEqual([4, 6, false]);
    const after = pieceIds();
    expect(after).toHaveLength(SET_PIECE_LIBRARY_MAX);
    for (const id of before) expect(after).toContain(id);
    expect(after.filter((id) => !before.includes(id))).toHaveLength(r.saved);
    expect(r.note).toMatch(/^Imported 4 of 10 set pieces into My set pieces \(6 didn't fit: Your library of set pieces and prop groups is full \(128\)/);
  });

  it("GPT's repro through Import: as many new pieces as it holds into a full library save none, keep the 128, and say so", () => {
    fillPieces();
    const before = pieceIds();
    const defs = Array.from({ length: SET_PIECE_LIBRARY_MAX }, (_, i) => piece(201 + i));
    const r = saveImportedSetPieces(defs, defs.length);
    expect([r.saved, r.full]).toEqual([0, SET_PIECE_LIBRARY_MAX]);
    expect(pieceIds()).toEqual(before);
    expect(r.note).toMatch(/^Import failed: 128 didn't fit: Your library of set pieces and prop groups is full/);
  });

  it("a file of 134 into an empty library: 128 saved, the note counts 128 of 134 and names the 6 left out", async () => {
    const list = Array.from({ length: SET_PIECE_LIBRARY_MAX + 6 }, (_, i) => piece(i + 1));
    const f = await importSetPieceFile(file(list));
    const r = saveImportedSetPieces(f.defs, f.total, f.problems);
    expect(r.saved).toBe(SET_PIECE_LIBRARY_MAX);
    expect(pieceIds()).toHaveLength(SET_PIECE_LIBRARY_MAX);
    expect(r.note).toMatch(/^Imported 128 of 134 set pieces into My set pieces \(pieces 129–134 left out/);
  });

  it('no message promises more room than there is', () => {
    expect(SET_PIECES_FULL).toMatch(/\(128\)/);
    expect(LOOKS_FULL).toMatch(/\(64\)/);
  });

  it('a file of prop groups goes among those, and one that names a piece the game hasn’t got is left out in plain words', () => {
    const group = (n: number, model = 'kit.seat.chair'): SetPieceDefinition => ({ ...piece(n, `Chairs ${n}`), family: 'groups', parts: [0, 1].map((x) => ({ kind: 'prop' as const, model, position: [x, 0, 0] as [number, number, number], yaw: 0, scale: 1, solid: true, tint: null })) });
    const defs = [group(1), group(2, 'prop.never_made'), group(3)];
    const r = saveImportedSetPieces(defs, defs.length, [], (d) => propGroupUnknown(d));
    expect([r.saved, r.ok]).toEqual([2, true]);
    expect(r.note).toBe('Imported 2 of 3 prop groups into My prop groups (Chairs 2: this version of the game doesn’t have prop.never_made)');
    expect(pieceIds()).toEqual(['local.p001', 'local.p003']);
    // With set pieces in the same file both places are named.
    expect(saveImportedSetPieces([group(4), piece(5)], 2).note).toBe('Imported 2 of 2 pieces into My set pieces and My prop groups');
  });

  it('control: a library with room saves a new piece and a new style', () => {
    for (let n = 1; n < SET_PIECE_LIBRARY_MAX; n++) saveSetPiece(piece(n));
    expect(saveSetPiece(piece(SET_PIECE_LIBRARY_MAX))).toBe(true);
    expect(pieceIds()).toHaveLength(SET_PIECE_LIBRARY_MAX);
    expect(saveLook(look(1))).toBe(true);
  });
});
