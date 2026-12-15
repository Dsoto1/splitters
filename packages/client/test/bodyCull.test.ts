import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Frustum } from '@babylonjs/core/Maths/math.frustum';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { BodyCull, bodyBox, boxInFrustum, measureBody, selectLiveCandidates, type BodyExtents } from '../src/game/meshSelection.ts';

/** A standing player's bind pose (T-pose): 1.8 m tall, arms out to 0.9 m. */
const HUMAN: BodyExtents = { top: 1.8, bottom: 0, reach: 0.9 };
const scaled = (e: BodyExtents, s: number): BodyExtents => ({ top: e.top * s, bottom: e.bottom * s, reach: e.reach * s });

/** Whether a point (from the feet; any direction sideways) is inside the box. */
function inside(e: BodyExtents, side: number, up: number): boolean {
  const b = bodyBox(e);
  return Math.abs(side) <= b.half && up <= b.up && up >= -b.down;
}

function planesFor(camera: FreeCamera) {
  camera.getViewMatrix(true);
  const m = camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true));
  return Frustum.GetPlanes(m);
}

describe('per-camera body culling: the box', () => {
  it('holds every pose a body can reach, at any look scale', () => {
    for (const s of [0.6, 1, 1.35, 2]) {
      const e = scaled(HUMAN, s);
      // Arms straight up a ladder (hands at 2.3 m on a 1.8 m body), a jump's raised knees.
      expect(inside(e, 0.3 * s, 2.3 * s)).toBe(true);
      // Aiming a long sniper: the hands 0.95 m in front of the chest at shoulder height, the stock at the cheek.
      expect(inside(e, 0.95 * s, 1.5 * s)).toBe(true);
      // Prone: the head a body length from the feet, on the ground.
      expect(inside(e, 1.8 * s, 0.25 * s)).toBe(true);
      // A slide: leaning back, the head 1.4 m behind the feet at 0.6 m.
      expect(inside(e, 1.4 * s, 0.6 * s)).toBe(true);
      // A crouch is inside the stand; a drop from a ledge has the feet 0.3 m under where the root is put this frame.
      expect(inside(e, 0.5 * s, -0.3 * s)).toBe(true);
    }
  });

  it('grows with the measured look: a big creature gets a big box', () => {
    const wide = bodyBox({ top: 3, bottom: 0, reach: 2.5 });
    expect(wide.half).toBeGreaterThan(2.5 * 1.2);
    expect(wide.up).toBeGreaterThan(3 * 1.3);
    // Hovering models (feet above their root) keep the margin below.
    expect(bodyBox({ top: 1.8, bottom: 0.4, reach: 0.9 }).down).toBeGreaterThan(0.4);
  });

  it('measures a scaled body from its bind pose, wherever it stands', () => {
    const scene = new Scene(new NullEngine());
    const root = new TransformNode('avatar', scene);
    root.position.set(10, 2, -4);
    root.rotation.y = 1.1;
    const holder = new TransformNode('char', scene);
    holder.parent = root;
    holder.scaling.setAll(1.35);
    const body = CreateBox('body', { width: 1.8, height: 1.8, depth: 0.4 }, scene);
    body.parent = holder;
    body.position.y = 0.9;
    body.skeleton = new Skeleton('s', 's', scene);
    const gun = CreateBox('gun', { size: 5 }, scene); // not skinned: keeps its own bounds test, not measured
    gun.parent = root;
    const e = measureBody(root.getChildMeshes(false), root)!;
    expect(e.top).toBeCloseTo(1.8 * 1.35, 3);
    expect(e.bottom).toBeCloseTo(0, 3);
    expect(e.reach).toBeGreaterThan(0.9 * 1.35);
    expect(e.reach).toBeLessThan(1.4 * 1.35);
    scene.dispose();
  });
});

describe('per-camera body culling: the frustum', () => {
  const scene = new Scene(new NullEngine());
  const camera = new FreeCamera('cam', new Vector3(0, 1.6, 0), scene);
  camera.fov = 0.9;
  camera.setTarget(new Vector3(0, 1.6, 10));
  const planes = planesFor(camera);
  const b = bodyBox(HUMAN);
  const touches = (x: number, y: number, z: number) => boxInFrustum(planes, x - b.half, y - b.down, z - b.half, x + b.half, y + b.up, z + b.half);
  // How far up and to the side the view's edges are at a distance (fov is the vertical angle).
  const up = (z: number) => Math.tan(camera.fov / 2) * z;
  const edge = (z: number) => up(z) * scene.getEngine().getAspectRatio(camera);

  it('keeps a body half off each edge of the view', () => {
    for (const z of [3, 12, 60]) {
      expect(touches(edge(z), 0, z)).toBe(true);
      expect(touches(-edge(z), 0, z)).toBe(true);
      // Above and below: standing on a roof over the view's top, in a ditch under its bottom.
      expect(touches(0, 1.6 + up(z), z)).toBe(true);
      expect(touches(0, 1.6 - up(z) - 1.5, z)).toBe(true);
    }
  });

  it('keeps a long sniper at range, and leaves out bodies behind and well off to the side', () => {
    expect(touches(5, 0, 180)).toBe(true);
    expect(touches(0, 0, -4)).toBe(false);
    // (Clear of the edge by the box's half width, measured at its far side.)
    const clear = edge(10 + b.half) + b.half + 0.2;
    expect(touches(clear, 0, 10)).toBe(false);
    expect(touches(-clear, 0, 10)).toBe(false);
    // Just over the top of the view (on a high roof), and well under it.
    expect(touches(0, 1.6 + up(10 + b.half) + b.down + 0.2, 10)).toBe(false);
    // Right beside the camera: its box reaches into the near view.
    expect(touches(1.5, 0, 0)).toBe(true);
  });
});

describe('per-camera body culling: the candidates', () => {
  it('each camera leaves out the skinned meshes of the bodies outside its view, nothing else', () => {
    const scene = new Scene(new NullEngine());
    const cull = new BodyCull();
    selectLiveCandidates(scene, false, cull);
    const camera = new FreeCamera('cam', new Vector3(0, 1.6, 0), scene);
    camera.setTarget(new Vector3(0, 1.6, 10));
    const make = (name: string, x: number, z: number) => {
      const root = new TransformNode(name, scene);
      root.position.set(x, 0, z);
      const holder = new TransformNode(`${name}_char`, scene);
      holder.parent = root;
      const body = CreateBox(`${name}_body`, { width: 1.8, height: 1.8, depth: 0.4 }, scene);
      body.parent = holder;
      body.position.y = 0.9;
      body.skeleton = new Skeleton(`${name}_s`, `${name}_s`, scene);
      body.alwaysSelectAsActiveMesh = true;
      const gun = CreateBox(`${name}_gun`, { size: 0.2 }, scene);
      gun.parent = root;
      gun.alwaysSelectAsActiveMesh = true; // (even drawn without a test, only skinned meshes are left out)
      return { root, ext: measureBody([body], root)! };
    };
    const front = make('front', 0, 10);
    const behind = make('behind', 0, -10);
    const exempt = make('exempt', 0, -12); // a ragdoll, a rider, a seat's own: not placed, always drawn
    const active = () => scene.getActiveMeshes().data.slice(0, scene.getActiveMeshes().length).map((m) => m.name).sort();
    const frame = () => {
      cull.clear();
      for (const b of [front, behind]) cull.place(b.root, b.root.position.x, b.root.position.y, b.root.position.z, b.ext);
      scene.render();
    };
    void exempt;
    frame();
    expect(active()).toEqual(['behind_gun', 'exempt_body', 'exempt_gun', 'front_body', 'front_gun']);
    expect(cull.left).toBe(1);
    // Turned round: the other way.
    camera.setTarget(new Vector3(0, 1.6, -10));
    frame();
    expect(active()).toEqual(['behind_body', 'behind_gun', 'exempt_body', 'exempt_gun', 'front_gun']);
    // Outside a camera's pick (anything else asking for the candidates) every body is there.
    const c = scene.getActiveMeshCandidates();
    expect(c.length).toBe(scene.meshes.length);
    // Nothing placed: nothing left out.
    cull.clear();
    scene.render();
    expect(active()).toHaveLength(6);
    scene.dispose();
  });
});
