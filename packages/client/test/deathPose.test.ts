import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { EffectsWorld, initPhysics } from '@tiletrigger/shared';
import type { CharacterLibrary } from '../src/content/characters.ts';
import type { CharacterAnimator as Animator } from '../src/game/characterAnimator.ts';
import { PosedBody, Ragdoll } from '../src/game/ragdoll.ts';
import type { GameView as View } from '../src/game/view.ts';

Object.assign(globalThis, { document: { getElementById: () => null, querySelector: () => null, addEventListener: () => undefined, createElement: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, append() {}, getContext: () => null }) }, window: globalThis });
const { GameView } = await import('../src/game/view.ts');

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

/**
 * DEATH-POSE (the owner's playtest, 24 Dec 2026): fallen fighters stood frozen or lay stiff with an arm in the air.
 * Recorded over 922 bodies; each cause found, on real characters in the effects world, on a flat floor.
 */
describe('a fallen body lies on the ground', () => {
  let scene: Scene;
  let lib: CharacterLibrary;
  let CharacterAnimator: typeof Animator;
  let world: EffectsWorld;
  beforeAll(async () => {
    vi.spyOn(BaseTexture.prototype, 'getSize').mockImplementation(function (this: BaseTexture) {
      return /skin_/.test(this.name) ? { width: 1024, height: 1024 } : /hair_/.test(this.name) ? { width: 512, height: 512 } : { width: 256, height: 256 };
    });
    vi.spyOn(BaseTexture.prototype, 'readPixels').mockImplementation(function (this: BaseTexture) {
      const { width, height } = this.getSize();
      return Promise.resolve(new Uint8Array(width * height * 4));
    });
    ({ CharacterAnimator } = await import('../src/game/characterAnimator.ts'));
    const { CharacterLibrary } = await import('../src/content/characters.ts');
    scene = new Scene(new NullEngine());
    new FreeCamera('cam', new Vector3(0, 1.5, -40), scene).setTarget(new Vector3(0, 1, 0));
    lib = new CharacterLibrary(scene, { atlas: true });
    await initPhysics();
    world = new EffectsWorld([{ min: [-60, -1, -60], max: [60, 0, 60] }] as unknown as ConstructorParameters<typeof EffectsWorld>[0]);
  }, 120000);
  afterAll(() => {
    scene.dispose();
    vi.restoreAllMocks();
  });

  interface Body {
    root: TransformNode;
    anim: Animator;
    ragdoll?: Ragdoll | PosedBody;
    vel: { x: number; z: number };
    culled?: boolean;
  }
  /** A character standing on the floor, drawn a few frames, as GameView has one. */
  const stand = async (look: string, x = 0): Promise<Body> => {
    const root = new TransformNode(`av_${look}`, scene);
    root.position.set(x, 0, 0);
    const ch = await lib.create({ look }, `dp_${look}`);
    ch.root.parent = root;
    const anim = new CharacterAnimator(scene, ch);
    for (let i = 0; i < 3; i++) {
      anim.update(1 / 60, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false });
      scene.render();
    }
    return { root, anim, vel: { x: 0, z: 0 } };
  };
  /** Its joints' heights over the floor (y = 0). */
  const heights = (b: Body): Record<string, number> =>
    Object.fromEntries(
      ['pelvis', 'neck_01', 'Head', 'hand_l', 'hand_r', 'lowerarm_l', 'lowerarm_r', 'foot_l', 'foot_r', 'calf_l', 'calf_r'].map((n) => {
        const j = b.anim.ch.joints.get(n)!;
        j.unfreezeWorldMatrix();
        j.computeWorldMatrix(true);
        return [n, +j.getAbsolutePosition().y.toFixed(2)];
      }),
    );
  /** As GameView runs them: the world's step, the body's update, the pose frozen once it stops. */
  const run = (b: Body, seconds: number): void => {
    for (let i = 0; i < seconds * 60 && !b.ragdoll?.frozen; i++) {
      world.step(1 / 60);
      scene.render();
      if (b.ragdoll?.update()) b.anim.freezePose();
    }
  };
  const view = (): View => Object.assign(Object.create(GameView.prototype) as View, { physics: world });
  const call = (v: View, name: string, ...args: unknown[]): unknown => (v as unknown as Record<string, (...a: unknown[]) => unknown>)[name]!.apply(v, args);

  // Thrown each way, so they come to rest on their backs, sides and faces.
  const PUSHES = [
    { x: 0, y: 0.5, z: -3 },
    { x: 0, y: 0.5, z: 3 },
    { x: 3, y: 0.5, z: 0 },
    { x: -3, y: 0.5, z: 0 },
  ];
  for (const look of ['core.ember', 'core.dale', 'core.greyfang'])
    it(`${look}, killed far off (the cheap tier): no limb in the air, none through the floor`, async () => {
      for (const push of PUSHES) {
        const b = await stand(look);
        b.anim.ragdoll('limp');
        b.ragdoll = new Ragdoll(world, b.anim.ch.joints, b.anim.skeletonRoot!, push, 'cheap', { x: 0, y: 0, z: 1 });
        run(b, 16);
        expect(b.ragdoll.frozen).toBe(true);
        const h = heights(b);
        for (const [n, y] of Object.entries(h)) {
          expect(y, `${n}, pushed ${push.x}, ${push.z}: ${JSON.stringify(h)}`).toBeLessThan(0.36);
          expect(y, `${n}, pushed ${push.x}, ${push.z}: ${JSON.stringify(h)}`).toBeGreaterThan(-0.02);
        }
        b.root.dispose();
      }
    }, 60000);

  it('giving up its room before it is down (a mass death): laid on the ground, not left standing', async () => {
    for (const flying of [false, true]) {
      const b = await stand('core.ember');
      b.anim.ragdoll('limp');
      b.ragdoll = new Ragdoll(world, b.anim.ch.joints, b.anim.skeletonRoot!, { x: 0, y: flying ? 8 : 0.5, z: -3 }, 'cheap', { x: 0, y: 0, z: 1 });
      run(b, flying ? 0.3 : 0.02);
      call(view(), 'dropTier', b);
      run(b, 1);
      expect(b.ragdoll!.frozen).toBe(true);
      const h = heights(b);
      expect(Math.max(...Object.values(h)), JSON.stringify(h)).toBeLessThan(0.36);
      expect(Math.min(...Object.values(h)), JSON.stringify(h)).toBeGreaterThan(-0.1);
      b.root.dispose();
    }
  }, 60000);

  it('one lying on the ground gives up its room where it lies', async () => {
    const b = await stand('core.ember');
    b.anim.ragdoll('stop');
    const r = (b.ragdoll = new Ragdoll(world, b.anim.ch.joints, b.anim.skeletonRoot!, { x: 0, y: 0.5, z: -3 }, 'full', { x: 0, y: 0, z: 1 }));
    for (let i = 0; i < 600 && !r.down; i++) run(b, 1 / 60);
    const before = b.anim.ch.joints.get('pelvis')!.getAbsolutePosition().clone();
    call(view(), 'dropTier', b);
    expect(b.ragdoll).toBe(r);
    expect(r.frozen).toBe(true);
    expect(Vector3.Distance(before, b.anim.ch.joints.get('pelvis')!.getAbsolutePosition())).toBeLessThan(0.02);
    b.root.dispose();
  }, 60000);

  it('one whose arm still falls is not down, though its torso lies', async () => {
    const b = await stand('core.ember');
    b.anim.ragdoll('stop');
    const r = (b.ragdoll = new Ragdoll(world, b.anim.ch.joints, b.anim.skeletonRoot!, { x: 0, y: 0.5, z: -3 }, 'full', { x: 0, y: 0, z: 1 }));
    for (let i = 0; i < 600 && !r.down; i++) run(b, 1 / 60);
    expect(r.down).toBe(true);
    const arm = (r as unknown as { parts: { bone: TransformNode; body: { setLinvel(v: object, wake: boolean): void } }[] }).parts.find((p) => p.bone === b.anim.ch.joints.get('lowerarm_l'))!;
    arm.body.setLinvel({ x: 0, y: -1.5, z: 0 }, true);
    expect(r.down).toBe(false);
    b.root.dispose();
  }, 60000);

  it('a death out of view in a crowd: its body is there when you turn round', async () => {
    const b = await stand('core.ember');
    // As a crowd leaves it: switched off, asleep.
    b.culled = true;
    b.root.setEnabled(false);
    b.anim.setDormant(true);
    const v = Object.assign(view(), {
      scene, pushes: new Map(), deathPush: new Map(), ragdollTiers: { full: 0, cheap: 0, posed: 0 },
      worldEye: () => new Vector3(0, 1.6, 30), worldPlanes: () => [], movingRagdolls: () => [],
    });
    call(v, 'startRagdoll', 3, b, [new Array(6).fill({ normal: new Vector3(0, 1, 0), d: -1000, dotCoordinate: () => -1000 })]);
    expect(b.ragdoll).toBeInstanceOf(PosedBody);
    run(b, 1);
    expect(b.root.isEnabled()).toBe(true);
    const h = heights(b);
    expect(Math.max(...Object.values(h)), JSON.stringify(h)).toBeLessThan(0.36);
  }, 60000);
});
