// Faces of a download that have no place in the game are left out (`leaveOut`, tools/content/leave-out.mjs). The parked
// pickup had a real car maker's name on its tailgate (23 December 2026): CC0 covers the model, not a maker's name.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { describe, expect, it } from 'vitest';
import { leaveOut } from '../leave-out.mjs';
import { sceneTriangles } from '../voxel-collision.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const shipped = (id) => io.read(join(ROOT, `packages/client/public/props/${id}.glb`));

/**
 * Two parts of three faces each at the same places, 2 m to the right in the model (so to the left as the game draws it),
 * the parts' node moved there: one face at x 2 to 3, one at 4 to 5, one across both. `indexed`: with an index or without.
 */
function signs(indexed) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene();
  const faces = [[[0, 0, 0], [1, 0, 0], [0, 1, 0]], [[2, 0, 0], [3, 0, 0], [2, 1, 0]], [[0, 0, 0], [3, 0, 0], [0, 1, 0]]];
  const corners = [...new Map(faces.flat().map((c) => [c.join(), c])).values()];
  const list = indexed ? corners : faces.flat();
  for (const name of ['decals', 'body']) {
    const prim = doc.createPrimitive().setMaterial(doc.createMaterial('paint'));
    prim.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(list.flat())).setBuffer(buffer));
    if (indexed) prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint16Array.from(faces.flat(), (c) => corners.findIndex((o) => o.join() === c.join()))).setBuffer(buffer));
    scene.addChild(doc.createNode(name).setTranslation([2, 0, 0]).setMesh(doc.createMesh(name).addPrimitive(prim)));
  }
  return doc;
}
/** Each part's faces, by the corners they span in x. */
const spans = (doc) =>
  Object.fromEntries(
    doc.getRoot().listMeshes().map((mesh) => [
      mesh.getName(),
      mesh.listPrimitives().flatMap((prim) => {
        const [pos, index] = [prim.getAttribute('POSITION'), prim.getIndices()];
        const x = (i) => pos.getElement(index ? index.getScalar(i) : i, [])[0] + 2;
        return Array.from({ length: (index ? index.getCount() : pos.getCount()) / 3 }, (_, f) => [0, 1, 2].map((k) => x(f * 3 + k))).map((s) => `${Math.min(...s)} to ${Math.max(...s)}`);
      }),
    ]),
  );

describe('faces left out of a download', () => {
  it.each([true, false])('whole faces of the named part inside the box go, whatever else is there (indexed: %s)', (indexed) => {
    const doc = signs(indexed);
    // (The game draws the model mirrored: its x 2 to 3 is -3 to -2 there.)
    const rules = [{ part: 'decals', box: [-3.1, -0.1, -0.1, -1.9, 1.1, 0.1] }];
    expect(leaveOut(doc, rules)).toBe(1);
    expect(spans(doc)).toEqual({ decals: ['4 to 5', '2 to 5'], body: ['2 to 3', '4 to 5', '2 to 5'] });
    expect(leaveOut(doc, rules), 'once more').toBe(0);
  });

  it('a part with nothing left goes whole', () => {
    const doc = signs(true);
    expect(leaveOut(doc, [{ part: 'decals', box: [-6, -1, -1, 0, 2, 1] }])).toBe(3);
    expect(spans(doc)).toEqual({ decals: [], body: ['2 to 3', '4 to 5', '2 to 5'] });
  });

  it('a part the model hasn’t got is a mistake in the pack’s file', () => {
    expect(() => leaveOut(signs(true), [{ part: 'lettering', box: [-6, -1, -1, 0, 2, 1] }])).toThrow('no part is called lettering');
  });

  it('every shipped prop with `leaveOut` is without them', async () => {
    const dir = join(ROOT, 'content/props');
    const props = readdirSync(dir).flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')).props).filter((p) => p.leaveOut);
    expect(props.map((p) => p.id)).toEqual(['car_pickup']);
    for (const p of props) {
      expect(p.leaveOut.every((r) => r.what), `${p.id} says what they are`).toBe(true);
      expect(leaveOut(await shipped(p.id), p.leaveOut), p.id).toBe(0);
    }
  });

  it('the pickup’s tailgate is one closed sheet, nothing on it where the name stood', async () => {
    // Its faces that look back between the bumper and the rim, and where a look from behind meets them first.
    const back = [];
    for (const [a, b, c] of sceneTriangles((await shipped('car_pickup')).getRoot().listScenes()[0])) {
      const facing = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (facing < 0 && [a, b, c].every((v) => v[2] < -1.8 && v[2] > -1.95)) back.push([a, b, c]);
    }
    const met = (x, y) =>
      back.flatMap(([a, b, c]) => {
        const d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
        const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d;
        const v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d;
        return u >= 0 && v >= 0 && u + v <= 1 ? [a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2])] : [];
      });
    for (let x = -0.55; x <= 0.55; x += 0.05) for (let y = 1; y <= 1.17; y += 0.02) expect(met(x, y).length, `at ${x.toFixed(2)}, ${y.toFixed(2)}`).toBe(1);
  });
});
