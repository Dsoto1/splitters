import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/instancedMesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { InternalTexture, InternalTextureSource } from '@babylonjs/core/Materials/Textures/internalTexture';
import { PrepareDefinesForLight } from '@babylonjs/core/Materials/materialHelper.functions';
import { Atmosphere } from '../src/game/atmosphere.ts';
import { ShadowCache } from '../src/game/shadowCache.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** A NullEngine that reports cascaded shadow maps as supported (a real WebGL2 one does). */
function engineWithCascades(): NullEngine {
  const engine = new NullEngine();
  (engine as unknown as { _features: { supportCSM: boolean } })._features.supportCSM = true;
  // The cascades' depth array needs a GL context; an empty texture stands in for it.
  engine.createDepthStencilTexture = () => new InternalTexture(engine, InternalTextureSource.DepthStencil);
  engines.push(engine);
  return engine;
}

/** A scene at High with the first seat's camera and the sun, and a second seat's camera. */
function high(msaa = false) {
  const engine = engineWithCascades();
  // (A NullEngine has no multisampling, so one view would look like two; a WebGL2 card has 4x.)
  if (msaa) {
    Object.defineProperty(engine, 'webGLVersion', { value: 2 });
    engine.getCaps().maxMSAASamples = 4;
  }
  const scene = new Scene(engine);
  const first = new FreeCamera('first', new Vector3(0, 2, 0), scene);
  const second = new FreeCamera('second', new Vector3(200, 2, 0), scene);
  scene.activeCamera = first;
  const sun = new DirectionalLight('sun', new Vector3(-0.3, -1, 0.2), scene);
  const atmosphere = new Atmosphere(scene, first, sun, new TransformNode('view', scene), 'high');
  return { scene, first, second, sun, atmosphere };
}

describe('split screen at High: each seat its own cascades', () => {
  it('a second seat gets cascades fitted to its own camera, with the first map\'s settings; one view again, they go', () => {
    const { first, second, sun, atmosphere } = high();
    const main = sun.getShadowGenerator() as CascadedShadowGenerator;
    expect(main).toBeInstanceOf(CascadedShadowGenerator);
    atmosphere.setCameras([first, second]);
    expect(atmosphere.seatCascadeCount).toBe(1);
    const own = sun.getShadowGenerator(second) as CascadedShadowGenerator;
    expect(own).toBeInstanceOf(CascadedShadowGenerator);
    expect(own).not.toBe(main);
    expect(own.camera).toBe(second);
    // The same shader for both views: the same cascades and filtering.
    expect([own.numCascades, own.filteringQuality, own.usePercentageCloserFiltering, own.shadowMaxZ, own.darkness]).toEqual([main.numCascades, main.filteringQuality, main.usePercentageCloserFiltering, main.shadowMaxZ, main.darkness]);
    // The first seat's view keeps the one it had.
    expect(sun.getShadowGenerator(first) ?? sun.getShadowGenerator()).toBe(main);
    atmosphere.setCameras([first]);
    expect(atmosphere.seatCascadeCount).toBe(0);
    expect(sun.getShadowGenerator(second)).toBeNull();
    expect(sun.getShadowGenerator()).toBe(main);
  });

  it('a player leaves in the middle of a match: one view keeps two views\' anti-aliasing until the next map', () => {
    const { first, second, atmosphere } = high(true);
    const p = (atmosphere as unknown as { pipeline: { samples: number; fxaaEnabled: boolean } }).pipeline;
    const own = [p.samples, p.fxaaEnabled];
    atmosphere.setCameras([first, second]);
    const split = [p.samples, p.fxaaEnabled];
    expect(split).toEqual([1, true]);
    expect(own).toEqual([4, false]);
    atmosphere.setCameras([first], true);
    expect([p.samples, p.fxaaEnabled]).toEqual(split);
    // (Told twice as the views are laid out again: still kept.)
    atmosphere.setCameras([first], true);
    expect([p.samples, p.fxaaEnabled]).toEqual(split);
    atmosphere.oneViewAgain();
    expect([p.samples, p.fxaaEnabled]).toEqual(own);
  });

  it("the seat's map draws the first map's casters (sorted once a frame by the nearest seat), never a list of its own", () => {
    const { scene, first, second, sun, atmosphere } = high();
    // As the view lays two seats out: both cameras drawn, the atmosphere told.
    scene.activeCameras = [first, second];
    atmosphere.setCameras([first, second]);
    const main = (sun.getShadowGenerator() as CascadedShadowGenerator).getShadowMap()!;
    const box = CreateBox('box', { size: 2 }, scene);
    box.position.set(205, 1, 0);
    main.renderList!.push(box);
    scene.render();
    const own = (sun.getShadowGenerator(second) as CascadedShadowGenerator).getShadowMap()!;
    // Its own list, not the first map's (Babylon watches a list's array; two maps must not share one), and never empty:
    // a material compiled while this seat's view is drawn gets its shadow code only from a map whose list has something.
    expect(own.renderList).not.toBe(main.renderList);
    expect(own.renderList!.length).toBeGreaterThan(0);
    expect(own.renderList!.every((m) => m.getTotalVertices() === 0 && !m.isEnabled())).toBe(true);
    const seatList = own.getCustomRenderList!(0, [], 0) ?? [];
    const mainList = main.getCustomRenderList!(0, main.renderList!, main.renderList!.length) ?? [];
    // Beside the second seat, past the first seat's reach: it casts, and both maps have it.
    expect(seatList).toContain(box);
    expect([...seatList]).toEqual([...mainList]);
  });

  it('what is switched off is not asked about at all, still or moving, and is back in the picture it is switched on', () => {
    const { scene, sun } = high();
    const main = (sun.getShadowGenerator() as CascadedShadowGenerator).getShadowMap()!;
    const [wall, runner, source] = ['wall', 'runner', 'source'].map((n, i) => {
      const b = CreateBox(n, { size: 2 }, scene);
      b.position.set(5 + 3 * i, 1, 0);
      return b;
    });
    wall!.computeWorldMatrix(true);
    wall!.freezeWorldMatrix();
    source!.createInstance('copy').position.set(9, 1, 0);
    const names = () => (scene.render(), [...(main.getCustomRenderList!(0, main.renderList!, main.renderList!.length) ?? [])].map((m) => m.name).filter((n) => ['wall', 'runner', 'source', 'copy'].includes(n)).sort());
    expect(names()).toEqual(['copy', 'runner', 'source', 'wall']);
    // An instances' source stays (Babylon notes the picture on it), its copies draw.
    for (const m of [wall, runner, source]) m!.setEnabled(false);
    let asked = 0;
    const bounds = runner!.getBoundingInfo.bind(runner!);
    runner!.getBoundingInfo = () => (asked++, bounds());
    expect(names()).toEqual(['copy', 'source']);
    expect(asked).toBe(0);
    for (const m of [wall, runner]) m!.setEnabled(true);
    expect(names()).toEqual(['copy', 'runner', 'source', 'wall']);
    expect(asked).toBeGreaterThan(0);
  });

  it("what casts for one view's map alone (a map's forest border) is in that map only, before, while and after a second player is there", () => {
    const { scene, first, second, sun, atmosphere } = high();
    const main = (sun.getShadowGenerator() as CascadedShadowGenerator).getShadowMap()!;
    const [light, drawn, crate] = ['light', 'drawn', 'crate'].map((n, i) => {
      const b = CreateBox(n, { size: 2 }, scene);
      b.position.set(5 + 3 * i, 1, 0);
      return b;
    });
    light!.metadata = { shadowView: 'first', staticCaster: true };
    drawn!.metadata = { shadowView: 'further' };
    // (They join the casters before the first frame drawn: Atmosphere.sortNew.)
    const names = (list: readonly { name: string }[] | null) => (list ?? []).map((m) => m.name).filter((n) => ['light', 'drawn', 'crate'].includes(n)).sort();
    const firsts = () => (scene.render(), names(main.getCustomRenderList!(0, main.renderList!, main.renderList!.length)));
    expect(firsts()).toEqual(['crate', 'light']);
    // A second player joins.
    scene.activeCameras = [first, second];
    second.position.set(10, 2, 0);
    atmosphere.setCameras([first, second]);
    expect(firsts()).toEqual(['crate', 'light']);
    const own = (sun.getShadowGenerator(second) as CascadedShadowGenerator).getShadowMap()!;
    expect(names(own.getCustomRenderList!(0, [], 0))).toEqual(['crate', 'drawn']);
    // And leaves.
    atmosphere.setCameras([first]);
    scene.activeCameras = [first];
    expect(firsts()).toEqual(['crate', 'light']);
  });

  it("the seat's map leaves out of each cascade what the first map would: outside its square, a speck, another cascade's set", async () => {
    const { scene, first, second, sun, atmosphere } = high();
    scene.activeCameras = [first, second];
    atmosphere.setCameras([first, second]);
    const main = (sun.getShadowGenerator() as CascadedShadowGenerator).getShadowMap()!;
    const box = (name: string, size: number, x: number, layers?: number, moves = false) => {
      const m = CreateBox(name, { size }, scene);
      m.position.set(x, 1, 0);
      m.metadata = { staticCaster: !moves, ...(layers !== undefined ? { shadowLayers: layers } : {}) };
      main.renderList!.push(m);
      return m;
    };
    const own = sun.getShadowGenerator(second) as CascadedShadowGenerator;
    // (Ground far down: a shadow could reach anywhere, so none of these is left out for being near.)
    box('pit', 2, 202).position.y = -2000;
    // At the second seat's feet; 60 m off (the far cascade's); a crumb; and a tree's far set (cascades 1 and 2), at its feet.
    const beside = box('beside', 2, 202);
    const far = box('far', 4, 260);
    const crumb = box('crumb', 0.1, 202);
    const farSet = box('farSet', 2, 202, 0b110);
    // A door at its feet: the picture reads the far cascades only beyond where its shadow lands.
    const door = box('door', 2, 202, undefined, true);
    // Beside the first seat, out of every square of the second's.
    const others = box('others', 2, 2);
    // (Babylon says a mesh is new a task later; the next frame sorts it into the shadows, and the ground's foot is known.)
    await new Promise((r) => setTimeout(r, 0));
    scene.render();
    scene.render();
    const drawnIn = (m: Mesh) => [0, 1, 2].filter((layer) => {
      (own as unknown as { _currentLayer: number })._currentLayer = layer;
      return own.customAllowRendering(m.subMeshes[0]!);
    });
    expect(drawnIn(beside)).toEqual([0, 1, 2]);
    expect(drawnIn(far)).toEqual([2]);
    expect(drawnIn(crumb)).not.toContain(2);
    expect(drawnIn(farSet)).toEqual([1, 2]);
    expect(drawnIn(door)).toEqual([0]);
    expect(drawnIn(others)).toEqual([]);
  });

  it("the seat's map leaves still scenery out of a cascade that is only read further off than its shadow can land, by its height over the lowest ground", async () => {
    const { scene, first, second, sun, atmosphere } = high();
    second.rotation.y = 0;
    scene.activeCameras = [first, second];
    atmosphere.setCameras([first, second]);
    const main = (sun.getShadowGenerator() as CascadedShadowGenerator).getShadowMap()!;
    const still = (name: string, y: number, z: number) => {
      const m = CreateBox(name, { size: 4 }, scene);
      m.position.set(200, y, z);
      m.metadata = { staticCaster: true };
      main.renderList!.push(m);
      return m;
    };
    // A block just ahead on the ground; one as big 100 m up a tower there, whose shadow lands tens of metres off; one 60 m ahead.
    const block = still('block', 2, 1);
    const roof = still('roof', 100, 1);
    const off = still('off', 2, 60);
    await new Promise((r) => setTimeout(r, 0));
    scene.render();
    scene.render();
    const own = sun.getShadowGenerator(second) as CascadedShadowGenerator;
    const drawnIn = (m: Mesh) => [0, 1, 2].filter((layer) => {
      (own as unknown as { _currentLayer: number })._currentLayer = layer;
      return own.customAllowRendering(m.subMeshes[0]!);
    });
    expect(drawnIn(block)).toEqual([0]);
    expect(drawnIn(roof)).toContain(1);
    expect(drawnIn(roof)).toContain(2);
    expect(drawnIn(off)).toContain(2);
    // The first map's still casters stay in its kept squares, near or not.
    const kept = sun.getShadowGenerator() as CascadedShadowGenerator;
    first.position.set(200, 2, 0);
    scene.render();
    (kept as unknown as { _currentLayer: number })._currentLayer = 2;
    expect(kept.customAllowRendering(block.subMeshes[0]!)).toBe(true);
  });

  it("what a kept square takes in is drawn into it whether or not this picture sees its shadow: the square stays while the view turns", async () => {
    // (No depth to copy in a NullEngine: a stand-in for the cache, whose squares all start from their kept depth.)
    let takes = false;
    const cache = { isStatic: () => false, drawsStatic: () => false, takesIn: () => takes, invalidate() {}, dispose() {} };
    const attach = vi.spyOn(ShadowCache, 'attach').mockReturnValue(cache as unknown as ShadowCache);
    const { scene, sun } = high();
    attach.mockRestore();
    const map = sun.getShadowGenerator() as CascadedShadowGenerator;
    // Dropped 20 m behind the camera, which looks along +z.
    const dropped = CreateBox('dropped', { size: 1 }, scene);
    dropped.position.set(0, 0.5, -20);
    map.getShadowMap()!.renderList!.push(dropped);
    await new Promise((r) => setTimeout(r, 0));
    scene.render();
    scene.render();
    const drawnIn = () => [0, 1, 2].filter((layer) => {
      (map as unknown as { _currentLayer: number })._currentLayer = layer;
      return map.customAllowRendering(dropped.subMeshes[0]!);
    });
    const onTop = drawnIn();
    takes = true;
    const taken = drawnIn();
    expect(onTop).toEqual([]);
    // (The far square reaches that far back; the middle one, fitted to the view here, doesn't.)
    expect(taken).toEqual([2]);
  });

  it("the seat's map keeps the low levels of instanced props: they stand for copies, parked under the map as their source is", () => {
    const { scene, first, second, sun, atmosphere } = high();
    scene.activeCameras = [first, second];
    atmosphere.setCameras([first, second]);
    const source = CreateBox('crate', { size: 1 }, scene);
    const low = CreateBox('crate_lod2', { size: 1 }, scene);
    source.position.y = low.position.y = -10000;
    source.addLODLevel(20, low);
    source.createInstance('crate_1').position.set(205, 0.5, 0);
    (sun.getShadowGenerator() as CascadedShadowGenerator).getShadowMap()!.renderList!.push(source);
    scene.render();
    const own = sun.getShadowGenerator(second) as CascadedShadowGenerator;
    for (const m of [source, low]) expect(own.customAllowRendering(m.subMeshes[0]!)).toBe(true);
  });

  it("a mesh first drawn in the second seat's view compiles with its shadows", () => {
    const { scene, first, second, sun, atmosphere } = high();
    scene.activeCameras = [first, second];
    atmosphere.setCameras([first, second]);
    const ground = CreateBox('ground', { size: 4 }, scene);
    ground.receiveShadows = true;
    const defines: Record<string, unknown> = {};
    scene.activeCamera = second;
    PrepareDefinesForLight(scene, ground, sun, 0, defines, false, { needNormals: false, needRebuild: false, lightmapMode: false, shadowEnabled: false, specularEnabled: false });
    expect(defines['SHADOW0']).toBe(true);
    expect(defines['SHADOWCSM0']).toBe(true);
  });

  it('at Medium nothing is added: its one map already covers every seat', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const first = new FreeCamera('first', new Vector3(0, 2, 0), scene);
    const second = new FreeCamera('second', new Vector3(50, 2, 0), scene);
    const sun = new DirectionalLight('sun', new Vector3(-0.3, -1, 0.2), scene);
    const atmosphere = new Atmosphere(scene, first, sun, new TransformNode('view', scene), 'medium');
    atmosphere.setCameras([first, second]);
    expect(atmosphere.seatCascadeCount).toBe(0);
    expect(sun.getShadowGenerator(second)).toBeNull();
  });
});
