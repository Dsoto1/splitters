// MapMaker terrain T4 (docs/MAPMAKER_TERRAIN.md): lakes to a height (map format v72).
import { describe, expect, it } from 'vitest';
import { MAP_FORMAT_VERSION, MapActions, applyBrush, floatSurface, inLake, lakeFlood, lakeRects, liquidAt, loadMap, mapLiquids, migrateMapDocument, newMapDocument, newTerrain, serializeMap, validateMap, waterSpan, type MapDocument, type MapEntity, type TerrainData } from '../src/index.ts';

const on = (t: TerrainData, entities: MapEntity[] = []): MapDocument => {
  const base = newMapDocument('Lakes', new Date(0));
  return { ...base, terrain: t, entities: [...base.entities, ...entities] };
};
const pit = (t: TerrainData, x: number, z: number, radius: number, to: number): TerrainData => applyBrush(t, { brush: 'flatten', x, z, radius, strength: 1000, target: to, falloff: 0.5 });
/** Two basins 4 m deep, a ridge of level ground between them. */
const basins = (): TerrainData => pit(pit(newTerrain(96, 2), -20, 0, 12, -4), 20, 0, 12, -4);
const lake = (x: number, z: number, level: number, extra: Partial<Extract<MapEntity, { kind: 'water' }>> = {}): MapEntity => ({ id: 'lake1', kind: 'water', position: [x, level - 6, z], size: [8, 6, 8], liquid: 'water', lake: true, ...extra }) as MapEntity;

describe('a lake', () => {
  it('fills its basin to the level and stops at higher ground', () => {
    const t = basins();
    const f = lakeFlood(t, -20, 0, -1)!;
    expect(f.level).toBe(-1);
    expect(f.lowest).toBe(-4);
    expect(f.spills).toBe(false);
    expect(inLake(t, f, -20, 0)).toBe(true);
    // The other basin is as low, but the ridge between is higher than the level: dry.
    expect(inLake(t, f, 20, 0)).toBe(false);
    expect(inLake(t, f, 0, 0)).toBe(false);
    // Every flooded cell has a corner under the level; every cell beside the flood has none reached.
    const cc = t.cols - 1;
    for (let i = 0; i < f.cells.length; i++) {
      if (!f.cells[i]) continue;
      const c = i % cc, r = (i - c) / cc;
      const low = Math.min(t.heights[r * t.cols + c]!, t.heights[r * t.cols + c + 1]!, t.heights[(r + 1) * t.cols + c]!, t.heights[(r + 1) * t.cols + c + 1]!);
      expect(t.baseY + low / 100).toBeLessThan(-1);
    }
    // Raise the level and it spreads; over the ridge both basins and the plain flood, and it reaches the edge.
    expect(lakeFlood(t, -20, 0, -0.5)!.count).toBeGreaterThan(f.count);
    const over = lakeFlood(t, -20, 0, 0.5)!;
    expect(inLake(t, over, 20, 0)).toBe(true);
    expect(over.spills).toBe(true);
    // Dry: on the ridge, and off the terrain.
    expect(lakeFlood(t, 0, 0, -1)).toBeNull();
    expect(lakeFlood(t, 500, 0, -1)).toBeNull();
  });

  it('is the same few rectangles as its cells', () => {
    const t = basins();
    const f = lakeFlood(t, -20, 0, -1)!;
    const rects = lakeRects(t, f);
    const cc = t.cols - 1;
    const seen = new Uint8Array(f.cells.length);
    for (const r of rects) for (let row = r.r0; row <= r.r1; row++) for (let c = r.c0; c <= r.c1; c++) {
      expect(seen[row * cc + c]).toBe(0);
      seen[row * cc + c] = 1;
    }
    expect([...seen]).toEqual([...f.cells]);
    expect(rects.length).toBeLessThan(f.count / 2);
  });

  it('is water to the sim where it floods and nowhere else: swimming, floating, bullets', () => {
    const t = basins();
    const liquids = mapLiquids([lake(-20, 0, -1)], t);
    expect(liquids.length).toBeGreaterThan(0);
    // On the bed in the middle, and at the surface.
    expect(liquidAt(liquids, { x: -20, y: -4, z: 0 })?.liquid).toBe('water');
    expect(liquidAt(liquids, { x: -20, y: -1.01, z: 0 })).not.toBeNull();
    expect(liquidAt(liquids, { x: -20, y: -0.9, z: 0 })).toBeNull();
    // The other basin and the ridge: dry (a box that size would flood them).
    expect(liquidAt(liquids, { x: 20, y: -3, z: 0 })).toBeNull();
    expect(liquidAt(liquids, { x: 0, y: -0.5, z: 0 })).toBeNull();
    expect(floatSurface(liquids, { x: -20, y: -1, z: 0 })).toBe(-1);
    expect(floatSurface(liquids, { x: 20, y: -1, z: 0 })).toBeNull();
    // A bullet straight down through 3 m of water: one span however many boxes the lake is.
    const span = waterSpan(liquids, { x: -20, y: 2, z: 0 }, { x: 0, y: -1, z: 0 }, 6)!;
    expect(span.enter).toBeCloseTo(3, 5);
    expect(span.length).toBeCloseTo(3, 5);
    // No terrain, or a dry point: nothing. A box beside it still a box.
    expect(mapLiquids([lake(-20, 0, -1)])).toEqual([]);
    expect(mapLiquids([lake(0, 0, -1)], t)).toEqual([]);
    expect(mapLiquids([{ ...lake(0, 0, 2), lake: undefined } as MapEntity], t).length).toBe(1);
  });

  it('is saved as its point and level, a v71 map loads unchanged, and a dry or spilling lake is a warning', () => {
    const doc = on(basins(), [lake(-20, 0, -1)]);
    const r = loadMap(JSON.parse(serializeMap(doc)));
    if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
    const back = r.map.entities.find((e) => e.id === 'lake1') as Extract<MapEntity, { kind: 'water' }>;
    expect(back.lake).toBe(true);
    expect(back.position).toEqual([-20, -7, 0]);
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(71);
    const old = { ...JSON.parse(serializeMap(on(basins(), [{ ...lake(-20, 0, -1), lake: undefined } as MapEntity]))), formatVersion: 71 };
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(71);
    const up = migrateMapDocument(old).doc as { entities: unknown[] };
    expect(up.entities).toEqual(old.entities);
    expect(loadMap(old).ok).toBe(true);
    const codes = (d: MapDocument) => validateMap(d).filter((i) => i.code.startsWith('lake.')).map((i) => i.code);
    expect(codes(doc)).toEqual([]);
    expect(codes(on(basins(), [lake(0, 0, -1)]))).toEqual(['lake.dry']);
    expect(codes(on(basins(), [lake(-20, 0, 0.5)]))).toEqual(['lake.spills']);
    expect(codes({ ...doc, terrain: null })).toEqual(['lake.noTerrain']);
  });

  it('as an action without the browser, and in a step list', () => {
    const a = new MapActions(on(basins()));
    const l = a.lake(-20, 0, -1);
    expect(l.cells).toBeGreaterThan(20);
    expect(l.depth).toBe(3);
    expect(l.spills).toBe(false);
    const e = a.doc.entities.find((x) => x.id === l.id) as Extract<MapEntity, { kind: 'water' }>;
    expect(e.lake).toBe(true);
    expect(e.position[1] + e.size[1]).toBeCloseTo(-1, 5);
    expect(() => a.lake(0, 0, -1)).toThrow(/dry/);
    const log = a.runSteps([{ op: 'lake', at: [20, 0], level: -2, liquid: 'swamp' }]);
    expect(log[0]!.ok).toBe(true);
    expect(mapLiquids(a.doc.entities, a.doc.terrain).some((b) => b.liquid === 'swamp' && b.max.y === -2)).toBe(true);
  });
});
