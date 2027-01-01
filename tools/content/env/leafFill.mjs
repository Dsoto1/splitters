// How much of the picture a tree's leaf cards cover, and what it costs to fill them: the leaf cards of one level of
// detail drawn flat (no light) with their holes, from `sides` directions round the tree. For comparing two levels:
// a level further off should cover as much as the nearer one and cost no more. (LEAF-FILL, 2026-12-27.)
//
//   coverage(leaf, atlas, { low, high }) → { fill, area, tenths: [covered m²…], width: [m…] }
//
// `fill`: the cards' own area as seen from a side (m², holes and overlaps included), the mean of the sides: what the
// graphics card has to go through. `tenths`: what is covered in each tenth of the height from `low` to `high`;
// `area`: their sum; `width`: how far apart the outermost covered points are there.

const CUT = 128;

export function coverage(leaf, atlas, { low, high, sides = 8, px = 0.04 }) {
  const { P, I } = leaf;
  const T = leaf.UV;
  const { data, width: W, height: H } = atlas.raw;
  let reach = 0;
  for (let i = 0; i < P.length; i += 3) reach = Math.max(reach, Math.hypot(P[i], P[i + 2]));
  const cols = Math.ceil((reach * 2) / px) + 2;
  const top = Math.max(high, ...Array.from({ length: P.length / 3 }, (_, i) => P[i * 3 + 1]));
  const rows = Math.ceil((top - low) / px) + 2;
  const tenths = Array(10).fill(0);
  const widths = Array(10).fill(0);
  let fill = 0;
  for (let s = 0; s < sides; s++) {
    const [c, n] = [Math.cos((s / sides) * Math.PI), Math.sin((s / sides) * Math.PI)];
    const hit = new Uint8Array(cols * rows);
    for (let k = 0; k < I.length; k += 3) {
      const v = [0, 1, 2].map((j) => {
        const i = I[k + j];
        return [(P[i * 3] * c + P[i * 3 + 2] * n + reach) / px + 1, (P[i * 3 + 1] - low) / px + 1, T[i * 2] * W, T[i * 2 + 1] * H];
      });
      const [a, b, d] = v;
      const area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
      fill += (Math.abs(area) / 2) * px * px;
      if (Math.abs(area) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], d[0])));
      const x1 = Math.min(cols - 1, Math.ceil(Math.max(a[0], b[0], d[0])));
      const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], d[1])));
      const y1 = Math.min(rows - 1, Math.ceil(Math.max(a[1], b[1], d[1])));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (hit[y * cols + x]) continue;
          const wa = ((b[0] - x) * (d[1] - y) - (b[1] - y) * (d[0] - x)) / area;
          const wb = ((d[0] - x) * (a[1] - y) - (d[1] - y) * (a[0] - x)) / area;
          const wd = 1 - wa - wb;
          if (wa < 0 || wb < 0 || wd < 0) continue;
          const u = Math.min(W - 1, Math.max(0, Math.floor(a[2] * wa + b[2] * wb + d[2] * wd)));
          const t = Math.min(H - 1, Math.max(0, Math.floor(a[3] * wa + b[3] * wb + d[3] * wd)));
          if (data[(t * W + u) * 4 + 3] >= CUT) hit[y * cols + x] = 1;
        }
      }
    }
    for (let y = 1; y < rows; y++) {
      const at = Math.min(9, Math.floor((((y - 1) * px) / (high - low)) * 10));
      let first = -1;
      let last = -1;
      for (let x = 0; x < cols; x++) {
        if (!hit[y * cols + x]) continue;
        tenths[at] += px * px;
        if (first < 0) first = x;
        last = x;
      }
      if (last >= 0) widths[at] = Math.max(widths[at], (last - first) * px);
    }
  }
  return { fill: fill / sides, area: tenths.reduce((a, b) => a + b, 0) / sides, tenths: tenths.map((t) => t / sides), width: widths };
}
