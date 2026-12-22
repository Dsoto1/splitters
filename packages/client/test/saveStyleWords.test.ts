// "Save as my style…" on a building whose style gives it more than materials (docs/MAPMAKER_DRESS.md): a style of your
// own can't hold the trim, the posts' look or the upper storeys' own materials, and the building wears it as soon as it
// is saved, so they go. The dialog says so before you save. Until 2026-12-22 they went without a word.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EditHistory,
  applyCommand,
  buildingPartDress,
  builtInSetPieces,
  dressBuildingCommand,
  expandSetPieces,
  newMapDocument,
  piecesFor,
  roomCommand,
  setPostsCommand,
  type MapDocument,
  type SetPiecePlacement,
} from '@tiletrigger/shared';
import { SetPieceTools } from '../src/editor/setPieceTools.ts';
import { FakeElement } from './fakeDom.ts';

// (The built-in maps' index is made by the client's build.)
vi.mock('../src/mapIndex.ts', () => ({ MAP_INDEX: [], loadBuiltInMap: async () => null, isBuiltInMap: () => false }));
vi.mock('../src/publishedMaps.ts', () => ({ publishedMaps: async () => new Map(), builtInNewerThanPublished: async () => false }));

/** An element of the dialog: what the dialog asks of one. */
class El extends FakeElement {
  style: Record<string, string> = {};
  open = false;
  onclick: (() => void) | null = null;
  readonly words = new FakeElement('span');
  showModal(): void {
    this.open = true;
  }
  close(): void {
    this.open = false;
  }
  select(): void {}
  override querySelector(): FakeElement {
    return this.words;
  }
}
/** The elements MapMaker's page has, by id. */
const PAGE = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const page = new Map<string, El>();
const byId = (id: string): El | null => {
  if (!PAGE.includes(` id="${id}"`)) return null;
  if (!page.has(id)) page.set(id, new El('div'));
  return page.get(id)!;
};
beforeEach(() => {
  page.clear();
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  vi.stubGlobal('document', { createElement: (tag: string) => new El(tag), getElementById: byId });
});

const lib = builtInSetPieces();
const HOUSE = 'house';
const TRIM = 'its trim (ledges, sills, skirting and such)';
const UPPER = "the upper storeys' own materials";

type Result = ReturnType<typeof roomCommand>;
const run = (doc: MapDocument, r: Result): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(doc, r.command);
};
/** A house of 3 × 2 bays with a storey over it that hangs a bay out on posts, in a style (none: the map theme's). */
const house = (style?: string, theme = 'core.prototype'): MapDocument => {
  const blank = newMapDocument('House');
  let doc: MapDocument = { ...blank, classicStructure: { ...blank.classicStructure, theme } };
  doc = run(doc, roomCommand(doc, { x0: 20, y0: 20, x1: 22, y1: 21 }, 0, 'room', lib));
  doc = run(doc, roomCommand(doc, { x0: 20, y0: 20, x1: 23, y1: 21 }, 1, 'room', lib));
  doc = { ...doc, setPieces: [{ ...doc.setPieces![0]!, id: HOUSE }] };
  return style ? run(doc, dressBuildingCommand(doc, HOUSE, { style }, lib)) : doc;
};

/** MapMaker with this map open. */
function maker(start: MapDocument) {
  const history = new EditHistory(start);
  const app = {
    get doc() {
      return history.doc;
    },
    setPieceLib: lib,
    placementOf: (id: string) => history.doc.setPieces?.find((p) => p.id === id),
    pieceDef: (id: string) => piecesFor(history.doc, lib).get(id),
    run: (label: string, command: Parameters<EditHistory['execute']>[1]) => void history.execute(label, command),
    toast: () => undefined,
  };
  const tools = Object.assign(Object.create(SetPieceTools.prototype), { app, myLooks: new Map(), myLooksRev: 0, renderMyLooks: () => undefined, renderPieceInfo: () => undefined }) as SetPieceTools;
  return {
    history,
    tools,
    /** Open "Save as my style…" on a piece: what it says goes (null: nothing). */
    asks(id = HOUSE): string | null {
      byId('ed-look-dialog')!.open = false;
      tools.saveLookDialog(id);
      expect(byId('ed-look-dialog')!.open).toBe(true);
      const line = byId('ed-look-loses');
      return !line || line.hidden ? null : line.textContent;
    },
    save: () => byId('ed-look-ok')!.onclick!(),
  };
}

/** What a map shows of the house: how many pieces of trim, and each part by its address: where it stands, its shape (size, turn, tilt, openings) and what it is drawn in. */
const shows = (doc: MapDocument) => {
  const map: MapDocument & { setPieceTrim?: unknown[] } = expandSetPieces(doc, lib).map;
  const def = piecesFor(doc, lib).get(doc.setPieces!.find((p) => p.id === HOUSE)!.piece)!;
  const parts = new Map<string, { at: string; in: string }>();
  for (const e of map.entities) {
    if (e.kind === 'block' && e.id.startsWith(`sp_${HOUSE}_`)) parts.set(buildingPartDress(def, Number(e.id.split('_').pop()))!.addresses[0]!, { at: JSON.stringify([e.position, e.size, e.yaw, e.pitch, e.roll, e.doorways]), in: `${e.material} ${e.tint}` });
  }
  return { trim: map.setPieceTrim?.length ?? 0, parts };
};
/**
 * What went from the house between two maps, as drawn; `else`: any other part that is gone or drawn in another material
 * (a wall's length isn't asked: it reaches to the posts at its ends, so it follows their look).
 */
const gone = (before: MapDocument, after: MapDocument) => {
  const [was, now] = [shows(before), shows(after)];
  const post = (a: string) => /:(post|support):/.test(a);
  const repainted = [...was.parts].filter(([a, q]) => !post(a) && now.parts.has(a) && now.parts.get(a)!.in !== q.in).map(([a]) => a);
  return {
    trim: was.trim > 0 && now.trim === 0,
    posts: [...was.parts].some(([a, q]) => post(a) && now.parts.get(a)?.at !== q.at),
    upper: repainted.some((a) => !a.startsWith('0:')),
    else: [...repainted.filter((a) => a.startsWith('0:')), ...[...was.parts.keys()].filter((a) => !post(a) && !now.parts.has(a))],
  };
};

describe('"Save as my style…" names what a style of your own can\'t hold, before you save', () => {
  it('in every shipped style: the trim, the posts\' look and the upper storeys\' materials, where they go, and nothing else goes', () => {
    const said: Record<string, string | null> = {};
    for (const style of lib.packs.keys()) {
      const start = house(style);
      const m = maker(start);
      const words = m.asks();
      m.save();
      const went = gone(start, m.history.doc);
      expect({ style, trim: !!words?.includes(TRIM), posts: !!words?.includes("its posts' look"), upper: !!words?.includes(UPPER), else: [] }).toEqual({ style, ...went });
      said[style] = words;
    }
    const name = piecesFor(house(), lib).get(house().setPieces![0]!.piece)!.displayName;
    const says = (what: string, them = 'them') => `Not kept in a style of your own: ${what}. ${name} loses ${them} when you save; Undo brings ${them} back.`;
    expect(said).toMatchObject({
      imperial: says(TRIM, 'it'),
      urban: says(TRIM, 'it'),
      collegiate: says(`${TRIM} and its posts' look (quoins)`),
      medieval: says(`${TRIM}, its posts' look (timber post) and ${UPPER}`),
      frontier: says("its posts' look (timber post)", 'it'),
      gothic: null,
      suburban: null,
    });
  });

  it('for a building in the map theme\'s style too; and Undo brings it back, as it says', () => {
    const start = house(undefined, 'core.medieval');
    const m = maker(start);
    // (Posts follow a style of the building's own, never the theme's.)
    expect(m.asks()).toContain(`: ${TRIM} and ${UPPER}. `);
    m.save();
    expect(gone(start, m.history.doc)).toEqual({ trim: true, posts: false, upper: true, else: [] });
    m.history.undo();
    expect(shows(m.history.doc)).toEqual(shows(start));
  });

  it('with the number of linked copies it goes from', () => {
    const one = house('imperial');
    const p: SetPiecePlacement = one.setPieces![0]!;
    const start = { ...one, setPieces: [p, { ...p, id: 'b', x: p.x + 8 }, { ...p, id: 'c', x: p.x + 16 }] };
    expect(maker(start).asks()).toContain(' (3 copies) loses it ');
    // One in a style of its own keeps that.
    expect(maker({ ...start, setPieces: [p, { ...p, id: 'b', x: p.x + 8 }, { ...p, id: 'c', x: p.x + 16, pack: 'collegiate' }] }).asks()).toContain(' (2 copies) loses it ');
  });

  it('not what stays: a storey in a style of its own, posts and Materials set by hand, a style of your own, a kit piece', () => {
    const plain = house();
    // The ground storey in Imperial Arena, the building in none: its trim stays with it.
    const storey = maker(run(plain, dressBuildingCommand(plain, HOUSE, { storeys: { 0: 'imperial' } }, lib)));
    const trim = shows(storey.history.doc).trim;
    expect(trim).toBeGreaterThan(0);
    expect(storey.asks()).toBeNull();
    storey.save();
    expect(shows(storey.history.doc).trim).toBe(trim);
    // Both: only the storeys in the building's style lose theirs.
    const medieval = house('medieval');
    const both = maker(run(medieval, dressBuildingCommand(medieval, HOUSE, { storeys: { 1: 'imperial' } }, lib)));
    expect(both.asks()).toContain(`: ${TRIM} and its posts' look (timber post). `);
    // Quoins picked by hand and brick across the building are its own.
    const frontier = house('frontier');
    expect(maker(run(frontier, setPostsCommand(frontier, HOUSE, 'quoin', lib))).asks()).toBeNull();
    const brick = maker(run(medieval, dressBuildingCommand(medieval, HOUSE, { roles: { stone: { material: 'core.pbr_brick_old', tint: null } } }, lib)));
    expect(brick.asks()).toContain(`: ${TRIM} and its posts' look (timber post). `);
    // Saved once, there is nothing left to lose; a kit piece never takes any of it.
    const again = maker(medieval);
    again.asks();
    again.save();
    expect(again.asks()).toBeNull();
    const kit = [...lib.pieces.values()].find((q) => !q.building && q.packs.includes('collegiate'))!;
    expect(maker({ ...plain, setPieces: [{ id: 'kit', piece: kit.id, x: 2, y: 2, z: 0, rotation: 0, mirror: false, pack: 'collegiate' }] }).asks('kit')).toBeNull();
  });

  it('and not when the same dialog renames a style', () => {
    const m = maker(house('collegiate'));
    expect(m.asks()).not.toBeNull();
    m.save();
    const mine = m.history.doc.lookDefs![0]!;
    byId('ed-look-loses')!.hidden = false;
    m.tools.lookNameDialog(mine.id);
    expect(byId('ed-look-title')!.textContent).toBe('Rename style');
    expect(byId('ed-look-loses')!.hidden).toBe(true);
  });
});
