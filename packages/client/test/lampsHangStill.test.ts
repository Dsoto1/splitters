import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { hangStill } from '../src/game/clusteredLights.ts';

describe('a map lamp keeps its place in the world', () => {
  let engine: NullEngine;
  let scene: Scene;
  beforeEach(() => {
    engine = new NullEngine();
    scene = new Scene(engine);
  });
  afterEach(() => {
    scene.dispose();
    engine.dispose();
  });
  /** Two lamps at the same place, one as Babylon has it and one hung still. */
  const pair = () =>
    [false, true].map((still) => {
      const root = new TransformNode('fixture', scene);
      const light = new PointLight('lamp', new Vector3(0, -0.4, 0.5), scene);
      light.parent = root;
      let asked = 0;
      const place = root.getWorldMatrix.bind(root);
      root.getWorldMatrix = () => (asked++, place());
      if (still) hangStill(light);
      return { root, light, asked: () => asked };
    });
  /** The next picture: both lamps asked for their place, twice, as the container asks. */
  const at = (lamps: ReturnType<typeof pair>) => {
    scene.incrementRenderId();
    return lamps.map(({ light }) => {
      expect(light.computeTransformedInformation()).toBe(true);
      light.computeTransformedInformation();
      return light.transformedPosition.asArray();
    });
  };

  it('is asked for once while it hangs, and follows its fixture when that is moved', () => {
    const lamps = pair();
    const both = (f: (n: TransformNode) => void) => lamps.forEach(({ root }) => f(root));
    // (Its fixture is put in its place after the lamp was made: scenarioVisuals.ts build.)
    both((n) => {
      n.position.set(12, 3, -7);
      n.rotation.y = 0.7;
    });
    const [real, still] = at(lamps);
    expect(still).toEqual(real);
    expect(real![1]).toBeCloseTo(2.6);
    for (let i = 0; i < 10; i++) expect(at(lamps)[1]).toEqual(real);
    expect(lamps[0]!.asked()).toBeGreaterThanOrEqual(22);
    expect(lamps[1]!.asked()).toBeLessThanOrEqual(2);

    const moves: ((n: TransformNode) => void)[] = [
      (n) => (n.position.x = 20),
      (n) => (n.position = new Vector3(1, 2, 3)),
      (n) => (n.rotation.y = -2),
      (n) => (n.rotation = new Vector3(0.3, 0.2, 0.1)),
      (n) => n.scaling.setAll(2),
      (n) => n.setAbsolutePosition(new Vector3(5, 5, 5)),
      (n) => {
        n.parent = new TransformNode('carrier', scene);
        (n.parent as TransformNode).position.set(0, 10, 0);
      },
      (n) => (n.parent as TransformNode).position.set(4, 0, 0),
      (n) => (n.parent = null),
    ];
    for (const [i, move] of moves.entries()) {
      both(move);
      const [a, b] = at(lamps);
      expect(b, `move ${i}`).toEqual(a);
      expect(at(lamps)[1], `after move ${i}`).toEqual(a);
    }
  });
});
