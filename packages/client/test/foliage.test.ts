import { describe, expect, it } from 'vitest';
import { TERRAIN_SURFACES, buildMapDecor, buildMapGeometry, mapGroundBores, rememberTerrainCuts, terrainCuts, withGroundAsPlayed, type TerrainData, type WorldBox } from '@tiletrigger/shared';
import { makeMap } from '../../shared/test/helpers.ts';
import { changedBoxes, changedChunks, changedPlants, place, type Placing } from '../src/foliage.ts';

/** A flat 40 m square of grass at y = 0. */
function flat(): TerrainData {
  const cols = 21;
  return {
    origin: [-20, -20],
    spacing: 2,
    cols,
    rows: cols,
    baseY: 0,
    heights: new Array(cols * cols).fill(0),
    materials: new Array((cols - 1) * (cols - 1)).fill(0),
    boundary: false,
    foliage: [],
  };
}

const kinds = (out: Map<string, Map<string, number[]>>) => new Set([...out.keys()].map((k) => k.split(':')[0]));
const models = (out: Map<string, Map<string, number[]>>, kind: string) => [...out].filter(([k]) => k.startsWith(`${kind}:`)).flatMap(([, m]) => [...m.keys()]);

const each = (out: Map<string, Map<string, number[]>>, f: (x: number, z: number, kind: string) => void) => {
  for (const [key, byModel] of out) for (const m of byModel.values()) for (let i = 0; i < m.length; i += 16) f(m[i + 12]!, m[i + 14]!, key.split(':')[0]!);
};

describe('terrain plants keep off drawn paths and water (owner, 2026-12-14)', () => {
  it('none on a drawn road, laid or not, within its width and the margin; a route is not drawn', () => {
    const t = flat();
    t.foliage = new Array(t.materials.length).fill(4);
    const road = { id: 'r', points: [[-20, 0, -1], [20, 0, 1]] as [number, number, number][], closed: false, uses: ['road' as const], width: 4, style: 'dirt' as const, lay: false };
    const route = { ...road, id: 'q', points: [[-1, 0, -20], [1, 0, 20]] as [number, number, number][], uses: ['route' as const] };
    const without = place(t, [], 'paths');
    const out = place(t, [], 'paths', [], undefined, undefined, [road, route]);
    let near = 0;
    let onRoute = 0;
    each(out, (x, z) => {
      // Distance to the road's line (z = x / 20).
      const d = Math.abs(z - x / 20) / Math.hypot(1, 1 / 20);
      expect(d, `a plant at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBeGreaterThan(2 + 0.5 - 1e-6);
      if (d < 4) near++;
      if (Math.abs(x) < 1.5) onRoute++;
    });
    // Beside the road the meadow still grows, and across the invisible route too.
    expect(near).toBeGreaterThan(10);
    expect(onRoute).toBeGreaterThan(10);
    let before = 0;
    each(without, (x, z) => void (Math.abs(z - x / 20) < 2 && before++));
    expect(before).toBeGreaterThan(20);
  });

  it('no land plants in water (a river) or at its very edge; eelgrass still grows in the shallows', () => {
    const t = flat();
    t.foliage = new Array(t.materials.length).fill(4);
    const river = { min: { x: -3, y: -1, z: -20 }, max: { x: 3, y: 0.3, z: 20 } };
    const out = place(t, [], 'river', [river]);
    let reeds = 0;
    each(out, (x, _z, kind) => {
      if (kind === 'reed') return void reeds++;
      expect(Math.abs(x), `a ${kind} at x ${x.toFixed(2)}`).toBeGreaterThan(3.3 - 1e-6);
    });
    expect(reeds).toBeGreaterThan(5);
  });

  it('a path that moves places everything again', () => {
    const t = flat();
    const road = { id: 'r', points: [[-20, 0, 0], [20, 0, 0]] as [number, number, number][], closed: false, uses: ['road' as const], width: 4, style: 'dirt' as const, lay: false };
    const prev: Placing = { t, boxes: [], seed: 's', water: '', cuts: terrainCuts(t), out: new Map() };
    expect(changedChunks(prev, t, [], 's', [], [])).not.toBeNull();
    expect(changedChunks(prev, t, [], 's', [], [road])).toBeNull();
  });
});

describe('terrain plants', () => {
  it('never grow under or through placed tiles (Temple Terraces and ground tiles on grass)', () => {
    const t = flat();
    t.foliage = new Array(t.materials.length).fill(4);
    const tile = (id: string, x: number, y: number, kind: string) => ({ id, tile: kind, x, y, z: 0, rotation: 0 as const });
    const map = { ...makeMap([tile('a', 0, 0, 'jungle.terrace'), tile('b', 1, 0, 'jungle.terrace'), tile('c', 0, 1, 'jungle.terrace'), tile('d', -1, -1, 'core.yard')]), terrain: t };
    const out = place(t, [...buildMapGeometry(map), ...buildMapDecor(map)], 'tiles');
    let n = 0;
    for (const byModel of out.values()) {
      for (const m of byModel.values()) {
        for (let i = 0; i < m.length; i += 16) {
          n++;
          const [x, z] = [m[i + 12]!, m[i + 14]!];
          const inCell = (cx: number, cz: number) => x > cx * 8 - 4 && x < cx * 8 + 4 && z > cz * 8 - 4 && z < cz * 8 + 4;
          expect(inCell(0, 0) || inCell(1, 0) || inCell(0, 1) || inCell(-1, -1), `a plant at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
        }
      }
    }
    // Round them the meadow still grows.
    expect(n).toBeGreaterThan(50);
  });

  it('grow eelgrass in shallow water only', () => {
    const t = flat();
    expect(kinds(place(t, [], 'seed')).has('reed')).toBe(false);
    // Shallow over the west half (0.3 m), too deep over the east half (2 m).
    const shallow = { min: { x: -20, y: -1, z: -20 }, max: { x: 0, y: 0.3, z: 20 } };
    const deep = { min: { x: 0, y: -1, z: -20 }, max: { x: 20, y: 2, z: 20 } };
    const out = place(t, [], 'seed', [shallow, deep]);
    expect(new Set(models(out, 'reed'))).toEqual(new Set(['env.water.eelgrass', 'env.water.eelgrass#1']));
    for (const [key, byModel] of out) {
      if (!key.startsWith('reed:')) continue;
      for (const m of byModel.values()) for (let i = 0; i < m.length; i += 16) expect(m[i + 12]!).toBeLessThan(0);
    }
    // Plants on dry land are unchanged in kind: grass on the grass.
    expect(kinds(out).has('reed')).toBe(true);
  });

  it('grows our generated grass, flowers, ferns and bushes at every plants level (no Kenney grass, flowers or shrubs)', () => {
    for (const level of [1, 2, 3, 4]) {
      const t = flat();
      t.foliage = new Array(t.materials.length).fill(level);
      const out = place(t, [], `seed${level}`);
      const all = [...out.values()].flatMap((m) => [...m.keys()]);
      expect(all.length, `level ${level}`).toBeGreaterThan(0);
      expect(all.filter((m) => !m.startsWith('env.')), `level ${level}`).toEqual([]);
    }
    const t = flat();
    t.foliage = new Array(t.materials.length).fill(4);
    const out = place(t, [], 'thick');
    expect(new Set(models(out, 'grass').map((m) => m.split('#')[0]))).toEqual(new Set(['env.grass.clump']));
    expect(new Set(models(out, 'flower').map((m) => m.split('#')[0]))).toEqual(new Set(['env.flower.meadow']));
    expect(new Set(models(out, 'shrub').map((m) => m.split('#')[0]))).toEqual(new Set(['env.fern.bracken']));
    expect(new Set(models(out, 'bush').map((m) => m.split('#')[0]))).toEqual(new Set(['env.shrub.broadleaf']));
    // The same terrain and seed grow the same plants (every machine draws the same meadow).
    expect([...place(t, [], 'thick')]).toEqual([...out]);
  });

  it('grows our generated pebbles on stone, gravel and snow (grey) and on sand (sandy), never Kenney stones', () => {
    for (const [material, want] of [['stone', 'env.rock.pebbles'], ['gravel', 'env.rock.pebbles'], ['snow', 'env.rock.pebbles'], ['sand', 'env.rock.pebbles#1']] as const) {
      const t = flat();
      t.grounds = [TERRAIN_SURFACES[material]];
      t.materials.fill(1);
      // Sand grows pebbles at level 2 (shrubs and grass above it).
      t.foliage = new Array(t.materials.length).fill(material === 'sand' ? 2 : 4);
      const out = place(t, [], `pebbles-${material}`);
      expect(new Set(models(out, 'pebbles')), material).toEqual(new Set([want]));
      expect([...out.values()].flatMap((m) => [...m.keys()]).filter((m) => !m.startsWith('env.')), material).toEqual([]);
    }
  });

  it('keeps a cell painted bare bare, even in shallow water', () => {
    const t = flat();
    t.foliage = new Array(t.materials.length).fill(0);
    const shallow = { min: { x: -20, y: -1, z: -20 }, max: { x: 20, y: 0.3, z: 20 } };
    expect(place(t, [], 'seed', [shallow]).size).toBe(0);
  });

  it('never grow where a buried tunnel cut the ground away: a portal\'s apron and passage stay clear, its banks and the hill over the tunnel grow', () => {
    // A 6 m rise with a portal coming out of it (mouth south), a buried tunnel behind it, overgrown everywhere.
    const t = flat();
    t.foliage = new Array(t.materials.length).fill(4);
    for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) t.heights[r * t.cols + c] = Math.round(Math.max(0, Math.min(6, (t.origin[1] + r * t.spacing + 10) * 0.6)) * 100);
    const tile = (id: string, y: number, kind: string) => ({ id, tile: kind, x: 0, y, z: 0, rotation: 0 as const });
    const made = { ...makeMap([tile('p', 0, 'core.tunnel_concrete_portal'), tile('s', 1, 'core.tunnel_concrete_straight')]), terrain: t };
    const map = withGroundAsPlayed(made);
    const cuts = mapGroundBores(map).cuts;
    expect(terrainCuts(map.terrain!)).toBe(cuts);
    const out = place(map.terrain!, [...buildMapGeometry(map), ...buildMapDecor(map)], 'tunnel');
    let n = 0;
    let onBanks = 0;
    for (const byModel of out.values()) {
      for (const m of byModel.values()) {
        for (let i = 0; i < m.length; i += 16) {
          n++;
          const [x, y, z] = [m[i + 12]!, m[i + 13]!, m[i + 14]!];
          // Nothing over the apron (the portal's cell south of its headwall), at any height.
          expect(Math.abs(x) < 4 && z > -4 && z < -0.5, `a plant on the apron at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
          // Nothing inside either cell below the caps.
          expect(Math.abs(x) < 4 && z > -4 && z < 12 && y < 3.7, `a plant in the tunnel at ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
          if (Math.abs(x) > 4.3 && Math.abs(x) < 8 && z > -4 && z < 12) onBanks++;
        }
      }
    }
    expect(n).toBeGreaterThan(100);
    expect(onBanks).toBeGreaterThan(10);
    // Without the cuts remembered (a terrain that never went through the ground as played) plants would stand on the apron.
    const raw = place({ ...map.terrain! }, [...buildMapGeometry(map), ...buildMapDecor(map)], 'tunnel');
    let onApron = 0;
    for (const byModel of raw.values()) for (const m of byModel.values()) for (let i = 0; i < m.length; i += 16) if (Math.abs(m[i + 12]!) < 3.3 && m[i + 14]! > -3.8 && m[i + 14]! < -0.7) onApron++;
    expect(onApron).toBeGreaterThan(0);
  });

  // MapMaker (docs/STRUCTURE_DESIGNER.md section 9, Save with linked copies): after an edit only the chunks whose
  // ground, floors or ground cuts changed are placed again, and the plants come out exactly as a full placing.
  it('placed again only where the ground, the floors or the cuts changed, the same plants as placing it all', () => {
    const cols = 81;
    const hilly = (): TerrainData => ({
      origin: [-80, -80],
      spacing: 2,
      cols,
      rows: cols,
      baseY: 0,
      heights: Array.from({ length: cols * cols }, (_, i) => Math.round(40 * Math.sin((i % cols) / 7) + 30 * Math.cos(Math.floor(i / cols) / 9))),
      materials: new Array((cols - 1) * (cols - 1)).fill(0),
      boundary: false,
      foliage: new Array((cols - 1) * (cols - 1)).fill(3),
    });
    const box = (x: number, z: number, y = 0): WorldBox => ({ min: [x - 3, y - 0.5, z - 3], max: [x + 3, y + 3, z + 3], kind: 'wall', sourceId: `b${x},${z}` });
    const sorted = (out: Map<string, Map<string, number[]>>) => [...out].map(([k, m]) => [k, [...m].sort(([a], [b]) => a.localeCompare(b))] as const).sort(([a], [b]) => a.localeCompare(b));
    const t1 = hilly();
    const keep = box(-40, -40);
    const gone = box(50, 20);
    const boxes1 = [keep, gone];
    const marks1 = new Map<number, number>();
    const out1 = place(t1, boxes1, 'seed', [], undefined, marks1);
    const prev: Placing = { t: t1, boxes: boxes1, seed: 'seed', water: '', cuts: terrainCuts(t1), out: out1, marks: marks1 };
    // (The random stream kept where each run of cells in one chunk column starts, and after the last: 6 runs a row here.)
    expect(marks1.has(0) && marks1.has(-1)).toBe(true);
    expect(marks1.size).toBe(80 * 6 + 1);
    // A pad levelled round (10, 10), a floor added, one taken away, a basement cut out of the ground.
    const t2 = { ...hilly(), heights: [...t1.heights] };
    for (let r = 42; r <= 48; r++) for (let c = 42; c <= 48; c++) t2.heights[r * cols + c] = -15;
    rememberTerrainCuts(t2, [{ min: [-60, -5, 40], max: [-52, -0.01, 48] }]);
    const boxes2 = [keep, box(-10, 60)];
    const dirty = changedChunks(prev, t2, boxes2, 'seed', []);
    expect(dirty).not.toBeNull();
    // Only a few of the map's 25 chunks.
    expect(dirty!.size).toBeGreaterThan(2);
    expect(dirty!.size).toBeLessThan(12);
    expect(dirty!.has('0:0') && dirty!.has('1:0') && dirty!.has('-1:1') && dirty!.has('-2:1')).toBe(true);
    // Runs with no changed chunk skipped to the next run's stream, or walked through: the same plants either way.
    const again = place(t2, boxes2, 'seed', [], { dirty: dirty!, prev: out1, marks: marks1 });
    expect(sorted(again)).toEqual(sorted(place(t2, boxes2, 'seed')));
    expect(sorted(place(t2, boxes2, 'seed', [], { dirty: dirty!, prev: out1 }))).toEqual(sorted(again));
    // Nothing changed: nothing placed again. Another seed, paint or water: all of it.
    expect(changedChunks(prev, t1, boxes1, 'seed', [])!.size).toBe(0);
    expect(changedChunks(prev, t1, boxes1, 'other', [])).toBeNull();
    expect(changedChunks(prev, { ...t1, foliage: new Array(t1.foliage.length).fill(1) }, boxes1, 'seed', [])).toBeNull();
    expect(changedChunks(prev, t1, boxes1, 'seed', [{ liquid: 'water', min: { x: 0, y: -1, z: 0 }, max: { x: 4, y: 0, z: 4 } } as never])).toBeNull();
    // Water far from the change keeps the rest; a height changed under it places everything again.
    const pond = [{ liquid: 'water', min: { x: -70, y: -1, z: -70 }, max: { x: -64, y: 2, z: -64 } }] as never[];
    const wet: Placing = { ...prev, water: '-70,-1,-70,-64,2,-64', out: place(t1, boxes1, 'seed', pond) };
    const near = changedChunks(wet, t2, boxes2, 'seed', pond);
    expect(near).not.toBeNull();
    expect(sorted(place(t2, boxes2, 'seed', pond, { dirty: near!, prev: wet.out }))).toEqual(sorted(place(t2, boxes2, 'seed', pond)));
    const t3 = { ...t1, heights: [...t1.heights] };
    t3.heights[(8 * cols) + 8] = -60;
    expect(changedChunks(wet, t3, boxes1, 'seed', pond)).toBeNull();
  });
});


describe("plants after an edit (docs/FLAKES.md, Save with 10 copies)", () => {
  /** A flat grass square of `size` m, painted all over. */
  function field(size: number): TerrainData {
    const cols = size / 2 + 1;
    const t: TerrainData = { origin: [-size / 2, -size / 2], spacing: 2, cols, rows: cols, baseY: 0, heights: new Array(cols * cols).fill(0), materials: new Array((cols - 1) * (cols - 1)).fill(0), boundary: false, foliage: [] };
    t.foliage = new Array(t.materials.length).fill(4);
    return t;
  }

  async function grower() {
    const { NullEngine } = await import('@babylonjs/core/Engines/nullEngine');
    const { Scene } = await import('@babylonjs/core/scene');
    const { CreateBox } = await import('@babylonjs/core/Meshes/Builders/boxBuilder');
    const { FoliageVisuals } = await import('../src/foliage.ts');
    const scene = new Scene(new NullEngine());
    const f = new FoliageVisuals(scene, null as never);
    // Every model drawn as one box (the models' files aren't loaded here).
    (f as unknown as { bakeOnce: () => Promise<unknown[]> }).bakeOnce = async () => {
      const b = CreateBox('base', { size: 0.2 }, scene);
      b.setEnabled(false);
      return [b];
    };
    return f as unknown as { grow: (t: TerrainData, b: WorldBox[], s: string) => Promise<void>; sectorByKey: Map<string, { mesh: { isDisposed(): boolean }; buffer: Float32Array }> };
  }

  it('keeps the sectors the change did not reach, and draws exactly what a fresh growth draws', async () => {
    const t = field(256);
    const f = await grower();
    await f.grow(t, [], 'edit');
    const before = new Map(f.sectorByKey);
    expect(before.size).toBeGreaterThan(8);
    // A pad raised in one corner (a structure's Fit).
    const next = { ...t, heights: t.heights.slice() };
    for (let r = 2; r < 6; r++) for (let c = 2; c < 6; c++) next.heights[r * t.cols + c] = 0.5;
    await f.grow(next, [], 'edit');
    const after = f.sectorByKey;
    let kept = 0;
    let made = 0;
    for (const [k, s] of after) {
      if (before.get(k) === s) kept++;
      else made++;
    }
    expect(kept).toBeGreaterThan(made);
    expect(made).toBeGreaterThan(0);
    for (const [k, s] of before) if (after.get(k) !== s) expect(s.mesh.isDisposed(), k).toBe(true);
    // The same plants as growing that ground from nothing.
    const fresh = await grower();
    await fresh.grow(next, [], 'edit');
    expect([...after.keys()].sort()).toEqual([...fresh.sectorByKey.keys()].sort());
    for (const [k, s] of fresh.sectorByKey) expect(Array.from(after.get(k)!.buffer), k).toEqual(Array.from(s.buffer));
  });

  const wall = (x: number, z: number, y = 0): WorldBox => ({ min: [x - 3, y, z - 0.2], max: [x + 3, y + 3, z + 0.2], kind: 'wall', sourceId: `w${x},${z}` });
  /** A step on: the sectors kept (the very objects) and made. */
  const step = async (f: Awaited<ReturnType<typeof grower>>, t: TerrainData, boxes: WorldBox[]) => {
    const before = new Set(f.sectorByKey.values());
    await f.grow(t, boxes, 'edit');
    const now = [...f.sectorByKey.values()];
    return { kept: now.filter((s) => before.has(s)).length, made: now.filter((s) => !before.has(s)).length };
  };

  // (docs/perf/2026-12-22-mapmaker-save.md.)
  it('works out only the plants of the cells an edit changed, and keeps every sector whose plants come out the same', async () => {
    const t = field(256);
    const f = await grower();
    const boxes = Array.from({ length: 40 }, (_, i) => wall(-100 + (i % 8) * 28, -100 + Math.floor(i / 8) * 40));
    await f.grow(t, boxes, 'edit');
    const all = f.sectorByKey.size;
    // The same walls made again (a moved set piece makes every tile's boxes anew): nothing to place, nothing made.
    expect(changedBoxes(boxes, boxes.map((b) => ({ ...b })))).toEqual([]);
    expect(await step(f, t, boxes.map((b) => ({ ...b })))).toEqual({ kept: all, made: 0 });
    // A wall over head height comes: its chunk is placed again, and comes out as it was.
    const prev: Placing = { t, boxes, seed: 'edit', water: '', cuts: terrainCuts(t), out: place(t, boxes, 'edit') };
    const high = [...boxes, wall(10, 10, 6)];
    expect(changedChunks(prev, t, high, 'edit', [])!.size).toBe(1);
    expect(await step(f, t, high)).toEqual({ kept: all, made: 0 });
    // One on the ground: only the sector it stands in, and of its chunk's 256 cells the few under it.
    const low = [...boxes, wall(10, 10)];
    expect(changedPlants(prev, t, low, 'edit', [])!.cells.reduce((n, v) => n + v, 0)).toBeLessThan(12);
    const r = await step(f, t, low);
    expect(r.made).toBeGreaterThan(0);
    expect(r.made).toBeLessThan(8);
    expect(r.kept + r.made).toBe(all);
  });

  it('the same plants as placing it all, through a run of edits', () => {
    let seed = 3;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const at = () => Math.round(rand() * 200 - 100);
    const sorted = (out: ReadonlyMap<string, ReadonlyMap<string, number[]>>) => [...out].map(([k, m]) => [k, [...m].sort(([a], [b]) => a.localeCompare(b))] as const).sort(([a], [b]) => a.localeCompare(b));
    let t = field(256);
    let boxes = Array.from({ length: 30 }, () => wall(at(), at()));
    let marks = new Map<number, number>();
    let prev: Placing = { t, boxes, seed: 's', water: '', cuts: terrainCuts(t), out: place(t, boxes, 's', [], undefined, marks), marks };
    for (let n = 0; n < 12; n++) {
      const heights = t.heights.slice();
      // A pad raised or sunk (steep enough at its edge to keep plants off), a basement cut out, walls that come and go.
      const [c0, r0] = [Math.floor(rand() * 110), Math.floor(rand() * 110)];
      const by = n % 3 ? Math.round(rand() * 300 - 150) : 0;
      if (by) for (let r = r0; r < r0 + 9; r++) for (let c = c0; c < c0 + 7; c++) heights[r * t.cols + c]! += by;
      t = by ? { ...t, heights } : { ...t };
      const [x, z] = [at(), at()];
      if (n % 2) rememberTerrainCuts(t, [{ min: [x, -9, z], max: [x + 8, 9, z + 8] }]);
      boxes = [...boxes.slice(n % 4 ? 1 : 0), wall(at(), at()), wall(at(), at(), 8)];
      const changed = changedPlants(prev, t, boxes, 's', [])!;
      marks = new Map();
      const out = place(t, boxes, 's', [], { dirty: changed.chunks, cells: changed.cells, prev: prev.out, marks: prev.marks }, marks);
      expect(sorted(out), `edit ${n}`).toEqual(sorted(place(t, boxes, 's')));
      prev = { t, boxes, seed: 's', water: '', cuts: terrainCuts(t), out, marks };
    }
  });
});
