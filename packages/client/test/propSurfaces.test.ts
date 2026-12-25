// The grain on props (content/propSurfaces.ts): one picture a surface, but each kind of prop at its own scale. The old
// props' coordinates are whole centimetres, the kit's whole millimetres; sharing one texture between them drew the grain
// of whichever kind loaded second ten times too small or too large (GRAIN-SCALE).
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { applyPropSurfaces } from '../src/content/propSurfaces.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** A loaded prop with one material of `surface`: its picture repeats every `tile` metres, its coordinates are `uv` metres each. */
function prop(scene: Scene, surface: string, tile: number, uv: number): { container: AssetContainer; grain: () => Texture } {
  const container = new AssetContainer(scene);
  const mat = new PBRMaterial(`${surface}_${uv}`, scene);
  mat.metadata = { gltf: { extras: { surface, tile, uv, detail: [0.5, 0.5, 0.5] } } };
  container.materials.push(mat);
  return { container, grain: () => mat.detailMap.texture as Texture };
}

describe('the grain on props', () => {
  it('has the size its own prop asks for, whichever kind of prop loads first', () => {
    for (const order of [
      [0.01, 0.001],
      [0.001, 0.01],
    ]) {
      const engine = new NullEngine();
      engines.push(engine);
      const scene = new Scene(engine);
      const props = order.map((uv) => ({ uv, ...prop(scene, 'wood', 0.9, uv) }));
      for (const p of props) applyPropSurfaces(p.container, scene);
      for (const { uv, grain } of props) {
        // Metres a repeat: a unit of the coordinates is `uv` metres, and the texture repeats uScale times a unit.
        expect(uv / grain().uScale, `coordinates of ${uv} m, loaded ${order.indexOf(uv) === 0 ? 'first' : 'second'}`).toBeCloseTo(0.9, 6);
        expect(uv / grain().vScale).toBeCloseTo(0.9, 6);
      }
      // One picture on the graphics card for both, all the same.
      expect(props[0]!.grain().getInternalTexture()).toBe(props[1]!.grain().getInternalTexture());
    }
  });

  it('is one texture for all props of a surface with the same coordinates', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const [a, b, c] = [prop(scene, 'stone', 1.6, 0.001), prop(scene, 'stone', 1.6, 0.001), prop(scene, 'metal', 1.4, 0.001)] as const;
    for (const p of [a, b, c]) applyPropSurfaces(p.container, scene);
    expect(a.grain()).toBe(b.grain());
    expect(a.grain()).not.toBe(c.grain());
  });
});
