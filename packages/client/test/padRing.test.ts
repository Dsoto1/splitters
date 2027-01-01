import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { Scene } from '@babylonjs/core/scene';
import { createPadRing } from '../src/game/padRing.ts';

/** Which way its triangles face, against their normals: the share that turn as `sign`. */
function facing(m: Mesh): number {
  const p = m.getVerticesData('position')!, n = m.getVerticesData('normal')!, ix = m.getIndices()!;
  let sum = 0, all = 0;
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [ix[t]! * 3, ix[t + 1]! * 3, ix[t + 2]! * 3];
    const u = [0, 1, 2].map((k) => p[b + k]! - p[a + k]!), v = [0, 1, 2].map((k) => p[c + k]! - p[a + k]!);
    const x = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    const d = x[0]! * n[a]! + x[1]! * n[a + 1]! + x[2]! * n[a + 2]!;
    if (Math.abs(d) < 1e-12) continue;
    all++;
    sum += Math.sign(d);
  }
  return sum / all;
}

describe("a jump pad's rising ring", () => {
  it("is the torus's size and faces the same way, in a seventh of its triangles", () => {
    const scene = new Scene(new NullEngine());
    const ring = createPadRing('ring', 2, 0.05, scene), torus = CreateTorus('torus', { diameter: 2, thickness: 0.05, tessellation: 40 }, scene);
    const size = (m: Mesh) => { const b = m.getBoundingInfo().boundingBox; return [b.minimum.x, b.minimum.z, b.maximum.x, b.maximum.z]; };
    size(ring).forEach((v, i) => expect(v).toBeCloseTo(size(torus)[i]!, 2));
    expect(ring.getTotalIndices() / 3).toBe(480);
    expect(torus.getTotalIndices() / 3).toBeGreaterThan(480 * 6);
    expect(Math.abs(facing(ring))).toBe(1);
    expect(Math.sign(facing(ring))).toBe(Math.sign(facing(torus)));
    scene.dispose();
  });
});
