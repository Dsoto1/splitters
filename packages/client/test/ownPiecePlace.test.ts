// Placing a fixed piece of your own (`local.*`, not a building) that the map has already, while your library holds
// another version of it (docs/BUILDING_KIT.md, "Edit the piece: every copy"): what is shown, whether it fits, what is
// solid and what is placed are all the map's version, and the copies that stand there keep it. Your library's version
// is its own step, offered with the number of copies it changes. Until 2026-12-22 placing one more copy put your
// library's version in the map, under every copy. The tools and what runs their commands (SetPieceTools, EditorApp)
// are MapMaker's own; round them stand a view that keeps the ghost it is told to show, and a page of plain elements.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EditHistory,
  TilePlacement,
  buildMapGeometry,
  builtInSetPieces,
  checkLayout,
  expandSetPieces,
  loadMap,
  makeOptionCommand,
  newMapDocument,
  parseSetPiece,
  serializeMap,
  useStyleRoleCommand,
  validateMap,
  type MapDocument,
  type MapEntity,
  type SetPieceDefinition,
  type SetPiecePlacement,
} from '@tiletrigger/shared';
import type { EditorApp as App } from '../src/editor/editorApp.ts';
import { SetPieceTools } from '../src/editor/setPieceTools.ts';
import { saveSetPiece } from '../src/editor/storage.ts';
import { FakeElement } from './fakeDom.ts';

// (editorApp.ts brings the whole editor: names drawn on canvases go to do-nothing ones under Node.)
const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : k === 'measureText' ? () => ({ width: 100 }) : noop2d()), set: () => true });
/** fakeDom's element with what these panels ask beyond it: ids, styles, children made from simple HTML, being removed. */
class El extends FakeElement {
  id = '';
  style: Record<string, string> = {};
  tabIndex = 0;
  setAttribute(): void {}
  getContext(): unknown {
    return noop2d();
  }
  getBoundingClientRect(): { width: number; height: number } {
    return { width: 0, height: 0 };
  }
  override set innerHTML(html: string) {
    this.replaceChildren(...[...html.matchAll(/<(\w+)/g)].map((m) => new El(m[1]!)));
  }
  remove(): void {
    if (this.parent) this.parent.children = this.parent.children.filter((c) => c !== this);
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
vi.stubGlobal('document', { createElement: (tag: string) => new El(tag), createTextNode: (t: string) => Object.assign(new El('#text'), { textContent: t }), getElementById: (id: string) => page.byId(id), hasFocus: () => true, ...quiet });
vi.stubGlobal('window', { devicePixelRatio: 1, innerWidth: 1280, innerHeight: 720, location: { search: '', href: 'http://localhost/' }, matchMedia: () => ({ matches: false, ...quiet }), ...quiet });
vi.stubGlobal('innerWidth', 1280);
vi.stubGlobal('innerHeight', 720);
vi.stubGlobal('Option', class extends El {
  constructor(label: string, value: string, _default: boolean, selected: boolean) {
    super('option');
    Object.assign(this, { textContent: label, value, selected });
  }
});
// (The built-in maps' index is made by the client's build.)
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));
const { EditorApp } = await import('../src/editor/editorApp.ts');

beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});

const lib = builtInSetPieces();
const ID = 'local.shrine';
const GOLD = { material: 'core.gold_leaf', tint: null };
const room = (x = 0) => ({ kind: 'tile', tile: 'core.room', x, y: 0, z: 0, rotation: 0, surfaces: { walls: GOLD } });
const block = (x: number, z: number, material = GOLD.material) => ({ kind: 'block', position: [x, 0, z], size: [1, 1, 1], yaw: 0, material, tint: null });
/** A version of the shrine, read as a file is. */
const shrine = (parts: object[], cells = [[0, 0]], more: object = {}): SetPieceDefinition => {
  const r = parseSetPiece({ id: ID, displayName: 'Shrine', family: 'custom', category: 'My pieces', packs: [], footprint: { cells, levels: [0, 0] }, ports: [], parts, ...more });
  if (!r.ok) throw new Error(r.problems.join());
  return r.def;
};
/** A room with two gold blocks in it. */
const SHRINE = shrine([room(), block(-2, -2), block(2, -2)]);
/** The same with a brick block more, the first of its parts, or with a block less. */
const MORE = shrine([block(0, 2, 'core.pbr_brick_old'), room(), block(-2, -2), block(2, -2)]);
const LESS = shrine([room(), block(2, -2)]);
/** Two rooms side by side: a cell wider to the east. */
const WIDE = shrine([room(), room(1), block(-2, -2), block(2, -2)], [[0, 0], [1, 0]]);

const copy = (id: string, x: number, y: number, more: Partial<SetPiecePlacement> = {}): SetPiecePlacement => ({ id, piece: ID, x, y, z: 0, rotation: 0, mirror: false, ...more });
/** An empty map with this version of the shrine, copies of it, and rooms (tiles) at these cells. */
const map = (def: SetPieceDefinition | null, copies: SetPiecePlacement[], rooms: [number, number][] = []): MapDocument => {
  const d = newMapDocument('Shrines');
  const tiles = rooms.map(([x, y], i) => TilePlacement.parse({ id: `room_${i}`, tile: 'core.room', x, y, z: 0, rotation: 0 }));
  return { ...d, classicStructure: { ...d.classicStructure, tiles }, ...(def ? { setPieceDefs: [def] } : {}), ...(copies.length ? { setPieces: copies } : {}) };
};
const reopened = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc), undefined, { forEditing: true });
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r.map;
};
type Parts = { tiles: readonly TilePlacement[]; entities: readonly MapEntity[] };
/** Parts measured from a cell, without their ids. */
const from = ({ tiles, entities }: Parts, x: number, y: number) => ({
  tiles: tiles.map(({ id: _id, ...t }) => ({ ...t, x: t.x - x, y: t.y - y })),
  entities: entities.map(({ id: _id, ...e }) => ({ ...e, position: [e.position[0] - 8 * x, e.position[1], e.position[2] - 8 * y] })),
});
/** A copy as the map draws it, and where it is solid, measured from its cell. */
const drawn = (doc: MapDocument, id: string) => {
  const p = doc.setPieces!.find((q) => q.id === id)!;
  const x = expandSetPieces(doc, lib);
  const mine = (q: { id: string }) => x.partOf.get(q.id) === id;
  return from({ tiles: x.map.classicStructure.tiles.filter(mine), entities: x.map.entities.filter(mine) }, p.x, p.y);
};
const solid = (doc: MapDocument, id: string): number[][] => {
  const p = doc.setPieces!.find((q) => q.id === id)!;
  const x = expandSetPieces(doc, lib);
  return buildMapGeometry(x.map)
    .filter((b) => x.partOf.get(b.sourceId) === id)
    .map((b) => [b.min[0] - 8 * p.x, b.min[1], b.min[2] - 8 * p.y, b.max[0] - 8 * p.x, b.max[1], b.max[2] - 8 * p.y].map((v) => Math.round(v * 1e3) / 1e3 + 0));
};

/** MapMaker with the shrine in hand, this map open and these pieces in your library. */
function maker(doc: MapDocument, library: SetPieceDefinition[]) {
  page = new El('body');
  const [info, inspector, editor, grid] = [new El('div'), new El('div'), new El('div'), new El('div')];
  Object.assign(info, { id: 'ed-sp-info' });
  Object.assign(editor, { id: 'editor' });
  page.append(info, inspector, editor, grid);
  for (const def of library) saveSetPiece(def);
  const history = new EditHistory(doc);
  /** What the view shows (built once per key, as the view does it) and what was last said. */
  const now = { key: null as string | null, ghost: null as ReturnType<typeof from> | null, ok: true, said: '' };
  const stands = {
    tool: { kind: 'setpiece', piece: ID },
    history,
    setPieceLib: lib,
    level: 0,
    rotation: 0,
    pieceMirror: false,
    looking: null,
    hoverCell: null as [number, number, number] | null,
    selection: { tiles: [], entities: [] },
    owner: false,
    terrain: { autoPaint: false },
    designer: { on: false, get mapDoc() { return history.doc; } },
    styles: { render: () => undefined },
    palette: { register: () => undefined, unregister: () => undefined, refresh: () => undefined },
    palettes: { stylePack: '' },
    inspector: { cellFields: () => [], quickFacings: () => new El('div') },
    hover: { updateHover: () => pieces.updatePieceGhost() },
    setPartPick: () => undefined,
    setSelection: () => undefined,
    toast: (text: string) => void (now.said = text),
    view: {
      setPieceGhost: (_doc: MapDocument, key: string | null, parts: () => Parts, _at: unknown, ok: boolean) => {
        if (key && key !== now.key) Object.assign(now, { key, ghost: from(parts(), 0, 0) });
        now.ok = ok;
      },
    },
  };
  // (What isn't given here is EditorApp's own: the document, whose version of a piece counts, run.)
  const app = Object.create(EditorApp.prototype, Object.getOwnPropertyDescriptors(stands)) as App;
  const pieces = new SetPieceTools(app);
  Object.assign(app, { pieces });
  pieces.mineGrid = grid as unknown as HTMLElement;
  pieces.loadMyPieces();
  pieces.renderPieceInfo();
  const frame = () => {
    pieces.renderMyPieces();
    app.hover.updateHover();
  };
  return {
    app,
    pieces,
    now,
    history,
    info,
    editor,
    grid,
    /** The pointer over a cell: is the ghost green? */
    over(x: number, y: number): boolean {
      app.hoverCell = [x, y, 0];
      app.hover.updateHover();
      return now.ok;
    },
    /** A click on a cell: the copy it placed, or null. */
    click(x: number, y: number): string | null {
      this.over(x, y);
      const were = new Set((history.doc.setPieces ?? []).map((p) => p.id));
      pieces.placeSetPiece(ID, x, y, 0);
      frame();
      return (history.doc.setPieces ?? []).find((p) => !were.has(p.id))?.id ?? null;
    },
    undo(): void {
      history.undo();
      frame();
    },
    redo(): void {
      history.redo();
      frame();
    },
    /** The inspector of a copy, drawn now. */
    inspect(id: string): El {
      inspector.replaceChildren();
      pieces.pieceInspector(inspector as unknown as HTMLElement, id);
      return inspector;
    },
  };
}

describe('one more copy of a piece of your own, your library holding another version of it', () => {
  it('a style role and an option it has on this map: the new copy has them, those there keep them, saved and opened again too', () => {
    const m = maker(map(SHRINE, [copy('copya', 2, 2), copy('copyb', 5, 2)]), [SHRINE]);
    m.app.run('Use style role (trim)', useStyleRoleCommand(m.app.doc, ID, GOLD, 'trim'));
    const option = makeOptionCommand(m.app.doc, ID, [2], 'Ornament');
    m.app.run('Make option', 'error' in option ? option : option.command);
    const before = m.app.doc;
    const was = drawn(before, 'copya');
    expect(was).not.toEqual(drawn(map(SHRINE, [copy('copya', 2, 2)]), 'copya'));
    const c = m.click(8, 2)!;
    const after = m.app.doc;
    expect(after.setPieceDefs).toEqual(before.setPieceDefs);
    expect([drawn(after, 'copya'), drawn(after, 'copyb'), drawn(after, c)]).toEqual([was, was, was]);
    const back = reopened(after);
    expect(back.setPieceDefs).toEqual(before.setPieceDefs);
    expect([drawn(back, 'copya'), drawn(back, c)]).toEqual([was, was]);
  });

  it.each([
    ['a part more', MORE],
    ['a part less', LESS],
    ['a cell wider', WIDE],
  ])('your library’s has %s: what is placed is what the ghost showed, solid where the copy there is, and that one stays as it was', (_what, mine) => {
    const m = maker(map(SHRINE, [copy('copya', 2, 2)]), [mine]);
    const [was, hard] = [drawn(m.app.doc, 'copya'), solid(m.app.doc, 'copya')];
    expect(m.over(8, 2)).toBe(true);
    const shown = structuredClone(m.now.ghost);
    expect(shown).toEqual(was);
    const c = m.click(8, 2)!;
    expect(drawn(m.app.doc, c)).toEqual(shown);
    expect(solid(m.app.doc, c)).toEqual(hard);
    expect([drawn(m.app.doc, 'copya'), solid(m.app.doc, 'copya')]).toEqual([was, hard]);
    expect(m.app.doc.setPieceDefs).toEqual([SHRINE]);
  });

  it('it fits where this map’s version fits, as the ghost says: your library’s is wider', () => {
    // (A room stands east of the free cell: the wider version would reach into it.)
    const m = maker(map(SHRINE, [copy('copya', 2, 2)], [[9, 2]]), [WIDE]);
    expect(m.over(8, 2)).toBe(true);
    expect(m.click(8, 2)).not.toBeNull();
    expect(m.now.said).toBe('');
  });

  it('it is refused where this map’s version doesn’t fit, as the ghost says: your library’s is narrower', () => {
    const m = maker(map(WIDE, [copy('copya', 2, 2)], [[9, 2]]), [SHRINE]);
    const before = m.app.doc;
    expect(m.over(8, 2)).toBe(false);
    expect(m.click(8, 2)).toBeNull();
    expect(m.now.said).toContain('Can\'t place Shrine: its footprint overlaps');
    expect(m.app.doc).toBe(before);
  });

  it('a copy that stands beside something doesn’t grow into it: your library’s is wider', () => {
    const m = maker(map(SHRINE, [copy('copya', 2, 2)], [[3, 2]]), [WIDE]);
    expect(m.click(8, 2)).not.toBeNull();
    const { setPieces, ...rest } = m.app.doc;
    expect(checkLayout({ ...rest, setPieces: [] }, { setPieces: setPieces! }, [], undefined, lib)).toEqual({ ok: true });
  });

  it('a piece this map hasn’t got yet brings your library’s version with it', () => {
    const m = maker(map(null, []), [MORE]);
    const c = m.click(8, 2)!;
    expect(m.app.doc.setPieceDefs).toEqual([MORE]);
    expect(drawn(m.app.doc, c)).toEqual(m.now.ghost);
    const back = reopened(m.app.doc);
    expect(drawn(back, c)).toEqual(m.now.ghost);
    expect(validateMap(back).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('the ghost follows a change to this map’s version, and its undo', () => {
    const m = maker(map(SHRINE, [copy('copya', 2, 2)]), [SHRINE]);
    m.over(8, 2);
    const was = drawn(m.app.doc, 'copya');
    expect(m.now.ghost).toEqual(was);
    m.app.run('Use style role (trim)', useStyleRoleCommand(m.app.doc, ID, GOLD, 'trim'));
    m.over(8, 2);
    expect(m.now.ghost).toEqual(drawn(m.app.doc, 'copya'));
    expect(m.now.ghost).not.toEqual(was);
    m.undo();
    expect(m.now.ghost).toEqual(was);
  });

  it('undone, the map is as it was, to the letter', () => {
    const m = maker(map(SHRINE, [copy('copya', 2, 2)]), [MORE]);
    const was = serializeMap(m.app.doc);
    m.click(8, 2);
    expect(m.history.undoLabels()).toEqual(['Place Shrine']);
    m.undo();
    expect(serializeMap(m.app.doc)).toBe(was);
  });
});
