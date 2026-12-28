import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Animatable } from '@babylonjs/core/Animations/animatable';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { CORE_WEAPONS } from '@tiletrigger/shared';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import type { CharacterInstance, CharacterLibrary } from '../src/content/characters.ts';
import type { CharacterAnimator as Animator } from '../src/game/characterAnimator.ts';
import type { AnimStep } from '../src/game/animLod.ts';

// The library's files come from public/ on disk (the loader is handed their bytes).
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) =>
      real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts),
  };
});

type Jumps = { goToFrame(frame: number, useWeight?: boolean): void; quietJump?: boolean; target: unknown };

/** Where each started clip stands and how much it counts, for a joint every clip moves and one an upper-body mask keeps. */
function books(ch: CharacterInstance): string {
  const at = (g: AnimationGroup, joint: string) => {
    const a = g.animatables.find((x) => (x.target as TransformNode).name === joint);
    return a ? `${a.weight.toFixed(6)}@${a.masterFrame.toFixed(6)}` : '-';
  };
  return [...ch.clips].filter(([, g]) => g.isStarted).map(([name, g]) => `${name} ${at(g, 'pelvis')} ${at(g, 'upperarm_l')}`).join(', ');
}

/** How far all joints turn in a run (radians), the most one turns in a picture, and how often one turns 0.6 or more. */
function jerks(poses: { i: number; pose: number[][] }[]) {
  const out = { turned: 0, worst: 0, hard: 0 };
  for (let n = 1; n < poses.length; n++) {
    const pictures = poses[n]!.i - poses[n - 1]!.i;
    poses[n]!.pose.forEach((p, k) => {
      const was = poses[n - 1]!.pose[k]!;
      const turn = 2 * Math.acos(Math.min(1, Math.abs(p[0]! * was[0]! + p[1]! * was[1]! + p[2]! * was[2]! + p[3]! * was[3]!)));
      out.turned += turn;
      out.worst = Math.max(out.worst, turn / pictures);
      if (turn / pictures > 0.6) out.hard++;
    });
  }
  return out;
}

describe('clips put in step without working out a pose nobody sees (jumpTo)', () => {
  let engine: NullEngine;
  let scene: Scene;
  let lib: CharacterLibrary;
  let CharacterAnimator: typeof Animator;
  const plain = new Set<unknown>();
  let undo = () => {};
  beforeAll(async () => {
    vi.spyOn(BaseTexture.prototype, 'getSize').mockImplementation(function (this: BaseTexture) {
      return /skin_/.test(this.name) ? { width: 1024, height: 1024 } : /hair_/.test(this.name) ? { width: 512, height: 512 } : { width: 256, height: 256 };
    });
    vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(function (this: BaseTexture) {
      const { width, height } = this.getSize();
      return Promise.resolve(new Uint8Array(width * height * 4));
    });
    let patch: () => void;
    ({ CharacterAnimator, patchAnimatables: patch } = await import('../src/game/characterAnimator.ts'));
    patch();
    const proto = Animatable.prototype as unknown as Jumps;
    const jump = proto.goToFrame;
    proto.goToFrame = function (this: Jumps, frame, useWeight) {
      if (plain.has(this.target)) this.quietJump = false;
      jump.call(this, frame, useWeight);
    };
    undo = () => (proto.goToFrame = jump);
    const { CharacterLibrary } = await import('../src/content/characters.ts');
    engine = new NullEngine();
    scene = new Scene(engine);
    scene.useConstantAnimationDeltaTime = true;
    new FreeCamera('cam', new Vector3(0, 1.5, -20), scene).setTarget(new Vector3(0, 1, 0));
    lib = new CharacterLibrary(scene, { atlas: true });
  }, 120000);
  afterAll(() => {
    undo();
    scene.dispose();
    engine.dispose();
    vi.restoreAllMocks();
  });

  /** The same half minute of one body's life, picture by picture: its joints after each evaluated picture, and what moved in the others. */
  const live = async (look: string, asBabylon: boolean) => {
    const steps: AnimStep[] = [
      { ms: 0, frames: 1, detail: 'cached', smooth: false },
      { ms: 1000 / 30, frames: 2, detail: 'cached', smooth: true },
      { ms: 1000 / 15, frames: 4, detail: 'coarse', smooth: true },
    ];
    const ch = await lib.create({ look }, `jump_${asBabylon}`);
    const anim = new CharacterAnimator(scene, ch);
    const gun = new TransformNode('gun', scene);
    gun.rotationQuaternion = Quaternion.Identity();
    anim.hold(gun, CORE_WEAPONS['core.rifle']!.view.hold);
    const joints = [...ch.joints.values()].filter((j) => j.rotationQuaternion);
    plain.clear();
    if (asBabylon) for (const j of ch.joints.values()) plain.add(j);
    const pose = () => joints.map((j) => [...j.rotationQuaternion!.asArray(), ...j.position.asArray()]);
    let clock = 5000;
    const now = vi.spyOn(performance, 'now').mockImplementation(() => clock);
    // (A shot's kick has a little chance in it.)
    const chance = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let state = { speed: 0, moveAngle: 0, airborne: false };
    let step = steps[0]!;
    const poses: { i: number; pose: number[][]; books: string }[] = [];
    const moved = new Set<string>();
    let rested = 0;
    for (let i = 0; i < 1800; i++) {
      clock += 1000 / 60;
      if (i % 23 === 0) state = { speed: [0, 1.5, 3, 5.5, 7.5][Math.floor(rnd() * 5)]!, moveAngle: rnd() < 0.3 ? Math.PI : (rnd() - 0.5) * 2, airborne: rnd() < 0.1 };
      if (i % 60 === 0) step = steps[Math.floor(rnd() * 3)]!;
      const speed = state.speed ? state.speed + Math.sin(i / 9) * 0.6 : 0;
      const shot = rnd() < 0.08;
      const before = pose();
      const ran = anim.stepAt(clock, step, i, 0);
      if (ran) anim.update(1 / 60, { ...state, speed, alive: true, pitch: Math.sin(i / 40) * 0.6, celebrate: false });
      if (shot) anim.trigger('shoot');
      scene.render();
      const after = pose();
      if (ran) poses.push({ i, pose: after, books: books(ch) });
      else {
        rested++;
        after.forEach((p, k) => p.some((v, c) => v !== before[k]![c]) && moved.add(joints[k]!.name));
      }
    }
    now.mockRestore();
    chance.mockRestore();
    anim.dispose();
    ch.dispose();
    return { joints: joints.map((j) => j.name), poses, moved: [...moved], rested };
  };

  it.each(['core.dapper', 'core.dale'])('%s: every clip stands where it did, the joints rest between evaluations, and fades are no less smooth', async (look) => {
    // (The first body made of a look stands a little otherwise in its first pictures: not compared.)
    await live(look, true);
    const quiet = await live(look, false);
    const old = await live(look, true);
    // Between evaluations nothing moves a joint.
    expect(quiet.moved).toEqual([]);
    expect(old.moved.length).toBeGreaterThan(20);
    expect(quiet.poses.length).toBeGreaterThan(600);
    expect(quiet.rested).toBeGreaterThan(300);
    // Every clip stands on the same frame with the same weight in every evaluated picture.
    expect(quiet.poses.map((p) => p.books)).toEqual(old.poses.map((p) => p.books));
    // A clip that starts fades from what its joints hold: the pose last drawn, where Babylon's jumps had left a clip's
    // bare frame. So the two bodies differ a little in fades, and the quiet one must be no less smooth.
    const [q, o] = [jerks(quiet.poses), jerks(old.poses)];
    expect(q.turned).toBeLessThanOrEqual(o.turned);
    expect(q.hard).toBeLessThanOrEqual(o.hard);
    expect(q.worst).toBeLessThanOrEqual(o.worst);
  }, 120000);
});
