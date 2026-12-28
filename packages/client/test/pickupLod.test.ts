/**
 * What a view draws of the pickups (pickupBatch.ts drawFor): a far one its model's lighter level, by the rule the guns in others' hands
 * go by. St. Jasper's drew 138k triangles of medkits, ammo boxes and guns in its mean picture, every one
 * on the map at full detail.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/instancedMesh';
import { PickupBatch } from '../src/game/pickupBatch.ts';
import { setPropLodReach, setPropLodZoom } from '../src/game/propLod.ts';

const off = new Set<string>();
vi.mock('../src/game/perfSwitches.ts', async (orig) => ({ ...(await orig<object>()), perfOn: (n: string) => !off.has(n) }));

const engines: NullEngine[] = [];
afterEach(() => {
  off.clear();
  setPropLodReach(1);
  setPropLodZoom(1);
  for (const e of engines.splice(0)) e.dispose();
});

/** A scene with a camera at the middle looking along +z, a model of two levels (from 12 m) and its batch. */
function setup() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const camera = new FreeCamera('eye', new Vector3(0, 1, 0), scene);
  camera.fov = 1.35;
  camera.setTarget(new Vector3(0, 1, 10));
  const source = CreateSphere('medkit', { diameter: 0.5, segments: 8 }, scene);
  const far = CreateBox('medkit_far', { size: 0.5 }, scene);
  source.material = far.material = new StandardMaterial('kit', scene);
  for (const m of [source, far]) {
    m.position.y = -10000;
    m.freezeWorldMatrix();
    m.setEnabled(false);
  }
  source.addLODLevel(12, far);
  const batch = new PickupBatch(scene);
  const pickup = (name: string, x: number, z: number) => {
    const root = new TransformNode(name, scene);
    root.position.set(x, 1, z);
    const kit = source.createInstance(`${name}_kit`);
    kit.parent = root;
    // (An instance starts where its parked source stands.)
    kit.position.setAll(0);
    batch.adopt(root);
    return root;
  };
  const frame = () => {
    batch.update([camera.globalPosition], 1);
    scene.render();
  };
  /** Until the shaders are in and it has been drawn whole. */
  const settle = async () => {
    for (let i = 0; i < 6; i++) {
      frame();
      await new Promise((r) => setTimeout(r, 0));
    }
  };
  const meshes = () => (scene.meshes as Mesh[]).filter((m) => m.name.startsWith('pickupBatch_') && !m.name.endsWith('_shadow'));
  const places = (m: Mesh) => {
    const d = (m as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData;
    return m.isEnabled() ? Array.from({ length: m.thinInstanceCount }, (_, i) => [Math.round(d[i * 16 + 12]!), Math.round(d[i * 16 + 14]!)]) : [];
  };
  /** [the full model's copies, the lighter one's], as [x, z]. */
  const drawn = () => {
    const [near, light] = [meshes().find((m) => !m.name.includes('_lod')), meshes().find((m) => m.name.includes('_lod'))];
    return [near ? places(near) : [], light ? places(light) : []];
  };
  return { scene, camera, batch, pickup, frame, settle, drawn, meshes };
}

describe('the pickups a view draws', () => {
  it('far off as their lighter model, near as the full one', async () => {
    const { pickup, settle, drawn, meshes } = setup();
    pickup('a', 0, 5);
    pickup('b', 1, 30);
    pickup('c', -2, 60);
    await settle();
    expect(drawn()).toEqual([[[0, 5]], [[1, 30], [-2, 60]]]);
    expect(meshes()).toHaveLength(2);
  });

  it('changing at 12 m with a band of 15 % either way: no flicker as the view bobs on the line', async () => {
    const { camera, pickup, settle, frame, drawn } = setup();
    pickup('a', 0, 12);
    const at = (z: number) => {
      camera.position.z = z;
      frame();
      return drawn()[0]!.length ? 'full' : 'light';
    };
    await settle();
    // Walking in from afar and out again.
    expect([-10, 1, 1.5, 2.5, 1, -1, -1.5, -2.5].map(at)).toEqual(['light', 'light', 'light', 'full', 'full', 'full', 'full', 'light']);
  });

  it('as near as a scope brings them, and from nearer while the screen is split', async () => {
    const { camera, pickup, settle, frame, drawn } = setup();
    pickup('a', 0, 30);
    await settle();
    expect(drawn()[0]).toHaveLength(0);
    camera.fov = 0.4;
    frame();
    expect(drawn()[0]).toHaveLength(1);
    camera.fov = 1.35;
    camera.position.z = 18.5;
    frame();
    expect(drawn()[0]).toHaveLength(1);
    setPropLodReach(0.75);
    frame();
    expect(drawn()[0]).toHaveLength(0);
  });

  it('each camera its own', async () => {
    const { scene, camera, pickup, settle, batch, drawn } = setup();
    pickup('a', 0, 5);
    pickup('b', 0, 60);
    await settle();
    const other = new FreeCamera('other', new Vector3(0, 1, 58), scene);
    other.fov = 1.35;
    const seen: unknown[] = [];
    scene.onAfterCameraRenderObservable.add(() => seen.push(drawn()));
    scene.activeCameras = [camera, other];
    batch.update([camera.globalPosition, other.globalPosition], 1);
    scene.render();
    expect(seen).toEqual([[[[0, 5]], [[0, 60]]], [[[0, 60]], [[0, 5]]]]);
  });

  it('a taken one is gone in the same frame, and its bounds stay every copy’s (the lamps go by them)', async () => {
    const { pickup, settle, frame, drawn, meshes } = setup();
    const a = pickup('a', 0, 5);
    pickup('b', 0, 60);
    await settle();
    for (const m of meshes()) {
      const { minimumWorld: lo, maximumWorld: hi } = m.getBoundingInfo().boundingBox;
      expect([Math.round(lo.z), Math.round(hi.z)]).toEqual([5, 60]);
    }
    a.setEnabled(false);
    frame();
    expect(drawn()).toEqual([[], [[0, 60]]]);
  });

  it('as before with the switch off', async () => {
    off.add('pickuplod');
    const { pickup, settle, drawn, meshes } = setup();
    pickup('a', 0, 5);
    pickup('b', 0, 30);
    await settle();
    expect(drawn()).toEqual([[[0, 5], [0, 30]], []]);
    expect(meshes()).toHaveLength(1);
  });

  it('nothing of it left when the batch goes', async () => {
    const { scene, batch, pickup, settle } = setup();
    pickup('a', 0, 5);
    pickup('b', 0, 60);
    await settle();
    batch.dispose();
    expect(scene.meshes.filter((m) => m.name.startsWith('pickupBatch_'))).toHaveLength(0);
    expect(scene.onBeforeCameraRenderObservable.hasObservers()).toBe(false);
  });
});
