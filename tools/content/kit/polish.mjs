import { norm } from '../env/mesh.mjs';
import { mix3, scale3 } from './geom.mjs';

// Polished metal without a reflection drawn: what a cup or a brass plate would show of a lit room, painted into its
// colours. A case of cups stands against a wall and is looked at from its front (+z), so one viewer's place stands for
// all: light from above, a window on either side, the dark band where the wall meets the floor, warm light off the floor.

const near = (x, at, wide) => Math.exp(-(((x - at) / wide) ** 2));
const ramp = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How far round a cup (degrees from its front, left and right) the two windows shine on it. */
const WINDOWS = [28, 44];
/** Where a cup's faces meet (degrees round from its front): close by the windows' light, wide where nothing changes. */
const FINE = [-105, -66, -42, -WINDOWS[0], -12, 18, WINDOWS[1], 66, 105];
const PLAIN = [-105, -58, -WINDOWS[0], 6, 50, 105];

/** The colour of `metal` (linear) where it faces `n`, as seen from the front and a little above. */
export function polished(metal, n) {
  const v = norm([0, 0.22, 1]);
  const d = 2 * (n[0] * v[0] + n[1] * v[1] + n[2] * v[2]);
  const [x, y, z] = [d * n[0] - v[0], d * n[1] - v[1], d * n[2] - v[2]];
  // How bright the room is that way: the ceiling, the dark band under eye height, the floor.
  const room = 0.4 + 0.6 * ramp(y, 0, 0.8) + 0.3 * ramp(-y, 0.3, 0.9);
  // (Dark where it turns away at its sides.)
  const edge = 1 - 0.55 * ramp(1 - Math.abs(n[2]), 0.45, 1);
  const c = scale3(mix3(metal, [metal[0] * 1.08, metal[1] * 0.92, metal[2] * 0.72], ramp(-y, 0.2, 0.9)), room * edge);
  // The windows, from the floor up: a broad cool one on one side, a narrow warm one on the other (degrees round from the front).
  const round = (Math.atan2(x, z) * 180) / Math.PI;
  const high = ramp(y, -1.05, -0.7) * (1 - 0.6 * ramp(y, 0.5, 0.95));
  const cool = 1.5 * near(round, -WINDOWS[0] * 2, 24) * high;
  const warm = 0.9 * near(round, WINDOWS[1] * 2, 26) * high;
  return [0, 1, 2].map((k) => Math.min(1, c[k] + cool * [0.8, 0.88, 0.95][k] * (0.35 + 0.65 * metal[k]) + warm * [1, 0.88, 0.66][k] * (0.35 + 0.65 * metal[k])));
}

/**
 * A cup on its foot at `at`, `s` times its drawn size: its front and its sides (its back stands to the case's lining). `mouth`: seen from above, its inside shows as a dark hollow. Its colours are the
 * polished metal's.
 */
export function cup(m, at, s, metal, { mouth = false, plain = false } = {}) {
  const line = plain
    ? [[0.07, 0], [0.024, 0.05], [0.022, 0.13], [0.076, 0.19], [0.088, 0.27]]
    : [[0.074, 0], [0.07, 0.02], [0.024, 0.045], [0.017, 0.11], [0.05, 0.145], [0.077, 0.19], [0.084, 0.25], [0.092, 0.27]];
  const round = plain ? PLAIN : FINE;
  const seg = round.length - 1;
  // Each ring's normal lies between those of the bands that meet there.
  const slope = line.slice(1).map(([r, y], k) => norm([y - line[k][1], line[k][0] - r, 0]));
  const rings = line.map(([r, y], k) => {
    const [a, b] = [slope[Math.max(0, k - 1)], slope[Math.min(slope.length - 1, k)]];
    const n = norm([a[0] + b[0], a[1] + b[1], 0]);
    return round.map((deg) => {
      const w = ((90 - deg) * Math.PI) / 180;
      const dir = norm([Math.cos(w) * n[0], n[1], Math.sin(w) * n[0]]);
      const lip = k === line.length - 1 ? 1.25 : 1;
      return m.vertex([at[0] + Math.cos(w) * r * s, at[1] + y * s, at[2] + Math.sin(w) * r * s], dir, [0, 0], polished(metal, dir).map((c) => Math.min(1, c * lip)));
    });
  });
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < seg; i++) m.quad(rings[k][i + 1], rings[k + 1][i + 1], rings[k + 1][i], rings[k][i]);
  if (!mouth) return;
  const [r, y] = [line.at(-1)[0] * s * 0.99, at[1] + line.at(-1)[1] * s - 0.003];
  const n = 6;
  const ids = Array.from({ length: n }, (_, i) => {
    const w = (i / n) * Math.PI * 2;
    return m.vertex([at[0] + Math.cos(w) * r, y, at[2] + Math.sin(w) * r], [0, 1, 0], [0, 0], scale3(metal, 0.16 + 0.34 * (0.5 - 0.5 * Math.sin(w))));
  });
  for (let i = 1; i + 1 < n; i++) m.tri(ids[0], ids[i + 1], ids[i]);
}

/** A polished plate on a wall: its face from `x0`, `y0` to `x1`, `y1` at `z`, a bright rim above and at its left, a dark one below, a sheen across it. */
export function polishedPlate(m, x0, y0, x1, y1, z, metal, { rim = 0.012, sheen = true } = {}) {
  const lit = (k) => scale3(metal, k).map((c) => Math.min(1, c));
  const face = (pts, cols) => {
    const ids = pts.map(([x, y], i) => m.vertex([x, y, z], [0, 0, 1], [0, 0], cols[i]));
    m.quad(...ids);
  };
  const [X0, Y0, X1, Y1] = [x0 + rim, y0 + rim, x1 - rim, y1 - rim];
  face([[x0, y1], [X0, Y1], [X1, Y1], [x1, y1]], [lit(1.9), lit(1.7), lit(1.7), lit(1.5)]);
  face([[x0, y0], [X0, Y0], [X0, Y1], [x0, y1]], [lit(1.1), lit(1.1), lit(1.6), lit(1.9)]);
  face([[x0, y0], [x1, y0], [X1, Y0], [X0, Y0]], [lit(0.5), lit(0.4), lit(0.4), lit(0.5)]);
  face([[x1, y0], [x1, y1], [X1, Y1], [X1, Y0]], [lit(0.4), lit(0.8), lit(0.7), lit(0.4)]);
  if (!sheen) return void face([[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]], [lit(0.75), lit(0.6), lit(1), lit(1.3)]);
  // Dark, a slanting band of light, dark again.
  const w = X1 - X0;
  const at = (t, top) => X0 + w * Math.min(1, Math.max(0, t + (top ? 0.16 : 0)));
  const cols = [[0.72, 0.98], [1.45, 1.75], [0.72, 0.95], [0.5, 0.7]];
  const ts = [-0.16, 0.34, 0.52, 1];
  for (let k = 0; k + 1 < ts.length; k++) face([[at(ts[k], false), Y0], [at(ts[k + 1], false), Y0], [at(ts[k + 1], true), Y1], [at(ts[k], true), Y1]], [lit(cols[k][0]), lit(cols[k + 1][0]), lit(cols[k + 1][1]), lit(cols[k][1])]);
}
