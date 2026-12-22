import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { InternalTexture, InternalTextureSource } from '@babylonjs/core/Materials/Textures/internalTexture';
import { PrepareDefinesForLight } from '@babylonjs/core/Materials/materialHelper.functions';
import { Atmosphere } from '../src/game/atmosphere.ts';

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
function high() {
  const engine = engineWithCascades();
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
    main.renderList!.push(light!, drawn!, crate!);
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
