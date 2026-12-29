// Indoor plants in their pots (kit-prop type `plant`): the green in a lounge or beside a door, for any building.
// `g.plant`: 'rubber' (a rubber plant: three stems, broad dark leaves set round them, a new leaf still rolled at each
// tip) or 'aspidistra' (a clump of long leaves out of the soil, bending over: the plant of old halls and corridors).
// `look`: `pot`, `leaf`, `under`, `stem`, `soil` (hex), `jitter`. Each stands on y = 0 inside its family's size, its pot
// in the middle. Leaves are folded strips drawn on both faces. Nothing moves; nothing here is drawn after a photograph.
// Level 1 lays the leaves flat, level 2 keeps the plant's outline: a few large leaves over a plain pot.

import { rng } from '../env/rng.mjs';
import { Mesh, bar, hex, lathe, mix3, ovalDisc, quadN, scale3, triN } from './geom.mjs';

const GOLDEN = Math.PI * 2 * 0.381966;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * A leaf from `p`, growing out at `yaw` (radians about y): `length` along it, `width` across its middle, climbing at `rise`
 * (radians) and bending down by `droop` (a share of the length, all of it at the tip), its halves folded up by `fold` (a share
 * of the width). `at` are the places along it where it is cut, 0 to 1. Both faces: `top` above, `under` below.
 */
function leaf(m, p, yaw, { length, width, rise, droop, fold = 0 }, at, top, under) {
  const out = [Math.cos(yaw), 0, Math.sin(yaw)];
  const side = [-out[2], 0, out[0]];
  const spine = at.map((t) => {
    const a = length * Math.cos(rise) * t;
    return [p[0] + out[0] * a, p[1] + length * (Math.sin(rise) * t - droop * t * t), p[2] + out[2] * a];
  });
  const half = at.map((t) => (t <= 0 || t >= 1 ? 0 : (width / 2) * Math.sin(Math.PI * t ** 0.8) ** 0.7));
  const edge = (i, s) => [spine[i][0] + side[0] * half[i] * s, spine[i][1] + half[i] * fold, spine[i][2] + side[2] * half[i] * s];
  for (let i = 0; i < at.length - 1; i++) {
    let up = cross(sub(spine[i + 1], spine[i]), side);
    if (up[1] < 0 || (Math.abs(up[1]) < 1e-9 && up[0] * out[0] + up[2] * out[2] > 0)) up = up.map((v) => -v);
    for (const s of [-1, 1]) for (const face of [1, -1]) {
      const want = up.map((v) => v * face);
      const c = face > 0 ? (s > 0 ? top : scale3(top, 0.9)) : under;
      const [a, b] = [edge(i, s), edge(i + 1, s)];
      if (!half[i]) triN(m, spine[i], spine[i + 1], b, want, c);
      else if (!half[i + 1]) triN(m, spine[i], spine[i + 1], a, want, c);
      else quadN(m, spine[i], spine[i + 1], b, a, want, c);
    }
  }
}

/** A plant in its pot. */
export function pottedMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const pot = hex(look.pot ?? '#a4583a');
  const green = hex(look.leaf ?? '#2f5a34');
  const under = hex(look.under ?? '#6f8f5a');
  const stem = hex(look.stem ?? '#6a5238');
  const j = look.jitter ?? 0.14;
  const tone = () => scale3(green, 1 + r.range(-1, 1) * j);
  const at = [[0, 0.14, 0.42, 0.74, 1], [0, 0.5, 1], [0, 0.45, 1]][level];
  // The pot: standing in a saucer, a thick rim, the soil a little under it.
  const seg = [16, 9, 5][level];
  if (level === 0) lathe(m, [[0.2, 0], [0.215, 0.028], [0.17, 0.022]], seg, () => scale3(pot, 0.82), { hard: [1] });
  const profile = level === 2 ? [[0.15, 0], [0.21, 0.34]] : [[0.15, 0.01], [0.19, 0.27], [0.212, 0.275], [0.216, 0.34], [0.19, 0.342], [0.184, 0.3]];
  lathe(m, profile, seg, (p) => (level < 2 && p[1] > 0.272 ? scale3(pot, 1.12) : pot), { hard: [1, 2, 3, 4] });
  ovalDisc(m, level === 2 ? 0.21 : 0.187, level === 2 ? 0.21 : 0.187, level === 2 ? 0.34 : 0.305, seg, hex(look.soil ?? '#2c221a'));
  if (g.plant === 'rubber') {
    const stems = [[0.02, -0.03, 1.2, 13, 0.04, 0.4], [-0.08, 0.05, 0.98, 10, 0.06, 2.5], [0.08, 0.06, 0.76, 8, 0.07, 4.6]];
    for (const [x, z, h, n, lean, way] of stems) {
      const top = [x + Math.cos(way) * lean, h, z + Math.sin(way) * lean];
      const on = (y) => { const t = (y - 0.3) / (h - 0.3); return [x + (top[0] - x) * t, y, z + (top[2] - z) * t]; };
      bar(m, [x, 0.3, z], top, level < 2 ? 0.022 : 0.03, stem);
      if (level === 0) bar(m, top, [top[0] + 0.01, h + 0.1, top[2]], 0.014, hex('#8c3b2f'), { ends: true });
      const count = [n, Math.ceil(n * 0.8), Math.ceil(n / 3)][level];
      for (let i = 0; i < count; i++) {
        const t = count > 1 ? i / (count - 1) : 1;
        const y = 0.3 + (h - 0.3) * (0.22 + 0.76 * t);
        const big = [1, 1.12, 1.45][level];
        leaf(m, on(y), way + i * GOLDEN + r.range(-0.2, 0.2), { length: 0.34 - 0.08 * t, width: (0.18 - 0.035 * t) * big, rise: 0.3 + 0.6 * t, droop: 0.4 - 0.18 * t, fold: level === 0 ? 0.24 : 0.1 }, at, tone(), under);
      }
    }
  } else {
    const n = [20, 20, 8][level];
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const yaw = i * GOLDEN + r.range(-0.15, 0.15);
      const from = 0.03 + 0.09 * t;
      leaf(m, [Math.cos(yaw) * from, 0.3, Math.sin(yaw) * from], yaw, { length: 0.78 - 0.16 * t + r.range(-0.05, 0.05), width: level === 2 ? 0.2 : 0.115, rise: 1.4 - 0.55 * t, droop: 0.1 + 0.42 * t, fold: level === 0 ? 0.35 : 0.15 }, at, tone(), under);
    }
  }
  return m;
}
