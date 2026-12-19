// PROTO art01-a round three (proto/art01-study, never merged): sheets from the captures of art01-study-r3.sh.
//   node tools/proto/art01-study-sheets-r3.mjs <raw dir> <out dir>      -> <out dir>/art01a-r3-*.jpg
// Clay: round two is always the left column, round three the right. Silt: its control left, the sample right.
import sharp from 'sharp';
const [raw, out] = process.argv.slice(2);
const esc = (s) => s.replace(/&/g, 'and').replace(/</g, '');
const label = (w, h, text, size = 15, fill = '#eee') => Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#1c1c1e"/><text x="8" y="${Math.round(h * 0.72)}" font-family="sans-serif" font-size="${size}" fill="${fill}">${esc(text)}</text></svg>`);
/** rows: [{ files, sub, crop?, box? }]; each cell w x h. `box`: lane B's ground patch outlined (5-40 % across, 62-90 % down). */
async function sheet(file, title, rows, w, h, { grey = false } = {}) {
  const L = 30, S = 22, G = 8, n = Math.max(...rows.map((r) => r.files.length));
  const W = n * w + (n + 1) * G, H = L + rows.length * (S + h + G);
  const parts = [{ input: label(W, L, title, 17), left: 0, top: 0 }];
  for (const [r, row] of rows.entries()) for (const [i, f] of row.files.entries()) {
    let img = sharp(f);
    if (row.crop) img = img.extract(row.crop);
    img = img.resize(w, h, { fit: 'contain', background: '#1c1c1e', kernel: row.crop ? 'nearest' : 'lanczos3' });
    if (grey) img = img.greyscale();
    const y = L + r * (S + h + G);
    parts.push({ input: label(w, S, row.sub[i], 13, '#ccc'), left: G + i * (w + G), top: y });
    parts.push({ input: await img.png().toBuffer(), left: G + i * (w + G), top: y + S });
    if (row.box) parts.push({ input: Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect x="${w * 0.05}" y="${h * 0.62}" width="${w * 0.35}" height="${h * 0.28}" fill="none" stroke="#39ff14" stroke-width="1.5"/></svg>`), left: G + i * (w + G), top: y + S });
  }
  await sharp({ create: { width: W, height: H, channels: 3, background: '#1c1c1e' } }).composite(parts).jpeg({ quality: 84 }).toFile(`${out}/${file}`);
  console.log(file);
}
const f = (tag, stop, k) => `${raw}/${tag}-${stop}-${k}.png`;
// 1. Red clay, round two against round three (Jade samples courtyard).
const CL = ['round two', 'round three (more value range)'];
const cl = (t2, t3) => (s, extra = {}) => ({ files: [f(t2, s, 'jp'), f(t3, s, 'jp')], sub: CL.map((n) => `${s} · ${n}`), ...extra });
const hi = cl('c2', 'r3'), lo = cl('low-c2', 'low-r3'), ph = cl('phone-c2', 'phone-r3');
const FORE = { left: 48, top: 335, width: 336, height: 151 }; // the near view's lower left (lane B's patch) at 960 x 540
await sheet('art01a-r3-clay.jpg', 'Round three · core.red_clay on Jade Empire · round two (left), round three (right) · High, 960 x 540', [hi('near'), { ...hi('near', { crop: FORE }), sub: CL.map((n) => `near, lane B's ground patch at 2.5x · ${n}`) }, hi('far'), hi('overhead'), hi('approach')], 960, 540);
await sheet('art01a-r3-clay-grey.jpg', 'Round three · core.red_clay, greyscale · round two (left), round three (right) · High', [hi('near'), { ...hi('near', { crop: FORE }), sub: CL.map((n) => `near, lane B's ground patch at 2.5x · ${n}`) }, hi('far'), hi('overhead')], 960, 540, { grey: true });
await sheet('art01a-r3-clay-low.jpg', 'Round three · core.red_clay on Low graphics · round two (left), round three (right)', [lo('near'), lo('overhead'), lo('approach')], 960, 540);
await sheet('art01a-r3-clay-phone.jpg', 'Round three · core.red_clay · phone, landscape 844 x 390, Low (1:1), colour then greyscale', [ph('near'), ph('approach')], 844, 390);
await sheet('art01a-r3-clay-phone-grey.jpg', 'Round three · core.red_clay · phone, landscape 844 x 390, Low, greyscale', [ph('near'), ph('approach')], 844, 390, { grey: true });
// 2. River silt: the new stop, control against sample, on both themes.
const SJ = ['control: Packed Dirt recoloured', 'core.river_silt'], SS = ['control: Desert Sand tinted', 'core.river_silt'];
const sj = (t, note, extra = {}) => ({ files: [f(t, 'silt', 'jt'), f(t, 'silt', 'jp')], sub: SJ.map((n) => `Jade, silt stop${note} · ${n}`), ...extra });
const ss = (t, note, extra = {}) => ({ files: [f(t, 'silt', 'st'), f(t, 'silt', 'sp')], sub: SS.map((n) => `Sunken, silt stop${note} · ${n}`), ...extra });
const sn = (extra = {}) => ({ files: [f('r3', 'near', 'jt'), f('r3', 'near', 'jp')], sub: SJ.map((n) => `Jade, near (the bank beyond the clay) · ${n}`), ...extra });
await sheet('art01a-r3-silt.jpg', 'Round three · core.river_silt, the new silt stop (lane B\'s ground patch outlined) · control (left), sample (right) · High, 960 x 540', [sj('r3', '', { box: true }), ss('r3', '', { box: true }), sn()], 960, 540);
await sheet('art01a-r3-silt-grey.jpg', 'Round three · core.river_silt, the new silt stop, greyscale · control (left), sample (right) · High', [sj('r3', ''), ss('r3', ''), sn()], 960, 540, { grey: true });
await sheet('art01a-r3-silt-low.jpg', 'Round three · core.river_silt, the new silt stop on Low graphics · control (left), sample (right)', [sj('low-r3', ', Low'), ss('low-r3', ', Low')], 960, 540);
await sheet('art01a-r3-silt-phone.jpg', 'Round three · core.river_silt, the new silt stop · phone, landscape 844 x 390, Low (1:1)', [sj('phone-r3', ', phone', { box: true }), ss('phone-r3', ', phone', { box: true })], 844, 390);
await sheet('art01a-r3-silt-phone-grey.jpg', 'Round three · core.river_silt, the new silt stop · phone, landscape 844 x 390, Low, greyscale', [sj('phone-r3', ', phone'), ss('phone-r3', ', phone')], 844, 390, { grey: true });
