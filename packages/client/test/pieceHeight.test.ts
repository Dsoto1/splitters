// A set piece's height on its card (MapMaker): a piece without a tile (a porch, a bandstand) rises whole, so its card has
// Height (m) with a field and a slider, one undo step a change; a piece with rooms or stairs stands on whole levels and has
// none; a building keeps its Placing. The card (SetPieceTools) and what runs its commands (EditorApp) are MapMaker's own.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { EditHistory, buildingDefinition, builtInSetPieces, expandSetPieces, loadMap, newMapDocument, serializeMap, structureDatum, type BuildingData, type MapDocument, type SetPieceDefinition, type SetPiecePlacement } from '@tiletrigger/shared';
import type { EditorApp as App } from '../src/editor/editorApp.ts';
import { SetPieceTools } from '../src/editor/setPieceTools.ts';
import { FakeElement } from './fakeDom.ts';

const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : k === 'measureText' ? () => ({ width: 100 }) : noop2d()), set: () => true });
class El extends FakeElement {
  id = '';
  style: Record<string, string> = {};
  tabIndex = 0;
  min = '';
  max = '';
  step = '';
  setAttribute(): void {}
  getContext(): unknown {
    return noop2d();
  }
  getBoundingClientRect(): { width: number; height: number } {
    return { width: 0, height: 0 };
  }
  override querySelector(tag?: string): El | null {
    return (this.all().find((e) => e.tagName === tag) as El | undefined) ?? null;
  }
  querySelectorAll(): El[] {
    return [];
  }
  byId(id: string): El | null {
    return (this.all().find((e) => (e as El).id === id) as El | undefined) ?? null;
  }
}
let page = new El('body');
const quiet = { addEventListener: () => undefined, removeEventListener: () => undefined };
vi.stubGlobal('OffscreenCanvas', El);
vi.stubGlobal('document', { createElement: (tag: string) => new El(tag), createTextNode: (t: string) => Object.assign(new El('#text'), { textContent: t }), getElementById: (id: string) => page.byId(id), hasFocus: () => true, body: page, ...quiet });
vi.stubGlobal('window', { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, location: { search: '', href: 'http://localhost/' }, matchMedia: () => ({ matches: false, ...quiet }), ...quiet });
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string, _default: boolean, selected: boolean) {
    super('option');
    Object.assign(this, { textContent: label, value, selected });
  }
});
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
const { EditorApp } = await import('../src/editor/editorApp.ts');
const { EditorView } = await import('../src/editor/editorView.ts');

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});

const lib = builtInSetPieces();
const ID = 'placed_1';
const house = buildingDefinition('local.house', 'House', { style: null, storeys: [{ z: 0, bays: ['1,1', '2,1'], edges: {} }] } as unknown as BuildingData);
/** A map with one piece on it. */
const map = (piece: string, own: SetPieceDefinition[] = []): MapDocument => {
  const p: SetPiecePlacement = { id: ID, piece, x: 1, y: 1, z: 0, rotation: 1, mirror: false };
  return { ...newMapDocument('Heights'), ...(own.length ? { setPieceDefs: own } : {}), setPieces: [p] };
};
/** MapMaker with this map open and the piece's card drawn. */
function maker(doc: MapDocument) {
  page = new El('body');
  const history = new EditHistory(doc);
  const said: string[] = [];
  const stands = {
    history,
    tool: null,
    setPieceLib: lib,
    inPlace: null,
    owner: false,
    selection: { tiles: [], entities: [], setPieces: [ID] },
    terrain: { autoPaint: false },
    designer: { on: false, get mapDoc() { return history.doc; } },
    styles: { render: () => undefined },
    palette: { register: () => undefined, unregister: () => undefined, refresh: () => undefined },
    inspector: { cellFields: () => [], quickFacings: () => new El('div'), renderInspector: () => undefined },
    fights: { buildingRow: () => new El('div') },
    setPartPick: () => undefined,
    setSelection: () => undefined,
    toast: (text: string) => void said.push(text),
  };
  const app = Object.create(EditorApp.prototype, Object.getOwnPropertyDescriptors(stands)) as App;
  const tools = new SetPieceTools(app);
  Object.assign(app, { pieces: tools });
  const card = (): El => {
    const el = new El('div');
    tools.pieceInspector(el as unknown as HTMLElement, ID);
    return el;
  };
  /** Type or drag a height, as the browser reports it: the control's value, then its change. */
  const set = (control: 'height' | 'slider', v: number) => {
    const c = card().byId(`ed-sp-insp-${control}`)!;
    c.value = String(v);
    c.dispatch('change', { target: c });
  };
  return { app, tools, history, said, card, set };
}
/** How high each part of the piece stands. */
const heights = (doc: MapDocument) => expandSetPieces(doc, lib).map.entities.filter((e) => e.id.startsWith(`sp_${ID}_`)).map((e) => e.position[1]);
const placed = (doc: MapDocument) => doc.setPieces!.find((p) => p.id === ID)!;

describe('a height of its own on a set piece\'s card', () => {
  it('a porch goes to the height typed or dragged, all of it, one undo step each; saved and opened, it stands there', () => {
    const m = maker(map('setpiece.porch'));
    const start = heights(m.history.doc);
    expect(start.length).toBeGreaterThan(5);
    expect(Number(m.card().byId('ed-sp-insp-height')!.value)).toBe(0);
    m.set('height', -1.1);
    expect(m.said).toEqual([]);
    expect(structureDatum(placed(m.history.doc))).toBeCloseTo(-1.1, 6);
    heights(m.history.doc).forEach((y, i) => expect(y).toBeCloseTo(start[i]! - 1.1, 5));
    expect(Number(m.card().byId('ed-sp-insp-height')!.value)).toBe(-1.1);
    m.set('slider', 5.25);
    expect(structureDatum(placed(m.history.doc))).toBeCloseTo(5.25, 6);
    const again = loadMap(serializeMap(m.history.doc), undefined, { forEditing: true });
    if (!again.ok) throw new Error('the map no longer opens');
    heights(again.map).forEach((y, i) => expect(y).toBeCloseTo(start[i]! + 5.25, 5));
    m.history.undo();
    expect(structureDatum(placed(m.history.doc))).toBeCloseTo(-1.1, 6);
    m.history.undo();
    expect(heights(m.history.doc)).toEqual(start);
  });

  it('a piece with rooms or stairs has none (they stand on whole levels), and a building keeps its Placing', () => {
    expect(maker(map('setpiece.stair_end_bay_3')).card().byId('ed-sp-insp-height')).toBeNull();
    const building = maker(map(house.id, [house])).card();
    expect(building.byId('ed-sp-insp-height')).toBeNull();
    expect(building.byId('ed-struct-insp-seat')).not.toBeNull();
  });

  it('its outline stands where it stands, selected and under the pointer, a door\'s mark with it', () => {
    const engine = new NullEngine();
    const view = new EditorView(engine);
    /** The lowest point of the meshes of this name. */
    const foot = (name: string) => Math.min(...view.scene.meshes.filter((m) => m.name === name).map((m) => (m.computeWorldMatrix(true), m.refreshBoundingInfo({}).getBoundingInfo().boundingBox.minimumWorld.y)));
    for (const [piece, own, at] of [['setpiece.porch', [], -1.1], ['setpiece.porch', [], 5.25], [house.id, [house], 2.4]] as const) {
      const m = maker(map(piece, [...own]));
      const placement = { ...placed(m.history.doc), z: Math.floor(at / 4), lift: at - 4 * Math.floor(at / 4) };
      const doc: MapDocument = { ...m.history.doc, setPieces: [placement] };
      const outline = m.tools.pieceOutline(placement)!;
      const door = { x: 1, y: 1, z: placement.z, side: 'E', kind: 'door', closed: false, blocked: false } as const;
      view.setOutlines(doc, [], undefined, false, [{ ...outline, ports: [door] }]);
      expect(foot('outline'), `${piece} selected`).toBeCloseTo(at + 0.02, 1);
      expect(foot('selPorts'), `${piece}: a door's mark`).toBeCloseTo(at + 0.06, 1);
      view.setOutlines(doc, []);
      view.setPickHighlight(doc, { kind: 'setpiece', id: ID }, 'pick', at, outline.cells);
      expect(foot('pickHi'), `${piece} under the pointer`).toBeCloseTo(at + 0.02, 1);
    }
    engine.dispose();
  });
});
