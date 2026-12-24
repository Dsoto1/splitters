// The kit props' GLB writer: one material per model (the piece's surface: its roughness, metalness and the shared
// detail picture, as tools/content/surfaces.mjs gives the Kenney props), vertex colours for everything else, and lower
// levels of detail as nodes with glTF extras { lod, distance } (the contract ModelLibrary and the prop batches read,
// as tools/content/nature.mjs and env/mesh.mjs write it). One material keeps every level one mesh, so instances and
// batched copies pick their level by distance. A set with a second surface (kit/set.mjs: `mesh.second`, where its
// vertices and triangles begin) has two: a mesh of two primitives, each with its own material, on every level.
//
// The detail picture reads the second set of texture coordinates (TEXCOORD_1), box-projected in metres along the
// axis each face looks most (surfaces.mjs does the same for the Kenney props), stored as whole millimetres.
//
// A weathered family (`wear`: the kit's shared weathering material, kit/weathering.mjs) adds its picture to the
// material's extras ({ wear: { map, tile, macro } }) and, on each level that has them (`mesh.wear`), its rust and
// streak masks a vertex as the first set of texture coordinates (TEXCOORD_0, floats).

import { Document, NodeIO } from '@gltf-transform/core';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { norm } from '../env/mesh.mjs';

const R = (x, q = 1e4) => {
  const v = Math.round(x * q) / q;
  return Object.is(v, -0) ? 0 : v;
};
/** Metres per unit of the detail coordinates. */
export const UV_UNIT = 0.001;

/** Where a point of a face looking along `n` reads the detail picture (metres): along the axis the face looks most. */
export function detailCoords(x, y, z, n) {
  const [ax, ay, az] = n.map(Math.abs);
  // In the drawn space (x mirrored), as surfaces.mjs projects a built Kenney prop.
  return ax >= ay && ax >= az ? [z, y] : ay >= az ? [-x, z] : [-x, y];
}

/**
 * Write a kit prop. `levels`: [{ distance, mesh }] (level 0 first; `distance` where the level takes over). `surface`:
 * the content/surfaces.json entry ({ id, tile, roughness, metallic, detail }); `second`: the one of the meshes' second part.
 * Returns the GLB bytes.
 */
export async function writeKitModel(name, levels, surface, wear = null, second = null) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('scene');
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  const materialOf = (s) =>
    doc
      .createMaterial(`kit_${s.id}`)
      .setBaseColorFactor([1, 1, 1, 1])
      .setMetallicFactor(s.metallic)
      .setRoughnessFactor(s.roughness)
      .setExtras({ surface: s.id, ...(s.tile ? { tile: s.tile, uv: UV_UNIT, detail: [s.detail.albedo, s.detail.roughness, s.detail.bump] } : {}), ...(wear ? { wear } : {}) });
  const material = materialOf(surface);
  const material2 = second ? materialOf(second) : null;
  levels.forEach((level, i) => {
    const m = level.mesh;
    const mesh = doc.createMesh(i ? `${name}_lod${i}` : name);
    // Game space → glTF space: x mirrored (Babylon's importer mirrors it back), so faces turn the other way.
    const P = new Float32Array(m.P.length);
    const N = new Int8Array(m.N.length);
    const UV = new Int16Array((m.P.length / 3) * 2);
    for (let v = 0; v < m.P.length; v += 3) {
      const x = m.P[v];
      const y = m.P[v + 1];
      const z = m.P[v + 2];
      P[v] = R(-x);
      P[v + 1] = R(y);
      P[v + 2] = R(z);
      const n = norm([m.N[v], m.N[v + 1], m.N[v + 2]]);
      N[v] = Math.round(-n[0] * 127);
      N[v + 1] = Math.round(n[1] * 127);
      N[v + 2] = Math.round(n[2] * 127);
      const k = (v / 3) * 2;
      // (A set's pieces bring their own, read where each piece stood by itself: kit/set.mjs.)
      const [u, w] = m.detail ? [m.detail[k], m.detail[k + 1]] : detailCoords(x, y, z, n);
      UV[k] = Math.max(-32767, Math.min(32767, Math.round(u / UV_UNIT)));
      UV[k + 1] = Math.max(-32767, Math.min(32767, Math.round(-w / UV_UNIT)));
    }
    const C = m.C.map((x) => R(Math.min(1, Math.max(0, x)), 1e3));
    // One primitive a material: vertices v0 to v1 and the triangles i0 to i1 that use them.
    const part = (v0, v1, i0, i1, mat) => {
      const I = v1 - v0 > 65535 ? new Uint32Array(i1 - i0) : new Uint16Array(i1 - i0);
      for (let t = 0; t < I.length; t += 3) {
        I[t] = m.I[i0 + t] - v0;
        I[t + 1] = m.I[i0 + t + 2] - v0;
        I[t + 2] = m.I[i0 + t + 1] - v0;
      }
      const prim = doc
        .createPrimitive()
        .setIndices(doc.createAccessor().setType('SCALAR').setArray(I).setBuffer(buffer))
        .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(P.slice(v0 * 3, v1 * 3)).setBuffer(buffer))
        .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(N.slice(v0 * 3, v1 * 3)).setNormalized(true).setBuffer(buffer))
        .setAttribute('TEXCOORD_1', doc.createAccessor().setType('VEC2').setArray(UV.slice(v0 * 2, v1 * 2)).setBuffer(buffer))
        // Colours as floats: the prop batches rebuild a model's geometry from its vertex data, which reads normalised byte
        // colours wrong (client game/propBatches.ts); floats come through as they are.
        .setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(new Float32Array(C.slice(v0 * 3, v1 * 3))).setBuffer(buffer))
        .setMaterial(mat);
      mesh.addPrimitive(prim);
      return prim;
    };
    const cut = material2 && m.second ? m.second : { vertex: m.vertexCount, index: m.I.length };
    const prim = part(0, cut.vertex, 0, cut.index, material);
    if (cut.index < m.I.length) part(cut.vertex, m.vertexCount, cut.index, m.I.length, material2);
    if (wear && m.wear) prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(m.UV.map((x) => R(Math.min(1, Math.max(0, x)), 1e3)))).setBuffer(buffer));
    const node = doc.createNode(i ? `${name}_lod${i}` : name).setMesh(mesh);
    if (i) node.setExtras({ lod: i, distance: level.distance });
    scene.addChild(node);
  });
  return Buffer.from(await new NodeIO().registerExtensions([KHRMeshQuantization]).writeBinary(doc));
}
