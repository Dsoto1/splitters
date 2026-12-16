import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { CharacterInstance, CharacterLibrary } from '../src/content/characters.ts';
import type { CharacterAnimator as Animator } from '../src/game/characterAnimator.ts';
import type { GameView as View } from '../src/game/view.ts';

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
 * A character whose build finishes while its avatar is being put away (GPT audit AS5, docs/audits/gpt/ASYNC-LIFETIME.md):
 * GameView.retireAvatar spreads the work over frames (pool the body, dispose what's left, dispose the tree). A body
 * built on its turn after the first two steps had run was attached to the going avatar and nothing disposed its
 * animator: its skeleton, its clips and its scene observer stayed for good, one more with every such race. The real
 * view methods (createAvatar, retireAvatar, keepBody) on a bare GameView, the real library building on a turn this test
 * hands out, and the real FrameSpread on a clock that lets exactly one step run a frame.
 */
describe('a character finished while its avatar is retired', () => {
  let engine: NullEngine;
  let scene: Scene;
  let lib: CharacterLibrary;
  let CharacterAnimator: typeof Animator;
  let view: View;
  /** The view's private parts the test drives. */
  let v: {
    createAvatar(slot: number, spec: object, key: string): { root: { isDisposed(): boolean }; anim?: Animator; placeholder: { isEnabled(): boolean } };
    retireAvatar(a: object): void;
    retiring: { run(): number; size: number };
    bodyPool: Map<string, Animator[]>;
    pooled: Map<Animator, string>;
  };
  /** Build turns asked for and not yet given (the view's one-a-frame queue). */
  const turns: (() => void)[] = [];
  /** Builds started by the view, newest last. */
  const builds: Promise<CharacterInstance>[] = [];
  let afterAnimations: ReturnType<typeof vi.spyOn>;
  const spec = { npc: { color: '#d04a3a', scale: 1 } };
  const key = 'npc:test';

  beforeAll(async () => {
    ({ CharacterAnimator } = await import('../src/game/characterAnimator.ts'));
    const { CharacterLibrary } = await import('../src/content/characters.ts');
    const { GameView } = await import('../src/game/view.ts');
    const { FrameSpread } = await import('../src/game/frameSpread.ts');
    engine = new NullEngine();
    scene = new Scene(engine);
    new FreeCamera('cam', new Vector3(0, 1.5, -8), scene).setTarget(new Vector3(0, 1, 0));
    lib = new CharacterLibrary(scene);
    lib.turn = () => new Promise((go) => turns.push(go));
    const create = lib.create.bind(lib);
    lib.create = (s, name) => {
      const p = create(s, name);
      builds.push(p);
      return p;
    };
    view = Object.create(GameView.prototype) as View;
    let t = 0;
    Object.assign(view, {
      scene,
      characters: lib,
      atmosphere: { shadowless: new Set() },
      bodyPool: new Map(),
      pooled: new Map(),
      seat: {},
      remoteRigs: 0,
      mostPoses: 0,
      vfx: { count: 0 },
      effects: [],
      // Each frame's run: its first step, then the budget is gone (the clock moves 10 ms a look).
      retiring: new FrameSpread(1.5, 20, () => (t += 10)),
    });
    v = view as unknown as typeof v;
    afterAnimations = vi.spyOn(CharacterAnimator.prototype as unknown as { afterAnimations(): void }, 'afterAnimations');
    // One body built and freed first: the library's shared files and materials come with it and stay.
    const warm = lib.create(spec, 'warm');
    await vi.waitFor(() => expect(turns.length).toBe(1));
    turns.shift()!();
    (await warm).dispose();
  }, 120000);
  afterAll(() => {
    scene.dispose();
    engine.dispose();
    vi.restoreAllMocks();
  });

  const counts = () => {
    afterAnimations.mockClear();
    scene.onAfterAnimationsObservable.notifyObservers(scene);
    return {
      skeletons: scene.skeletons.length,
      animationGroups: scene.animationGroups.length,
      // (Babylon takes a removed observer off its list on a later tick: those marked to go don't count.)
      observers: scene.onAfterAnimationsObservable.observers.filter((o) => !(o as unknown as { _willBeUnregistered?: boolean })._willBeUnregistered).length,
      callbacks: afterAnimations.mock.calls.length,
    };
  };
  /** The pool's bodies go (as the view's teardown frees them): what's left after that is a leak. */
  const emptyPool = () => {
    for (const anim of v.pooled.keys()) anim.dispose();
    v.pooled.clear();
    v.bodyPool.clear();
  };
  /** An avatar whose build waits for its turn. */
  const pending = async (slot: number) => {
    const a = v.createAvatar(slot, spec, key);
    await vi.waitFor(() => expect(turns.length).toBe(1));
    return a;
  };
  /** Its build gets its turn and finishes (the view's completion runs before this returns). */
  const finish = async () => {
    turns.shift()!();
    await builds.at(-1);
    await Promise.resolve();
  };
  const drain = () => {
    while (v.retiring.size) v.retiring.run();
  };

  beforeEach(() => {
    // (A failed case leaves no turn waiting for the next.)
    turns.length = 0;
  });

  let base: ReturnType<typeof counts>;
  it('starts from a clean scene', () => {
    base = counts();
    expect(base).toEqual({ skeletons: 0, animationGroups: 0, observers: 0, callbacks: 0 });
  });

  it('a build finished while its avatar is live attaches and animates (control), and the body goes to the pool after', async () => {
    for (let i = 0; i < 3; i++) {
      const a = await pending(100 + i);
      await finish();
      expect(a.anim).toBeInstanceOf(CharacterAnimator);
      expect(a.anim!.ch.root.parent).toBe(a.root);
      expect(a.placeholder.isEnabled()).toBe(false);
      const live = counts();
      expect(live.skeletons).toBe(1);
      expect(live.animationGroups).toBeGreaterThan(0);
      expect(live.observers).toBe(1);
      expect(live.callbacks).toBe(1);
      v.retireAvatar(a);
      // Hidden while being put away, not retired yet: the body is still the avatar's, kept for the next of its look.
      const anim = a.anim!;
      drain();
      expect(a.root.isDisposed()).toBe(true);
      expect(v.pooled.has(anim)).toBe(true);
      expect(anim.ch.root.isDisposed()).toBe(false);
      emptyPool();
      expect(counts()).toEqual(base);
    }
  });

  for (const [steps, when] of [
    [0, 'before step one'],
    [1, 'between steps one and two'],
    [2, 'between steps two and three'],
    [3, 'after step three'],
  ] as const)
    it(`a build finished ${when} of the retirement leaves nothing behind`, async () => {
      const a = await pending(200 + steps);
      v.retireAvatar(a);
      for (let i = 0; i < steps; i++) expect(v.retiring.run()).toBe(1);
      await finish();
      drain();
      // Nothing of it left on the avatar once it's gone, and nothing left in the scene.
      expect(a.root.isDisposed()).toBe(true);
      expect(a.anim).toBeUndefined();
      emptyPool();
      expect(counts()).toEqual(base);
    });

  it('ten such races in one scene leave nothing behind (they used to add up, 1 to 10)', async () => {
    const seen: ReturnType<typeof counts>[] = [];
    for (let i = 0; i < 10; i++) {
      const a = await pending(300 + i);
      v.retireAvatar(a);
      v.retiring.run();
      v.retiring.run();
      await finish();
      drain();
      emptyPool();
      seen.push(counts());
    }
    expect(seen).toEqual(Array.from({ length: 10 }, () => base));
  });

  it('a live avatar still gets its body after all those races', async () => {
    const a = await pending(400);
    await finish();
    expect(a.anim).toBeInstanceOf(CharacterAnimator);
    expect(counts().callbacks).toBe(1);
    v.retireAvatar(a);
    drain();
    emptyPool();
    expect(counts()).toEqual(base);
  });
});
