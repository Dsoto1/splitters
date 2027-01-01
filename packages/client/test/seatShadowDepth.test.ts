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
import { createPictureCamera } from '../src/game/cameraPose.ts';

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

describe("a picture of a match on High: the picture camera's cascades reach as far as the shader reads them", () => {
  // PICTURE-CAMERA-NEAR (27 December 2026): Babylon works the cascades out once, as shares of the near-to-far range of
  // the camera it finds then, and lays those shares over whichever camera draws later.
  const depths = (camera: (first: FreeCamera, scene: Scene) => FreeCamera): [number, number][] => {
    const { scene, first, sun } = high();
    first.minZ = 0.1;
    first.maxZ = 4000;
    const main = sun.getShadowGenerator() as CascadedShadowGenerator;
    const inside = main as unknown as { _splitFrustum(): void; _computeFrustumInWorldSpace(i: number): void; _frustumCornersWorldSpace: Vector3[][]; _viewSpaceFrustumsZ: number[] };
    scene.activeCamera = first;
    inside._splitFrustum();
    const cam = camera(first, scene);
    scene.activeCameras = [cam];
    scene.activeCamera = cam;
    cam.computeWorldMatrix();
    cam.getProjectionMatrix(true);
    cam.getTransformationMatrix();
    const ahead = cam.getDirection(Vector3.Forward());
    return inside._viewSpaceFrustumsZ.map((read, i) => {
      inside._computeFrustumInWorldSpace(i);
      return [read, Math.max(...inside._frustumCornersWorldSpace[i]!.map((p) => Vector3.Dot(p.subtract(cam.globalPosition), ahead)))];
    });
  };

  it("each cascade ends where the shader's step stands, not at half of it", () => {
    const got = depths((first, scene) => createPictureCamera('photo', first, scene));
    expect(got.length).toBeGreaterThan(1);
    for (const [read, drawn] of got) expect(drawn / read).toBeCloseTo(1, 2);
    // What it was: a far plane of its own, 2 km, and every cascade half as deep as it is read.
    const was = depths((first, scene) => {
      const c = new FreeCamera('photo', first.position.clone(), scene);
      c.minZ = 0.1;
      c.maxZ = 2000;
      return c;
    });
    for (const [read, drawn] of was) expect(drawn / read).toBeLessThan(0.55);
  });
});
