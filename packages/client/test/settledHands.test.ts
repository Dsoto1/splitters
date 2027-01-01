import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { CORE_WEAPONS } from '@tiletrigger/shared';
import type { CharacterLibrary } from '../src/content/characters.ts';
import type { CharacterAnimator as Animator } from '../src/game/characterAnimator.ts';

/**
 * The hands are placed under a chest that stands still meanwhile, so a look at a finger needn't go on up through the
 * spine and the body's holders (freshWorld.ts settledUnder; docs/perf/2026-12-28-parts-at-rest): every joint and the gun
 * come out as when every look climbs to the top.
 */
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: (src: string, scene: Scene, opts: object) =>
      real.LoadAssetContainerAsync(new Uint8Array(readFileSync(PUBLIC + src.replace(/\?.*$/, '').replace(/^\//, ''))), scene, opts),
  };
});
const how = vi.hoisted(() => ({ settle: true, settled: 0 }));
vi.mock('../src/game/freshWorld.ts', async (orig) => {
  const real = (await orig()) as typeof import('../src/game/freshWorld.ts');
  return {
    ...real,
    settledUnder: (base: TransformNode, work: () => void) => {
      how.settled++;
      if (how.settle) real.settledUnder(base, work);
      else work();
    },
  };
});

describe('hands placed under a settled chest', () => {
  let engine: NullEngine;
  let scene: Scene;
  let lib: CharacterLibrary;
  let CharacterAnimator: typeof Animator;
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
    const { CharacterLibrary } = await import('../src/content/characters.ts');
    engine = new NullEngine();
    scene = new Scene(engine);
    scene.useConstantAnimationDeltaTime = true;
    new FreeCamera('cam', new Vector3(0, 1.5, -20), scene).setTarget(new Vector3(0, 1, 0));
    lib = new CharacterLibrary(scene, { atlas: true });
  }, 120000);
  afterAll(() => {
    scene.dispose();
    engine.dispose();
    vi.restoreAllMocks();
  });

  /** Some seconds of a body with a gun, walking, turning and aiming about: every joint's place and the gun's, picture by picture. */
  const live = async (look: string, weapon: string, settle: boolean) => {
    how.settle = settle;
    how.settled = 0;
    const ch = await lib.create({ look }, `hands_${settle}`);
    const anim = new CharacterAnimator(scene, ch);
    const gun = new TransformNode('gun', scene);
    gun.rotationQuaternion = Quaternion.Identity();
    anim.hold(gun, CORE_WEAPONS[weapon]!.view.hold);
    const joints = [...ch.joints.values()];
    let clock = 5000;
    const now = vi.spyOn(performance, 'now').mockImplementation(() => clock);
    const chance = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const out: number[][] = [];
    for (let i = 0; i < 240; i++) {
      clock += 1000 / 60;
      ch.root.position.set(Math.sin(i / 30) * 3, 0, i / 40);
      ch.root.rotation.y = i / 25;
      const speed = [0, 3, 5.5][Math.floor(i / 40) % 3]!;
      if (anim.stepAt(clock, { ms: 0, frames: 1, detail: 'full', smooth: false }, i, 0)) anim.update(1 / 60, { speed, moveAngle: Math.sin(i / 17), airborne: i % 90 > 80, alive: true, pitch: Math.sin(i / 20) * 0.8, celebrate: false });
      if (i % 13 === 0) anim.trigger('shoot');
      if (i === 150) anim.trigger('reload');
      scene.render();
      out.push([...joints, gun].flatMap((n) => [...n.computeWorldMatrix(true).asArray()]));
    }
    now.mockRestore();
    chance.mockRestore();
    anim.dispose();
    ch.dispose();
    gun.dispose();
    return { out, settled: how.settled };
  };

  it.each([
    ['core.dale', 'core.rifle'],
    ['core.dapper', 'core.pistol'],
    ['core.dale', 'core.shotgun'],
  ])('%s with %s: the same, to the last bit', async (look, weapon) => {
    await live(look, weapon, true);
    const [short, whole] = [await live(look, weapon, true), await live(look, weapon, false)];
    expect(short.settled).toBeGreaterThan(200);
    let worst = 0;
    short.out.forEach((p, i) => p.forEach((v, k) => (worst = Math.max(worst, Math.abs(v - whole.out[i]![k]!)))));
    expect(worst).toBe(0);
  }, 120000);

  it('a joint keeps its turn in one object of its own, never a clip\'s', async () => {
    const ch = await lib.create({ look: 'core.dale' }, 'own');
    const anim = new CharacterAnimator(scene, ch);
    const gun = new TransformNode('gun', scene);
    gun.rotationQuaternion = Quaternion.Identity();
    anim.hold(gun, CORE_WEAPONS['core.rifle']!.view.hold);
    const pose = () => {
      anim.update(1 / 60, { speed: 3, moveAngle: 0, airborne: false, alive: true, pitch: 0.2, celebrate: false });
      scene.render();
      return ['upperarm_r', 'lowerarm_r', 'hand_r', 'upperarm_l', 'lowerarm_l', 'hand_l'].map((n) => ch.joints.get(n)!.rotationQuaternion!);
    };
    for (let i = 0; i < 20; i++) pose();
    const [one, two] = [pose(), pose()];
    one.forEach((q, i) => expect(two[i]).toBe(q));
    expect(gun.rotationQuaternion).toBe(((q) => (pose(), q))(gun.rotationQuaternion));
    const clips = new Set(scene.animatables.flatMap((a) => a.getAnimations().map((r) => r.currentValue as unknown)));
    expect(clips.size).toBeGreaterThan(50);
    for (const q of pose()) expect(clips.has(q)).toBe(false);
    anim.dispose();
    ch.dispose();
    gun.dispose();
  }, 60000);
});
