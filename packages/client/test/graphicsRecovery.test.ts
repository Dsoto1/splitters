import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { PropBatches } from '../src/game/propBatches.ts';
import { Atmosphere } from '../src/game/atmosphere.ts';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { ShadowCache } from '../src/game/shadowCache.ts';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { bodyDrawable, contextLossLine, noteBodiesBack, noteContextLost, noteContextRestored, refillThinInstances, resetContextLosses } from '../src/game/contextLosses.ts';

/**
 * A lost WebGL context and its return (GPT graphics-recovery audit, GR01): Babylon rebuilds every vertex and index
 * buffer from the data its geometry kept. Merged props and shadow proxies drop theirs once uploaded (memory), so a
 * rebuild had only a size: zeros on the card, an empty index list, and the scenery gone until the map was loaded again.
 * Here every upload is recorded, as the WebGL calls would see it, and the meshes drawn after each restore are checked
 * against what was drawn before the loss.
 */

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
  vi.restoreAllMocks();
  resetContextLosses();
});

/** What each buffer was filled with when it was made: the data, or only a size (nothing to rebuild from: zeros). */
type Upload = { data: number[] | null; size: number };

function recordingEngine(): { engine: NullEngine; uploads: WeakMap<DataBuffer, Upload> } {
  const engine = new NullEngine();
  engines.push(engine);
  const uploads = new WeakMap<DataBuffer, Upload>();
  const e = engine as unknown as Record<string, (...a: unknown[]) => DataBuffer>;
  for (const fn of ['createVertexBuffer', 'createDynamicVertexBuffer', 'createIndexBuffer']) {
    const real = e[fn]!.bind(engine);
    e[fn] = (data: unknown, ...rest: unknown[]) => {
      const buf = real(data, ...rest);
      const arr = typeof data === 'number' ? null : Array.from(data as ArrayLike<number>);
      uploads.set(buf, { data: arr, size: typeof data === 'number' ? data : arr!.length });
      return buf;
    };
  }
  // A dynamic buffer filled after it was made (thin instances): what it holds now, as far as the update reached.
  const update = e.updateDynamicVertexBuffer!.bind(engine);
  e.updateDynamicVertexBuffer = (buf: unknown, data: unknown, byteOffset?: unknown, byteLength?: unknown) => {
    update(buf, data, byteOffset, byteLength);
    const arr = Array.from(data as ArrayLike<number>);
    const n = typeof byteLength === 'number' ? byteLength / 4 : arr.length;
    const at = typeof byteOffset === 'number' ? byteOffset / 4 : 0;
    const was = uploads.get(buf as DataBuffer);
    const now = was?.data ? [...was.data] : new Array<number>(was?.size ?? n).fill(0);
    for (let i = 0; i < n; i++) now[at + i] = arr[i]!;
    uploads.set(buf as DataBuffer, { data: now, size: now.length });
    return undefined as unknown as DataBuffer;
  };
  return { engine, uploads };
}

/** A lost context and its return, as Babylon handles it (ThinEngine._restoreEngineAfterContextLost, past the GL calls). */
function loseAndRestore(engine: NullEngine): void {
  const e = engine as unknown as { _contextWasLost: boolean; _rebuildBuffers(): void; _flagContextRestored(): void };
  engine.onContextLostObservable.notifyObservers(engine);
  e._contextWasLost = true;
  e._rebuildBuffers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  e._flagContextRestored();
}

/** What a mesh's positions and indices are on the card now (from the uploads that made its buffers). */
function onCard(mesh: Mesh, uploads: WeakMap<DataBuffer, Upload>): { positions: string; indices: number } {
  const vb = mesh.geometry!.getVertexBuffer(VertexBuffer.PositionKind)!;
  const buf = vb.getBuffer();
  const pos = buf ? uploads.get(buf) : undefined;
  const idx = uploads.get(mesh.geometry!.getIndexBuffer()!);
  return { positions: pos?.data ? pos.data.map((v) => v.toFixed(4)).join(',') : pos ? `zeros(${pos.size})` : 'no buffer', indices: idx?.data?.length ?? 0 };
}

/** Every live mesh of `kind`, as drawn now: positions and index count, sorted (the meshes are made again). */
const drawn = (s: Scene, uploads: WeakMap<DataBuffer, Upload>, kind: (m: AbstractMesh) => boolean) =>
  s.meshes
    .filter((m) => !m.isDisposed() && m.isEnabled() && kind(m))
    .map((m) => {
      const c = onCard(m as Mesh, uploads);
      return `${c.positions}|${c.indices}|${(m as Mesh).getTotalIndices()}`;
    })
    .sort();

describe('after a lost WebGL context comes back (GR01)', () => {
  it('merged props are drawn again with their own positions and indices, after two losses, with no meshes left behind', async () => {
    const { engine, uploads } = recordingEngine();
    const s = new Scene(engine);
    const src = CreateBox('box_src', { size: 1 }, s);
    src.material = new StandardMaterial('box_mat', s);
    src.position.y = -10000;
    // Eight copies in one square: merged (fewer than eight would be too, below the batch minimum).
    const batches = new PropBatches(s, async () => [src], 15, false, true, false);
    const roots = Array.from({ length: 8 }, (_, i) => {
      const n = new TransformNode(`p${i}`, s);
      n.position.set((i % 4) * 3, 0, Math.floor(i / 4) * 3);
      return n;
    });
    await Promise.all(roots.map((r) => batches.add('box', r, false, null, false, false, 8)));
    batches.update(new Vector3(0, 2, 0));
    const merged = (m: AbstractMesh) => (m.metadata as { propMerged?: boolean } | null)?.propMerged === true;
    const before = drawn(s, uploads, merged);
    expect(before.length).toBe(1);
    expect(before[0]).not.toMatch(/^zeros/);
    expect(before[0]).toMatch(/\|288\|288$/);
    const meshes = s.meshes.length;
    for (let loss = 1; loss <= 2; loss++) {
      loseAndRestore(engine);
      // Standing still (no update moves anything), and then after the camera moves and the levels are picked again.
      expect(drawn(s, uploads, merged), `loss ${loss}, standing still`).toEqual(before);
      batches.update(new Vector3(5, 2, 0));
      expect(drawn(s, uploads, merged), `loss ${loss}, moved`).toEqual(before);
      expect(s.meshes.length, `loss ${loss}: no meshes left behind`).toBe(meshes);
    }
    batches.dispose();
  });

  it("batches never disposed but with their scene (the backdrop's belt) don't keep it through the engine's restore watch", async () => {
    const engine = new NullEngine();
    engines.push(engine);
    const before = engine.onContextRestoredObservable.observers.length;
    const s = new Scene(engine);
    new PropBatches(s, async () => [], 15, false, true, false);
    const kept = new PropBatches(s, async () => [], 15, false, true, false);
    expect(engine.onContextRestoredObservable.observers.length).toBe(before + 2);
    // (Babylon takes an observer off on a timeout.)
    const settled = () => new Promise((r) => setTimeout(r, 0));
    kept.dispose();
    await settled();
    expect(engine.onContextRestoredObservable.observers.length).toBe(before + 1);
    // The engine outlives the scene (MapMaker after a Test): its watch would hold the disposed scene.
    s.dispose();
    await settled();
    expect(engine.onContextRestoredObservable.observers.length).toBe(before);
  });

  it('the loading gate makes one set of the shadow squares that came in one burst after another', async () => {
    const { engine } = recordingEngine();
    let t = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => t);
    const s = new Scene(engine);
    const cam = new FreeCamera('cam', new Vector3(0, 2, -10), s);
    s.activeCamera = cam;
    const sun = new DirectionalLight('sun', new Vector3(-0.3, -1, 0.2), s);
    const atmosphere = new Atmosphere(s, cam, sun, new TransformNode('view', s), 'medium');
    const wall = async (x: number) => {
      const box = CreateBox(`wall${x}`, { width: 4, height: 3, depth: 0.5 }, s);
      box.material = new StandardMaterial(`wall_mat${x}`, s);
      box.position.set(x, 1.5, 10);
      box.freezeWorldMatrix();
      await new Promise((r) => setTimeout(r, 0));
      return box;
    };
    // Three bursts, a second apart: three sets, the same square three times over.
    const walls = [];
    for (const x of [6, 14, 22]) {
      walls.push(await wall(x));
      s.render();
      t += 1000;
      s.render();
    }
    expect(atmosphere.proxyStats).toEqual({ proxies: 3, sources: 3 });
    // And one that has only just come in.
    walls.push(await wall(30));
    atmosphere.joinStatic();
    expect(atmosphere.proxyStats).toEqual({ proxies: 1, sources: 4 });
    const map = sun.getShadowGenerator()!.getShadowMap()!;
    const proxies = () => map.renderList!.filter((m) => (m.metadata as { shadowProxy?: boolean } | null)?.shadowProxy);
    expect(proxies().map((m) => m.getTotalIndices())).toEqual([4 * 36]);
    for (const w of walls) expect(map.renderList).not.toContain(w);
    // Nothing new: left alone. One goes: the set is made again without it.
    const [set] = proxies();
    atmosphere.joinStatic();
    expect(proxies()).toEqual([set]);
    walls[1]!.dispose();
    s.render();
    expect(proxies().map((m) => m.getTotalIndices())).toEqual([3 * 36]);
    atmosphere.dispose();
  });

  it('the static shadow proxies are made again from their sources, after two losses', async () => {
    const { engine, uploads } = recordingEngine();
    let t = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => t);
    const s = new Scene(engine);
    const cam = new FreeCamera('cam', new Vector3(0, 2, -10), s);
    s.activeCamera = cam;
    const sun = new DirectionalLight('sun', new Vector3(-0.3, -1, 0.2), s);
    const atmosphere = new Atmosphere(s, cam, sun, new TransformNode('view', s), 'medium');
    const box = CreateBox('wall', { width: 4, height: 3, depth: 0.5 }, s);
    box.material = new StandardMaterial('wall_mat', s);
    box.position.set(10, 1.5, 10);
    box.freezeWorldMatrix();
    // (Babylon tells of a new mesh a moment later: SetImmediate.)
    await new Promise((r) => setTimeout(r, 0));
    s.render();
    t += 1000;
    s.render();
    const proxy = (m: AbstractMesh) => (m.metadata as { shadowProxy?: boolean } | null)?.shadowProxy === true;
    const before = drawn(s, uploads, proxy);
    expect(atmosphere.proxyStats).toEqual({ proxies: 1, sources: 1 });
    expect(before.length).toBe(1);
    expect(before[0]).toMatch(/\|36\|36$/);
    const map = sun.getShadowGenerator()!.getShadowMap()!;
    for (let loss = 1; loss <= 2; loss++) {
      loseAndRestore(engine);
      // (GameView.contextRestored tells the atmosphere.)
      atmosphere.restored();
      s.render();
      expect(drawn(s, uploads, proxy), `loss ${loss}`).toEqual(before);
      expect(atmosphere.proxyStats, `loss ${loss}`).toEqual({ proxies: 1, sources: 1 });
      // The shadow map draws the new proxy, once, and not the old one.
      const inList = map.renderList!.filter(proxy);
      expect(inList.length).toBe(1);
      expect(inList[0]!.isDisposed()).toBe(false);
    }
    atmosphere.dispose();
  });
});

describe('after a lost WebGL context comes back: thin instances', () => {
  it('a thin-instance buffer updated for its first copies (the trees, batches with levels of detail) is filled again, not zeros', () => {
    const { engine, uploads } = recordingEngine();
    const s = new Scene(engine);
    const tree = CreateBox('tree', {}, s);
    const matrices = new Float32Array(4 * 16);
    const colors = new Float32Array(4 * 4).fill(0.5);
    for (let i = 0; i < 4; i++) matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 10 * i, 0, 5, 1], 16 * i);
    tree.thinInstanceSetBuffer('matrix', matrices, 16, false);
    tree.thinInstanceSetBuffer('color', colors, 4, false);
    // Three of the four drawn (as a batch or the environment's renderer fills its buffer: Babylon then keeps no data).
    tree.thinInstanceCount = 3;
    tree.thinInstanceBufferUpdated('matrix');
    const store = (tree as unknown as { _thinInstanceDataStorage: { matrixBuffer: { getBuffer(): DataBuffer } } })._thinInstanceDataStorage;
    const onCardNow = () => uploads.get(store.matrixBuffer.getBuffer())?.data?.slice(0, 3 * 16).map((v) => +v.toFixed(3)) ?? null;
    const drawnBefore = onCardNow();
    expect(drawnBefore).toEqual([...matrices.slice(0, 3 * 16)]);
    for (let loss = 1; loss <= 2; loss++) {
      loseAndRestore(engine);
      // What Babylon alone gives back: a buffer of the right size and nothing in it.
      expect(onCardNow()?.some((v) => v !== 0) ?? false, `loss ${loss}, before the refill`).toBe(false);
      expect(refillThinInstances(s)).toBe(1);
      expect(onCardNow(), `loss ${loss}`).toEqual(drawnBefore);
      expect(tree.thinInstanceCount).toBe(3);
    }
  });
});

describe('after a lost WebGL context comes back: characters (GR02)', () => {
  /** A character as GameView holds one: its node (switched off out of view in a crowd), its body's root, a mesh. */
  function character() {
    const s = new Scene(recordingEngine().engine);
    const avatar = new TransformNode('avatar', s);
    const root = new TransformNode('char', s);
    root.parent = avatar;
    const part = new TransformNode('char_part', s);
    part.parent = root;
    const body = CreateBox('body', {}, s);
    body.parent = part;
    const mat = new StandardMaterial('skin', s);
    const tex = new Texture(null, s);
    mat.diffuseTexture = tex;
    body.material = mat;
    const ready = (on: boolean) => ((tex as unknown as { isReady: () => boolean }).isReady = () => on);
    return { avatar, root, part, body, anim: { ch: { root } }, ready };
  }

  it('a body out of view (its character switched off) or not posed yet still waits for its maps: its capsule stays', () => {
    const c = character();
    c.ready(false);
    expect(bodyDrawable(c.anim)).toBe(false);
    // Out of view in a crowd: the character's node off. It was counted as drawn, its capsule went, and the polling
    // stopped: back in view it was drawn as nothing until its maps came.
    c.avatar.setEnabled(false);
    expect(bodyDrawable(c.anim)).toBe(false);
    c.avatar.setEnabled(true);
    // Not posed yet (its body's root off).
    c.root.setEnabled(false);
    expect(bodyDrawable(c.anim)).toBe(false);
    c.root.setEnabled(true);
    // A part the body hides itself (a mesh, or a node of its own) doesn't hold it back.
    c.part.setEnabled(false);
    expect(bodyDrawable(c.anim)).toBe(true);
    c.part.setEnabled(true);
    c.body.isVisible = false;
    expect(bodyDrawable(c.anim)).toBe(true);
    c.body.isVisible = true;
    c.ready(true);
    c.avatar.setEnabled(false);
    expect(bodyDrawable(c.anim)).toBe(true);
  });

  it("a second loss before the first one's characters were all back: the first one's line says so", () => {
    noteContextLost();
    noteContextRestored();
    noteContextLost();
    noteContextRestored();
    noteBodiesBack(0);
    expect(contextLossLine()).toMatch(/^WebGL context lost 2 times: .*back after \d+\.\d s, lost again before every character was drawn; .*characters drawn again after/);
  });
});

describe('after a lost WebGL context comes back: the static shadow cache', () => {
  it("draws its static casters again until every one was ready (an alpha-tested canopy whose map is being rebuilt isn't cached as a hole)", () => {
    const s = new Scene(recordingEngine().engine);
    const cam = new FreeCamera('cam', new Vector3(0, 2, -10), s);
    s.activeCamera = cam;
    const sun = new DirectionalLight('sun', new Vector3(-0.3, -1, 0.2), s);
    const gen = new ShadowGenerator(256, sun);
    // The tree's static shadow set (environmentVisuals.ts buildShadowSets): cached for good.
    const canopy = CreateBox('envshadow_tree', { size: 2 }, s);
    canopy.material = new StandardMaterial('leaves', s);
    canopy.metadata = { staticCaster: true };
    gen.getShadowMap()!.renderList!.push(canopy);
    let leavesReady = false;
    // Babylon's draw of one caster asks whether it is ready and skips it if not (no shaders here: the draw is that ask).
    gen.isReady = () => leavesReady;
    const internals = gen as unknown as { _renderSubMeshForShadowMap: (sub: unknown) => void; isReady: (sub: unknown, i: boolean, t: boolean) => boolean };
    internals._renderSubMeshForShadowMap = (sub) => void internals.isReady(sub, false, false);
    // The cache as Atmosphere attaches it, with a depth copy that needs no WebGL2 here.
    const depth = { copy: () => true, dispose: () => {} };
    const cache = new (ShadowCache as unknown as new (...a: unknown[]) => ShadowCache)(s, gen, null, depth, 1);
    // As after a restore: the static casters drawn again, the leaves' map not in yet.
    cache.invalidate();
    const redraws = () => cache.stats.redraws;
    s.render();
    const first = redraws();
    expect(first).toBeGreaterThan(0);
    // Not ready: drawn again each frame (it used to keep the canopy's hole until the camera moved or a refresh came due).
    for (let i = 0; i < 3; i++) s.render();
    expect(redraws()).toBe(first + 3);
    // In: drawn once more with it, then kept.
    leavesReady = true;
    s.render();
    const settled = redraws();
    expect(settled).toBe(first + 4);
    for (let i = 0; i < 3; i++) s.render();
    expect(redraws()).toBe(settled);
    cache.dispose();
  });
});
