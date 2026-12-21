import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
import { Bone } from '@babylonjs/core/Bones/bone';
import { Animation } from '@babylonjs/core/Animations/animation';
import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import '@babylonjs/core/Animations/animatable';
import { Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector';
import { CharacterAnimator } from '../src/game/characterAnimator.ts';
import type { CharacterInstance, Clip } from '../src/content/characters.ts';

/**
 * The T-pose (GPT audit A01, docs/perf/2026-12-15-gpt-audit-review.md): Babylon leaves every clip unplayed until its
 * animation clock has started, and starts it only once no load is pending. A body stepped on such a frame was counted
 * as posed (stepAt) and shown in its bind pose. Now `posed` waits for a frame the scene actually played.
 */
function rig() {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  scene.useConstantAnimationDeltaTime = true;
  const root = new TransformNode('char', scene);
  const joint = (name: string, parent: TransformNode) => {
    const n = new TransformNode(name, scene);
    n.parent = parent;
    n.rotationQuaternion = Quaternion.Identity();
    return n;
  };
  const skRoot = joint('root', root);
  const pelvis = joint('pelvis', skRoot);
  const sk = new Skeleton('sk', 'sk', scene);
  const bRoot = new Bone('root', sk, null, Matrix.Identity());
  const bPelvis = new Bone('pelvis', sk, bRoot, Matrix.Identity());
  bRoot.linkTransformNode(skRoot);
  bPelvis.linkTransformNode(pelvis);
  const mesh = new Mesh('body', scene);
  mesh.parent = root;
  mesh.skeleton = sk;
  // The idle bends the pelvis: a played frame leaves it turned, an unplayed one at rest (the bind pose).
  const clip = (name: string, pitch: number) => {
    const a = new Animation(name, 'rotationQuaternion', 30, Animation.ANIMATIONTYPE_QUATERNION, Animation.ANIMATIONLOOPMODE_CYCLE);
    a.setKeys([
      { frame: 0, value: Quaternion.RotationYawPitchRoll(0, pitch, 0) },
      { frame: 30, value: Quaternion.RotationYawPitchRoll(0, pitch, 0) },
    ]);
    const g = new AnimationGroup(name, scene);
    g.addTargetedAnimation(a, pelvis);
    return g;
  };
  const clips = new Map<Clip, AnimationGroup>([
    ['idle', clip('idle', 0.6)],
    ['aim_idle', clip('aim_idle', 0.6)],
  ]);
  const ch: CharacterInstance = { root, joints: new Map([['root', skRoot], ['pelvis', pelvis]]), clips, meshes: [mesh], body: 'mannequin', hands: {}, dispose: () => scene.dispose() };
  const anim = new CharacterAnimator(scene, ch);
  const state = { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false, stance: 0 };
  /** One frame as GameView and the scene run it: the step, the clips (the scene's animate) and the after-clip work. */
  let t = 0;
  const frame = () => {
    t += 16;
    anim.stepAt(t);
    anim.update(1 / 60, state);
    scene.onBeforeAnimationsObservable.notifyObservers(scene);
    scene.animate();
    scene.onAfterAnimationsObservable.notifyObservers(scene);
  };
  const turned = () => Math.abs(pelvis.rotationQuaternion!.x) > 0.01;
  return { scene, anim, frame, turned };
}

describe('a body counts as posed only once the scene has played its clips (the T-pose, A01)', () => {
  it('stays unposed, and in the bind pose, while a load holds the animation clock', () => {
    const { scene, anim, frame, turned } = rig();
    // A load in flight before the clock ever started (a gun or a prop still streaming in at the match's start).
    const load = {};
    scene.addPendingData(load);
    for (let i = 0; i < 5; i++) frame();
    expect(turned()).toBe(false);
    expect(anim.posed).toBe(false);
    // The load done: the clock starts, the clips play, and only then is it posed.
    scene.removePendingData(load);
    frame();
    expect(turned()).toBe(true);
    expect(anim.posed).toBe(true);
    scene.dispose();
  });

  it('plays from the first frame once the clock is started at the frame start (GameView), loads or not', () => {
    const { scene, anim, frame, turned } = rig();
    scene.addPendingData({});
    // What GameView does before each frame's animations: start the clock if it hasn't started.
    scene.onBeforeAnimationsObservable.add(() => {
      if (!(scene as unknown as { _animationTimeLast?: number })._animationTimeLast) scene.resetLastAnimationTimeFrame();
    });
    frame();
    expect(turned()).toBe(true);
    expect(anim.posed).toBe(true);
    scene.dispose();
  });
});
