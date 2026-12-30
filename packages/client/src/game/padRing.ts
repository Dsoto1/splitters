import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';

/** Steps around a jump pad's rising ring, and around its 5 cm tube. */
const AROUND = 40;
const TUBE = 6;

/**
 * A jump pad's rising ring: `diameter` across, its tube `thickness` thick. Babylon's torus has as many steps round the
 * tube as round the ring (3,362 triangles at 40; two rings a pad, every pad always drawn: 26 pads were 174,824 of Low's
 * triangles); a tube this thin needs six.
 */
export function createPadRing(name: string, diameter: number, thickness: number, scene: Scene): Mesh {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  for (let i = 0; i < AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
    for (let j = 0; j < TUBE; j++) {
      const b = (j / TUBE) * Math.PI * 2, out = Math.cos(b), up = Math.sin(b), r = (diameter + out * thickness) / 2;
      positions.push(x * r, (up * thickness) / 2, z * r);
      normals.push(x * out, up, z * out);
      const at = (di: number, dj: number) => ((i + di) % AROUND) * TUBE + ((j + dj) % TUBE);
      indices.push(at(0, 0), at(1, 0), at(0, 1), at(0, 1), at(1, 0), at(1, 1));
    }
  }
  const data = new VertexData();
  data.positions = positions;
  data.normals = normals;
  data.indices = indices;
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh, false);
  return mesh;
}
