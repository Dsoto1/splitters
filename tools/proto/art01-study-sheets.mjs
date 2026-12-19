// PROTO art01-a (proto/art01-study, never merged): comparison sheets from the raw captures of art01-study-pictures.mjs.
//   node tools/proto/art01-study-sheets.mjs <raw dir> <out dir>      -> <out dir>/art01a-*.jpg
// Every sheet sets the tinted control (left) against the sample pattern (right), same stop, same light.
import sharp from 'sharp';
const [raw, out] = process.argv.slice(2);
const T = {
  jade: { t: 'jt', p: 'jp', title: 'Jade Empire', left: 'Control: Packed Dirt recoloured to clay and to silt', right: 'Samples: core.red_clay + core.river_silt (128 px)' },
  sunken: { t: 'st', p: 'sp', title: 'Sunken Dynasty', left: 'Control: Desert Sand tinted #ffde99, and tinted #785f6f for silt', right: 'Samples: core.rippled_sand + core.river_silt (128 px)' },
};
const esc = (s) => s.replace(/&/g, 'and').replace(/</g, '');
const label = (w, h, text, size = 15, fill = '#eee') => Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#1c1c1e"/><text x="8" y="${Math.round(h * 0.72)}" font-family="sans-serif" font-size="${size}" fill="${fill}">${esc(text)}</text></svg>`);
/** rows: [{ files: [a, b], sub: [textA, textB], crop? }]; each cell w x h. */
async function sheet(file, title, rows, w, h, { grey = false } = {}) {
  const L = 30, S = 22, G = 8;
  const W = 2 * w + 3 * G, H = L + rows.length * (S + h + G);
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
const STOPS = ['approach', 'covered', 'overhead', 'near', 'far'];
for (const [theme, q] of Object.entries(T)) {
  const f = (tag, stop, k) => `${raw}/${tag}-${stop}-${k}.png`;
  for (const s of STOPS) await sheet(`art01a-${theme}-${s}.jpg`, `${q.title} · ${s} · High · 960 x 540 (one split-screen seat)`, [{ files: [f('high', s, q.t), f('high', s, q.p)], sub: [q.left, q.right] }], 960, 540);
  await sheet(`art01a-${theme}-grey.jpg`, `${q.title} · greyscale · approach, overhead, near · High`, ['approach', 'overhead', 'near'].map((s) => ({ files: [f('high', s, q.t), f('high', s, q.p)], sub: [`${s} · control`, `${s} · samples`] })), 640, 360, { grey: true });
  await sheet(`art01a-${theme}-low.jpg`, `${q.title} · Low graphics · approach, overhead, near`, ['approach', 'overhead', 'near'].map((s) => ({ files: [f('low', s, q.t), f('low', s, q.p)], sub: [`${s} · control`, `${s} · samples`] })), 640, 360);
  await sheet(`art01a-${theme}-128-vs-256.jpg`, `${q.title} · the samples at 128 px (left) and 256 px (right) · High`, [
    ...['near', 'covered', 'far', 'overhead'].map((s) => ({ files: [f('high', s, q.p), f('high-256', s, q.p)], sub: [`${s} · 128 px`, `${s} · 256 px`] })),
    { files: [f('high', 'near', q.p), f('high-256', 'near', q.p)], sub: ['near, the foreground at 2x · 128 px', 'near, the foreground at 2x · 256 px'], crop: { left: 160, top: 330, width: 373, height: 210 } },
  ], 746, 420);
  await sheet(`art01a-${theme}-phone.jpg`, `${q.title} · phone, landscape 844 x 390, Low · approach and near (shown 1:1)`, ['approach', 'near'].map((s) => ({ files: [f('phone', s, q.t), f('phone', s, q.p)], sub: [`${s} · control`, `${s} · samples`] })), 844, 390);
  await sheet(`art01a-${theme}-phone-portrait.jpg`, `${q.title} · phone, portrait 390 x 844, Low · approach (1:1)`, [{ files: [f('phoneportrait', 'approach', q.t), f('phoneportrait', 'approach', q.p)], sub: ['control', 'samples'] }], 390, 844);
  await sheet(`art01a-${theme}-phone-grey.jpg`, `${q.title} · phone, landscape 844 x 390, Low, greyscale · approach and near`, ['approach', 'near'].map((s) => ({ files: [f('phone', s, q.t), f('phone', s, q.p)], sub: [`${s} · control`, `${s} · samples`] })), 844, 390, { grey: true });
  await sheet(`art01a-${theme}-split.jpg`, `${q.title} · two seats on one 960 x 540 screen, Medium · approach and near`, ['approach', 'near'].map((s) => ({ files: [f('split', s, q.t), f('split', s, q.p)], sub: [`${s} · control`, `${s} · samples`] })), 960, 540);
}
