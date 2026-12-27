import type { Scene } from '@babylonjs/core/scene';

/** The height of the land outside the map as its mesh is drawn, at (x, z); NaN over the map's own ground. Read off the mesh, not off what the backdrop says. */
export function drawnGround(scene: Scene, mesh = 'backdrop_ground'): (x: number, z: number) => number {
  const ground = scene.getMeshByName(mesh)!;
  const p = ground.getVerticesData('position')!;
  const ix = ground.getIndices()!;
  return (x, z) => {
    for (let i = 0; i < ix.length; i += 3) {
      const [a, b, d] = [ix[i]! * 3, ix[i + 1]! * 3, ix[i + 2]! * 3];
      const area = (p[b]! - p[a]!) * (p[d + 2]! - p[a + 2]!) - (p[b + 2]! - p[a + 2]!) * (p[d]! - p[a]!);
      const v = ((x - p[a]!) * (p[d + 2]! - p[a + 2]!) - (z - p[a + 2]!) * (p[d]! - p[a]!)) / area;
      const w = ((p[b]! - p[a]!) * (z - p[a + 2]!) - (p[b + 2]! - p[a + 2]!) * (x - p[a]!)) / area;
      if (v >= -1e-9 && w >= -1e-9 && v + w <= 1 + 1e-9) return p[a + 1]! * (1 - v - w) + p[b + 1]! * v + p[d + 1]! * w;
    }
    return NaN;
  };
}
