// The Structure Designer's name for its structure and Undo (DESIGNER-UNDO-NAME): the name is kept beside the edits, so
// Undo after typing one took back the edit before it and left the name.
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

/** MapMaker with a new structure open in the designer. */
function designing() {
  const map = new EditHistory(newMapDocument('a map'));
  const app = stub({ history: map, selection: { tiles: [], entities: [] }, level: 0, inPlace: null, placeLib: builtInSetPieces(), pieces: stub({ myLooks: new Map(), myPieces: new Map() }) } as unknown as App);
  Object.defineProperty(app, 'doc', { get: () => app.history.doc });
  const designer = new StructureDesigner(app);
  designer.open(null);
  return {
    map,
    designer,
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
