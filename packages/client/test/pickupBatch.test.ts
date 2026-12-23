import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/instancedMesh';
import { PickupBatch } from '../src/game/pickupBatch.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function setup() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  // A parked source, as the pickups' shapes and the model library's merged models are.
  const source = CreateBox('ring', { size: 0.5 }, scene);
  source.material = new StandardMaterial('ring', scene);
  source.position.y = -10000;
  source.freezeWorldMatrix();
  /** A pickup: a root at `x` with one instance of the source under it, 0.1 m up. */
  const pickup = (name: string, x: number) => {
    const root = new TransformNode(name, scene);
    root.position.set(x, 1, 0);
    const inst = source.createInstance(`${name}_ring`);
    inst.parent = root;
    inst.position.y = 0.1;
    return root;
  };
  return { scene, source, pickup, batch: new PickupBatch(scene) };
}

const translation = (m: Float32Array, i: number) => [m[i * 16 + 12], m[i * 16 + 13], m[i * 16 + 14]];

describe('PickupBatch', () => {
  it('draws every pickup part as a thin instance of one mesh, where its node is', () => {
    const { scene, source, pickup, batch } = setup();
    const a = pickup('pickup_a', 2);
    const b = pickup('pickup_b', -3);
    batch.adopt(a);
    batch.adopt(b);
    // The instances go at the next update (a model's loader places it first).
    expect(a.getChildMeshes().length).toBe(1);
    batch.update();
    expect(a.getChildMeshes().length).toBe(0);
    expect(b.getChildMeshes().length).toBe(0);
    expect(source.instances.length).toBe(0);
    const meshes = scene.meshes.filter((m) => m.name.startsWith('pickupBatch_') && m.layerMask !== 0);
    expect(meshes.length).toBe(1);
    const mesh = meshes[0] as Mesh;
    expect(mesh.thinInstanceCount).toBe(2);
    expect(mesh.material).toBe(source.material);
    expect(batch.stats()).toEqual({ meshes: 1, parts: 2 });
    const m = (mesh as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData;
    expect(translation(m, 0).map((v) => +v!.toFixed(3))).toEqual([2, 1.1, 0]);
    expect(translation(m, 1).map((v) => +v!.toFixed(3))).toEqual([-3, 1.1, 0]);
    // The source stays parked and untouched for its other copies.
    expect(source.position.y).toBe(-10000);
    // It follows its root (spin and bob).
    a.position.y = 2;
    a.rotation.y = Math.PI / 2;
    batch.update();
    expect(+translation(m, 0)[1]!.toFixed(3)).toBe(2.1);
    const mat = Matrix.FromArray(m, 0);
    const xAxis = Vector3.TransformNormal(new Vector3(1, 0, 0), mat);
    expect(xAxis.z).toBeCloseTo(-1, 5);
    expect(batch.draws(a, '_ring')).toBe(true);
  });

  it('draws a switched-off pickup as nothing and lets a disposed one go', () => {
    const { scene, pickup, batch } = setup();
    const a = pickup('pickup_a', 2);
    const b = pickup('pickup_b', -3);
    batch.adopt(a);
    batch.adopt(b);
    batch.update();
    const mesh = scene.meshes.find((m) => m.name.startsWith('pickupBatch_')) as Mesh;
    a.setEnabled(false);
    batch.update();
    const m = (mesh as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData;
    expect([...m.subarray(0, 16)].every((v) => v === 0)).toBe(true);
    expect(batch.draws(a, '_ring')).toBe(false);
    b.dispose();
    batch.update();
    expect(mesh.thinInstanceCount).toBe(1);
    a.dispose();
    batch.update();
    expect(mesh.thinInstanceCount).toBe(0);
    expect(mesh.isEnabled()).toBe(false);
    batch.dispose();
    expect(mesh.isDisposed()).toBe(true);
  });

  it('copies a far pickup less often, a near one every frame, and a switched one at once', () => {
    const { scene, pickup, batch } = setup();
    const near = pickup('pickup_near', 10);
    const mid = pickup('pickup_mid', 80);
    const far = pickup('pickup_far', 300);
    for (const p of [near, mid, far]) batch.adopt(p);
    const eyes = [{ x: 0, y: 1, z: 0 }];
    batch.update(eyes);
    const mesh = scene.meshes.find((m) => m.name.startsWith('pickupBatch_')) as Mesh;
    const m = (mesh as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData;
    const y = (i: number) => +translation(m, i)[1]!.toFixed(3);
    expect([y(0), y(1), y(2)]).toEqual([1.1, 1.1, 1.1]);
    // Bobbing for 24 frames: count the frames each one's copy changed.
    const changed = [0, 0, 0];
    let last = [y(0), y(1), y(2)];
    for (let f = 1; f <= 24; f++) {
      for (const p of [near, mid, far]) p.position.y = 1 + f * 0.01;
      batch.update(eyes);
      const now = [y(0), y(1), y(2)];
      now.forEach((v, i) => v !== last[i] && changed[i]!++);
      last = now;
    }
    expect(changed).toEqual([24, 8, 3]);
    // A second eye beside the far one (split screen): it is near now.
    far.position.y = 5;
    batch.update([...eyes, { x: 300, y: 1, z: 0 }]);
    expect(y(2)).toBe(5.1);
    // Taken: gone in the same frame, whatever its distance; back: there at once.
    far.setEnabled(false);
    batch.update(eyes);
    expect(translation(m, 2)).toEqual([0, 0, 0]);
    expect(m[2 * 16]).toBe(0);
    far.setEnabled(true);
    batch.update(eyes);
    expect(y(2)).toBe(5.1);
    // Through a scope (4x) the mid one counts as near.
    let midChanges = 0;
    let before = y(1);
    for (let f = 1; f <= 6; f++) {
      mid.position.y = 3 + f * 0.01;
      batch.update(eyes, 4);
      if (y(1) !== before) midChanges++;
      before = y(1);
    }
    expect(midChanges).toBe(6);
  });

  it('uploads nothing on a frame with no copy made', () => {
    const { scene, pickup, batch } = setup();
    batch.adopt(pickup('pickup_far', 500));
    const eyes = [{ x: 0, y: 1, z: 0 }];
    batch.update(eyes);
    const mesh = scene.meshes.find((m) => m.name.startsWith('pickupBatch_')) as Mesh;
    let uploads = 0;
    const orig = mesh.thinInstanceBufferUpdated.bind(mesh);
    mesh.thinInstanceBufferUpdated = (kind: string) => {
      uploads++;
      orig(kind);
    };
    for (let f = 0; f < 16; f++) batch.update(eyes);
    expect(uploads).toBe(2);
  });

  describe('casts shadows only from the copies near a player (every copy of a kind was drawn, wherever it lay)', () => {
    const casters = (scene: Scene) => (scene.meshes as Mesh[]).filter((m) => m.name.startsWith('pickupBatch_') && m.isEnabled() && !(m.metadata as { castsNoShadow?: boolean } | null)?.castsNoShadow);
    // (The buffer itself: thinInstanceGetWorldMatrices keeps what it read first.)
    const data = (m: Mesh) => (m as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData;
    const cast = (scene: Scene) => casters(scene).flatMap((m) => Array.from({ length: m.thinInstanceCount }, (_, i) => Math.round(data(m)[i * 16 + 12]!))).sort((a, b) => a - b);
    const drawn = (scene: Scene) => (scene.meshes as Mesh[]).filter((m) => m.name.startsWith('pickupBatch_') && m.layerMask !== 0).reduce((n, m) => n + m.thinInstanceCount, 0);

    it('in within 20 m, out past 24 m, in between as it was; all still drawn', () => {
      const { scene, pickup, batch } = setup();
      for (const x of [0, 22, 60]) batch.adopt(pickup(`p${x}`, x));
      const at = (x: number) => batch.update([new Vector3(x, 1, 0)]);
      at(0);
      expect(cast(scene)).toEqual([0]);
      at(5);
      expect(cast(scene)).toEqual([0, 22]);
      at(0);
      expect(cast(scene)).toEqual([0, 22]);
      at(-10);
      expect(cast(scene)).toEqual([0]);
      at(200);
      expect(cast(scene)).toEqual([]);
      expect(drawn(scene)).toBe(3);
    });

    it('near either player in split screen, and only while it is there', () => {
      const { scene, pickup, batch } = setup();
      const near = pickup('a', 0);
      for (const n of [near, pickup('b', 60), pickup('c', 120)]) batch.adopt(n);
      const eyes = [new Vector3(1, 1, 0), new Vector3(118, 1, 0)];
      batch.update(eyes);
      expect(cast(scene)).toEqual([0, 120]);
      near.setEnabled(false);
      batch.update(eyes);
      expect(cast(scene)).toEqual([120]);
      near.setEnabled(true);
      batch.update(eyes);
      expect(cast(scene)).toEqual([0, 120]);
    });

    it('through a mesh no camera draws, that turns with the pickup and goes with the batch', () => {
      const { scene, pickup, batch } = setup();
      const root = pickup('a', 0);
      batch.adopt(root);
      const eyes = [new Vector3(1, 1, 0)];
      batch.update(eyes);
      const [caster] = casters(scene);
      expect(caster!.layerMask).toBe(0);
      root.rotation.y = 1;
      batch.update(eyes);
      expect(data(caster!)[0]).toBeCloseTo(Math.cos(1), 4);
      // Its bounds are the near copies': Atmosphere asks them how far off it is.
      expect(caster!.getBoundingInfo().boundingSphere.radiusWorld).toBeLessThan(1);
      batch.dispose();
      expect(scene.meshes.filter((m) => m.name.startsWith('pickupBatch_'))).toHaveLength(0);
    });

    it('gone when its batch\'s mesh is gone: at the next frame, or as the batch is made again', () => {
      const shadows = (scene: Scene) => scene.meshes.filter((m) => /^pickupBatch_.*_shadow$/.test(m.name));
      for (const again of [false, true]) {
        const { scene, pickup, batch } = setup();
        batch.adopt(pickup('pickup_a', 0));
        batch.update([new Vector3(0, 1, 0)]);
        expect(shadows(scene).length).toBe(1);
        const old = shadows(scene)[0]!;
        scene.meshes.find((m) => m.name.startsWith('pickupBatch_') && m !== old)!.dispose(false, false);
        // It would draw from buffers that went with the batch's mesh.
        if (again) batch.adopt(pickup('pickup_b', 1));
        batch.update([new Vector3(0, 1, 0)]);
        expect(old.isDisposed()).toBe(true);
        expect(shadows(scene).length).toBe(again ? 1 : 0);
        batch.dispose();
        expect(shadows(scene).length).toBe(0);
      }
    });

    it('sharing its model\'s shape, not copying it; after a lost context too, and nothing the model needs goes with it', () => {
      const { scene, source, pickup, batch } = setup();
      batch.adopt(pickup('a', 0));
      batch.update([new Vector3(1, 1, 0)]);
      const caster = casters(scene)[0]!;
      const shape = source.geometry!;
      const own = caster.geometry!;
      expect(own).not.toBe(shape);
      const buffer = (m: Mesh, kind: string) => m.geometry!.getVertexBuffer(kind)!.getBuffer();
      const shared = () => {
        for (const kind of ['position', 'normal', 'uv']) expect(buffer(caster, kind), kind).toBe(buffer(source, kind));
        expect(caster.getTotalIndices()).toBe(source.getTotalIndices());
        expect(caster.getTotalVertices()).toBe(source.getTotalVertices());
        expect(caster.subMeshes).toHaveLength(1);
        expect(caster.subMeshes[0]!.indexCount).toBe(source.getTotalIndices());
      };
      shared();
      expect(own.getIndexBuffer()).toBe(shape.getIndexBuffer());
      // The engine makes every geometry again after a lost context.
      for (const g of scene.geometries) g._rebuild();
      shared();
      expect(own.getIndexBuffer()).toBeTruthy();
      const released: unknown[] = [];
      const engine = scene.getEngine();
      const release = engine._releaseBuffer.bind(engine);
      engine._releaseBuffer = (b) => (released.push(b), release(b));
      batch.dispose();
      for (const kind of ['position', 'normal', 'uv']) expect(released).not.toContain(buffer(source, kind));
      expect(shape.getIndexBuffer()!.references).toBeGreaterThan(0);
    });
  });
});
