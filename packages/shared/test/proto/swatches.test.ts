// PROTO art01-a (proto/art01-study, never merged): flat swatch sheets of the three samples and their tinted controls.
//   SWATCH_OUT=<dir> VITEST_MAX_WORKERS=1 pnpm --filter @tiletrigger/shared exec vitest run test/proto/swatches.test.ts
// close.jpg: 1.5 repeats a side, a repeat drawn 256 px wide (a 128 px tile magnified 2x, as near the camera).
// repeat.jpg: 6 repeats a side at 56 px each (as from overhead), where a visible repeat shows as a grid.
import { test } from 'vitest';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { materialPixels } from '../../../client/src/materials/patterns.ts';
import { coreMaterials } from '../../src/index.ts';
import { GROUND_TINTS } from '../../src/map/terrain.ts';
const OUT = process.env.SWATCH_OUT ?? '/tmp/art01a-swatches';
const ROWS: [string, number?][][] = [
  [['core.red_clay', 128], ['core.red_clay', 256], ['core.study_clay_dirt'], ['core.study_clay_roots'], ['core.packed_dirt'], ['core.root_cover']],
  [['core.river_silt', 128], ['core.river_silt', 256], ['core.study_silt_dirt'], ['core.study_silt_roots'], ['core.study_silt_sand'], ['core.study_silt_moss']],
  [['core.rippled_sand', 128], ['core.rippled_sand', 256], ['core.study_sand_dirt'], ['core.study_sand_sand'], ['core.pbr_sand'], ['core.pbr_limestone']],
];
/** One repeat of a material as raw RGB at `side` px (bilinear from its own size), ground tint applied. */
async function repeat(id: string, size: number | undefined, side: number): Promise<Buffer> {
  const def = coreMaterials.get(id)!;
  let img: sharp.Sharp;
  if (def.texture) img = sharp(new URL(`../../../client/public/textures/${def.texture}_color.jpg`, import.meta.url).pathname);
  else {
    const s = size ?? 128;
    img = sharp(Buffer.from(materialPixels(def, s)), { raw: { width: s, height: s, channels: 4 } });
  }
  const rgb = await img.resize(side, side, { kernel: 'linear' }).removeAlpha().raw().toBuffer();
  const tint = GROUND_TINTS[id];
  if (tint) {
    const t = [1, 3, 5].map((i) => parseInt(tint.slice(i, i + 2), 16) / 255);
    for (let i = 0; i < rgb.length; i++) rgb[i] = Math.round(rgb[i]! * t[i % 3]!);
  }
  return sharp(rgb, { raw: { width: side, height: side, channels: 3 } }).png().toBuffer();
}
async function tile(id: string, size: number | undefined, side: number, n: number, T: number): Promise<Buffer> {
  const one = await repeat(id, size, side);
  const parts = [];
  for (let y = 0; y * side < T; y++) for (let x = 0; x * side < T; x++) parts.push({ input: one, left: x * side, top: y * side });
  void n;
  return sharp({ create: { width: Math.ceil(T / side) * side, height: Math.ceil(T / side) * side, channels: 3, background: '#000' } }).composite(parts).png().toBuffer().then((b) => sharp(b).extract({ left: 0, top: 0, width: T, height: T }).png().toBuffer());
}
async function sheet(file: string, side: number, T: number, title: string, grey = false) {
  const L = 34, G = 10, H0 = 30;
  const W = ROWS[0]!.length * (T + G) + G, H = H0 + ROWS.length * (T + L + G) + G;
  const parts: sharp.OverlayOptions[] = [{ input: Buffer.from(`<svg width="${W}" height="${H0}" xmlns="http://www.w3.org/2000/svg"><text x="10" y="21" font-family="sans-serif" font-size="16" fill="#eee">${title}</text></svg>`), left: 0, top: 0 }];
  for (const [r, row] of ROWS.entries()) for (const [c, [id, size]] of row.entries()) {
    const x = G + c * (T + G), y = H0 + G + r * (T + L + G);
    parts.push({ input: await tile(id, size, side, 0, T), left: x, top: y });
    const def = coreMaterials.get(id)!;
    const name = def.displayName.replace('STUDY ', '').replace('&', 'and') + (size ? ` · ${size} px` : def.texture ? ' · 512 px scan' : ' · 128 px');
    const svg = `<svg width="${T}" height="${L}" xmlns="http://www.w3.org/2000/svg"><text x="2" y="14" font-family="sans-serif" font-size="13" fill="#eee">${name}</text><text x="2" y="29" font-family="monospace" font-size="11" fill="#aaa">${id}${GROUND_TINTS[id] ? ' x ' + GROUND_TINTS[id] : ''}</text></svg>`;
    parts.push({ input: Buffer.from(svg), left: x, top: y + T });
  }
  let s = sharp(await sharp({ create: { width: W, height: H, channels: 3, background: '#1c1c1e' } }).composite(parts).png().toBuffer());
  if (grey) s = s.greyscale();
  await s.jpeg({ quality: 88 }).toFile(`${OUT}/${file}`);
}
test('swatches', async () => {
  mkdirSync(OUT, { recursive: true });
  await sheet('art01a-swatches-close.jpg', 256, 384, 'ART01-a samples, flat, close: one repeat = 256 px here (a 128 px tile magnified 2x). Left two columns: the sample at 128 and 256 px; then its tinted controls');
  await sheet('art01a-swatches-repeat.jpg', 56, 336, 'ART01-a samples, flat, 6 x 6 repeats (as from overhead): where the repeat shows as a grid');
  await sheet('art01a-swatches-repeat-grey.jpg', 56, 336, 'ART01-a samples, flat, 6 x 6 repeats, greyscale', true);
  // Paint times (budget B6: 5 ms at 128 px, 30 ms at 256 px) and mean colours.
  const out: Record<string, unknown> = {};
  for (const id of ['core.red_clay', 'core.river_silt', 'core.rippled_sand']) {
    const def = coreMaterials.get(id)!;
    const times: Record<number, number> = {};
    for (const s of [128, 256]) {
      let best = 1e9;
      for (let k = 0; k < 5; k++) { const d = { ...def, id: `${id}:t${s}:${k}` }; const t0 = performance.now(); materialPixels(d, s); best = Math.min(best, performance.now() - t0); }
      times[s] = Math.round(best * 100) / 100;
    }
    const px = materialPixels(def, 128);
    const m = [0, 0, 0];
    for (let i = 0; i < px.length; i += 4) { m[0]! += px[i]!; m[1]! += px[i + 1]!; m[2]! += px[i + 2]!; }
    out[id] = { paintMs: times, mean128: m.map((v) => Math.round(v / (128 * 128))) };
  }
  writeFileSync(`${OUT}/paint.json`, JSON.stringify(out, null, 1));
}, 120000);
