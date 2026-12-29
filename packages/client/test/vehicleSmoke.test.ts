import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import '@babylonjs/core/Meshes/instancedMesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ImpactVisuals, VEHICLE_SMOKE } from '../src/game/impactVisuals.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

// The soft picture is drawn on a canvas: a do-nothing one under Node.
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

function visuals(): { scene: Scene; impacts: ImpactVisuals } {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  scene.activeCamera = new FreeCamera('cam', new Vector3(0, 1, -5), scene);
  return { scene, impacts: new ImpactVisuals(scene, () => null) };
}
const shown = (scene: Scene) => scene.meshes.filter((m) => m.name.startsWith('smokePuff') && m.isEnabled() && m.visibility > 0);

describe("a damaged vehicle's light smoke (SEAT-SMOKE-BALLS)", () => {
  it('is a soft card turned to the camera that cuts nothing behind it, not a ball', () => {
    const { scene, impacts } = visuals();
    impacts.smoke({ x: 0, y: 2, z: 0 }, VEHICLE_SMOKE, 1, 1.8, 1.6);
    impacts.update(0.3);
    const [card, ...more] = shown(scene);
    expect(more).toHaveLength(0);
    expect(card!.billboardMode).toBe(TransformNode.BILLBOARDMODE_ALL);
    expect(card!.getTotalVertices()).toBe(4);
    const mat = card!.material as StandardMaterial;
    expect(mat.diffuseTexture).toBeTruthy();
    expect(mat.useAlphaFromDiffuseTexture).toBe(true);
    expect(mat.disableDepthWrite).toBe(true);
  });

  it('comes up softly, rises, grows, and its card is used again when it is gone', () => {
    const { scene, impacts } = visuals();
    impacts.smoke({ x: 0, y: 2, z: 0 }, VEHICLE_SMOKE, 1, 1.8, 1.6);
    impacts.update(0.02);
    const card = scene.meshes.find((m) => m.name.startsWith('smokePuff') && m.isEnabled())!;
    expect(card.visibility).toBeLessThan(0.2);
    const small = card.scaling.x;
    impacts.update(0.5);
    expect(card.visibility).toBeGreaterThan(0.5);
    expect(card.position.y).toBeGreaterThan(2.3);
    expect(card.scaling.x).toBeGreaterThan(small);
    impacts.update(2);
    expect(shown(scene)).toHaveLength(0);
    const count = scene.meshes.length;
    impacts.smoke({ x: 5, y: 2, z: 0 }, VEHICLE_SMOKE, 1, 1.8, 1.6);
    expect(scene.meshes.length).toBe(count);
  });
});
