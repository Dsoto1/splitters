// Linked copies of a structure that touch one another. Two of them side by side have one wall on the line they share:
// one draws it, the other leaves it out (editor/buildingJoins.ts), so that copy's parts are numbered otherwise than the
// structure's own list. Every tool that is given a part by its number (`sp_<copy>_<n>`: Paint, Explode, a storey's
// style by click, "Keep current look", what the cursor says of a surface, the decks of the level view, paint an older
// map holds by number) must read the copy as it stands (pieceAsItStands). They looked the number up in the structure's
// list: on the second of two rooms side by side, 13 of 18 clicks with "this part only" painted another part or none,
// and Explode put the shared wall there twice. A structure's paint is held by address (`0:parapet:0#3`), and a part has
// the same address on every copy: those of a flat roof's parapet, a corner's stones and a wall split beside a corner
// were counted among what each copy drew, so paint on the north parapet was on the west one of the copy beside it.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildingPartDress,
  buildingsOn,
  builtInSetPieces,
  coreThemes,
  deckCommand,
  deckPartLevels,
  dressBuildingCommand,
  expandSetPieces,
  explodeSetPieceCommand,
  keepCurrentLookCommand,
  MapActions,
  MapDocument as MapSchema,
  newMapDocument,
  openingCommand,
  partRuleOf,
  pieceAsItStands,
  piecesFor,
  placePresetCommand,
  roomCommand,
  setPieceFromSelection,
  setPostsCommand,
  storeyOfPart,
  structurePaintCommand,
  structurePaintTarget,
  surfaceLayer,
  wallCommand,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type MapStep,
  type SetPiecePlacement,
  type StructureTarget,
} from '../src/index.ts';

const lib = builtInSetPieces();
const BRICK = { material: 'core.pbr_brick_red', tint: '#123456' };
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (theme = 'core.city'): MapDocument => {
  const d = newMapDocument('Linked copies');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [], theme }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
/** A room of 2 × 2 bays, one map cell: a floor, 8 walls, a ceiling, 4 sides of parapet with their coping, 4 posts. */
const room = (theme?: string, storeys = 1): MapDocument => {
  let doc = blank(theme);
  for (let z = 0; z < storeys; z++) doc = run(doc, roomCommand(doc, { x0: 0, y0: 0, x1: 1, y1: 1 }, z));
  return doc;
};
/** A house of two storeys in the same cell: a door, windows, an inner wall. No side of it is like another. */
const house = (): MapDocument => {
  let doc = room(undefined, 2);
  doc = run(doc, openingCommand(doc, { bay: [0, 0], side: 'S' }, 0, 'door'));
  doc = run(doc, openingCommand(doc, { bay: [1, 1], side: 'N' }, 0, 'window'));
  doc = run(doc, openingCommand(doc, { bay: [0, 1], side: 'W' }, 1, 'window'));
  return run(doc, wallCommand(doc, [{ bay: [0, 0], side: 'E' }], 0));
};
/** The structure of the map's one building standing as these linked copies, named copyA, copyB… in the order they were placed. */
const linked = (doc: MapDocument, ...at: Partial<SetPiecePlacement>[]): MapDocument => ({ ...doc, setPieces: at.map((q, i) => ({ ...doc.setPieces![0]!, id: `copy${'ABCDEF'[i]!}`, ...q })) });
/** Two of them side by side: B's west side against A's east side. */
const pair = (doc: MapDocument): MapDocument => linked(doc, {}, { x: 1 });

type Block = Extract<MapEntity, { kind: 'block' }>;
/** The blocks a copy draws (all copies: no id). */
const drawn = (doc: MapDocument, id?: string): Block[] => {
  const ex = expandSetPieces(doc, lib);
  return ex.map.entities.filter((e): e is Block => e.kind === 'block' && (!id || ex.partOf.get(e.id) === id));
};
const mm = (n: number): string => (Math.round(n * 1000) / 1000 + 0).toFixed(3);
/** Where a block stands and how big it is; `dx`: moved that far east first. */
const where = (e: Block, dx = 0): string => [e.position[0] + dx, e.position[1], e.position[2], ...e.size].map(mm).join();
/** Painted by these tests (a theme's own bricks have no such tint). */
const painted = (e: Block): boolean => e.material === BRICK.material && e.tint === BRICK.tint;
const numberOf = (e: { id: string }): number => Number(e.id.slice(e.id.lastIndexOf('_') + 1));
/** What Paint has under the pointer on a block of a copy. */
const under = (doc: MapDocument, e: Block) => structurePaintTarget(doc, expandSetPieces(doc, lib), lib, { box: { kind: 'wall', sourceId: e.id }, normal: [0, 0, 1] });
const target = (doc: MapDocument, e: Block): StructureTarget => {
  const t = under(doc, e);
  if (t.kind === 'refused') throw new Error(`${e.id}: ${t.message}`);
  return t;
};

/** The numbers of a room's two walls on the east (on a copy that leaves its west walls they aren't the structure's own). */
const eastWalls = (doc: MapDocument, id: string): number[] => {
  const walls = drawn(doc, id).filter((e) => e.size[1] > 3 && e.size[2] > 1);
  const east = Math.max(...walls.map((e) => e.position[0]));
  return walls.filter((e) => e.position[0] === east).map(numberOf);
};

/** How much of block `e` lies inside block `r` (0 to 1). */
const inside = (e: Block, r: Block): number => {
  const over = (i: 0 | 2) => Math.max(0, Math.min(e.position[i] + e.size[i] / 2, r.position[i] + r.size[i] / 2) - Math.max(e.position[i] - e.size[i] / 2, r.position[i] - r.size[i] / 2)) / e.size[i];
  const up = Math.max(0, Math.min(e.position[1] + e.size[1], r.position[1] + r.size[1]) - Math.max(e.position[1], r.position[1])) / e.size[1];
  return over(0) * over(2) * up;
};

/**
 * "This part only" clicked on every block of every copy (`only`: on these). A click is wrong when, on the copy clicked,
 * anything but that block wears the paint (or nothing does); or when on another copy the paint is anywhere but on the
 * same part of the structure (found by where that part stands in a copy with nothing beside it), or that part is drawn
 * there without it.
 */
function clickAll(doc: MapDocument, only: (e: Block) => boolean = () => true): { clicks: Record<string, number>; wrong: string[] } {
  const clicks: Record<string, number> = {};
  const wrong: string[] = [];
  const alone = new Map(doc.setPieces!.map((p) => [p.id, drawn({ ...doc, setPieces: [p] })]));
  for (const p of doc.setPieces!) {
    const mine = drawn(doc, p.id).filter(only);
    clicks[p.id] = mine.length;
    for (const e of mine) {
      const t = under(doc, e);
      if (t.kind !== 'part') {
        wrong.push(`${e.id}: nothing to paint`);
        continue;
      }
      const after = applyCommand(doc, structurePaintCommand(doc, t, BRICK, 'surface', 'part'));
      const got = drawn(after, p.id).filter(painted).map((q) => where(q));
      if (got.length !== 1 || got[0] !== where(e)) wrong.push(`${e.id} at ${where(e)}: painted ${got.join(' and ') || 'nothing'}`);
      const same = alone.get(p.id)!.map((q) => inside(e, q) * inside(q, e));
      const part = same.indexOf(Math.max(...same));
      for (const o of doc.setPieces!) {
        if (o.id === p.id) continue;
        // (Null: a part only a copy that leaves a wall draws, the post at the free end of the wall it keeps.)
        const there = same[part]! > 0.4 ? alone.get(o.id)![part]! : null;
        const bad = drawn(after, o.id).find((q) => (painted(q) ? !there || Math.max(inside(q, there), inside(there, q)) < 0.8 : there && inside(q, there) > 0.9));
        if (bad) wrong.push(`${e.id}: on copy ${o.id} the paint ${painted(bad) ? 'is on' : 'is missing from'} ${bad.id}`);
      }
    }
  }
  return { clicks, wrong };
}

describe('Paint, "this part only": the part clicked, on every linked copy', () => {
  it.each<[string, Partial<SetPiecePlacement>[], Record<string, number>]>([
    ['a copy with nothing beside it', [{}, { x: 3 }], { copyA: 22, copyB: 22 }],
    ['side by side', [{}, { x: 1 }], { copyA: 22, copyB: 18 }],
    ['the second a quarter turned', [{}, { x: 1, rotation: 1 }], { copyA: 22, copyB: 18 }],
    ['the second half round', [{}, { x: 1, rotation: 2 }], { copyA: 22, copyB: 18 }],
    ['the second three quarters', [{}, { x: 1, rotation: 3 }], { copyA: 22, copyB: 18 }],
    // (A mirrored copy keeps all its walls, and its neighbour does too.)
    ['the second mirrored', [{}, { x: 1, mirror: true }], { copyA: 22, copyB: 22 }],
    ['the third touching on two sides', [{}, { x: 1, y: 1 }, { x: 1 }], { copyA: 22, copyB: 22, copyC: 13 }],
    // (B leaves one of its two walls there, and a post comes at the free end of the other.)
    ['touching along half a side', [{}, { x: 1, bay: [0, 1] }], { copyA: 22, copyB: 22 }],
  ])('two rooms: %s', (_, at, parts) => {
    const r = clickAll(linked(room(), ...at));
    expect(r.clicks).toEqual(parts);
    expect(r.wrong).toEqual([]);
  });

  it('a house of two storeys, however the second is turned; the first is the one that leaves a wall where the second has its window', () => {
    for (const rotation of [0, 1, 2, 3] as const) {
      const r = clickAll(linked(house(), {}, { x: 1, rotation }));
      expect(r.wrong, `turned ${rotation}`).toEqual([]);
    }
    // Both leave something there: B its walls to A, A the wall upstairs to B's window.
    const two = pair(house());
    const pieces = piecesFor(two, lib);
    expect(two.setPieces!.map((p) => pieceAsItStands(two, pieces, p) !== pieces.get(p.piece))).toEqual([true, true]);
  });

  const isCorner = (doc: MapDocument) => (e: Block) => partRuleOf(doc, e.id, lib)?.rule === 'corner';
  /** The parapet round a flat roof (each side and its coping): the blocks standing on the roof of a room of one storey. */
  const isParapet = (e: Block) => e.position[1] >= 4;

  it('a flat roof’s parapet: the side painted, or left out, is that side of every copy', () => {
    const doc = pair(room());
    expect([drawn(doc, 'copyA').filter(isParapet).length, drawn(doc, 'copyB').filter(isParapet).length]).toEqual([8, 6]);
    expect(clickAll(doc, isParapet)).toEqual({ clicks: { copyA: 8, copyB: 6 }, wrong: [] });
    // Each side of A's left out in turn: it is gone from both copies (B has none on the west, where A stands).
    const sides = (d: MapDocument, id: string, dx: number) => drawn(d, id).filter(isParapet).map((e) => where(e, dx)).sort();
    for (const e of drawn(doc, 'copyA').filter(isParapet)) {
      const t = target(doc, e);
      if (t.kind !== 'part') throw new Error(t.kind);
      const without = run(doc, dressBuildingCommand(doc, 'copyA', { hide: [{ at: buildingPartDress(t.def, t.index)!.addresses, hidden: true }] }));
      for (const [id, dx] of [['copyA', 0], ['copyB', -8]] as const) expect(sides(without, id, dx), `${e.id} on ${id}`).toEqual(sides(doc, id, dx).filter((w) => w !== where(e)));
    }
  });

  it('a parapet with a neighbour along its middle: two pieces there, one side of the roof on the other copies', () => {
    const one = blank();
    const hall = run(one, roomCommand(one, { x0: 0, y0: 0, x1: 1, y1: 5 }, 0));
    // A's end stands against the middle of B's east side; A was there first, so B leaves its wall and its parapet there to it.
    const doc = linked(hall, { x: 1, y: 1, rotation: 1 }, {});
    const east = drawn(doc, 'copyB').filter((e) => isParapet(e) && e.position[0] > 3.5 && e.size[1] > 0.5 && e.size[2] > 1);
    expect(east).toHaveLength(2);
    for (const e of east) {
      const after = applyCommand(doc, structurePaintCommand(doc, target(doc, e), BRICK, 'surface', 'part'));
      expect(drawn(after, 'copyB').filter(painted).map((q) => q.id)).toEqual(east.map((q) => q.id));
      expect(drawn(after, 'copyA').filter(painted).map((q) => Math.max(...q.size) > 20)).toEqual([true]);
    }
  });

  it('a parapet over 64 m is laid in two blocks: one side of the roof still, on every copy', () => {
    const one = blank();
    const hall = run(one, roomCommand(one, { x0: 0, y0: 0, x1: 19, y1: 1 }, 0));
    // B stands at A's east end and leaves its west side to A.
    const doc = linked(hall, {}, { x: 10 });
    /** Which side of its copy a block of the parapet is on, and whether it is the coping. */
    const side = (e: Block): string => {
      const middle = e.id.includes('copyB') ? 116 : 36;
      return `${e.size[0] > 1 ? (e.position[2] > 0 ? 'north' : 'south') : e.position[0] > middle ? 'east' : 'west'} ${e.position[1]}`;
    };
    const round = (d: MapDocument, id: string) => drawn(d, id).filter(isParapet);
    expect([round(doc, 'copyA').length, round(doc, 'copyB').length]).toEqual([12, 10]);
    for (const e of [...round(doc, 'copyA'), ...round(doc, 'copyB')]) {
      const after = applyCommand(doc, structurePaintCommand(doc, target(doc, e), BRICK, 'surface', 'part'));
      for (const id of ['copyA', 'copyB']) expect(drawn(after, id).filter(painted).map((q) => q.id), `${e.id} (${side(e)}) on ${id}`).toEqual(round(doc, id).filter((q) => side(q) === side(e)).map((q) => q.id));
    }
  });

  it('halls over 64 m, end to end or along one another (the second leaves the wall between them): a click on any block paints its part, however many blocks that is, on both', () => {
    const hall = (bays: number): MapDocument => run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1: bays - 1, y1: 1 }, 0));
    /** The space these blocks fill (null: no block), moved back by the copy's offset. */
    const box = (es: Block[], dx = 0, dz = 0) => (es.length ? [0, 1, 2].map((k) => [Math.min(...es.map((e) => e.position[k]! - (k === 1 ? 0 : e.size[k]! / 2))), Math.max(...es.map((e) => e.position[k]! + (k === 1 ? e.size[k]! : e.size[k]! / 2)))].map((v) => v - (k === 0 ? dx : k === 2 ? dz : 0))) : null);
    for (const [doc, dx, dz] of [[linked(hall(18), {}, { x: 9 }), 72, 0], [linked(hall(17), {}, { y: 1 }), 0, 8]] as const) {
      const [a, b] = [drawn(doc, 'copyA'), drawn(doc, 'copyB')];
      expect(Math.max(...drawn(doc).flatMap((e) => e.size))).toBeLessThanOrEqual(64);
      let twice = 0;
      let left = 0;
      for (const e of [...a, ...b]) {
        const after = applyCommand(doc, structurePaintCommand(doc, target(doc, e), BRICK, 'surface', 'part'));
        const on = [drawn(after, 'copyA').filter(painted), drawn(after, 'copyB').filter(painted)];
        const own = on[a.includes(e) ? 0 : 1]!;
        expect(own.map((q) => q.id), e.id).toContain(e.id);
        if (own.length > 1) twice++;
        // The same part of the other copy, by where it is there. (A floor or a parapet that runs on to the shared wall ends 0.25 m further.)
        const [here, there] = [box(on[0]!)!, box(on[1]!, dx, dz)];
        if (there) for (const k of [0, 1, 2]) for (const i of [0, 1]) expect(Math.abs(here[k]![i]! - there[k]![i]!), `${e.id}: ${JSON.stringify([here, there])}`).toBeLessThan(0.6);
        else left++;
      }
      // (Two blocks each: the floor, the ceiling, the long parapets and their copings. What the second leaves out only the first has.)
      expect([twice, left]).toEqual([dx ? 24 : 20, a.length - b.length]);
    }
  });

  it('a corner’s stones: the stone painted is that stone of every copy', () => {
    const one = room();
    const stones = run(one, setPostsCommand(one, one.setPieces![0]!.id, 'quoin', lib));
    for (const [rotation, b] of [[0, 46], [1, 46]] as const) {
      const doc = linked(stones, {}, { x: 1, rotation });
      const r = clickAll(doc, isCorner(doc));
      expect(r.clicks).toEqual({ copyA: 60, copyB: b });
      expect(r.wrong, `turned ${rotation}`).toEqual([]);
    }
  });

  it('a wall split beside its corners: the arch’s own block is the arch’s on every copy', () => {
    // (An arched door in a room one bay wide and no posts: the wall is three blocks, two where the wall at one end is a neighbour's.)
    let one = blank();
    one = run(one, roomCommand(one, { x0: 0, y0: 0, x1: 0, y1: 1 }, 0));
    one = run(one, openingCommand(one, { bay: [0, 1], side: 'N' }, 0, 'door_arched'));
    one = run(one, setPostsCommand(one, one.setPieces![0]!.id, 'none', lib));
    const doc = linked(one, { bay: [1, 0] }, { x: 1 });
    const north = (e: Block) => partRuleOf(doc, e.id, lib)?.rule === 'opening';
    expect(['copyA', 'copyB'].map((id) => drawn(doc, id).filter(north).map((e) => !!e.doorways?.length))).toEqual([[false, true, false], [true, false]]);
    expect(clickAll(doc, north)).toEqual({ clicks: { copyA: 3, copyB: 2 }, wrong: [] });
  });

  it('across the structure from a copy that leaves a wall: every copy shows it, also a wall painted by hand that this copy doesn’t draw', () => {
    let doc = pair(room());
    // A's west wall painted by hand; B leaves that wall of its own to A.
    const west = drawn(doc, 'copyA').find((e) => e.size[1] > 3 && e.position[0] < -3.5 && e.size[2] > 1)!;
    doc = applyCommand(doc, structurePaintCommand(doc, target(doc, west), BRICK, 'surface', 'part'));
    expect(drawn(doc).filter(painted)).toHaveLength(1);
    const plaster = { material: 'core.pbr_floorboards', tint: null };
    const south = drawn(doc, 'copyB').find((e) => e.size[1] > 3 && e.position[2] < -3.5 && e.size[0] > 1)!;
    doc = applyCommand(doc, structurePaintCommand(doc, target(doc, south), plaster, 'surface', 'piece'));
    expect(drawn(doc).filter(painted)).toEqual([]);
    expect(buildingsOn(doc)[0]!.def.building.paint).toBeUndefined();
    const walls = (id: string) => drawn(doc, id).filter((e) => e.size[1] > 3 && Math.max(e.size[0], e.size[2]) > 1);
    expect([walls('copyA').length, walls('copyB').length]).toEqual([8, 6]);
    expect([...walls('copyA'), ...walls('copyB')].filter((e) => e.material !== plaster.material).map((e) => e.id)).toEqual([]);
  });

  it('across the structure also reaches a post painted by hand that only the other copy has', () => {
    // (Half a side against A: B leaves one of its two walls there, and a post comes at the free end of the other.)
    let doc = linked(room(), {}, { x: 1, bay: [0, 1] });
    const posts = (d: MapDocument, id: string) => drawn(d, id).filter(isCorner(d));
    expect([posts(doc, 'copyA').length, posts(doc, 'copyB').length]).toEqual([4, 5]);
    const free = posts(doc, 'copyB').find((e) => Math.abs(e.position[2] - 4) < 0.5)!;
    doc = applyCommand(doc, structurePaintCommand(doc, target(doc, free), BRICK, 'surface', 'part'));
    expect(drawn(doc).filter(painted).map((e) => e.id)).toEqual([free.id]);
    const pine = { material: 'core.pbr_floorboards', tint: null };
    doc = applyCommand(doc, structurePaintCommand(doc, target(doc, posts(doc, 'copyA')[0]!), pine, 'surface', 'piece'));
    expect([...posts(doc, 'copyA'), ...posts(doc, 'copyB')].map((e) => e.material)).toEqual(Array(9).fill(pine.material));
  });
});

describe('Explode and "Save selection as set piece": what the copy draws, no more', () => {
  /** Everything built on the map as played: its id, place, size and look. */
  const built = (doc: MapDocument): string[] =>
    expandSetPieces(doc, lib)
      .map.entities.filter((e) => e.kind === 'block' || e.kind === 'door')
      .map((e) => (e.kind === 'block' ? `${e.id} ${where(e)} ${e.material} ${e.tint}` : `${e.id} ${JSON.stringify(e.position)}`))
      .sort();

  it('the copy that leaves the shared wall exploded: the map looks and plays as it did, with the same ids', () => {
    for (const [name, doc] of [['rooms', pair(room())], ['rooms, the second turned', linked(room(), {}, { x: 1, rotation: 1 })], ['on two sides', linked(room(), {}, { x: 1, y: 1 }, { x: 1 })]] as const) {
      const last = doc.setPieces!.at(-1)!.id;
      const after = run(doc, explodeSetPieceCommand(doc, last, undefined, lib));
      expect(after.setPieces!.map((p) => p.id), name).toEqual(doc.setPieces!.slice(0, -1).map((p) => p.id));
      expect(built(after), name).toEqual(built(doc));
    }
  });

  it('its own paint and parts left out go with it, on the parts they were on', () => {
    const doc = pair(room());
    const [paint, hide] = eastWalls(doc, 'copyB');
    const own: MapDocument = { ...doc, setPieces: doc.setPieces!.map((p) => (p.id === 'copyB' ? { ...p, overrides: { paint: { [paint!]: BRICK }, hide: [hide!] } } : p)) };
    expect(drawn(own, 'copyB')).toHaveLength(17);
    expect(built(run(own, explodeSetPieceCommand(own, 'copyB', undefined, lib)))).toEqual(built(own));
  });

  it('the copy that draws the shared wall becomes exactly the parts it drew, and the copy beside it stays as it was: no second wall there', () => {
    const doc = pair(room());
    const r = ok(explodeSetPieceCommand(doc, 'copyA', undefined, lib));
    const after = applyCommand(doc, r.command);
    expect(after.entities.filter((e): e is Block => e.kind === 'block').map((e) => `${e.id} ${where(e)}`).sort()).toEqual(drawn(doc, 'copyA').map((e) => `${e.id} ${where(e)}`).sort());
    // (Until v80 B, alone then, drew its own wall there too: 22 parts, 44 on the map instead of 40.)
    expect(drawn(after, 'copyB')).toEqual(drawn(doc, 'copyB'));
  });

  it('two copies saved as one set piece have one wall between them; one alone keeps all four', () => {
    const doc = pair(room());
    const saved = (ids: string[]) => ok(setPieceFromSelection(doc, { tiles: [], entities: [], setPieces: ids }, [0, 0, 0], { displayName: 'Rooms', library: lib })).definition.parts.length;
    expect(saved(['copyA', 'copyB'])).toBe(drawn(doc).length);
    expect(saved(['copyA', 'copyB'])).toBe(40);
    expect(saved(['copyB'])).toBe(22);
    expect(saved(['copyA'])).toBe(22);
  });
});

describe('the tools that are told a part by its number', () => {
  it('a storey’s style by click: the storey the part clicked is on', () => {
    const doc = pair(room(undefined, 2));
    for (const [id, parts] of [['copyA', 35], ['copyB', 29]] as const) {
      const mine = drawn(doc, id);
      expect(mine).toHaveLength(parts);
      // (The upper storey's floor is laid at 3.5 m; its walls stand from 4 m.)
      expect(mine.filter((e) => storeyOfPart(doc, id, numberOf(e), lib) !== (e.position[1] < 3.4 ? 0 : 1)).map((e) => e.id), id).toEqual([]);
    }
  });

  it('"Keep current look": the theme changes and nothing built looks different, on any copy', () => {
    const looks = (doc: MapDocument): string[] => drawn(doc).map((e) => `${e.id} ${where(e)} ${e.material} ${e.tint}`).sort();
    // From a theme whose rooms have no style of their own (their walls, floor and roof are the theme's), and from one with.
    for (const [from, to] of [['core.prototype', 'core.tomb'], ['core.medieval', 'core.snow_outpost']] as const) {
      expect([coreThemes.get(from), coreThemes.get(to)].every(Boolean)).toBe(true);
      const doc = pair(room(from));
      const { command } = keepCurrentLookCommand(doc, lib, to);
      const after = applyCommand(doc, command);
      expect(after.classicStructure.theme).toBe(to);
      expect(looks(after), `${from} to ${to}`).toEqual(looks(doc));
      expect(() => MapSchema.parse(after)).not.toThrow();
    }
  });

  it('what the cursor says of a surface: the layer that shows is what is drawn there', () => {
    let doc = room();
    doc = pair(run(doc, dressBuildingCommand(doc, doc.setPieces![0]!.id, { style: 'medieval' })));
    // One wall of B's painted by hand as well.
    const south = drawn(doc, 'copyB').find((e) => e.position[2] < -3.5 && e.size[1] > 3 && e.size[0] > 1)!;
    doc = applyCommand(doc, structurePaintCommand(doc, target(doc, south), BRICK, 'surface', 'part'));
    for (const id of ['copyA', 'copyB']) {
      const wrong = drawn(doc, id).flatMap((e) => {
        const l = surfaceLayer(doc, lib, target(doc, e), 'solids');
        const says = l[l.winner].style;
        return says?.material.id === e.material && (says?.tint ?? null) === e.tint ? [] : [`${e.id}: drawn in ${e.material}, the cursor says ${says?.material.id}`];
      });
      expect(wrong, id).toEqual([]);
    }
  });

  it('the level view’s decks: each copy’s own deck, legs, rails', () => {
    const one = room();
    const doc = pair(run(one, deckCommand(one, { x0: 0, y0: 1, x1: 0, y1: 1 }, 0, 1.5)));
    const levels = deckPartLevels(doc);
    const named = (id: string, dx: number) => drawn(doc, id).filter((e) => levels.has(e.id)).map((e) => where(e, dx)).sort();
    const a = named('copyA', 0);
    // A slab and four legs at least, and nothing else but its rails: B's are A's, 8 m further east.
    expect(a.length).toBeGreaterThanOrEqual(5);
    expect(named('copyB', -8)).toEqual(a);
    expect(new Set(levels.values())).toEqual(new Set([0]));
  });

  it('paint and a part left out that a copy holds by number (older maps) stay on their parts, and with that copy, when the structure is edited', () => {
    const doc = pair(room());
    const [paint, hide] = eastWalls(doc, 'copyB') as [number, number];
    // (The same walls of A, which has all of its own, have other numbers.)
    expect(eastWalls(doc, 'copyA')).not.toContain(paint);
    const [red, gone] = [paint, hide].map((n) => where(drawn(doc, 'copyB').find((e) => numberOf(e) === n)!)) as [string, string];
    const old: MapDocument = { ...doc, setPieces: doc.setPieces!.map((p) => (p.id === 'copyB' ? { ...p, overrides: { paint: { [paint]: BRICK }, hide: [hide] } } : p)) };
    const brick = (d: MapDocument) => drawn(d, 'copyB').filter(painted).map((e) => where(e));
    expect(brick(old)).toEqual([red]);
    // A window in B's south wall, on both: the paint and the gap are held by address now, where they were. (Until v80 they
    // went to the structure, and A had them too.)
    const after = run(old, openingCommand(old, { bay: [3, 0], side: 'S' }, 0, 'window', undefined, lib));
    expect(after.setPieces!.map((p) => p.overrides)).toEqual([undefined, { paint: { '0:wall:v2,0': BRICK }, hide: ['0:wall:v2,1'] }]);
    expect(drawn(after, 'copyA').filter(painted)).toEqual([]);
    expect(drawn(after, 'copyA')).toHaveLength(drawn(doc, 'copyA').length);
    expect(brick(after)).toEqual([red]);
    expect(drawn(old, 'copyB').some((e) => where(e) === gone)).toBe(false);
    expect(drawn(after, 'copyB').some((e) => where(e) === gone)).toBe(false);
    expect(drawn(after, 'copyB')).toHaveLength(drawn(old, 'copyB').length);
  });

  it('a preset placed against a building joins it: paint it holds by number stays on its walls, also where the preset has a window on their line', () => {
    // (Between the two steps the building stands beside the preset, whose window has the wall there: it would leave its own.)
    const doc = linked(room(), {});
    const numbers = eastWalls(doc, 'copyA');
    const east = drawn(doc).filter((e) => numbers.includes(numberOf(e)));
    const old: MapDocument = { ...doc, setPieces: [{ ...doc.setPieces![0]!, overrides: { paint: Object.fromEntries(numbers.map((n) => [n, BRICK])) } }] };
    const after = run(old, placePresetCommand(old, 'core.corridor_windows', -1, 0, 0, 0, undefined, lib));
    expect(after.setPieces).toHaveLength(1);
    expect(drawn(after).filter(painted).map((e) => where(e))).toEqual(east.map((e) => where(e)));
  });

  it('the hover card’s rule ("Why this shape?")', () => {
    const doc = pair(house());
    for (const id of ['copyA', 'copyB']) {
      for (const e of drawn(doc, id)) {
        const rule = partRuleOf(doc, e.id, lib)?.rule;
        const slab = e.size[1] <= 0.51 && Math.min(e.size[0], e.size[2]) > 2;
        if (e.doorways?.length) expect(rule, e.id).toBe('opening');
        else if (slab && !e.pitch && !e.roll) expect(['floor', 'ceiling'], e.id).toContain(rule);
        else expect(['floor', 'ceiling'], e.id).not.toContain(rule);
      }
    }
  });
});

describe('a step list without the browser (MapActions) names a part by its number on the map', () => {
  const after = (doc: MapDocument, ...steps: MapStep[]): MapDocument => {
    const a = new MapActions(doc, { library: lib });
    for (const s of steps) a.step(s);
    return a.doc;
  };

  it('`paint`: the part drawn under that number, on every copy', () => {
    const doc = pair(room());
    for (const id of ['copyA', 'copyB']) {
      const got = drawn(doc, id).map((e) => drawn(after(doc, { op: 'paint', id, part: numberOf(e), scope: 'part', ...BRICK }), id).filter(painted).map((q) => q.id));
      expect(got, id).toEqual(drawn(doc, id).map((e) => [e.id]));
    }
    // (B draws 18 of the structure's 22 parts.)
    expect(() => after(doc, { op: 'paint', id: 'copyB', part: 18, scope: 'part', ...BRICK })).toThrow('no part 18 (0 to 17)');
  });

  it('`probe` and `paint` by a click name the part a later `paint` by number reaches', () => {
    const doc = pair(room());
    // (B's walls on the east, seen from outside: in the structure's own list their numbers are other parts'.)
    const east = drawn(doc, 'copyB').filter((e) => eastWalls(doc, 'copyB').includes(numberOf(e)));
    expect(east).toHaveLength(2);
    for (const e of east) {
      const face = e.position[0] + e.size[0] / 2;
      const said = new MapActions(doc, { library: lib }).step({ op: 'probe', from: [face + 6, 1.5, e.position[2]], at: [face, 1.5, e.position[2]] });
      const ref = JSON.parse(said.slice(said.indexOf('{'))) as { id: string; part: number };
      expect(ref).toEqual({ id: 'copyB', part: numberOf(e) });
      expect(drawn(after(doc, { op: 'paint', ...ref, scope: 'part', ...BRICK }), 'copyB').filter(painted).map((q) => q.id)).toEqual([e.id]);
    }
  });

  it('`role`: all the stone of this copy, also of one that leaves a wall, and none of another’s', () => {
    const doc = pair(room());
    // (Its walls and the sides of its parapet: 12 on A; B leaves two walls and one side of the parapet to A.)
    for (const [id, stone] of [['copyA', 12], ['copyB', 9]] as const) {
      const got = drawn(after(doc, { op: 'role', id, role: 'stone', value: BRICK })).filter(painted);
      expect(got.map((e) => e.id.startsWith(`sp_${id}_`)), id).toEqual(Array(stone).fill(true));
    }
  });

  it('`hide`: the part drawn under that number is gone from this copy, nothing else; `show` puts it back', () => {
    const doc = pair(room());
    for (const e of drawn(doc)) {
      const id = e.id.startsWith('sp_copyA') ? 'copyA' : 'copyB';
      const without = after(doc, { op: 'hide', id, parts: [numberOf(e)] });
      const [now, was] = [drawn(without), drawn(doc).filter((q) => q.id !== e.id)].map((all) => all.map((q) => `${where(q)} ${q.material} ${q.tint}`));
      expect(now, e.id).toEqual(was);
      expect(drawn(after(without, { op: 'show', id, parts: [numberOf(e)] }))).toEqual(drawn(doc));
    }
  });
});

describe('what stays as it was', () => {
  it('a structure with nothing beside it, a mirrored one and a kit piece are read from the piece itself; a copy that leaves a wall has its own list', () => {
    const doc = linked(room(), {}, { x: 1 }, { x: 4 }, { x: 6, mirror: true }, { x: 7 });
    const kit: SetPiecePlacement = { id: 'kit', piece: 'setpiece.cage_block', x: 20, y: 0, z: 0, rotation: 0, mirror: false };
    const map: MapDocument = { ...doc, setPieces: [...doc.setPieces!, kit] };
    const pieces = piecesFor(map, lib);
    const own = map.setPieces!.map((p) => pieceAsItStands(map, pieces, p) !== pieces.get(p.piece));
    expect(own).toEqual([false, true, false, false, false, false]);
    expect(pieceAsItStands(map, pieces, { ...kit, piece: 'local.gone' })).toBeUndefined();
    // Numbered as the map as played numbers them: `sp_<copy>_<n>`.
    const b = map.setPieces![1]!;
    expect(drawn(map, 'copyB').map(numberOf)).toEqual(pieceAsItStands(map, pieces, b)!.parts.map((_, i) => i));
  });

  it('reading a copy changes nothing that is saved', () => {
    const doc = pair(room());
    const before = JSON.stringify(doc);
    for (const e of drawn(doc)) target(doc, e);
    deckPartLevels(doc);
    for (const p of doc.setPieces!) pieceAsItStands(doc, piecesFor(doc, lib), p);
    expect(JSON.stringify(doc)).toBe(before);
  });
});
