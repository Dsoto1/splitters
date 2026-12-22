// The faces of the props are there from the side they are looked at (a face is drawn from its front only).
// `backs` (tools/content/backs.mjs): a sheet modelled with one side gets its other one. St. Jasper's request 29: a
// shower's curtain wasn't there from behind, so a shower had to stand with its curtain to the door.
// Pieces we model ourselves (tools/content/pieces.mjs, build-kit-props.mjs): no face is wound against its own normal.
// Ten were (22 December 2026): the Pediment had no roof seen from above, half of the Ornate Arch was inside out.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { describe, expect, it } from 'vitest';
import { addBacks } from '../backs.mjs';
import { Piece } from '../pieces.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

/** The faces of a part: each one's corners, its area and the way it faces (from the order of its corners), and its corners' own normals. */
const faces = (prim) => {
  const [pos, nor, index] = [prim.getAttribute('POSITION'), prim.getAttribute('NORMAL'), prim.getIndices()];
  const at = (i) => (index ? index.getScalar(i) : i);
  return Array.from({ length: (index ? index.getCount() : pos.getCount()) / 3 }, (_, f) => {
    const corners = [0, 1, 2].map((k) => pos.getElement(at(f * 3 + k), [0, 0, 0]));
    const [a, b, c] = corners;
    const [u, v] = [b.map((x, i) => x - a[i]), c.map((x, i) => x - a[i])];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const size = Math.hypot(...n);
    return { corners, area: size / 2, facing: n.map((x) => x / (size || 1)), normals: nor ? [0, 1, 2].map((k) => nor.getElement(at(f * 3 + k), [0, 0, 0])) : [] };
  });
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A sheet of two faces looking along +z, and a second part; `indexed`: with an index, or three corners to a face. */
function sheet(indexed) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const corners = [[0, 0, 0], [1, 0, 0], [1, 2, 0], [0, 2, 0]];
  const order = [0, 1, 2, 0, 2, 3];
  const list = indexed ? corners : order.map((i) => corners[i]);
  const part = (name) => {
    const prim = doc.createPrimitive().setMaterial(doc.createMaterial(name));
    prim.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(list.flat())).setBuffer(buffer));
    prim.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(list.flatMap(() => [0, 0, 1]))).setBuffer(buffer));
    prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setNormalized(true).setArray(new Uint8Array(list.flatMap((_, i) => [i, 50, 200]))).setBuffer(buffer));
    if (indexed) prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(order)).setBuffer(buffer));
    return prim;
  };
  const mesh = doc.createMesh().addPrimitive(part('cloth')).addPrimitive(part('rod'));
  doc.createScene().addChild(doc.createNode().setMesh(mesh));
  return { doc, cloth: mesh.listPrimitives()[0], rod: mesh.listPrimitives()[1] };
}

describe('a sheet’s other side', () => {
  it.each([true, false])('each face of the named material gets a twin turned round, lit from its own side; other parts stay (indexed: %s)', (indexed) => {
    const { doc, cloth, rod } = sheet(indexed);
    expect(addBacks(doc, ['cloth'])).toBe(2);
    const all = faces(cloth);
    expect(all.map((f) => f.facing[2])).toEqual([1, 1, -1, -1]);
    for (const f of all) for (const n of f.normals) expect(dot(n, f.facing)).toBeCloseTo(1);
    // The twin lies on the face itself, and keeps its colours.
    const place = (f) => f.corners.map((c) => c.join()).sort().join(' ');
    expect(all.slice(2).map(place)).toEqual(all.slice(0, 2).map(place));
    const colour = cloth.getAttribute('COLOR_0');
    expect(colour.getNormalized()).toBe(true);
    const half = colour.getCount() / 2;
    expect([...colour.getArray().slice(half * 3)]).toEqual([...colour.getArray().slice(0, half * 3)]);
    expect(faces(rod).map((f) => f.facing[2])).toEqual([1, 1]);
  });

  it('a material no part has is a mistake in the pack’s file', () => {
    expect(() => addBacks(sheet(true).doc, ['cloth', 'curtain'])).toThrow('no part is made of curtain');
  });

  it('every shipped prop with `backs` has them: as much of the sheet faces one way as the other', async () => {
    const pack = JSON.parse(readFileSync(join(ROOT, 'content/props/quaternius-house-interior.json'), 'utf8'));
    const props = pack.props.filter((p) => p.backs);
    expect(props.map((p) => p.id)).toEqual(['hm_shower', 'hm_houseplant']);
    for (const p of props) {
      const doc = await io.read(join(ROOT, `packages/client/public/props/${p.id}.glb`));
      const parts = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).filter((q) => p.backs.includes(q.getMaterial()?.getName()));
      const list = parts.flatMap(faces);
      const total = list.reduce((s, f) => s + f.area, 0);
      expect(total, p.id).toBeGreaterThan(0);
      for (const axis of [0, 1, 2]) expect(Math.abs(list.reduce((s, f) => s + f.area * f.facing[axis], 0)) / total, `${p.id}, axis ${axis}`).toBeLessThan(0.001);
    }
  });
});

describe('pieces we model ourselves face outward', () => {
  /** A piece as it is written: its faces, in metres. */
  const drawn = (make) => {
    const piece = new Piece('test', { m: { color: [1, 1, 1] } });
    make(piece);
    const { pos, nrm, idx } = piece.parts.get('m');
    const doc = new Document();
    const buffer = doc.createBuffer();
    const list = (of) => doc.createAccessor().setType('VEC3').setArray(new Float32Array(of)).setBuffer(buffer);
    return faces(doc.createPrimitive().setAttribute('POSITION', list(pos)).setAttribute('NORMAL', list(nrm)).setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(idx)).setBuffer(buffer)));
  };

  it('a box: whichever two opposite corners it is given (a mirrored pair is `s * a, s * b`)', () => {
    for (let swap = 0; swap < 8; swap++) {
      const [lo, hi] = [[-3, 0, 1], [-1, 2, 5]];
      const pick = (one, other) => one.map((v, i) => (swap & (1 << i) ? other[i] : v));
      for (const yaw of [0, 0.7]) {
        const all = drawn((p) => p.box('m', pick(lo, hi), pick(hi, lo), yaw));
        expect(all).toHaveLength(12);
        for (const f of all) {
          // Out of the box's middle, as the side is lit.
          const out = f.corners.reduce((s, c) => s.map((v, i) => v + c[i] / 3), [0, 0, 0]).map((v, i) => v - [-2, 1, 3][i]);
          expect(dot(out, f.facing), `corners swapped ${swap}, turned ${yaw}`).toBeGreaterThan(0);
          for (const n of f.normals) expect(dot(n, f.facing)).toBeCloseTo(1);
        }
      }
    }
  });

  it('a flat face: whichever way round its corners go', () => {
    const [a, b, c, d] = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]];
    for (const n of [[0, 0, 1], [0, 0, -1]]) {
      for (const make of [(p) => p.quad('m', a, b, c, d, n), (p) => p.quad('m', d, c, b, a, n), (p) => p.tri('m', a, b, c, n), (p) => p.tri('m', c, b, a, n)]) {
        for (const f of drawn(make)) expect(dot(f.facing, n)).toBeCloseTo(1);
      }
    }
  });

  it('every shipped prop of our own packs', async () => {
    const lock = JSON.parse(readFileSync(join(ROOT, 'content/props.lock.json'), 'utf8'));
    const own = lock.files.filter((f) => f.source.startsWith('tiletrigger-'));
    expect(own.length).toBeGreaterThan(200);
    const wrong = [];
    for (const { file } of own) {
      const doc = await io.read(join(ROOT, 'packages/client/public', file));
      let [all, against] = [0, 0];
      for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
        for (const f of faces(prim)) {
          all += f.area;
          if (f.normals.length && f.normals.reduce((s, n) => s + dot(n, f.facing), 0) / 3 < -0.3) against += f.area;
        }
      }
      // (The dory's twisted end planks are 0.4 % of it.)
      if (against > all * 0.005) wrong.push(`${file}: ${((100 * against) / all).toFixed(1)} %`);
    }
    expect(wrong).toEqual([]);
  });
});
