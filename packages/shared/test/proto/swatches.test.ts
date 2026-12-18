// PROTO art01 study: a flat swatch sheet of the study grounds and their controls (never merged).
import { test } from 'vitest';
import sharp from 'sharp';
import { materialPixels } from '../../../client/src/materials/patterns.ts';
import { coreMaterials } from '../../src/index.ts';
import { GROUND_TINTS } from '../../src/map/terrain.ts';
const OUT = process.env.SWATCH_OUT ?? '/tmp/art01-swatches.png';
const IDS = [
  ['core.packed_dirt', 'core.study_clay_tint', 'core.study_clay', 'core.pbr_adobe'],
  ['core.sea_bed', 'core.study_silt_tint', 'core.study_silt', 'core.root_cover'],
  ['core.pbr_sand', 'core.study_sand_tint', 'core.study_ripples', 'core.drift_snow'],
  ['core.pbr_moss', 'core.pbr_limestone', 'core.pbr_travertine', 'core.pbr_dusty_road'],
];
const T = 240; // one tile: two repeats across
async function tile(id: string): Promise<Buffer> {
  const def = coreMaterials.get(id)!;
  let rgb: Buffer;
  if (def.texture) {
    rgb = await sharp(`/home/user/wt-art-proto/packages/client/public/textures/${def.texture}_color.jpg`).resize(T / 2, T / 2).removeAlpha().raw().toBuffer();
  } else {
    const size = 256;
    const px = materialPixels(def, size);
    rgb = await sharp(Buffer.from(px), { raw: { width: size, height: size, channels: 4 } }).resize(T / 2, T / 2).removeAlpha().raw().toBuffer();
  }
  const tint = GROUND_TINTS[id];
  if (tint) {
    const t = [1, 3, 5].map((i) => parseInt(tint.slice(i, i + 2), 16) / 255);
    for (let i = 0; i < rgb.length; i++) rgb[i] = Math.round(rgb[i]! * t[i % 3]!);
  }
  const one = await sharp(rgb, { raw: { width: T / 2, height: T / 2, channels: 3 } }).png().toBuffer();
  return sharp({ create: { width: T, height: T, channels: 3, background: '#000' } })
    .composite([0, 1].flatMap((y) => [0, 1].map((x) => ({ input: one, left: (x * T) / 2, top: (y * T) / 2 }))))
    .png().toBuffer();
}
test('swatches', async () => {
  const L = 34, G = 10;
  const W = IDS[0]!.length * (T + G) + G, H = IDS.length * (T + L + G) + G;
  const parts: sharp.OverlayOptions[] = [];
  for (const [r, row] of IDS.entries()) for (const [c, id] of row.entries()) {
    const x = G + c * (T + G), y = G + r * (T + L + G);
    parts.push({ input: await tile(id), left: x, top: y });
    const def = coreMaterials.get(id)!;
    const name = def.displayName.replace('STUDY ', '').replace('&', 'and');
    const svg = `<svg width="${T}" height="${L}" xmlns="http://www.w3.org/2000/svg"><text x="2" y="14" font-family="sans-serif" font-size="13" fill="#eee">${name}</text><text x="2" y="29" font-family="monospace" font-size="11" fill="#aaa">${id}${def.category !== 'Ground' ? ' (' + def.category + ')' : ''}</text></svg>`;
    parts.push({ input: Buffer.from(svg), left: x, top: y + T });
  }
  await sharp({ create: { width: W, height: H, channels: 3, background: '#1c1c1e' } }).composite(parts).png().toFile(OUT);
}, 120000);
