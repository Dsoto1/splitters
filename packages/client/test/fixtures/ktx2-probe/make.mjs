// The KTX2 probe's fixture (test only: never in content/ or public/, never shipped; docs/perf/2026-12-20-ktx2-feasibility.md,
// "The non-character path, exercised"). A 0.4 m box with a non-character model's three KTX2 maps, its pictures drawn here
// in code (in-house: no Meshy, pack or downloaded art): a 2048 px colour map (ETC1S), a 2048 px normal map (UASTC) and a
// 1024 px metal-roughness map (ETC1S), encoded by tools/content/ktx2.mjs as the game's own KTX2 maps are, with mipmaps.
// The probe serves it in place of gun models (docs/verify/2026-12-20-ktx2-fixture/), so the loader's non-character path
// runs in a match beside characters.
//   node packages/client/test/fixtures/ktx2-probe/make.mjs   (writes ktx2-probe.glb beside this file)
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRTextureBasisu } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { texturesToKtx2 } from '../../../../../tools/content/ktx2.mjs';

const here = dirname(fileURLToPath(import.meta.url));

/** A size × size RGB picture from `fn(x, y)` (0..1 each) as PNG bytes. */
async function picture(size, fn) {
  const raw = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b] = fn(x / size, y / size);
      const i = (y * size + x) * 3;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
    }
  }
  return new Uint8Array(await sharp(raw, { raw: { width: size, height: size, channels: 3 } }).png().toBuffer());
}

// A teal and amber checker of 16 squares a side with a soft diagonal band, so each mip level differs.
const colour = await picture(2048, (u, v) => {
  const odd = (Math.floor(u * 16) + Math.floor(v * 16)) & 1;
  const band = 0.5 + 0.5 * Math.sin((u + v) * Math.PI * 3);
  return odd ? [40 + 60 * band, 150, 140] : [220, 150 + 40 * band, 50];
});
// Rounded bumps on the same grid, as a tangent-space normal map.
const normal = await picture(2048, (u, v) => {
  const dx = Math.sin(u * Math.PI * 32) * 0.35;
  const dy = Math.sin(v * Math.PI * 32) * 0.35;
  const z = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
  return [Math.round((dx * 0.5 + 0.5) * 255), Math.round((dy * 0.5 + 0.5) * 255), Math.round((z * 0.5 + 0.5) * 255)];
});
// Roughness in green, metalness in blue: stripes of rough paint and bare metal.
const data = await picture(1024, (u) => (Math.floor(u * 8) & 1 ? [0, 90, 255] : [0, 220, 0]));

const doc = new Document();
const buffer = doc.createBuffer();
const h = 0.2;
// A box: 6 faces, 4 corners each (position, normal, uv, tangent), 2 triangles each.
const faces = [
  [[1, 0, 0], [0, 0, -1]], [[-1, 0, 0], [0, 0, 1]], [[0, 1, 0], [1, 0, 0]], [[0, -1, 0], [1, 0, 0]], [[0, 0, 1], [1, 0, 0]], [[0, 0, -1], [-1, 0, 0]],
];
const pos = [];
const nor = [];
const uv = [];
const tan = [];
const idx = [];
for (const [n, t] of faces) {
  const b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
  const base = pos.length / 3;
  for (const [s, r] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    for (let k = 0; k < 3; k++) pos.push((n[k] + t[k] * s + b[k] * r) * h);
    nor.push(...n);
    tan.push(...t, 1);
    uv.push((s + 1) / 2, (1 - r) / 2);
  }
  idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
const tex = (name, png) => doc.createTexture(name).setImage(png).setMimeType('image/png');
const material = doc
  .createMaterial('ktx2_probe')
  .setBaseColorTexture(tex('ktx2_probe_colour', colour))
  .setNormalTexture(tex('ktx2_probe_normal', normal))
  .setMetallicRoughnessTexture(tex('ktx2_probe_data', data))
  .setMetallicFactor(1)
  .setRoughnessFactor(1);
const prim = doc
  .createPrimitive()
  .setAttribute('POSITION', acc('VEC3', new Float32Array(pos)))
  .setAttribute('NORMAL', acc('VEC3', new Float32Array(nor)))
  .setAttribute('TANGENT', acc('VEC4', new Float32Array(tan)))
  .setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(uv)))
  .setIndices(acc('SCALAR', new Uint16Array(idx)))
  .setMaterial(material);
const node = doc.createNode('ktx2_probe').setMesh(doc.createMesh('ktx2_probe').addPrimitive(prim));
doc.createScene('ktx2_probe').addChild(node);
await texturesToKtx2(doc);
const out = join(here, 'ktx2-probe.glb');
writeFileSync(out, await new NodeIO().registerExtensions([KHRTextureBasisu]).writeBinary(doc));
console.log(out);
