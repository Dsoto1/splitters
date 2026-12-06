import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Animation } from '@babylonjs/core/Animations/animation';
import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import '@babylonjs/core/Animations/animatable';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { CharacterAnimator } from '../src/game/characterAnimator.ts';
import type { CharacterInstance, Clip } from '../src/content/characters.ts';

/**
 * A rider's hips rest on the cushion whatever its rig's hip height, also when its first evaluated frame is already
 * seated (a bot far off, its animation asleep, put straight into a seat): the hip height is measured seated too.
 * Before, such a body kept the default 0.95 m: a shorter rig sank into the cushion (e2e vehicles, "riders are drawn
 * sitting on their seats", hips 0 to -0.31 m on CI; docs/FLAKES.md).
 */
function body(hip: number) {
  const scene = new Scene(new NullEngine());
  new FreeCamera('cam', new Vector3(0, 1, -5), scene);
  const holder = new TransformNode('avatar', scene);
  const root = new TransformNode('char', scene);
  root.parent = holder;
  const mesh = CreateBox('body', { width: 0.2, depth: 0.2, height: 0.9 }, scene);
  mesh.position.y = 0.45;
  mesh.parent = root;
  // (Fitted as view.ts does: the model's 0.9 m rest height to 1.8 m.)
  root.scaling.setAll(2);
  const pelvis = new TransformNode('pelvis', scene);
  pelvis.parent = root;
  const thigh = new TransformNode('thigh_l', scene);
  thigh.parent = pelvis;
  // The hip joint `hip` m over the feet, once fitted.
  thigh.position.y = hip / 2;
  thigh.rotationQuaternion = Quaternion.Identity();
  const spine = new TransformNode('spine_01', scene);
  spine.parent = pelvis;
  spine.rotationQuaternion = Quaternion.Identity();
  const clip = (name: string) => {
    const g = new AnimationGroup(name, scene);
    const a = new Animation(`${name}_t`, 'rotationQuaternion', 30, Animation.ANIMATIONTYPE_QUATERNION, Animation.ANIMATIONLOOPMODE_CYCLE);
    a.setKeys([
      { frame: 0, value: Quaternion.Identity() },
      { frame: 30, value: Quaternion.Identity() },
    ]);
    g.addTargetedAnimation(a, thigh);
    return g;
  };
  const clips = new Map<Clip, AnimationGroup>((['idle', 'aim_idle', 'walk', 'run'] as const).map((c) => [c, clip(c)]));
  const joints = new Map([
    ['pelvis', pelvis],
    ['thigh_l', thigh],
    ['spine_01', spine],
  ]);
  const ch: CharacterInstance = { root, joints, clips, meshes: [mesh], body: 'female', hands: {}, dispose: () => scene.dispose() };
  const anim = new CharacterAnimator(scene, ch);
  const state = { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false, stance: 0 as const, seated: false };
  /** `seconds` of frames: the animator's update, then the scene's frame (the clips, then the after-clip work). */
  const run = (seconds: number, s: Partial<typeof state> = {}) => {
    for (let i = 0; i < seconds * 60; i++) {
      anim.update(1 / 60, { ...state, ...s });
      scene.render();
    }
  };
  /** The hip joint's height over the root's place standing (the cushion, seated). */
  const hipOverFeet = () => {
    root.computeWorldMatrix(true);
    pelvis.computeWorldMatrix(true);
    return thigh.computeWorldMatrix(true).getTranslation().y;
  };
  return { scene, run, hipOverFeet, pelvis };
}

describe('a rider sits on the cushion whatever its hip height', () => {
  for (const hip of [0.75, 0.86, 1.05]) {
    it(`a rig with its hips ${hip} m up, seated from its first frame, rests them SIT_CLEAR (0.09 m) over the cushion`, () => {
      const first = body(hip);
      first.run(1, { seated: true });
      expect(first.hipOverFeet()).toBeCloseTo(0.09, 3);
      first.scene.dispose();
      // The same as one that stood first and then sat down.
      const stood = body(hip);
      stood.run(0.5);
      expect(stood.hipOverFeet()).toBeCloseTo(hip, 3);
      stood.run(1, { seated: true });
      expect(stood.hipOverFeet()).toBeCloseTo(0.09, 3);
      stood.scene.dispose();
      // And one first measured mid-stride (its hips 6 cm lower than the pose it then sits in).
      const strode = body(hip);
      strode.pelvis.position.y = -0.03;
      strode.run(0.5);
      strode.pelvis.position.y = 0;
      strode.run(1, { seated: true });
      expect(strode.hipOverFeet()).toBeCloseTo(0.09, 2);
      strode.scene.dispose();
    });
  }
});
