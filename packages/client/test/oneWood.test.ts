/**
 * One wood (environment/environmentVisuals.ts; docs/perf/2026-12-28-stj-frames): the forest round a map and the trees on the
 * land past it are drawn with the map's own, a draw a kind and level for all of them, instead of three. Each keeps its
 * own shadows and its own levels of detail, and goes alone.
 */
import { afterEach, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { PropEntity } from '@tiletrigger/shared';
import type { EnvModel } from '../src/environment/envModels.ts';

vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'tiletrigger.graphics' ? 'high' : null), setItem: () => {}, removeItem: () => {} });
let hold: Promise<void> | null = null;
vi.mock('../src/environment/envModels.ts', async (real) => ({
  ...(await real<typeof import('../src/environment/envModels.ts')>()),
  // A tree of four levels, the last a crossed card.
  loadEnvModel: async (): Promise<EnvModel> => {
    await hold;
    return {
      levels: [0, 30, 70, 140].map((distance, i) => ({ distance, crossed: i === 3, parts: [{ material: 'env.bark', data: CreateBoxVertexData({ size: 1 }), wind: null, sideOrientation: 0, texture: null }] })),
      triangles: [2500, 900, 250, 4],
      dispose: () => {},
    } as unknown as EnvModel;
  },
}));
const { EnvironmentVisuals, mostAtOnce } = await import('../src/environment/environmentVisuals.ts');
const { EnvScatter } = await import('../src/environment/envScatter.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  hold = null;
  for (const e of engines.splice(0)) e.dispose();
});

const MODEL = 'env.broadleaf.oak';
/** Rows of trees `step` apart over a ring from `r0` to `r1` metres out (square), as `[x, z]`. */
const ring = (r0: number, r1: number, step: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let x = -r1; x <= r1; x += step) for (let z = -r1; z <= r1; z += step) if (Math.max(Math.abs(x), Math.abs(z)) >= r0) out.push([x, z]);
  return out;
};
const OWN = ring(0, 60, 40);
const FOREST = ring(80, 120, 20);
const BELT = ring(160, 320, 40);

async function campus(shared: boolean) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const camera = new FreeCamera('eye', new Vector3(0, 1.7, 0), scene);
  scene.activeCamera = camera;
  const own = new EnvironmentVisuals(scene, 'high', { shadowSets: true });
  const wood = shared ? { wood: () => own } : {};
  const forest = new EnvScatter(scene, { sector: 160, prefix: 'border_tree', shadowSets: 'first', ...wood });
  const belt = new EnvScatter(scene, { sector: 200, prefix: 'backdrop_belt', shadowSets: 'first', shadowSquare: 200, ...wood });
  const copies = (at: [number, number][]) => at.map(([x, z]) => ({ model: MODEL, x, y: 0, z, yaw: 0, scale: 1, front: Math.max(Math.abs(x), Math.abs(z)) < 90 }));
  await own.setPlacements(OWN.map(([x, z], i) => ({ id: `t${i}`, kind: 'prop', model: MODEL, position: [x, 0, z], yaw: 0, scale: 1, solid: true }) as unknown as PropEntity), null);
  await forest.set(copies(FOREST));
  await belt.set(copies(BELT));
  const look = (x: number, z: number) => {
    camera.position.set(x, 1.7, z);
    camera.computeWorldMatrix();
    own.update(camera.position);
    scene.onBeforeRenderObservable.notifyObservers(scene);
  };
  const meshes = (what: RegExp) => scene.meshes.filter((m) => what.test(m.name) && !m.name.startsWith('env_tpl') && m.isEnabled() && m.isVisible) as Mesh[];
  /** Every copy drawn: its level and where it stands. */
  const drawn = () => meshes(/^env_/).flatMap((m) => {
    const d = (m as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData;
    return Array.from({ length: m.thinInstanceCount }, (_, i) => `${/_l\d/.exec(m.name)![0]} ${d[i * 16 + 12]} ${d[i * 16 + 14]}`);
  }).sort();
  const shadows = () => meshes(/^envshadow_/).map((m) => `${m.name} ${m.thinInstanceCount} ${JSON.stringify(m.metadata)}`).sort();
  return { scene, own, forest, belt, look, meshes, drawn, shadows };
}

it('the same trees at the same levels, in fewer draws, with the same static shadows', async () => {
  const [one, apart] = [await campus(true), await campus(false)];
  for (const [x, z] of [[0, 0], [50, -30], [-70, 65]] as const) {
    for (const c of [one, apart]) c.look(x, z);
    expect(one.drawn().length).toBe(OWN.length + FOREST.length + BELT.length);
    expect(one.drawn()).toEqual(apart.drawn());
    expect(one.meshes(/^env_/).length).toBeLessThan(apart.meshes(/^env_/).length);
  }
  expect(one.shadows()).toEqual(apart.shadows());
  expect(one.shadows().length).toBeGreaterThan(0);
  for (const k of ['forest', 'belt'] as const) expect(one[k].stats()!.perLevel).toEqual(apart[k].stats()!.perLevel);
  expect(one.own.stats().copies).toBe(OWN.length + FOREST.length + BELT.length);
});

it("the outside's cast into further views as they are drawn, stand-ins never", async () => {
  const c = await campus(true);
  c.look(0, 0);
  for (const m of c.meshes(/^env_/)) expect(m.metadata, m.name).toEqual(m.name.includes('_l3_') ? { castsNoShadow: true, takesNoShadow: true } : m.name.includes('_l0_') ? expect.anything() : { shadowView: 'further' });
  c.forest.dispose();
  c.belt.dispose();
  c.look(1, 1);
  expect(c.meshes(/^env_/).length).toBeGreaterThan(0);
  for (const m of c.meshes(/^env_/)) expect(m.metadata, m.name).toMatchObject({ castsNoShadow: true });
});

it('one goes, or is hidden, and the others stay', async () => {
  const c = await campus(true);
  c.look(0, 0);
  c.belt.setVisible(false);
  c.look(0, 0);
  expect(c.drawn().length).toBe(OWN.length + FOREST.length);
  const shadows = c.shadows().length;
  c.belt.setVisible(true);
  c.look(0, 0);
  expect(c.drawn().length).toBe(OWN.length + FOREST.length + BELT.length);
  expect(c.shadows().length).toBeGreaterThan(shadows);
  c.belt.dispose();
  c.look(0, 0);
  expect(c.drawn().length).toBe(OWN.length + FOREST.length);
  expect(c.shadows().length).toBe(shadows);
  expect(c.belt.stats()).toBeNull();
  c.own.dispose();
  c.forest.dispose();
  expect(c.meshes(/^env/).length).toBe(0);
});

it('taken away before its files are in, a forest brings nothing; the view gone, neither', async () => {
  const c = await campus(true);
  let go = () => {};
  hold = new Promise((r) => (go = r));
  const late = new EnvScatter(c.scene, { prefix: 'late', wood: () => c.own });
  const at = [{ model: 'env.conifer.spruce', x: 5, y: 0, z: 5, yaw: 0, scale: 1 }];
  const loading = late.set(at);
  late.dispose();
  const other = new EnvScatter(c.scene, { prefix: 'other', wood: () => c.own });
  const second = other.set(at);
  c.own.dispose();
  go();
  await Promise.all([loading, second]);
  expect(c.scene.meshes.filter((m) => m.name.startsWith('env')).length).toBe(0);
});

it('the most at one level at once: as many as lie at its distances from any of them', () => {
  const levels = [{ distance: 0 }, { distance: 30 }];
  const row = Array.from({ length: 11 }, (_, i) => ({ x: 10 * i, z: 0 }));
  // Within 33 m of the middle one: itself and three to each side.
  expect(mostAtOnce(row, levels, 0, 1)).toBe(7);
  expect(mostAtOnce(row, levels, 0, 0.5)).toBe(3);
  expect(mostAtOnce(row, levels, 1, 1)).toBe(11);
});
