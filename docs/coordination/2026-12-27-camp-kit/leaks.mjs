// leaks.mjs: where the sun would shine through a closed kit piece and draw thin bright lines in its own shadow. Reads only. From the repository's root:
//   node docs/coordination/2026-12-27-camp-kit/leaks.mjs kit.vessel.urn kit.tomb.chest#1     families, a variant after #
//   node docs/coordination/2026-12-27-camp-kit/leaks.mjs --types camp,vessel,tomb            every family of these types
//
// Why: on High and Medium the sun's shadow map draws a piece's faces pulled in along their normals, up to 14 mm (packages/client/src/game/atmosphere.ts,
// `normalBias`), so that no face shades itself. Two faces with normals of their own that meet in an inside corner come apart that way; light goes in there
// and out at the back, whose faces look away from the sun and aren't drawn. (The level's own walls have the same trouble and skirts against it:
// packages/client/src/game/sunSkirts.ts.) In a piece the cure is to run one of the two faces on behind the other, 2 cm and more, or to keep the corner smooth.
//
// How: the piece's nearest level is looked at from the sun, 24 directions (28, 42 and 60 degrees high, eight ways round). A point of its outline counts as a
// leak when no pulled face that looks at the sun covers it and it lies 18 mm or more inside the outline (nearer the edge the whole shadow shrinks, which nobody
// sees). Two things that only stand near each other (candles, rails) shrink apart as well: that is counted, and is no hole.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { KINDS } from '../../../tools/content/kitprops.mjs';

const DIR = fileURLToPath(new URL('../../../content/kitprops/', import.meta.url));
const PULL = 0.014;
const EDGE = 0.018;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** The leaks of a mesh ({ P, N, I }) with the sun `high` degrees up, from `round` degrees: cm². `cell`: the grid (m). */
export function leak(m, high, round, cell) {
  const [e, a] = [high, round].map((q) => (q * Math.PI) / 180);
  const sun = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
  const [U, V] = [[-Math.sin(a), 0, Math.cos(a)], [-Math.cos(a) * Math.sin(e), Math.cos(e), -Math.sin(a) * Math.sin(e)]];
  const at = (k, i) => [m[k][i * 3], m[k][i * 3 + 1], m[k][i * 3 + 2]];
  const count = m.P.length / 3;
  const [whole, pulled] = [new Float64Array(count * 2), new Float64Array(count * 2)];
  const [lo, hi] = [[Infinity, Infinity], [-Infinity, -Infinity]];
  for (let i = 0; i < count; i++) {
    const [p, n] = [at('P', i), at('N', i)];
    const by = PULL * Math.sqrt(Math.max(0, 1 - dot(n, sun) ** 2));
    const q = p.map((x, j) => x - n[j] * by);
    [whole[i * 2], whole[i * 2 + 1]] = [dot(p, U), dot(p, V)];
    [pulled[i * 2], pulled[i * 2 + 1]] = [dot(q, U), dot(q, V)];
    for (let j = 0; j < 2; j++) { lo[j] = Math.min(lo[j], whole[i * 2 + j]); hi[j] = Math.max(hi[j], whole[i * 2 + j]); }
  }
  const [W, H] = [0, 1].map((j) => Math.ceil((hi[j] - lo[j]) / cell) + 4);
  const draw = (from, grid, ids) => {
    const [x, y] = [0, 1].map((j) => ids.map((c) => (from[c * 2 + j] - lo[j]) / cell + 2));
    const area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]);
    if (Math.abs(area) < 1e-9) return;
    for (let r = Math.max(0, Math.floor(Math.min(...y))); r <= Math.min(H - 1, Math.ceil(Math.max(...y))); r++)
      for (let c = Math.max(0, Math.floor(Math.min(...x))); c <= Math.min(W - 1, Math.ceil(Math.max(...x))); c++) {
        const [px, py] = [c + 0.5, r + 0.5];
        const s = ((x[1] - px) * (y[2] - py) - (y[1] - py) * (x[2] - px)) / area;
        const t = ((x[2] - px) * (y[0] - py) - (y[2] - py) * (x[0] - px)) / area;
        if (s >= -1e-6 && t >= -1e-6 && s + t <= 1 + 1e-6) grid[r * W + c] = 1;
      }
  };
  const [outline, covered] = [new Uint8Array(W * H), new Uint8Array(W * H)];
  for (let t = 0; t < m.I.length; t += 3) {
    const ids = [m.I[t], m.I[t + 1], m.I[t + 2]];
    draw(whole, outline, ids);
    const [p, q, r] = ids.map((i) => at('P', i));
    if (dot(cross(sub(q, p), sub(r, p)), sun) > 0) draw(pulled, covered, ids);
  }
  // How far every point lies inside the outline (two sweeps, in cells).
  const deep = new Float32Array(W * H).fill(1e6);
  for (let k = 0; k < W * H; k++) if (!outline[k]) deep[k] = 0;
  const sweep = (k, [a1, b1, c1, d1]) => { deep[k] = Math.min(deep[k], deep[a1] + 1, deep[b1] + 1, deep[c1] + 1.4, deep[d1] + 1.4); };
  for (let k = W + 1; k < W * (H - 1) - 1; k++) sweep(k, [k - 1, k - W, k - W - 1, k - W + 1]);
  for (let k = W * (H - 1) - 2; k > W; k--) sweep(k, [k + 1, k + W, k + W + 1, k + W - 1]);
  let n = 0;
  for (let k = 0; k < W * H; k++) if (outline[k] && !covered[k] && deep[k] * cell >= EDGE) n++;
  return n * cell * cell * 1e4;
}

const args = process.argv.slice(2);
const files = readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(DIR + f)));
const types = args.includes('--types') ? args[args.indexOf('--types') + 1].split(',') : [];
const asked = args.filter((x, i) => !x.startsWith('--') && args[i - 1] !== '--types');
console.log('| Piece | On average (cm²) | Worst (cm²) | With the sun |\n|---|---:|---:|---|');
for (const name of [...asked, ...files.filter((f) => types.includes(f.type)).flatMap((f) => f.props.map((p) => p.id))]) {
  const [id, index = '0'] = name.split('#');
  const family = files.flatMap((f) => f.props).find((p) => p.id === id);
  const v = family.variants.find((x) => x.index === Number(index));
  const mesh = KINDS[family.generator.kind](v.seed, family.size, { ...family.generator, ...(v.set ?? {}) }, v.look, 0);
  const large = Math.max(...family.size);
  const cell = large > 6 ? 0.012 : large > 2 ? 0.006 : large > 1 ? 0.004 : 0.003;
  const all = [28, 42, 60].flatMap((high) => Array.from({ length: 8 }, (_, k) => [high, k * 45 + 7])).map(([high, round]) => [leak(mesh, high, round, cell), high, round]);
  const worst = all.reduce((a, b) => (b[0] > a[0] ? b : a));
  console.log(`| \`${id}\` ${v.name} | ${(all.reduce((s, x) => s + x[0], 0) / all.length).toFixed(1)} | ${worst[0].toFixed(1)} | ${worst[1]}° high, from ${worst[2]}° |`);
}
