// The Structure Designer and Undo. Its name for the structure is kept beside the edits, so Undo after typing one took
// back the edit before it and left the name (DESIGNER-UNDO-NAME). And Undo on the map takes a Save back from its copies,
// not from My structures, which nothing said (UNDO-AHEAD).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EditHistory, builtInSetPieces, newMapDocument, roomCommand, type EditCommand } from '@tiletrigger/shared';
import type { EditorApp as App } from '../src/editor/editorApp.ts';
import { FakeElement } from './fakeDom.ts';

/** What of MapMaker this test doesn't look at: whatever is asked of it does nothing. */
const idle: unknown = new Proxy(() => undefined, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? () => [][Symbol.iterator]() : idle), set: () => true, apply: () => idle, construct: () => idle as object });
const stub = <T extends object>(o: T): T => new Proxy(o, { get: (t, k, r) => (k in t ? Reflect.get(t, k, r) : idle) });
const page = new Map<string, FakeElement>();
const byId = (id: string) => page.get(id) ?? page.set(id, new FakeElement('div')).get(id)!;
const kept = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
vi.stubGlobal('document', { createElement: (tag: string) => new FakeElement(tag), getElementById: byId, querySelector: () => null, querySelectorAll: () => [] });
vi.stubGlobal('window', { devicePixelRatio: 1, addEventListener: () => undefined, removeEventListener: () => undefined });
vi.mock('virtual:map-index', () => ({ default: [] }));
vi.mock('../src/editor/designerVisuals.ts', () => ({ DesignerVisuals: class { show() {} hide() {} frame() {} } }));
const { StructureDesigner } = await import('../src/editor/structureDesigner.ts');
const { EditorApp } = await import('../src/editor/editorApp.ts');
const { listSetPieces } = await import('../src/editor/storage.ts');

/** MapMaker with a new structure open in the designer. */
function designing() {
  const map = new EditHistory(newMapDocument('a map'));
  const said: string[] = [];
  const pieces = stub({ myLooks: new Map(), myPieces: new Map(), loadMyPieces: () => void (pieces.myPieces = new Map(listSetPieces().map((s) => [s.def.id, s.def]))) });
  const app = stub({ history: map, selection: { tiles: [], entities: [] }, level: 0, inPlace: null, placeLib: builtInSetPieces(), pieces, setPartPick: () => undefined, undoStep: EditorApp.prototype.undoStep, toast: (t: string) => void said.push(t) } as unknown as App);
  Object.defineProperty(app, 'doc', { get: () => app.history.doc });
  const designer = new StructureDesigner(app);
  designer.open(null);
  return {
    app,
    map,
    designer,
    /** Undo and Redo as their keys and buttons do them, and what MapMaker says of it. */
    press: (what: 'undo' | 'redo') => (EditorApp.prototype[what].call(app), said.at(-1)),
    room: (x0: number) => app.history.execute('Room', (roomCommand(app.doc, { x0, y0: 0, x1: x0 + 1, y1: 1 }, 0) as { command: EditCommand }).command),
    undo: () => app.history.undo(),
    redo: () => app.history.redo(),
    rooms: () => app.doc.setPieces?.length ?? 0,
    /** The top bar's name, and the one the inspector's row holds. */
    says: () => [byId('ed-design-name').textContent, designer.givenName],
  };
}

describe("the designer's name for its structure", () => {
  beforeEach(() => (page.clear(), kept.clear()));

  it('is an undo step of its own: Undo takes back the name, the next Undo the edit before it, Redo brings both again', () => {
    const d = designing();
    d.room(0);
    d.designer.rename('Gatehouse');
    expect([d.says(), d.rooms()]).toEqual([['Gatehouse', 'Gatehouse'], 1]);
    expect(d.undo()).toBe('Rename structure');
    expect([d.says(), d.rooms()]).toEqual([['New structure', 'My structure'], 1]);
    expect(d.undo()).toBe('Room');
    expect(d.rooms()).toBe(0);
    expect([d.redo(), d.redo(), d.redo()]).toEqual(['Room', 'Rename structure', undefined]);
    expect([d.says(), d.rooms()]).toEqual([['Gatehouse', 'Gatehouse'], 1]);
  });

  it('one name after another goes back one at a time; the same name again is no step', () => {
    const d = designing();
    d.designer.rename('Gatehouse');
    d.designer.rename('Keep');
    d.designer.rename(' Keep ');
    expect(d.undo()).toBe('Rename structure');
    expect(d.says()).toEqual(['Gatehouse', 'Gatehouse']);
    d.undo();
    expect(d.says()).toEqual(['New structure', 'My structure']);
    expect(d.undo()).toBeUndefined();
  });

  it('after a Save, Undo gives the name before it, to be saved again; Redo the saved one', () => {
    const d = designing();
    d.room(0);
    d.designer.save(undefined, 'Gatehouse');
    expect([d.says(), d.designer.dirty]).toEqual([['Gatehouse', 'Gatehouse'], false]);
    d.designer.rename('Keep');
    d.designer.save();
    expect([d.says(), d.designer.dirty, d.map.doc.setPieceDefs?.map((x) => x.displayName)]).toEqual([['Keep', 'Keep'], false, ['Keep']]);
    d.undo();
    expect([d.says(), d.designer.dirty]).toEqual([['Gatehouse', 'Gatehouse'], true]);
    d.redo();
    expect(d.says()).toEqual(['Keep', 'Keep']);
    d.undo();
    d.designer.save();
    expect(d.map.doc.setPieceDefs?.map((x) => x.displayName)).toEqual(['Gatehouse']);
  });
});

describe('Undo of a designer Save on the map', () => {
  beforeEach(() => (page.clear(), kept.clear()));

  it('says that My structures keeps the saved version, a first Save and a later one alike; Redo has nothing to add', () => {
    const d = designing();
    d.room(0);
    d.designer.save(undefined, 'Gatehouse');
    d.room(4);
    d.designer.save();
    d.designer.close();
    const rev = () => d.map.doc.setPieceDefs?.map((x) => x.building?.rev);
    expect([rev(), listSetPieces().map((s) => s.def.building?.rev)]).toEqual([[2], [2]]);
    expect([d.press('undo'), rev()]).toEqual(['Undo: Gatehouse saved · My structures keeps rev 2', [1]]);
    expect([d.press('redo'), rev()]).toEqual(['Redo: Gatehouse saved', [2]]);
    d.press('undo');
    // (The Save before it: the library holds the later one, as was said.)
    expect(d.press('undo')).toBe('Undo: Gatehouse saved');
    expect(listSetPieces().map((s) => s.def.building?.rev)).toEqual([2]);
  });

  it('says nothing of a structure My structures has not got any more', () => {
    const d = designing();
    d.room(0);
    d.designer.save(undefined, 'Gatehouse');
    d.designer.close();
    kept.clear();
    d.app.pieces.loadMyPieces();
    expect(d.press('undo')).toBe('Undo: Gatehouse saved');
  });
});
