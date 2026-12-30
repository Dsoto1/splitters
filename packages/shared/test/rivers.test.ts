// MapMaker terrain T5 (docs/MAPMAKER_TERRAIN.md): rivers along a path (map format v73).
import { beforeAll, describe, expect, it } from 'vitest';
import { FALL_CURRENT, PhysicsWorld, TICK_RATE, buildMapGeometry, emptyInput, initPhysics, stepMovement, MAP_FORMAT_VERSION, MapActions, MapPath, validateMap, SWIM_DEPTH, applyBrush, lakeFlood, layPathsIntoTerrain, liquidAt, loadMap, mapLiquids, migrateMapDocument, newMapDocument, newTerrain, riverLine, riverUphill, serializeMap, terrainHeightAt, withPathsLaid, type MapDocument, type TerrainData } from '../src/index.ts';

const river = (points: [number, number, number][], extra: Record<string, unknown> = {}) => MapPath.parse({ id: 'river1', points, uses: ['river'], width: 6, style: 'gravel', ...extra });
const on = (t: TerrainData, paths: ReturnType<typeof river>[]): MapDocument => ({ ...newMapDocument('Rivers', new Date(0)), terrain: t, paths });
/** A slope falling 6 m from x = −40 to x = 40. */
const slope = (): TerrainData => {
  const t = newTerrain(96, 2);
  return { ...t, heights: t.heights.map((_, i) => Math.round(300 - ((t.origin[0] + (i % t.cols) * t.spacing + 48) / 96) * 600)) };
};

describe('a river', () => {
  it('carves its bed along the path, its banks the ground as it was, and never raises the ground', () => {
    const t = slope();
    const p = river([[-36, 0, 0], [36, 0, 0]]);
    const laid = layPathsIntoTerrain(t, [p]);
    for (let i = 0; i < t.heights.length; i++) expect(laid.heights[i]!).toBeLessThanOrEqual(t.heights[i]!);
    // In the bed: about its depth under the ground that was; level across its width.
    for (const x of [-20, 0, 20]) {
      const was = terrainHeightAt(t, x, 0)!;
      expect(was - terrainHeightAt(laid, x, 0)!).toBeGreaterThan(0.45);
      expect(was - terrainHeightAt(laid, x, 0)!).toBeLessThan(0.8);
      expect(terrainHeightAt(laid, x, 2)).toBeCloseTo(terrainHeightAt(laid, x, 0)!, 1);
    }
    // Well away from it nothing moved; plants cleared and the bed painted along it.
    expect(terrainHeightAt(laid, 0, 20)).toBe(terrainHeightAt(t, 0, 20));
    expect(laid.materials.some((m) => m > 0)).toBe(true);
    // A road beside it still lays as a road (it may raise the ground).
    expect(layPathsIntoTerrain(t, [])).toBe(t);
  });

  it('runs level or downhill: where the ground rises the bed is dug through it, and the tool is told where', () => {
    // A ridge 3 m high across the river's way.
    const t = applyBrush(slope(), { brush: 'raise', x: 0, z: 0, radius: 8, strength: 60, falloff: 0.5 });
    const p = river([[-36, 0, 0], [36, 0, 0]]);
    expect(terrainHeightAt(t, 0, 0)!).toBeGreaterThan(terrainHeightAt(t, -10, 0)! + 1);
    const up = riverUphill(t, p);
    expect(up.length).toBe(1);
    expect(up[0]!.rise).toBeGreaterThan(1);
    const line = riverLine(t, p)!;
    for (let i = 1; i < line.surface.length; i++) expect(line.surface[i]!).toBeLessThanOrEqual(line.surface[i - 1]!);
    // The other way it climbs the whole slope: one long stretch.
    expect(riverUphill(slope(), river([[36, 0, 0], [-36, 0, 0]])).length).toBe(1);
    expect(riverUphill(slope(), p)).toEqual([]);
  });

  it('carries water the sim wades in: over the bed, not on the banks, the same before and after the map is laid', () => {
    const doc = on(slope(), [river([[-36, 0, 0], [36, 0, 0]])]);
    const played = withPathsLaid(doc);
    expect(played.paths![0]!.lay).toBe(false);
    const liquids = mapLiquids(played.entities, played.terrain, played.paths);
    expect(liquids.length).toBeGreaterThan(10);
    for (const x of [-20, 0, 20]) {
      const bed = terrainHeightAt(played.terrain!, x, 0)!;
      const l = liquidAt(liquids, { x, y: bed + 0.1, z: 0 })!;
      expect(l.liquid).toBe('water');
      // Shallow: its surface under a metre over the bed (wade, not swim), and under the banks' tops.
      expect(l.max.y - bed).toBeGreaterThan(0.3);
      expect(l.max.y - bed).toBeLessThan(SWIM_DEPTH);
      expect(l.max.y).toBeLessThanOrEqual(terrainHeightAt(played.terrain!, x, 8)! + 0.15);
      expect(liquidAt(liquids, { x, y: terrainHeightAt(played.terrain!, x, 8)! + 0.1, z: 8 })).toBeNull();
    }
    // Downstream the water is lower; past its ends there is none.
    expect(liquidAt(liquids, { x: 20, y: terrainHeightAt(played.terrain!, 20, 0)! + 0.1, z: 0 })!.max.y).toBeLessThan(liquidAt(liquids, { x: -20, y: terrainHeightAt(played.terrain!, -20, 0)! + 0.1, z: 0 })!.max.y);
    expect(liquidAt(liquids, { x: 44, y: terrainHeightAt(played.terrain!, 44, 0)! + 0.1, z: 0 })).toBeNull();
    // MapMaker's document (not laid yet) gives the same surface, to a few centimetres.
    const made = riverLine(doc.terrain!, doc.paths![0]!)!;
    const after = riverLine(played.terrain!, played.paths![0]!)!;
    for (let i = 4; i < made.surface.length - 4; i += 7) expect(Math.abs(made.surface[i]! - after.surface[i]!)).toBeLessThan(0.08);
    // Deeper: swum.
    const deep = withPathsLaid(on(slope(), [river([[-36, 0, 0], [36, 0, 0]], { river: { depth: 2 } })]));
    const dl = liquidAt(mapLiquids([], deep.terrain, deep.paths), { x: 0, y: terrainHeightAt(deep.terrain!, 0, 0)! + 0.1, z: 0 })!;
    expect(dl.max.y - terrainHeightAt(deep.terrain!, 0, 0)!).toBeGreaterThan(SWIM_DEPTH);
  });

  it('that ends in a lake joins it: the lake fills up the river\'s bed', () => {
    // A basin at the foot of the slope, the river running into it.
    const t = applyBrush(slope(), { brush: 'flatten', x: 30, z: 0, radius: 10, strength: 1000, target: -6, falloff: 0.5 });
    const played = withPathsLaid(on(t, [river([[-30, 0, 0], [30, 0, 0]])]));
    const level = terrainHeightAt(played.terrain!, 16, 0)! + 0.3;
    const f = lakeFlood(played.terrain!, 30, 0, level)!;
    const cc = played.terrain!.cols - 1;
    const cell = (x: number, z: number) => Math.floor((z - played.terrain!.origin[1]) / 2) * cc + Math.floor((x - played.terrain!.origin[0]) / 2);
    // The lake reaches up the bed past the basin's rim, and not onto the bank beside it.
    expect(f.cells[cell(16.5, 0.5)]).toBe(1);
    expect(f.cells[cell(16.5, 12.5)]).toBe(0);
  });

  it('is saved with the map, and a v72 map loads unchanged', () => {
    const doc = on(slope(), [river([[-36, 0, 0], [36, 0, 0]], { river: { depth: 1.5, liquid: 'swamp' } })]);
    const r = loadMap(JSON.parse(serializeMap(doc)), undefined, { forEditing: true });
    if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
    expect(r.map.paths![0]!.uses).toEqual(['river']);
    expect(r.map.paths![0]!.river).toEqual({ depth: 1.5, liquid: 'swamp' });
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(72);
    const old = { ...JSON.parse(serializeMap(on(slope(), []))), formatVersion: 72 };
    expect((migrateMapDocument(old).doc as { terrain: unknown }).terrain).toEqual(old.terrain);
    expect(loadMap(old).ok).toBe(true);
  });

  it('is made by a build step, and warned about with no terrain or when drawn uphill', () => {
    const codes = (d: MapDocument) => validateMap(d).filter((i) => i.code.startsWith('river.')).map((i) => i.code);
    const a = new MapActions(on(slope(), []));
    expect(a.runSteps([{ op: 'river', points: [[-20, 0], [0, 4], [20, 0]], depth: 1 }])[0]!.note).toMatch(/^river river_1: \d+ m$/);
    const made = a.doc.paths![0]!;
    expect(made).toMatchObject({ id: 'river_1', uses: ['river'], lay: true, river: { depth: 1 } });
    expect(codes(a.doc)).toEqual([]);
    // Upstream: the same river drawn the other way.
    expect(codes(on(slope(), [river([[20, 0, 0], [-20, 0, 0]], { lay: true })]))).toEqual(['river.uphill']);
    expect(codes({ ...on(slope(), [river([[-20, 0, 0], [20, 0, 0]], { lay: true })]), terrain: null } as MapDocument)).toEqual(['river.noTerrain']);
    expect(() => new MapActions({ ...on(slope(), []), terrain: null } as MapDocument).river([[0, 0], [4, 0]])).toThrow(/no terrain/);
  });
});

// Waterfalls and a current (docs/MAPMAKER_TERRAIN.md, "Waterfalls and a current"; map format v79).
describe('a river over a cliff', () => {
  beforeAll(() => initPhysics());
  /** A plateau 6 m up for x < 0, the ground at 0 from x = 2 on: a cliff one cell wide. */
  const cliff = (): TerrainData => {
    const t = newTerrain(96, 2);
    return { ...t, heights: t.heights.map((_, i) => (t.origin[0] + (i % t.cols) * t.spacing < 1 ? 600 : 0)) };
  };

  it('falls at the cliff instead of running down a long ramp: its line keeps the lip and the foot', () => {
    const p = river([[-36, 0, 0], [36, 0, 0]], { lay: true });
    const line = riverLine(cliff(), p)!;
    expect(line.falls.length).toBe(1);
    const f = line.falls[0]!;
    expect(f.drop).toBeGreaterThan(5.5);
    // The whole drop within a few metres along the path.
    expect(f.to - f.from).toBeLessThanOrEqual(4);
    // Level above it and below it.
    expect(line.surface[f.from - 10]!).toBeCloseTo(6, 1);
    expect(line.surface[f.to + 10]!).toBeCloseTo(0, 1);
    // As played (the bed carved in): still one waterfall, about as high.
    const played = withPathsLaid(on(cliff(), [p]));
    const after = riverLine(played.terrain!, played.paths![0]!)!;
    expect(after.falls.length).toBe(1);
    expect(after.falls[0]!.drop).toBeGreaterThan(4.5);
    // A plain slope has none.
    expect(riverLine(slope(), p)!.falls).toEqual([]);
    // The build step says so.
    expect(new MapActions(on(cliff(), [])).runSteps([{ op: 'river', points: [[-36, 0], [36, 0]] }])[0]!.note).toMatch(/, a waterfall \(\d(\.\d)? m\)$/);
  });

  it('with a current pushes downstream, twice as hard down the fall; without one it does not push', () => {
    const still = withPathsLaid(on(cliff(), [river([[-36, 0, 0], [36, 0, 0]], { lay: true })]));
    expect(mapLiquids([], still.terrain, still.paths).every((l) => l.flow === undefined)).toBe(true);
    const played = withPathsLaid(on(cliff(), [river([[-36, 0, 0], [36, 0, 0]], { lay: true, river: { current: 1.5 } })]));
    const liquids = mapLiquids([], played.terrain, played.paths);
    const at = (x: number) => liquidAt(liquids, { x, y: terrainHeightAt(played.terrain!, x, 0)! + 0.1, z: 0 })!;
    expect(at(-20).flow).toEqual({ x: 1.5, z: 0 });
    expect(at(20).flow).toEqual({ x: 1.5, z: 0 });
    expect(liquids.some((l) => l.flow?.x === 1.5 * FALL_CURRENT)).toBe(true);
    // Saved with the map.
    const r = loadMap(JSON.parse(serializeMap(played)), undefined, { forEditing: true });
    expect(r.ok && r.map.paths![0]!.river).toEqual({ current: 1.5 });
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(79);
  });

  it("keeps its water's colour and its bank with the map, and the build step takes them", () => {
    const look = { tint: '#2a8f86', bank: 'soft' as const };
    const m = on(slope(), [river([[-36, 0, 0], [36, 0, 0]], { lay: true, river: { depth: 1, ...look } })]);
    const r = loadMap(JSON.parse(serializeMap(m)), undefined, { forEditing: true });
    expect(r.ok && r.map.paths![0]!.river).toEqual({ depth: 1, ...look });
    // Its look only: the same bed and the same water to stand in.
    const plain = on(slope(), [river([[-36, 0, 0], [36, 0, 0]], { lay: true, river: { depth: 1 } })]);
    expect(withPathsLaid(m).terrain!.heights).toEqual(withPathsLaid(plain).terrain!.heights);
    const made = new MapActions(on(slope(), []));
    made.runSteps([{ op: 'river', points: [[-36, 0], [36, 0]], ...look }]);
    expect(made.doc.paths![0]!.river).toEqual(look);
    // (A colour is #rrggbb, a bank one of ours.)
    expect(MapPath.safeParse({ ...m.paths![0], river: { tint: 'teal' } }).success).toBe(false);
    expect(MapPath.safeParse({ ...m.paths![0], river: { bank: 'steep' } }).success).toBe(false);
  });

  it('carries a player standing in it, who can still wade against it', () => {
    const physics = new PhysicsWorld(buildMapGeometry({ ...newMapDocument('Flat', new Date(0)), terrain: newTerrain(96, 2) }));
    const collider = physics.createPlayerCollider();
    const liquids = [{ min: { x: -40, y: -0.5, z: -40 }, max: { x: 40, y: 0.6, z: 40 }, liquid: 'water' as const, flow: { x: 2, z: 0 } }];
    const run = (forward: number, yaw: number, env = { liquids }) => {
      let s = { pos: { x: 0, y: 0.05, z: 0 }, velY: 0, grounded: true };
      for (let t = 0; t < TICK_RATE; t++) s = stepMovement(physics, collider, s, { ...emptyInput(t), forward, yaw }, 1, undefined, 1, env);
      return s.pos;
    };
    // Standing still for a second: carried 2 m downstream (+x), not sideways.
    const drift = run(0, 0);
    expect(drift.x).toBeGreaterThan(1.7);
    expect(drift.x).toBeLessThan(2.3);
    expect(Math.abs(drift.z)).toBeLessThan(0.05);
    // Wading upstream (facing −x) still makes headway; in still water nothing moves you.
    expect(run(1, -Math.PI / 2).x).toBeLessThan(-0.5);
    expect(Math.abs(run(0, 0, { liquids: [{ ...liquids[0]!, flow: undefined as never }] }).x)).toBeLessThan(0.01);
    physics.removeCollider(collider);
  });
});

