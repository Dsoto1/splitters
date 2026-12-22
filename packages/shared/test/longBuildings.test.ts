// A building more than 16 bays (64 m) long. A map's block is at most 64 m along and across, and a building's floor,
// ceiling, parapet, roof, base or deck was one block however long it came out: a room dragged over 17 bays, or two
// joined into as many, made a map that could be neither drawn nor opened. Such a block is laid as several, end to end,
// and is one part still.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  blockBox,
  boxQuat,
  BUILDING_LIMITS,
  buildingDefinition,
  buildingPartDress,
  buildingRefusal,
  buildingsOn,
  buildMapDecor,
  buildMapGeometry,
  builtInSetPieces,
  checkSetPieceDefinition,
  coplanarOverlaps,
  deckCommand,
  deriveBuilding,
  designedStructure,
  designerMap,
  dressBuildingCommand,
  expandSetPieces,
  flatOf,
  holeCommand,
  invertCommand,
  loadMap,
  newMapDocument,
  openingCommand,
  plinthCommand,
  quatRotate,
  roomCommand,
  saveStructureCommand,
  serializeMap,
  SetPieceDefinition,
  setRoofCommand,
  stairCommand,
  structurePaintCommand,
  structurePaintTarget,
  visibleFaces,
  wallCommand,
  withDesignJoined,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type MapEdge,
  type MapEntity,
  type SurfaceStyle,
} from '../src/index.ts';

const lib = builtInSetPieces();
const BRICK: SurfaceStyle = { material: 'core.pbr_brick_red', tint: null };
type Block = Extract<MapEntity, { kind: 'block' }>;

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const blank = (): MapDocument => {
  const d = newMapDocument('Long buildings');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] } };
};
/** The Room tool dragged over w × h bays from bay (x, y). */
const room = (doc: MapDocument, x: number, y: number, w: number, h: number, level = 0): MapDocument => run(doc, roomCommand(doc, { x0: x, y0: y, x1: x + w - 1, y1: y + h - 1 }, level));
const roofed = (doc: MapDocument, roof: BuildingData['roof']): MapDocument => run(doc, setRoofCommand(doc, doc.setPieces![0]!.id, roof));
/** The one building of a map, its parts as they are drawn, and the pieces each part is laid in. */
const parts = (doc: MapDocument) => {
  const [b] = buildingsOn(doc);
  const d = deriveBuilding(b!.def.building);
  const pieces = new Map<string, number[]>();
  d.addresses.forEach((at, i) => pieces.set(at[0]!, [...(pieces.get(at[0]!) ?? []), i]));
  return { b: b!, d, cut: [...pieces.values()].filter((is) => is.length > 1) };
};

const LONG: [string, () => MapDocument][] = [
  ['a room of 17 × 3 bays', () => room(blank(), 0, 0, 17, 3)],
  ['a room of 3 × 17 bays', () => room(blank(), 0, 0, 3, 17)],
  ['a room of 40 × 2 bays', () => room(blank(), 0, 0, 40, 2)],
  ['rooms of 8 and 9 bays joined', () => room(room(blank(), 0, 0, 8, 3), 8, 0, 9, 3)],
  ['rooms of 17 × 8 and 17 × 9 bays joined', () => room(room(blank(), 0, 0, 17, 8), 0, 8, 17, 9)],
  ['17 × 17 bays under one slope', () => roofed(room(room(blank(), 0, 0, 17, 8), 0, 8, 17, 9), 'lean_to')],
  ['a storey of 20 × 3 bays on another', () => room(room(blank(), 0, 0, 20, 3), 0, 0, 20, 3, 1)],
  ['a storey of 20 × 2 bays standing in the air', () => room(blank(), 0, 0, 20, 2, 1)],
  ['20 × 3 bays on a plinth', () => {
    const doc = room(blank(), 0, 0, 20, 3);
    return run(doc, plinthCommand(doc, doc.setPieces![0]!.id, 0.5));
  }],
  ['a deck of 20 bays in a room', () => {
    const doc = room(blank(), 0, 0, 20, 3);
    return run(doc, deckCommand(doc, { x0: 0, y0: 1, x1: 19, y1: 1 }, 0, 1));
  }],
  ...(['none', 'gable', 'hip', 'lean_to', 'cone'] as const).flatMap((roof): [string, () => MapDocument][] => [
    [`20 × 3 bays, roof ${roof}`, () => roofed(room(blank(), 0, 0, 20, 3), roof)],
    [`3 × 20 bays, roof ${roof}`, () => roofed(room(blank(), 0, 0, 3, 20), roof)],
  ]),
];

describe('a building longer than 64 m', () => {
  it.each(LONG)('%s: drawn, opened again and played', (_name, make) => {
    const doc = make();
    expect(doc.setPieces).toHaveLength(1);
    const blocks = expandSetPieces(doc, lib).map.entities.filter((e): e is Block => e.kind === 'block');
    expect(Math.max(...blocks.flatMap((e) => e.size))).toBeLessThanOrEqual(64);
    for (const opts of [{ forEditing: true, openWithErrors: true }, {}]) {
      const r = loadMap(serializeMap(doc), undefined, opts);
      expect(r.ok ? [] : r.issues.map((q) => q.message)).toEqual([]);
    }
    expect(checkSetPieceDefinition(parts(doc).b.def)).toEqual([]);
  });

  it.each(LONG)('%s: the pieces of a part meet with no gap, step or overlap, its texture runs on, and nothing is drawn between them', (_name, make) => {
    const doc = make();
    const { d, cut } = parts(doc);
    expect(cut.length).toBeGreaterThan(0);
    for (const is of cut) {
      const ps = is.map((i) => d.parts[i]!).map((q) => {
        if (q.kind !== 'block') throw new Error('not a block');
        return q;
      });
      const first = ps[0]!;
      // One material, one tilt: they differ in where they are and how long, nothing else.
      for (const q of ps) expect({ ...q, position: 0, size: q.size[1] }).toEqual({ ...first, position: 0, size: first.size[1] });
      // Seen square on (the tilt undone), they fill one rectangle, all at one height.
      const q1 = boxQuat(first.yaw, first.pitch, first.roll);
      const back = { x: -q1.x, y: -q1.y, z: -q1.z, w: q1.w };
      const at = ps.map((q) => quatRotate(back, q.position[0], q.position[1] + q.size[1] / 2, q.position[2]));
      const span = (k: 0 | 2) => Math.max(...ps.map((q, i) => at[i]![k] + q.size[k] / 2)) - Math.min(...ps.map((q, i) => at[i]![k] - q.size[k] / 2));
      expect(ps.reduce((sum, q) => sum + q.size[0] * q.size[2], 0)).toBeCloseTo(span(0) * span(2), 1);
      for (const p of at) expect(p[1]).toBeCloseTo(at[0]![1], 3);
      // A texture lies in the same place on all of them. (But for a slope more than 16 bays deep, cut across as well: a
      // tilted block lays its texture from its own middle, which puts it off by up to 5 cm there, seen from above.)
      const down = first.pitch ? 2 : 0;
      const across = !!(first.pitch || first.roll) && at.some((p) => Math.abs(p[down] - at[0]![down]) > 1);
      const laid = ps.map((q, i) => flatOf(blockBox({ ...q, id: 'x', material: null, tint: null } as Block), [q.position[0], q.position[1] + q.size[1] / 2, q.position[2]]).map((v, k) => v - at[i]![k]!));
      for (const o of laid) for (const k of across ? [0, 2] : [0, 1, 2]) expect(Math.abs(o[k]! - laid[0]![k]!)).toBeLessThan(across ? 0.05 : 5e-4);
    }
    // As drawn: no two faces in one plane, and none where a part's pieces meet.
    const { map, partOf } = expandSetPieces(doc, lib);
    const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
    const faces = visibleFaces(boxes);
    expect(coplanarOverlaps(boxes, { faces })).toEqual([]);
    const id = [...partOf.values()][0]!;
    for (const is of cut) {
      const mine = new Set<string | undefined>(is.map((i) => `sp_${id}_${i}`));
      const own = boxes.filter((b) => mine.has(b.sourceId));
      const level = own.every((b) => !b.pitch && !b.roll);
      // Where one piece ends and another starts: no upright face of theirs is drawn there.
      const joints = ([0, 2] as const).flatMap((k) => own.map((b) => b.max[k]).filter((v) => own.some((b) => Math.abs(b.min[k] - v) < 1e-3)).map((v) => [k, v] as const));
      // (Not where a board runs down a slope: the boxes round its tilted pieces overlap.)
      if (level) expect(joints.length).toBeGreaterThan(0);
      const drawn = faces.filter((f) => mine.has(boxes[f.box]!.sourceId) && Math.abs(f.normal[1]) < 0.5);
      for (const f of drawn) for (const [k, v] of joints) expect(f.corners.every((c) => Math.abs(c[k] - v) < 1e-3)).toBe(false);
    }
  });

  /** A click with Paint on part `index` of the map's building, this part only. */
  const click = (doc: MapDocument, index: number, style: SurfaceStyle | null): EditCommand => {
    const target = structurePaintTarget(doc, expandSetPieces(doc, lib), lib, { box: { kind: 'floor', sourceId: `sp_${doc.setPieces![0]!.id}_${index}` }, normal: [0, 1, 0] });
    if (target.kind !== 'part') throw new Error(`not a part: ${target.kind}`);
    return structurePaintCommand(doc, target, style, 'surface', 'part');
  };
  const painted = (doc: MapDocument): number[] => parts(doc).d.parts.flatMap((q, i) => (q.kind === 'block' && q.material === BRICK.material ? [i] : []));

  it.each(LONG)('%s: each cut part is one part still: a click on any piece paints it all, in one step, and leaving it out takes it all', (_name, make) => {
    const doc = make();
    const { b, d, cut } = parts(doc);
    expect(cut.length).toBeGreaterThan(0);
    for (const is of cut) {
      for (const i of is) {
        const command = click(doc, i, BRICK);
        const after = applyCommand(doc, command);
        expect(painted(after)).toEqual(is);
        expect(applyCommand(after, invertCommand(command))).toEqual(doc);
        expect(painted(applyCommand(after, click(after, i, null)))).toEqual([]);
      }
      const dress = buildingPartDress(b.def, is[1]!)!;
      const without = run(doc, dressBuildingCommand(doc, b.placement.id, { hide: [{ at: dress.addresses, hidden: true }] }));
      expect(parts(without).d.parts).toEqual(d.parts.filter((_, i) => !is.includes(i)));
      expect(run(without, dressBuildingCommand(without, b.placement.id, { hide: [{ at: dress.addresses, hidden: false }] })).setPieceDefs).toEqual(doc.setPieceDefs);
    }
  });

  it('up to 16 bays each part is one block, as ever', () => {
    for (const doc of [room(blank(), 0, 0, 16, 3), roofed(room(blank(), 0, 0, 3, 16), 'gable'), roofed(room(blank(), 0, 0, 16, 16), 'hip')]) expect(parts(doc).cut).toEqual([]);
  });
});

// What a map holds of one building (map/schema.ts SetPieceDefinition): a step past it was drawn, and the map could then
// be neither saved nor opened again.
describe('a building bigger than a map can hold is refused, in plain words', () => {
  const TOO_LONG = 'Too long: a building reaches at most 256 m from where it was started';
  const TOO_BIG = 'Too big: a building covers at most 256 cells (1,024 bays)';
  const TOO_TALL = 'Too tall: a building goes at most 8 levels up from where it was started, its roof counted, and 8 down';
  const TOO_MANY_STOREYS = 'Too tall: a building has at most 16 storeys';
  const TOO_MANY_WAYS_IN = 'Too many ways in: a building has at most 256 doors and openings in its outer walls';
  const TOO_MANY_PARTS = 'Too many parts: a building has at most 1,024 (every wall, floor, post and rail is one)';
  const TOO_MANY_STAIRS = 'Too many stairs and ladders: a storey has at most 32';
  const TOO_MANY_DECKS = 'Too many decks and steps: a storey has at most 256 bays of them';
  const TOO_MANY_HOLES = 'Too many floor holes: a storey has at most 256';
  const limit = (words: string) => BUILDING_LIMITS.find((l) => l.refused === words)!;

  /** Drawn, and what loading says of it, saved (nothing: it opens). */
  const opens = (doc: MapDocument): string[] => {
    expandSetPieces(doc, lib);
    const r = loadMap(serializeMap(doc));
    return r.ok ? [] : r.issues.map((q) => q.message);
  };
  type Step = (doc: MapDocument) => { command: EditCommand } | { error: string };
  const steps = (list: Step[], from = blank()): MapDocument => list.reduce((d, step) => run(d, step(d)), from);
  const upTo = (n: number, step: (i: number) => Step): Step[] => Array.from({ length: n }, (_, i) => step(i));
  const drag = (x: number, y: number, w: number, h: number, level = 0): Step => (doc) => roomCommand(doc, { x0: x, y0: y, x1: x + w - 1, y1: y + h - 1 }, level);
  const deck = (x: number, y: number, size: number): Step => (doc) => deckCommand(doc, { x0: x, y0: y, x1: x + size - 1, y1: y + size - 1 }, 0, 1);
  const ladder = (x: number, y: number): Step => (doc) => stairCommand(doc, x, y, 0, 'ladder', 'N');
  const noRoof: Step = (doc) => setRoofCommand(doc, doc.setPieces![0]!.id, 'none');
  /** The bay edges inside 16 × 16 bays, and a wall on all of them, or on the nth. */
  const inside: MapEdge[] = Array.from({ length: 16 * 15 }, (_, i): MapEdge[] => [{ bay: [i % 15, Math.floor(i / 15)], side: 'E' }, { bay: [Math.floor(i / 15), i % 15], side: 'N' }]).flat();
  const smallRooms = (level: number): Step => (doc) => wallCommand(doc, inside, level);
  const wall = (level: number, i: number): Step => (doc) => wallCommand(doc, [inside[i]!], level);
  // (Where a limit is a few hundred clicks away the building starts nearly there, from its data; the last clicks are the tool's.)
  const bays = (w: number, h: number) => Array.from({ length: w * h }, (_, i) => `${i % w},${Math.floor(i / w)}`);
  const standing = (building: BuildingData): MapDocument => ({
    ...blank(),
    setPieceDefs: [buildingDefinition('local.hall', 'Hall', building)],
    setPieces: [{ id: 'bld_hall', piece: 'local.hall', x: 0, y: 0, z: 0, rotation: 0, mirror: false }],
  });
  /** Four open storeys, a door on every cell of both long sides but for the last nine. */
  const colonnade = (): MapDocument => {
    const sides = Array.from({ length: 33 * 2 }, (_, i) => `${2 * (i >> 1)},0:${i % 2 ? 'N' : 'S'}`);
    const edges = (z: number) => Object.fromEntries(bays(66, 1).flatMap((k) => ['N', 'S'].map((side) => [`${k}:${side}`, 'open' as 'open' | 'door'])).concat(sides.slice(0, z === 3 ? 57 : 66).map((k) => [k, 'door'])));
    return standing({ roof: 'none', posts: 'none', storeys: [0, 1, 2, 3].map((z) => ({ z, bays: bays(66, 1), edges: edges(z) })) });
  };
  const door = (x: number, side: 'N' | 'S'): Step => (doc) => openingCommand(doc, { bay: [x, 0], side }, 3, 'door');
  const holed = (): MapDocument => standing({ roof: 'flat', storeys: [{ z: 0, bays: bays(17, 16), holes: bays(17, 16).slice(0, 255).map((bay) => ({ bay, at: ['SW'] })) }] });
  const hole = (x: number, y: number): Step => (doc) => holeCommand(doc, 2 * x - 2, 2 * y - 2, 0);

  /** By line of BUILDING_LIMITS: a building the tools bring just up to it, and the step past it. */
  const REACHED: [string, string, () => MapDocument, Step][] = [
    [TOO_LONG, 'a bay past 66 in a row', () => steps([drag(0, 0, 66, 1)]), drag(66, 0, 1, 1)],
    [TOO_LONG, 'a bay past 64 west of where it was started', () => steps([drag(0, 0, 3, 3), drag(-64, 0, 64, 1)]), drag(-65, 0, 1, 1)],
    [TOO_BIG, 'a bay beside four rooms of 16 × 16', () => steps([drag(0, 0, 16, 16), drag(16, 0, 16, 16), drag(0, 16, 16, 16), drag(16, 16, 16, 16)]), drag(32, 0, 1, 1)],
    [TOO_TALL, 'a ninth storey under a roof', () => steps(upTo(8, (z) => drag(0, 0, 2, 2, z))), drag(0, 0, 2, 2, 8)],
    [TOO_TALL, 'a ninth level down', () => steps(upTo(9, (z) => drag(0, 0, 2, 2, -z))), drag(0, 0, 2, 2, -9)],
    [TOO_MANY_STOREYS, 'a storey more than 16, with no roof', () => steps([drag(0, 0, 2, 2), noRoof, ...upTo(7, (z) => drag(0, 0, 2, 2, z + 1)), ...upTo(8, (z) => drag(0, 0, 2, 2, -z - 1))]), drag(0, 0, 2, 2, 8)],
    [TOO_MANY_WAYS_IN, 'a door more than 256', () => steps([door(58, 'N')], colonnade()), door(60, 'S')],
    [TOO_MANY_STAIRS, 'a 33rd ladder', () => steps([drag(0, 0, 9, 8), drag(0, 0, 9, 8, 1), ...upTo(32, (i) => ladder(2 * (i % 4) + 1, Math.floor(i / 4)))]), ladder(8, 0)],
    [TOO_MANY_DECKS, 'a deck past 256 bays', () => steps([drag(0, 0, 16, 16), drag(16, 0, 8, 8), deck(0, 0, 8), deck(8, 0, 8), deck(0, 8, 8), deck(8, 8, 8)]), deck(16, 0, 1)],
    [TOO_MANY_HOLES, 'a hole more than 256', () => steps([hole(0, 15)], holed()), hole(1, 15)],
  ];
  it.each(REACHED)('%s (%s)', (words, _what, make, next) => {
    const doc = make();
    expect(doc.setPieces).toHaveLength(1);
    // (At the limit it builds, saves and opens.)
    expect(limit(words).count(doc.setPieceDefs![0]!)).toBe(limit(words).most);
    expect(opens(doc)).toEqual([]);
    expect(next(doc)).toEqual({ error: words });
  });

  it(`${TOO_MANY_PARTS} (walls one by one round 512 small rooms)`, () => {
    let doc = steps([drag(0, 0, 16, 16), smallRooms(0), drag(0, 0, 16, 16, 1)]);
    let refused = '';
    for (let i = 0; i < inside.length && !refused; i++) {
      const r = wall(1, i)(doc);
      if ('error' in r) refused = r.error;
      else doc = run(doc, r);
    }
    expect(refused).toBe(TOO_MANY_PARTS);
    // (A wall may bring a post or two with it: the last one taken comes within a few parts of the limit.)
    const { count, most } = limit(TOO_MANY_PARTS);
    expect(count(doc.setPieceDefs![0]!)).toBeLessThanOrEqual(most);
    expect(count(doc.setPieceDefs![0]!)).toBeGreaterThan(most - 8);
    expect(opens(doc)).toEqual([]);
  });

  it('every limit is tried above, and each says what the map format says: held at the most, refused one past it', () => {
    /** One more of what each limit counts, put in a small house by hand. */
    const ONE_MORE: Record<string, (d: SetPieceDefinition & { building: BuildingData }) => unknown> = {
      [TOO_LONG]: (d) => d.footprint.cells.push([d.footprint.cells.at(-1)![0] + 1, 0]),
      [TOO_BIG]: (d) => d.footprint.cells.push([d.footprint.cells.length % 33, Math.floor(d.footprint.cells.length / 33)]),
      [TOO_TALL]: (d) => d.footprint.levels[1]++,
      [TOO_MANY_STOREYS]: (d) => d.building.storeys.push({ z: 0, bays: ['0,0'] }),
      [TOO_MANY_WAYS_IN]: (d) => d.ports.push(d.ports[0]!),
      [TOO_MANY_PARTS]: (d) => d.parts.push(d.parts[0]!),
      [TOO_MANY_STAIRS]: (d) => (d.building.storeys[0]!.stairs ??= []).push({ kind: 'ladder', bay: '0,0', dir: 'N', storeys: 1 }),
      [TOO_MANY_DECKS]: (d) => (d.building.storeys[0]!.decks ??= []).push({ bay: '0,0', height: 1 }),
      [TOO_MANY_HOLES]: (d) => (d.building.storeys[0]!.holes ??= []).push({ bay: '0,0', at: ['SW'] }),
    };
    expect(Object.keys(ONE_MORE)).toEqual(BUILDING_LIMITS.map((l) => l.refused));
    expect(new Set([...REACHED.map(([words]) => words), TOO_MANY_PARTS])).toEqual(new Set(Object.keys(ONE_MORE)));
    for (const { most, count, refused } of BUILDING_LIMITS) {
      const def = structuredClone(buildingDefinition('local.house', 'House', { roof: 'none', storeys: [{ z: 0, bays: ['0,0'], edges: { '0,0:S': 'door' } }] })) as SetPieceDefinition & { building: BuildingData };
      while (count(def) < most) ONE_MORE[refused]!(def);
      expect([refused, buildingRefusal(def), SetPieceDefinition.safeParse(def).success]).toEqual([refused, null, true]);
      ONE_MORE[refused]!(def);
      expect(count(def)).toBe(most + 1);
      expect([refused, buildingRefusal(def), SetPieceDefinition.safeParse(def).success]).toEqual([refused, refused, false]);
    }
  });

  it('a room 32 m up or higher over open ground stands at its own level (on supports it would be too tall)', () => {
    for (const level of [7, 8, 12, 16]) {
      const r = ok(roomCommand(blank(), { x0: 0, y0: 0, x1: 2, y1: 2 }, level));
      const doc = applyCommand(blank(), r.command);
      expect(opens(doc)).toEqual([]);
      expect(doc.setPieces![0]!.z).toBe(level < 8 ? 0 : level);
      // (The Build tool's card goes by this: "it stands at its own level", else "supports carry it down".)
      expect(r.ownLevel ?? false).toBe(level >= 8);
    }
  });

  it('in the Structure Designer: a part drawn apart that can’t join the structure is refused, and so is saving one too long from its corner', () => {
    const step = (doc: MapDocument, one: Step): MapDocument => applyCommand(doc, withDesignJoined(doc, ok(one(doc)).command, lib));
    const start = step(designerMap(null).doc, drag(0, 0, 3, 3));
    expect(buildingsOn(step(start, drag(20, 0, 3, 3)))).toHaveLength(1);
    // (MapMaker shows the words: EditorApp.run catches them. Left apart, Save took only the first and said nothing.)
    expect(() => step(start, drag(70, 0, 3, 3))).toThrow(TOO_LONG);
    // 60 bays each way from where it was started is a structure; from its south-west bay, where Save puts its start, too long.
    const save = (doc: MapDocument) => saveStructureCommand(newMapDocument('Town'), designedStructure(doc)!, { id: 'local.hall', displayName: 'Hall', prev: null, moved: [0, 0] });
    const long = [drag(3, 0, 57, 3), drag(-60, 0, 60, 3)].reduce(step, start);
    expect(opens(long)).toEqual([]);
    expect(save(long).refused).toBe(TOO_LONG);
    const right = step(start, drag(3, 0, 57, 3));
    expect(save(right).refused).toBeNull();
    expect(opens(applyCommand(newMapDocument('Town'), save(right).command))).toEqual([]);
  });
});
