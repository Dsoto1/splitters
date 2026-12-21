import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { selectLiveCandidates } from '../src/game/meshSelection.ts';

/**
 * R03 item 2 (core-feel's R03-CULL (i), docs/perf/2026-12-21-r03-cull.md): of ~566 candidates a frame on St. Jasper's,
 * ~340 are frozen meshes outside the camera's frustum, each taken through Babylon's per-mesh work only to be rejected by
 * the same frustum test. While a camera's active meshes are evaluated, those are left off its list (−0.33 ms of cull,
 * V8 headless). Per camera: each seat's evaluation tests its own frustum. Outside an evaluation (a render target without
 * a list of its own: a mirror, a probe) every mesh stays.
 */
function world() {
  const scene = new Scene(new NullEngine());
  const north = new FreeCamera('seat1', new Vector3(0, 0, 0), scene);
  north.setTarget(new Vector3(0, 0, 1));
  const south = new FreeCamera('seat2', new Vector3(0, 0, 0), scene);
  south.setTarget(new Vector3(0, 0, -1));
  const box = (name: string, z: number, frozen: boolean, always = false) => {
    const m = CreateBox(name, { size: 1 }, scene);
    m.position.z = z;
    m.computeWorldMatrix(true);
    if (frozen) m.freezeWorldMatrix();
    m.alwaysSelectAsActiveMesh = always;
    return m;
  };
  box('ahead', 10, true);
  box('behind', -10, true);
  box('movingBehind', -10, false);
  box('alwaysBehind', -10, true, true);
  selectLiveCandidates(scene);
  const names = () => {
    const c = scene.getActiveMeshCandidates();
    return c.data.slice(0, c.length).map((m) => m.name).sort();
  };
  const evaluate = (cam: FreeCamera) => {
    scene.activeCamera = cam;
    scene.setTransformMatrix(cam.getViewMatrix(true), cam.getProjectionMatrix(true));
    scene.onBeforeActiveMeshesEvaluationObservable.notifyObservers(scene);
    const got = names();
    scene.onAfterActiveMeshesEvaluationObservable.notifyObservers(scene);
    return got;
  };
  return { scene, north, south, names, evaluate, box };
}

describe("frozen meshes outside the evaluating camera's frustum are off its candidate list", () => {
  it('one camera: the frozen mesh behind it is left out; a moving one and one always selected stay', () => {
    const { north, evaluate } = world();
    expect(evaluate(north)).toEqual(['ahead', 'alwaysBehind', 'movingBehind']);
  });

  it("two seats: each camera's own frustum (the second seat sees what the first doesn't)", () => {
    const { north, south, evaluate } = world();
    expect(evaluate(north)).toEqual(['ahead', 'alwaysBehind', 'movingBehind']);
    expect(evaluate(south)).toEqual(['alwaysBehind', 'behind', 'movingBehind']);
  });

  it('outside an evaluation (a render target with no list of its own) every mesh stays', () => {
    const { north, evaluate, names } = world();
    evaluate(north);
    expect(names()).toEqual(['ahead', 'alwaysBehind', 'behind', 'movingBehind']);
  });

  it('a frozen mesh given a new position (still frozen, dirty) is left to Babylon, which recomputes it (core-feel)', () => {
    const { scene, north, evaluate } = world();
    const moved = scene.getMeshByName('behind')!;
    moved.position = new Vector3(0, 0, 10);
    // Babylon's own loop: computeWorldMatrix (dirty, so recomputed), then the frustum test.
    expect(moved.isWorldMatrixFrozen).toBe(true);
    expect(evaluate(north)).toContain('behind');
    moved.computeWorldMatrix();
    expect(moved.isInFrustum(scene.frustumPlanes)).toBe(true);
  });

  it("a mesh left off still gets Babylon's ready check, so its shaders compile before it is seen (R03)", () => {
    const { scene, north, evaluate } = world();
    const behind = scene.getMeshByName('behind')!;
    let checks = 0;
    const isReady = behind.isReady.bind(behind);
    behind.isReady = (...a: Parameters<typeof isReady>) => (checks++, isReady(...a));
    expect(evaluate(north)).not.toContain('behind');
    expect(checks).toBe(1);
  });
});
