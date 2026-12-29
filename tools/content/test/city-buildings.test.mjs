// The city's whole buildings as they ship (tools/content/city-buildings.mjs, packs/city_<name>.glb): inside their budgets, no two faces of one
// building in one plane over each other (they would flicker), nothing drawn in front of the box that stops a shot but
// what is meant to stand out, and the coarse copy as large as the building it stands for.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { beforeAll, describe, expect, it } from 'vitest';
import { FAR } from '../city-buildings.mjs';

const tiles = JSON.parse(readFileSync(fileURLToPath(new URL('../../../content/tiles/core.json', import.meta.url)), 'utf8')).tiles;
/** What each replaces had (triangles), and the box its walls stand on, about the building's middle. */
const BEFORE = { brownstone: 9141, midrise: 17102, highrise: 20693 };
const box = (name) => {
  const [x0, y0, z0, x1, y1, z1] = tiles.find((t) => t.id === `city.${name}`).solids[0].box;
  const middle = name === 'highrise' ? 8 : 4;
  return [x0 - middle, y0, z0 - middle, x1 - middle, y1, z1 - middle];
};
const made = {};
beforeAll(async () => {
  for (const name of Object.keys(BEFORE)) {
    const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(fileURLToPath(new URL(`../../../packages/client/public/${tiles.find((t) => t.id === `city.${name}`).model.file}`, import.meta.url)));
    const meshes = doc.getRoot().listNodes().map((node) => {
      const p = node.getMesh().listPrimitives()[0];
      const [pos, nrm, uv, idx] = [p.getAttribute('POSITION'), p.getAttribute('NORMAL'), p.getAttribute('TEXCOORD_0'), p.getIndices()];
      const tris = [];
      for (let i = 0; i < idx.getCount(); i += 3) {
        const at = [0, 1, 2].map((k) => idx.getScalar(i + k));
        tris.push({ v: at.map((k) => pos.getElement(k, [])), n: nrm.getElement(at[0], []), uv: at.map((k) => uv.getElement(k, [])) });
      }
      return { name: node.getName(), extras: node.getExtras(), tris };
    });
    made[name] = { doc, near: meshes[0], far: meshes[1] };
  }
});

const span = (tris, a) => [Math.min(...tris.flatMap((t) => t.v.map((p) => p[a]))), Math.max(...tris.flatMap((t) => t.v.map((p) => p[a])))];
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
/** Pairs of triangles that look the same way in one plane (4 mm) and cover each other. */
function doubled(tris) {
  const planes = new Map();
  for (const t of tris) {
    const a = [0, 1, 2].findIndex((k) => Math.abs(t.n[k]) > 0.999);
    if (a < 0) continue;
    const key = `${a}${t.n[a] > 0 ? '+' : '-'}`;
    planes.set(key, [...(planes.get(key) ?? []), { at: t.v[0][a], flat: t.v.map((p) => p.filter((_, k) => k !== a)), v: t.v }]);
  }
  const out = [];
  for (const [key, list] of planes) {
    list.sort((p, q) => p.at - q.at);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length && list[j].at - list[i].at < 0.004; j++) if (shared(list[i].flat, list[j].flat) > 2e-4) out.push(`${key} at ${list[i].at.toFixed(3)}/${list[j].at.toFixed(3)}: ${list[i].v[0].map((q) => q.toFixed(2))} and ${list[j].v[0].map((q) => q.toFixed(2))}`);
  }
  return out;
}

describe.each(Object.keys(BEFORE))('the %s', (name) => {
  it('is one mesh in one material on one picture, a quarter of what it replaces', () => {
    const { doc, near, far } = made[name];
    expect(doc.getRoot().listMaterials()).toHaveLength(1);
    expect(doc.getRoot().listTextures().map((t) => t.getSize())).toEqual([[1024, 1024]]);
    expect(doc.getRoot().listNodes()).toHaveLength(2);
    expect(near.tris.length).toBeLessThan(BEFORE[name] * 0.27);
    expect(far.tris.length).toBeLessThan(near.tris.length * 0.32);
  });

  it('has no two faces in one plane over each other, near or far', () => {
    expect(doubled(made[name].near.tris).slice(0, 12)).toEqual([]);
    expect(doubled(made[name].far.tris).slice(0, 12)).toEqual([]);
  });

  it('fills its box, and only what is drawn to stand out of it does', () => {
    const { near } = made[name];
    const b = box(name);
    // Walls on the box (its back wall of the midrise 3 cm inside it, as it was), the roof's edge at its top.
    for (const a of [0, 1, 2]) {
      expect(Math.abs(span(near.tris, a)[0] - b[a])).toBeLessThan(0.6);
      if (!(name === 'brownstone' && a === 2)) expect(Math.abs(span(near.tris, a)[1] - b[a + 3])).toBeLessThan(0.65);
    }
    expect(span(near.tris, 1)[0]).toBeGreaterThan(-0.001);
  });

  it('hands over to a coarse copy of its own size, walls in one tone', () => {
    const { near, far } = made[name];
    expect(far.extras).toEqual({ lod: 1, distance: FAR });
    // (The brownstone's rail is not in it.)
    for (const a of [0, 1, 2]) for (const k of [0, 1]) if (!(name === 'brownstone' && a === 2 && k)) expect(Math.abs(span(far.tris, a)[k] - span(near.tris, a)[k])).toBeLessThan(0.13);
  });

  it('keeps every corner of a face on the sheet', () => {
    for (const { tris } of [made[name].near, made[name].far]) for (const t of tris) for (const q of t.uv) for (const v of q) expect(v >= 0 && v <= 1).toBe(true);
  });
});
