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
import { selectLiveCandidates } from '../src/game/meshSelection.ts';
import { PickupBatch } from '../src/game/pickupBatch.ts';
import { setPropLodReach, setPropLodZoom } from '../src/game/propLod.ts';
import { copiesOf } from '../src/game/sideCopies.ts';
import { PICKUP_BOB } from '../src/game/pickupVisuals.ts';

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
    return m.isEnabled() && m.isVisible ? Array.from({ length: m.thinInstanceCount }, (_, i) => [Math.round(d[i * 16 + 12]!), Math.round(d[i * 16 + 14]!)]) : [];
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
    // (Half a metre wide, at eye height; its corners, 0.35 m from the middle, turn, and it bobs 16 cm from end to end.)
    expect(boxes()).toEqual([[-0.36, 0.58, 4.64, 0.36, 1.42, 5.36], [-0.36, 0.58, 59.64, 0.36, 1.42, 60.36]]);
    near.position.x = 1;
    frame();
    expect(boxes()[0]).toEqual([0.64, 0.58, 4.64, 1.36, 1.42, 5.36]);
    near.setEnabled(false);
    frame();
    expect(boxes()[0]).toEqual([]);
  });

  it('by a box that holds a pickup at every turn and height of its bob, and stands still meanwhile', async () => {
    const { pickup, settle, frame, meshes, drawn } = setup();
    // A long one held off its middle, as a gun with a stock is; the camera sees it all the while.
    const roots = [pickup('near', 0.5, 6), pickup('far', -3, 45)];
    for (const root of roots) {
      const part = root.getChildTransformNodes(true).at(-1)!;
      part.position.set(0.35, 0.1, -0.05);
      part.scaling.set(3, 0.5, 0.4);
      part.rotation.set(0.3, 0.4, 0.2);
    }
    await settle();
    const told = () => meshes().map((m) => copiesOf(m)!.version);
    const at = told();
    let widest = 0;
    for (let i = 0; i < 400; i++) {
      for (const [k, root] of roots.entries()) {
        root.rotation.y = 0.7 + k + i * 0.05;
        root.position.y = 1 + Math.sin(0.4 * k + i * 0.09) * PICKUP_BOB;
      }
      frame();
      for (const m of meshes()) {
        const [x0, y0, z0, x1, y1, z1] = copiesOf(m)!.now as unknown as number[];
        // What is drawn this frame, point by point.
        const p = m.getVerticesData('position')!;
        const d = (m as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array } })._thinInstanceDataStorage.matrixData;
        for (let v = 0; v < p.length; v += 3) {
          const [x, y, z] = [0, 1, 2].map((a) => p[v]! * d[a]! + p[v + 1]! * d[4 + a]! + p[v + 2]! * d[8 + a]! + d[12 + a]!) as [number, number, number];
          if (!(x >= x0! && x <= x1! && y >= y0! && y <= y1! && z >= z0! && z <= z1!)) throw new Error(`frame ${i}: ${m.name} at ${[x, y, z]} outside its box`);
          widest = Math.max(widest, Math.hypot(x - (x0! + x1!) / 2, z - (z0! + z1!) / 2) / ((x1! - x0!) / 2));
        }
      }
    }
    expect(drawn().map((d) => d.length)).toEqual([1, 1]);
    // Nobody had to ask again, and the box is no wider than it need be.
    expect(told()).toEqual(at);
    expect(widest).toBeGreaterThan(0.8);
    // Put elsewhere, it is told anew.
    roots[0]!.position.x += 2.5;
    frame();
    expect(told()[0]).toBeGreaterThan(at[0]!);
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

  it('each camera its own in a match too, where the live meshes are looked up once a picture (meshSelection.ts)', async () => {
    const { scene, camera, pickup, settle, frame } = setup();
    const other = new FreeCamera('second', new Vector3(0, 1, 0), scene);
    other.fov = 1.35;
    pickup('ahead', 0, 5);
    pickup('behind', 0, -5);
    pickup('far ahead', 0, 40);
    pickup('far behind', 0, -40);
    const drop = selectLiveCandidates(scene, true);
    const seen: Record<string, string[]> = {};
    scene.onAfterActiveMeshesEvaluationObservable.add(() => {
      const list = scene.getActiveMeshes();
      seen[scene.activeCamera!.name] = list.data.slice(0, list.length).map((m) => (m.name.includes('_lod') ? 'light' : 'full')).sort();
    });
    scene.activeCameras = [camera, other];
    await settle();
    // One looks at a near one alone, the other at a near and a far one; then the other way about.
    for (const [first, second] of [[2, -10], [-10, 2]] as const) {
      camera.setTarget(new Vector3(0, first === 2 ? -9 : 1, 10));
      other.setTarget(new Vector3(0, second === 2 ? -9 : 1, -10));
      frame();
      expect(seen).toEqual({ eye: first === 2 ? ['full'] : ['full', 'light'], second: second === 2 ? ['full'] : ['full', 'light'] });
    }
    drop();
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
