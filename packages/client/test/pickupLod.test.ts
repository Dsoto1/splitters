/**
 * What a view draws of the pickups (pickupBatch.ts drawFor): a far one its model's lighter level, by the rule the guns in others' hands
 * go by, and none the camera can't see. St. Jasper's drew 138k triangles of medkits, ammo boxes and guns in its mean picture, every one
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
import { copiesOf } from '../src/game/sideCopies.ts';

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

  it('none behind the camera or beside its view; there again as it turns', async () => {
    const { camera, pickup, settle, frame, drawn } = setup();
    pickup('ahead', 0, 5);
    pickup('behind', 0, -5);
    pickup('beside', 40, 1);
    await settle();
    expect(drawn()).toEqual([[[0, 5]], []]);
    camera.setTarget(new Vector3(0, 1, -10));
    frame();
    expect(drawn()).toEqual([[[0, -5]], []]);
    camera.setTarget(new Vector3(10, 1, 1));
    frame();
    expect(drawn()).toEqual([[], [[40, 1]]]);
  });

  it('and the passes beside the picture hear where those stand, not that the batch reaches over the whole map', async () => {
    const { pickup, settle, frame, meshes } = setup();
    const near = pickup('ahead', 0, 5);
    pickup('far', 0, 60);
    pickup('behind', 0, -5);
    await settle();
    const boxes = () => meshes().map((m) => [...copiesOf(m)!.now].map((v) => +v.toFixed(2)));
    // (Half a metre wide, at eye height.)
    expect(boxes()).toEqual([[-0.25, 0.75, 4.75, 0.25, 1.25, 5.25], [-0.25, 0.75, 59.75, 0.25, 1.25, 60.25]]);
    near.position.x = 1;
    frame();
    expect(boxes()[0]).toEqual([0.75, 0.75, 4.75, 1.25, 1.25, 5.25]);
    near.setEnabled(false);
    frame();
    expect(boxes()[0]).toEqual([]);
  });

  it('each camera its own', async () => {
    const { scene, camera, pickup, settle, batch, drawn } = setup();
    pickup('a', 0, 5);
    pickup('b', 0, -30);
    await settle();
    const other = new FreeCamera('other', new Vector3(0, 1, 0), scene);
    other.fov = 1.35;
    other.setTarget(new Vector3(0, 1, -10));
    const seen: unknown[] = [];
    scene.onAfterCameraRenderObservable.add(() => seen.push(drawn()));
    scene.activeCameras = [camera, other];
    batch.update([camera.globalPosition, other.globalPosition], 1);
    scene.render();
    expect(seen).toEqual([[[[0, 5]], []], [[], [[0, -30]]]]);
  });

  it('whole until its shader is in, whichever way one looks: the match warms it before the start', () => {
    const { pickup, frame, drawn, meshes } = setup();
    pickup('behind', 0, -5);
    frame();
    expect(meshes()[0]!.isEnabled()).toBe(true);
    expect(drawn()[0]).toEqual([[0, -5]]);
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

  it('as before with each switch off', async () => {
    off.add('pickuplod');
    const one = setup();
    one.pickup('a', 0, 30);
    one.pickup('behind', 0, -5);
    await one.settle();
    expect(one.drawn()).toEqual([[[0, 30]], []]);
    expect(one.meshes()).toHaveLength(1);
    off.delete('pickuplod');
    off.add('pickupview');
    const two = setup();
    two.pickup('a', 0, 30);
    two.pickup('behind', 0, -5);
    await two.settle();
    expect(two.drawn()).toEqual([[[0, -5]], [[0, 30]]]);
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
