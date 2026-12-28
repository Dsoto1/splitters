import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { buildMapGeometry, loadMap, type MapDocument } from '@tiletrigger/shared';
import type { EnvModel } from '../src/environment/envModels.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import type { ModelLibrary } from '../src/content/models.ts';
import { isStaticCaster } from '../src/game/shadowCache.ts';
import { ALL_CASCADES, FAR_CASCADES, NEAR_CASCADES } from '../src/game/shadowCasters.ts';

// FOREST-SHADOWS: the forest round a map cast its shadows with the batches it is drawn in, which change as the camera
// walks (a tree goes from one level of detail to the next), so the static shadow cache refused them and every one was
// drawn into every cascade every frame. On High the first view's map, which has the cache, takes light batches that never
// change; a second player's map, which has none, takes the drawn ones as before. A stand-in for the trees' files: four levels, the last a crossed card.
vi.mock('../src/environment/envModels.ts', async (real) => ({
  ...(await real<typeof import('../src/environment/envModels.ts')>()),
  loadEnvModel: async (): Promise<EnvModel> => ({
    levels: [0, 30, 70, 140].map((distance, i) => ({ distance, crossed: i === 3, parts: [{ material: 'env.bark', data: CreateBoxVertexData({ size: 1 }), wind: null, sideOrientation: 0, texture: null }] })),
    triangles: [12, 12, 12, 12],
    dispose: () => {},
  }),
}));
const { BorderVisuals } = await import('../src/borderVisuals.ts');
const { BackdropVisuals } = await import('../src/backdrop.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

const read = (key: string) => loadMap(JSON.parse(readFileSync(new URL(`../../../maps/${key}.json`, import.meta.url), 'utf8')));
const town = read('market_town');
const campus = read('st_johns');

/** Where a batch's copies stand, summed up (its buffer: thinInstanceGetWorldMatrices keeps what it read first). */
const places = (m: Mesh): string => {
  const d = (m as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData;
  let sum = 0;
  for (let i = 0; i < m.thinInstanceCount; i++) sum += d[i * 16 + 12]! + 3 * d[i * 16 + 14]!;
  return sum.toFixed(2);
};

async function forest(options?: { shadowSets?: boolean | 'first' }) {
  if (!town.ok) throw new Error('market_town did not load');
  const map: MapDocument = town.map;
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const camera = new FreeCamera('eye', new Vector3(0, 1.7, 0), scene);
  scene.activeCamera = camera;
  const border = new BorderVisuals(scene, {} as MapStyler, {} as ModelLibrary, options);
  border.update(map, buildMapGeometry(map));
  await border.ready;
  return { ...seen(scene, camera), border };
}

/** The scenery past the border of a map without a forest border, its trees alone. */
async function belt(options?: { shadowSets?: boolean | 'first' }) {
  if (!campus.ok) throw new Error('st_johns did not load');
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const camera = new FreeCamera('eye', new Vector3(0, 1.7, 0), scene);
  scene.activeCamera = camera;
  const styler = { groundMaterial: () => new StandardMaterial('g', scene), groundScale: () => 8, surfaceMaterial: () => new StandardMaterial('m', scene) } as unknown as MapStyler;
  const backdrop = new BackdropVisuals(scene, styler, {} as ModelLibrary, undefined, options);
  Object.assign(backdrop, { placeProps: () => {}, mergeBlocks: () => {} });
  backdrop.build(campus.map, buildMapGeometry(campus.map));
  await backdrop.scattered;
  return { ...seen(scene, camera), backdrop };
}

function seen(scene: Scene, camera: FreeCamera) {
  const trees = () => scene.meshes.filter((m) => /^env(shadow)?_/.test(m.name) && !(m.metadata as { envTemplate?: boolean } | null)?.envTemplate) as Mesh[];
  /** The meshes that cast, and all that says where their copies stand. */
  const casters = () => trees().filter((m) => m.isEnabled() && !(m.metadata as { castsNoShadow?: boolean } | null)?.castsNoShadow);
  const walk = (x: number, z: number) => {
    camera.position.set(x, 1.7, z);
    camera.computeWorldMatrix();
    scene.onBeforeRenderObservable.notifyObservers(scene);
  };
  type View = 'first' | 'further';
  /** The casters one view's map takes (shadowCasters.ts byView). */
  const of = (view: View) => casters().filter((m) => ((m.metadata as { shadowView?: View } | null)?.shadowView ?? view) === view);
  const state = (view: View) => of(view).map((m) => `${m.name} ${m.thinInstanceCount} ${places(m)}`).sort();
  /** The same without the squares they are drawn by (with static sets a kind may be drawn whole: lightSquares.ts): each kind's copies at each level, and where. */
  const cast = (view: View) => {
    const sums = new Map<string, [number, number]>();
    for (const m of of(view)) {
      const kind = m.name.replace(/_[^_]+$/, '');
      const [n, at] = sums.get(kind) ?? [0, 0];
      sums.set(kind, [n + m.thinInstanceCount, at + Number(places(m))]);
    }
    return [...sums].map(([k, [n, at]]) => `${k} ${n} ${at.toFixed(0)}`).sort();
  };
  return { trees, of, walk, state, cast, scene };
}

describe("the shadows of a map's forest border", () => {
  const cross = (f: Awaited<ReturnType<typeof forest>>) => {
    for (let i = 1; i <= 20; i++) f.walk(-45 + i * 4.5, -70 + i * 6);
  };

  it("in the first view's map stay in the still-shadow cache while the camera walks across the map", async () => {
    const f = await forest({ shadowSets: 'first' });
    f.walk(-45, -70);
    const before = f.state('first');
    expect(before.length).toBeGreaterThan(0);
    cross(f);
    expect(f.state('first')).toEqual(before);
    for (const m of f.of('first')) {
      expect(isStaticCaster(m), m.name).toBe(true);
      expect(m.layerMask, m.name).toBe(0);
    }
  });

  it("the front row, whose crowns hang over the map's edge, casts its full shape near by; every tree behind it its lightest one", async () => {
    const f = await forest({ shadowSets: 'first' });
    f.walk(0, 0);
    // How many copies cast from which level into which cascades, one part of each batch counted.
    const sum = (level: string, mask: number) => f.of('first').filter((m) => m.name.includes(`_${level}_p0_`) && (m.metadata as { shadowLayers: number }).shadowLayers === mask).reduce((n, m) => n + m.thinInstanceCount, 0);
    const near = sum('l0f', NEAR_CASCADES);
    expect(near).toBeGreaterThan(100);
    expect(sum('l2f', FAR_CASCADES)).toBe(near);
    expect(sum('l2', ALL_CASCADES)).toBeGreaterThan(5 * near);
    // Nothing else but the undergrowth, near by only, as the map's own.
    expect(near * 2 + sum('l2', ALL_CASCADES) + sum('l0', NEAR_CASCADES)).toBe(f.of('first').filter((m) => m.name.includes('_p0_')).reduce((n, m) => n + m.thinInstanceCount, 0));
  });

  it("in a second player's map are the drawn trees', as they were for every view", async () => {
    const [f, was] = [await forest({ shadowSets: 'first' }), await forest()];
    for (const x of [f, was]) x.walk(-45, -70);
    expect(f.state('further').length).toBeGreaterThan(0);
    expect(f.cast('further')).toEqual(was.cast('further'));
    for (const x of [f, was]) cross(x);
    expect(f.cast('further')).toEqual(was.cast('further'));
    expect(f.of('further').some((m) => isStaticCaster(m))).toBe(false);
  });

  it('go with the border', async () => {
    const f = await forest({ shadowSets: 'first' });
    f.walk(0, 0);
    expect(f.trees().length).toBeGreaterThan(0);
    f.border.dispose();
    expect(f.trees().filter((m) => !m.isDisposed())).toHaveLength(0);
  });
});

describe('the shadows of the trees past the border (the belt)', () => {
  const cross = (f: Awaited<ReturnType<typeof belt>>) => {
    for (let i = 1; i <= 20; i++) f.walk(-200 + i * 20, -100 + i * 10);
  };

  it("in the first view's map stay in the still-shadow cache while the camera walks from one edge to the other", async () => {
    const f = await belt({ shadowSets: 'first' });
    f.walk(-200, -100);
    const before = f.state('first');
    expect(before.length).toBeGreaterThan(0);
    cross(f);
    expect(f.state('first')).toEqual(before);
    expect(f.of('first').filter((m) => !isStaticCaster(m)).map((m) => m.name)).toEqual([]);
  });

  it("are every tree's, once, and no more meshes than the trees are drawn in from close by", async () => {
    const f = await belt({ shadowSets: 'first' });
    f.walk(-200, -100);
    const count = (meshes: Mesh[]) => meshes.filter((m) => m.name.includes('_p0_')).reduce((n, m) => n + m.thinInstanceCount, 0);
    const drawn = f.trees().filter((m) => m.isEnabled() && !m.name.startsWith('envshadow'));
    expect(count(f.of('first'))).toBeGreaterThan(200);
    expect(count(f.of('first'))).toBeLessThanOrEqual(count(drawn));
    expect(f.of('first').length).toBeLessThan(150);
  });

  it("in a second player's map are the drawn trees', as they were for every view", async () => {
    const [f, was] = [await belt({ shadowSets: 'first' }), await belt()];
    for (const x of [f, was]) x.walk(-200, -100);
    expect(was.state('first').length).toBeGreaterThan(0);
    expect(f.cast('further')).toEqual(was.cast('further'));
    for (const x of [f, was]) cross(x);
    expect(f.cast('further')).toEqual(was.cast('further'));
  });
});
