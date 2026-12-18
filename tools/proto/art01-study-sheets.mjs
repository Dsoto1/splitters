// PROTO (proto/art01-study, never merged): comparison sheets from the raw captures: tint (left) against pattern (right).
//   node tools/proto/art01-study-sheets.mjs <raw dir> <out dir>
import sharp from 'sharp';
const [raw, out] = process.argv.slice(2);
const T = { jade: ['jt', 'jp', 'Jade Empire: red clay meets river silt, pale limestone path'], sunken: ['st', 'sp', 'Sunken Dynasty: rippled sand narrows to a strip of river silt'] };
const label = (w, h, text, size = 18) => Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#1c1c1e"/><text x="10" y="${Math.round(h * 0.7)}" font-family="sans-serif" font-size="${size}" fill="#eee">${text}</text></svg>`);
async function pair(files, w, h, title, sub, grey = false) {
  const L = 30, S = 22, G = 8;
  const W = 2 * w + 3 * G, H = L + S + h + G;
  const parts = [{ input: label(W, L, title), left: 0, top: 0 }];
  for (const [i, f] of files.entries()) {
    let img = sharp(f).resize(w, h);
    if (grey) img = img.greyscale();
    parts.push({ input: await img.toBuffer(), left: G + i * (w + G), top: L + S });
    parts.push({ input: label(w, S, sub[i], 14), left: G + i * (w + G), top: L });
  }
  return sharp({ create: { width: W, height: H, channels: 3, background: '#1c1c1e' } }).composite(parts);
}
const SUB = ['Tint of an existing ground (no new code)', 'Candidate procedural pattern'];
for (const [theme, [t, p, title]] of Object.entries(T)) {
  for (const v of ['approach', 'inside', 'overhead', 'near', 'far']) {
    const s = await pair([`${raw}/high-${v}-${t}.png`, `${raw}/high-${v}-${p}.png`], 800, 450, `${title} · ${v} · High`, SUB);
    await s.jpeg({ quality: 82 }).toFile(`${out}/art01-study-${theme}-${v}.jpg`);
  }
  // Phone / split-screen size: one seat of a phone's split screen is about 360 × 200 CSS px.
  const ph = await pair([`${raw}/high-approach-${t}.png`, `${raw}/high-approach-${p}.png`], 360, 203, `${theme}: approach at phone split-screen size`, ['Tint', 'Pattern'], false);
  await ph.jpeg({ quality: 85 }).toFile(`${out}/art01-study-${theme}-phone.jpg`);
  const gr = await pair([`${raw}/high-approach-${t}.png`, `${raw}/high-approach-${p}.png`], 640, 360, `${theme}: approach in greyscale (readability without colour)`, ['Tint', 'Pattern'], true);
  await gr.jpeg({ quality: 82 }).toFile(`${out}/art01-study-${theme}-grey.jpg`);
  const lo = await pair([`${raw}/low-approach-${t}.png`, `${raw}/low-approach-${p}.png`], 640, 360, `${theme}: approach on Low graphics`, ['Tint', 'Pattern']);
  await lo.jpeg({ quality: 82 }).toFile(`${out}/art01-study-${theme}-low.jpg`);
}
console.log('sheets written');
