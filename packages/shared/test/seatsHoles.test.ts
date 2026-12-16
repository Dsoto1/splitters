// MapMaker: seats and floor holes (docs/MAPMAKER_BUILD_TOOL.md "Seats and floor holes"; map format v76). Seats are a
// flight of steps made of rows (0.5 m risers, a metre deep), with or without an aisle stair; a floor hole is a 2 x 2 m
// quarter of a bay cut out of a building's floor. The Seating Tier, the Pit and the Drop Shaft are presets of them.
import { describe, expect, it } from 'vitest';
import {
  MAP_FORMAT_VERSION,
  MapDocument as MapSchema,
  applyCommand,
  buildMapGeometry,
  buildingsOn,
  convertTileCommand,
  convertibleTile,
  coreCatalog,
  deriveBuilding,
  eraseCommand,
  holeAt,
  holeCommand,
  invertCommand,
  isCoveredTile,
  loadMap,
  migrateMapDocument,
  newMapDocument,
  placePresetCommand,
  presetTiles,
  roomCommand,
  rotateXZ,
  serializeMap,
  stepsCommand,
  type EditCommand,
  type MapDocument,
  type Rotation,
  type TilePlacement,
} from '../src/index.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const blank = (): MapDocument => {
  const d = newMapDocument('Seats');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;
type Block = { kind: string; position: number[]; size: number[] };
const parts = (doc: MapDocument, rule: string): Block[] => {
  const d = deriveBuilding(only(doc).def.building);
  return d.parts.filter((_, i) => d.rules[i] === rule) as Block[];
};
const area = (bs: Block[]) => bs.reduce((n, p) => n + p.size[0]! * p.size[2]!, 0);
/** The highest thing to stand on at a point, up to `under` (as played); -Infinity where nothing is. */
const topAt = (doc: MapDocument, x: number, z: number, under = 4.1): number =>
  Math.max(...buildMapGeometry(played(doc)).filter((b) => b.kind !== 'trim' && b.kind !== 'barrier' && b.min[0] <= x && b.max[0] >= x && b.min[2] <= z && b.max[2] >= z && b.max[1] < under).map((b) => b.max[1]));

describe('seats and floor holes (v76)', () => {
  it('a map of the format before migrates as it is', () => {
    const up = migrateMapDocument({ ...structuredClone(blank()), formatVersion: MAP_FORMAT_VERSION - 1 });
    expect(up.doc.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(76);
  });

  it('a hole is a quarter of a bay out of a floor; four take the floor out; Erase makes it whole; one undo step each', () => {
    const start = blank();
    const room = run(start, roomCommand(start, { x0: 2, y0: 2, x1: 3, y1: 2 }, 0));
    expect(area(parts(room, 'floor'))).toBe(32);
    // Bay 2,2 spans 4..8 m: half-bay cell (2,2) is its south-west quarter.
    const r = ok(holeCommand(room, 2, 2, 0));
    const cut = applyCommand(room, r.command);
    expect(only(cut).def.building.storeys[0]!.holes).toEqual([{ bay: only(cut).def.building.storeys[0]!.holes![0]!.bay, at: ['SW'] }]);
    expect(holeAt(cut, 2, 2, 0)).toEqual(['SW']);
    expect(area(parts(cut, 'floor'))).toBe(28);
    expect(MapSchema.safeParse(cut).success).toBe(true);
    expect(topAt(room, 5, 5, 0.1)).toBeCloseTo(0, 5);
    expect(topAt(cut, 5, 5, 0.1)).toBe(-Infinity);
    expect(topAt(cut, 7, 5, 0.1)).toBeCloseTo(0, 5);
    expect(applyCommand(cut, invertCommand(r.command))).toEqual(room);
    expect('error' in holeCommand(cut, 2, 2, 0)).toBe(true);
    // The other three: no floor at all on the bay, and no hole entry left.
    let all = cut;
    for (const [hx, hy] of [[3, 2], [2, 3], [3, 3]] as const) all = run(all, holeCommand(all, hx, hy, 0));
    const st = only(all).def.building.storeys[0]!;
    expect(st.holes).toBeUndefined();
    expect(st.noFloor).toHaveLength(1);
    expect(area(parts(all, 'floor'))).toBe(16);
    // Whole again.
    const whole = run(cut, eraseCommand(cut, { kind: 'hole', bay: [2, 2] }, 0));
    expect(only(whole).def.building.storeys[0]!.holes).toBeUndefined();
    expect(area(parts(whole, 'floor'))).toBe(32);
    // Open ground has no floor to cut.
    expect('error' in holeCommand(start, 2, 2, 0)).toBe(true);
  });

  it('seats: four rows of 0.5 m a bay, solid to the floor; with an aisle, a stair of eight risers beside them', () => {
    const start = blank();
    const full = run(start, stepsCommand(start, 2, 2, 0, 'N', 2, 0, undefined, { seats: 'full' }));
    const rows = parts(full, 'stair');
    expect(rows).toHaveLength(4);
    expect(rows.map((p) => p.size[1]).sort()).toEqual([0.5, 1, 1.5, 2]);
    expect(rows.every((p) => p.position[1] === 0 && p.size[0] === 4 && p.size[2] === 1)).toBe(true);
    const left = run(start, stepsCommand(start, 2, 2, 0, 'N', 2, 0, undefined, { seats: 'left' }));
    const ps = parts(left, 'stair');
    expect(ps).toHaveLength(12);
    expect(ps.filter((p) => Math.abs(p.size[0]! - 1.2) < 1e-6)).toHaveLength(8);
    expect(ps.filter((p) => Math.abs(p.size[0]! - 2.8) < 1e-6)).toHaveLength(4);
    // Climbing north the left is the west: the aisle on the bay's west side.
    const aisle = ps.filter((p) => Math.abs(p.size[0]! - 1.2) < 1e-6);
    const seat = ps.filter((p) => Math.abs(p.size[0]! - 2.8) < 1e-6);
    expect(aisle[0]!.position[0]!).toBeLessThan(seat[0]!.position[0]!);
    expect(played(left)).toBeTruthy();
  });

  it('a passage under seats (v77): a stair 2.4 m wide, the passage open at the floor, only rows clear of 3 m bridge it', () => {
    const start = blank();
    const low = run(start, stepsCommand(start, 2, 2, 0, 'N', 2, 0, undefined, { seats: 'passage_left' }));
    const lp = parts(low, 'stair');
    // From the floor to 2 m no row clears 3 m: eight treads and nothing over the passage.
    expect(lp).toHaveLength(8);
    expect(lp.every((p) => Math.abs(p.size[0]! - 2.4) < 1e-6 && p.position[1] === 0)).toBe(true);
    const high = run(low, stepsCommand(low, 2, 3, 0, 'N', 4, 2, undefined, { seats: 'passage_left' }));
    const hp = parts(high, 'stair').filter((p) => Math.abs(p.size[0]! - 1.6) < 1e-6);
    expect(hp.map((p) => [p.position[1], p.size[1]]).sort()).toEqual([[3, 0.5], [3, 1]]);
    // Climbing north the left is the west: the passage on the bay's west side, the stair east of it.
    expect(hp[0]!.position[0]!).toBeLessThan(lp[0]!.position[0]!);
    expect(MapSchema.safeParse(high).success).toBe(true);
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(77);
  });

  const cases: [string, [number, number, number][], [number, number][]][] = [
    // tile, points to stand on (x, z from the cell's middle, the height there), points with nothing at floor height
    ['core.cavea', [[-3, -3.5, 0.5], [3, 0.5, 2.5], [-3, 3.5, 4], [0, 3.9, 4]], []],
    // (v77) The Vomitorium: stairs either side, the passage open at the floor from front to back, roofed by the top two rows.
    ['core.cavea_vomitorium', [[-3, -3.9, 0.25], [3, 0.1, 2.25], [-3, 3.9, 4], [0, 3.5, 4], [1, 2.5, 3.5], [0, -2, 0], [0, 1, 0], [1, 3.5, 0]], []],
    ['core.pit', [[3, 3, 0], [-3, 0, 0], [0, -3, 0]], [[0, 0], [1.5, -1.5]]],
    ['core.drop', [[0, 3.5, 0], [-3, 3, 0]], [[0, -2], [3, 0], [-3, -3.5]]],
  ];
  for (const [tile, stand, gone] of cases)
    for (const rotation of [0, 1, 2, 3] as Rotation[])
      it(`${tile} turned ${rotation} converts to parts that play as the tile does; one undo step`, () => {
        const base = blank();
        const t: TilePlacement = { id: 'tile1', tile, x: 2, y: 1, z: 0, rotation };
        const doc: MapDocument = { ...base, classicStructure: { ...base.classicStructure, tiles: [t] } };
        expect(convertibleTile(t)).toBeNull();
        const r = ok(convertTileCommand(doc, t.id));
        const after = applyCommand(doc, r.command);
        expect(after.classicStructure.tiles).toHaveLength(0);
        expect(buildingsOn(after)).toHaveLength(1);
        expect(applyCommand(after, invertCommand(r.command))).toEqual(doc);
        for (const [x, z, h] of stand) {
          const [ox, oz] = rotateXZ(x, z, rotation);
          expect(topAt(doc, t.x * 8 + ox, t.y * 8 + oz, h + 0.1), `tile at ${x},${z}`).toBeCloseTo(h, 5);
          expect(topAt(after, t.x * 8 + ox, t.y * 8 + oz, h + 0.1), `parts at ${x},${z}`).toBeCloseTo(h, 5);
        }
        for (const [x, z] of gone) {
          const [ox, oz] = rotateXZ(x, z, rotation);
          expect(topAt(doc, t.x * 8 + ox, t.y * 8 + oz, 0.1), `tile at ${x},${z}`).toBe(-Infinity);
          expect(topAt(after, t.x * 8 + ox, t.y * 8 + oz, 0.1), `parts at ${x},${z}`).toBe(-Infinity);
        }
      });

  it('the Seating Tier, its Vomitorium, the Pit and the Drop Shaft are presets, out of the Tiles tab', () => {
    const ids = presetTiles().map((d) => d.id);
    for (const id of ['core.cavea', 'core.cavea_vomitorium', 'core.pit', 'core.drop']) {
      expect(isCoveredTile(coreCatalog.get(id)), id).toBe(true);
      expect(ids).toContain(id);
      const r = ok(placePresetCommand(blank(), id, 3, 3, 0, 1));
      expect(applyCommand(blank(), r.command).classicStructure.tiles).toHaveLength(0);
    }
  });
});
