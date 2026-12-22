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

// FOREST-SHADOWS: the forest round a map cast its shadows with the batches it is drawn in, which change as the camera
// walks (a tree goes from one level of detail to the next), so the static shadow cache refused them and every one was
// drawn into every cascade every frame. A stand-in for the trees' files: four levels, the last a crossed card.
vi.mock('../src/environment/envModels.ts', async (real) => ({
  ...(await real<typeof import('../src/environment/envModels.ts')>()),
  loadEnvModel: async (): Promise<EnvModel> => ({
    levels: [0, 30, 70, 140].map((distance, i) => ({ distance, crossed: i === 3, parts: [{ material: 'env.bark', data: CreateBoxVertexData({ size: 1 }), wind: null, sideOrientation: 0, texture: null }] })),
    triangles: [12, 12, 12, 12],
  }),
}));
const { BorderVisuals } = await import('../src/borderVisuals.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

const town = loadMap(JSON.parse(readFileSync(new URL('../../../maps/market_town.json', import.meta.url), 'utf8')));

async function forest(options?: { shadowSets?: boolean | 'light' }) {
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
  const state = () => casters().map((m) => `${m.name} ${m.thinInstanceCount} ${m.thinInstanceGetWorldMatrices().reduce((n, w) => n + w.m[12]! + 3 * w.m[14]!, 0).toFixed(2)}`).sort();
  return { trees, casters, walk, state, border, scene };
}

describe("the shadows of a map's forest border", () => {
  it('stay in the still-shadow cache while the camera walks from one side of the map to the other', async () => {
    const f = await forest({ shadowSets: 'light' });
    f.walk(-45, -70);
    const before = f.state();
    expect(before.length).toBeGreaterThan(0);
    for (const m of f.casters()) expect(isStaticCaster(m), m.name).toBe(true);
    for (let i = 1; i <= 20; i++) f.walk(-45 + i * 4.5, -70 + i * 6);
    expect(f.state()).toEqual(before);
    for (const m of f.casters()) expect(isStaticCaster(m), m.name).toBe(true);
  });

  it('without the sets (MapMaker, Low) the batches drawn cast, and change with the walk, as before', async () => {
    const f = await forest();
    f.walk(-45, -70);
    const before = f.state();
    expect(before.length).toBeGreaterThan(0);
    expect(f.casters().some((m) => isStaticCaster(m))).toBe(false);
    for (let i = 1; i <= 20; i++) f.walk(-45 + i * 4.5, -70 + i * 6);
    expect(f.state()).not.toEqual(before);
  });

  it('go with the border', async () => {
    const f = await forest({ shadowSets: 'light' });
    f.walk(0, 0);
    expect(f.trees().length).toBeGreaterThan(0);
    f.border.dispose();
    expect(f.trees().filter((m) => !m.isDisposed())).toHaveLength(0);
  });
});
