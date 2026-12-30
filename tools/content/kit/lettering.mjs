// Engraved capitals for the kit props' inscriptions (kit/classstones.mjs): plain block letters drawn as strokes of one width, their corners mitred, so
// that a name cut in stone reads as cut letters. (`stencil`, kit/wear.mjs, is the paint on a crate: letters of little squares.)
//
// A glyph is `[its width, its strokes]` on a grid where a capital's strokes run from 0 to 6; a stroke is a row of points, closed where it ends where it
// began. Strokes meet edge to edge and don't lie over each other, so nothing flickers.

const O = [[1.1, 0], [2.9, 0], [4, 1.1], [4, 4.9], [2.9, 6], [1.1, 6], [0, 4.9], [0, 1.1], [1.1, 0]];
const stem = (x) => [[x, -0.4], [x, 6.4]];
const SIX = [[3.6, 5.2], [2.8, 6], [1.1, 6], [0, 4.9], [0, 1], [1, 0], [2.9, 0], [3.9, 1], [3.9, 2.5], [2.9, 3.4], [0.4, 3.4]];
const GLYPHS = {
  A: [4.2, [[[0, -0.4], [1.7, 6], [2.5, 6], [4.2, -0.4]], [[1.05, 1.9], [3.15, 1.9]]]],
  B: [3.9, [stem(0), [[0.4, 6], [2.7, 6], [3.6, 5.1], [3.6, 4], [2.7, 3.1], [0.4, 3.1]], [[0.4, 0], [2.9, 0], [3.9, 0.9], [3.9, 2.1], [3.2, 2.8]]]],
  C: [3.9, [[[3.9, 5], [2.9, 6], [1.1, 6], [0, 4.9], [0, 1.1], [1.1, 0], [2.9, 0], [3.9, 1]]]],
  D: [3.9, [stem(0), [[0.4, 6], [2.5, 6], [3.9, 4.6], [3.9, 1.4], [2.5, 0], [0.4, 0]]]],
  E: [3.5, [stem(0), [[0.4, 6], [3.9, 6]], [[0.4, 3.1], [3.2, 3.1]], [[0.4, 0], [3.9, 0]]]],
  F: [3.4, [stem(0), [[0.4, 6], [3.8, 6]], [[0.4, 3.1], [3.1, 3.1]]]],
  G: [4, [[[3.9, 5], [2.9, 6], [1.1, 6], [0, 4.9], [0, 1.1], [1.1, 0], [2.9, 0], [4, 1.1], [4, 2.9], [2.3, 2.9]]]],
  H: [4, [stem(0), stem(4), [[0.4, 3.1], [3.6, 3.1]]]],
  I: [0, [stem(0)]],
  J: [3, [[[3, 6.4], [3, 1.1], [2, 0], [1, 0], [0, 1]]]],
  K: [3.9, [stem(0), [[3.9, 6.4], [0.55, 2.55]], [[1.95, 3.45], [3.9, -0.4]]]],
  L: [3.3, [stem(0), [[0.4, 0], [3.7, 0]]]],
  M: [5, [stem(0), stem(5), [[0.55, 5.9], [2.5, 2.2], [4.45, 5.9]]]],
  N: [4.2, [stem(0), stem(4.2), [[0.55, 5.9], [3.65, 0.1]]]],
  O: [4, [O]],
  P: [3.7, [stem(0), [[0.4, 6], [2.8, 6], [3.7, 5.1], [3.7, 3.6], [2.8, 2.7], [0.4, 2.7]]]],
  Q: [4, [O, [[2.1, 1.9], [2.95, 0.95]], [[3.75, 0.05], [4.4, -0.7]]]],
  R: [3.9, [stem(0), [[0.4, 6], [2.8, 6], [3.7, 5.1], [3.7, 3.6], [2.8, 2.7], [0.4, 2.7]], [[2.35, 2.25], [3.9, -0.4]]]],
  S: [3.8, [[[3.7, 5.1], [2.8, 6], [1, 6], [0.1, 5.1], [0.1, 4], [1, 3.15], [2.9, 2.85], [3.8, 2], [3.8, 0.9], [2.9, 0], [0.9, 0], [0, 0.9]]]],
  T: [4, [[[-0.2, 6], [4.2, 6]], [[2, 5.6], [2, -0.4]]]],
  U: [4, [[[0, 6.4], [0, 1.1], [1.1, 0], [2.9, 0], [4, 1.1], [4, 6.4]]]],
  V: [4.2, [[[0, 6.4], [1.75, 0], [2.45, 0], [4.2, 6.4]]]],
  W: [5.8, [[[0, 6.4], [1.2, 0], [1.6, 0], [2.9, 4.8], [4.2, 0], [4.6, 0], [5.8, 6.4]]]],
  X: [4, [[[0, 6.4], [4, -0.4]], [[4, 6.4], [2.45, 3.75]], [[1.55, 2.25], [0, -0.4]]]],
  Y: [4, [[[0, 6.4], [2, 3], [4, 6.4]], [[2, 2.2], [2, -0.4]]]],
  Z: [3.9, [[[-0.1, 6], [3.7, 6], [0.2, 0], [4.1, 0]]]],
  0: [4, [O]],
  1: [1.5, [[[0, 4.8], [1.5, 6], [1.5, -0.4]]]],
  2: [3.9, [[[0, 4.9], [1.1, 6], [2.8, 6], [3.8, 5], [3.8, 4], [0.2, 0], [4.2, 0]]]],
  3: [3.9, [[[0, 5.1], [0.9, 6], [2.7, 6], [3.6, 5.1], [3.6, 4], [2.7, 3.1], [1.3, 3.1]], [[3.2, 2.8], [3.9, 2.1], [3.9, 1], [2.9, 0], [0.9, 0], [0, 0.9]]]],
  4: [4.2, [[[3.1, -0.4], [3.1, 6.4]], [[2.7, 6.1], [0.1, 1.7], [2.7, 1.7]], [[3.5, 1.7], [4.4, 1.7]]]],
  5: [3.8, [[[3.7, 6], [0.4, 6], [0.2, 3.5], [2.7, 3.5], [3.8, 2.5], [3.8, 1], [2.8, 0], [0.9, 0], [0, 0.9]]]],
  6: [3.9, [SIX]],
  7: [3.9, [[[-0.1, 6], [3.8, 6], [1.3, -0.4]]]],
  8: [3.9, [[[1, 3.1], [2.9, 3.1], [3.9, 2.2], [3.9, 1], [2.9, 0], [1, 0], [0, 1], [0, 2.2], [1, 3.1]], [[0.75, 3.6], [0.25, 4.2], [0.25, 5.2], [1.1, 6], [2.8, 6], [3.65, 5.2], [3.65, 4.2], [3.15, 3.6]]]],
  9: [3.9, [SIX.map(([x, y]) => [3.9 - x, 6 - y])]],
  '.': [0, [[[-0.4, 0], [0.4, 0]]]],
  '-': [2.6, [[[0, 3], [2.6, 3]]]],
  "'": [0, [[[0, 4.4], [0, 6.4]]]],
};
const HALF = 0.4;
const GAP = 1.75;
const SPACE = 2.6;
/** A letter `h` tall is this many of the grid's steps. */
const TALL = 6.8;

/** How wide `text` is in letters `h` tall (m). */
export function engravedWidth(text, h) {
  let w = 0;
  for (const ch of text) w += ch === ' ' ? SPACE : GLYPHS[ch][0] + GAP;
  return ((w - (GAP - 2 * HALF)) * h) / TALL;
}

/** A stroke's two edges, mitred at its corners: [[left, right], …]. */
function edges(line) {
  const closed = line.length > 3 && line[0][0] === line[line.length - 1][0] && line[0][1] === line[line.length - 1][1];
  const dir = (a, b) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const n = line.length;
  return line.map((p, i) => {
    const before = i ? dir(line[i - 1], p) : closed ? dir(line[n - 2], p) : null;
    const after = i < n - 1 ? dir(p, line[i + 1]) : closed ? dir(p, line[1]) : null;
    const [a, b] = [before ?? after, after ?? before];
    const m = [-(a[1] + b[1]), a[0] + b[0]];
    const k = HALF / Math.max(0.35, (m[0] * -b[1] + m[1] * b[0]) / Math.hypot(...m)) / Math.hypot(...m);
    return [[p[0] + m[0] * k, p[1] + m[1] * k], [p[0] - m[0] * k, p[1] - m[1] * k]];
  });
}

/**
 * `text` (capitals, digits, points) centred on `at`, its foot there, letters `h` tall, on the plane whose reader's right is `u`, up is y and front is
 * `n`: `quad(a, b, c, d)` is called for each piece with its four corners.
 */
export function engrave(text, at, u, h, quad) {
  const k = h / TALL;
  let x = -engravedWidth(text, h) / 2 + HALF * k;
  const P = ([a, b]) => [at[0] + u[0] * (x + a * k), at[1] + (b + HALF) * k, at[2] + u[2] * (x + a * k)];
  for (const ch of text) {
    if (ch === ' ') {
      x += SPACE * k;
      continue;
    }
    const [w, strokes] = GLYPHS[ch];
    for (const line of strokes) {
      const e = edges(line);
      for (let i = 0; i + 1 < e.length; i++) quad(P(e[i][0]), P(e[i + 1][0]), P(e[i + 1][1]), P(e[i][1]));
    }
    x += (w + GAP) * k;
  }
}

/** `text` on the plane z for a reader in front (+z; the game turns x round, so they read towards −x), centred on (x, y): the strokes share their corners. */
export function frontLetters(m, text, x, y, h, z, colour) {
  const known = new Map();
  const at = (p) => {
    const key = p.map((c) => Math.round(c * 1e5)).join();
    if (!known.has(key)) known.set(key, m.vertex(p, [0, 0, 1], [0, 0], colour));
    return known.get(key);
  };
  engrave(text, [x, y, z], [-1, 0, 0], h, (...q) => {
    const turn = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]);
    const i = (turn > 0 ? q : q.reverse()).map(at);
    m.quad(...i);
  });
}
