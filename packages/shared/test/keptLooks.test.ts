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
  deckCommand,
  derivationOf,
  dressBuildingCommand,
  EditHistory,
  emptyPaint,
  expandSetPieces,
  invertCommand,
  keepCurrentLookCommand,
  loadMap,
  moveCommand,
  newMapDocument,
  openingCommand,
  pieceAsItStands,
  piecesFor,
  roomCommand,
  serializeMap,
  stepsCommand,
  structurePaintCommand,
  structurePaintTarget,
  type BuildingDress,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type PartRule,
  type PieceScope,
  type Rotation,
  type SetPiecePlacement,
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

describe('a room drawn between two buildings joins them, and each keeps its look', () => {
  const at = (doc: MapDocument, i: number): SetPiecePlacement => doc.setPieces![i]!;
  const room = (doc: MapDocument, x0: number, y0: number, x1: number, y1: number): MapDocument => run(doc, roomCommand(doc, { x0, y0, x1, y1 }, 0));
  /** Two rooms 8 m apart. The second has a door, a deck and steps up to it, and is turned by quarters. */
  const two = (rotation: Rotation, theme = 'core.prototype'): MapDocument => {
    const start = blank();
    let doc = room(room({ ...start, classicStructure: { ...start.classicStructure, theme } }, 0, 0, 1, 1), 4, 0, 5, 1);
    doc = run(doc, openingCommand(doc, { bay: [4, 0], side: 'S' }, 0, 'door'));
    doc = run(doc, deckCommand(doc, { x0: 5, y0: 1, x1: 5, y1: 1 }, 0, 1.5));
    doc = run(doc, stepsCommand(doc, 5, 0, 0, 'N', 1.5));
    return { ...doc, setPieces: [at(doc, 0), { ...at(doc, 1), rotation }] };
  };
  const joined = (doc: MapDocument): MapDocument => {
    const h = new EditHistory(doc);
    h.execute('Room', ok(roomCommand(doc, { x0: 2, y0: 0, x1: 3, y1: 1 }, 0)).command);
    const after = h.doc;
    expect(after.setPieces).toHaveLength(1);
    const opened = loadMap(serializeMap(after), undefined, { forEditing: true, openWithErrors: true });
    expect(opened.ok && opened.map).toEqual(after);
    h.undo();
    expect(h.doc).toEqual(doc);
    expect(serializeMap(h.doc)).toBe(serializeMap(doc));
    return after;
  };
  interface Made {
    e: Block;
    rule: PartRule;
  }
  /** A copy's blocks, with the rule that made each. */
  const made = (doc: MapDocument, p: SetPiecePlacement): Made[] => {
    const { rules } = derivationOf(pieceAsItStands(doc, piecesFor(doc, lib), p)!)!;
    return drawn(doc, p.id).map((e) => ({ e, rule: rules[numberOf(e)]! }));
  };
  const numberOf = (e: Block): number => Number(e.id.slice(e.id.lastIndexOf('_') + 1));
  /** What stands there after the join: of that rule, the nearest over its middle (a slab may go on over more bays; a wall two share stands on their line, 0.25 m further). */
  const now = (after: MapDocument, { e, rule }: Made): Block | undefined => {
    const middle = (q: Block): number[] => [q.position[0], q.position[1] + q.size[1] / 2, q.position[2]];
    const off = (q: Block): number[] => middle(q).map((v, k) => Math.abs(v - middle(e)[k]!));
    const there = made(after, at(after, 0)).filter((q) => q.rule === rule && off(q.e).every((d, k) => d < q.e.size[k]! / 2 + 0.3));
    return there.map((q) => q.e).sort((p, q) => Math.hypot(...off(p)) - Math.hypot(...off(q)))[0];
  };
  /** The parts of the buildings that look otherwise after the join. (Not a parapet: a side of it may be gone, or one with the other building's: roofPaint.test.ts.) */
  const changed = (was: MapDocument, after: MapDocument): string[] =>
    was.setPieces!.flatMap((p, i) =>
      made(was, p).flatMap((q) => {
        const e = now(after, q);
        return q.rule === 'parapet' || (e && look(e) === look(q.e)) ? [] : [`${['first', 'second'][i]}: ${q.rule} ${look(q.e)}, now ${e ? look(e) : 'gone'}`];
      }),
    );

  it('kept as the theme changed: every part of both, also of one turned', () => {
    for (const rotation of [0, 1, 2, 3] as const) {
      const doc = keep(two(rotation));
      expect(new Set(made(doc, at(doc, 1)).map((q) => q.rule))).toEqual(new Set(['floor', 'wall', 'opening', 'ceiling', 'corner', 'stair', 'support', 'rail', 'parapet']));
      expect(changed(doc, joined(doc)), `turned ${rotation}`).toEqual([]);
    }
  });

  it('kept as Materials (a theme with a style): on the parts of the second where the first has others; nothing is painted where both have the same', () => {
    const was = two(0, 'core.medieval');
    const neon = run(was, dressBuildingCommand(was, at(was, 0).id, { style: 'neon' }));
    for (const map of [was, neon]) {
      const doc = applyCommand(map, keepCurrentLookCommand(map, lib, 'core.snow_outpost').command);
      expect(at(doc, 1).overrides).toEqual({ roles: expect.anything() });
      const after = joined(doc);
      expect(changed(doc, after)).toEqual([]);
      expect(!!buildingsOn(after)[0]!.def.building.paint).toBe(map === neon);
    }
  });

  it('two that touch: the wall between them looks as it did, whichever of them draws it; the posts at its ends, now one each, are the first one’s', () => {
    // Side by side, one wall drawn between them (an older map, or one moved against the other): the first draws it, or the one with a door in it.
    const beside = (door: boolean): MapDocument => {
      const [one, other] = [room(blank(), 0, 0, 1, 1), room(blank(), 2, 0, 3, 1)];
      const doc: MapDocument = { ...one, setPieces: [at(one, 0), { ...at(other, 0), id: 'second', piece: 'local.second' }], setPieceDefs: [one.setPieceDefs![0]!, { ...other.setPieceDefs![0]!, id: 'local.second' }] };
      return door ? run(doc, openingCommand(doc, { bay: [2, 0], side: 'W' }, 0, 'door')) : doc;
    };
    // Painted all over: by number, as a kept look is held, or by address, as the next edit leaves it (the wall it no longer draws too).
    const byNumber = (doc: MapDocument, i: number, style: SurfaceStyle): MapDocument => {
      const paint = Object.fromEntries(pieceAsItStands(doc, piecesFor(doc, lib), at(doc, i))!.parts.flatMap((q, n) => (q.kind === 'block' ? [[n, style]] : [])));
      return { ...doc, setPieces: doc.setPieces!.map((p, n) => (n === i ? { ...p, overrides: { paint } } : p)) };
    };
    const byAddress = (doc: MapDocument, i: number, style: SurfaceStyle): MapDocument =>
      run(doc, dressBuildingCommand(doc, at(doc, i).id, { paint: derivationOf(piecesFor(doc, lib).get(at(doc, i).piece)!)!.addresses.map((a) => ({ at: a, style })) }));
    for (const door of [false, true])
      for (const paint of [byNumber, byAddress])
        for (const first of [BRICK, null]) {
          const doc = paint(first ? paint(beside(door), 0, first) : beside(door), 1, BOARDS);
          const theirs = first ? look(first) : 'core.proto_trim null';
          // (Each draws half of the wall with the door in it, with a post at the half's free end: those two go.)
          const got = changed(doc, room(doc, 0, 2, 3, 3)).filter((c) => !door || !/ corner .* gone$/.test(c));
          expect(got, `${door ? 'a door' : 'a wall'}, ${paint.name}, the first ${theirs}`).toEqual(Array(2).fill(`second: corner ${look(BOARDS)}, now ${theirs}`));
        }
  });

  it('a hall over 64 m (its parapet laid in two blocks a side), one side in brick: joined, every part looks as it did, and undo gives the map back', () => {
    // The hall is first on the map; the room at its end has a door on the line between them, so the hall leaves that wall to it.
    const [one, other] = [room(blank(), 0, 0, 19, 2), room(blank(), 20, 0, 22, 0)];
    let doc: MapDocument = { ...one, setPieces: [at(one, 0), { ...at(other, 0), id: 'second', piece: 'local.second' }], setPieceDefs: [one.setPieceDefs![0]!, { ...other.setPieceDefs![0]!, id: 'local.second' }] };
    doc = run(doc, openingCommand(doc, { bay: [20, 0], side: 'W' }, 0, 'door'));
    /** The hall's parapet to the north, without its coping. */
    const north = (m: MapDocument): Block[] => made(m, at(m, 0)).filter((q) => q.rule === 'parapet' && q.e.position[2] > 7 && q.e.size[1] > 0.5).map((q) => q.e);
    const brick = (m: MapDocument): string[] => made(m, at(m, 0)).filter((q) => look(q.e) === look(BRICK)).map((q) => q.e.id);
    const t = structurePaintTarget(doc, expandSetPieces(doc, lib), lib, { box: { kind: 'wall', sourceId: north(doc)[1]!.id }, normal: [0, 0, 1] });
    if (t.kind !== 'part') throw new Error(t.kind);
    doc = keep(applyCommand(doc, structurePaintCommand(doc, t, BRICK, 'surface', 'part')));
    // A room in the corner between them: one building, its roof a longer rectangle.
    const { command } = ok(roomCommand(doc, { x0: 20, y0: 1, x1: 22, y1: 2 }, 0));
    const after = applyCommand(doc, command);
    expect(after.setPieces).toHaveLength(1);
    for (const m of [doc, after]) {
      expect(north(m)).toHaveLength(2);
      expect(brick(m)).toEqual(north(m).map((e) => e.id));
    }
    expect(changed(doc, after)).toEqual([]);
    expect(applyCommand(after, invertCommand(command))).toEqual(doc);
    // The second one long, joined by a room drawn between.
    const far = keep(room(room(blank(), 0, 0, 1, 1), 4, 0, 23, 1));
    expect(changed(far, joined(far))).toEqual([]);
  });

  it('a part left out of the second one by its number stays out', () => {
    const doc = two(0);
    const parts = (['corner', 'wall'] as const).map((rule) => made(doc, at(doc, 1)).find((q) => q.rule === rule)!);
    const out: MapDocument = { ...doc, setPieces: [at(doc, 0), { ...at(doc, 1), overrides: { hide: parts.map((q) => numberOf(q.e)) } }] };
    const after = joined(out);
    expect(parts.map((q) => now(after, q))).toEqual([undefined, undefined]);
    expect(changed(out, after)).toEqual([]);
  });
});

describe('two linked copies of a room, one of them moved', () => {
  /** Side by side (the second a cell east), the second leaves the wall between them to the first: 18 parts, not 22, and those after the wall are numbered otherwise. */
  const two = (cells: number): MapDocument => {
    const doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
    const p = doc.setPieces![0]!;
    return { ...doc, setPieces: [{ ...p, id: 'copyA' }, { ...p, id: 'copyB', x: p.x + cells }] };
  };
  const [near, far] = [two(1), two(4)];
  /** One of them moved 24 m away from the other, or up to its side. */
  const move = (doc: MapDocument, id = 'copyA'): EditCommand => {
    const [a, b] = doc.setPieces!;
    const cells = b!.x - a!.x === 1 ? -3 : 3;
    return ok(moveCommand(doc, { tiles: [], entities: [], setPieces: [id] }, id === 'copyA' ? cells : -cells, 0, 0));
  };
  /** The parts of the second that look otherwise after the first has moved: what each is, and where. */
  const otherwise = (doc: MapDocument): string[] => {
    const made = (m: MapDocument) => {
      const { rules } = derivationOf(pieceAsItStands(m, piecesFor(m, lib), m.setPieces![1]!)!)!;
      return drawn(m, 'copyB').map((e) => ({ e, rule: rules[Number(e.id.slice(e.id.lastIndexOf('_') + 1))]! }));
    };
    const after = made(applyCommand(doc, move(doc)));
    return made(doc).flatMap(({ e, rule }) => {
      // (A floor, a ceiling or a parapet that ran on to the wall they shared ends 0.25 m further or nearer now.)
      const now = after.find((r) => r.rule === rule && r.e.position.every((v, k) => Math.abs(v - e.position[k]!) < 0.3));
      return now && look(now.e) !== look(e) ? [`${rule} ${place(e)}`] : [];
    });
  };

  it('their look kept, then the move undone: every part of both looks as it did, and the map is as it was', () => {
    for (const doc of [keep(near), keep(far)]) {
      const beside = doc.setPieces![1]!.x === 1;
      expect(doc.setPieces!.map((p) => Object.keys(p.overrides!.paint!).length)).toEqual([22, beside ? 18 : 22]);
      for (const id of ['copyA', 'copyB']) {
        const h = new EditHistory(doc);
        h.execute('Move', move(doc, id));
        expect(drawn(h.doc, 'copyB')).toHaveLength(beside ? 22 : 18);
        h.undo();
        expect(h.doc).toEqual(doc);
        expect(serializeMap(h.doc)).toBe(serializeMap(doc));
        for (const p of ['copyA', 'copyB']) expect(looks(h.doc, p)).toEqual(looks(doc, p));
      }
    }
  });

  it('painted by hand, each part in a colour of its own (held by address): every part keeps it, the first moved away or up to the second', () => {
    for (const doc of [near, far]) {
      const paint = derivationOf(doc.setPieceDefs![0]!)!.addresses.map((at, i) => ({ at, style: { material: BRICK.material, tint: `#${(0x100000 + i).toString(16)}` } }));
      expect(otherwise(run(doc, dressBuildingCommand(doc, 'copyB', { paint })))).toEqual([]);
    }
  });

  // KNOWN FAULT, for landing 3 to cure (docs/MAPMAKER_BLOCKS.md 1.1): a kept look is held by the parts' numbers, and the
  // numbers after the shared wall shift as the copy takes that wall or leaves it. So today 6 of its 18 parts look
  // otherwise once its neighbour has gone, and 4 once it has come. Held by address they won't: these two fail then
  // ("Expect test to fail"), become plain `it`, and the count under them goes.
  const lost = [near, far].map((doc) => otherwise(keep(doc)));
  it.fails('their look kept, the first moved away: every part of the second keeps its look', () => expect(lost[0]).toEqual([]));
  it.fails('their look kept, the first moved up to the second: every part of the second keeps its look', () => expect(lost[1]).toEqual([]));
  it('(those two, as they are today: 6 and 4 parts look otherwise)', () => expect(lost.map((parts) => parts.length)).toEqual([6, 4]));
});
