// PROTO art02-a / art03-a (proto/art02-study, never merged): flat sheets of the samples and their controls, drawn to
// scale as an upright wall (v up): each cell is W x H metres of the material at its own repeat size.
//   SWATCH_OUT=<dir> VITEST_MAX_WORKERS=1 pnpm exec vitest run packages/shared/test/proto/art02-swatches.test.ts
// Also writes paint.json: best-of-five paint time at 128 and 256 px, mean colour and greyscale spread of every sample.
import { test } from 'vitest';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { materialPixels } from '../../../client/src/materials/patterns.ts';
import { coreMaterials } from '../../src/index.ts';
const OUT = process.env.SWATCH_OUT ?? '/tmp/art02a-swatches';
type Cell = { id: string; size?: number; tint?: string; note?: string };
const c = (id: string, size?: number, tint?: string, note?: string): Cell => ({ id, size, tint, note });
const ART02: Cell[][] = [
  [c('core.temple_inlay', undefined, undefined, 'control'), c('core.carved_stone', undefined, '#3ea19b', '(i) tinted'), c('core.study_jade_fret', undefined, undefined, '(ii) fret recoloured'), c('core.study_jade_inlay', undefined, undefined, '(ii) inlay recoloured'), c('core.jade_band', 128, undefined, '(iii) new pattern'), c('core.jade_band', 256, undefined, '(iii) new pattern')],
  [c('core.dome_tiles', undefined, undefined, 'control'), c('core.zellige', undefined, '#fff6dc', '(i) tinted'), c('core.study_fan_scales', undefined, undefined, '(ii) scales recoloured'), c('core.study_fan_scales_b', undefined, undefined, '(ii) scales recoloured'), c('core.lapis_fan', 128, undefined, '(iii) new pattern'), c('core.lapis_fan', 256, undefined, '(iii) new pattern')],
];
const GAPS: Cell[][] = [
  [c('core.oak_planks', undefined, undefined, 'control'), c('core.parquet', 128, undefined, 'new'), c('core.parquet', 256, undefined, 'new'), c('core.pbr_terrazzo', undefined, undefined, 'control'), c('core.linoleum', 128, undefined, 'new'), c('core.linoleum', 256, undefined, 'new')],
  [c('core.white_tiles', undefined, undefined, 'control'), c('core.whitewash', undefined, undefined, 'control'), c('core.acoustic_panel', 128, undefined, 'new'), c('core.acoustic_panel', 256, undefined, 'new'), c('core.paint_gloss', undefined, '#7f9482', 'control, tinted'), c('core.pbr_floorboards', undefined, undefined, 'control')],
];
const WEAR: Cell[][] = [
  [c('core.plaster', undefined, '#e8c078', 'clean (3 m repeat)'), c('core.study_plaster4', 128, undefined, 'clean (4 m repeat)'), c('core.plaster_chipped', 128), c('core.plaster_chipped', 256), c('core.plaster_damp', 128), c('core.plaster_salt', 128), c('core.plaster_salt', 256)],
  [c('core.pbr_limestone', undefined, undefined, 'clean (3 m repeat)'), c('core.pbr_limestone', undefined, '#a8adb8', 'clean, tinted (the band)'), c('core.limestone_chipped'), c('core.limestone_damp'), c('core.limestone_salt'), c('core.stucco', undefined, undefined, 'control'), c('core.damaged_plaster', undefined, undefined, 'control')],
];
const FINE = new Set(['fret', 'inlay', 'scales', 'zellige', 'spalled_plaster']);
/** One repeat, upright (v up), as RGB at `side` px, tint applied. */
async function repeat(cell: Cell, side: number): Promise<Buffer> {
  const def = coreMaterials.get(cell.id)!;
  let img: sharp.Sharp;
  if (def.texture) img = sharp(new URL(`../../../client/public/textures/${def.texture}_color.jpg`, import.meta.url).pathname);
  else {
    const s = cell.size ?? (FINE.has(def.pattern) ? 256 : 128);
    img = sharp(Buffer.from(materialPixels(def, s)), { raw: { width: s, height: s, channels: 4 } }).flip();
  }
  const rgb = await img.resize(side, side, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
  if (cell.tint) {
    const t = [1, 3, 5].map((i) => parseInt(cell.tint!.slice(i, i + 2), 16) / 255);
    for (let i = 0; i < rgb.length; i++) rgb[i] = Math.round(rgb[i]! * t[i % 3]!);
  }
  return sharp(rgb, { raw: { width: side, height: side, channels: 3 } }).png().toBuffer();
}
/** W x H metres of wall at ppm px a metre; the floor line (y = 0) is the cell's bottom edge. */
async function wall(cell: Cell, W: number, H: number, ppm: number): Promise<Buffer> {
  const def = coreMaterials.get(cell.id)!;
  const side = Math.max(4, Math.round(def.scale * ppm));
  const one = await repeat(cell, side);
  const w = Math.round(W * ppm), h = Math.round(H * ppm);
  const parts = [];
  for (let y = h - side; y > -side; y -= side) for (let x = 0; x < w; x += side) parts.push({ input: one, left: x, top: y });
  const big = await sharp({ create: { width: w + side, height: h + 2 * side, channels: 3, background: '#000' } }).composite(parts.map((p) => ({ ...p, top: p.top + side }))).png().toBuffer();
  return sharp(big).extract({ left: 0, top: side, width: w, height: h }).png().toBuffer();
}
async function sheet(file: string, rows: Cell[][], W: number, H: number, ppm: number, title: string, grey = false) {
  const L = 48, G = 10, H0 = 32;
  const cw = Math.round(W * ppm), ch = Math.round(H * ppm);
  const cols = Math.max(...rows.map((r) => r.length));
  const SW = cols * (cw + G) + G, SH = H0 + rows.length * (ch + L + G) + G;
  const parts: sharp.OverlayOptions[] = [{ input: Buffer.from(`<svg width="${SW}" height="${H0}" xmlns="http://www.w3.org/2000/svg"><text x="10" y="22" font-family="sans-serif" font-size="16" fill="#eee">${title}</text></svg>`), left: 0, top: 0 }];
  for (const [r, row] of rows.entries()) for (const [i, cell] of row.entries()) {
    const x = G + i * (cw + G), y = H0 + G + r * (ch + L + G);
    parts.push({ input: await wall(cell, W, H, ppm), left: x, top: y });
    const def = coreMaterials.get(cell.id)!;
    const px = def.texture ? '512 px scan' : `${cell.size ?? (FINE.has(def.pattern) ? 256 : 128)} px`;
    const name = def.displayName.replace(/STUDY [a-z]+: /, '').replace('&', 'and');
    const svg = `<svg width="${cw}" height="${L}" xmlns="http://www.w3.org/2000/svg"><text x="2" y="14" font-family="sans-serif" font-size="13" fill="#eee">${name}</text><text x="2" y="29" font-family="monospace" font-size="11" fill="#aaa">${cell.id.replace('core.', '')}${cell.tint ? ' x ' + cell.tint : ''}</text><text x="2" y="43" font-family="sans-serif" font-size="11" fill="#8c8">${cell.note ?? ''} · ${px} · ${def.scale} m</text></svg>`;
    parts.push({ input: Buffer.from(svg), left: x, top: y + ch });
  }
  let s = sharp(await sharp({ create: { width: SW, height: SH, channels: 3, background: '#1c1c1e' } }).composite(parts).png().toBuffer());
  if (grey) s = s.greyscale();
  await s.jpeg({ quality: 88 }).toFile(`${OUT}/${file}`);
}
test('swatches', async () => {
  mkdirSync(OUT, { recursive: true });
  await sheet('art02a-swatches-close.jpg', ART02, 2, 1.5, 128, 'ART02-a, flat, close: 2 x 1.5 m of wall at 128 px a metre. Top: stepped jade; bottom: lapis fan. Control, (i) tinted, (ii) recoloured, (iii) the new pattern at 128 and 256 px');
  await sheet('art02a-swatches-far.jpg', ART02, 8, 4, 32, 'ART02-a, flat, far: 8 x 4 m of wall at 32 px a metre (as from 15 to 20 m), where a repeat or a moire shows');
  await sheet('art02a-swatches-far-grey.jpg', ART02, 8, 4, 32, 'ART02-a, flat, far, greyscale', true);
  await sheet('art02a-gaps-close.jpg', GAPS, 2, 1.5, 128, 'ART02-a, the three gaps, first swatches, close (2 x 1.5 m at 128 px a metre): parquet, linoleum, acoustic ceiling panels, with controls');
  await sheet('art02a-gaps-far.jpg', GAPS, 8, 4, 32, 'ART02-a, the three gaps, far (8 x 4 m at 32 px a metre)');
  await sheet('art03a-swatches-wall.jpg', WEAR, 4, 3.5, 64, 'ART03-a, flat: 4 m of wall, floor to ceiling (3.5 m), at 64 px a metre. Top: ochre plaster; bottom: Dressed Limestone. Clean, then the baked variants');
  await sheet('art03a-swatches-wall-grey.jpg', WEAR, 4, 3.5, 64, 'ART03-a, flat, greyscale', true);
  await sheet('art03a-swatches-foot.jpg', WEAR, 2, 1.2, 160, 'ART03-a, flat, the wall foot close: 2 x 1.2 m at 160 px a metre');
  const out: Record<string, unknown> = {};
  for (const id of ['core.jade_band', 'core.lapis_fan', 'core.parquet', 'core.linoleum', 'core.acoustic_panel', 'core.study_plaster4', 'core.plaster_chipped', 'core.plaster_damp', 'core.plaster_salt']) {
    const def = coreMaterials.get(id)!;
    const times: Record<number, number> = {};
    for (const s of [128, 256]) {
      let best = 1e9;
      for (let k = 0; k < 5; k++) { const d = { ...def, id: `${id}:t${s}:${k}` }; const t0 = performance.now(); materialPixels(d, s); best = Math.min(best, performance.now() - t0); }
      times[s] = Math.round(best * 100) / 100;
    }
    const px = materialPixels(def, 128);
    const m = [0, 0, 0]; let g = 0, g2 = 0;
    for (let i = 0; i < px.length; i += 4) { m[0]! += px[i]!; m[1]! += px[i + 1]!; m[2]! += px[i + 2]!; const y = (0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!) / 255; g += y; g2 += y * y; }
    const n = 128 * 128;
    out[id] = { paintMs: times, mean128: m.map((v) => Math.round(v / n)), greyMean: Math.round((g / n) * 1000) / 1000, greySd: Math.round(Math.sqrt(g2 / n - (g / n) ** 2) * 1000) / 1000 };
  }
  writeFileSync(`${OUT}/paint.json`, JSON.stringify(out, null, 1));
}, 240000);
