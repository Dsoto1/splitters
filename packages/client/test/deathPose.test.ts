import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { EffectsWorld, createRng, initPhysics } from '@tiletrigger/shared';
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
    // (Its clips move a 60th of a second a frame, as the world does, however fast the test runs.)
    scene.useConstantAnimationDeltaTime = true;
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
  const run = (b: Body, seconds: number, on = world): void => {
    for (let i = 0; i < seconds * 60 && !b.ragdoll?.frozen; i++) {
      on.step(1 / 60);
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

  // (25 Dec: 9 of 4,800 far bodies came down sitting and stayed so, 75 degrees up: tipping over, its middle hardly moves, and
  // that counted as lying still. Falls found by their chance numbers, each in a world of its own.)
  for (const [look, seed, push] of [
    ['core.dale', 1077201, PUSHES[0]!],
    ['core.ember', 1750633, PUSHES[3]!],
    ['core.greyfang', 2305004, PUSHES[3]!],
  ] as const)
    it(`${look}, coming down sitting (${seed}): it tips over before it stops`, async () => {
      const own = new EffectsWorld([{ min: [-60, -1, -60], max: [60, 0, 60] }] as unknown as ConstructorParameters<typeof EffectsWorld>[0]);
      const b = await stand(look);
      const random = vi.spyOn(Math, 'random').mockImplementation(createRng(seed));
      b.anim.ragdoll('limp');
      b.ragdoll = new Ragdoll(own, b.anim.ch.joints, b.anim.skeletonRoot!, push, 'cheap', { x: 0, y: 0, z: 1 });
      run(b, 16, own);
      random.mockRestore();
      expect(b.ragdoll.frozen).toBe(true);
      const h = heights(b);
      expect(Math.max(...Object.values(h)), JSON.stringify(h)).toBeLessThan(0.36);
      expect(Math.min(...Object.values(h)), JSON.stringify(h)).toBeGreaterThan(-0.02);
      b.root.dispose();
    }, 60000);

  // (25 Dec: a near body's back is one stiff piece. Of 480 killed standing still 13 came down on their seat or their knees and
  // stayed so for good, upright; by a wall 21 of 240. Put on the floor sitting, every one does: its fall is left out. Even so it
  // comes out another way with the smallest difference: of 360 on open ground the last lay after 3.1 s and stopped after 5.3 s.)
  describe('one near you that comes down sitting slumps over', () => {
    type Boxes = ConstructorParameters<typeof EffectsWorld>[0];
    const FLOOR = { min: [-60, -1, -60], max: [60, 0, 60] };
    /** A character put on the floor sitting, its legs out in front or folded under it, its back upright or leaning back, and let go. */
    const sat = async (look: string, legs: 'out' | 'under', walls: object[] = [], back = 0) => {
      const { SkeletonSpace } = await import('../src/game/characterAnimator.ts');
      const own = new EffectsWorld([FLOOR, ...walls] as unknown as Boxes);
      const b = await stand(look);
      b.anim.ragdoll('stop');
      const joints = b.anim.ch.joints;
      // (The scene's clock runs on from test to test, which moves its pose by a hair: rounded, the start is the same in every run.)
      for (const { position: p, rotationQuaternion: q } of joints.values()) {
        for (const k of ['x', 'y', 'z'] as const) p[k] = +p[k].toFixed(4);
        if (!q) continue;
        for (const k of ['x', 'y', 'z', 'w'] as const) q[k] = +q[k].toFixed(4);
        q.normalize();
      }
      const space = new SkeletonSpace(b.anim.skeletonRoot!);
      const point = (bone: string, end: string, x: number, y: number, z: number): void => {
        const node = joints.get(bone)!;
        const at = node.getAbsolutePosition().clone();
        const now = space.pos(joints.get(end)!).subtract(space.pos(node)).normalize();
        const want = space.point(at.add(new Vector3(x, y, z))).subtract(space.point(at)).normalize();
        const arc = new Quaternion();
        Quaternion.FromUnitVectorsToRef(now, want, arc);
        space.setRot(node, arc.multiply(space.rot(node)), 1);
      };
      point('pelvis', 'neck_01', 0, 1, -back);
      for (const [side, out] of [['l', -1], ['r', 1]] as const) {
        point(`thigh_${side}`, `calf_${side}`, 0.25 * out, legs === 'out' ? 0 : -0.3, 1);
        point(`calf_${side}`, `foot_${side}`, 0, legs === 'out' ? 0 : -0.15, legs === 'out' ? 1 : -1);
        point(`upperarm_${side}`, `lowerarm_${side}`, 0.4 * out, -1, 0.1);
        point(`lowerarm_${side}`, `hand_${side}`, 0.2 * out, -1, 0.3);
      }
      const h = heights(b);
      b.root.position.y -= Math.min(...Object.values(h)) - 0.1;
      b.root.computeWorldMatrix(true);
      const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
      const r = new Ragdoll(own, joints, b.anim.skeletonRoot!, { x: 0, y: 0, z: 0 }, 'full', { x: 0, y: 0, z: 1 });
      random.mockRestore();
      b.ragdoll = r;
      const torso = (): Vector3 => {
        heights(b);
        return joints.get('neck_01')!.getAbsolutePosition().subtract(joints.get('pelvis')!.getAbsolutePosition());
      };
      const up = (): number => torso().normalize().y;
      // (`lies`: from when on its torso isn't upright any more, in seconds.)
      let lies = 0;
      for (let i = 0; i < 960 && !r.frozen; i++) {
        run(b, 1 / 60, own);
        if (Math.abs(up()) >= 0.57) lies = own.steps / 60;
      }
      const out = { up: up(), side: torso().x, lies, seconds: own.steps / 60, frozen: r.frozen };
      b.root.dispose();
      return out;
    };
    const LOOKS = ['core.ember', 'core.dale', 'core.greyfang'];
    it('on open ground', async () => {
      for (const look of LOOKS) for (const legs of ['out', 'under'] as const) for (const back of [0, 0.001, 0.002]) {
        const end = await sat(look, legs, [], back);
        const which = `${look}, legs ${legs}, ${back}: ${JSON.stringify(end)}`;
        expect(end.frozen, which).toBe(true);
        expect(Math.abs(end.up), which).toBeLessThan(0.57);
        expect(end.lies, which).toBeLessThan(4);
      }
    }, 120000);
    it('beside a wall, to the other side', async () => {
      for (const left of [true, false]) {
        const wall = left ? { min: [-1, 0, -3], max: [-0.45, 3, 3] } : { min: [0.45, 0, -3], max: [1, 3, 3] };
        const end = await sat('core.ember', 'out', [wall]);
        expect(Math.abs(end.up)).toBeLessThan(0.57);
        expect(end.side * (left ? 1 : -1)).toBeGreaterThan(0.2);
        expect(end.lies).toBeLessThan(4);
      }
    }, 120000);
    it('with its back against a wall it stays leaning on it', async () => {
      const end = await sat('core.ember', 'out', [{ min: [-3, 0, -1], max: [3, 3, -0.4] }], 0.4);
      expect(end.frozen).toBe(true);
      expect(end.up).toBeGreaterThan(0.8);
      expect(end.seconds).toBeLessThan(4);
    }, 120000);
  });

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

  describe('laid down on a slope', () => {
    /** A hillside rising `deg` towards `toward` (rad), through (0, 0, 0), from `back` (z) on. */
    type Boxes = ConstructorParameters<typeof EffectsWorld>[0];
    const hillside = (deg: number, toward: number, back = -20, boxes: { min: number[]; max: number[] }[] = []): EffectsWorld => {
      const k = Math.tan((deg * Math.PI) / 180), h = (x: number, z: number) => k * (x * Math.sin(toward) + z * Math.cos(toward));
      const R = 20;
      return new EffectsWorld(boxes as unknown as Boxes, { positions: new Float32Array([[-R, back], [R, back], [R, R], [-R, R]].flatMap(([x, z]) => [x!, h(x!, z!), z!])), indices: new Uint32Array([0, 2, 1, 0, 3, 2]) });
    };
    /** How far each joint is over the hillside (straight down; under it below 0). */
    const over = (b: Body, deg: number, toward: number): number[] => {
      heights(b);
      const k = Math.tan((deg * Math.PI) / 180);
      return ['pelvis', 'Head', 'hand_l', 'hand_r', 'foot_l', 'foot_r'].map((n) => {
        const p = b.anim.ch.joints.get(n)!.getAbsolutePosition();
        return +(p.y - k * (p.x * Math.sin(toward) + p.z * Math.cos(toward))).toFixed(2);
      });
    };
    for (const [deg, toward] of [[20, 0], [20, Math.PI], [25, Math.PI / 2], [25, -Math.PI / 2], [30, 0.8]] as const)
      it(`${deg} degrees, uphill at ${toward.toFixed(1)}: along it, nothing in the hillside or over it; upright in its next life`, async () => {
        const b = await stand('core.ember');
        b.root.rotation.y = 0.3;
        call(Object.assign(view(), { physics: hillside(deg, toward) }), 'layDown', b, { x: 0, y: 0, z: 0 });
        run(b, 1);
        const h = over(b, deg, toward);
        expect(Math.min(...h), JSON.stringify(h)).toBeGreaterThan(-0.12);
        expect(Math.max(...h), JSON.stringify(h)).toBeLessThan(0.3);
        call(view(), 'standUp', b);
        expect([b.root.rotation.x, b.root.rotation.z]).toEqual([0, 0]);
        expect(b.ragdoll).toBeUndefined();
        b.root.dispose();
      }, 60000);
    it('too steep, over a ledge or across a step: level, as before', async () => {
      const worlds = [
        hillside(45, 0),
        // The hillside ends under its back: its head would lie over the edge.
        hillside(20, 0, -0.6),
        // A block stands on it where its head would lie.
        hillside(20, 0, -20, [{ min: [-9, -9, -9], max: [9, 0.2, -0.8] }]),
      ];
      for (const physics of worlds) {
        const b = await stand('core.ember');
        call(Object.assign(view(), { physics }), 'layDown', b, { x: 0, y: 0, z: 0 });
        for (const x of [b.root.rotation.x, b.root.rotation.z, b.root.position.y]) expect(x).toBeCloseTo(0, 3);
        b.root.dispose();
      }
    }, 60000);
  });

  describe('laid down where something stands', () => {
    type Box = { min: [number, number, number]; max: [number, number, number] };
    const FLOOR: Box = { min: [-60, -1, -60], max: [60, 0, 60] };
    // Walls half a metre and more round where it dies, facing +z (its head falls towards -z).
    const BEHIND: Box = { min: [-9, 0, -3], max: [9, 3, -0.6] };
    const LEFT: Box = { min: [-3, 0, -9], max: [-0.6, 3, 9] };
    const RIGHT: Box = { min: [0.6, 0, -9], max: [3, 3, 9] };
    const AHEAD: Box = { min: [-9, 0, 0.6], max: [9, 3, 3] };
    /** Laid down among `walls`, `unseen` or not: the joints that are in one of them, its turn (quarters) and the rays it took. */
    const lay = async (walls: Box[], unseen: boolean) => {
      const physics = new EffectsWorld([FLOOR, ...walls] as unknown as ConstructorParameters<typeof EffectsWorld>[0]);
      const rays = vi.spyOn(physics, 'raycast');
      const b = await stand('core.ember');
      call(Object.assign(view(), { physics }), 'layDown', b, { x: 0, y: 0, z: 0 }, unseen);
      run(b, 1);
      heights(b);
      const inside = [...b.anim.ch.joints].filter(([n]) => /^(pelvis|spine|neck|Head|hand|lowerarm|foot|calf)/.test(n)).filter(([, j]) => {
        const q = j.getAbsolutePosition().asArray();
        return walls.some((w) => q.every((x, i) => x > w.min[i]! && x < w.max[i]!));
      });
      const out = { inside: inside.map(([n]) => n), quarters: Math.round(b.root.rotation.y / (Math.PI / 2)), rays: rays.mock.calls.length };
      b.root.dispose();
      return out;
    };
    // (One more ray finds the ground under it.)
    for (const [name, walls, quarters, rays] of [
      ['nothing: the way it was thrown', [], 0, 2],
      ['a wall behind it: to its left', [BEHIND], 1, 3],
      ['a corner: to its right', [BEHIND, LEFT], -1, 4],
      ['a niche: the other way round', [BEHIND, LEFT, RIGHT], 2, 5],
    ] as const)
      it(`${name}, no part of it in a wall`, async () => {
        const seen = await lay([...walls], false);
        const r = await lay([...walls], true);
        // As it was: into the wall. In view it still is, as nobody turns a body one looks at.
        expect(seen.quarters).toBe(0);
        if (walls.length) expect(seen.inside.length).toBeGreaterThan(3);
        expect(r).toEqual({ inside: [], quarters, rays });
      }, 60000);
    it('closed in on all sides: the way it was thrown', async () => {
      expect(await lay([BEHIND, LEFT, RIGHT, AHEAD], true)).toMatchObject({ quarters: 0, rays: 5 });
    }, 60000);
    it('a hillside behind it is no wall', async () => {
      const b = await stand('core.ember');
      const k = Math.tan((25 * Math.PI) / 180), R = 20;
      const physics = new EffectsWorld([], { positions: new Float32Array([[-R, -R], [R, -R], [R, R], [-R, R]].flatMap(([x, z]) => [x!, -k * z!, z!])), indices: new Uint32Array([0, 2, 1, 0, 3, 2]) });
      call(Object.assign(view(), { physics }), 'layDown', b, { x: 0, y: 0, z: 0 }, true);
      expect(b.root.rotation.y).toBe(0);
      b.root.dispose();
    }, 60000);
  });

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
