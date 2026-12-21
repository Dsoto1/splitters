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
 * R03 item 1 (core-feel's R03-SUSTAIN, docs/perf/2026-12-21-r03-sustain.md): a dead or dormant body (a corpse, a pooled or
 * out-of-view body) kept its after-animation callback on the scene, called every frame to return at once (+68 a frame at
 * St. Jasper's 63, ~0.4 ms). It is off while the body is dead or asleep and back on revive or wake.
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
  const thigh = joint('thigh_l', pelvis);
  const sk = new Skeleton('sk', 'sk', scene);
  const bRoot = new Bone('root', sk, null, Matrix.Identity());
  const bPelvis = new Bone('pelvis', sk, bRoot, Matrix.Identity());
  const bThigh = new Bone('thigh_l', sk, bPelvis, Matrix.Identity());
  bRoot.linkTransformNode(skRoot);
  bPelvis.linkTransformNode(pelvis);
  bThigh.linkTransformNode(thigh);
  const mesh = new Mesh('body', scene);
  mesh.parent = root;
  mesh.skeleton = sk;
  const pose = (name: string, pitch: number) => {
    const a = new Animation(name, 'rotationQuaternion', 30, Animation.ANIMATIONTYPE_QUATERNION, Animation.ANIMATIONLOOPMODE_CYCLE);
    a.setKeys([
      { frame: 0, value: Quaternion.RotationYawPitchRoll(0, pitch, 0) },
      { frame: 30, value: Quaternion.RotationYawPitchRoll(0, pitch, 0) },
    ]);
    const g = new AnimationGroup(name, scene);
    g.addTargetedAnimation(a, thigh);
    return g;
  };
  const clips = new Map<Clip, AnimationGroup>([
    ['idle', pose('idle', 0)],
    ['aim_idle', pose('aim_idle', 0)],
    ['crouch_idle', pose('crouch_idle', 1.2)],
  ]);
  const ch: CharacterInstance = { root, joints: new Map([['root', skRoot], ['pelvis', pelvis], ['thigh_l', thigh]]), clips, meshes: [mesh], body: 'mannequin', hands: {}, dispose: () => scene.dispose() };
  const anim = new CharacterAnimator(scene, ch);
  const state = (stance: number) => ({ speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false, stance });
  const frame = (dt: number, stance: number) => {
    anim.update(dt, state(stance));
    scene.animate();
    scene.incrementRenderId();
    sk.prepare();
  };
  const bend = () => {
    const q = Quaternion.FromRotationMatrix(Matrix.FromArray((sk as unknown as { _transformMatrices: Float32Array })._transformMatrices, 16 * 2));
    return 2 * Math.acos(Math.min(1, Math.abs(q.w)));
  };
  return { scene, anim, clips, frame, bend };
}

// (Babylon takes an observer off a tick later: one marked to go counts as gone.)
const listeners = (scene: Scene) => (scene.onAfterAnimationsObservable as unknown as { observers: { _willBeUnregistered?: boolean }[] }).observers.filter((o) => !o._willBeUnregistered).length;
const dead = { speed: 0, moveAngle: 0, airborne: false, alive: false, pitch: 0, celebrate: false, stance: 0 };
const live = { ...dead, alive: true };

describe('a body nobody needs posed has no after-animation callback', () => {
  it('off while asleep, back on waking; off while dead, back on revive', () => {
    const { scene, anim, frame } = rig();
    for (let i = 0; i < 5; i++) frame(1 / 60, 0);
    const base = listeners(scene);
    expect(base).toBeGreaterThan(0);
    anim.setDormant(true);
    expect(listeners(scene)).toBe(base - 1);
    anim.setDormant(false);
    expect(listeners(scene)).toBe(base);
    anim.update(1 / 60, dead);
    scene.animate();
    expect(listeners(scene)).toBe(base - 1);
    anim.setDormant(true);
    anim.setDormant(false);
    expect(listeners(scene)).toBe(base - 1);
    anim.update(1 / 60, live);
    expect(listeners(scene)).toBe(base);
    anim.dispose();
    expect(listeners(scene)).toBe(base - 1);
  });
});
