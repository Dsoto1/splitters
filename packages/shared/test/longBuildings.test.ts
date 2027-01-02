// A building more than 16 bays (64 m) long. A map's block is at most 64 m along and across, and a building's floor,
// ceiling, parapet, roof, base or deck was one block however long it came out: a room dragged over 17 bays, or two
// joined into as many, made a map that could be neither drawn nor opened. Such a block is laid as several, end to end,
// and is one part still.
import { describe, expect, it } from 'vitest';
import {
  anchorBays,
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
  EditHistory,
  eraseCommand,
  expandSetPieces,
  flatOf,
  holeCommand,
  invertCommand,
  loadMap,
  newMapDocument,
  openingCommand,
  placeStructureCommand,
  plinthCommand,
  quatRotate,
  roomCommand,
  saveStructureCommand,
  serializeMap,
  SetPieceDefinition,
  shiftBuilding,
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
/** One step of a tool. Its bays are counted from where the building was started: in the Structure Designer it stands round the middle of its ground. */
type Step = (doc: MapDocument) => { command: EditCommand } | { error: string };
const from = (doc: MapDocument, x: number, y: number): [number, number] => {
  const [ox, oy] = doc.setPieces?.length ? anchorBays(doc.setPieces[0]!) : [0, 0];
  return [ox + x, oy + y];
};
/** The Room tool dragged over w × h bays from bay (x, y). */
const drag = (x: number, y: number, w: number, h: number, level = 0): Step => (doc) => {
  const [x0, y0] = from(doc, x, y);
  return roomCommand(doc, { x0, y0, x1: x0 + w - 1, y1: y0 + h - 1 }, level);
};
const roof = (kind: BuildingData['roof']): Step => (doc) => setRoofCommand(doc, doc.setPieces![0]!.id, kind);
const deck = (x: number, y: number, w: number, h = w): Step => (doc) => {
  const [x0, y0] = from(doc, x, y);
  return deckCommand(doc, { x0, y0, x1: x0 + w - 1, y1: y0 + h - 1 }, 0, 1);
};
const steps = (list: Step[], doc = blank()): MapDocument => list.reduce((d, step) => run(d, step(d)), doc);
/** A step as each editor takes it, undone and done again: the map before it to the letter, then the map it made. (In the Structure Designer all that is built is one structure: EditorApp.run.) */
const take = (h: EditHistory, step: Step, designer: boolean): void => {
  const was = h.doc;
  const { command } = ok(step(was));
  h.execute('step', designer ? withDesignJoined(was, command, lib) : command);
  const now = h.doc;
  expect(now).not.toBe(was);
  h.undo();
  expect(h.doc).toEqual(was);
  expect(serializeMap(h.doc)).toBe(serializeMap(was));
  h.redo();
  expect(h.doc).toEqual(now);
};
const EDITORS = [
  ['on the map', false],
  ['in the Structure Designer', true],
] as const;
/** Saved and opened again in MapMaker: the same map. In play too: nothing said of it. */
const reopens = (doc: MapDocument): void => {
  const r = loadMap(serializeMap(doc), undefined, { forEditing: true, openWithErrors: true });
  expect(r.ok ? [r.issues.filter((q) => q.severity === 'error'), r.map] : r.issues).toEqual([[], JSON.parse(serializeMap(doc))]);
  const played = loadMap(serializeMap(doc));
  expect(played.ok ? [] : played.issues.map((q) => q.message)).toEqual([]);
};
/** Save in the Structure Designer, for a structure never saved before. */
const save = (doc: MapDocument) => saveStructureCommand(blank(), designedStructure(doc)!, { id: 'local.hall', displayName: 'Hall', prev: null, moved: [0, 0] });
/** The one building of a map, its parts as they are drawn, and the pieces each part is laid in. */
const parts = (doc: MapDocument) => {
  const [b] = buildingsOn(doc);
  const d = deriveBuilding(b!.def.building);
  const pieces = new Map<string, number[]>();
  d.addresses.forEach((at, i) => pieces.set(at[0]!, [...(pieces.get(at[0]!) ?? []), i]));
  return { b: b!, d, cut: [...pieces.values()].filter((is) => is.length > 1) };
};

const LONG: [string, Step[]][] = [
  ['a room of 17 × 3 bays', [drag(0, 0, 17, 3)]],
  ['a room of 3 × 17 bays', [drag(0, 0, 3, 17)]],
  ['a room of 40 × 2 bays', [drag(0, 0, 40, 2)]],
  ['rooms of 8 and 9 bays joined', [drag(0, 0, 8, 3), drag(8, 0, 9, 3)]],
  ['rooms of 17 × 8 and 17 × 9 bays joined', [drag(0, 0, 17, 8), drag(0, 8, 17, 9)]],
  ['17 × 17 bays under one slope', [drag(0, 0, 17, 8), drag(0, 8, 17, 9), roof('lean_to')]],
  ['a storey of 20 × 3 bays on another', [drag(0, 0, 20, 3), drag(0, 0, 20, 3, 1)]],
  ['a storey of 20 × 2 bays standing in the air', [drag(0, 0, 20, 2, 1)]],
  ['20 × 3 bays on a plinth', [drag(0, 0, 20, 3), (doc) => plinthCommand(doc, doc.setPieces![0]!.id, 0.5)]],
  ['a deck of 20 bays in a room', [drag(0, 0, 20, 3), deck(0, 1, 20, 1)]],
  ...(['none', 'gable', 'hip', 'lean_to', 'cone'] as const).flatMap((kind): [string, Step[]][] => [
    [`20 × 3 bays, roof ${kind}`, [drag(0, 0, 20, 3), roof(kind)]],
    [`3 × 20 bays, roof ${kind}`, [drag(0, 0, 3, 20), roof(kind)]],
  ]),
];
/** As long as one block may be. */
const SIXTEEN: [string, Step[]][] = [
  ['a room of 16 × 3 bays', [drag(0, 0, 16, 3)]],
  ['two rooms of 8 bays joined', [drag(0, 0, 8, 3), drag(8, 0, 8, 3)]],
  ['3 × 16 bays, roof gable', [drag(0, 0, 3, 16), roof('gable')]],
  ['16 × 16 bays, roof hip', [drag(0, 0, 16, 16), roof('hip')]],
];

describe('a building longer than 64 m', () => {
  /** The blocks of a map's buildings, but for their ids. */
  const drawn = (doc: MapDocument) => expandSetPieces(doc, lib).map.entities.flatMap((e) => (e.kind === 'block' ? [{ ...e, id: '' }] : []));

  describe.each(EDITORS)('%s', (_where, designer) => {
    it.each([...SIXTEEN, ...LONG])('%s: each step undone and done again; saved, opened again and played', (name, list) => {
      const h = new EditHistory(designer ? designerMap(null).doc : blank());
      for (const step of list) take(h, step, designer);
      expect(h.doc.setPieces).toHaveLength(1);
      expect(Math.max(...drawn(h.doc).flatMap((e) => e.size))).toBeLessThanOrEqual(64);
      // (Up to 16 bays each part is one block, as ever.)
      expect(parts(h.doc).cut.length > 0).toBe(!SIXTEEN.some(([n]) => n === name));
      expect(checkSetPieceDefinition(parts(h.doc).b.def)).toEqual([]);
      reopens(h.doc);
      if (!designer) return;
      // Save, and a copy placed on a map: the building the same steps make there.
      const s = save(h.doc);
      expect(s.refused).toBeNull();
      const town = applyCommand(blank(), s.command);
      const placed = run(town, placeStructureCommand(town, s.def, { x: 0, y: 0, rotation: 0, seat: { mode: 'free' }, ground: 'none', datum: s.def.building.plinth ?? 0 }));
      expect(drawn(placed)).toEqual(drawn(steps(list)));
      reopens(placed);
    });
  });

  it.each(LONG)('%s: the pieces of a part meet with no gap, step or overlap, its texture runs on, and nothing is drawn between them', (_name, list) => {
    const doc = steps(list);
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

  it.each(LONG)('%s: each cut part is one part still: a click on any piece paints it all, in one step, and leaving it out takes it all', (_name, list) => {
    const doc = steps(list);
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

  it.each([
    ['east', drag(0, 0, 16, 3), drag(16, 0, 1, 3)],
    ['west', drag(0, 0, 16, 3), drag(-1, 0, 1, 3)],
    ['north', drag(0, 0, 3, 16), drag(0, 16, 3, 1)],
    ['south', drag(0, 0, 3, 16), drag(0, -1, 3, 1)],
  ])('painted at 16 bays, then drawn on at the %s end: every part keeps its colour, also the parapets laid in two blocks now', (_end, start, on) => {
    /** The building's blocks: what each is, its address and where its middle is. */
    const blocks = (doc: MapDocument) => {
      const { d } = parts(doc);
      return d.parts.map((q, i) => {
        if (q.kind !== 'block') throw new Error('not a block');
        return { rule: d.rules[i]!, at: d.addresses[i]!, middle: [q.position[0], q.position[1] + q.size[1] / 2, q.position[2]], size: q.size, tint: q.tint };
      });
    };
    for (const how of ['on the map', 'on the map, held by number', 'in the Structure Designer']) {
      const designer = how === 'in the Structure Designer';
      let h = new EditHistory(designer ? designerMap(null).doc : blank());
      take(h, start, designer);
      const was = blocks(h.doc);
      // A colour of its own for each part (each address: the pieces of one part are one colour).
      const each = [...new Set(was.map((q) => q.at.join(' ')))];
      const colour = was.map((q): SurfaceStyle => ({ material: BRICK.material, tint: `#${(0x100000 + 0x111 * each.indexOf(q.at.join(' '))).toString(16)}` }));
      if (how === 'on the map, held by number') h = new EditHistory({ ...h.doc, setPieces: [{ ...h.doc.setPieces![0]!, overrides: { paint: Object.fromEntries(colour.map((c, i) => [i, c])) } }] });
      else take(h, (doc) => dressBuildingCommand(doc, doc.setPieces![0]!.id, { paint: was.map((q, i) => ({ at: q.at, style: colour[i]! })) }), designer);
      take(h, on, designer);
      reopens(h.doc);
      const now = blocks(h.doc);
      // Where each stood, the same kind of part has its colour. (The parapet and its coping at that end are gone: the roof goes on.)
      const there = was.map((q) => now.filter((e) => e.rule === q.rule && e.middle.every((v, k) => Math.abs(v - q.middle[k]!) <= e.size[k]! / 2 + 0.01)));
      expect(was.filter((_, i) => !there[i]!.length).map((q) => q.rule), how).toEqual(['parapet', 'parapet']);
      there.forEach((es, i) => es.forEach((e) => expect(e.tint, `${how}: ${was[i]!.at}`).toBe(colour[i]!.tint)));
      // The two long parapets and their copings are two blocks each, of one colour. (A painted floor ends where its paint does.)
      const { cut } = parts(h.doc);
      expect(cut.map((is) => [now[is[0]!]!.rule, is.length, new Set(is.map((i) => now[i]!.tint)).size]), how).toEqual(Array(4).fill(['parapet', 2, 1]));
      if (designer) expect(save(h.doc).def.parts.map((q) => q.kind === 'block' && q.tint)).toEqual(now.map((e) => e.tint));
    }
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

  const upTo = (n: number, step: (i: number) => Step): Step[] => Array.from({ length: n }, (_, i) => step(i));
  const ladder = (x: number, y: number): Step => (doc) => stairCommand(doc, ...from(doc, x, y), 0, 'ladder', 'N');
  /** The bay edges inside 16 × 16 bays, and a wall on all of them, or on the nth. */
  const inside: MapEdge[] = Array.from({ length: 16 * 15 }, (_, i): MapEdge[] => [{ bay: [i % 15, Math.floor(i / 15)], side: 'E' }, { bay: [Math.floor(i / 15), i % 15], side: 'N' }]).flat();
  const walls = (level: number, on: MapEdge[]): Step => (doc) => wallCommand(doc, on.map((e) => ({ ...e, bay: from(doc, ...e.bay) })), level);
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
  const door = (x: number, side: 'N' | 'S'): Step => (doc) => openingCommand(doc, { bay: from(doc, x, 0), side }, 3, 'door');
  const holed = (): MapDocument => standing({ roof: 'flat', storeys: [{ z: 0, bays: bays(17, 16), holes: bays(17, 16).slice(0, 255).map((bay) => ({ bay, at: ['SW'] })) }] });
  const hole = (x: number, y: number): Step => (doc) => {
    const [bx, by] = from(doc, x, y);
    return holeCommand(doc, 2 * bx - 2, 2 * by - 2, 0);
  };

  /** By line of BUILDING_LIMITS: a building one step below it, the step the tools reach it by, and the step past it. */
  const REACHED: [string, string, () => MapDocument, Step, Step][] = [
    [TOO_LONG, 'a bay past 66 in a row', () => steps([drag(0, 0, 64, 1)]), drag(64, 0, 2, 1), drag(66, 0, 1, 1)],
    [TOO_LONG, 'a bay past 64 west of where it was started', () => steps([drag(0, 0, 3, 3), drag(-62, 0, 62, 1)]), drag(-64, 0, 2, 1), drag(-65, 0, 1, 1)],
    [TOO_BIG, 'a bay beside four rooms of 16 × 16', () => steps([drag(0, 0, 16, 16), drag(16, 0, 16, 16), drag(0, 16, 16, 16)]), drag(16, 16, 16, 16), drag(32, 0, 1, 1)],
    [TOO_TALL, 'a ninth storey under a roof', () => steps(upTo(7, (z) => drag(0, 0, 2, 2, z))), drag(0, 0, 2, 2, 7), drag(0, 0, 2, 2, 8)],
    [TOO_TALL, 'a ninth level down', () => steps(upTo(8, (z) => drag(0, 0, 2, 2, -z))), drag(0, 0, 2, 2, -8), drag(0, 0, 2, 2, -9)],
    [TOO_MANY_STOREYS, 'a storey more than 16, with no roof', () => steps([drag(0, 0, 2, 2), roof('none'), ...upTo(7, (z) => drag(0, 0, 2, 2, z + 1)), ...upTo(7, (z) => drag(0, 0, 2, 2, -z - 1))]), drag(0, 0, 2, 2, -8), drag(0, 0, 2, 2, 8)],
    [TOO_MANY_WAYS_IN, 'a door more than 256', colonnade, door(58, 'N'), door(60, 'S')],
    [TOO_MANY_STAIRS, 'a 33rd ladder', () => steps([drag(0, 0, 9, 8), drag(0, 0, 9, 8, 1), ...upTo(31, (i) => ladder(2 * (i % 4) + 1, Math.floor(i / 4)))]), ladder(7, 7), ladder(8, 0)],
    [TOO_MANY_DECKS, 'a deck past 256 bays', () => steps([drag(0, 0, 16, 16), drag(16, 0, 8, 8), deck(0, 0, 8), deck(8, 0, 8), deck(0, 8, 8)]), deck(8, 8, 8), deck(16, 0, 1)],
    [TOO_MANY_HOLES, 'a hole more than 256', holed, hole(0, 15), hole(1, 15)],
  ];
  describe.each(EDITORS)('%s', (_where, designer) => {
    it.each(REACHED)('%s (%s)', (words, what, make, last, next) => {
      const doc = make();
      expect(doc.setPieces).toHaveLength(1);
      const { count, most } = limit(words);
      const h = new EditHistory(designer ? designerMap(parts(doc).b.def).doc : doc);
      expect(count(parts(h.doc).b.def)).toBeLessThan(most);
      // (At the limit it builds, saves and opens; the step to it is undone and done again.)
      take(h, last, designer);
      expect(count(parts(h.doc).b.def)).toBe(most);
      reopens(h.doc);
      // (One reaching west is too long from its south-west bay, where Save puts its start: the last test here.)
      if (designer && !what.includes('west')) expect(save(h.doc).refused).toBeNull();
      expect(next(h.doc)).toEqual({ error: words });
    });
  });

  it(`${TOO_MANY_PARTS} (walls one by one round 512 small rooms): on the map, and in the Structure Designer`, () => {
    let doc = steps([drag(0, 0, 16, 16), walls(0, inside), drag(0, 0, 16, 16, 1)]);
    const wall = (i: number) => walls(1, [inside[i]!]);
    let i = 0;
    for (let r = wall(i)(doc); !('error' in r); r = wall(i)(doc)) {
      doc = run(doc, r);
      i++;
    }
    expect(wall(i)(doc)).toEqual({ error: TOO_MANY_PARTS });
    // (A wall may bring a post or two with it: the last one taken comes within a few parts of the limit.)
    const { count, most } = limit(TOO_MANY_PARTS);
    expect(count(parts(doc).b.def)).toBeLessThanOrEqual(most);
    expect(count(parts(doc).b.def)).toBeGreaterThan(most - 8);
    reopens(doc);
    // Opened in the Structure Designer it is as full: Save takes it, one wall more is refused, one less is a step like any other.
    const h = new EditHistory(designerMap(parts(doc).b.def).doc);
    expect(wall(i)(h.doc)).toEqual({ error: TOO_MANY_PARTS });
    expect(save(h.doc).refused).toBeNull();
    take(h, (d) => eraseCommand(d, { kind: 'edge', edge: { ...inside[i - 1]!, bay: from(d, ...inside[i - 1]!.bay) } }, 1), true);
    expect(count(parts(h.doc).b.def)).toBeLessThan(count(parts(doc).b.def));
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
      reopens(doc);
      expect(doc.setPieces![0]!.z).toBe(level < 8 ? 0 : level);
      // (The Build tool's card goes by this: "it stands at its own level", else "supports carry it down".)
      expect(r.ownLevel ?? false).toBe(level >= 8);
    }
  });

  it('in the Structure Designer: a part drawn apart that can’t join the structure is refused, and so is saving one too long from its corner', () => {
    const start = new EditHistory(designerMap(null).doc);
    take(start, drag(0, 0, 3, 3), true);
    const built = (list: Step[]): MapDocument => {
      const h = new EditHistory(start.doc);
      for (const step of list) take(h, step, true);
      return h.doc;
    };
    expect(buildingsOn(built([drag(20, 0, 3, 3)]))).toHaveLength(1);
    // (MapMaker shows the words: EditorApp.run catches them. Left apart, Save took only the first and said nothing.)
    expect(() => built([drag(70, 0, 3, 3)])).toThrow(TOO_LONG);
    // 60 bays each way from where it was started is a structure; from its south-west bay, where Save puts its start, too long.
    const long = built([drag(3, 0, 57, 3), drag(-60, 0, 60, 3)]);
    reopens(long);
    expect(save(long).refused).toBe(TOO_LONG);
    const right = save(built([drag(3, 0, 57, 3)]));
    expect(right.refused).toBeNull();
    // (A map with a room on it: an empty one doesn't open.)
    reopens(applyCommand(newMapDocument('Town'), right.command));
  });
});

// LONG-BUILDING (owner, 2027-01-02): one building from level -16 to +16, and sideways. What refuses it, and at what count.
describe('the cases that stop one building short of the map\'s 128 m', () => {
  const count = (def: SetPieceDefinition, words: RegExp) => BUILDING_LIMITS.find((l) => words.test(l.refused))!.count(def);
  /** What the step past the last would have made: the map's buildings and the piece being drawn, as one from the first one's level. */
  const asOne = (doc: MapDocument, x: number, y: number, w: number, h: number, level: number): SetPieceDefinition => {
    const base = doc.setPieces![0]!;
    const [ax, ay] = anchorBays(base);
    const storeys = new Map<number, { z: number; bays: string[]; edges: NonNullable<BuildingData['storeys'][number]['edges']> }>();
    for (const { placement: p, def } of buildingsOn(doc)) {
      const [bx, by] = anchorBays(p);
      for (const s of shiftBuilding(def.building, bx - ax, by - ay, p.z - base.z).storeys) {
        const st = storeys.get(s.z) ?? storeys.set(s.z, { z: s.z, bays: [], edges: {} }).get(s.z)!;
        st.bays.push(...s.bays);
        Object.assign(st.edges, s.edges);
      }
    }
    const top = storeys.get(level - base.z) ?? storeys.set(level - base.z, { z: level - base.z, bays: [], edges: {} }).get(level - base.z)!;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) top.bays.push(`${x + i - ax},${y + j - ay}`);
    return buildingDefinition('local.one', 'One', { roof: 'flat', storeys: [...storeys.values()].sort((p, q) => p.z - q.z) });
  };
  const tower = (x: number, y: number, n: number, from: number, to: number): Step[] => Array.from({ length: to - from + 1 }, (_, i) => (doc) => roomCommand(doc, { x0: x, y0: y, x1: x + n - 1, y1: y + n - 1 }, from + i));
  const walled = (x0: number, y0: number, n: number, level: number): Step => (doc) =>
    wallCommand(doc, Array.from({ length: n * (n - 1) }, (_, i): MapEdge[] => [{ bay: [x0 + (i % (n - 1)), y0 + Math.floor(i / (n - 1))], side: 'E' }, { bay: [x0 + Math.floor(i / (n - 1)), y0 + (i % (n - 1))], side: 'N' }]).flat(), level);

  it('a roofed tower: the storey on level 8 (9 levels up with its roof, 8 held)', () => {
    const doc = steps(tower(0, 0, 4, 0, 7));
    expect(count(buildingsOn(doc)[0]!.def, /8 levels/)).toBe(8);
    expect(roomCommand(doc, { x0: 0, y0: 0, x1: 3, y1: 3 }, 8)).toEqual({ error: expect.stringContaining('Too tall: a building goes at most 8 levels up') });
    expect(count(asOne(doc, 0, 0, 4, 4, 8), /8 levels/)).toBe(9);
  });

  it('the same tower down through the ground: the storey on level -9 (9 levels down, 8 held)', () => {
    const doc = steps([...tower(0, 0, 4, 0, 6), ...tower(0, 0, 4, -8, -1).reverse()]);
    expect(count(buildingsOn(doc)[0]!.def, /8 levels/)).toBe(8);
    expect(roomCommand(doc, { x0: 0, y0: 0, x1: 3, y1: 3 }, -9)).toEqual({ error: expect.stringContaining('Too tall: a building goes at most 8 levels up') });
    expect(count(asOne(doc, 0, 0, 4, 4, -9), /8 levels/)).toBe(9);
  });

  it('two wings on different storeys and a bridge one bay wide: too tall together (11 levels), or too many parts once furnished', () => {
    // The first wing started three levels down, the other hangs up to level 7: each stands, one building of both doesn't.
    const wings = steps([...tower(0, 0, 4, -3, 4), ...tower(6, 0, 4, 2, 7)]);
    expect(buildingsOn(wings).map((b) => count(b.def, /8 levels/))).toEqual([8, 8]);
    expect(roomCommand(wings, { x0: 4, y0: 1, x1: 5, y1: 1 }, 3)).toEqual({ error: expect.stringContaining('Too tall: a building goes at most 8 levels up') });
    expect(count(asOne(wings, 4, 1, 2, 1, 3), /8 levels/)).toBe(11);
    // Four storeys each of 6 x 6 bays, walled into rooms of a bay, one wing two storeys up.
    const full = steps([...tower(0, 0, 6, 0, 3), ...[0, 1, 2, 3].map((z) => walled(0, 0, 6, z)), ...tower(8, 0, 6, 2, 5), ...[2, 3, 4, 5].map((z) => walled(8, 0, 6, z))]);
    expect(buildingsOn(full).map((b) => count(b.def, /parts/))).toEqual([556, 656]);
    expect(roomCommand(full, { x0: 6, y0: 1, x1: 7, y1: 1 }, 3)).toEqual({ error: expect.stringContaining('Too many parts') });
    expect(count(asOne(full, 6, 1, 2, 1, 3), /parts/)).toBe(1162);
  });
});
