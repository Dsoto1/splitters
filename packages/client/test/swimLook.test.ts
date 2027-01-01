import { AnimationGroup, Animation, CreateBox, NullEngine, Quaternion, Scene, TransformNode } from '@babylonjs/core';
import { describe, expect, it } from 'vitest';
import type { CharacterInstance, Clip } from '../src/content/characters.ts';
import { CharacterAnimator } from '../src/game/characterAnimator.ts';

/** A body of two legs (thigh, calf, foot, ball) whose clips hold them straight. */
function body() {
  const scene = new Scene(new NullEngine());
  const root = new TransformNode('char', scene);
  root.parent = new TransformNode('avatar', scene);
  const mesh = CreateBox('body', { size: 0.2 }, scene);
  mesh.parent = root;
  const joints = new Map<string, TransformNode>();
  for (const [side, x] of [['l', -0.1], ['r', 0.1]] as const) {
    let parent: TransformNode = root;
    for (const [n, at] of [['thigh', [x, 0.9, 0]], ['calf', [0, -0.43, 0]], ['foot', [0, -0.4, 0]], ['ball', [0, -0.05, 0.13]]] as const) {
      const j = new TransformNode(`${n}_${side}`, scene);
      j.parent = parent;
      j.position.set(at[0], at[1], at[2]);
      j.rotationQuaternion = Quaternion.Identity();
      joints.set(j.name, (parent = j));
    }
  }
  const clips = new Map<Clip, AnimationGroup>((['idle', 'aim_idle', 'walk', 'run', 'jump_air'] as const).map((c) => {
    const g = new AnimationGroup(c, scene);
    for (const j of joints.values()) {
      const a = new Animation(`${c}_${j.name}`, 'rotationQuaternion', 30, Animation.ANIMATIONTYPE_QUATERNION, Animation.ANIMATIONLOOPMODE_CYCLE);
      a.setKeys([{ frame: 0, value: Quaternion.Identity() }, { frame: 30, value: Quaternion.Identity() }]);
      g.addTargetedAnimation(a, j);
    }
    return [c, g];
  }));
  const ch: CharacterInstance = { root, joints, clips, meshes: [mesh], body: 'female', hands: {}, dispose: () => scene.dispose() };
  const anim = new CharacterAnimator(scene, ch);
  /** How far each knee is ahead of its hip over that many seconds, frame by frame. */
  const knees = (seconds: number, s: { airborne: boolean; swim?: boolean; speed?: number }) => {
    const out: [number, number][] = [];
    for (let i = 0; i < seconds * 30; i++) {
      for (const j of joints.values()) j.rotationQuaternion!.set(0, 0, 0, 1);
      anim.update(1 / 30, { speed: 0, moveAngle: 0, alive: true, pitch: 0, celebrate: false, ...s });
      (anim as unknown as { pose(): void }).pose();
      out.push((['l', 'r'] as const).map((side) => {
        const [hip, knee] = ['thigh', 'calf'].map((n) => joints.get(`${n}_${side}`)!);
        knee!.computeWorldMatrix(true);
        return knee!.getAbsolutePosition().z - hip!.getAbsolutePosition().z;
      }) as [number, number]);
    }
    return out;
  };
  return { scene, clips, knees };
}
const span = (v: number[]) => Math.max(...v) - Math.min(...v);

describe('a swimmer (owner, 2027-01-01)', () => {
  it('treads water at rest and kicks on the move, the legs in turn, in place of the jump held still', () => {
    const { scene, clips, knees } = body();
    knees(1, { airborne: true, swim: true });
    const tread = knees(2, { airborne: true, swim: true });
    expect(clips.get('jump_air')!.isPlaying).toBeFalsy();
    expect(span(tread.map((k) => k[0]))).toBeGreaterThan(0.1);
    // Knees up and ahead, both, treading.
    expect(Math.min(...tread.flat())).toBeGreaterThan(0.05);
    knees(1, { airborne: true, swim: true, speed: 3 });
    const kick = knees(1.5, { airborne: true, swim: true, speed: 3 });
    expect(span(kick.map((k) => k[0]))).toBeGreaterThan(0.3);
    expect(Math.max(...kick.map((k) => Math.sign(k[0]! - 0.02) * Math.sign(k[1]! - 0.02) * Math.min(Math.abs(k[0]! - 0.02), Math.abs(k[1]! - 0.02))))).toBeLessThan(0.05);
    // Out of the water a jump is a jump again, the legs let go.
    knees(1, { airborne: true });
    expect(clips.get('jump_air')!.isPlaying).toBe(true);
    expect(span(knees(1, { airborne: true }).map((k) => k[0]))).toBeLessThan(0.01);
    scene.dispose();
  });
});
