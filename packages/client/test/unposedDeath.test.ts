/**
 * A fighter killed before their first pose. A crowd that comes into view is posed over a few frames and each model is held hidden until
 * its turn (no T-poses); one killed in that moment was handed over as a fallen body still hidden, and nothing showed it again.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { GameView } from '../src/game/view.ts';
import { CharacterAnimator } from '../src/game/characterAnimator.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** A fighter `z` metres off, their model still waiting for its first pose or not, dies. */
function dies(z: number, awaitingPose: boolean, culled = false) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const camera = new FreeCamera('eye', new Vector3(0, 1.6, 0), scene);
  camera.setTarget(new Vector3(0, 1.6, 10));
  const root = new TransformNode('avatar', scene);
  root.position.set(0, 0, z);
  root.setEnabled(!culled);
  const model = new TransformNode('model', scene);
  model.parent = root;
  model.setEnabled(!awaitingPose);
  const fell: string[] = [];
  const anim = Object.assign(Object.create(CharacterAnimator.prototype) as CharacterAnimator, {
    ch: { root: model, joints: new Map() }, skelRoot: model, setDormant: () => undefined,
    ragdoll: (limbs: string) => void fell.push(limbs), lieDown: () => void fell.push('laid'),
  });
  const a = { root, anim, vel: { x: 0, z: 0 }, awaitingPose, culled };
  const view = Object.assign(Object.create(GameView.prototype) as object, {
    scene, seats: [{ camera }], physics: { raycast: () => null, steps: 0 }, pushes: new Map(), deathPush: new Map(), avatars: new Map(), corpses: [],
    ragdollTiers: { full: 0, cheap: 0, posed: 0 }, worldEye: () => camera.position, worldPlanes: () => [],
  }) as unknown as { startRagdoll(slot: number, a: object, planes: null): void; lastDeath: { tier: string } };
  view.startRagdoll(3, a, null);
  return { a, model, shown: model.isEnabled(), fell, tier: view.lastDeath.tier };
}

describe('killed before the first pose', () => {
  it('the body is seen, near and far, and in view or out of it', () => {
    for (const z of [4, 30, 200]) for (const culled of [false, true]) {
      const { shown, a } = dies(z, true, culled);
      expect(shown, `${z} m`).toBe(true);
      expect(a.awaitingPose).toBe(false);
    }
  });

  it('its limbs fall in the death’s pose, not flung out from the rest pose; one posed before falls as ever', () => {
    expect(dies(4, true)).toMatchObject({ fell: ['limp'], tier: 'cheap' });
    expect(dies(4, false)).toMatchObject({ fell: ['stop'], tier: 'full' });
  });
});
