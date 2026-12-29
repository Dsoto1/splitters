// What "Keep current look" kept (editor/paintLayers.ts keepCurrentLookCommand) is paint like any other from then on. It
// is held on each copy by the parts' numbers, and moves to the building, by address, the first time the building is
// edited (editor/buildTool.ts adoptCopyPaint). The move came after the edit and covered it: the first click with Paint
// showed nothing, Reset never did anything, and "Clear its paint too" left the kept walls as they were.
// A house in the theme's style keeps that style as its own instead (`pack`), with what a style gives besides materials.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingDefinition,
  buildingPartDress,
  buildingsOn,
  buildMapGeometry,
  builtInSetPieces,
  changeStyleCommand,
  changeStyleHover,
  clearPaintCommand,
  deckCommand,
  derivationOf,
  digBasementCommand,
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
  plinthCommand,
  renameBuildingCommand,
  roomCommand,
  serializeMap,
  setPostsCommand,
  setRoofCommand,
  setRuleCommand,
  setThemeCommand,
  stepsCommand,
  structurePaintCommand,
  structurePaintTarget,
  withCopyLook,
  type BuildingData,
  type BuildingDress,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type PartRule,
  type PieceScope,
  type PlayedTrim,
  type Rotation,
  type SetPieceDefinition,
  type SetPiecePlacement,
  type SurfaceStyle,
} from '../src/index.ts';
import { structureDatum } from '../src/map/structureGround.ts';

const lib = builtInSetPieces();
const BRICK: SurfaceStyle = { material: 'core.pbr_brick_red', tint: '#123456' };
const BOARDS: SurfaceStyle = { material: 'core.pbr_floorboards', tint: null };
type Block = Extract<MapEntity, { kind: 'block' }>;
type Built = SetPieceDefinition & { building: BuildingData };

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
    // (By its address from here on.)
    expect(after.setPieces!.map((p) => p.overrides)).toEqual([{ hide: ['0:wall:h1,0'] }, undefined]);
  });

  it('"Clear its paint too" on one linked copy takes the kept frames off all that have the same, and leaves a copy its own', () => {
    const kept = keep(pair());
    const frames = (doc: MapDocument) => doc.setPieces!.map((p) => p.overrides?.roles?.frames?.material);
    expect(new Set(frames(kept))).toEqual(new Set(['core.proto_trim']));
    expect(frames(applyCommand(kept, ok(clearPaintCommand(kept, ['copyA'], lib))))).toEqual([undefined, undefined]);
    // Painted otherwise by hand on the other copy: that one's own.
    const own: MapDocument = { ...kept, setPieces: kept.setPieces!.map((p) => (p.id === 'copyB' ? { ...p, overrides: { ...p.overrides, roles: { frames: { material: 'core.oak_beam', tint: null } } } } : p)) };
    expect(frames(applyCommand(own, ok(clearPaintCommand(own, ['copyA'], lib))))).toEqual([undefined, 'core.oak_beam']);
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

describe('the building card after "Keep current look": every part of the building looks as it did', () => {
  /** A 4 × 3-bay room with a door (a plinth has its steps there, and a base from 0.75 m up). */
  const room = (): MapDocument => {
    const doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: 3, y1: 2 }, 0));
    return run(doc, openingCommand(doc, { bay: [1, 0], side: 'S' }, 0, 'door'));
  };
  /** Two linked copies of it, wall to wall (the second leaves that wall to the first, so its parts have other numbers). */
  const pair = (): MapDocument => {
    const doc = room();
    const p = doc.setPieces![0]!;
    return { ...doc, setPieces: [{ ...p, id: 'copyA' }, { ...p, id: 'copyB', x: p.x + 2 }] };
  };
  const byHand = (doc: MapDocument): MapDocument => {
    const { def } = buildingsOn(doc)[0]!;
    const paint = derivationOf(def)!.addresses.map((at, i) => ({ at, style: { material: 'core.pbr_brick_red', tint: `#${(0x100000 + i).toString(16)}` } }));
    return run(doc, dressBuildingCommand(doc, doc.setPieces![0]!.id, { paint }));
  };
  /** Two linked copies apart, the second mirrored and turned, with a door in the west wall too: its steps widen the footprint a mirrored copy is turned over in. */
  const mirrored = (): MapDocument => {
    const one = room();
    const doc = run(one, openingCommand(one, { bay: [0, 1], side: 'W' }, 0, 'door'));
    const p = doc.setPieces![0]!;
    return { ...doc, setPieces: [{ ...p, id: 'copyA' }, { ...p, id: 'copyB', x: p.x + 6, rotation: 1, mirror: true }] };
  };
  /** Each part of each copy, by where it stands on the map (its height over that copy's floor), and its look. */
  const parts = (doc: MapDocument): Record<string, string> =>
    Object.fromEntries(
      doc.setPieces!.flatMap((p) => drawn(doc, p.id).map((e) => [`${p.id} ${place({ ...e, position: [e.position[0], e.position[1] - structureDatum(p), e.position[2]] })}`, look(e)])),
    );
  /** What is left of `was` in `now`: the parts that still stand where they stood. */
  const still = (was: Record<string, string>, now: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(now).filter(([k]) => k in was));

  it.each([
    ['its look kept', keep],
    ['each part painted by hand', byHand],
  ] as const)('a plinth put on, changed and taken off again: %s, one alone, two linked copies wall to wall, and one of two mirrored', (_, held) => {
    for (const [plain, count] of [[room(), 28], [pair(), 51], [mirrored(), 56]] as const) {
      // (The look kept before there is a plinth, and with one of 1 m: its base and steps have numbers too.)
      for (const start of [null, 1]) {
        const id = plain.setPieces!.at(-1)!.id;
        let doc = held(start ? run(plain, plinthCommand(plain, id, start)) : plain);
        const was = still(parts(plain), parts(doc));
        expect(Object.keys(was)).toHaveLength(count);
        const ground = doc.setPieces!.map((p) => structureDatum(p) - (start ?? 0));
        for (const to of [0.5, 1.5, 0.75, null]) {
          const { command } = ok(plinthCommand(doc, id, to));
          const after = applyCommand(doc, command);
          expect(still(was, parts(after)), `from ${start}, now ${to}`).toEqual(was);
          expect(after.setPieces!.map((p) => structureDatum(p))).toEqual(ground.map((y) => y + (to ?? 0)));
          expect(applyCommand(after, invertCommand(command))).toEqual(doc);
          doc = after;
        }
      }
    }
  });

  it('a plinth: a part left out by its number (an older map) stays out, and no other goes', () => {
    const plain = room();
    const { placement: p, def } = buildingsOn(plain)[0]!;
    const out: MapDocument = { ...plain, setPieces: [{ ...p, overrides: { hide: [derivationOf(def)!.rules.indexOf('corner')] } }] };
    const left = (doc: MapDocument): string[] => Object.keys(still(parts(plain), parts(doc))).sort();
    expect(left(out)).toHaveLength(27);
    expect(left(run(out, plinthCommand(out, p.id, 1)))).toEqual(left(out));
  });

  it.each<[string, (doc: MapDocument, id: string) => { command: EditCommand } | { error: string }]>([
    ['Posts', (doc, id) => setPostsCommand(doc, id, 'round')],
    ['Roof', (doc, id) => setRoofCommand(doc, id, 'gable')],
    ['a rule', (doc, id) => setRuleCommand(doc, id, 'ceilings', false)],
    ['Dig basement', (doc, id) => digBasementCommand(doc, id)],
    ['its name', (doc, id) => renameBuildingCommand(doc, id, 'Hall')],
  ])('%s, as the first edit after it: the parts that stay look as they did', (_, set) => {
    /** Each part of each copy by its address (a wall is another height without a ceiling), and its look. */
    const named = (doc: MapDocument): Record<string, string> =>
      Object.fromEntries(
        doc.setPieces!.flatMap((p) => {
          const { addresses } = derivationOf(pieceAsItStands(doc, piecesFor(doc, lib), p)!)!;
          return drawn(doc, p.id).map((e) => [`${p.id} ${addresses[Number(e.id.slice(e.id.lastIndexOf('_') + 1))]![0]}`, look(e)]);
        }),
      );
    for (const plain of [room(), pair()]) {
      const doc = keep(plain);
      const was = named(doc);
      const now = named(run(doc, set(doc, doc.setPieces!.at(-1)!.id)));
      expect(Object.keys(still(was, now)).length).toBeGreaterThan(Object.keys(was).length / 2);
      expect(still(was, now)).toEqual(still(now, was));
    }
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

  it('kept in a style of their own (a theme with a style): on the parts of the second where the first has another; nothing is painted where both have the same', () => {
    const was = two(0, 'core.medieval');
    const neon = run(was, dressBuildingCommand(was, at(was, 0).id, { style: 'neon' }));
    for (const map of [was, neon]) {
      const doc = applyCommand(map, keepCurrentLookCommand(map, lib, 'core.snow_outpost').command);
      // (Its frames follow the map's theme, whatever style it wears: kept too.)
      expect(at(doc, 1)).toEqual({ ...at(map, 1), pack: 'medieval', overrides: { roles: { frames: { material: 'core.oak_beam', tint: null } } } });
      const after = joined(doc);
      expect(changed(doc, after)).toEqual([]);
      expect(!!buildingsOn(after)[0]!.def.building.paint).toBe(map === neon);
    }
  });

  it('kept in a style of its own, and the first built after the theme changed: the first is in the new theme, the second as kept, its upper storeys too', () => {
    const start = blank();
    const medieval: MapDocument = { ...start, classicStructure: { ...start.classicStructure, theme: 'core.medieval' } };
    const upper = (doc: MapDocument): MapDocument => run(doc, roomCommand(doc, { x0: 4, y0: 0, x1: 5, y1: 1 }, 1));
    for (const storeys of [1, 2]) {
      const house = room(medieval, 4, 0, 5, 1);
      const kept = applyCommand(storeys > 1 ? upper(house) : house, keepCurrentLookCommand(storeys > 1 ? upper(house) : house, lib, 'core.snow_outpost').command);
      const two = room(kept, 0, 0, 1, 1);
      // (The new one is first on the map: the joined building is it.)
      const doc: MapDocument = { ...two, setPieces: [at(two, 1), at(two, 0)] };
      const walls = (i: number): string[] => [...new Set(made(doc, at(doc, i)).flatMap((q) => (q.rule === 'wall' ? [look(q.e)] : [])))].sort();
      expect(walls(0)).toEqual([look(lib.packs.get('snow')!.roles.stone as SurfaceStyle)]);
      // (Timber frame over castle stone: the Medieval style's rule for upper storeys.)
      expect(walls(1)).toEqual([lib.packs.get('medieval')!.roles.stone, ...(storeys > 1 ? [lib.packs.get('medieval')!.building!.upper!.stone] : [])].map((v) => look(v as SurfaceStyle)).sort());
      expect(changed(doc, joined(doc)), `${storeys} storeys`).toEqual([]);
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

  describe('one of them on a plinth', () => {
    /** The base under a building's floor (a plinth of 1 m: 0.75 m high, and nothing else under the floor is). */
    const base = (doc: MapDocument, i: number): Block[] => made(doc, at(doc, i)).filter((q) => q.rule === 'floor' && q.e.size[1] === 0.75).map((q) => q.e);
    const raise = (doc: MapDocument, i: number): MapDocument => run(doc, plinthCommand(doc, at(doc, i).id, 1));
    const paintBase = (doc: MapDocument, i: number, style: SurfaceStyle): MapDocument => {
      const t = structurePaintTarget(doc, expandSetPieces(doc, lib), lib, { box: { kind: 'wall', sourceId: base(doc, i)[0]!.id }, normal: [1, 0, 0] });
      if (t.kind !== 'part') throw new Error(t.kind);
      return applyCommand(doc, structurePaintCommand(doc, t, style, 'surface', 'part'));
    };

    it('the second: the first comes up onto it, and every part of both looks as it did, the base and the steps too', () => {
      for (const rotation of [0, 1, 2, 3] as const) {
        const doc = keep(raise(two(rotation), 1));
        const after = joined(doc);
        // (Turned once, its door leads into the room between: no steps there now.)
        const steps = Array(rotation === 1 ? 4 : 0).fill(expect.stringMatching(/^second: stair .* gone$/));
        expect(changed({ ...doc, setPieces: [{ ...at(doc, 0), lift: 1 }, at(doc, 1)] }, after), `turned ${rotation}`).toEqual(steps);
        expect(base(after, 0).filter((e) => look(e) === look(base(doc, 1)[0]!)).length).toBeGreaterThan(0);
      }
    });

    it('its base painted by hand: the joined one’s is, whichever of them had it and wherever its corner is now', () => {
      for (const i of [0, 1])
        for (const rotation of [0, 1, 2, 3] as const) {
          const after = joined(paintBase(raise(two(rotation), i), i, BRICK));
          // (One slab under all three rooms.)
          expect(base(after, 0).map((e) => [e.size[0], look(e)]), `${i}, turned ${rotation}`).toEqual([[24, look(BRICK)]]);
        }
      // The same alone, a room drawn to its west and its south: until 2026-12-22 the base went back to its stone.
      const one = paintBase(raise(room(blank(), 2, 2, 3, 3), 0), 0, BRICK);
      expect(base(room(room(one, 0, 2, 1, 3), 0, 0, 3, 1), 0).map(look)).toEqual([look(BRICK)]);
    });

    it('its base left out: under the first, which had none, there is one; its own stays out', () => {
      const out = (doc: MapDocument, i: number): MapDocument => {
        const { def, placement } = buildingsOn(doc)[i]!;
        return run(doc, dressBuildingCommand(doc, placement.id, { hide: [{ at: derivationOf(def)!.addresses.flat().filter((a) => a.includes(':plinth:')), hidden: true }] }));
      };
      expect(base(joined(out(raise(two(0), 1), 1)), 0)).toHaveLength(1);
      expect(base(joined(out(raise(two(0), 0), 0)), 0)).toHaveLength(0);
    });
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
      // (By address: a slab's four bays each have theirs.)
      expect(doc.setPieces!.map((p) => Object.keys(p.overrides!.paint!).length)).toEqual([28, beside ? 24 : 28]);
      expect(doc.setPieces!.flatMap((p) => Object.keys(p.overrides!.paint!)).filter((at) => !at.includes(':'))).toEqual([]);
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

  it('on two copies of a building of 1,024 bays, paint held for two thousand floors and ceilings each: the map opens again', () => {
    // (Four rooms of 16 by 16 bays, one building: 32 by 32.)
    const doc = [[0, 0], [16, 0], [0, 16], [16, 16]].reduce((d, [x, y]) => run(d, roomCommand(d, { x0: x!, y0: y!, x1: x! + 15, y1: y! + 15 }, 0)), blank());
    expect(doc.setPieces).toHaveLength(1);
    const p = doc.setPieces![0]!;
    const kept = keep({ ...doc, setPieces: [{ ...p, id: 'copyA', x: -30 }, { ...p, id: 'copyB', x: 10 }] });
    expect(Object.keys(kept.setPieces![1]!.overrides!.paint!).length).toBeGreaterThan(2000);
    const again = loadMap(serializeMap(kept), undefined, { forEditing: true, openWithErrors: true });
    expect(again.ok && again.map.setPieces).toEqual(kept.setPieces);
  });

  // (Held by the parts' numbers until map format v80: the numbers after the shared wall shift as the copy takes that wall
  // or leaves it, and 6 of its 18 parts looked otherwise once its neighbour had gone, 4 once it had come.)
  const moved = [near, far].map((doc) => otherwise(keep(doc)));
  it('their look kept, the first moved away: every part of the second keeps its look', () => expect(moved[0]).toEqual([]));
  it('their look kept, the first moved up to the second: every part of the second keeps its look', () => expect(moved[1]).toEqual([]));
});

describe('a house in the theme\'s style keeps it as its own: its materials, and its columns, ledges and skirting', () => {
  /** A house of 2 × 2 bays and two storeys with a door, in a theme: `copies` of it 16 m apart, linked. */
  const house = (theme: string, copies = 1): MapDocument => {
    const start = blank();
    let doc: MapDocument = { ...start, classicStructure: { ...start.classicStructure, theme } };
    for (const z of [0, 1]) doc = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 1, y1: 1 }, z));
    doc = run(doc, openingCommand(doc, { bay: [0, 0], side: 'S' }, 0, 'door'));
    const p = doc.setPieces![0]!;
    return { ...doc, setPieces: Array.from({ length: copies }, (_, i) => ({ ...p, id: `copy${i}`, x: p.x + 2 * i })) };
  };
  const kept = (doc: MapDocument, to: string): MapDocument => applyCommand(doc, keepCurrentLookCommand(doc, lib, to).command);
  const themed = (doc: MapDocument, to: string): MapDocument => applyCommand(doc, setThemeCommand(doc, to));
  /** Every part of every copy, and every piece of its trim, by where it stands, and its look. */
  const all = (doc: MapDocument): Record<string, string> => Object.assign({}, ...doc.setPieces!.map((p) => looks(doc, p.id)));
  const trim = (doc: MapDocument): string[] => ((expandSetPieces(doc, lib).map as MapDocument & PlayedTrim).setPieceTrim ?? []).map((b) => JSON.stringify([b.min, b.max, b.paint ?? null, b.surface ?? null])).sort();
  const solid = (doc: MapDocument): string[] => buildMapGeometry(doc).map((b) => JSON.stringify([b.min, b.max])).sort();
  const wall = (doc: MapDocument, id: string, z: number): Block => {
    const { rules, addresses } = derivationOf(pieceAsItStands(doc, piecesFor(doc, lib), doc.setPieces!.find((p) => p.id === id)!)!)!;
    return drawn(doc, id).find((e) => {
      const i = Number(e.id.slice(e.id.lastIndexOf('_') + 1));
      return rules[i] === 'wall' && addresses[i]![0]!.startsWith(`${z}:`);
    })!;
  };
  const styled = ['core.medieval', 'core.castle', 'core.temple', 'core.saloon', 'core.snow_outpost'];

  it('from a theme with a style to any other: every part, every piece of trim and every solid shape is as it was', () => {
    for (const from of styled) {
      const was = house(from);
      // (Castle, Medieval and Temple houses have trim; the others none, and get none from the new theme.)
      expect(trim(was).length > 0, from).toBe(['core.medieval', 'core.castle', 'core.temple'].includes(from));
      for (const to of [...styled, 'core.tomb', 'core.imperial']) {
        if (to === from) continue;
        const doc = kept(was, to);
        expect(all(doc), `${from} → ${to}`).toEqual(all(was));
        expect(trim(doc), `${from} → ${to}: trim`).toEqual(trim(was));
        expect(solid(doc), `${from} → ${to}: solid`).toEqual(solid(was));
      }
    }
  });

  it('a house with a storey in a style of its own keeps every material (its other storeys\' trim is the new theme\'s: no copy can hold that)', () => {
    const plain = house('core.medieval');
    const was = run(plain, dressBuildingCommand(plain, 'copy0', { storeys: { 1: 'frontier' } }));
    for (const to of ['core.castle', 'core.tomb']) {
      const doc = kept(was, to);
      expect(all(doc), to).toEqual(all(was));
      expect(solid(doc), to).toEqual(solid(was));
      expect(doc.setPieces![0]!.pack, to).toBeUndefined();
    }
  });

  it('Change style on one of its linked copies changes them all, as the line on the cursor says; the map theme\'s too', () => {
    const was = house('core.castle', 3);
    const doc = kept(was, 'core.medieval');
    expect(all(doc)).toEqual(all(was));
    expect(changeStyleHover(doc, 'copy1', 'neon', 'copy', lib)!.text).toMatch(/\(3 copies\) → Neon .*\(now Collegiate/);
    for (const [style, like] of [['neon', run(was, changeStyleCommand(was, 'copy1', 'neon'))], ['', was]] as const) {
      const after = run(doc, changeStyleCommand(doc, 'copy1', style));
      expect(all(after), style).toEqual(all(themed(like, 'core.medieval')));
      expect(trim(after), style).toEqual(trim(themed(like, 'core.medieval')));
      expect(after.setPieces!.map((p) => p.pack), style).toEqual([undefined, undefined, undefined]);
    }
    // A copy in another style of its own (an older map) is let be.
    const mixed: MapDocument = { ...doc, setPieces: doc.setPieces!.map((p) => (p.id === 'copy2' ? { ...p, pack: 'desert' } : p)) };
    expect(run(mixed, changeStyleCommand(mixed, 'copy1', 'neon')).setPieces!.map((p) => p.pack)).toEqual([undefined, undefined, 'desert']);
  });

  it('a storey put in another style shows on every copy; the rest of the house, its posts and its shape stay', () => {
    const was = house('core.castle', 2);
    const doc = kept(was, 'core.medieval');
    const set = { scope: 'storey', storey: 1, library: lib } as const;
    const after = run(doc, changeStyleCommand(doc, 'copy0', 'neon', set));
    // As the same step on the house before the theme changed.
    const like = run(was, changeStyleCommand(was, 'copy0', 'neon', set));
    expect(all(after)).toEqual(all(like));
    expect(trim(after)).toEqual(trim(like));
    expect(solid(after)).toEqual(solid(was));
    // Copies in different styles of their own: each stays in its own, over the storey's.
    const mixed: MapDocument = { ...doc, setPieces: doc.setPieces!.map((p) => (p.id === 'copy1' ? { ...p, pack: 'desert' } : p)) };
    const still = run(mixed, changeStyleCommand(mixed, 'copy0', 'neon', set));
    expect(still.setPieces!.map((p) => p.pack)).toEqual(['collegiate', 'desert']);
    expect(all(still)).toEqual(all(mixed));
  });

  it('Save as set piece: the piece has the look of the copy it is made from', () => {
    for (const [from, to] of [['core.castle', 'core.neon'], ['core.prototype', 'core.imperial'], ['core.saloon', 'core.medieval']] as const) {
      const doc = kept(house(from, 2), to);
      const def = doc.setPieceDefs![0]! as Built;
      const { pack: _pack, overrides: _overrides, ...copy } = doc.setPieces![1]!;
      const placed = (building: BuildingData): MapDocument => ({ ...doc, setPieceDefs: [buildingDefinition('local.saved', 'Saved', building)], setPieces: [{ ...copy, piece: 'local.saved' }] });
      const saved = placed(withCopyLook(doc, def, lib, [doc.setPieces![1]!]).building);
      expect(all(saved), from).toEqual(looks(doc, copy.id));
      expect(trim(saved).length, from).toBe(trim(doc).length / 2);
      // (The definition alone, as it was saved until 2026-12-22, is in the new theme's look.)
      expect(all(placed(def.building)), from).not.toEqual(looks(doc, copy.id));
    }
  });

  it('Paint goes on it as on any house: on the part clicked, or on every wall of every copy; Reset shows the style again', () => {
    const doc = kept(house('core.castle', 2), 'core.medieval');
    const click = (m: MapDocument, style: SurfaceStyle | null, scope: PieceScope): MapDocument => {
      const t = structurePaintTarget(m, expandSetPieces(m, lib), lib, { box: { kind: 'wall', sourceId: wall(m, 'copy1', 0).id }, normal: [0, 0, 1] });
      if (t.kind === 'refused') throw new Error(t.reason);
      return applyCommand(m, structurePaintCommand(m, t, style, 'surface', scope));
    };
    const one = click(doc, BRICK, 'part');
    expect(looks(one, 'copy1')).toEqual({ ...looks(doc, 'copy1'), [place(wall(doc, 'copy1', 0))]: look(BRICK) });
    expect(all(click(one, null, 'part'))).toEqual(all(doc));
    const across = click(doc, BOARDS, 'piece');
    for (const id of ['copy0', 'copy1']) for (const z of [0, 1]) expect(look(wall(across, id, z)), `${id}, storey ${z}`).toBe(look(BOARDS));
    expect(trim(across).length).toBe(trim(doc).length);
    expect(all(click(across, null, 'piece'))).toEqual(all(doc));
    // With a storey in a style of its own each copy holds Materials of its own instead: every wall of every copy all the same.
    const plain = house('core.castle', 2);
    const pinned = kept(run(plain, dressBuildingCommand(plain, 'copy0', { storeys: { 1: 'frontier' } })), 'core.imperial');
    expect(pinned.setPieces!.every((p) => p.overrides?.roles?.stone)).toBe(true);
    const both = click(pinned, BOARDS, 'piece');
    for (const id of ['copy0', 'copy1']) expect(look(wall(both, id, 0)), id).toBe(look(BOARDS));
    // (A copy in others of its own keeps them.)
    const other: MapDocument = { ...pinned, setPieces: pinned.setPieces!.map((p) => (p.id === 'copy0' ? { ...p, overrides: { ...p.overrides, roles: { ...p.overrides!.roles, stone: BRICK } } } : p)) };
    const apart = click(other, BOARDS, 'piece');
    expect([look(wall(apart, 'copy0', 0)), look(wall(apart, 'copy1', 0))]).toEqual([look(BRICK), look(BOARDS)]);
  });
});
