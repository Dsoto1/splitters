// PROTO art01-a round two (proto/art01-study, never merged): before/after sheets from the captures of art01-study-r2.sh.
//   node tools/proto/art01-study-sheets-r2.mjs <raw dir> <out dir>      -> <out dir>/art01a-r2-*.jpg
// Round one is always the left column. Every column of a sheet is the same courtyard, stop and light.
import sharp from 'sharp';
const [raw, out] = process.argv.slice(2);
const esc = (s) => s.replace(/&/g, 'and').replace(/</g, '');
const label = (w, h, text, size = 15, fill = '#eee') => Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#1c1c1e"/><text x="8" y="${Math.round(h * 0.72)}" font-family="sans-serif" font-size="${size}" fill="${fill}">${esc(text)}</text></svg>`);
/** rows: [{ files: [...], sub: [...], crop? }]; each cell w x h; any number of columns. */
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
  }
  await sharp({ create: { width: W, height: H, channels: 3, background: '#1c1c1e' } }).composite(parts).jpeg({ quality: 84 }).toFile(`${out}/${file}`);
  console.log(file);
}
const f = (tag, stop, k) => `${raw}/${tag}-${stop}-${k}.png`;
const cols = (tags, names, k) => (s, extra = {}) => ({ files: tags.map((t) => f(t, s, k)), sub: names.map((n) => `${s} · ${n}`), ...extra });
// 1. Silt.
const SILT = ['round one (10 laminae)', 'round two (smooth mud, faint flow lines)'];
const sj = cols(['r1', 'r2'], SILT, 'jp'), ss = cols(['r1', 'r2'], SILT, 'sp');
const BANK = { left: 0, top: 235, width: 640, height: 150 }; // jade near: the bank, 8 to 15 m away
await sheet('art01a-r2-silt-jade.jpg', 'Round two · core.river_silt on Jade Empire · round one (left), round two (right) · High, 960 x 540', [sj('near'), { ...sj('near', { crop: BANK }), sub: SILT.map((n) => `near, the bank 8 to 15 m away at 1.5x · ${n}`) }, sj('far'), sj('overhead')], 960, 540);
await sheet('art01a-r2-silt-sunken.jpg', 'Round two · core.river_silt on Sunken Dynasty (the sand changes too: #c99e62 left, #b98f56 right) · High', [ss('near'), ss('far'), ss('overhead'), ss('covered')], 960, 540);
const sc = cols(['r1', 'r2', 'sb'], ['round one', 'round two A (chosen: lines + a few pebbles)', 'round two B (fainter lines, no pebbles)'], 'jp');
await sheet('art01a-r2-silt-candidates.jpg', 'Round two · core.river_silt, the two candidates against round one · Jade Empire, High', [sc('near'), { ...sc('near', { crop: BANK }), sub: ['the bank at 1.5x · round one', 'the bank at 1.5x · A', 'the bank at 1.5x · B'] }, sc('overhead')], 640, 360);
// 2. Sand.
const SAND = ['round one #c99e62', 'round two #b98f56', 'neighbour #ae8650'];
const sd = cols(['r1', 'r2', 'ae'], SAND, 'sp');
await sheet('art01a-r2-sand.jpg', 'Round two · core.rippled_sand base on Sunken Dynasty · High, 960 x 540', ['approach', 'near', 'far', 'overhead'].map((s) => sd(s)), 640, 360);
await sheet('art01a-r2-sand-grey.jpg', 'Round two · core.rippled_sand base, greyscale · Sunken Dynasty, High', ['approach', 'overhead', 'near', 'covered'].map((s) => sd(s)), 640, 360, { grey: true });
const lo = cols(['low-r1', 'low-r2', 'low-ae'], SAND, 'sp');
await sheet('art01a-r2-sand-low.jpg', 'Round two · core.rippled_sand base on Low graphics · Sunken Dynasty', ['approach', 'overhead', 'near'].map((s) => lo(s)), 640, 360);
await sheet('art01a-r2-sand-low-grey.jpg', 'Round two · core.rippled_sand base on Low graphics, greyscale · Sunken Dynasty', ['approach', 'overhead', 'near'].map((s) => lo(s)), 640, 360, { grey: true });
const ph = cols(['phone-r1', 'phone-r2'], SAND, 'sp'), pa = cols(['phone-r2', 'phone-ae'], SAND.slice(1), 'sp');
await sheet('art01a-r2-sand-phone.jpg', 'Round two · core.rippled_sand base · phone, landscape 844 x 390, Low (shown 1:1)', [ph('approach'), ph('near'), { ...pa('near'), sub: ['near · round two #b98f56 (again)', 'near · neighbour #ae8650'] }], 844, 390);
await sheet('art01a-r2-sand-phone-grey.jpg', 'Round two · core.rippled_sand base · phone, landscape 844 x 390, Low, greyscale', [ph('approach'), ph('near')], 844, 390, { grey: true });
const pp = cols(['portrait-r1', 'portrait-r2', 'portrait-ae'], SAND, 'sp');
await sheet('art01a-r2-sand-phone-portrait.jpg', 'Round two · core.rippled_sand base · phone, portrait 390 x 844, Low (1:1)', [pp('approach')], 390, 844);
// 3. Clay over 8 m.
const CL = ['128 px over 4 m (the sample)', '256 px over 8 m'];
const cl = cols(['r2', 'c8'], CL, 'jp');
await sheet('art01a-r2-clay-8m.jpg', 'Round two · core.red_clay: a 128 px tile over 4 m (left) against a 256 px tile over 8 m (right) · Jade Empire, High', [cl('overhead'), { ...cl('overhead', { crop: { left: 500, top: 150, width: 427, height: 240 } }), sub: CL.map((n) => `overhead, the clay at 2.25x · ${n}`) }, cl('far'), cl('near'), cl('approach')], 960, 540);
