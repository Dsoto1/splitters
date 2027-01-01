// "Make unique" on a linked copy's card (docs/MAPMAKER_BLOCKS.md 1.2, landing 2; the rules: shared test makeUnique.test.ts):
// the button where there is a copy to cut loose from, a line in its place where there is none, what it says, and that
// editing in place goes on, on the structure the copy has then. Until then the button stood there greyed out.
import { describe, expect, it, vi } from 'vitest';
import { EditHistory, applyCommand, builtInSetPieces, newMapDocument, openingCommand, roomCommand, type MapDocument, type SetPieceDefinition } from '@tiletrigger/shared';
import type { EditorApp as App } from '../src/editor/editorApp.ts';
import type { SetPieceTools as Tools } from '../src/editor/setPieceTools.ts';
import { El, page, pageDom } from './pageDom.ts';

/** What of MapMaker this test doesn't look at: whatever is asked of it does nothing. */
const idle: unknown = new Proxy(() => undefined, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? () => [][Symbol.iterator]() : idle), set: () => true, apply: () => idle });
const stub = <T extends object>(o: T): T => new Proxy(o, { get: (t, k, r) => (k in t ? Reflect.get(t, k, r) : idle) });
pageDom();
Object.assign(El.prototype, { getContext: () => idle });
vi.stubGlobal('OffscreenCanvas', El);
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string) {
    super('option');
    Object.assign(this, { textContent: label, value });
  }
});
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
const { EditorApp } = await import('../src/editor/editorApp.ts');
const { SetPieceTools } = await import('../src/editor/setPieceTools.ts');
const { copyCard } = await import('../src/editor/copyCard.ts');
const { CopyScope } = await import('../src/editor/copyScope.ts');

const lib = builtInSetPieces();

/** MapMaker with this many linked copies of a Hall bay on the map, named copy0, copy1…; `library`: the ids in My structures. */
function maker(copies: number, library: string[] = []) {
  const start = newMapDocument('Unique');
  const blank: MapDocument = { ...start, classicStructure: { ...start.classicStructure, tiles: [] } };
  const drawn = roomCommand(blank, { x0: 0, y0: 0, x1: 1, y1: 1 }, 0, 'room', lib);
  if ('error' in drawn) throw new Error(drawn.error);
  const one = applyCommand(blank, drawn.command);
  const def: SetPieceDefinition = { ...one.setPieceDefs![0]!, id: 'local.hall_bay', displayName: 'Hall bay' };
  const history = new EditHistory({ ...one, setPieceDefs: [def], setPieces: Array.from({ length: copies }, (_, i) => ({ ...one.setPieces![0]!, id: `copy${i}`, piece: def.id, x: i * 3 })) });
  const said: string[] = [];
  const myPieces = new Map(library.map((id) => [id, { ...def, id }]));
  const app = stub(Object.create(EditorApp.prototype, Object.getOwnPropertyDescriptors({
    history,
    setPieceLib: lib,
    inPlace: null as string | null,
    level: 0,
    selection: { tiles: [], entities: [], setPieces: [] },
    designer: { on: false },
    terrain: stub({ autoPaint: false }),
    pieces: stub({ myPieces }),
    outliner: stub({ flagsRev: 0, shown: (d: MapDocument) => d }),
    saving: { scheduleAutosave: () => undefined },
    view: stub({ seeThrough: null as unknown, seeThroughKey: '' }),
    mapBoxes: () => [],
    updateSelectionVisuals: () => undefined,
    renderLevels: () => undefined,
    adoptSelection: () => false,
    setSelection: () => undefined,
    setLevel: () => undefined,
    setPartPick: () => undefined,
    buildTool: () => undefined,
    toast: (text: string) => void said.push(text),
  })) as App);
  Object.defineProperty(app, 'copyScope', { value: new CopyScope(app) });
  app.refresh(false);
  const tools = Object.assign(Object.create(SetPieceTools.prototype) as Tools, { app, myPieces, placeControls: () => undefined });
  Object.assign(app.pieces, { makeUnique: (id: string) => tools.makeUnique(id) });
  /** The card of one copy, drawn anew. */
  const card = (id: string): El => {
    const el = page.createElement('div') as unknown as El;
    const p = app.placementOf(id)!;
    const top = copyCard(app, p, app.pieceDef(p.piece) as never);
    if (top) el.append(top as unknown as El);
    tools.structureRows(el as unknown as HTMLElement, p, app.pieceDef(p.piece) as never);
    return el;
  };
  return { app, said, card, piece: (id: string) => app.placementOf(id)!.piece };
}
const words = (el: El): string => el.all().map((e) => e.textContent).join(' | ');

describe('Make unique on a copy’s card', () => {
  it('cuts that copy loose, says what it is now, and leaves the others linked', () => {
    const m = maker(3);
    const card = m.card('copy1');
    const unique = card.querySelector('#ed-struct-unique')!;
    expect([unique.textContent, unique.disabled]).toEqual(['Make unique', false]);
    expect(words(card)).toContain('Hall bay · copy 2 of 3');
    unique.click();
    expect([m.piece('copy0'), m.piece('copy1'), m.piece('copy2')]).toEqual(['local.hall_bay', 'local.hall_bay_2', 'local.hall_bay']);
    expect(m.said).toEqual(['This copy is Hall bay 2 now; 2 copies of Hall bay are as before']);
    m.app.history.undo();
    expect([m.piece('copy1'), m.app.doc.setPieceDefs!.length]).toEqual(['local.hall_bay', 1]);
  });

  it('the only copy has a line there, and no button that does nothing', () => {
    const card = maker(1).card('copy0');
    expect([card.querySelector('#ed-struct-unique'), card.querySelector('#ed-copies-one')]).toEqual([null, null]);
    expect(words(card)).toContain('The only copy: a change to it changes nothing else.');
  });

  it('never takes a name your library has: its structure would be offered as this one’s newer version', () => {
    const m = maker(2, ['local.hall_bay_2']);
    m.card('copy1').querySelector('#ed-struct-unique')!.click();
    expect(m.piece('copy1')).toBe('local.hall_bay_3');
    expect(m.said.at(-1)).toBe('This copy is Hall bay 3 now; 1 copy of Hall bay is as before');
    expect(m.card('copy1').querySelector('#ed-struct-update')).toBeNull();
  });

  it('while it is edited in place the edit goes on, on the structure it has then', () => {
    const m = maker(2);
    m.app.editInPlace('copy1');
    expect(m.app.inPlaceHint()).toBe('Editing in place: Hall bay · every change goes to all 2 linked copies · Done (Esc)');
    m.card('copy1').querySelector('#ed-struct-unique')!.click();
    m.app.refresh(false);
    expect([m.app.inPlace, m.app.inPlaceHint()]).toEqual(['copy1', 'Editing in place: Hall bay 2 · the only copy · Done (Esc)']);
    const edges = (id: string) => m.app.pieceDef(m.piece(id))!.building!.storeys[0]!.edges;
    const was = edges('copy0');
    m.app.run('Window', openingAt(m.app.doc));
    expect(edges('copy0')).toBe(was);
    expect(edges('copy1')).not.toEqual(was);
  });
});

/** A window in the west room's place on copy1's south side, edited in place. */
function openingAt(doc: MapDocument) {
  const p = doc.setPieces!.find((q) => q.id === 'copy1')!;
  const r = openingCommand(doc, { bay: [p.x * 2 + (p.bay?.[0] ?? 0), p.y * 2 + (p.bay?.[1] ?? 0)], side: 'S' }, 0, 'window', false, lib, { inPlace: 'copy1' });
  return 'error' in r ? r : r.command;
}
