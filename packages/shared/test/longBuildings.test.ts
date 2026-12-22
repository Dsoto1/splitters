// A building more than 16 bays (64 m) long. A map's block is at most 64 m along and across, and a building's floor,
// ceiling, parapet, roof, base or deck was one block however long it came out: a room dragged over 17 bays, or two
// joined into as many, made a map that could be neither drawn nor opened. Such a block is laid as several, end to end,
// and is one part still.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  blockBox,
  boxQuat,
  buildMapDecor,
  buildMapGeometry,
  buildingPartDress,
  buildingsOn,
  builtInSetPieces,
  checkSetPieceDefinition,
  coplanarOverlaps,
  deckCommand,
  deriveBuilding,
  dressBuildingCommand,
  expandSetPieces,
  flatOf,
  invertCommand,
  loadMap,
  newMapDocument,
  plinthCommand,
  quatRotate,
  roomCommand,
  serializeMap,
  setRoofCommand,
  structurePaintCommand,
  structurePaintTarget,
  visibleFaces,
  type BuildingData,
  type EditCommand,
  type MapDocument,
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
      const mine = new Map(is.map((i) => [`sp_${id}_${i}`, i] as const));
      const ends = is.flatMap((i) => boxes.filter((b) => b.sourceId === `sp_${id}_${i}`)).flatMap((b) => [b.min[0], b.max[0]].map((v) => [0, v] as const).concat([b.min[2], b.max[2]].map((v) => [2, v] as const)));
      const inner = ends.filter(([k, v], i) => ends.some(([k2, v2], j) => j !== i && k2 === k && Math.abs(v2 - v) < 1e-3 && (i % 2) !== (j % 2)));
      const drawn = faces.filter((f) => mine.has(boxes[f.box]!.sourceId) && Math.abs(f.normal[1]) < 0.5);
      for (const f of drawn) for (const [k, v] of inner) expect(f.corners.every((c) => Math.abs(c[k]! - v) < 1e-3)).toBe(false);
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
