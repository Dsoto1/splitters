// Repeat in MapMaker's panel (docs/MAPMAKER_BLOCKS.md 1.2, landing 5; the rules: shared test repeat.test.ts): on a wall's card
// a button for every way its opening has somewhere to go, with how many, and no button that does nothing; beside Duplicate
// a number and four directions, the row picked after so it can go again another way.
import { describe, expect, it, vi } from 'vitest';
import { EditHistory, applyCommand, builtInSetPieces, newMapDocument, openingCommand, roomCommand, wallAt, type EditCommand, type MapDocument, type MapEdge, type Selection } from '@tiletrigger/shared';
import type { EditorApp as App } from '../src/editor/editorApp.ts';
import { El, page, pageDom } from './pageDom.ts';

pageDom();
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string) {
    super('option');
    Object.assign(this, { textContent: label, value });
  }
});
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
const { EditorApp } = await import('../src/editor/editorApp.ts');
const { withCopyScope } = await import('./withCopyScope.ts');
const { wallCardSection } = await import('../src/editor/wallCardPanel.ts');
const { thingsRepeatRow } = await import('../src/editor/repeatRows.ts');

const lib = builtInSetPieces();
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(doc, r.command);
};
const south = (x: number): MapEdge => ({ bay: [x, 0], side: 'S' });

/** MapMaker with a house of six bays by two on two storeys, a window in its first south bay and a door in its third. */
function maker() {
  const start = newMapDocument('Repeat');
  let doc: MapDocument = { ...start, classicStructure: { ...start.classicStructure, tiles: [] }, terrain: null };
  for (const z of [0, 1]) doc = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 5, y1: 1 }, z));
  doc = run(doc, openingCommand(doc, south(0), 0, 'window'));
  doc = run(doc, openingCommand(doc, south(2), 0, 'door'));
  const said: string[] = [];
  const house = doc.setPieces![0]!.id;
  const app = Object.create(EditorApp.prototype, Object.getOwnPropertyDescriptors({
    history: new EditHistory(doc),
    setPieceLib: lib,
    level: 0,
    selection: { tiles: [], entities: [], setPieces: [house] } as Selection,
    designer: { on: false },
    terrain: { autoPaint: false },
    pieces: { myPieces: new Map() },
    // (No pictures of the doors on its card here.)
    palettes: { thumbFor: () => null },
    fights: { wallRow: () => page.createElement('div') },
    setSelection: (selection: Selection) => void Object.assign(app, { selection }),
    setPartPick: () => undefined,
    toast: (text: string) => void said.push(text),
  })) as App;
  withCopyScope(app, lib);
  /** The card of the wall there, drawn anew. */
  const card = (edge: MapEdge, level = 0): El => wallCardSection(app, { kind: 'building', placement: house, level, edge }) as unknown as El;
  const labels = (edge: MapEdge, level = 0): string[] => (card(edge, level).querySelector('#ed-wall-repeat')?.children ?? []).map((b) => (b as El).textContent);
  const windows = (level: number): number => Array.from({ length: 6 }, (_, x) => ['S', 'N'].map((side) => wallAt(app.doc, { bay: [x, side === 'S' ? 0 : 1], side: side as 'S' | 'N' }, level, lib)!.style)).flat().filter((s) => s === 'window').length;
  return { app, said, card, labels, windows };
}

describe('Repeat on a wall’s card', () => {
  it('a button for each way that has a free place, with how many; pressed, one undo step, and what it says', () => {
    const m = maker();
    expect(m.labels(south(0))).toEqual(['Every bay (4)', 'Every second bay (1)', 'Opposite side (1)', 'Storeys above (1)']);
    m.card(south(0)).querySelector('#ed-wall-repeat-every')!.click();
    expect(m.windows(0)).toBe(5);
    expect(m.said).toEqual(['Window in 4 more places · one place keeps what it has']);
    expect(m.app.history.undoLabel).toBe('Repeat Window: every bay');
    // (All of them now: along this wall there is nothing left to fill.)
    expect(m.labels(south(0))).toEqual(['Opposite side (5)', 'Storeys above (5)']);
    m.card(south(0)).querySelector('#ed-wall-repeat-opposite')!.click();
    m.card(south(0)).querySelector('#ed-wall-repeat-above')!.click();
    expect([m.windows(0), m.windows(1)]).toEqual([10, 5]);
    expect(m.said.slice(1)).toEqual(['Window in 5 more places', 'Window in 5 more places']);
    m.app.history.undo();
    m.app.history.undo();
    m.app.history.undo();
    expect([m.windows(0), m.windows(1)]).toEqual([1, 0]);
  });

  it('plain wall has no Repeat; a door goes along and across, not up over the street', () => {
    const m = maker();
    expect(m.labels(south(1))).toEqual([]);
    expect(m.labels(south(2))).toEqual(['Every bay (4)', 'Every second bay (1)', 'Opposite side (1)']);
  });
});

describe('Repeat beside Duplicate', () => {
  /** The row's number typed and a direction pressed. */
  const press = (app: App, times: string, side: string): void => {
    const row = thingsRepeatRow(app) as unknown as El;
    const n = row.querySelector('#ed-repeat-times')!;
    n.value = times;
    row.querySelector(`#ed-repeat-${side}`)!.click();
  };
  const at = (app: App): number[][] => app.doc.setPieces!.map((p) => [p.x, p.y]);

  it('so many copies one way, all picked: the row goes again another way', () => {
    const m = maker();
    press(m.app, '2', 'E');
    expect(at(m.app)).toEqual([[0, 0], [3, 0], [6, 0]]);
    expect(m.app.doc.setPieceDefs).toHaveLength(1);
    expect(m.app.selection.setPieces).toHaveLength(3);
    press(m.app, '1', 'N');
    expect(at(m.app).slice(3)).toEqual([[0, 1], [3, 1], [6, 1]]);
    expect(m.said).toEqual(['2 copies to the east', '1 copy to the north']);
    m.app.history.undo();
    expect([m.app.doc.setPieces!.length, m.app.history.undoLabel]).toEqual([3, 'Repeat 2 times to the east']);
  });

  it('remembers the number, keeps it from 1 to 24, and says what is in the way', () => {
    const m = maker();
    press(m.app, '99', 'S');
    expect(m.app.doc.setPieces).toHaveLength(25);
    expect((thingsRepeatRow(m.app) as unknown as El).querySelector('#ed-repeat-times')!.value).toBe('24');
    m.app.setSelection({ tiles: [], entities: [], setPieces: [m.app.doc.setPieces![0]!.id] });
    press(m.app, 'abc', 'S');
    expect(m.app.doc.setPieces).toHaveLength(25);
    expect(m.said.at(-1)).toMatch(/^Can't repeat: there is no room for one more: its footprint overlaps /);
    expect((thingsRepeatRow(m.app) as unknown as El).querySelector('#ed-repeat-times')!.value).toBe('1');
  });
});
