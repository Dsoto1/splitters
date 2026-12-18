import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { SMOKE, ZONE_KINDS, type ZoneSnapshot } from '@tiletrigger/shared';
import { SMOKE_PUFFS, ZoneVisuals, billboardTurn, smokePuffMatrix } from '../src/game/arsenalVisuals.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

// The smoke's puff texture is drawn on a canvas (arsenalVisuals.ts smokeTexture): a do-nothing one under Node.
const noop2d = (): unknown => new Proxy(() => noop2d(), { get: (_t, k) => (k === 'then' ? undefined : noop2d()), set: () => true });
(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas ??= class {
  constructor(
    public width: number,
    public height: number,
  ) {}
  getContext(): unknown {
    return noop2d();
  }
};

function scene(rightHanded = false): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  s.useRightHandedSystem = rightHanded;
  const cam = new FreeCamera('cam', new Vector3(3, 4, -12), s);
  cam.setTarget(new Vector3(1, 1, 2));
  s.activeCamera = cam;
  return s;
}

/**
 * The cloud as it was drawn before: a root at `at` scaled to the radius (squashed) and slowly turning, every puff a
 * camera-facing plane of its size under it, breathing and spinning. Babylon's own world matrices for them.
 */
function oldPuffs(s: Scene, at: Vector3, radius: number, t: number): Matrix[] {
  const root = new TransformNode('zone_smoke', s);
  root.position.copyFrom(at);
  root.scaling.set(radius, radius * SMOKE.squash, radius);
  root.rotation.y = t * 0.05;
  const planes: Mesh[] = [];
  for (const [i, [x, y, z, size]] of SMOKE_PUFFS.entries()) {
    const puff = CreatePlane(`smoke${i}`, { size }, s);
    puff.billboardMode = TransformNode.BILLBOARDMODE_ALL;
    puff.position.set(x, y + SMOKE.rise, z);
    puff.parent = root;
    puff.scaling.setAll(1 + Math.sin(t * 0.6 + i * 1.3) * 0.05);
    puff.rotation.z = (i % 2 ? 1 : -1) * t * 0.08 + i;
    planes.push(puff);
  }
  root.computeWorldMatrix(true);
  // A plane of `size` is the unit plane scaled by it first.
  const out = planes.map((p, i) => Matrix.Scaling(SMOKE_PUFFS[i]![3], SMOKE_PUFFS[i]![3], SMOKE_PUFFS[i]![3]).multiply(p.computeWorldMatrix(true)));
  root.dispose();
  return out;
}

function same(a: Matrix, b: Matrix): void {
  const x = a.asArray();
  const y = b.asArray();
  for (let k = 0; k < 16; k++) expect(x[k]).toBeCloseTo(y[k]!, 4);
}

describe('smoke puffs as thin instances (arsenalVisuals.ts)', () => {
  it('places every puff where Babylon put its billboard plane, for any camera, time and size', () => {
    for (const rightHanded of [false, true]) {
      const s = scene(rightHanded);
      const cam = s.activeCamera as FreeCamera;
      for (const [eye, t, radius] of [
        [new Vector3(3, 4, -12), 0.3, 2],
        [new Vector3(-8, 1.6, 5), 17.2, 5.5],
        [new Vector3(1, 30, 1.2), 403.9, 0.8],
      ] as const) {
        cam.position.copyFrom(eye);
        cam.setTarget(new Vector3(1, 1, 2));
        cam.getViewMatrix(true);
        const at = new Vector3(1, 0.5, 2);
        const old = oldPuffs(s, at, radius, t);
        const turn = billboardTurn(cam);
        // The new puff is the unit plane; the old one was a plane of its size: the same once the size is in both.
        for (let i = 0; i < SMOKE_PUFFS.length; i++) same(smokePuffMatrix(i, t, at, new Vector3(radius, radius * SMOKE.squash, radius), turn, new Matrix()), old[i]!);
      }
    }
  });

  it('draws a cloud as one mesh of 22 thin instances, faded as it thins, gone with the cloud', () => {
    const s = scene();
    const z = new ZoneVisuals(s);
    const smoke = ZONE_KINDS.indexOf('smoke');
    const snap = (x: number, left: number) => [smoke, x, 0, 2, 4, left] as unknown as ZoneSnapshot;
    z.apply([snap(1, 10), snap(9, 1.25)], 1000);
    const meshes = s.meshes.filter((m) => m.name.startsWith('zone_smoke') || /^smoke\d/.test(m.name)) as Mesh[];
    expect(meshes.length).toBe(2);
    for (const m of meshes) expect(m.thinInstanceCount).toBe(SMOKE_PUFFS.length);
    expect(meshes[0]!.visibility).toBe(1);
    expect(meshes[1]!.visibility).toBeCloseTo(0.5, 5);
    // Picking the frame's meshes writes the puffs for the camera drawing it.
    s.onBeforeActiveMeshesEvaluationObservable.notifyObservers(s);
    const zone = [...(z as unknown as { zones: Map<string, { t: number; root: TransformNode; puffData: Float32Array }> }).zones.values()][0]!;
    const turn = billboardTurn(s.activeCamera!);
    for (let i = 0; i < SMOKE_PUFFS.length; i++) {
      same(Matrix.FromArray(zone.puffData, i * 16), smokePuffMatrix(i, zone.t, zone.root.position, zone.root.scaling, turn, new Matrix()));
    }
    // Its bounds take in the cloud (culled and sorted where it is).
    const box = meshes[0]!.getBoundingInfo().boundingBox;
    expect(box.minimumWorld.x).toBeLessThan(1 - 2);
    expect(box.maximumWorld.x).toBeGreaterThan(1 + 2);
    z.apply([snap(1, 9.9)], 1100);
    expect(meshes[1]!.isDisposed()).toBe(true);
    expect(meshes[0]!.isDisposed()).toBe(false);
    z.apply([], 1200);
    expect(meshes[0]!.isDisposed()).toBe(true);
  });
});

describe('the performance overlay counts smoke clouds (SAF01: its effect count left them out)', () => {
  it('a smoke cloud on the ground is an effect while it is drawn, and none once it has gone', () => {
    const s = scene();
    const z = new ZoneVisuals(s);
    const snap = (x: number, left: number) => [ZONE_KINDS.indexOf('smoke'), x, 0, 2, 4, left] as unknown as ZoneSnapshot;
    expect(z.effectCount()).toBe(0);
    z.apply([snap(1, 10), snap(9, 1.25)], 1000);
    expect(z.effectCount()).toBe(2);
    z.apply([], 1200);
    expect(z.effectCount()).toBe(0);
  });
});
