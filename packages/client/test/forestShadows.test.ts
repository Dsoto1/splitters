import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { buildMapGeometry, loadMap, type MapDocument } from '@tiletrigger/shared';
import type { EnvModel } from '../src/environment/envModels.ts';
import type { MapStyler } from '../src/mapMeshes.ts';
import type { ModelLibrary } from '../src/content/models.ts';
import { isStaticCaster } from '../src/game/shadowCache.ts';
import { ALL_CASCADES, FAR_CASCADES, NEAR_CASCADES, rowCasts } from '../src/game/shadowCasters.ts';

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

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

const town = loadMap(JSON.parse(readFileSync(new URL('../../../maps/market_town.json', import.meta.url), 'utf8')));

/** Where a batch's copies stand, summed up (its buffer: thinInstanceGetWorldMatrices keeps what it read first). */
const places = (m: Mesh): string => {
  const d = (m as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData;
  let sum = 0;
  for (let i = 0; i < m.thinInstanceCount; i++) sum += d[i * 16 + 12]! + 3 * d[i * 16 + 14]!;
  return sum.toFixed(2);
};

async function forest(options?: { shadowSets?: boolean | 'first' | 'every' }) {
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
  return { trees, of, walk, state, border, scene };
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
    expect(f.state('further')).toEqual(was.state('further'));
    for (const x of [f, was]) cross(x);
    expect(f.state('further')).toEqual(was.state('further'));
    expect(f.of('further').some((m) => isStaticCaster(m))).toBe(false);
  });

  it("with `seatborder` a second player's map takes the first view's batches, which never change, and the first view's map what it took", async () => {
    const [f, was] = [await forest({ shadowSets: 'every' }), await forest({ shadowSets: 'first' })];
    for (const x of [f, was]) x.walk(-45, -70);
    expect(f.state('first')).toEqual(was.state('first'));
    const before = f.state('further');
    const copies = (view: 'first' | 'further', level: string, mask: number) => f.of(view).filter((m) => m.name.includes(`_${level}_p0_`) && (m.metadata as { shadowLayers?: number }).shadowLayers === mask).reduce((n, m) => n + m.thinInstanceCount, 0);
    expect(copies('further', 'l2f', FAR_CASCADES)).toBe(copies('first', 'l2f', FAR_CASCADES));
    expect(copies('further', 'l2', ALL_CASCADES)).toBe(copies('first', 'l2', ALL_CASCADES));
    expect(copies('further', 'l2', ALL_CASCADES)).toBeGreaterThan(500);
    // The undergrowth: the front row's alone.
    expect(copies('further', 'l0', NEAR_CASCADES)).toBe(0);
    for (const m of f.of('further')) expect(isStaticCaster(m), m.name).toBe(true);
    // What stands behind the front row says so, and nothing else does.
    for (const m of f.of('further')) expect(!!(m.metadata as { behindRow?: boolean }).behindRow, m.name).toBe(/_l2_/.test(m.name));
    cross(f);
    expect(f.state('further')).toEqual(before);
  });

  it('the trees behind the front row cast into a further view only far off while the sun is high, and everywhere when it is low', () => {
    const high = -Math.sin((35 * Math.PI) / 180);
    const low = -Math.sin((20 * Math.PI) / 180);
    const behind = { behindRow: true };
    expect([0, 1, 2].map((l) => rowCasts(behind, l, high))).toEqual([false, false, true]);
    expect([0, 1, 2].map((l) => rowCasts(behind, l, low))).toEqual([true, true, true]);
    for (const m of [null, { shadowLayers: 3 }]) expect([0, 1, 2].map((l) => rowCasts(m, l, high))).toEqual([true, true, true]);
  });

  it('go with the border', async () => {
    const f = await forest({ shadowSets: 'first' });
    f.walk(0, 0);
    expect(f.trees().length).toBeGreaterThan(0);
    f.border.dispose();
    expect(f.trees().filter((m) => !m.isDisposed())).toHaveLength(0);
  });
});
