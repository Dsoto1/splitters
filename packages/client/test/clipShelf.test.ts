import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { RuntimeAnimation } from '@babylonjs/core/Animations/runtimeAnimation';
import { CORE_WEAPONS } from '@tiletrigger/shared';
import type { Animation } from '@babylonjs/core/Animations/animation';
import type { CharacterLibrary } from '../src/content/characters.ts';
import type { CharacterAnimator as Animator } from '../src/game/characterAnimator.ts';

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

// (The saving is asked for each time: turned off here for the body the other is compared with.)
let shelf = true;
vi.mock('../src/game/perfSwitches.ts', async (orig) => {
  const real = (await orig()) as typeof import('../src/game/perfSwitches.ts');
  return { ...real, perfOn: (name: Parameters<typeof real.perfOn>[0]) => (name === 'clipshelf' ? shelf : real.perfOn(name)) };
});

describe('clips kept on the shelf (clipshelf)', () => {
  let engine: NullEngine;
  let scene: Scene;
  let lib: CharacterLibrary;
  let CharacterAnimator: typeof Animator;
  let made = 0;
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
    const { CharacterLibrary } = await import('../src/content/characters.ts');
    engine = new NullEngine();
    scene = new Scene(engine);
    scene.useConstantAnimationDeltaTime = true;
    new FreeCamera('cam', new Vector3(0, 1.5, -20), scene).setTarget(new Vector3(0, 1, 0));
    lib = new CharacterLibrary(scene, { atlas: true });
    // How many playbacks are made: each begins by reading what its joint holds.
    const proto = RuntimeAnimation.prototype as unknown as { _getOriginalValues(i?: number): void };
    const read = proto._getOriginalValues;
    proto._getOriginalValues = function (i) {
      made++;
      read.call(this, i);
    };
    undo = () => (proto._getOriginalValues = read);
  }, 120000);
  afterAll(() => {
    undo();
    scene.dispose();
    engine.dispose();
    vi.restoreAllMocks();
  });

  /** A body's minute, picture by picture: it walks, stands, jumps, crouches, shoots, falls asleep, dies and stands again. */
  const live = async (look: string, on: boolean) => {
    shelf = on;
    const ch = await lib.create({ look }, `shelf_${on}`);
    const anim = new CharacterAnimator(scene, ch);
    const inner = anim as unknown as { die(): void; revive(): void };
    const gun = new TransformNode('gun', scene);
    gun.rotationQuaternion = Quaternion.Identity();
    anim.hold(gun, CORE_WEAPONS['core.rifle']!.view.hold);
    const joints = [...ch.joints.values()].filter((j) => j.rotationQuaternion);
    let clock = 5000;
    const now = vi.spyOn(performance, 'now').mockImplementation(() => clock);
    const chance = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let state = { speed: 0, moveAngle: 0, airborne: false, crouch: false };
    const poses: number[][] = [];
    const lists: string[] = [];
    let alive = true;
    const from = made;
    for (let i = 0; i < 3560; i++) {
      clock += 1000 / 60;
      if (i % 47 === 0) state = { speed: [0, 0, 1.5, 3, 5.5, 7.5][Math.floor(rnd() * 6)]!, moveAngle: rnd() < 0.3 ? Math.PI : (rnd() - 0.5) * 2, airborne: rnd() < 0.1, crouch: rnd() < 0.2 };
      // Dead for two seconds now and then, then the same body again.
      if (i % 700 === 600) inner.die();
      if (i % 700 === 600) alive = false;
      if (i > 700 && i % 700 === 20 && !alive) {
        inner.revive();
        alive = true;
      }
      // Asleep out of sight for a second, its clips off the scene's list.
      if (alive && i % 700 === 300) anim.setDormant(true);
      if (i % 700 === 360) anim.setDormant(false);
      anim.update(1 / 60, { ...state, alive, pitch: Math.sin(i / 40) * 0.6, celebrate: false });
      if (alive && rnd() < 0.05) anim.trigger('shoot');
      scene.render();
      poses.push(joints.flatMap((j) => [...j.rotationQuaternion!.asArray(), ...j.position.asArray()]));
      if (i % 10 === 0) lists.push(String((anim.poseState().playing as string[]).filter((p) => !p.endsWith(':0.00')).sort()));
    }
    // (Thrown away asleep, as a body out of sight may be.)
    anim.setDormant(true);
    const starts = made - from;
    now.mockRestore();
    chance.mockRestore();
    const own = [...ch.clips.values()];
    const animations = own.flatMap((g) => g.targetedAnimations.map((t) => t.animation as Animation));
    const nodes = new Set<unknown>([...ch.joints.values()]);
    anim.dispose();
    ch.dispose();
    // What the clips' shared files still hold of this body once it is gone.
    const left = animations.reduce((n, a) => n + a.runtimeAnimations.filter((r) => nodes.has(r.target)).length, 0);
    const listed = scene.animatables.filter((a) => nodes.has(a.target)).length;
    return { poses, lists, starts, left, listed };
  };

  it.each(['core.dapper', 'core.dale'])('%s: moves as with clips made anew, makes few, and leaves nothing behind', async (look) => {
    await live(look, false);
    const old = await live(look, false);
    const kept = await live(look, true);
    expect(kept.lists).toEqual(old.lists);
    let worst = 0;
    kept.poses.forEach((p, i) => p.forEach((v, k) => (worst = Math.max(worst, Math.abs(v - old.poses[i]![k]!)))));
    expect(worst).toBeLessThan(1e-6);
    expect(kept.starts).toBeLessThan(old.starts / 3);
    expect([kept.left, kept.listed]).toEqual([0, 0]);
  }, 120000);
});
