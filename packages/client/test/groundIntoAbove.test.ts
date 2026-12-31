// Ground raised under a building that follows it (Snap) can take it up into what stands above: only the Problems list said so
// (editor/structures.ts pushedIntoWords, said by MapMaker's run).
import { beforeEach, expect, it, vi } from 'vitest';
import { EditHistory, builtInSetPieces, buildingDefinition, newMapDocument, newTerrain, structurePlacement, type BuildingData, type MapDocument, type SetPieceDefinition } from '@tiletrigger/shared';
import { FakeElement } from './fakeDom.ts';

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
vi.stubGlobal('document', { createElement: (tag: string) => new FakeElement(tag), getElementById: () => new FakeElement('div'), querySelector: () => null, querySelectorAll: () => [] });
vi.stubGlobal('window', { devicePixelRatio: 1, addEventListener: () => undefined, removeEventListener: () => undefined });
vi.mock('virtual:map-index', () => ({ default: [] }));
const { EditorApp } = await import('../src/editor/editorApp.ts');

const HUT: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '0,1', '1,1'] }] } as BuildingData;
const def = (id: string, name: string): SetPieceDefinition => ({ ...buildingDefinition(`local.${id}`, name, HUT), category: 'My structures' });
let said: string[] = [];
beforeEach(() => void (said = []));

/** A hut that follows the ground, and a deck that hangs `over` metres above it, two huts wide. */
function maker(over: number, x = 1) {
  const base: MapDocument = { ...newMapDocument('Hill'), terrain: newTerrain(128, 2), setPieceDefs: [def('hut', 'Hut'), def('deck', 'Deck')] };
  base.classicStructure.tiles = [];
  const at = (id: string, cell: number, seat: object) => structurePlacement(base, base.setPieceDefs!.find((d) => d.id === `local.${id}`)!, { x: cell, y: 1, rotation: 0, ground: 'none', ...seat } as never, `copy_${id}`);
  base.setPieces = [at('hut', 1, { seat: { mode: 'snap', at: 'average' } }), at('deck', x, { seat: { mode: 'free' }, datum: over })];
  const history = new EditHistory(base);
  const app = { get doc() { return history.doc; }, history, terrain: { autoPaint: false }, designer: { on: false }, placeLib: builtInSetPieces(), setPartPick: () => undefined, toast: (t: string, warn?: boolean) => void said.push(`${warn ? '! ' : ''}${t}`) };
  const raise = async (metres: number) => {
    const t = history.doc.terrain!;
    EditorApp.prototype.run.call(app as never, 'Raise', { kind: 'setTerrain', before: t, after: { ...t, heights: t.heights.map((h) => h + metres * 100) } });
    app.toast('Raised');
    await Promise.resolve();
  };
  return { history, raise };
}

it('says so at once, after what the tool says, and the edit is done as asked: one undo takes both back', async () => {
  const m = maker(12);
  const before = JSON.stringify(m.history.doc);
  await m.raise(3);
  expect(said).toEqual(['Raised']);
  await m.raise(9.2);
  expect(said).toEqual(['Raised', 'Raised', '! Hut went up with its ground into Deck: Undo, or set its seat to Free']);
  // Further up into it, it stands in it already: not said again.
  await m.raise(0.2);
  expect(said).toHaveLength(4);
  for (let i = 0; i < 3; i++) m.history.undo();
  expect(JSON.stringify(m.history.doc)).toBe(before);
});

it('nothing where nothing stands above it', async () => {
  const m = maker(12, 6);
  await m.raise(9);
  expect(said).toEqual(['Raised']);
});
