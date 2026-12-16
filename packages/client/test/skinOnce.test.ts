import { afterEach, describe, expect, it, vi } from 'vitest';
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
import { onScreenShare, animStepByShare, seatsShare, ANIM_SHARE_FINE } from '../src/game/animLod.ts';
import { screenShare } from '../src/game/ragdollBudget.ts';

// Plan step 3 (docs/perf/2026-12-15-real-hardware.md): skeletons worked out once a frame, and split views' bodies
// animated by their size on the screen.

const realPrepare = Skeleton.prototype.prepare;
afterEach(() => {
  Skeleton.prototype.prepare = realPrepare;
});

/** A body on a two-joint rig (as dormantStance.test.ts), with Babylon's own prepare counted. */
function body() {
  let computed = 0;
  Skeleton.prototype.prepare = function (this: Skeleton, dont?: boolean) {
    const before = (this as unknown as { _currentRenderId: number })._currentRenderId;
    realPrepare.call(this, dont);
    if (dont || (this as unknown as { _currentRenderId: number })._currentRenderId !== before) computed++;
  };
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const root = new TransformNode('char', scene);
  const joint = (name: string, parent: TransformNode) => {
    const n = new TransformNode(name, scene);
    n.parent = parent;
    n.rotationQuaternion = Quaternion.Identity();
    return n;
  };
  const skRoot = joint('root', root);
  const pelvis = joint('pelvis', skRoot);
  const sk = new Skeleton('sk', 'sk', scene);
  const bRoot = new Bone('root', sk, null, Matrix.Identity());
  const bPelvis = new Bone('pelvis', sk, bRoot, Matrix.Identity());
  bRoot.linkTransformNode(skRoot);
  bPelvis.linkTransformNode(pelvis);
  const mesh = new Mesh('body', scene);
  mesh.parent = root;
  mesh.skeleton = sk;
  const clip = (name: string) => {
    const a = new Animation(name, 'rotationQuaternion', 30, Animation.ANIMATIONTYPE_QUATERNION, Animation.ANIMATIONLOOPMODE_CYCLE);
    a.setKeys([
      { frame: 0, value: Quaternion.Identity() },
      { frame: 30, value: Quaternion.Identity() },
    ]);
    const g = new AnimationGroup(name, scene);
    g.addTargetedAnimation(a, pelvis);
    return g;
  };
  const clips = new Map<Clip, AnimationGroup>([
    ['idle', clip('idle')],
    ['aim_idle', clip('aim_idle')],
  ]);
  const ch: CharacterInstance = { root, joints: new Map([['root', skRoot], ['pelvis', pelvis]]), clips, meshes: [mesh], body: 'mannequin', hands: {}, dispose: () => scene.dispose() };
  new CharacterAnimator(scene, ch);
  const raw = scene as unknown as { _renderId: number; _frameId: number };
  return { sk, raw, scene, computed: () => computed };
}

describe('a skeleton is worked out once a frame (characterAnimator.ts, `?skinonce=1`, opt-in)', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('is off unless asked for: every pass works it out, as on main', () => {
    const { sk, raw, computed, scene } = body();
    const start = computed();
    raw._frameId++;
    scene.onBeforeRenderObservable.notifyObservers(scene);
    for (let pass = 0; pass < 3; pass++) {
      raw._renderId++;
      sk.prepare();
    }
    scene.onAfterRenderObservable.notifyObservers(scene);
    expect(computed() - start).toBe(3);
  });

  it('not again for the second camera or after the shadow maps (Babylon moves its render id on for each)', () => {
    vi.stubGlobal('location', { search: '?skinonce=1' });
    const { sk, raw, computed, scene } = body();
    const start = computed();
    // One scene render: before-render, the shadow pass and two cameras (three render ids), after-render.
    const render = (passes: number) => {
      raw._frameId++;
      scene.onBeforeRenderObservable.notifyObservers(scene);
      for (let pass = 0; pass < passes; pass++) {
        raw._renderId++;
        sk.prepare();
      }
      scene.onAfterRenderObservable.notifyObservers(scene);
    };
    render(3);
    expect(computed() - start).toBe(1);
    // The next frame works it out again.
    render(1);
    expect(computed() - start).toBe(2);
    // Outside a render (a tool, a test driving the clips by hand), every call works it out, as Babylon's own did.
    raw._renderId++;
    sk.prepare();
    raw._renderId++;
    sk.prepare();
    expect(computed() - start).toBe(4);
  });

  it('still works it out when asked to (a forced read mid-pose)', () => {
    vi.stubGlobal('location', { search: '?skinonce=1' });
    const { sk, raw, computed } = body();
    raw._frameId++;
    raw._renderId++;
    sk.prepare();
    const n = computed();
    sk.prepare(true);
    expect(computed()).toBe(n + 1);
  });
});

describe("a split view's bodies are animated by their size on the screen (animLod.ts onScreenShare, ?splitanim=1)", () => {
  it('halves the share for a view half the screen high, and leaves one view as it was', () => {
    expect(onScreenShare(0.2, 1)).toBe(0.2);
    expect(onScreenShare(0.2, 0.5)).toBeCloseTo(0.1);
  });

  it('puts a body 10 m off in a two-seat view a rung lower than its share of that view alone would', () => {
    // A two-seat view is 32:9 on a 16:9 screen: its vertical field of view narrows (viewsProbe.ts viewFov) so a body
    // fills 1.52 times more of it; on the screen it is half the height again.
    const fov = 1.35;
    const narrowed = 2 * Math.atan((Math.tan(fov / 2) * 21) / 9 / (32 / 9));
    const inView = screenShare(10, narrowed);
    expect(inView).toBeGreaterThan(ANIM_SHARE_FINE);
    expect(animStepByShare(inView).frames).toBe(1);
    const onScreen = onScreenShare(inView, 0.5);
    expect(onScreen).toBeLessThan(ANIM_SHARE_FINE);
    expect(onScreen).toBeCloseTo(screenShare(10, fov) * 0.76, 2);
  });
});

describe('a body in split screen is animated at the largest size it has in any seat\'s view (GPT audit A05, seatsShare)', () => {
  it('reads each seat by its own distance, field of view and view height, not the nearest with the narrowest', () => {
    // Seat 1 20 m away with the game's field of view; seat 2 100 m away through a scope (0.4 rad); each view half high.
    const seats = [
      { x: 0, z: 0, fov: 1.35, viewHeight: 0.5 },
      { x: 120, z: 0, fov: 0.4, viewHeight: 0.5 },
    ];
    const share = seatsShare(seats, 20, 0);
    expect(share).toBeCloseTo(Math.max(screenShare(20, 1.35), screenShare(100, 0.4)) * 0.5);
    // The old mix (the nearest seat's 20 m through the narrowest 0.4 rad, its view taken as the whole screen) called it
    // full detail; neither seat sees it that big.
    expect(screenShare(20, 0.4)).toBeGreaterThan(ANIM_SHARE_FINE);
    expect(share).toBeLessThan(ANIM_SHARE_FINE);
  });

  it('one seat alone reads as before (its full view)', () => {
    expect(seatsShare([{ x: 0, z: 0, fov: 1.35, viewHeight: 1 }], 15, 0)).toBeCloseTo(screenShare(15, 1.35));
  });
});
