// A recorded run's frames as a PNG strip, scaled up, with one 10° window outlined (FLICK-dim write-up pictures).
// Usage: node strip.mjs <run.json> <out.png> [x0 y0 (fractions)] [first] [count] [scale]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { PNG } = require('../../../node_modules/pngjs');
const [json, outPath, x0 = '-1', y0 = '-1', first = '0', count = '12', scale = '3'] = process.argv.slice(2);
const meta = JSON.parse(readFileSync(json, 'utf8'));
const raw = readFileSync(json.replace(/\.json$/, '.rgba'));
const { w, h } = meta;
const s = Number(scale), n = Number(count), f0 = Number(first), cols = 6;
const rows = Math.ceil(n / cols);
const W = (w * s + 2) * cols, H = (h * s + 2) * rows;
const png = new PNG({ width: W, height: H });
png.data.fill(255);
const fw = Math.round(w / 3), fh = Math.round(h / 3), wx = Math.round(Number(x0) * w), wy = Math.round(Number(y0) * h);
for (let k = 0; k < n; k++) {
  const fi = f0 + k, base = fi * w * h * 4;
  if (base + w * h * 4 > raw.length) break;
  const ox = (k % cols) * (w * s + 2), oy = Math.floor(k / cols) * (h * s + 2);
  for (let y = 0; y < h * s; y++) for (let x = 0; x < w * s; x++) {
    const px = Math.floor(x / s), py = Math.floor(y / s), si = base + (py * w + px) * 4, di = ((oy + y) * W + ox + x) * 4;
    const edge = Number(x0) >= 0 && ((px >= wx && px < wx + fw && (py === wy || py === wy + fh - 1)) || (py >= wy && py < wy + fh && (px === wx || px === wx + fw - 1)));
    png.data[di] = edge ? 255 : raw[si]; png.data[di + 1] = edge ? 0 : raw[si + 1]; png.data[di + 2] = edge ? 255 : raw[si + 2]; png.data[di + 3] = 255;
  }
}
writeFileSync(outPath, PNG.sync.write(png));
