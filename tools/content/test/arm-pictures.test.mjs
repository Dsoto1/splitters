// ARMS-RUST: the colours the client reckons with for the shared first-person arms (client content/dye.ts ARM_PICTURES),
// measured again from the arms and pictures that ship. New arms or pictures: put the measured numbers there.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import sharp from 'sharp';
import { expect, test } from 'vitest';
import { mainColour } from '../arm-colours.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const DIR = join(ROOT, 'packages/client/public/characters');
const linear = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** Over the forearms and hands (all that first person shows), by area: the picture's lightness for the sleeve and the glove, the hands' linear colour. */
async function measure(body) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(join(DIR, `ranger_arms_${body}.glb`));
  await doc.transform(dequantize());
  const picture = async (id) => sharp(join(DIR, `textures/${id}.jpg`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const pics = { MI_Ranger: await picture('ranger'), skin: await picture(`skin_${body}`) };
  const sums = { cloth: [0, 0], trim: [0, 0], hands: [0, 0, 0, 0] };
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    // (Neither the far copies nor the female's bracers, which only the ranger wears.)
    if (!mesh || /_lod|_Bracer/.test(mesh.getName())) continue;
    const names = node.getSkin().listJoints().map((j) => j.getName());
    for (const prim of mesh.listPrimitives()) {
      const outfit = prim.getMaterial().getName() === 'MI_Ranger';
      const { data, info } = outfit ? pics.MI_Ranger : pics.skin;
      const [pos, uv, joints, weights] = ['POSITION', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'].map((s) => prim.getAttribute(s));
      const index = prim.getIndices();
      for (let t = 0; t < index.getCount(); t += 3) {
        const v = [0, 1, 2].map((k) => index.getScalar(t + k));
        const w = weights.getElement(v[0], []);
        if (/clavicle|upperarm|spine/.test(names[joints.getElement(v[0], [])[w.indexOf(Math.max(...w))]])) continue;
        const [a, b, c] = v.map((i) => pos.getElement(i, []));
        const p = b.map((x, i) => x - a[i]);
        const q = c.map((x, i) => x - a[i]);
        const area = Math.hypot(p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]);
        const at = v.map((i) => uv.getElement(i, []));
        const [x, y] = [0, 1].map((i) => ((((at[0][i] + at[1][i] + at[2][i]) / 3) % 1) + 1) % 1);
        const o = (Math.floor(y * info.height) * info.width + Math.floor(x * info.width)) * 3;
        const rgb = [data[o], data[o + 1], data[o + 2]];
        if (outfit) {
          const region = rgb[1] > rgb[0] ? sums.cloth : sums.trim;
          region[0] += (area * (Math.max(...rgb) + Math.min(...rgb))) / 510;
          region[1] += area;
        } else {
          rgb.forEach((c, i) => (sums.hands[i] += area * linear(c)));
          sums.hands[3] += area;
        }
      }
    }
  }
  return { cloth: sums.cloth[0] / sums.cloth[1], trim: sums.trim[0] / sums.trim[1], hands: [0, 1, 2].map((i) => sums.hands[i] / sums.hands[3]) };
}

test('the shared arms\' share of their pictures is what the client\'s dyes reckon with', async () => {
  const source = readFileSync(join(ROOT, 'packages/client/src/content/dye.ts'), 'utf8');
  const known = source.slice(source.indexOf('ARM_PICTURES = {'));
  const number = (key) => Number(known.match(new RegExp(`${key}: ([\\d.]+)`))[1]);
  const list = (key) => known.match(new RegExp(`${key}: \\[([^\\]]+)\\]`))[1].split(',').map(Number);
  for (const [body, key] of [['m', '\\bmale'], ['f', '\\bfemale']]) {
    const m = await measure(body);
    expect(Math.abs(m.cloth - number('cloth')), `sleeve ${body}: ${m.cloth}`).toBeLessThan(0.01);
    expect(Math.abs(m.trim - number('trim')), `glove ${body}: ${m.trim}`).toBeLessThan(0.02);
    m.hands.forEach((v, i) => expect(Math.abs(v / list(key)[i] - 1), `hands ${body}: ${m.hands}`).toBeLessThan(0.05));
  }
});

test('a part\'s colour is one it has: red and blue bricks are red or blue, not the violet between; a shaded sleeve keeps its median', () => {
  const channels = (list) => [0, 1, 2].map((k) => list.map((c) => c[k]));
  const bricks = channels([...Array(50).fill([20, 60, 180]), ...Array(40).fill([215, 20, 30]), ...Array(30).fill([230, 230, 230])]);
  expect(mainColour(bricks)).toEqual([20, 60, 180]);
  const sleeve = channels(Array.from({ length: 101 }, (_, i) => [100 + i / 5, 80 + i / 5, 60 + i / 5]));
  expect(mainColour(sleeve)).toEqual([110, 90, 70]);
  expect(mainColour([[], [], []])).toBeNull();
});
