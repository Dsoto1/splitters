import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { InternalTexture, InternalTextureSource } from '@babylonjs/core/Materials/Textures/internalTexture';
import { Atmosphere } from '../src/game/atmosphere.ts';
import { DepthCopy, type ShadowCache } from '../src/game/shadowCache.ts';

// SEAT-BORDER-SHADE: in split screen on High the second player's shadow map drew every still caster anew each frame, so the
// forest round a map had to cast something else there than in the first player's view. Each seat now keeps its own copy.

const engines: NullEngine[] = [];
/** The depth copies made, in order: the first view's, then the further seats'. */
let copies: { gone: boolean }[] = [];
beforeEach(() => {
  copies = [];
  vi.spyOn(DepthCopy, 'create').mockImplementation(() => {
    const c = { gone: false, copy: () => true, dispose: () => void (c.gone = true) };
    copies.push(c);
    return c as unknown as DepthCopy;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

function split() {
  const engine = new NullEngine();
  (engine as unknown as { _features: { supportCSM: boolean } })._features.supportCSM = true;
  engine.createDepthStencilTexture = () => new InternalTexture(engine, InternalTextureSource.DepthStencil);
  engines.push(engine);
  const scene = new Scene(engine);
  const first = new FreeCamera('first', new Vector3(0, 2, 0), scene);
  const second = new FreeCamera('second', new Vector3(40, 2, 0), scene);
  scene.activeCamera = first;
  const sun = new DirectionalLight('sun', new Vector3(-0.3, -1, 0.2), scene);
  const atmosphere = new Atmosphere(scene, first, sun, new TransformNode('view', scene), 'high');
  scene.activeCameras = [first, second];
  atmosphere.setCameras([first, second]);
  const own = sun.getShadowGenerator(second) as CascadedShadowGenerator;
  const box = (name: string, x: number, still: boolean) => {
    const m = CreateBox(name, { size: 2 }, scene);
    m.position.set(x, 1, 0);
    m.metadata = still ? { staticCaster: true } : { smallCaster: true };
    return m;
  };
  const names = (pass: number) => (own.getShadowMap()!.getCustomRenderList!(pass, [], 0) ?? []).map((m) => m.name).filter((n) => ['wall', 'door'].includes(n)).sort();
  const seat = () => [...(atmosphere as unknown as { seatCaches: Map<unknown, ShadowCache> }).seatCaches.values()];
  const caches = () => [atmosphere.cache!, ...seat()];
  /** Frames until nothing still is drawn any more (its shaders come a task later, and what came too soon is drawn again). */
  const settle = async () => {
    for (let i = 0; i < 50; i++) {
      scene.render();
      await new Promise((r) => setTimeout(r, 0));
      if (i > 2 && caches().every((c) => !drawing(c).length)) return;
    }
    throw new Error('the still casters are drawn anew every frame');
  };
  return { scene, first, second, sun, atmosphere, own, box, names, seat, settle };
}

/** The cascades that draw their still casters this frame. */
const drawing = (c: ShadowCache) => [0, 1, 2].filter((i) => c.drawsStatic(i));

describe("split screen on High: each seat keeps its still shadows", () => {
  it('standing still the second map draws what moves alone; walked past a square, the still scenery again', async () => {
    const { scene, second, box, names, seat, settle } = split();
    box('wall', 42, true);
    box('door', 43, false);
    expect(copies).toHaveLength(2);
    await settle();
    expect(drawing(seat()[0]!)).toEqual([]);
    expect([0, 1, 2].map(names)).toEqual([['door'], ['door'], ['door']]);
    // Turned on the spot: still kept. Four metres on: the near cascade alone draws again.
    second.rotation.y = 2;
    scene.render();
    expect(drawing(seat()[0]!)).toEqual([]);
    second.position.x += 4;
    scene.render();
    expect(drawing(seat()[0]!)).toContain(0);
    expect(drawing(seat()[0]!)).not.toContain(2);
    expect(names(0)).toEqual(['door', 'wall']);
    expect(names(2)).toEqual(['door']);
    scene.render();
    expect(drawing(seat()[0]!)).toEqual([]);
  });

  it('when the still scenery changes both maps draw it again, once', async () => {
    const { scene, atmosphere, box, seat, settle } = split();
    box('wall', 42, true);
    await settle();
    // (A piece of the still scenery goes, as when a batch of it is built anew.)
    (atmosphere as unknown as { redrawStill(): void }).redrawStill();
    scene.render();
    for (const c of [atmosphere.cache!, seat()[0]!]) expect(drawing(c)).toEqual([0, 1, 2]);
    scene.render();
    for (const c of [atmosphere.cache!, seat()[0]!]) expect(drawing(c)).toEqual([]);
  });

  it('a kept square holds all its still scenery, whichever way the seat looks', async () => {
    const { scene, atmosphere, own, box, settle } = split();
    const wall = box('wall', 42, true);
    await settle();
    const drawnIn = () => [0, 1, 2].filter((layer) => {
      (own as unknown as { _currentLayer: number })._currentLayer = layer;
      return own.customAllowRendering(wall.subMeshes[0]!);
    });
    expect(drawnIn(), 'kept: not drawn again').toEqual([]);
    (atmosphere as unknown as { redrawStill(): void }).redrawStill();
    scene.render();
    expect(drawnIn(), 'drawn into every square it stands in').toEqual([0, 1, 2]);
  });

  it('a door at rest beside the second player is kept there, drawn on top as it moves, and kept again', async () => {
    const { scene, box, names, seat, settle } = split();
    const door = box('door', 43, false);
    door.metadata = null;
    await settle();
    for (let i = 0; i < 70; i++) scene.render();
    expect([0, 1, 2].map(names), 'at rest').toEqual([[], [], []]);
    door.position.x += 0.5;
    scene.render();
    expect(names(0), 'moving').toEqual(['door']);
    expect(drawing(seat()[0]!), 'its old place is wiped out of the near square at once').toContain(0);
    for (let i = 0; i < 5; i++) scene.render();
    expect(drawing(seat()[0]!), 'and then nothing still is drawn for it').toEqual([]);
    for (let i = 0; i < 70; i++) scene.render();
    expect([0, 1, 2].map(names), 'at rest again').toEqual([[], [], []]);
  });

  it('is made again after a lost graphics context, and goes with its seat', async () => {
    const { scene, first, atmosphere, seat, settle } = split();
    await settle();
    atmosphere.restored();
    expect(copies).toHaveLength(4);
    scene.render();
    expect(drawing(seat()[0]!)).toEqual([0, 1, 2]);
    atmosphere.setCameras([first]);
    expect(seat()).toEqual([]);
    expect(copies[3]!.gone).toBe(true);
    expect(copies[2]!.gone).toBe(false);
  });
});
