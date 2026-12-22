import { afterEach, beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { newMapDocument, type MapDocument } from '@tiletrigger/shared';
import { BorderVisuals, buildFence } from '../src/borderVisuals.ts';

/**
 * The skyline's blocks show their outside (SKYLINE-SIDES). Their faces were wound against their normals on every side of
 * the map; under a two-sided material the engine then lights a wall from within, and High's ambient shading drew the
 * blocks pure black by day. An electric fence's posts and signs are built from the same blocks and were right.
 */

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
function makeScene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

// The windows' texture is painted on a canvas; what is painted doesn't matter here.
const ctx2d = new Proxy({}, { get: (_t, k) => (k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : k === 'measureText' ? () => ({ width: 1 }) : () => {}), set: () => true });
beforeAll(() => {
  vi.stubGlobal('document', { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx2d }), addEventListener: () => {}, removeEventListener: () => {} });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

/** Of a mesh's first `count` indices (all without it): faces wound with (+) and against (-) their stored normals. */
function faces(m: Mesh, count = Infinity): { out: number; in: number } {
  const p = m.getVerticesData(VertexBuffer.PositionKind)!;
  const n = m.getVerticesData(VertexBuffer.NormalKind)!;
  const ix = m.getIndices()!;
  const r = { out: 0, in: 0 };
  for (let t = 0; t + 2 < Math.min(ix.length, count); t += 3) {
    const [a, b, c] = [ix[t]! * 3, ix[t + 1]! * 3, ix[t + 2]! * 3];
    const e = [0, 1, 2].map((k) => p[b + k]! - p[a + k]!) as [number, number, number];
    const f = [0, 1, 2].map((k) => p[c + k]! - p[a + k]!) as [number, number, number];
    const d = (e[1] * f[2] - e[2] * f[1]) * n[a]! + (e[2] * f[0] - e[0] * f[2]) * n[a + 1]! + (e[0] * f[1] - e[1] * f[0]) * n[a + 2]!;
    // Which way an outside face winds: a plain box's, whose outside anyone can see (checked below).
    if (d < 0) r.out++;
    else r.in++;
  }
  return r;
}

describe('the skyline round a map', () => {
  it("a plain box's faces count as outside", () => {
    expect(faces(CreateBox('box', {}, makeScene()))).toEqual({ out: 12, in: 0 });
  });

  for (const side of ['north', 'east', 'south', 'west'] as const) {
    it(`${side}: every face of every block shows its outside, the roofs too`, async () => {
      const scene = makeScene();
      const map = newMapDocument('Town');
      const doc = { ...map, bounds: { ...map.bounds, min: [-40, -30], max: [40, 30] }, backdrop: { ...map.backdrop, border: 'none', borderSides: { [side]: 'skyline' } } } as unknown as MapDocument;
      // Without the city kit, and with it (the front row then has a dark wall set back behind the kit's fronts).
      const kit = { load: () => Promise.reject(new Error('not needed here')) };
      for (const models of [undefined, kit]) {
        const border = new BorderVisuals(scene, {} as never, models as never);
        border.update(doc, []);
        await border.ready;
        const n = faces(scene.getMeshByName('border_skyline') as Mesh);
        // Three rows of blocks, five faces of two triangles each, or six.
        expect(n.out + n.in).toBeGreaterThan(100);
        expect(n.in).toBe(0);
        border.dispose();
      }
    });
  }
});

describe('an electric fence', () => {
  it('its posts and the plates of its signs show their outside', () => {
    const scene = makeScene();
    const { meshes } = buildFence(scene, 'fence', [{ a: [0, 0], b: [30, 0], ground: () => 0 }]);
    const [post, sign] = meshes as [Mesh, Mesh];
    // (postMat culls back faces: turned round, a post would be gone from outside.)
    expect(post.material!.backFaceCulling).toBe(true);
    expect(faces(post)).toEqual({ out: post.getTotalIndices() / 3, in: 0 });
    // The plate is one block: five faces, no bottom.
    expect(faces(sign, 30)).toEqual({ out: 10, in: 0 });
  });

  it("shows a sign's black bolt on both sides of its plate", () => {
    const scene = makeScene();
    const { meshes } = buildFence(scene, 'fence', [{ a: [0, 0], b: [30, 0], ground: () => 0 }]);
    const sign = meshes[1] as Mesh;
    // The plate's ten triangles, then the bolt's three on each side.
    expect(faces(sign)).toEqual({ out: 16, in: 0 });
  });
});
