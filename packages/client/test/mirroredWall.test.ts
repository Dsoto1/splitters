// A click with Select on a wall of a mirrored building: the wall's card (MapMaker 2c) wasn't there, and nothing said why.
import { applyCommand, buildMapGeometry, builtInSetPieces, expandSetPieces, newMapDocument, openingCommand, roomCommand, type EditCommand, type MapDocument } from '@tiletrigger/shared';
import { expect, it, vi } from 'vitest';
import type { EditorApp } from '../src/editor/editorApp.ts';
import { FakeElement, installFakeDom } from './fakeDom.ts';

class El extends FakeElement {
  id = '';
  style: Record<string, string> = {};
}
installFakeDom();
const quiet = { addEventListener: () => undefined, removeEventListener: () => undefined };
vi.stubGlobal('document', { createElement: (tag: string) => new El(tag), getElementById: () => null, ...quiet });
vi.stubGlobal('window', { location: { search: '' }, ...quiet });
// (The built-in maps' index is made by the client's build.)
vi.mock('virtual:map-index', () => ({ default: [] }));
const { Hover } = await import('../src/editor/hover.ts');
const { wallCardSection } = await import('../src/editor/wallCardPanel.ts');

const lib = builtInSetPieces();
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(doc, r.command);
};

it('a click on a wall of a mirrored building shows what it is, and why it can’t be changed there', () => {
  // A room of two bays with a window in the west one's street wall: mirrored, it is in the east one's.
  const blank = newMapDocument('Mirrored');
  let doc: MapDocument = { ...blank, classicStructure: { ...blank.classicStructure, tiles: [] }, terrain: null };
  doc = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 1, y1: 0 }, 0));
  doc = run(doc, openingCommand(doc, { bay: [0, 0], side: 'S' }, 0, 'window'));
  doc = { ...doc, setPieces: doc.setPieces!.map((p) => ({ ...p, mirror: true })) };
  const [house] = doc.setPieces!;
  const expansion = expandSetPieces(doc, lib);
  const app = { doc, placeLib: lib, expansion, viewDoc: expansion.map, visibleBoxes: buildMapGeometry(expansion.map), showAll: true, level: 0, placementOf: () => house, sectionsOf: (id: string) => [id], pieceDef: () => doc.setPieceDefs![0] };
  /** The card's lines after a click from the street on the wall at `x`, half a metre up. */
  const card = (x: number): string[] | null => {
    const ray = { origin: { x, y: 0.5, z: -20 }, dir: { x: 0, y: 0, z: 1 } };
    const pick = new Hover({ ...app, ray } as unknown as EditorApp).wallUnderPointer({ kind: 'setpiece', id: house!.id });
    const box = wallCardSection(app as unknown as EditorApp, pick!) as unknown as El | null;
    return box && box.children.map((c) => c.children.map((d) => d.textContent).join(': ') || c.textContent);
  };
  const why = 'The Building is mirrored, and no Build tool works on a mirrored building: select it and press M to turn it back, or Open in designer.';
  expect(card(2)).toEqual(['Wall', 'south side of U21 · Ground · Building', 'As cover: full, with a window to shoot through', 'Built as: Window', why]);
  expect(card(-2)).toEqual(['Wall', 'south side of U20 · Ground · Building', 'As cover: full: bullets stop', 'Built as: Wall', why]);
});
