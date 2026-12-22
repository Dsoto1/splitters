// Edit in place on a mirrored copy, and its bays in the bay inspector (docs/STRUCTURE_DESIGNER.md section 5;
// docs/MAPMAKER_BUILD_TOOL.md, "A mirrored building"): no Build tool works on one, so both say so instead of opening,
// and editing in place ends when its copy is turned over (M, an undo) or goes. Until 2026-12-22 it opened, and a side
// chosen in the bay inspector was built in the building next to it, or loose beside it.
import { describe, expect, it, vi } from 'vitest';
import { EditHistory, applyCommand, builtInSetPieces, deleteCommand, isBuilding, mirrorSetPieceCommand, newMapDocument, roomCommand, type MapDocument } from '@tiletrigger/shared';
import type { EditorApp as App } from '../src/editor/editorApp.ts';
import { FakeElement } from './fakeDom.ts';

/** What of MapMaker this test doesn't look at (panels, the view's parts): whatever is asked of it does nothing. */
const idle: unknown = new Proxy(() => undefined, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? () => [][Symbol.iterator]() : idle), set: () => true, apply: () => idle });
const stub = <T extends object>(o: T): T => new Proxy(o, { get: (t, k, r) => (k in t ? Reflect.get(t, k, r) : idle) });
class El extends FakeElement {
  id = '';
  style: Record<string, string> = {};
  setAttribute(): void {}
  getContext(): unknown {
    return idle;
  }
}
const quiet = { addEventListener: () => undefined, removeEventListener: () => undefined };
vi.stubGlobal('OffscreenCanvas', El);
vi.stubGlobal('document', { createElement: (tag: string) => new El(tag), getElementById: () => null, hasFocus: () => true, ...quiet });
vi.stubGlobal('window', { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, location: { search: '', href: 'http://localhost/' }, matchMedia: () => ({ matches: false, ...quiet }), ...quiet });
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string) {
    super('option');
    Object.assign(this, { textContent: label, value });
  }
});
// (The built-in maps' index is made by the client's build.)
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
const { EditorApp } = await import('../src/editor/editorApp.ts');
const { renderBayInspector } = await import('../src/editor/bayInspector.ts');

const lib = builtInSetPieces();
const HOUSE = 'house';
const WHY = 'the Building is mirrored, and no Build tool works on a mirrored building: select it and press M to turn it back, or Open in designer';

/** MapMaker with two linked copies of a house of 3 × 2 bays on the map. */
function maker() {
  const start = newMapDocument('In place');
  const blank: MapDocument = { ...start, classicStructure: { ...start.classicStructure, tiles: [] } };
  const drawn = roomCommand(blank, { x0: 1, y0: 1, x1: 3, y1: 2 }, 0, 'room', lib);
  if ('error' in drawn) throw new Error(drawn.error);
  const one = applyCommand(blank, drawn.command);
  const p = one.setPieces![0]!;
  const history = new EditHistory({ ...one, setPieces: [{ ...p, id: HOUSE }, { ...p, id: 'other', x: p.x + 10 }] });
  const said: string[] = [];
  const now = { tool: 'select', drafts: 0 };
  const stands = {
    history,
    setPieceLib: lib,
    inPlace: null as string | null,
    level: 0,
    selection: { tiles: [], entities: [], setPieces: [] },
    designer: { on: false },
    terrain: stub({ autoPaint: false }),
    pieces: stub({ myPieces: new Map() }),
    outliner: stub({ flagsRev: 0, shown: (d: MapDocument) => d }),
    saving: { scheduleAutosave: () => void now.drafts++ },
    view: stub({ seeThrough: null as unknown, seeThroughKey: '' }),
    mapBoxes: () => [],
    updateSelectionVisuals: () => undefined,
    renderLevels: () => undefined,
    adoptSelection: () => false,
    setSelection: () => undefined,
    setLevel: () => undefined,
    setPartPick: () => undefined,
    buildTool: () => void (now.tool = 'build'),
    toast: (text: string) => void said.push(text),
  };
  const app = stub(Object.create(EditorApp.prototype, Object.getOwnPropertyDescriptors(stands)) as App);
  app.refresh(false);
  now.drafts = 0;
  return {
    app,
    now,
    said,
    /** What MapMaker does each frame. */
    frame: () => app.refresh(false),
    mirror: () => app.run('Mirror', mirrorSetPieceCommand(app.doc, HOUSE)),
    /** The bay inspector of the house. */
    bays(): El {
      const el = new El('div');
      const def = app.pieceDef(app.placementOf(HOUSE)!.piece);
      if (!isBuilding(def)) throw new Error('no building');
      renderBayInspector(app, el as unknown as HTMLElement, HOUSE, def.building, null, () => undefined, () => undefined);
      return el;
    },
  };
}
/** Editing in place: which copy, and whether the rest of the map is drawn half see-through. */
const state = (m: ReturnType<typeof maker>) => [m.app.inPlace, !!m.app.view.seeThrough];

describe('Edit in place on a mirrored copy', () => {
  it('doesn’t open: it says that the copy is mirrored, and the ways out; turned back with M it opens', () => {
    const m = maker();
    m.mirror();
    m.app.editInPlace(HOUSE);
    expect([state(m), m.now.tool, m.said]).toEqual([[null, false], 'select', [`Can't edit in place: ${WHY}`]]);
    m.mirror();
    m.app.editInPlace(HOUSE);
    expect([state(m), m.now.tool, m.said.at(-1)]).toEqual([[HOUSE, true], 'build', 'Editing in place: Building · every change goes to all 2 linked copies · Done (Esc)']);
  });

  it('another copy’s editing in place goes on', () => {
    const m = maker();
    m.mirror();
    m.app.editInPlace('other');
    m.app.editInPlace(HOUSE);
    m.frame();
    expect([state(m), m.said.at(-1)]).toEqual([['other', true], `Can't edit in place: ${WHY}`]);
  });

  it('ends when its copy is turned over, by M or by an undo; the edit is kept as a draft as any other', () => {
    const m = maker();
    m.app.editInPlace(HOUSE);
    m.frame();
    expect(state(m)).toEqual([HOUSE, true]);
    m.mirror();
    m.frame();
    expect([state(m), m.said.at(-1), m.now.drafts]).toEqual([[null, false], `Done editing in place: ${WHY}`, 1]);
    m.mirror();
    m.app.editInPlace(HOUSE);
    m.app.undo();
    m.frame();
    expect([state(m), m.said.at(-1)]).toEqual([[null, false], `Done editing in place: ${WHY}`]);
  });

  it('ends when its copy is gone from the map: nothing stays half see-through', () => {
    const m = maker();
    m.app.editInPlace(HOUSE);
    m.app.run('Delete', deleteCommand(m.app.doc, { tiles: [], entities: [], setPieces: [HOUSE] }));
    m.frame();
    expect([state(m), m.said.at(-1), m.now.drafts]).toEqual([[null, false], 'Done editing in place', 1]);
  });
});

it('the bay inspector of a mirrored building says so and offers no sides: named as drawn, they would be its neighbour’s', () => {
  const m = maker();
  const sides = (el: El) => el.all().filter((e) => e.tagName === 'select').length;
  expect(sides(m.bays())).toBe(4);
  m.mirror();
  const el = m.bays();
  expect([sides(el), el.textContent]).toEqual([0, `${WHY.replace('the', 'The')}.`]);
});
