import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CORE_WEAPONS, type WeaponHold } from '@tiletrigger/shared';
import type { CharacterInstance, CharacterLibrary } from '../src/content/characters.ts';
import { CharacterAnimator, palmAnchor, palmWorld, SkeletonSpace } from '../src/game/characterAnimator.ts';
import { loadWeaponTable } from '../src/weaponTableLoader.ts';

const off = vi.hoisted(() => new Set<string>());
vi.mock('../src/game/perfSwitches.ts', async (orig) => ({ ...(await orig<object>()), perfOn: (n: string) => !off.has(n) }));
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

const WAY = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const LOOKS = ['core.dale', 'core.anubis'];

/** A body with its hands on a handgun: `at` poses them at a weight from the clip's pose (here the bind pose) and gives the fingers' turns. */
function handgun(ch: CharacterInstance, scene: Scene, grip: WeaponHold) {
  const anim = new CharacterAnimator(scene, ch) as any;
  const rest = [...ch.joints.values()].map((j) => [j, (j.rotationQuaternion ?? Quaternion.Identity()).clone()] as [TransformNode, Quaternion]);
  const anchor = palmAnchor(grip);
  let searched = 0;
  const unTorn = anim.unTorn;
  // (Every search runs through it, whatever closeKept answers.)
  anim.unTorn = function (...a: unknown[]) {
    searched++;
    return unTorn.apply(this, a);
  };
  anim.grip = grip;
  const fingers = () => [anim.arms.r, anim.arms.l].flatMap((a) => [...a.fingers.flat(), ...a.thumbs] as TransformNode[]);
  return {
    anim,
    at(weight: number): Quaternion[] {
      for (const [j, q] of rest) (j.rotationQuaternion ??= new Quaternion()).copyFrom(q);
      ch.root.computeWorldMatrix(true);
      for (const [j] of rest) j.computeWorldMatrix(true);
      const gripped = { rot: Quaternion.Identity(), pos: palmWorld(anim.arms.r).subtract(new Vector3(...anchor)) };
      anim.holdPistol3p(new SkeletonSpace(ch.root), anim.arms, grip, gripped, anchor, grip.support, 1, weight, 1);
      return fingers().map((j) => j.rotationQuaternion!.clone());
    },
    searches(run: () => void): number {
      searched = 0;
      run();
      return searched;
    },
  };
}
const between = (a: Quaternion[], b: Quaternion[]) => a.map((q, i) => (2 * Math.acos(Math.min(1, Math.abs(Quaternion.Dot(q, b[i]!)))) * 180) / Math.PI);

describe("a handgun's fingers on the hands' way to it and off it", () => {
  let engine: NullEngine;
  let scene: Scene;
  let lib: CharacterLibrary;
  const grip = () => CORE_WEAPONS['core.pistol']!.view.hold as WeaponHold;
  beforeAll(async () => {
    await loadWeaponTable();
    vi.spyOn(BaseTexture.prototype, 'getSize').mockImplementation(() => ({ width: 256, height: 256 }));
    vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(() => Promise.resolve(new Uint8Array(256 * 256 * 4)));
    const { CharacterLibrary } = await import('../src/content/characters.ts');
    engine = new NullEngine();
    scene = new Scene(engine);
    lib = new CharacterLibrary(scene, { atlas: true });
  }, 120000);
  afterEach(() => off.clear());
  afterAll(() => {
    scene.dispose();
    engine.dispose();
    vi.restoreAllMocks();
  });

  it.each(LOOKS)('%s: searched for once, then none on the way, and the same fingers on the gun', async (look) => {
    const [a, b, c] = [await lib.create({ look }, 'a'), await lib.create({ look }, 'b'), await lib.create({ look }, 'c')];
    off.add('handway');
    const was = handgun(a, scene, grip());
    was.anim.detail = 'coarse';
    // (The fault: every pose of the way searched, though away from the full detail.)
    expect(was.searches(() => WAY.forEach((w) => was.at(w)))).toBeGreaterThanOrEqual(WAY.length * 2);
    const full = was.at(1);
    off.clear();

    const first = handgun(b, scene, grip());
    for (const detail of ['full', 'coarse', 'cached'] as const) {
      first.anim.detail = detail;
      first.at(1);
      expect(first.searches(() => [...WAY, ...[...WAY].reverse()].forEach((w) => first.at(w))), detail).toBe(0);
    }
    first.anim.detail = 'coarse';
    expect(Math.max(...between(first.at(1), full))).toBeLessThan(0.1);
    // From the clip's fingers to the held ones, without a jump at either end.
    expect(Math.max(...between(first.at(0.998), full))).toBeLessThan(1);
    const steps = WAY.map((w) => first.at(w));
    const whole = between(first.at(0.001), full);
    for (let i = 1; i < steps.length; i++) between(steps[i - 1]!, steps[i]!).forEach((d, j) => expect(d).toBeLessThan(whole[j]! * 0.1 + 0.2));

    // The next body of the character has them at once: raised and held with no search of its own.
    const next = handgun(c, scene, grip());
    next.anim.detail = 'coarse';
    expect(next.searches(() => [...WAY, 1].forEach((w) => next.at(w)))).toBe(0);
    expect(Math.max(...between(next.at(1), full))).toBeLessThan(0.1);
    // ...and near by it still finds its own, every few poses; what it finds is its own alone.
    next.anim.detail = 'full';
    expect(next.searches(() => Array.from({ length: 16 }, () => next.at(1)))).toBeGreaterThan(0);
    for (const ch of [a, b, c]) ch.dispose();
  }, 120000);

  it('a body shown close, alone, has them searched for at every pose, as before', async () => {
    const ch = await lib.create({ look: LOOKS[0]! }, 'close');
    const h = handgun(ch, scene, grip());
    h.anim.closeUp = true;
    h.at(1);
    expect(h.searches(() => WAY.forEach((w) => h.at(w)))).toBeGreaterThanOrEqual(WAY.length * 2);
    ch.dispose();
  }, 120000);
});
