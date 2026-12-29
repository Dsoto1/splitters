import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { buildMapGeometry, newTerrain, type Backdrop, type MapDocument } from '@tiletrigger/shared';
import { BackdropVisuals } from '../src/backdrop.ts';
import { BorderVisuals } from '../src/borderVisuals.ts';
import type { ModelLibrary } from '../src/content/models.ts';
import { EnvScatter, type EnvCopy } from '../src/environment/envScatter.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import { makeMap } from '../../shared/test/helpers.ts';
import { drawnGround } from './drawnGround.ts';

// A forest border stands on the land outside as it is drawn there. It used to stand at the height of the map's edge,
// however the land went on: up to 5 m in the air (Apex Ring), or in a hillside with only its crowns out (up to 70 of
// 100 things on seven shipped maps). docs/LOOK.md, "Where the map's ground ends".

const engines: NullEngine[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

/** A map 160 m across; `edge` gives its ground's heights (cm) by column and row. */
function wooded(border: Partial<Backdrop>, edge = (c: number, r: number) => 450 * Math.sin(c * 0.21) * Math.cos(r * 0.19)): MapDocument {
  const doc = makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
  const t = { ...newTerrain(160, 2, [0, 0], 'grass'), boundary: true };
  for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) t.heights[r * t.cols + c] = Math.round(edge(c, r));
  doc.terrain = t;
  doc.backdrop = { sky: 'plain', scenery: 'forest', ground: 'grass', haze: 0, ...border } as MapDocument['backdrop'];
  return doc;
}

function open() {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const styler = { groundMaterial: () => new StandardMaterial('g', s), groundScale: () => 8, surfaceMaterial: () => new StandardMaterial('m', s) } as unknown as MapStyler;
  const backdrop = new BackdropVisuals(s, styler);
  const border = new BorderVisuals(s, styler, {} as ModelLibrary);
  let trees: EnvCopy[] = [];
  vi.spyOn(EnvScatter.prototype, 'set').mockImplementation(function (copies) {
    trees = [...copies];
    return Promise.resolve();
  });
  /** As play and MapMaker do it: the land first, then the border. */
  const show = async (doc: MapDocument) => {
    trees = [];
    const boxes = buildMapGeometry(doc);
    backdrop.build(doc, boxes);
    // (The far forest's trees are the backdrop's own.)
    trees = [];
    border.update(doc, boxes, backdrop);
    await border.ready;
    return trees;
  };
  return { s, show };
}

describe('a forest border', () => {
  it('stands on the land outside as it is drawn, on every side', async () => {
    const { s, show } = open();
    const trees = await show(wooded({ border: 'forest' }));
    const ground = drawnGround(s);
    const off = trees.map((c) => c.y - ground(c.x, c.z)).filter((y) => !Number.isNaN(y));
    expect(off.length).toBeGreaterThan(1000);
    // (A bush 5 cm in, a tree 15 cm, the far rows 30 cm, as ever.)
    expect(Math.max(...off)).toBeLessThan(-0.049);
    expect(Math.min(...off)).toBeGreaterThan(-0.301);
  });

  // (A dark band 9 to 15 m high stood among the trees against daylight. They need no such help, and where the land rises it
  // showed between the crowns as black patches: Norman Shores, 2026-12-25.)
  it.each(['grass', 'snow'] as const)('closes the view out by its trees alone, on %s', async (ground) => {
    const { s, show } = open();
    const trees = (await show(wooded({ border: 'forest', ground }, () => 0))).filter((c) => !/shrub|fern|rock|grass/.test(c.model));
    expect(s.meshes.filter((m) => /^border/.test(m.name)).map((m) => m.name)).toEqual([]);
    // From 15 m inside the north side, looking out: how many trees stand within half a crown's width of the line of sight.
    const met: number[] = [];
    for (const x of [-60, -30, 0, 30, 60]) for (let a = -60; a <= 60; a++) {
      const [dx, dz] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
      met.push(trees.filter((c) => (c.x - x) * dx + (c.z - 65) * dz > 0 && Math.abs((c.x - x) * dz - (c.z - 65) * dx) < 2.5).length);
    }
    expect(Math.min(...met)).toBeGreaterThanOrEqual(5);
  });

  it('on sand, where palms leave the view open under their crowns, a low band among them closes it, on the land there', async () => {
    const { s, show } = open();
    await show(wooded({ border: 'forest', ground: 'sand' }));
    const ground = drawnGround(s);
    expect(s.meshes.filter((m) => /^border/.test(m.name)).map((m) => m.name)).toEqual(['border_shade']);
    const p = s.getMeshByName('border_shade')!.getVerticesData('position')!;
    // (Five points from the front row to the back, for each step along a side.)
    const over = Array.from({ length: p.length / 3 }, (_, i) => [i % 5, p[i * 3 + 1]! - ground(p[i * 3]!, p[i * 3 + 2]!)] as const).filter(([, y]) => !Number.isNaN(y));
    expect(over.length).toBeGreaterThan(500);
    for (const [row, y] of over) {
      if (row) expect(y).toBeGreaterThan(2.6);
      else expect(Math.abs(y)).toBeLessThan(0.001);
      // (Palms are 6 m and taller.)
      expect(y).toBeLessThan(7.6);
    }
  });

  it('beside a shore: nothing stands in the water', async () => {
    const { s, show } = open();
    const trees = await show(wooded({ border: 'forest', borderSides: { south: 'water' } }, () => 0));
    const [, sea] = s.getMeshByName('border_sea')!.getVerticesData('position')!;
    expect(sea).toBeCloseTo(-1.1, 3);
    const outside = trees.filter((c) => c.z < -80);
    expect(Math.min(...outside.map((c) => c.y))).toBeGreaterThan(sea!);
    // (There are some round the corner, where the land is still dry, and as many as ever elsewhere.)
    expect(trees.length).toBeGreaterThan(800);
  });

  // (Iron Coast's north and Shingle Point's: the land outside is one flat sheet of water, and every tree stood 20 m over it.)
  it('with water all round, stands on land of its own, which goes down under the water behind it', async () => {
    const { s, show } = open();
    const doc = wooded({ border: 'fence', borderSides: { north: 'forest' }, ground: 'water' }, (c, r) => 600 + 300 * Math.sin(c * 0.21 + r * 0.3) * (r / 80));
    // (The line a little inside the ground's own end, as Shingle Point's.)
    doc.bounds = { min: [-75, -75], max: [75, 75], style: 'invisible', height: 40 };
    const trees = await show(doc);
    const [, water] = s.getMeshByName('backdrop_ground')!.getVerticesData('position')!;
    const ground = drawnGround(s, 'border_woodland');
    const off = trees.map((c) => c.y - ground(c.x, c.z));
    expect(off.length).toBeGreaterThan(200);
    expect(off.filter((y) => Number.isNaN(y))).toEqual([]);
    expect(Math.max(...off)).toBeLessThan(0);
    expect(Math.min(...off)).toBeGreaterThan(-0.34);
    // Its rim lies under the water: no edge of it is seen.
    const p = s.getMeshByName('border_woodland')!.getVerticesData('position')!;
    const zs = p.filter((_, i) => i % 3 === 2);
    const last = Math.max(...zs);
    for (let i = 0; i < p.length; i += 3) if (p[i + 2] === last) expect(p[i + 1]!).toBeLessThan(water!);
  });

  it('on land needs none', async () => {
    const { s, show } = open();
    await show(wooded({ border: 'forest' }));
    expect(s.getMeshByName('border_woodland')).toBeNull();
  });

  it('is made again in MapMaker when the land it stands on takes another shape, though its own line did not move', async () => {
    const flat = wooded({ borderSides: { west: 'forest' } }, () => 0);
    // The other three edges dug: the plain outside, which every side settles to, lies lower.
    const dug = wooded({ borderSides: { west: 'forest' } }, (c, r) => (c > 4 && (c > 76 || r < 4 || r > 76) ? -600 : 0));
    const maker = open();
    const before = await maker.show(flat);
    const after = await maker.show(dug);
    expect(after.length).toBeGreaterThan(200);
    expect(after).not.toEqual(before);
    expect(after).toEqual(await open().show(dug));
    // Nothing changed: nothing made again.
    expect(await maker.show(dug)).toEqual([]);
  });

  it('keeps to the line where no land is drawn outside', async () => {
    const trees = await open().show(wooded({ border: 'forest', ground: 'none' } as Partial<Backdrop>, () => 0));
    expect(new Set(trees.map((c) => c.y.toFixed(2)))).toEqual(new Set(['-0.05', '-0.15', '-0.30']));
  });
});

// The far forest is planted in a ring all round the map. Past a shoreline side that ring lies in the sea, and its trees
// stood in the open water (Norman Shores).
describe('the far forest', () => {
  const far = (models: boolean, borderSides: Backdrop['borderSides']) => {
    const { s } = open();
    const styler = { groundMaterial: () => new StandardMaterial('g', s), groundScale: () => 8, surfaceMaterial: () => new StandardMaterial('m', s) } as unknown as MapStyler;
    let trees: [number, number][] = [];
    vi.spyOn(EnvScatter.prototype, 'set').mockImplementation(function (copies) {
      trees = copies.map((c) => [c.x, c.z]);
      return Promise.resolve();
    });
    const doc = wooded({ border: 'fence', borderSides }, () => 0);
    new BackdropVisuals(s, styler, models ? ({} as ModelLibrary) : undefined).build(doc, buildMapGeometry(doc));
    if (models) return { s, trees };
    const m = s.getMeshByName('backdrop_trees') as Mesh;
    return { s, trees: m.thinInstanceGetWorldMatrices().map((w) => [w.m[12]!, w.m[14]!] as [number, number]) };
  };

  it.each([true, false])('leaves the sea past a shore open, and stands as it stood elsewhere (in play: %s)', (models) => {
    // (Cliffs: like a shore, they leave out the belt close by, so the same throws of the dice come to the far trees.)
    const before = far(models, { south: 'cliffs' }).trees;
    const { s, trees } = far(models, { south: 'water' });
    const ground = drawnGround(s);
    const sea = (x: number, z: number) => z < -80 && ground(x, z) < -1.1;
    expect(before.filter(([x, z]) => sea(x, z)).length).toBeGreaterThan(300);
    expect(trees.filter(([x, z]) => sea(x, z))).toEqual([]);
    expect(trees).toEqual(before.filter(([x, z]) => !sea(x, z)));
  });
});
