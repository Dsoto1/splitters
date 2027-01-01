import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateDecal } from '@babylonjs/core/Meshes/Builders/decalBuilder';
import { cutMark } from '../src/game/splatClip.ts';
import { Soup } from '../src/game/splatSurfaces.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const seeded = (n: number) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;

describe('a mark cut from the triangles under it', () => {
  it("is Babylon's own decal to the last bit: every corner, normal and texture coordinate, in its order", () => {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const rnd = seeded(77);
    const cuts = { empty: 0, corners: 0 };
    for (let round = 0; round < 60; round++) {
      const soup = new Soup();
      // Triangles of every size and slant, some with flat normals, some with each corner's own, some right on the mark's edges.
      for (let i = 0; i < 400; i++) {
        const c = [rnd() * 8 - 4, rnd() * 3 - 1.5, rnd() * 8 - 4];
        const wide = i % 7 ? 1.2 : 9;
        const p = Array.from({ length: 9 }, (_, k) => c[k % 3]! + (rnd() - 0.5) * wide);
        if (i % 11 === 0) for (let k = 0; k < 9; k++) p[k] = Math.round(p[k]!);
        const n = Array.from({ length: 9 }, () => rnd() - 0.5);
        if (i % 2) for (let k = 3; k < 9; k++) n[k] = n[k % 3]!;
        soup.add(p, n);
      }
      const at = round % 6 ? new Vector3(rnd() * 4 - 2, rnd() - 0.5, rnd() * 4 - 2) : new Vector3(round === 0 ? 50 : 0, 0, 0);
      const normal = round % 5 === 0 ? new Vector3(0, 1, 0) : round % 5 === 1 ? new Vector3(rnd() - 0.5, 0, rnd() - 0.5).normalize() : new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      const size = round % 6 ? new Vector3(0.3 + rnd() * 5, 0.3 + rnd() * 5, 0.35 + rnd() * 2) : new Vector3(4, 2, 2);
      const angle = round % 4 ? rnd() * 7 : 0;
      const source = { skeleton: null, morphTargetManager: null, getIndices: () => soup.indices, getVerticesData: (k: string) => (k === VertexBuffer.PositionKind ? soup.positions : k === VertexBuffer.NormalKind ? soup.normals : null), getWorldMatrix: () => Matrix.IdentityReadOnly, getScene: () => scene };
      const theirs = CreateDecal('d', source as unknown as Mesh, { position: at, normal, size, angle, cullBackFaces: true });
      const ours = cutMark(soup, at, normal, size, angle);
      if (!theirs.getTotalIndices()) {
        expect(ours).toBeNull();
        cuts.empty++;
        continue;
      }
      const f = (k: string) => Float32Array.from(theirs.getVerticesData(k)!);
      expect(ours!.count).toBe(theirs.getTotalIndices());
      expect(ours!.positions).toEqual(f(VertexBuffer.PositionKind));
      expect(ours!.normals).toEqual(f(VertexBuffer.NormalKind));
      expect(ours!.uvs).toEqual(f(VertexBuffer.UVKind));
      expect(ours!.rotation.asArray()).toEqual(theirs.rotation.asArray());
      cuts.corners += ours!.count;
      theirs.dispose();
    }
    expect(cuts.empty).toBeGreaterThan(0);
    expect(cuts.corners).toBeGreaterThan(10_000);
  });
});
