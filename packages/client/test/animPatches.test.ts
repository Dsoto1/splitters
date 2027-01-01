import { beforeAll, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Animation } from '@babylonjs/core/Animations/animation';
import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import '@babylonjs/core/Animations/animatable';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { installAnimationPatches, trackAnimatedTargets } from '../src/game/animPatches.ts';

/**
 * The list of running animations (game/animPatches.ts): a clip's own are cut out of it in one piece as it stops, and nothing is sorted as one starts. Two scenes go through the same starts and
 * stops, one the engine's own way (not marked with trackAnimatedTargets): the same animations stand on both lists in the same order, and the joints stand alike.
 */

const BODIES = 6;
const JOINTS = 9;
type List = { target: TransformNode; playOrder: number }[];
const running = (s: Scene) => (s as unknown as { _activeAnimatables: List })._activeAnimatables;
const names = (s: Scene) => running(s).map((a) => a.target.name);

function world(track: boolean) {
  const scene = new Scene(new NullEngine());
  if (track) trackAnimatedTargets(scene);
  scene.useConstantAnimationDeltaTime = true;
  new FreeCamera('cam', new Vector3(0, 0, -10), scene);
  const groups: AnimationGroup[] = [];
  const joints: TransformNode[] = [];
  for (let b = 0; b < BODIES; b++) {
    const own = Array.from({ length: JOINTS }, (_, j) => {
      const n = new TransformNode(`b${b}j${j}`, scene);
      n.rotationQuaternion = Quaternion.Identity();
      return n;
    });
    joints.push(...own);
    for (let c = 0; c < 4; c++) {
      const g = new AnimationGroup(`b${b}c${c}`, scene, 1);
      own.forEach((n, j) => {
        const a = new Animation(`b${b}c${c}j${j}`, 'rotationQuaternion', 60, Animation.ANIMATIONTYPE_QUATERNION);
        a.setKeys([0, 20 + j].map((frame) => ({ frame, value: Quaternion.FromEulerAngles(0.1 * c + frame / 40, j / 9, b / 7) })));
        g.addTargetedAnimation(a, n);
      });
      groups.push(g);
    }
  }
  return { scene, groups, joints };
}

describe('starting and stopping clips among many', () => {
  beforeAll(() => installAnimationPatches());

  it('leaves the same list and the same joints as the engine does, start by start', () => {
    vi.spyOn(performance, 'now').mockReturnValue(1000);
    const [ours, theirs] = [world(true), world(false)];
    let seed = 7;
    const pick = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    let stops = 0;
    for (let i = 0; i < 600; i++) {
      const g = pick(ours.groups.length);
      const what = pick(8);
      for (const w of [ours, theirs]) {
        const clip = w.groups[g]!;
        // (Two kinds let their joints end one by one: played once, their joints have clips of different lengths.)
        if (what < 3) clip.start(what > 0, 1 + what / 3);
        else if (what < 6) {
          if (w === ours && clip.isStarted) stops++;
          clip.stop(what === 5);
        } else if (what === 6) clip.pause();
        else clip.weight = (i % 5) / 4;
      }
      if (i % 3 === 0) for (const w of [ours, theirs]) w.scene.render();
      expect(names(ours.scene)).toEqual(names(theirs.scene));
      expect(ours.groups.map((x) => [x.isStarted, x.isPlaying, x.animatables.length])).toEqual(theirs.groups.map((x) => [x.isStarted, x.isPlaying, x.animatables.length]));
      ours.joints.forEach((n, k) => expect(n.rotationQuaternion!.asArray()).toEqual(theirs.joints[k]!.rotationQuaternion!.asArray()));
    }
    expect(stops).toBeGreaterThan(80);
    vi.restoreAllMocks();
  });

  it('without a look at the others: a stop reads only its own, a start sorts nothing', () => {
    const w = world(true);
    for (const g of w.groups) g.start(true);
    const list = running(w.scene);
    let read = 0;
    for (const a of list as unknown as { _runtimeAnimations: unknown[] }[]) {
      const own = a._runtimeAnimations;
      Object.defineProperty(a, '_runtimeAnimations', { get: () => (read++, own) });
    }
    const sorted = vi.spyOn(list, 'sort');
    w.groups[5]!.stop();
    w.groups[5]!.start(true);
    expect(read).toBeLessThan(JOINTS * 6);
    expect(sorted).not.toHaveBeenCalled();
    expect(list.length).toBe(w.groups.length * JOINTS);
  });

  it('a clip with a play order of its own still comes in its place', () => {
    const w = world(true);
    w.groups[0]!.playOrder = 2;
    for (const g of w.groups.slice(0, 4)) g.start(true);
    expect(names(w.scene).slice(-JOINTS)).toEqual(w.joints.slice(0, JOINTS).map((n) => n.name));
    expect(running(w.scene).map((a) => a.playOrder)).toEqual([...Array(JOINTS * 3).fill(0), ...Array(JOINTS).fill(2)]);
  });

  it('what a listener starts as a clip stops goes on the list', () => {
    const w = world(true);
    w.groups[0]!.start(true);
    w.groups[1]!.start(true);
    w.groups[0]!.onAnimationGroupEndObservable.addOnce(() => w.groups[2]!.start(true));
    w.groups[0]!.stop();
    expect(running(w.scene).length).toBe(JOINTS * 2);
    expect(w.groups[2]!.isStarted).toBe(true);
  });
});
