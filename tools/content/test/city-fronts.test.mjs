// The city's own fronts as they ship (tools/content/city-fronts.mjs, packs/facades_city.glb): neighbouring panels leave no
// joint to see through, no two faces of a piece lie in one plane over each other, and the set stays within what it replaced.
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { beforeAll, describe, expect, it } from 'vitest';

const FILE = fileURLToPath(new URL('../../../packages/client/public/packs/facades_city.glb', import.meta.url));
const HALF = 4 / 3;
/** name → its triangles: three corners and the way it looks. */
const pieces = new Map();
let doc;
beforeAll(async () => {
  doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(FILE);
  for (const node of doc.getRoot().listNodes()) {
    const tris = [];
    for (const p of node.getMesh()?.listPrimitives() ?? []) {
      const [pos, nrm, idx] = [p.getAttribute('POSITION'), p.getAttribute('NORMAL'), p.getIndices()];
      for (let i = 0; i < idx.getCount(); i += 3) {
        const at = [0, 1, 2].map((k) => idx.getScalar(i + k));
        tris.push({ v: at.map((k) => pos.getElement(k, [])), n: nrm.getElement(at[0], []) });
      }
    }
    if (tris.length) pieces.set(node.getName(), tris);
  }
});
/** The panels that fill a bay, storey over storey (cornices, columns and plates stand alone). */
const panels = () => [...pieces].filter(([name]) => !/^Cornice|Column|_End$/.test(name));
const span = (tris, axis) => [Math.min(...tris.flatMap((t) => t.v.map((p) => p[axis]))), Math.max(...tris.flatMap((t) => t.v.map((p) => p[axis])))];

const area = (p) => p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - y * p[(i + 1) % p.length][0], 0) / 2;
/** What two flat triangles share. */
function shared(a, b) {
  const by = area(b) < 0 ? [...b].reverse() : b;
  let left = a;
  by.forEach((p, i) => {
    const q = by[(i + 1) % by.length];
    const side = (r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    left = left.flatMap((c, k) => {
      const d = left[(k + 1) % left.length];
      const [s, t] = [side(c), side(d)];
      return [...(s >= 0 ? [c] : []), ...(s * t < 0 ? [[c[0] + ((d[0] - c[0]) * s) / (s - t), c[1] + ((d[1] - c[1]) * s) / (s - t)]] : [])];
    });
  });
  return left.length ? Math.abs(area(left)) : 0;
}

describe("the city's own fronts", () => {
  it('replace the old set with no more triangles than its 2,000, in one material', () => {
    expect(pieces.size).toBe(22);
    expect([...pieces.values()].reduce((s, t) => s + t.length, 0)).toBeLessThanOrEqual(2000);
    expect(doc.getRoot().listMaterials()).toHaveLength(1);
    expect(doc.getRoot().listTextures()).toHaveLength(1);
  });

  it("a panel's face laps its neighbours', beside it and over it, and so do its top and its underside", () => {
    expect(panels().length).toBeGreaterThan(10);
    for (const [name, tris] of panels()) {
      const tall = span(tris, 1)[1] > 2 ? 4 : HALF;
      const face = tris.filter((t) => t.n[2] > 0.99 && t.v.every((p) => Math.abs(p[2]) < 1e-6));
      for (const [axis, from, to] of [[0, -HALF, HALF], [1, 0, tall]]) {
        const [a, b] = span(face, axis);
        expect(a, `${name}: its face from`).toBeLessThanOrEqual(from + 1e-6);
        expect(b - to, `${name}: its face past ${to.toFixed(2)}`).toBeGreaterThan(0.0005);
      }
      for (const up of [1, -1]) {
        const lid = tris.filter((t) => t.n[1] * up > 0.99 && t.v.every((p) => Math.abs(p[1] - (up > 0 ? tall : 0)) < 0.01));
        const [[x0, x1], [z0, z1]] = [span(lid, 0), span(lid, 2)];
        expect(Math.min(-x0, x1) - HALF, `${name}: its ${up > 0 ? 'top' : 'underside'} past the bay`).toBeGreaterThan(0.0005);
        // (Our wall stands 32 cm behind the face.)
        expect(z0, `${name}: its ${up > 0 ? 'top' : 'underside'} reaches our wall`).toBeLessThan(-0.32);
        expect(z1).toBeGreaterThan(-1e-6);
      }
    }
  });

  it('no two faces of a piece lie in one plane over each other', () => {
    const found = [];
    for (const [name, tris] of pieces)
      for (let i = 0; i < tris.length; i++)
        for (let j = i + 1; j < tris.length; j++) {
          const [a, b] = [tris[i], tris[j]];
          if (a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2] < 0.999) continue;
          if (Math.abs(a.n.reduce((s, x, k) => s + x * (b.v[0][k] - a.v[0][k]), 0)) > 0.002) continue;
          const axis = a.n.map(Math.abs).indexOf(Math.max(...a.n.map(Math.abs)));
          const flat = (t) => t.v.map((p) => p.filter((_, k) => k !== axis));
          const over = shared(flat(a), flat(b));
          if (over > 2e-5) found.push(`${name}: ${(over * 1e4).toFixed(1)} cm² at ${a.v[0].map((v) => v.toFixed(2))}`);
        }
    expect(found).toEqual([]);
  });
});
