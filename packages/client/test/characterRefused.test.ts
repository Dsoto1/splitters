import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { ErrorCodes, RuntimeError } from '@babylonjs/core/Misc/error';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { CORE_LOOKS } from '@tiletrigger/shared';
import type { CharacterLibrary, CharacterSpec } from '../src/content/characters.ts';
import type { CreatureLibrary } from '../src/content/creatures.ts';
import type { GameView as View } from '../src/game/view.ts';

// The files come from public/ on disk. `refuse`: how many more times a file is refused, as Babylon's loader says it;
// `asked`: every request; `waits`: the pauses asked for (none is waited out).
const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const onDisk = (url: string) => url.replace(/\?.*$/, '').replace(/^\//, '');
const { refuse, asked, waits } = vi.hoisted(() => ({ refuse: new Map<string, number>(), asked: [] as string[], waits: [] as number[] }));
vi.mock('@babylonjs/core/Loading/sceneLoader', async (orig) => {
  const real = (await orig()) as typeof import('@babylonjs/core/Loading/sceneLoader');
  return {
    ...real,
    LoadAssetContainerAsync: async (src: string | Uint8Array, scene: Scene, opts: object) => {
      const file = typeof src === 'string' ? onDisk(src) : 'bytes';
      asked.push(file);
      const left = refuse.get(file) ?? 0;
      if (left > 0) {
        refuse.set(file, left - 1);
        throw new RuntimeError(`Unable to load from ${file}`, ErrorCodes.SceneLoaderError);
      }
      return real.LoadAssetContainerAsync(typeof src === 'string' ? new Uint8Array(readFileSync(PUBLIC + file)) : src, scene, opts);
    },
  };
});
vi.mock('../src/content/retryLoad.ts', async (orig) => {
  const real = (await orig()) as typeof import('../src/content/retryLoad.ts');
  const wait = async (ms: number) => void waits.push(ms);
  return {
    ...real,
    retrying: <T>(start: () => Promise<T>, alive: () => boolean, delays = real.RETRY_DELAYS_MS) => real.retrying(start, alive, delays, wait),
    madeLater: <T>(make: () => Promise<T>, wanted: () => boolean) => real.madeLater(make, wanted, real.LATE_MS, wait),
  };
});

// (An outfit's dye is a picture, asked for on its own while the body already stands: pictureRetry's and dyeRetry's matter.)
vi.mock('../src/content/dye.ts', async (orig) => ({ ...((await orig()) as object), dyeTexture: async () => null }));

/**
 * A character is made once a look: one whose model file failed its tries stood there as a capsule until the match
 * ended, your own arms stayed away as long, a creature's file wasn't even tried again, and the error nobody caught
 * offered the player a crash report (CHARACTER-REFUSED, 2026-12-23). The real view methods on a bare GameView, the real
 * libraries on real files.
 */
describe('a character whose model file is refused', () => {
  const ROUND = 3; // (A file's own tries: retryLoad.ts.)
  const WHOLE = CORE_LOOKS.find((l) => l.whole)!;
  const BODY = `characters/${WHOLE.parts[0]}.glb`;
  const CREATURE = 'creatures/oculus.glb';
  const FEMALE: CharacterSpec = { npc: { color: '#d04a3a', scale: 1, female: true } };

  let engine: NullEngine;
  let scene: Scene;
  let lib: CharacterLibrary;
  let creatures: CreatureLibrary;
  let view: View;
  type Body = { root: { isDisposed(): boolean }; anim?: { ch: { root: { parent: unknown } } }; placeholder: { isEnabled(): boolean }; retired?: boolean };
  let v: { createAvatar(slot: number, spec: object, key: string): Body; retireAvatar(a: object): void; buildFpArms(): void; buildFpArms2(): void; buildFpArms3(): void; retiring: { run(): number; size: number }; bodyPool: Map<string, unknown[]>; pooled: Map<{ dispose(): void }, string> };
  const unhandled: unknown[] = [];
  const onUnhandled = (e: unknown) => void unhandled.push(e);
  let slot = 0;

  const counts = () => ({ meshes: scene.meshes.length, nodes: scene.transformNodes.length, skeletons: scene.skeletons.length, clips: scene.animationGroups.length, materials: scene.materials.length });
  const settle = async (until: () => boolean) => vi.waitFor(() => expect(until()).toBe(true), { timeout: 15000, interval: 5 }).catch(() => undefined);
  const avatar = (spec: object) => v.createAvatar(slot, spec, `test${slot++}`);
  const away = (a: Body) => {
    v.retireAvatar(a);
    while (v.retiring.size) v.retiring.run();
    for (const anim of v.pooled.keys()) anim.dispose();
    v.pooled.clear();
    v.bodyPool.clear();
  };

  beforeAll(async () => {
    process.on('unhandledRejection', onUnhandled);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { CharacterLibrary } = await import('../src/content/characters.ts');
    const { CreatureLibrary } = await import('../src/content/creatures.ts');
    const { GameView } = await import('../src/game/view.ts');
    const { FrameSpread } = await import('../src/game/frameSpread.ts');
    engine = new NullEngine();
    scene = new Scene(engine);
    lib = new CharacterLibrary(scene);
    creatures = new CreatureLibrary(scene);
    view = Object.create(GameView.prototype) as View;
    let t = 0;
    const seat = { gone: false, localLook: WHOLE.id, camera: new TransformNode('eye', scene), pairRoot: new TransformNode('pair', scene), shieldRoot: new TransformNode('shield', scene) };
    Object.assign(view, {
      scene, characters: lib, creatures, atmosphere: { shadowless: new Set() }, bodyPool: new Map(), pooled: new Map(), seat, seats: [seat], remoteRigs: 0, mostPoses: 0, vfx: { count: 0 }, effects: [],
      retiring: new FrameSpread(1.5, 20, () => (t += 10)),
    });
    v = view as unknown as typeof v;
    // What the libraries keep for good comes with the first of each.
    for (const spec of [{ look: WHOLE.id }, FEMALE]) (await lib.create(spec, 'warm')).dispose();
  }, 120000);
  afterAll(() => {
    process.off('unhandledRejection', onUnhandled);
    scene.dispose();
    engine.dispose();
    vi.restoreAllMocks();
  });
  beforeEach(() => {
    // (Every file is asked for again.)
    (lib as unknown as { files: Map<string, unknown> }).files.clear();
    (creatures as unknown as { files: Map<string, unknown> }).files.clear();
    asked.length = waits.length = unhandled.length = 0;
  });
  afterEach(() => refuse.clear());

  it('comes when its file does, a whole round of tries later', async () => {
    refuse.set(BODY, ROUND);
    const a = avatar({ look: WHOLE.id });
    expect(a.placeholder.isEnabled()).toBe(true);
    await settle(() => !!a.anim);
    expect(a.anim?.ch.root.parent === a.root).toBe(true);
    expect(a.placeholder.isEnabled()).toBe(false);
    expect(waits).toEqual([1500, 5000, 10_000]);
    expect(unhandled).toEqual([]);
    away(a);
  });

  it('stays a capsule when it never comes: a set number of requests, and no crash report', async () => {
    const before = counts();
    refuse.set(BODY, Infinity);
    const a = avatar({ look: WHOLE.id });
    await settle(() => waits.filter((w) => w >= 10_000).length === 3 && asked.filter((f) => f === BODY).length === 4 * ROUND);
    await new Promise((r) => setTimeout(r, 50));
    expect(asked.filter((f) => f === BODY)).toHaveLength(4 * ROUND);
    expect(waits.filter((w) => w >= 10_000)).toEqual([10_000, 30_000, 60_000]);
    expect(a.placeholder.isEnabled()).toBe(true);
    expect(unhandled).toEqual([]);
    away(a);
    expect(counts()).toEqual(before);
  });

  it('is asked for no more once it has gone', async () => {
    refuse.set(BODY, Infinity);
    const a = avatar({ look: WHOLE.id });
    away(a);
    await new Promise((r) => setTimeout(r, 100));
    expect(asked.filter((f) => f === BODY).length).toBeLessThanOrEqual(ROUND);
    expect(waits.filter((w) => w >= 10_000)).toEqual([]);
    expect(unhandled).toEqual([]);
  });

  it('leaves nothing of a body that was half built when a file of it failed', async () => {
    const before = counts();
    refuse.set('characters/mannequin_f.glb', ROUND);
    await expect(lib.create(FEMALE, 'half')).rejects.toThrow('mannequin_f');
    expect(counts()).toEqual(before);
    // And the view gets one whole body, not one more on top of the halves.
    refuse.set('characters/mannequin_f.glb', 2 * ROUND);
    const a = avatar(FEMALE);
    await settle(() => !!a.anim);
    expect(a.placeholder.isEnabled()).toBe(false);
    expect(counts().skeletons).toBe(before.skeletons + 1);
    away(a);
    expect(counts()).toEqual(before);
  });

  it('is tried again from bytes that were fetched ahead (Characters)', async () => {
    // (What decodes its textures comes apart, content/ktx2Workers.ts: with that missing a body whose files were all here failed for good.)
    lib.fetcher = { get: async (url: string) => readFileSync(PUBLIC + onDisk(url)), take: () => null } as never;
    refuse.set('bytes', 1);
    const ch = await lib.create({ look: WHOLE.id }, 'ahead').finally(() => (lib.fetcher = null));
    expect(waits).toEqual([1500]);
    ch.dispose();
  });

  it("a creature's file is tried again like any other, and forgotten when it fails: the next one asks", async () => {
    refuse.set(CREATURE, 1);
    const a = avatar({ creature: 'oculus' });
    await settle(() => !!a.anim);
    expect(a.placeholder.isEnabled()).toBe(false);
    expect(waits).toEqual([1500]);
    away(a);
    (creatures as unknown as { files: Map<string, unknown> }).files.clear();
    refuse.set(CREATURE, ROUND);
    await expect(creatures.create('oculus', 'gone')).rejects.toThrow('oculus');
    (await creatures.create('oculus', 'next')).dispose();
    refuse.set(CREATURE, 0);
    expect(unhandled).toEqual([]);
  });

  for (const [arms, build] of [
    ['fpArms', 'buildFpArms'],
    ['fpArms2', 'buildFpArms2'],
    ['fpArms3', 'buildFpArms3'],
  ] as const)
    it(`your own arms come later too (${arms})`, async () => {
      const own = () => (view as unknown as { seat: Record<string, { anim: { dispose(): void } | null; root: TransformNode } | undefined> }).seat[arms];
      v[build]();
      await settle(() => !!own()?.anim);
      expect(own()?.anim).toBeTruthy();
      const file = asked.find((f) => f !== 'characters/rig.glb')!;
      own()!.anim!.dispose();
      own()!.root.dispose();
      (view as unknown as { seat: Record<string, unknown> }).seat[arms] = undefined;
      (lib as unknown as { files: Map<string, unknown> }).files.clear();
      refuse.set(file, ROUND);
      v[build]();
      await settle(() => !!own()?.anim);
      expect(own()?.anim).toBeTruthy();
      expect(waits).toEqual([1500, 5000, 10_000]);
      expect(unhandled).toEqual([]);
      own()!.anim!.dispose();
      own()!.root.dispose();
      (view as unknown as { seat: Record<string, unknown> }).seat[arms] = undefined;
    });

  it('a fault in our own code is no missing file: thrown at once, so a crash report still hears of it', async () => {
    const { madeLater } = await import('../src/content/retryLoad.ts');
    let made = 0;
    await expect(madeLater(() => (made++, Promise.reject(new TypeError('no such joint'))), () => true)).rejects.toThrow('no such joint');
    expect(made).toBe(1);
    expect(waits).toEqual([]);
  });
});
