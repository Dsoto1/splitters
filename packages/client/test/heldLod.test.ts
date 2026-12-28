import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CORE_WEAPONS, getWeapon, weaponCode } from '@tiletrigger/shared';
import { OPTIC_KINDS, WEAPON_OPTICS } from '@tiletrigger/shared/optics';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ModelLibrary } from '../src/content/models.ts';
import type { GameView } from '../src/game/view.ts';
import { muzzlePoint } from '../src/game/muzzlePoint.ts';
import { SPLIT_REACH, setPropLodReach, setPropLodZoom } from '../src/game/propLod.ts';

// The models' files come from public/ on disk (the loader is handed their bytes).
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) =>
      real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts),
  };
});

// (Their finish is painted on a canvas.)
vi.mock('../src/game/weaponFinish.ts', () => ({ finishWeapons: () => undefined }));

/**
 * HELD-LOD: outside crowds every gun in another player's hands was drawn at full detail at any distance (12,000
 * triangles for a few pixels), though its file carries a lighter model. The real view method (setAvatarWeapon) on a
 * bare GameView, with the real library and the guns' own files.
 */
describe('a gun in others’ hands far away', () => {
  let engine: NullEngine;
  let scene: Scene;
  let camera: FreeCamera;
  let models: ModelLibrary;
  let View: typeof GameView;
  const roots: TransformNode[] = [];

  beforeAll(async () => {
    const { ModelLibrary } = await import('../src/content/models.ts');
    ({ GameView: View } = await import('../src/game/view.ts'));
    engine = new NullEngine();
    scene = new Scene(engine);
    camera = new FreeCamera('cam', Vector3.Zero(), scene);
    camera.fov = 1.35;
    models = new ModelLibrary(scene);
  }, 120_000);
  afterEach(() => {
    setPropLodReach(1);
    setPropLodZoom(1);
    camera.fov = 1.35;
    for (const r of roots.splice(0)) r.dispose();
  });
  afterAll(() => {
    scene.dispose();
    engine.dispose();
  });

  /** `weapon` as setAvatarWeapon puts it in a player's hands (a capsule: the gun hangs on it). */
  const held = async (weapon: string, crowd = false) => {
    const root = new TransformNode('avatar', scene);
    roots.push(root);
    const a = { slot: 3, root, placeholder: root, weaponSlot: -1, weaponNode: undefined as TransformNode | undefined, muzzle: undefined as { local: Vector3 } | undefined };
    const view = Object.assign(Object.create(View.prototype), { scene, models, crowd, remoteRigs: 0, opticModels: (path: string) => models.instantiate(path, 'opticScope') });
    view.setAvatarWeapon(a, weaponCode(getWeapon(weapon)));
    await vi.waitFor(() => expect(a.weaponNode).toBeTruthy(), { timeout: 20_000 });
    return { ...a, node: a.weaponNode! };
  };
  const named = (node: TransformNode, re: RegExp) => node.getChildMeshes().filter((m): m is Mesh => m instanceof Mesh && re.test(m.name) && !/_lod\d/.test(m.name) && m.getTotalVertices() > 0);
  /** What `m` is drawn with from `d` metres off: its triangles. */
  const from = (m: Mesh, d: number) => {
    m.computeWorldMatrix(true);
    const c = m.getBoundingInfo().boundingSphere.centerWorld;
    camera.position.set(c.x, c.y, c.z - d);
    camera.computeWorldMatrix();
    return (m.getLOD(camera) as Mesh).getTotalIndices() / 3;
  };

  it('is drawn from its lighter model far off, at full detail near, and keeps its choice on the line', async () => {
    const [gun] = named((await held('core.rifle')).node, /^held_/);
    const full = gun!.getTotalIndices() / 3;
    expect(from(gun!, 4)).toBe(full);
    expect(from(gun!, 13)).toBe(full);
    expect(from(gun!, 14)).toBeLessThan(full / 3);
    expect(from(gun!, 11)).toBeLessThan(full / 3);
    expect(from(gun!, 10)).toBe(full);
  });

  it('stays at full detail farther off through a scope', async () => {
    const [gun] = named((await held('core.rifle')).node, /^held_/);
    const full = gun!.getTotalIndices() / 3;
    setPropLodZoom(4);
    expect(from(gun!, 40)).toBe(full);
    expect(from(gun!, 60)).toBeLessThan(full);
  });

  it('stays at full detail in the view that looks through a scope while the screen is split, and only there', async () => {
    const [gun] = named((await held('core.rifle')).node, /^held_/);
    const full = gun!.getTotalIndices() / 3;
    // (Split: the props' own zoom stays 1, their reach is 0.75.)
    setPropLodReach(SPLIT_REACH);
    camera.fov = 2 * Math.atan(Math.tan(1.35 / 2) / 4);
    expect(from(gun!, 30)).toBe(full);
    expect(from(gun!, 50)).toBeLessThan(full);
    camera.fov = 1.35;
    expect(from(gun!, 30)).toBeLessThan(full);
  });

  it('has a scope model of ours change with it', async () => {
    const scoped = Object.keys(WEAPON_OPTICS).find((id) => WEAPON_OPTICS[id]!.default && OPTIC_KINDS[WEAPON_OPTICS[id]!.default!].scopeModel)!;
    const { node } = await held(scoped);
    await vi.waitFor(() => expect(named(node, /^opticScope/).length).toBe(1), { timeout: 20_000 });
    const [scope] = named(node, /^opticScope/);
    const full = scope!.getTotalIndices() / 3;
    expect(from(scope!, 5)).toBe(full);
    expect(from(scope!, 20)).toBeLessThan(full / 3);
  });

  it('leaves a crowd’s guns as they are: instances of one source, which picks each one’s level', async () => {
    const add = vi.spyOn(models, 'attachHeldLod');
    const { node } = await held('core.rifle', true);
    const meshes = node.getChildMeshes();
    expect(meshes).toHaveLength(1);
    expect(meshes[0]!.isAnInstance).toBe(true);
    expect(add).not.toHaveBeenCalled();
    add.mockRestore();
  });

  it('shares one buffer between the copies and leaves nothing behind when the last goes', async () => {
    const count = () => scene.meshes.filter((m) => /^held_.*_lod\d/.test(m.name)).length;
    const [a, b] = [await held('core.smg'), await held('core.smg')];
    const low = [a, b].map(({ node }) => named(node, /^held_/)[0]!.getLODLevels()[0]!.mesh!);
    expect(low[0]!.geometry).toBe(low[1]!.geometry);
    const geometry = low[0]!.geometry!;
    a.root.dispose();
    expect(geometry.isDisposed()).toBe(false);
    b.root.dispose();
    expect(geometry.isDisposed()).toBe(true);
    expect(count()).toBe(0);
    // And the next copy has its own again.
    const [gun] = named((await held('core.smg')).node, /^held_/);
    expect(from(gun!, 20)).toBeLessThan(gun!.getTotalIndices() / 9);
  });

  const guns = Object.values(CORE_WEAPONS).filter((w) => w.view.model?.startsWith('guns/') && !w.offhand);
  it.each(guns.map((w) => w.id))('%s: the lighter model lies where the full one does, and the muzzle stays', async (id) => {
    const def = getWeapon(id);
    const plain = await models.instantiate(def.view.model, 'plain');
    roots.push(plain);
    const before = muzzlePoint(plain, def.view.muzzleAt, def.view.model);
    const mesh = models.attachHeldLod(def.view.model, plain);
    expect(muzzlePoint(plain, def.view.muzzleAt, def.view.model)).toEqual(before);
    if (!mesh) return void expect(['guns/medkit.glb', 'guns/arc_cannon_turret.glb']).toContain(def.view.model);
    const low = mesh.getLODLevels()[0]!.mesh!;
    expect(low.material).toBe(mesh.material);
    const box = (m: Mesh) => {
      const p = m.getVerticesData(VertexBuffer.PositionKind)!;
      const world = m.computeWorldMatrix(true);
      const [lo, hi] = [new Vector3(1e9, 1e9, 1e9), new Vector3(-1e9, -1e9, -1e9)];
      for (let i = 0; i < p.length; i += 3) {
        const v = Vector3.TransformCoordinates(new Vector3(p[i], p[i + 1], p[i + 2]), world);
        lo.minimizeInPlace(v);
        hi.maximizeInPlace(v);
      }
      return { lo, hi };
    };
    const [n, f] = [box(mesh), box(low)];
    const size = Vector3.Distance(n.lo, n.hi);
    // Within 3 % of its size at every side.
    expect(Vector3.Distance(n.lo, f.lo) / size).toBeLessThan(0.03);
    expect(Vector3.Distance(n.hi, f.hi) / size).toBeLessThan(0.03);
  });
});
