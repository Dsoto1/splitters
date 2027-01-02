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
import type { Animatable } from '@babylonjs/core/Animations/animatable';
import type { CharacterLibrary } from '../src/content/characters.ts';
import type { CharacterAnimator as Animator } from '../src/game/characterAnimator.ts';
import { parkQueue } from '../src/game/parkQueue.ts';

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
let once = true;
vi.mock('../src/game/perfSwitches.ts', async (orig) => {
  const real = (await orig()) as typeof import('../src/game/perfSwitches.ts');
  return { ...real, perfOn: (name: Parameters<typeof real.perfOn>[0]) => (name === 'parkonce' ? once : real.perfOn(name)) };
});

describe('characters going out of view, taken off the list of running clips in one walk a picture (parkonce)', () => {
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

  const BODIES = 5;
  /**
   * Five bodies, picture by picture, the same each time: walking, shooting, dying, standing again, falling asleep and waking, often in the
   * same picture, one thrown away while it has just gone to sleep. What is on the scene's list after each picture, in order, and every joint.
   */
  const crowd = async (on: boolean) => {
    once = on;
    const queue = parkQueue(scene);
    const before = queue.stats.walks;
    const mates = [];
    for (let b = 0; b < BODIES; b++) {
      const ch = await lib.create({ look: b % 2 ? 'core.dapper' : 'core.dale' }, `park_${b}`);
      const anim = new CharacterAnimator(scene, ch);
      const gun = new TransformNode('gun', scene);
      gun.rotationQuaternion = Quaternion.Identity();
      anim.hold(gun, CORE_WEAPONS['core.rifle']!.view.hold);
      mates.push({ b, ch, anim, inner: anim as unknown as { die(): void; revive(): void; dormant: boolean }, joints: [...ch.joints.values()].filter((j) => j.rotationQuaternion), alive: true, gone: false, state: { speed: 0, moveAngle: 0, airborne: false, crouch: false } });
    }
    const whose = new Map<unknown, string>(mates.flatMap((m) => m.joints.map((j) => [j, `${m.b} ${j.name}`] as const)));
    const clipOf = (a: Animatable) => a.getAnimations()[0]?.animation.name ?? '-';
    let clock = 5000;
    const now = vi.spyOn(performance, 'now').mockImplementation(() => clock);
    const chance = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const lists: string[] = [];
    const poses: number[][] = [];
    const seen = { sleeps: 0, backAtOnce: 0, diedAsleep: 0 };
    for (let i = 0; i < 900; i++) {
      clock += 1000 / 60;
      // The view swings round: all of them at once; and now and then one by itself.
      const swing = i % 60 === 30 ? true : i % 60 === 50 ? false : null;
      for (const m of mates) {
        if (m.gone) continue;
        if ((i + m.b * 9) % 47 === 0) m.state = { speed: [0, 0, 1.5, 3, 5.5, 7.5][Math.floor(rnd() * 6)]!, moveAngle: (rnd() - 0.5) * 2, airborne: rnd() < 0.1, crouch: rnd() < 0.2 };
        const sleep = (to: boolean) => {
          if (to && !m.inner.dormant) seen.sleeps++;
          m.anim.setDormant(to);
        };
        if (swing !== null) sleep(swing);
        else if (rnd() < 0.03) sleep(!m.inner.dormant);
        if (m.alive && rnd() < 0.004) {
          if (m.inner.dormant) seen.diedAsleep++;
          m.inner.die();
          m.alive = false;
        } else if (!m.alive && rnd() < 0.05) {
          m.inner.revive();
          m.alive = true;
        }
        m.anim.update(1 / 60, { ...m.state, alive: m.alive, pitch: Math.sin(i / 40) * 0.6, celebrate: false });
        if (m.alive && rnd() < 0.08) m.anim.trigger('shoot');
        // Out of view and back in the same picture, or back and out again.
        if (rnd() < 0.03) {
          const was = m.inner.dormant;
          sleep(!was);
          sleep(was);
          seen.backAtOnce++;
        }
        if (i === 690 && m.b === 2) {
          sleep(true);
          m.anim.dispose();
          m.gone = true;
        }
      }
      scene.render();
      lists.push(scene.animatables.filter((a) => whose.has(a.target)).map((a) => `${whose.get(a.target)} ${clipOf(a)}`).join('|'));
      poses.push(mates.flatMap((m) => (m.gone ? [] : m.joints.flatMap((j) => [...j.rotationQuaternion!.asArray(), ...j.position.asArray()]))));
    }
    // Entries that animate nothing any more: a clip stopped while it was off the list.
    for (const m of mates) if (!m.gone) m.anim.setDormant(false);
    const empty = scene.animatables.filter((a) => whose.has(a.target) && !a.getAnimations().length).length;
    const walks = queue.stats.walks - before;
    now.mockRestore();
    chance.mockRestore();
    for (const m of mates) if (!m.gone) m.anim.dispose();
    const left = scene.animatables.filter((a) => whose.has(a.target)).length;
    return { lists, poses, walks, seen, left, empty };
  };

  it('the same clips run after every picture, in the same order, and every joint stands the same', async () => {
    await crowd(false);
    const each = await crowd(false);
    const one = await crowd(true);
    expect(one.seen).toEqual(each.seen);
    for (const n of Object.values(one.seen)) expect(n).toBeGreaterThan(2);
    expect(one.lists.findIndex((l, i) => l !== each.lists[i])).toBe(-1);
    let worst = 0;
    one.poses.forEach((p, i) => p.forEach((v, k) => (worst = Math.max(worst, Math.abs(v - each.poses[i]![k]!)))));
    expect(worst).toBeLessThan(1e-9);
    expect([one.left, each.left]).toEqual([0, 0]);
    // (A body that stands again out of view had its death clip stopped off the list.)
    expect([one.empty, each.empty]).toEqual([0, 0]);
    expect(one.walks).toBeLessThan(each.walks);
  }, 120000);

  it('all that go at once are one walk, and off the list before the scene animates', async () => {
    once = true;
    const queue = parkQueue(scene);
    const mates = [];
    for (let b = 0; b < 4; b++) {
      const ch = await lib.create({ look: 'core.dale' }, `swing_${b}`);
      mates.push(new CharacterAnimator(scene, ch));
    }
    for (const m of mates) m.update(1 / 60, { speed: 3, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false });
    scene.render();
    const walks = queue.stats.walks;
    for (const m of mates) m.setDormant(true);
    expect(queue.stats.walks - walks).toBe(0);
    scene.render();
    expect(queue.stats.walks - walks).toBe(1);
    expect(mates.every((m) => (m.poseState().parked as number) > 0)).toBe(true);
    for (const m of mates) m.dispose();
  }, 120000);
});
