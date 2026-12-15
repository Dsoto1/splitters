import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { getProp, type PropEntity } from '@tiletrigger/shared';

/**
 * A prop file that fails every try: one terminal result per prop, always observed (no unhandled rejections however many
 * copies share the file), the failure passed on to whoever waits (propLoaded), the file tried once (its own retries),
 * not again by a fallback; a later ask tries it afresh; a model that can't be merged is still copied whole.
 */

// Each file's load is the test's: `fail` files reject, others come in as one box (or, `empty`, as a model with nothing
// to merge). Retries happen at once.
const fail = new Set<string>();
const empty = new Set<string>();
let starts = 0;
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => ({
  ...((await orig()) as object),
  LoadAssetContainerAsync: async (url: string, scene: Scene) => {
    starts++;
    await Promise.resolve();
    const file = url.replace(/\?.*$/, '').replace(/^.*?\/(props\/)/, '$1');
    if (fail.has(file)) throw new Error(`404 ${file}`);
    const c = new AssetContainer(scene);
    if (empty.has(file)) {
      c.meshes.push(new Mesh('empty', scene));
    } else {
      const box = CreateBox('box', { size: 1 }, scene);
      c.meshes.push(box);
    }
    for (const m of c.meshes) scene.removeMesh(m);
    return c;
  },
}));
vi.mock('../src/content/retryLoad.ts', async (orig) => {
  const real = (await orig()) as typeof import('../src/content/retryLoad.ts');
  return { ...real, retrying: <T>(start: () => Promise<T>, alive: () => boolean) => real.retrying(start, alive, [0, 0], async () => {}) };
});
const { ModelLibrary } = await import('../src/content/models.ts');
const { createPropNode, propLoaded } = await import('../src/game/propVisuals.ts');
const { PropBatches } = await import('../src/game/propBatches.ts');

const MODEL = 'prop.crate_large';
const FILE = getProp(MODEL)!.file;

let unhandled = 0;
const onUnhandled = () => unhandled++;
beforeAll(() => {
  process.on('unhandledRejection', onUnhandled);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterAll(() => {
  process.off('unhandledRejection', onUnhandled);
});
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
  fail.clear();
  empty.clear();
});

function setup() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const models = new ModelLibrary(scene);
  let n = 0;
  const prop = (instanced: boolean, batches: InstanceType<typeof PropBatches> | null = null) =>
    createPropNode(scene, models, { id: `p${n}`, kind: 'prop', position: [n * 3, 0, 0], model: MODEL, yaw: 0, scale: 1, solid: true } as unknown as PropEntity, `prop${n++}`, true, instanced, null, batches);
  return { scene, models, prop };
}

/** Long enough for every load, retry and the process's unhandled-rejection check to have run. */
const settle = async (done: () => boolean) => {
  // Without waiting on the props themselves (that would observe what nobody else does).
  for (let i = 0; i < 500 && !done(); i++) await new Promise((r) => setTimeout(r, 1));
  for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0));
};
const failedOnce = (models: { loadStats: { failed: string[] } }) => () => models.loadStats.failed.length > 0;
const drawn = (root: TransformNode) => () => root.getChildMeshes().length > 0 || root.getChildTransformNodes().length > 0;

const outcome = (p: Promise<void>) =>
  p.then(
    () => 'in',
    (e: unknown) => (e as Error).message,
  );

describe('a prop whose file fails every try', () => {
  it('eight direct copies of one failed file: no unhandled rejections, each waiter told why, the file tried once', async () => {
    const { models, prop } = setup();
    fail.add(FILE);
    unhandled = 0;
    starts = 0;
    const roots = Array.from({ length: 8 }, () => prop(false));
    await settle(failedOnce(models));
    // (Before: 16 unhandled rejections, two a copy.)
    expect(unhandled).toBe(0);
    expect(await Promise.all(roots.map((r) => outcome(propLoaded(r))))).toEqual(Array(8).fill(`404 ${FILE}`));
    expect(starts).toBe(3);
    expect(models.loadStats.failed).toEqual([FILE]);
  });

  it('a static copy (no batch): the file is tried once, not again by the unmerged fallback; a later ask tries afresh', async () => {
    const { models, prop } = setup();
    fail.add(FILE);
    unhandled = 0;
    starts = 0;
    const root = prop(true);
    await settle(failedOnce(models));
    expect(unhandled).toBe(0);
    expect(await outcome(propLoaded(root))).toBe(`404 ${FILE}`);
    // (Before: 6 starts, the failed merge taken for "can't merge" and the file loaded again unmerged; failed twice.)
    expect(starts).toBe(3);
    expect(models.loadStats.failed).toEqual([FILE]);
    // The connection is back: the next copy loads it.
    fail.clear();
    const later = prop(true);
    await settle(drawn(later));
    expect(await outcome(propLoaded(later))).toBe('in');
    expect(later.getChildMeshes().length).toBeGreaterThan(0);
    expect(starts).toBe(4);
  });

  it("a batched copy: the batch passes the failure on instead of turning it into a copy of its own", async () => {
    const { scene, models, prop } = setup();
    const batches = new PropBatches(scene, (path) => models.staticSources(path), 0, false, false, false, false);
    fail.add(FILE);
    unhandled = 0;
    starts = 0;
    const roots = [prop(true, batches), prop(true, batches)];
    await settle(failedOnce(models));
    expect(unhandled).toBe(0);
    expect(await Promise.all(roots.map((r) => outcome(propLoaded(r))))).toEqual([`404 ${FILE}`, `404 ${FILE}`]);
    expect(starts).toBe(3);
    // Back: a later copy is batched (or copied) once its file comes in.
    fail.clear();
    const later = prop(true, batches);
    await settle(() => false);
    expect(await outcome(propLoaded(later))).toBe('in');
    expect(starts).toBe(4);
  });

  it('a model that loads but cannot be merged is still copied whole (unsupported merge is not a failure)', async () => {
    const { models, prop } = setup();
    empty.add(FILE);
    unhandled = 0;
    starts = 0;
    const root = prop(true);
    await settle(drawn(root));
    expect(unhandled).toBe(0);
    expect(await outcome(propLoaded(root))).toBe('in');
    expect(await models.staticSources(FILE)).toBeNull();
    expect(root.getChildTransformNodes().length).toBeGreaterThan(0);
    expect(starts).toBe(1);
  });
});
