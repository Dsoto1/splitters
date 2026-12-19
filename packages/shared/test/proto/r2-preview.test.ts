// PROTO art01-a round two (proto/art01-study, never merged): quick looks at pattern variants without a client build.
//   R2_OUT=<dir> R2_IDS=core.study_silt_r1,core.river_silt VITEST_MAX_WORKERS=1 pnpm --filter @tiletrigger/shared exec vitest run test/proto/r2-preview.test.ts
// For each id: flat 6 x 6 repeats (56 px each), and a crude grazing view (eye 1.72 m, pitch -0.3, 16 samples a pixel,
// no lighting): only good for seeing whether a pattern lines up into a figure 8 to 15 m away. The real pictures come
// from tools/proto/art01-study-pictures.mjs.
import { test } from 'vitest';
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { materialPixels, patternSize } from '../../../client/src/materials/patterns.ts';
import { coreMaterials } from '../../src/index.ts';
const OUT = process.env.R2_OUT ?? '/tmp/art01a-r2-preview';
const IDS = (process.env.R2_IDS ?? 'core.study_silt_r1,core.river_silt,core.study_silt_b').split(',');
function views(id: string) {
  const def = coreMaterials.get(id)!;
  const S = patternSize(def), px = materialPixels(def, S), rep = def.scale;
  const at = (x: number, z: number, o: number[]) => {
    const u = ((x / rep) % 1 + 1) % 1, v = ((z / rep) % 1 + 1) % 1;
    const i = ((Math.floor(v * S) % S) * S + (Math.floor(u * S) % S)) * 4;
    o[0]! += px[i]!; o[1]! += px[i + 1]!; o[2]! += px[i + 2]!;
  };
  const W = 640, H = 360, flat = Buffer.alloc(336 * 336 * 3), graze = Buffer.alloc(W * H * 3);
  for (let y = 0; y < 336; y++) for (let x = 0; x < 336; x++) {
    const o = [0, 0, 0]; for (let k = 0; k < 16; k++) at(((x + (k % 4 + 0.5) / 4) / 56) * 4, ((y + ((k >> 2) + 0.5) / 4) / 56) * 4, o);
    for (let c = 0; c < 3; c++) flat[(y * 336 + x) * 3 + c] = o[c]! / 16;
  }
  const f = 1 / Math.tan(1.35 / 2), pitch = -0.3, eye = 1.72, yaw = -0.915;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = [0, 0, 0]; let n = 0;
    for (let k = 0; k < 16; k++) {
      const sx = (((x + (k % 4 + 0.5) / 4) / W) * 2 - 1) * (W / H), sy = 1 - ((y + ((k >> 2) + 0.5) / 4) / H) * 2;
      const dy0 = sy, dz0 = f; // camera space, then pitch, then yaw
      const dy = dy0 * Math.cos(pitch) + dz0 * Math.sin(pitch), dz1 = -dy0 * Math.sin(pitch) + dz0 * Math.cos(pitch);
      if (dy >= -0.001) continue;
      const t = eye / -dy, lx = sx * t, lz = dz1 * t;
      if (Math.hypot(lx, lz) > 60) continue;
      at(lx * Math.cos(yaw) + lz * Math.sin(yaw), -lx * Math.sin(yaw) + lz * Math.cos(yaw), o); n++;
    }
    for (let c = 0; c < 3; c++) graze[(y * W + x) * 3 + c] = n ? o[c]! / n : [120, 150, 190][c]!;
  }
  return { flat, graze, W, H };
}
test('r2 preview', async () => {
  mkdirSync(OUT, { recursive: true });
  const parts: sharp.OverlayOptions[] = [];
  for (const [i, id] of IDS.entries()) {
    const v = views(id);
    parts.push({ input: v.flat, raw: { width: 336, height: 336, channels: 3 }, left: i * 650, top: 0 });
    parts.push({ input: v.graze, raw: { width: v.W, height: v.H, channels: 3 }, left: i * 650, top: 346 });
  }
  await sharp({ create: { width: IDS.length * 650, height: 716, channels: 3, background: '#1c1c1e' } }).composite(parts).jpeg({ quality: 88 }).toFile(`${OUT}/preview.jpg`);
}, 120000);
