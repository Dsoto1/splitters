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
import { Atmosphere } from '../src/game/atmosphere.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function high() {
  const engine = new NullEngine();
  (engine as unknown as { _features: { supportCSM: boolean } })._features.supportCSM = true;
  engine.createDepthStencilTexture = () => new InternalTexture(engine, InternalTextureSource.DepthStencil);
  engines.push(engine);
  const scene = new Scene(engine);
  const first = new FreeCamera('first', new Vector3(0, 2, 0), scene);
  const second = new FreeCamera('second', new Vector3(1, 2, 0), scene);
  scene.activeCamera = first;
  const sun = new DirectionalLight('sun', new Vector3(-0.3, -1, 0.2), scene);
  const atmosphere = new Atmosphere(scene, first, sun, new TransformNode('view', scene), 'high');
  scene.activeCameras = [first, second];
  atmosphere.setCameras([first, second]);
  return { scene, first, second, sun };
}

interface CasterBox {
  _computeShadowCastersBoundingInfo(): void;
  _shadowCastersBoundingInfo: { boundingBox: { minimumWorld: Vector3; maximumWorld: Vector3 } };
}

describe("split screen at High: a seat's cascades fit their depth to the casters", () => {
  // AS-B6 gap 3 (SS-SEAT2-SHADOW): the seat's map lists only an empty placeholder, and Babylon fits the cascades' depth
  // to its list's box; with depth clamping every real caster was flattened onto that box and a sunlit wall in the
  // second view read half as bright as the same wall in the first, players 1 m apart.
  it("the seat's caster box is the first map's: every caster inside it, not the placeholder's empty box", () => {
    const { scene, second, sun } = high();
    const main = sun.getShadowGenerator() as CascadedShadowGenerator;
    const wall = CreateBox('wall', { width: 20, height: 8, depth: 1 }, scene);
    wall.position.set(10, 4, 30);
    const roof = CreateBox('roof', { size: 6 }, scene);
    roof.position.set(-40, 12, -60);
    main.getShadowMap()!.renderList!.push(wall, roof);
    scene.render();
    const own = sun.getShadowGenerator(second) as unknown as CasterBox;
    own._computeShadowCastersBoundingInfo();
    const box = own._shadowCastersBoundingInfo.boundingBox;
    for (const m of [wall, roof]) {
      const b = m.getBoundingInfo().boundingBox;
      expect(box.minimumWorld.x).toBeLessThanOrEqual(b.minimumWorld.x + 1e-6);
      expect(box.minimumWorld.y).toBeLessThanOrEqual(b.minimumWorld.y + 1e-6);
      expect(box.minimumWorld.z).toBeLessThanOrEqual(b.minimumWorld.z + 1e-6);
      expect(box.maximumWorld.x).toBeGreaterThanOrEqual(b.maximumWorld.x - 1e-6);
      expect(box.maximumWorld.y).toBeGreaterThanOrEqual(b.maximumWorld.y - 1e-6);
      expect(box.maximumWorld.z).toBeGreaterThanOrEqual(b.maximumWorld.z - 1e-6);
    }
  });
});
