// What "Keep current look" kept (editor/paintLayers.ts keepCurrentLookCommand) is paint like any other from then on. It
// is held on each copy by the parts' numbers, and moves to the building, by address, the first time the building is
// edited (editor/buildTool.ts adoptCopyPaint). The move came after the edit and covered it: the first click with Paint
// showed nothing, Reset never did anything, and "Clear its paint too" left the kept walls as they were.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingPartDress,
  buildingsOn,
  builtInSetPieces,
  clearPaintCommand,
  dressBuildingCommand,
  emptyPaint,
  expandSetPieces,
  keepCurrentLookCommand,
  newMapDocument,
  openingCommand,
  roomCommand,
  structurePaintCommand,
  structurePaintTarget,
  type BuildingDress,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type PieceScope,
  type SurfaceStyle,
} from '../src/index.ts';

const lib = builtInSetPieces();
const BRICK: SurfaceStyle = { material: 'core.pbr_brick_red', tint: '#123456' };
const BOARDS: SurfaceStyle = { material: 'core.pbr_floorboards', tint: null };
type Block = Extract<MapEntity, { kind: 'block' }>;

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** A map in a theme whose rooms have no style of their own: their walls, floors and roofs are the theme's. */
const blank = (): MapDocument => {
  const d = newMapDocument('Kept looks');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [], theme: 'core.prototype' }, terrain: null };
};
/** The theme changed and the look kept: every part that followed the theme is pinned as it looked. */
const keep = (doc: MapDocument): MapDocument => applyCommand(doc, keepCurrentLookCommand(doc, lib, 'core.tomb').command);
/** The blocks a copy draws on the map. */
const drawn = (doc: MapDocument, id: string): Block[] => {
  const e = expandSetPieces(doc, lib);
  return e.map.entities.filter((q): q is Block => q.kind === 'block' && e.partOf.get(q.id) === id);
};
const place = (e: Block): string => [...e.position, ...e.size].map((n) => n.toFixed(2)).join();
const look = (e: { material: string | null; tint: string | null }): string => `${e.material} ${e.tint}`;
/** The look of each part of a copy, by where it stands. */
const looks = (doc: MapDocument, id: string): Record<string, string> => Object.fromEntries(drawn(doc, id).map((e) => [place(e), look(e)]));

describe('after "Keep current look", a change to a building shows at once', () => {
  /** A 2 × 2-bay room with a door. */
  const room = (): MapDocument => {
    const doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    return run(doc, openingCommand(doc, { bay: [0, 0], side: 'S' }, 0, 'door'));
  };
  /** Two linked copies of it side by side (the second leaves the wall between them to the first). */
  const pair = (): MapDocument => {
    const doc = room();
    const p = doc.setPieces![0]!;
    return { ...doc, setPieces: [{ ...p, id: 'copyA' }, { ...p, id: 'copyB', x: p.x + 1 }] };
  };
  /** Every part of every copy, on the room alone and on the pair: the map with its look kept, and as the new theme has it. */
  const parts = (): { doc: MapDocument; themed: MapDocument; id: string; e: Block }[] =>
    [room(), pair()].flatMap((was) => {
      const doc = keep(was);
      const themed: MapDocument = { ...was, classicStructure: { ...was.classicStructure, theme: doc.classicStructure.theme } };
      return doc.setPieces!.flatMap((p) => drawn(doc, p.id).map((e) => ({ doc, themed, id: p.id, e })));
    });
  const clicked = (doc: MapDocument, e: Block, style: SurfaceStyle | null, scope: PieceScope): EditCommand => {
    const t = structurePaintTarget(doc, expandSetPieces(doc, lib), lib, { box: { kind: 'wall', sourceId: e.id }, normal: [0, 0, 1] });
    if (t.kind === 'refused') throw new Error(t.reason);
    return structurePaintCommand(doc, t, style, 'surface', scope);
  };
  const click = (doc: MapDocument, e: Block, style: SurfaceStyle | null, scope: PieceScope): MapDocument => applyCommand(doc, clicked(doc, e, style, scope));
  /** What a part of the kept room is made of: a wall, the trim, the floor or the roof (these two look the same). */
  const madeOf = (e: Block): string => (e.material === 'core.proto_floor' ? (e.position[1] < 1 ? 'floor' : 'roof') : `${e.material}`);
  const alike = (doc: MapDocument, id: string, e: Block): string[] => drawn(doc, id).filter((q) => madeOf(q) === madeOf(e)).map(place);

  it('Paint, "This surface only": the part clicked, and no other of that copy', () => {
    const all = parts();
    expect(all).toHaveLength(62);
    for (const { doc, id, e } of all) expect(looks(click(doc, e, BRICK, 'part'), id), e.id).toEqual({ ...looks(doc, id), [place(e)]: look(BRICK) });
  });

  it('Paint, "Across the piece": every wall (or floor, roof, trim) of every copy, and nothing else', () => {
    for (const { doc, e } of parts()) {
      const after = click(doc, e, BOARDS, 'piece');
      for (const { id } of doc.setPieces!) expect(looks(after, id), `${e.id}, on ${id}`).toEqual({ ...looks(doc, id), ...Object.fromEntries(alike(doc, id, e).map((k) => [k, look(BOARDS)])) });
    }
  });

  it('Reset: the part clicked, or every one like it, goes back to the theme', () => {
    for (const { doc, themed, id, e } of parts()) {
      const [kept, theme] = [looks(doc, id), looks(themed, id)];
      expect(theme[place(e)], e.id).not.toBe(kept[place(e)]);
      expect(looks(click(doc, e, null, 'part'), id), e.id).toEqual({ ...kept, [place(e)]: theme[place(e)] });
      expect(looks(click(doc, e, null, 'piece'), id), e.id).toEqual({ ...kept, ...Object.fromEntries(alike(doc, id, e).map((k) => [k, theme[k]])) });
    }
  });

  it('a click in the look a part has already is no step (as on a part painted by hand)', () => {
    for (const { doc, e } of parts()) expect(emptyPaint(clicked(doc, e, { material: e.material!, tint: e.tint }, 'part')), e.id).toBe(true);
  });

  it('"Clear its paint too": off in one step, on every copy, and it stays off', () => {
    const own: (BuildingDress | null)[] = [null, { roles: { floor: BOARDS } }, { paint: [{ at: ['0:floor:0,0'], style: BOARDS }] }];
    for (const [was, change] of [room(), pair()].flatMap((m) => own.map((c) => [m, c] as const))) {
      const id = was.setPieces![0]!.id;
      const doc = keep(change ? run(was, dressBuildingCommand(was, id, change)) : was);
      const themed: MapDocument = { ...was, classicStructure: doc.classicStructure };
      const after = applyCommand(doc, ok(clearPaintCommand(doc, [id], lib)));
      // (A window put in later: what one copy still held moved to the building then, and every copy wore it again.)
      const window = (m: MapDocument): MapDocument => run(m, openingCommand(m, { bay: [0, 0], side: 'W' }, 0, 'window'));
      for (const p of was.setPieces!) {
        const what = `${p.id}, the building with ${JSON.stringify(change)}`;
        expect(new Set(Object.values(looks(doc, p.id))), what).toContain('core.proto_wall null');
        expect(looks(after, p.id), what).toEqual(looks(themed, p.id));
        expect(looks(window(after), p.id), `${what}, a window later`).toEqual(looks(window(themed), p.id));
      }
    }
  });

  it('"Clear its paint too" is about paint: a part left out of one copy stays out of that one only', () => {
    const kept = keep(pair());
    const doc: MapDocument = { ...kept, setPieces: kept.setPieces!.map((p) => (p.id === 'copyA' ? { ...p, overrides: { ...p.overrides, hide: [3] } } : p)) };
    const after = applyCommand(doc, ok(clearPaintCommand(doc, ['copyA'], lib)));
    for (const id of ['copyA', 'copyB']) expect(Object.keys(looks(after, id)), id).toEqual(Object.keys(looks(doc, id)));
    expect(after.setPieces!.map((p) => p.overrides)).toEqual([{ hide: [3] }, undefined]);
  });

  it('a part left out by its number (an older map) is put back by its address', () => {
    const doc = room();
    const { placement, def } = buildingsOn(doc)[0]!;
    const out: MapDocument = { ...doc, setPieces: [{ ...placement, overrides: { hide: [3] } }] };
    expect(drawn(out, placement.id)).toHaveLength(drawn(doc, placement.id).length - 1);
    const after = run(out, dressBuildingCommand(out, placement.id, { hide: [{ at: buildingPartDress(def, 3)!.addresses, hidden: false }] }));
    expect(looks(after, placement.id)).toEqual(looks(doc, placement.id));
  });
});
