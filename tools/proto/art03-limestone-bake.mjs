// PROTO art03-a (proto/art02-study, never merged): baked worn variants of Dressed Limestone (the CC0 scan Tiles139),
// made with our own code from the scan's colour map: StudyLimeChip, StudyLimeDamp, StudyLimeSalt (512 px, colour;
// the normal map is the scan's own, copied). One repeat is one storey (4 m) so the wear sits at the wall's foot:
// the scan (3 m a repeat on the clean finish) is laid once over 4 m, so its blocks come out a third larger.
//   node tools/proto/art03-limestone-bake.mjs
import sharp from 'sharp';
import { copyFileSync } from 'node:fs';
const DIR = new URL('../../packages/client/public/textures/', import.meta.url).pathname;
const S = 512;
const hash = (x, y, seed) => { let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(u, v, period, seed) {
  const x = u * period, y = v * period, xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const w = (a) => ((a % period) + period) % period, s = (t) => t * t * (3 - 2 * t);
  const a = hash(w(xi), w(yi), seed), b = hash(w(xi + 1), w(yi), seed), c = hash(w(xi), w(yi + 1), seed), d = hash(w(xi + 1), w(yi + 1), seed);
  return a + (b - a) * s(xf) + (c - a) * s(yf) + (a - b - c + d) * s(xf) * s(yf);
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const src = await sharp(DIR + 'Tiles139_color.jpg').removeAlpha().raw().toBuffer();
const bytes = {};
for (const wear of ['chip', 'damp', 'salt']) {
  const out = Buffer.from(src);
  for (let row = 0; row < S; row++) for (let col = 0; col < S; col++) {
    const u = (col + 0.5) / S, v = 1 - (row + 0.5) / S, h = v * 4, i = (row * S + col) * 3;
    let c = [out[i], out[i + 1], out[i + 2]];
    const mul = (k) => { c = c.map((x) => x * k); };
    const to = (t, k) => { c = c.map((x, j) => x + (t[j] - x) * k); };
    if (wear === 'chip') {
      const f = noise(u, v, 6, 961) * 0.5 + noise(u, v, 12, 962) * 0.32 + noise(u, v, 48, 963) * 0.18;
      const open = h < 1 ? 0.62 - (1 - h) * 0.1 : h < 2 ? 0.7 : 0.8;
      // A shallow spall: the fresh stone inside is paler, its lower lip in shadow.
      if (f > open) { to([226, 214, 196], 0.45); mul(0.9 + hash(col, row, 965) * 0.14); }
      else if (f > open - 0.03) mul(0.72);
      if (h < 0.12) mul(0.8 + (h / 0.12) * 0.2);
    } else {
      const line = 0.52 + (noise(u, 0.37, 6, 971) - 0.5) * 0.22 + (noise(u, 0.11, 24, 972) - 0.5) * 0.08;
      const d = clamp01((line - h) / 0.1);
      to([c[0] * 0.88, c[1] * 0.94, c[2]], d * 0.5); mul(1 - d * (0.32 + noise(u, v, 12, 973) * 0.12));
      if (h < 0.1) mul(0.85 + (h / 0.1) * 0.15);
      if (wear === 'salt') {
        const k = h - line, on = clamp01((noise(u, 0.61, 16, 975) - 0.46) * 7);
        if (k > 0 && k < 0.045) to([246, 242, 232], on * (0.55 + noise(u, v, 48, 977) * 0.4));
        else if (k >= 0.07 && k < 0.22) to([246, 242, 232], on * (1 - (k - 0.07) / 0.15) * 0.2);
      }
    }
    for (let j = 0; j < 3; j++) out[i + j] = Math.max(0, Math.min(255, Math.round(c[j])));
  }
  const name = { chip: 'StudyLimeChip', damp: 'StudyLimeDamp', salt: 'StudyLimeSalt' }[wear];
  const info = await sharp(out, { raw: { width: S, height: S, channels: 3 } }).jpeg({ quality: 82 }).toFile(`${DIR}${name}_color.jpg`);
  copyFileSync(DIR + 'Tiles139_normal.jpg', `${DIR}${name}_normal.jpg`);
  bytes[name] = info.size;
}
console.log(JSON.stringify(bytes));
