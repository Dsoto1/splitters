import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { buildMapGeometry, newTerrain, type MapDocument, type TerrainData } from '@tiletrigger/shared';
import { BorderVisuals } from '../src/borderVisuals.ts';
import { EnvScatter } from '../src/environment/envScatter.ts';
import { watchCloudShadows } from '../src/game/cloudShadows.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import type { ModelLibrary } from '../src/content/models.ts';
import { makeMap } from '../../shared/test/helpers.ts';

// MapMaker: the border outside (cliffs, forest, a fence, a shore …) stands on the map's edge, so it is drawn again when
// the edge is sculpted. It used to stay where it was until the map was opened again.

const engines: NullEngine[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

/** Some of the city kit's pieces a skyline's front row is made of. */
const FRONTS = ['Cornice_Brick_Center','Cornice_Metal_Center','Cornice_Trim_Center'];

type Style = 'cliffs' | 'skyline' | 'forest' | 'fence' | 'water' | 'coast' | 'brick_wall';

/** A flat map 160 m across, `style` on its west side; with `bounds`, the line lies 20 m inside the ground. */
function flat(style: Style, bounds = false): MapDocument {
  const m = makeMap([{ id: 'tile_1', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
  m.terrain = { ...newTerrain(160, 2, [0, 0], 'grass'), boundary: true };
  // (One low point in the middle, so the lowest ground stays the same whatever the edge does.)
  m.terrain.heights[40 * m.terrain.cols + 40] = -200;
  if (bounds) m.bounds = { min: [-60, -60], max: [60, 60] } as MapDocument['bounds'];
  m.backdrop = { sky: 'plain', scenery: 'none', ground: 'grass', haze: 0, border: 'none', borderSides: { west: style } };
  return m;
}

function edited(doc: MapDocument, change: (t: TerrainData) => void): MapDocument {
  const terrain = structuredClone(doc.terrain!);
  change(terrain);
  return { ...doc, terrain };
}

/** Six points in the middle of a column raised by 4 m. */
const raise = (col: (t: TerrainData) => number) => (t: TerrainData) => {
  for (let r = 38; r < 44; r++) t.heights[r * t.cols + col(t)] = 400;
};
const west = raise(() => 0);
const east = raise((t) => t.cols - 1);
const middle = raise(() => 50);

/** `trees`: with a model library, so a forest's near rows are trees that load; called once they are asked for. */
async function open(doc: MapDocument, trees?: () => void, models: (s: Scene) => ModelLibrary = () => ({}) as ModelLibrary) {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const border = new BorderVisuals(s, { groundMaterial: () => new StandardMaterial('g', s), groundScale: () => 8, surfaceMaterial: () => new StandardMaterial('m', s) } as unknown as MapStyler, trees && models(s));
  const show = async (d: MapDocument) => {
    border.update(d, buildMapGeometry(d));
    await border.ready;
  };
  const first = show(doc);
  trees?.();
  await first;
  /** Where everything drawn is: every point of every mesh, and every copy's place. */
  const places = () => s.meshes.map((m) => [m.name, m.position.asArray(), [...(m.getVerticesData('position') ?? [])], [...((m as unknown as { thinInstanceGetWorldMatrices?: () => { m: ArrayLike<number> }[] }).thinInstanceGetWorldMatrices?.() ?? [])].map((x) => Array.from(x.m))]);
  return { s, border, show, places, meshes: () => [...s.meshes] };
}

describe("sculpting a map's edge in MapMaker", () => {
  it.each<Style>(['cliffs', 'skyline', 'forest', 'fence', 'water', 'coast'])('the %s outside follow the edge, and go back with an undo', async (style) => {
    const doc = flat(style);
    const { show, places } = await open(doc);
    const before = places();
    expect(before.length).toBeGreaterThan(0);
    const up = edited(doc, west);
    await show(up);
    const after = places();
    expect(after).not.toEqual(before);
    // Just what opening the map afresh draws, and nothing left over.
    expect(after).toEqual((await open(up)).places());
    await show(doc);
    expect(places()).toEqual(before);
  });

  it('follow it too where the line lies inside the ground', async () => {
    const doc = flat('forest', true);
    const { show, places } = await open(doc);
    const before = places();
    // (From the line to 8 m past it: the front trees stand there.)
    await show(edited(doc, (t) => {
      for (let past = 0; past <= 8; past += t.spacing) raise(() => Math.round((-60 - past - t.origin[0]) / t.spacing))(t);
    }));
    expect(places()).not.toEqual(before);
  });

  it.each(['west', 'east', 'south', 'north'] as const)('follow it too where the line lies past the end of the ground, on the %s', async (side) => {
    const doc = flat('cliffs');
    doc.bounds = { min: [-90, -90], max: [90, 90] } as MapDocument['bounds'];
    doc.backdrop = { ...doc.backdrop!, borderSides: { [side]: 'cliffs' } };
    const { show, places } = await open(doc);
    const before = places();
    // (The land out there stands on the ground's outermost row: borderGround.)
    const up = edited(doc, (t) => {
      const at = { west: (i: number) => i * t.cols, east: (i: number) => (i + 1) * t.cols - 1, south: (i: number) => i, north: (i: number) => (t.rows - 1) * t.cols + i }[side];
      for (let i = 38; i < 44; i++) t.heights[at(i)] = 400;
    });
    await show(up);
    expect(places()).not.toEqual(before);
    expect(places()).toEqual((await open(up)).places());
  });

  /** The map with a body of water from its west side inwards, its top at `top` m and `long` m along the side. */
  const sea = (doc: MapDocument, top: number, long: number, x = -70, liquid = 'water'): MapDocument =>
    ({ ...doc, entities: [...doc.entities, { id: 'water_1', kind: 'water', liquid, position: [x, top - 3, 0], size: [20, 3, long] }] }) as unknown as MapDocument;

  it.each<Style>(['water', 'coast'])("the %s outside keep to the map's own sea as it is raised, moved away and brought back", async (style) => {
    const doc = flat(style);
    const { show, places } = await open(sea(doc, -0.5, 160));
    const before = places();
    const up = sea(doc, -0.2, 160);
    await show(up);
    expect(places()).not.toEqual(before);
    expect(places()).toEqual((await open(up)).places());
    // (Off the line: the sea past it is the border's own again.)
    const away = sea(doc, -0.2, 160, 20);
    await show(away);
    expect(places()).toEqual((await open(away)).places());
    await show(sea(doc, -0.5, 160));
    expect(places()).toEqual(before);
  });

  it.each<Style>(['water', 'coast'])("the %s outside is drawn anew as the map's own sea gets another colour, not for the same one", async (style) => {
    const doc = sea(flat(style), -0.5, 160);
    const { show, meshes } = await open(doc);
    const first = meshes();
    await show({ ...doc });
    expect(meshes()).toEqual(first);
    await show({ ...doc, entities: doc.entities.map((e) => (e.kind === 'water' ? { ...e, tint: '#3e6a5c' } : e)) });
    const after = meshes();
    expect(after.length).toBe(first.length);
    expect(after.some((m) => first.includes(m))).toBe(false);
  });

  it("keep the forest's trees standing until the new ones do", async () => {
    // (The band and the far cones are drawn at once; the near trees load. Here they load when the test says so.)
    type Trees = { up: () => void; gone: boolean };
    const all: Trees[] = [];
    const of = new Map<EnvScatter, Trees>();
    vi.spyOn(EnvScatter.prototype, 'set').mockImplementation(function (this: EnvScatter) {
      return new Promise<void>((up) => {
        const t = { up, gone: false };
        all.push(t);
        of.set(this, t);
      });
    });
    vi.spyOn(EnvScatter.prototype, 'dispose').mockImplementation(function (this: EnvScatter) {
      of.get(this)!.gone = true;
    });
    const doc = flat('forest');
    const { border, show } = await open(doc, () => all[0]!.up());
    const gone = () => all.map((t) => t.gone);
    const draw = (d: MapDocument) => border.update(d, buildMapGeometry(d));
    const up = edited(doc, west);
    draw(up);
    expect(gone()).toEqual([false, false]);
    // Sculpted twice more before those are up: still never bare, and the unfinished ones don't pile up.
    draw(edited(up, raise(() => 1)));
    expect(gone()).toEqual([false, true, false]);
    draw(doc);
    expect(gone()).toEqual([false, true, true, false]);
    all[1]!.up();
    all[2]!.up();
    await new Promise((r) => setTimeout(r));
    expect(gone()).toEqual([false, true, true, false]);
    all[3]!.up();
    await border.ready;
    expect(gone()).toEqual([true, true, true, false]);
    // Another map, or no forest any more: nothing to wait for.
    draw({ ...up, metadata: { ...doc.metadata, id: 'another' } });
    expect(gone()).toEqual([true, true, true, true, false]);
    all[4]!.up();
    await border.ready;
    await show({ ...flat('cliffs'), metadata: { ...doc.metadata, id: 'another' } });
    expect(gone().every(Boolean)).toBe(true);
    // Closed while old and new both stand.
    draw(doc);
    all[5]!.up();
    await border.ready;
    draw(up);
    expect(gone().slice(5)).toEqual([false, false]);
    border.dispose();
    expect(gone().every(Boolean)).toBe(true);
  });

  it("keep the forest's old trees while none of the new ones can be fetched", async () => {
    const all: EnvScatter[] = [];
    const gone = new Set<EnvScatter>();
    vi.spyOn(EnvScatter.prototype, 'set').mockImplementation(async function (this: EnvScatter) {
      all.push(this);
    });
    vi.spyOn(EnvScatter.prototype, 'dispose').mockImplementation(function (this: EnvScatter) {
      gone.add(this);
    });
    const refused = vi.spyOn(EnvScatter.prototype, 'bare', 'get');
    const doc = flat('forest');
    const { show } = await open(doc, () => {});
    const up = edited(doc, west);
    refused.mockReturnValue(true);
    await show(up);
    await show(edited(up, raise(() => 1)));
    expect(all.map((t) => gone.has(t))).toEqual([false, true, false]);
    // Fetched again: the new ones stand, and only they.
    refused.mockReturnValue(false);
    await show(doc);
    expect(all.map((t) => gone.has(t))).toEqual([true, true, true, false]);
  });

  it.each<Style>(['skyline', 'brick_wall'])("keep the %s's models standing until the new ones do", async (style) => {
    // (House fronts and wall panels come from model files, placed a moment after the rest: when the test says so.)
    const placing: (() => void)[] = [];
    const library = (s: Scene) =>
      ({
        load: () =>
          new Promise((there) =>
            placing.push(() =>
              there({
                instantiateModelsToScene: (named: (n: string) => string) => {
                  const root = new TransformNode('root', s);
                  for (const piece of style === 'brick_wall' ? ['panel'] : FRONTS) CreateBox(named(piece), {}, s).parent = root;
                  return { rootNodes: [root] };
                },
              }),
            ),
          ),
      }) as unknown as ModelLibrary;
    const there = async () => {
      for (const p of placing.splice(0)) p();
      await new Promise((r) => setTimeout(r));
    };
    const doc = flat(style);
    const { border, s } = await open(doc, () => placing.splice(0).forEach((p) => p()), library);
    const models = () => s.meshes.filter((m) => /^border_(wall|facade)_/.test(m.name));
    const draw = (d: MapDocument) => border.update(d, buildMapGeometry(d));
    const first = models();
    expect(first.length).toBeGreaterThan(0);
    const up = edited(doc, west);
    draw(up);
    expect(models()).toEqual(first);
    // Again before those are placed: the first still stand, and an overtaken build places nothing.
    const late = placing.splice(0);
    draw(edited(up, raise(() => 1)));
    late.forEach((p) => p());
    await new Promise((r) => setTimeout(r));
    expect(models()).toEqual(first);
    // The new ones placed: only they stand.
    await there();
    expect(models().length).toBe(first.length);
    expect(models().some((m) => first.includes(m))).toBe(false);
    // Another kind of border, another map, or none: they go at once.
    draw(up);
    draw({ ...flat('cliffs') });
    expect(models()).toEqual([]);
    draw(up);
    await there();
    draw({ ...doc, metadata: { ...doc.metadata, id: 'another' } });
    expect(models()).toEqual([]);
    await there();
    draw({ ...up, metadata: { ...doc.metadata, id: 'another' } });
    expect(models().length).toBeGreaterThan(0);
    border.dispose();
    expect(models()).toEqual([]);
    await there();
    expect(models()).toEqual([]);
  });

  it('are left alone when water moves that no shore stands on', async () => {
    for (const [style, from, to] of [
      ['cliffs', sea(flat('cliffs'), -0.5, 160), sea(flat('cliffs'), -0.2, 160)],
      ['water', sea(flat('water'), -0.5, 40, 20), sea(flat('water'), -0.2, 40, 24)],
      ['coast', sea(flat('coast'), -0.5, 40, -70, 'lava'), sea(flat('coast'), -0.2, 40, -70, 'lava')],
    ] as const) {
      const { show, meshes } = await open(from);
      const was = meshes();
      await show(to);
      const now = meshes();
      expect(now.length === was.length && now.every((m, i) => m === was[i]), style).toBe(true);
    }
  });

  it('are left alone, the very same meshes, when the edit was anywhere else', async () => {
    const doc = flat('cliffs');
    const { show, meshes } = await open(doc);
    const was = meshes();
    await show(edited(doc, middle));
    // (A side without a border has nothing standing on it.)
    await show(edited(doc, east));
    await show({ ...doc, terrain: structuredClone(doc.terrain) });
    const now = meshes();
    expect(now.length).toBe(was.length);
    expect(now.every((m, i) => m === was[i])).toBe(true);
  });
});

describe("the border drawn anew has the clouds' shade in its first picture", () => {
  // Babylon tells of a new material a task later (Scene.addMaterial), when that picture is drawn already: for that one
  // picture the border stood in full light (game/cloudShadows.ts, cloudReady).
  it.each<Style>(['cliffs', 'skyline', 'forest', 'fence', 'water', 'coast'])('%s', async (style) => {
    const doc = flat(style);
    const { s, border } = await open(doc);
    watchCloudShadows(s);
    const before = new Set(s.meshes);
    const up = edited(doc, west);
    border.update(up, buildMapGeometry(up));
    const lit = s.meshes.flatMap((m) => (!before.has(m) && m.material instanceof StandardMaterial && m.material.name.startsWith('border_') && !m.material.disableLighting ? [m.material] : []));
    expect(lit.length).toBeGreaterThan(0);
    expect(lit.filter((m) => !m.pluginManager?.getPlugin('CloudShadow')).map((m) => m.name)).toEqual([]);
  });
});
