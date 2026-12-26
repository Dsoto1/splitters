/**
 * A kind there is little of isn't cut by squares (docs/perf/2026-12-26-coi01-draws): props of one material, trees and plants of
 * one kind. A heavy one is, as before, and what casts as it is drawn too.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox, CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/meshLODLevel';
import type { PropEntity } from '@tiletrigger/shared';
import type { EnvModel } from '../src/environment/envModels.ts';
import { PropBatches } from '../src/game/propBatches.ts';
import { LIGHT_COPIES, LIGHT_SQUARES, LIGHT_TRIANGLES, LIGHT_TRIANGLES_LOW, isLight, squaresOf } from '../src/lightSquares.ts';

vi.mock('../src/environment/envModels.ts', async (real) => ({
  ...(await real<typeof import('../src/environment/envModels.ts')>()),
  // Rocks' levels are heavy, the rest of everything light.
  loadEnvModel: async (_s: Scene, file: string): Promise<EnvModel> => ({
    levels: [0, 30, 70, 140].map((distance, i) => ({ distance, crossed: i === 3, parts: [{ material: 'env.bark', data: CreateBoxVertexData({ size: 1 }), wind: null, sideOrientation: 0, texture: null }] })),
    triangles: /rock/.test(file) ? [9000, 9000, 9000, 4] : [12, 12, 12, 4],
    dispose: () => {},
  }) as unknown as EnvModel,
}));
const { EnvironmentVisuals } = await import('../src/environment/environmentVisuals.ts');

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

it('light: few triangles in all, few copies, in three squares or more; on Low fewer; none with the switch off', () => {
  expect(isLight(LIGHT_TRIANGLES, 4, 4, LIGHT_TRIANGLES)).toBe(true);
  expect(isLight(LIGHT_TRIANGLES + 1, 4, 4, LIGHT_TRIANGLES)).toBe(false);
  expect(isLight(10, LIGHT_COPIES + 1, 4, LIGHT_TRIANGLES)).toBe(false);
  expect(isLight(LIGHT_TRIANGLES, 4, 4, LIGHT_TRIANGLES_LOW)).toBe(false);
  expect(isLight(10, 4, LIGHT_SQUARES - 1, LIGHT_TRIANGLES)).toBe(false);
  expect(isLight(1, 1, 4, 0)).toBe(false);
  expect([squaresOf([1, 1, 2], String), squaresOf([1, 2, 3, 4, 5], String)]).toEqual([2, LIGHT_SQUARES]);
});

describe('props merged by material', () => {
  /** A light and a heavy model, a copy of each in every quarter of the world's grid. */
  async function town(lightLimit: number) {
    const s = scene();
    const light = CreateBox('light', { size: 1 }, s);
    light.material = new StandardMaterial('wood', s);
    const low = CreateBox('low', { size: 1 }, s);
    low.material = light.material;
    light.addLODLevel(30, low);
    // (About 6,000 triangles a copy.)
    const heavy = CreateSphere('heavy', { segments: 36 }, s);
    heavy.material = new StandardMaterial('stone', s);
    const batches = new PropBatches(s, async (p) => [p === 'light' ? light : heavy], 15, false, true, false, false, { lightLimit });
    const put = (name: string, x: number, z: number) => {
      const n = new TransformNode(name, s);
      n.position.set(x, 0, z);
      n.rotationQuaternion = Quaternion.Identity();
      return n;
    };
    const roots = new Map<string, TransformNode>();
    for (const [i, [x, z]] of [[-20, -20], [20, -20], [-20, 20], [20, 20]].entries())
      for (const m of ['light', 'heavy']) {
        const n = put(`${m}${i}`, x!, z!);
        roots.set(n.name, n);
        void batches.add(m, n, false, null, false, true, 4);
      }
    await batches.settled();
    batches.update(new Vector3(0, 0, 0));
    const drawn = (mat: string) => (s.meshes.filter((m) => m.name.startsWith('static_merged_') && m.isEnabled() && m.material?.name === mat) as Mesh[]);
    return { s, batches, roots, put, drawn, tris: (mat: string) => drawn(mat).reduce((n, m) => n + m.getTotalIndices() / 3, 0) };
  }

  it('the light one is one mesh, the heavy one a mesh a square; without a limit both are cut', async () => {
    const t = await town(LIGHT_TRIANGLES);
    expect([t.drawn('wood').length, t.drawn('stone').length]).toEqual([1, 4]);
    const was = await town(0);
    expect([was.drawn('wood').length, was.drawn('stone').length]).toEqual([4, 4]);
    // The same triangles, each copy once.
    expect([t.tris('wood'), t.tris('stone')]).toEqual([was.tris('wood'), was.tris('stone')]);
    expect(t.batches.stats().merged).toBe(8);
  });

  it('a light copy breaks and comes back alone, and changes its level of detail, in the one mesh', async () => {
    const t = await town(LIGHT_TRIANGLES);
    const root = t.roots.get('light2')!;
    expect(t.batches.copyState(root)).toMatchObject({ drawn: 4, drawnHere: true, level: 0 });
    root.setEnabled(false);
    t.batches.shown(root);
    t.batches.update(new Vector3(0, 0, 0));
    expect(t.tris('wood')).toBe(3 * 12);
    expect(t.batches.copyState(root)).toMatchObject({ drawnHere: false });
    root.setEnabled(true);
    t.batches.shown(root);
    t.batches.update(new Vector3(0, 0, 0));
    expect(t.tris('wood')).toBe(4 * 12);
    t.batches.update(new Vector3(-200, 0, 0));
    expect(t.batches.copyState(root)).toMatchObject({ level: 1, drawnHere: true });
    expect(t.tris('wood')).toBe(4 * 12);
    t.batches.restored();
    expect([t.drawn('wood').length, t.tris('wood')]).toEqual([1, 48]);
  });

  it('a copy that comes in after the start stays with its square: the one mesh is not made again in play', async () => {
    const t = await town(LIGHT_TRIANGLES);
    const one = t.drawn('wood')[0]!;
    t.batches.live = true;
    await t.batches.add('light', t.put('late', 25, 25), false, null, false, true, 5);
    t.batches.update(new Vector3(1.5, 0, 0));
    expect(t.drawn('wood')).toContain(one);
    expect(t.drawn('wood').length).toBe(2);
    expect(t.tris('wood')).toBe(5 * 12);
  });

  it('more copies before the start make a light one heavy: every square is made again, nothing drawn twice', async () => {
    const t = await town(40);
    expect(t.drawn('wood').length).toBe(4);
    const u = await town(48);
    expect(u.drawn('wood').length).toBe(1);
    await u.batches.add('light', u.put('fifth', 25, 25), false, null, false, true, 5);
    u.batches.update(new Vector3(0, 0, 0));
    expect(u.drawn('wood').length).toBe(4);
    expect(u.tris('wood')).toBe(5 * 12);
  });
});

describe('trees and rocks', () => {
  async function drawn(model: string, options: { shadowSets?: boolean | 'first' | 'every'; shadows?: boolean }) {
    const s = scene();
    const env = new EnvironmentVisuals(s, 'high', options);
    await env.setPlacements([[-50, -50], [50, -50], [-50, 50], [50, 50]].map(([x, z], i) => ({ id: `p${i}`, kind: 'prop', model, position: [x, 0, z], yaw: 0, scale: 1, solid: true }) as unknown as PropEntity), null);
    env.update(new Vector3(0, 0, 0));
    const m = s.meshes.filter((x) => /^env_/.test(x.name) && !x.name.startsWith('env_tpl') && x.isEnabled()) as Mesh[];
    return [m.length, m.reduce((n, x) => n + x.thinInstanceCount, 0), s.meshes.filter((x) => x.name.startsWith('envshadow_') && x.name.includes('_p0_')).length];
  }

  it('few of a light kind are one draw; their shadow batches keep their squares', async () => {
    const [draws, copies, shadows] = await drawn('env.shrub.broadleaf', { shadowSets: true });
    expect([draws, copies]).toEqual([1, 4]);
    expect(shadows).toBeGreaterThanOrEqual(4);
  });
  it("a map's border, whose drawn trees cast nothing once every view takes the still sets, is drawn whole too", async () => {
    expect((await drawn('env.shrub.broadleaf', { shadowSets: 'every' })).slice(0, 2)).toEqual([1, 4]);
    // (Further views that take the trees as they are drawn need them cut.)
    expect((await drawn('env.shrub.broadleaf', { shadowSets: 'first' })).slice(0, 2)).toEqual([4, 4]);
  });
  it('a heavy kind, and one that casts as it is drawn, are cut by squares', async () => {
    expect((await drawn('env.rock.boulder_round', { shadowSets: true })).slice(0, 2)).toEqual([4, 4]);
    expect((await drawn('env.shrub.broadleaf', { shadowSets: false })).slice(0, 2)).toEqual([4, 4]);
  });
});
