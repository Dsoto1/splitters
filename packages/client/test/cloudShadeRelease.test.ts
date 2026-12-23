import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { MapWeather } from '@tiletrigger/shared';
import { CloudLayer } from '../src/game/cloudLayer.ts';

// The clouds' shade on the ground is drawn into a render target. The engine outlives every match and lists its render
// targets: one left there keeps its picture until the page is closed (docs/perf/2026-12-23-warm-rest).

const engine = new NullEngine();
afterEach(() => engine.scenes.slice().forEach((s) => s.dispose()));
const held = () => (engine as unknown as { _renderTargetWrapperCache: unknown[] })._renderTargetWrapperCache.length;

function match(): { scene: Scene; clouds: CloudLayer } {
  const scene = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 2, 0), scene);
  new DirectionalLight('sun', new Vector3(-0.4, -1, 0.3), scene);
  return { scene, clouds: new CloudLayer(scene, 'high') };
}
const cloudy = { clouds: 0.6, wind: 0.3 } as unknown as MapWeather;

describe("the clouds' shade is let go whole", () => {
  it('when the clouds go: its render target does not stay with the engine', () => {
    const before = held();
    const { clouds } = match();
    for (let k = 0; k < 3; k++) {
      clouds.set(cloudy);
      expect(clouds.stats.shadows).toBe(true);
      expect(held()).toBe(before + 1);
      clouds.clear();
      expect(held()).toBe(before);
    }
  });

  it('after each match, the clouds let go before the scene', () => {
    const before = held();
    for (let k = 0; k < 3; k++) {
      const { scene, clouds } = match();
      clouds.set(cloudy);
      clouds.dispose();
      scene.dispose();
      expect(held()).toBe(before);
    }
  });
});
