// The city's whole buildings (docs/CONTENT_PIPELINE.md, "City fronts"): brownstone, midrise and office block, modelled
// and painted here in code with the fronts' own drawing (painted.mjs); nothing is downloaded. They are looked at and
// climbed on, never entered. tools/content/prepare-packs.mjs writes each to packages/client/public/packs/<name>.glb.
//
// A building is one mesh in one material on one painted sheet: one draw, however many stand on a map. Its street face
// looks to +Z, its walls stand on its tile's box (content/tiles/core.json); steps, stones and cornices stand out of it.
// From the second storey up a window is a picture in a real opening. Farther than FAR metres a coarse copy is drawn:
// flat walls with the same window pictures (its node carries the glTF extras the game reads, content/models.ts).
import { HALF, Piece, STOREY, Sheet, bricksIn, clamp, hash, hex, mix, mod, mul, noise, norm, paintedDocument, pane, stone } from './painted.mjs';

/** From here on the coarse copy: a course of bricks is a pixel high on a 1080-line screen. */
export const FAR = 80;

// ---------------------------------------------------------------- what is painted

const PALE_BRICK = { joint: '#7a6f62', dark: '#5b4136', light: '#7d5642', from: '#66493c', to: '#6f4c3c' };
const DARK_BRICK = { joint: '#766a5c', dark: '#563b30', light: '#785040', from: '#624336', to: '#6d4839' };
const CREAM = '#a99f80';
const OLIVE = '#666050';
const IRON = '#463f39';
const WOOD = '#4b3121';
const GREEN = '#667152';

/** Iron sheets, half a bay wide, their seams dark with a little rust running from them. */
const ironSheets = (w, h) => (x, y) => {
  const seam = Math.abs(mod(x + HALF / 2, HALF) - HALF / 2);
  const cloud = noise(x, y, w, h, 8, 10, 71) - 0.5;
  const fine = noise(x, y, w, h, 60, 40, 72) - 0.5;
  const base = mul(hex(IRON), 1 + 0.16 * cloud + 0.1 * fine);
  if (seam < 0.012) return mul(base, 0.55);
  if (seam < 0.035) return mul(base, 1.16);
  // Rust: spots near the seams and at the sheets' ends.
  const near = Math.exp(-seam / 0.1) + 0.8 * Math.exp(-Math.min(y, h - y) / 0.3);
  const rust = clamp((noise(x, y, w, h, 26, 16, 73) * near - 0.52) * 4);
  return mix(base, hex('#5e3d26'), 0.75 * rust);
};
/** A length of iron moulding: plain, a little streaked along. */
const ironBand = (w, h) => (x, y) => mul(hex(IRON), 0.98 + 0.12 * (noise(x, y, w, h, 10, 3, 74) - 0.5) + 0.08 * (noise(x, y, w, h, 16, 24, 75) - 0.5));

/** The fronts' glass, a little darker and greyer: high up it shows less of the street. */
const glassy = (u, v) => {
  const c = pane(u, v);
  const grey = (c[0] + c[1] + c[2]) / 3;
  return mul(mix(c, [grey, grey, grey], 0.35), 0.8);
};
/** What stands behind a pane: `dark`, a `lit` room, or a room with its `blind` half down (0..1 across and up). */
const behind = {
  dark: glassy,
  lit: (u, v) => {
    // A lamp under the ceiling, a pale door on the left, a warm floor, a curtain at the right.
    const lamp = Math.exp(-(((u - 0.55) / 0.42) ** 2 + ((v - 0.86) / 0.4) ** 2));
    const wall = mix(hex('#38332d'), hex('#b5a789'), lamp);
    const door = u > 0.1 && u < 0.4 && v > 0.14 && v < 0.66 ? mix(wall, hex('#d6cdb4'), 0.72) : wall;
    const floor = v < 0.14 ? mix(hex('#8a5f43'), hex('#6d4a33'), v / 0.14) : door;
    const curtain = u > 0.84 ? mul(hex('#7a6c57'), 0.9 + 0.12 * Math.sin(u * 90)) : floor;
    return mix(curtain, glassy(u, v), 0.16);
  },
  blind: (u, v) => {
    const slats = mul(hex('#a59b86'), 0.86 + 0.16 * (mod(v * 26, 1) > 0.25 ? 1 : 0));
    return mix(v > 0.45 ? slats : mix(hex('#4a423a'), hex('#7a6c58'), v / 0.45), glassy(u, v), 0.24);
  },
};

/**
 * An office behind a wide window: `lamp` (0 off to 1) under its ceiling, a door and a cupboard on the back wall, and in
 * each pane a blind let down to its own height (1 up, 0 down to the sill), a little askew where somebody pulled at it.
 */
const office = (lamp, blinds, { door = 0.4, floor = '#8d8472', askew = 0 } = {}) => (u, v) => {
  const n = blinds.length;
  const i = clamp(Math.floor(u * n), 0, n - 1);
  const a = u * n - i;
  const glow = lamp * Math.exp(-(((u - 0.5) / 0.55) ** 2 + ((v - 0.85) / 0.6) ** 2));
  const wall = mix(hex('#35332f'), hex('#a8a08a'), glow);
  let c = wall;
  if (v < 0.2) c = mul(hex(floor), 0.32 + 0.78 * lamp - 0.5 * v);
  else if (Math.abs(u - door) < 0.075 && v < 0.72) c = mix(wall, hex('#d2cab4'), 0.12 + 0.6 * lamp);
  else if (Math.abs(u - door - 0.33) < 0.07 && v < 0.42) c = mix(wall, hex('#6d8084'), 0.15 + 0.55 * lamp);
  const down = blinds[i] + (i === 1 ? askew * (a - 0.5) : 0);
  if (v > down) {
    const slat = mod((v - down) * 24, 1);
    c = mul(hex('#a39a86'), (0.64 + 0.42 * lamp) * (v < down + 0.02 ? 1.12 : slat < 0.3 ? 0.78 : 1));
  }
  return mix(c, glassy(a, v), 0.2);
};

/**
 * A window as a picture, `w` by `h` metres: `frame` wide round it, bars at `xs` and `ys` ([middle, width]), all in `paint`,
 * lit from the upper left; the opening's shade lies on the glass under its upper and left edge. `over`: a colour of its
 * own for a place, or null. `room`: what stands behind it, by name or as a picture of its own.
 */
const windowPicture = (w, h, { paint, frame, xs = [], ys = [], room = 'dark', over = () => null }) => (x, y) => {
  const own = over(x, y);
  if (own) return own;
  const tone = hex(paint);
  const edge = Math.min(x, w - x, y, h - y);
  const grain = 0.05 * (hash(Math.round(x * 120), Math.round(y * 120), 81) - 0.5);
  if (edge < frame) {
    const lip = frame - edge < 0.012 ? (h - y === edge || x === edge ? 0.62 : 1.18) : edge < 0.01 ? 0.75 : 1;
    return mul(tone, lip + grain);
  }
  for (const [list, p] of [[xs, x], [ys, y]]) {
    for (const [at, wide] of list) {
      const d = p - at;
      if (Math.abs(d) < wide / 2) return mul(tone, (Math.abs(d) > wide / 2 - 0.01 ? (d < 0 === (list === xs) ? 1.2 : 0.62) : 1) + grain);
    }
  }
  const shade = 1 - 0.4 * Math.exp(-Math.max(0, h - frame - y) / 0.09) - 0.2 * Math.exp(-Math.max(0, x - frame) / 0.07);
  return mul((typeof room === 'function' ? room : behind[room])((x - frame) / (w - 2 * frame), (y - frame) / (h - 2 * frame)), shade);
};
/** Asphalt sheets a metre wide, on a roof. */
const roofing = (w, h) => (x, y) => {
  const seam = mod(y, 1) < 0.02 ? 0.82 : 1;
  return mul(hex('#3d3c3a'), seam * (0.95 + 0.2 * (noise(x, y, w, h, 6, 6, 91) - 0.5) + 0.14 * (hash(Math.round(x * 60), Math.round(y * 60), 92) - 0.5)));
};
/** What a painted surface looks like from far off (at places that keep no step with its courses). */
const mean = (paint, w, h) => {
  const [n, m] = [101, 487];
  const c = [0, 0, 0];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) paint(((i + 0.5) * w) / n, ((j + 0.5) * h) / m).forEach((v, k) => (c[k] += v / (n * m)));
  return c;
};
const plain = (tone, salt) => (x, y) => mul(tone, 0.98 + 0.04 * hash(Math.round(x * 60), Math.round(y * 60), salt));

/** What every building's sheet has: its brick and that from far off, the pale stone, the roof, iron, wood, small things. */
function common(brick) {
  const sheet = new Sheet();
  const bricks = bricksIn(brick);
  return {
    sheet,
    brick: sheet.patch([0, 0], 2 * HALF, STOREY, 192, bricks, 16),
    cream: sheet.patch([0, 800], 2 * HALF, 0.6, 160, stone(hex(CREAM), 2 * HALF, 0.6, 41)),
    iron: sheet.patch([0, 912], 2 * HALF, 0.6, 160, ironBand(2 * HALF, 0.6)),
    roof: sheet.patch([448, 800], 4, 4, 32, roofing(4, 4)),
    far: sheet.patch([592, 800], 0.5, 0.5, 96, plain(mean(bricks, 2 * HALF, STOREY), 61)),
    wood: sheet.patch([660, 800], 0.5, 0.5, 96, plain(hex(WOOD), 62)),
    black: sheet.patch([728, 800], 0.5, 0.5, 96, plain(hex('#26231f'), 63)),
    brass: sheet.patch([796, 800], 0.5, 0.5, 96, plain(hex('#a89d81'), 64)),
    glass: sheet.patch([592, 868], 1.6, 1.6, 64, (x, y) => glassy(x / 1.6, y / 1.6)),
  };
}

// ---------------------------------------------------------------- how a building is put together

/** The cuts of a length by a patch that repeats every `w` from `o` on: [from, to, which repeat]. */
function cuts(a, b, w, o) {
  const out = [];
  for (let i = Math.floor((a - o) / w + 1e-6); o + i * w < b - 1e-6; i++) {
    const [from, to] = [Math.max(a, o + i * w), Math.min(b, o + (i + 1) * w)];
    if (to - from > 1e-6) out.push([from, to, i]);
  }
  return out;
}
const onTile = (patch, ox, oy, i, j) => (x, y) => patch.uv(clamp(x - ox - i * patch.w, 0, patch.w), clamp(y - oy - j * patch.h, 0, patch.h));
/** A patch's corner as the skin of something small. */
const bit = (patch, w = 0.4, h = 0.4) => [[0, 0], [w, 0], [w, h], [0, h]].map(([a, b]) => patch.uv(Math.min(a, patch.w), Math.min(b, patch.h)));

/** One side of a building, seen straight on: x along it from its middle, y up, z out from the building's middle. */
class Side extends Piece {
  constructor() {
    super('side');
  }
  /** A flat shape at z, looking out. */
  flat(shape, z, skin) {
    return this.face(shape.map(([x, y]) => [x, y, z]), [0, 0, 1], shape.map(([x, y]) => skin(x, y)));
  }
  /** A flat piece of wall, the patch repeated over it from `o` on. */
  lay([x0, x1, y0, y1], z, patch, [ox, oy] = [0, 0]) {
    for (const [a, b, i] of cuts(x0, x1, patch.w, ox)) for (const [c, d, j] of cuts(y0, y1, patch.h, oy)) this.flat([[a, c], [b, c], [b, d], [a, d]], z, onTile(patch, ox, oy, i, j));
    return this;
  }
  /** A whole patch over a rectangle, or the part of it that `of` (the rectangle it is made for) leaves in this one. */
  picture([x0, x1, y0, y1], z, patch, of = [x0, x1, y0, y1]) {
    return this.flat([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z, (x, y) => patch.uv(((x - of[0]) / (of[1] - of[0])) * patch.w, ((y - of[2]) / (of[3] - of[2])) * patch.h));
  }
  /**
   * A moulding along the side: `line` from its lower to its upper end (z, y), drawn from x0 to x1. `mitre`: how far out
   * the wall stands; the ends then go out with the moulding, so that it meets the next side's at the corner.
   */
  band(line, x0, x1, patch, mitre = null) {
    // (Drawn out to twice its length along the moulding: half the pieces, and nobody sees it on plain stone or iron.)
    const long = 2 * patch.w;
    let along = 0;
    for (let i = 0; i + 1 < line.length; i++) {
      const [[z, y], [z2, y2]] = [line[i], line[i + 1]];
      const len = Math.hypot(z2 - z, y2 - y);
      if (along + len > patch.h) along = 0;
      const n = [0, (z - z2) / len, (y2 - y) / len];
      const [a, b] = [along, Math.min(along + len, patch.h)];
      const out = (q) => (mitre === null ? 0 : q - mitre);
      for (const [from, to, k] of cuts(x0, x1, long, x0)) {
        const [l, r] = [from === x0, to === x1];
        const xs = [l ? from - out(z) : from, r ? to + out(z) : to, r ? to + out(z2) : to, l ? from - out(z2) : from];
        const s = (x, v) => patch.uv(clamp((x - x0 - k * long) / 2, 0, patch.w), v);
        this.face([[xs[0], y, z], [xs[1], y, z], [xs[2], y2, z2], [xs[3], y2, z2]], n, [s(xs[0], a), s(xs[1], a), s(xs[2], b), s(xs[3], b)]);
      }
      along += len;
    }
    return this;
  }
}

/** Which of `pictures` a window shows, and the place it is laid over: a negative number is the same one the other way round. */
const turned = (pictures, which, [x0, x1, y0, y1]) => [pictures[Math.abs(which)], which < 0 ? [x1, x0, y0, y1] : [x0, x1, y0, y1]];

/** Puts a side on a building: turned by quarter turns (0 the street, then +x, the back, -x), moved along its depth. */
function put(to, side, quarter, back = 0) {
  const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][quarter];
  const base = to.pos.length / 3;
  for (let i = 0; i < side.pos.length; i += 3) {
    const [px, py, pz] = side.pos.slice(i, i + 3);
    const [nx, ny, nz] = side.nrm.slice(i, i + 3);
    to.pos.push(px * c + pz * s, py, -px * s + pz * c + back);
    to.nrm.push(nx * c + nz * s, ny, -nx * s + nz * c);
  }
  to.uvs.push(...side.uvs);
  for (const i of side.idx) to.idx.push(base + i);
  return to;
}
/** The roof, in sheets. */
function roof(to, x, d, back, y, patch) {
  for (const [a, b, i] of cuts(-x, x, patch.w, 0)) {
    for (const [c, e, j] of cuts(-d, d, patch.h, 0)) {
      const at = onTile(patch, 0, 0, i, j);
      to.face([[a, y, c + back], [b, y, c + back], [b, y, e + back], [a, y, e + back]], [0, 1, 0], [at(a, c), at(b, c), at(b, e), at(a, e)]);
    }
  }
}
/** Plain walls inside the walls: where two pieces of wall meet unevenly, a crack between them shows brick and never the sky. */
function core(to, x, d, back, top, patch) {
  const c = [[-x, d], [x, d], [x, -d], [-x, -d]];
  c.forEach(([a, z], i) => {
    const [a2, z2] = c[(i + 1) % 4];
    to.face([[a, 0, z + back], [a2, 0, z2 + back], [a2, top, z2 + back], [a, top, z + back]], norm([a + a2, 0, z + z2]), bit(patch));
  });
}

/** A way in: a frame with lights beside and over a double door, `deep` back in its opening. */
function way(p, [x0, x1, y0, y1], z, deep, S, { post, side, light, frame, leaf }) {
  const back = z - deep;
  p.reveal([x0, x1, y0, y1], back, z, frame);
  const [a, b, d] = [x0 + post, x1 - post, y1 - 0.06];
  const rail = light ? d - light - 0.1 : d;
  const f = back + 0.1;
  // The frame: posts at the opening's sides and beside the door, a rail under the light over it.
  p.box(x0, a, y0, y1, back, f, frame, 'fr').box(b, x1, y0, y1, back, f, frame, 'fl').box(a, b, d, y1, back, f, frame, 'fu');
  if (light) p.box(a, b, rail, rail + 0.1, back, f, frame, 'ftu').glass([a, b, rail + 0.1, d], back + 0.02, S.glass);
  if (side) {
    p.box(a + side, a + side + 0.09, y0, rail, back, f, frame, 'flr').box(b - side - 0.09, b - side, y0, rail, back, f, frame, 'flr');
    for (const [l, r] of [[a, a + side], [b - side, b]]) p.box(l, r, y0, y0 + 0.5, back, back + 0.06, leaf, 'ft').glass([l, r, y0 + 0.5, rail], back + 0.02, S.glass);
  }
  // The two leaves, each with a pane over a field, and their handles.
  const [l, r] = side ? [a + side + 0.09, b - side - 0.09] : [a, b];
  const m = (l + r) / 2;
  p.box(l, r, y0, rail, back, back + 0.03, leaf, 'f').box(m - 0.012, m + 0.012, y0, rail, back + 0.03, back + 0.042, S.black, 'f');
  for (const s of [-1, 1]) {
    const c = (m + (s < 0 ? l : r)) / 2;
    const w = (r - l) / 4 - 0.12;
    const mid = y0 + (rail - y0) * 0.42;
    p.glass([c - w, c + w, mid, rail - 0.16], back + 0.036, S.glass);
    p.box(c - w, c + w, y0 + 0.2, mid - 0.14, back + 0.03, back + 0.05, leaf, 'flrtu');
    p.box(m + s * 0.07 - 0.014, m + s * 0.07 + 0.014, mid - 0.12, mid + 0.18, back + 0.03, back + 0.09, S.brass, 'flrtu');
  }
}

// ---------------------------------------------------------------- the brownstone

/** Five stone steps up to the door, an iron rail on both sides. */
function steps(p, x0, x1, top, z, S) {
  const n = 5;
  const rise = top / n;
  const at = [0.54, 1.11, 1.64, 2.14, 2.65].map((d) => z + d);
  for (let i = 0; i < n; i++) {
    const y = top - i * rise;
    const from = i ? at[i - 1] : z;
    p.box(x0, x1, y - rise, y, z, at[i], S.concrete, 'f');
    p.face([[x0, y, at[i]], [x1, y, at[i]], [x1, y, from], [x0, y, from]], [0, 1, 0], bit(S.concrete, 1.2, 0.5));
    for (const [x, s] of [[x0, -1], [x1, 1]]) p.face([[x, 0, from], [x, 0, at[i]], [x, y, at[i]], [x, y, from]], [s, 0, 0], bit(S.concrete, 0.5, 0.5));
  }
  // The rail follows the steps: a handrail that ends over the first of them, a lower rail, two posts, bars between.
  const high = (d) => top - clamp((d - 0.5) / 2.2) * (top - 0.27);
  for (const x of [x0 + 0.08, x1 - 0.08]) {
    for (const [up, t, line] of [[1.2, 0.03, [0.06, 0.5, 2.7, 3.07]], [0.16, 0.018, [0.06, 0.5, 2.7]]]) {
      for (let i = 0; i + 1 < line.length; i++) {
        const [d, d2] = [line[i], line[i + 1]];
        const at4 = [[-t, t], [t, t], [t, -t], [-t, -t]].map(([dx, dy]) => [[x + dx, high(d) + up + dy, z + d], [x + dx, high(d2) + up + dy, z + d2]]);
        const over = norm([0, d2 - d, high(d) - high(d2)]);
        [over, [1, 0, 0], over.map((v) => -v), [-1, 0, 0]].forEach((nn, k) => p.face([at4[k][0], at4[(k + 1) % 4][0], at4[(k + 1) % 4][1], at4[k][1]], nn, bit(S.iron, 0.05, 0.6)));
      }
    }
    for (const d of [1.46, 2.78]) p.box(x - 0.024, x + 0.024, 0, high(d) + 1.2, z + d - 0.024, z + d + 0.024, S.iron, 'fblr');
    for (let i = 0; i < 13; i++) {
      const d = 0.16 + i * 0.2;
      if (Math.abs(d - 1.46) > 0.09) p.box(x - 0.012, x + 0.012, high(d) + 0.16, high(d) + 1.2, z + d - 0.012, z + d + 0.012, S.iron, 'fblr');
    }
  }
}

function brownstone() {
  const S = common(PALE_BRICK);
  const { sheet } = S;
  // A wide window under a low arch, an iron plate in the arch: an office, one with its blinds down, the dark.
  const [AW, AH, SPRING] = [3.2, 2.72, 2.26];
  const arched = (room) => windowPicture(AW, SPRING, {
    paint: IRON,
    frame: 0.06,
    xs: [[0.56, 0.06], [1.08, 0.06], [1.6, 0.2], [2.12, 0.06], [2.64, 0.06]],
    ys: [[0.75, 0.06], [1.5, 0.06]],
    room,
    over: (x, y) => (y > SPRING ? mul(hex(IRON), y < SPRING + 0.03 ? 0.6 : 0.96 + 0.1 * (noise(x, y, AW, AH, 14, 12, 77) - 0.5)) : null),
  });
  S.arches = [
    sheet.patch([544, 394], AW, AH, 68, arched('dark')),
    sheet.patch([780, 394], AW, AH, 68, arched(office(0.55, [1, 0.74], { door: 0.3, floor: '#87664d' }))),
    sheet.patch([544, 596], AW, AH, 68, arched(office(0.3, [0.42, 0.6], { door: 0.7 }))),
  ];
  const arches = [[1, 0, -2], [0, -1, 2], [2, 1, 0]];
  // The attic's small window with its stone frame, the frame's top a low arch.
  const [TW, TH] = [1.36, 1.78];
  const attic = windowPicture(1.02, 1.6, { paint: '#5d5846', frame: 0.05, xs: [[0.51, 0.09]], ys: [[0.78, 0.07]] });
  const oliveStone = stone(hex(OLIVE), TW, TH, 45);
  S.attic = sheet.patch([780, 596], TW, TH, 80, (x, y) => {
    const [u, v] = [x - 0.17, y - 0.02];
    const inside = u >= 0 && u <= 1.02 && v >= 0 && v <= 1.6 - 0.12 * ((u - 0.51) / 0.51) ** 2;
    return inside ? attic(u, v) : oliveStone(x, y);
  });
  S.sheets = sheet.patch([544, 0], 2 * HALF, 3.37, 112, ironSheets(2 * HALF, 3.37));
  S.olive = sheet.patch([864, 800], 1.2, 0.9, 96, stone(hex(OLIVE), 1.2, 0.9, 43));
  S.concrete = sheet.patch([864, 904], 1.2, 0.5, 96, stone(hex('#827e7a'), 1.2, 0.5, 44, 1.6));

  const W = 8;
  const PIER = 6.71;
  const [FLOOR, O] = [6.07, [-HALF, 6.07]];
  const windows = [-5.333, 0, 5.333];
  const to = new Piece('Brownstone');
  core(to, W - 0.45, W - 0.45, 0, 22.3, S.far);

  // The street face: three storeys of three wide windows.
  const front = new Side();
  const arch = Array.from({ length: 7 }, (_, i) => [-AW / 2 + (i * AW) / 6, SPRING + (AH - SPRING - 0.02) * (1 - ((i - 3) / 3) ** 2)]);
  for (let k = 0; k < 3; k++) {
    const y = FLOOR + STOREY * k;
    const crown = y + AH;
    front.lay([-3.733, -1.6, y, crown], W, S.brick, O).lay([1.6, 3.733, y, crown], W, S.brick, O).lay([-PIER, PIER, crown, k === 2 ? 17.4 : y + STOREY], W, S.brick, O);
    for (const c of windows) {
      const at = onTile(S.brick, c - HALF - 0.4, FLOOR, 0, k);
      const deep = W - 0.21;
      for (let i = 0; i < 6; i++) {
        // (The outer windows go on behind the corner piers.)
        const [[a, ya], [b, yb]] = [arch[i], arch[i + 1]];
        const h = (x) => y + ya + ((x - c - a) / (b - a)) * (yb - ya);
        for (const [x0, x1, t] of cuts(clamp(c + a, -PIER, PIER), clamp(c + b, -PIER, PIER), S.brick.w, -HALF)) {
          front.flat([[x0, h(x0)], [x1, h(x1)], [x1, crown], [x0, crown]], W, onTile(S.brick, -HALF, FLOOR, t, k));
          front.face([[x0, h(x0), W], [x1, h(x1), W], [x1, h(x1), deep], [x0, h(x0), deep]], norm([yb - ya, a - b, 0]), [at(x0, y), at(x1, y), at(x1, y + 0.21), at(x0, y + 0.21)]);
        }
      }
      for (const [x, n] of [[c - AW / 2, 1], [c + AW / 2, -1]]) if (Math.abs(x) < PIER) front.face([[x, y, W], [x, y, deep], [x, y + SPRING, deep], [x, y + SPRING, W]], [n, 0, 0], [at(c, y), at(c + 0.21, y), at(c + 0.21, y + SPRING), at(c, y + SPRING)]);
      const [l, r] = [Math.max(-PIER, c - AW / 2), Math.min(PIER, c + AW / 2)];
      front.box(l, r, y - 0.05, y + 0.04, deep, W + 0.05, S.iron, k ? 'flrtu' : 't');
      front.picture([l, r, y, crown], deep + 0.01, ...turned(S.arches, arches[k][windows.indexOf(c)], [c - AW / 2, c + AW / 2, y, crown]));
    }
  }
  // The attic: small windows in stone frames, flat strips of brick between them, a stone frieze under the cornice.
  front.lay([-PIER, PIER, 17.4, 21.4], W, S.brick, O);
  for (const c of [-2.667, 2.667]) front.lay([c - 0.2, c + 0.2, 17.68, 20.9], W + 0.06, S.brick, O).box(c - 0.2, c + 0.2, 17.68, 20.9, W, W + 0.06, S.far, 'lr');
  front.band([[W, 20.86], [W + 0.09, 20.9], [W + 0.09, 21.36]], -PIER, PIER, S.olive);
  for (const c of windows) {
    const [y, z, r] = [18.24, W + 0.05, TW / 2];
    const shape = [[-r, 0], [r, 0], [r, 1.62], [r / 2, 1.74], [0, TH], [-r / 2, 1.74], [-r, 1.62]];
    front.flat(shape.map(([a, b]) => [c + a, y + b]), z, (a, b) => S.attic.uv(a - c + r, b - y));
    shape.forEach(([a, b], i) => {
      const [a2, b2] = shape[(i + 1) % shape.length];
      if (i) front.face([[c + a, y + b, z], [c + a2, y + b2, z], [c + a2, y + b2, W], [c + a, y + b, W]], norm([b2 - b, a - a2, 0]), bit(S.olive, 0.5, 0.05));
    });
    front.box(c - 0.87, c + 0.87, y - 0.13, y + 0.01, W, W + 0.13, S.olive, 'flrtu');
  }
  // Its ground floor between the corners: iron over stone, the way in up five steps.
  const [D0, D1, SILL, HEAD] = [0, 2 * HALF, 1.355, 4.98];
  const foot = [[W + 0.06, 0], [W + 0.06, 1.9], [W, 1.98]];
  const iron = [0, 1.98];
  front.band(foot, -PIER, D0, S.olive).band(foot, D1, PIER, S.olive);
  front.lay([-PIER, D0, 1.98, 5.35], W, S.sheets, iron).lay([D1, PIER, 1.98, 5.35], W, S.sheets, iron).lay([D0, D1, HEAD, 5.35], W, S.sheets, iron);
  way(front, [D0, D1, SILL, HEAD], W, 0.32, S, { post: 0.14, side: 0.46, light: 0.6, frame: S.iron, leaf: S.wood });
  steps(front, D0, D1, SILL, W, S);
  put(to, front, 0);
  // The other three sides are blank.
  for (const q of [1, 2, 3]) put(to, new Side().lay([-PIER, PIER, 5.8, 21.4], W, S.brick, O).lay([-PIER, PIER, 1.98, 5.35], W, S.sheets, iron).band(foot, -PIER, PIER, S.olive), q);

  // Round it: iron mouldings between the corner piers, at the first floor, under the attic and along the top.
  const moulding = (y0, y1, end) => [[W, y0], [W + 0.13, y0], [W + 0.13, y0 + 0.12], [W + 0.07, y0 + 0.17], [W + 0.07, y1 - 0.14], [W + 0.13, y1 - 0.1], [W + 0.13, y1], ...end];
  for (let q = 0; q < 4; q++) {
    const side = new Side().band(moulding(5.35, 6.07, [[W, 6.07]]), -PIER, PIER, S.iron).band(moulding(17.15, 17.68, [[W, 17.68]]), -PIER, PIER, S.iron);
    put(to, side.band(moulding(21.35, 22.68, [[W - 0.13, 22.68], [W - 0.13, 22.4]]), -PIER, PIER, S.iron), q);
  }
  // The corner piers of brick, on a stone foot, under a stone cap: turned, one corner is every corner.
  const OUT = 8.23;
  for (let q = 0; q < 4; q++) {
    const pier = new Side();
    const mid = (PIER + OUT) / 2;
    const r = (OUT - PIER) / 2;
    // (Its two faces, and the two edges that stand out of the walls beside it.)
    const [y0, y1] = [0.5, 22.2];
    pier.lay([PIER, OUT, y0, y1], OUT, S.brick, [PIER, FLOOR]);
    put(pier, new Side().lay([-OUT, -PIER, y0, y1], OUT, S.brick, [-OUT, FLOOR]), 1);
    put(pier, new Side().lay([W - 0.13, OUT, y0, y1], -PIER, S.brick, [W - 1, FLOOR]), 3);
    put(pier, new Side().lay([-OUT, 0.13 - W, y0, y1], -PIER, S.brick, [-OUT - 1, FLOOR]), 2);
    for (const [a, b, o, faces] of [[0, 0.37, 0.08, 'flrbt'], [0.37, 0.57, 0.04, 'flrbt'], [22.12, 22.33, 0.04, 'flrbu'], [22.33, 22.7, 0.08, 'flrbtu']]) pier.box(mid - r - o, mid + r + o, a, b, mid - r - o, mid + r + o, S.cream, faces);
    put(to, pier, q);
  }
  roof(to, W - 0.13, W - 0.13, 0, 22.42, S.roof);

  // From far off: flat walls, the windows' pictures in them.
  const far = new Piece('Brownstone_lod');
  const flat = new Side();
  for (let k = 0; k < 3; k++) {
    const [y, top] = [FLOOR + STOREY * k, FLOOR + STOREY * k + AH];
    for (const [a, b] of [[-3.733, -1.6], [1.6, 3.733]]) flat.picture([a, b, y, top], W, S.far);
    for (const c of windows) {
      const [l, r] = [Math.max(-PIER, c - AW / 2), Math.min(PIER, c + AW / 2)];
      flat.picture([l, r, y, top], W, ...turned(S.arches, arches[k][windows.indexOf(c)], [c - AW / 2, c + AW / 2, y, top]));
    }
    flat.picture([-PIER, PIER, top, k === 2 ? 17.15 : y + STOREY], W, S.far);
  }
  const [t0, t1] = [18.24, 18.24 + 1.7];
  const edges = [-PIER, ...windows.flatMap((c) => [c - TW / 2, c + TW / 2]), PIER];
  flat.picture([-PIER, PIER, 17.68, t0], W, S.far).picture([-PIER, PIER, t1, 20.9], W, S.far).picture([-PIER, PIER, 20.9, 21.35], W, S.olive);
  for (let i = 0; i < 7; i++) flat.picture([edges[i], edges[i + 1], t0, t1], W, i % 2 ? S.attic : S.far);
  flat.picture([-PIER, PIER, 0, 1.98], W, S.olive).lay([-PIER, PIER, 1.98, 5.35], W, S.sheets, iron);
  put(far, flat, 0);
  const door = new Side().picture([D0 + 0.6, D1 - 0.6, SILL, 4.3], W + 0.05, S.wood).box(D0, D1, 0, SILL, W, W + 2.65, S.concrete, 'flrt');
  put(far, door, 0);
  for (let q = 0; q < 4; q++) {
    const side = new Side();
    if (q) side.picture([-PIER, PIER, 6.07, 17.15], W, S.far).picture([-PIER, PIER, 17.68, 21.35], W, S.far).picture([-PIER, PIER, 0, 1.98], W, S.olive).lay([-PIER, PIER, 1.98, 5.35], W, S.sheets, iron);
    for (const [a, b] of [[5.35, 6.07], [17.15, 17.68], [21.35, 22.68]]) side.picture([-PIER, PIER, a, b], W + 0.1, S.iron);
    side.picture([-PIER, PIER, 22.3, 22.68], 0.13 - W, S.iron);
    side.box(PIER, OUT, 0.57, 22.12, PIER, OUT, S.far, 'fblr').box(PIER - 0.06, OUT + 0.06, 0, 0.57, PIER - 0.06, OUT + 0.06, S.cream, 'fblrt').box(PIER - 0.06, OUT + 0.06, 22.12, 22.7, PIER - 0.06, OUT + 0.06, S.cream, 'fblrtu');
    put(far, side, q);
  }
  far.face([[-W, 22.42, -W], [W, 22.42, -W], [W, 22.42, W], [-W, 22.42, W]], [0, 1, 0], bit(S.roof, 4, 4));
  return { name: 'city_brownstone', sheet, near: to, far };
}

// ---------------------------------------------------------------- the midrise

function midrise() {
  const S = common(DARK_BRICK);
  const { sheet } = S;
  // Tall windows in a stone surround (a lit room, a blind, the dark), narrow sashes over them, small lights over the shop.
  const [BW, BH] = [1.37, 2.9];
  const tall = (room) => windowPicture(BW, BH, { paint: CREAM, frame: 0.11, xs: [[0.5, 0.03], [0.87, 0.03]], ys: [[0.68, 0.03], [1.82, 0.045]], room, over: (x, y) => (y > 2.44 ? mul(hex(CREAM), y < 2.46 ? 1.12 : y > 2.86 ? 0.8 : 0.97) : y > 1.84 && y < 2.4 && x > 0.12 && x < 1.25 && Math.abs(x - BW / 2) > 0.02 && (Math.abs(x - 0.5) < 0.016 || Math.abs(x - 0.87) < 0.016) ? behind[room]((x - 0.11) / 1.15, (y - 0.11) / 2.3) : null) });
  S.lit = sheet.patch([544, 346], BW, BH, 88, tall('lit'));
  S.blind = sheet.patch([682, 346], BW, BH, 88, tall('blind'));
  S.dark = sheet.patch([820, 346], BW, BH, 88, tall('dark'));
  S.sash = sheet.patch([544, 620], 0.6, 1.56, 96, windowPicture(0.6, 1.56, { paint: CREAM, frame: 0.045, ys: [[0.86, 0.08]] }));
  S.light = sheet.patch([620, 620], 1.2, 1.02, 96, windowPicture(1.2, 1.02, { paint: OLIVE, frame: 0.045, xs: [[0.41, 0.035], [0.79, 0.035]], ys: [[0.4, 0.035], [0.79, 0.035]] }));
  S.render = sheet.patch([544, 0], 2 * HALF, 3.435, 96, stone(hex(CREAM), 2 * HALF, 3.435, 31, 0.5));
  S.shop = sheet.patch([816, 0], 1.92, 2.44, 88, (x, y) => glassy(x / 1.92, y / 2.44));
  S.green = sheet.patch([816, 232], 2.1, 0.9, 88, stone(hex(GREEN), 2.1, 0.9, 54));
  // The corner's narrow stones, eight courses of them.
  const COURSE = 0.2473;
  S.quoins = sheet.patch([760, 620], 0.42, 8 * COURSE, 80, (x, y) => mul(stone(hex(CREAM), 0.42, 8 * COURSE, 47)(x, y), mod(y, COURSE) < 0.018 ? 0.68 : mod(y, COURSE) > COURSE - 0.02 ? 1.08 : 0.96 + 0.08 * hash(Math.floor(y / COURSE), 3)));

  const [X, D, BACK] = [8, 6.86, 1.19];
  const LOW = 6.87;
  const [FIRST, STEP] = [7.04, 3.43];
  const columns = [-4.572, 0, 4.572];
  const piers = [-6.85, -2.286, 2.286, 6.85];
  const lights = [-4.572, -2.286, 0, 2.286, 4.572];
  const rooms = [['lit', 'lit', 'lit'], ['dark', 'lit', 'lit'], ['lit', 'blind', 'dark']];
  const to = new Piece('Midrise');
  core(to, X - 0.45, D - 0.45, BACK, 28.2, S.far);
  const front = new Side();
  const W = D;

  /** A stone of a lintel: a trapeze `z` out of the wall. */
  const wedge = (c, a, b, y0, y1, z) => {
    const shape = [[c - a, y0], [c + a, y0], [c + b, y1], [c - b, y1]];
    front.flat(shape, W + z, (x, y) => S.cream.uv(x - c + HALF, y - y0));
    shape.forEach(([x, y], i) => {
      const [x2, y2] = shape[(i + 1) % 4];
      front.face([[x, y, W + z], [x2, y2, W + z], [x2, y2, W], [x, y, W]], norm([y2 - y, x - x2, 0]), bit(S.cream, 1, 0.07));
    });
  };
  // Brick with three windows a storey, between four flat piers.
  for (let k = 0; k < 5; k++) {
    const y = FIRST + STEP * k - (k ? 0 : 0.17);
    const end = k === 4 ? 26.2 : FIRST + STEP * (k + 1);
    const big = k < 3;
    const [w0, y0, y1] = big ? [BW / 2, FIRST + STEP * k, FIRST + STEP * k + BH] : [0.3, 17.8 + STEP * (k - 3), 19.36 + STEP * (k - 3)];
    columns.forEach((c, i) => {
      const o = [c - w0 - 2 * HALF, y];
      const [l, r] = [c - 1.76, c + 1.76];
      if (y0 > y) front.lay([l, r, y, y0], W, S.brick, o);
      front.lay([l, c - w0, y0, y1], W, S.brick, o).lay([c + w0, r, y0, y1], W, S.brick, [c + w0, y]).lay([l, r, y1, end], W, S.brick, o);
      const hole = [c - w0, c + w0, y0, y1];
      front.reveal(hole, W - 0.14, W, big ? S.cream : S.brick).picture(hole, W - 0.13, big ? S[rooms[k][i]] : S.sash);
      const top = big ? y1 : y1 + 0.26;
      wedge(c, 0.68, 0.82, top, top + 0.21, 0.07);
      wedge(c, 0.15, 0.2, top - 0.03, top + 0.36, 0.11);
      if (big) front.box(c - w0 - 0.04, c + w0 + 0.04, y0 - 0.06, y0 + 0.02, W - 0.13, W + 0.07, S.cream, 'flrtu');
      else front.box(c - 0.7, c + 0.7, y0 - 0.14, y0 + 0.01, W - 0.13, W + 0.1, S.cream, 'flrtu');
    });
  }
  for (const c of piers) {
    front.lay([c - 0.535, c + 0.535, 7.4, 26.9], W + 0.19, S.brick, [c - 0.535, 6.9]).box(c - 0.535, c + 0.535, 7.4, 26.9, W, W + 0.19, S.far, 'lr');
    front.box(c - 0.6, c + 0.6, LOW, 7.44, W, W + 0.25, S.cream, 'flrt').box(c - 0.6, c + 0.6, 26.87, 27.46, W, W + 0.25, S.cream, 'flru');
  }
  for (const c of columns) front.box(c - 1.76, c + 1.76, 26.11, 27.46, W, W + 0.07, S.cream, 'fu');
  // Over the shop: stone with five small lights, under a cornice on brackets.
  const [L0, L1] = [4.71, 5.73];
  const ends = 7.44;
  front.lay([-ends, ends, 4.1, L0], W, S.render, [-2 * HALF, 3.435]);
  const cut = [-ends, ...lights.flatMap((c) => [c - 0.6, c + 0.6]), ends];
  for (let i = 0; i < cut.length - 1; i += 2) front.lay([cut[i], cut[i + 1], L0, L1 + 0.05], W, S.render, [cut[i], 3.435]);
  for (const c of lights) front.reveal([c - 0.6, c + 0.6, L0, L1], W - 0.14, W, S.cream).picture([c - 0.6, c + 0.6, L0, L1], W - 0.13, S.light);
  const lower = [[W, L1], [W + 0.07, L1], [W + 0.07, 6.42], [W + 0.33, 6.42], [W + 0.33, 6.5], [W + 0.5, 6.62], [W + 0.57, 6.7], [W + 0.57, LOW], [W, LOW]];
  front.band(lower, -8.19, 8.19, S.cream);
  for (const [x, n] of [[-8.19, -1], [8.19, 1]]) for (let i = 0; i + 1 < lower.length; i++) if (lower[i + 1][1] > lower[i][1]) front.face([[x, lower[i][1], W - 0.6], [x, lower[i][1], lower[i][0]], [x, lower[i + 1][1], lower[i + 1][0]], [x, lower[i + 1][1], W - 0.6]], [n, 0, 0], bit(S.cream, 0.6, 0.2));
  const bracket = (side, x, y0, y1, z0, low, high) => {
    const [a, b] = [x - 0.09, x + 0.09];
    const z = z0 - 0.02;
    side.face([[a, y0, z0 + low], [b, y0, z0 + low], [b, y1, z0 + high], [a, y1, z0 + high]], norm([0, low - high, y1 - y0]), bit(S.cream, 0.18, 0.4));
    side.face([[a, y0, z], [b, y0, z], [b, y0, z0 + low], [a, y0, z0 + low]], [0, -1, 0], bit(S.cream, 0.18, 0.05));
    for (const [xx, n] of [[a, -1], [b, 1]]) side.face([[xx, y0, z], [xx, y0, z0 + low], [xx, y1, z0 + high], [xx, y1, z]], [n, 0, 0], bit(S.cream, 0.25, 0.4));
  };
  for (let i = 0; i < 14; i++) bracket(front, (i - 6.5) * 1.143, 5.97, 6.42, W + 0.07, 0.05, 0.24);
  // The shop: six panes in green, an arched way in between them, a sign board over all.
  const panes = [-6.858, -4.572, -2.286, 2.286, 4.572, 6.858];
  const HP = 0.96;
  const [P0, P1, ARCH] = [0.79, 3.23, 0.64];
  const paint = (r) => front.lay(r, W, S.green, [r[0], r[2]]);
  let from = -ends;
  for (const c of panes) {
    const [l, r] = [Math.max(-ends, c - HP), Math.min(ends, c + HP)];
    if (c > 0 && from < 0) {
      paint([from, -ARCH, P0, P1]);
      from = ARCH;
    }
    if (l - from > 1e-6) paint([from, l, P0, P1]);
    const hole = [l, r, P0, P1];
    front.reveal(hole, W - 0.18, W, S.green).picture(hole, W - 0.17, S.shop, [c - 0.96, c + 0.96, P0, P1]).box(l, r, P0 - 0.05, P0 + 0.02, W - 0.17, W + 0.06, S.green, 'ftu');
    from = r;
  }
  if (ends - from > 1e-6) paint([from, ends, P0, P1]);
  for (const [a, b] of [[-ends, -ARCH], [ARCH, ends]]) {
    paint([a, b, 0, P0]);
    front.box(a, b, 0, 0.16, W, W + 0.06, S.green, 'ft');
    for (const c of panes.filter((q) => q > a && q < b)) front.box(Math.max(a, c - HP) + 0.1, Math.min(b, c + HP) - 0.1, 0.26, 0.66, W, W + 0.025, S.green, 'flrtu');
  }
  front.band([[W, 3.35], [W + 0.13, 3.35], [W + 0.13, 3.47], [W + 0.09, 3.5], [W + 0.09, 4.08], [W + 0.14, 4.12], [W + 0.14, 4.17], [W, 4.17]], -ends, ends, S.green);
  paint([-ends, ends, P1, 3.36]);
  {
    const SPRING = 2.56;
    const arc = Array.from({ length: 9 }, (_, i) => [-ARCH * Math.cos((i * Math.PI) / 8), SPRING + ARCH * Math.sin((i * Math.PI) / 8)]);
    for (let i = 0; i < 8; i++) {
      const [[a, ya], [b, yb]] = [arc[i], arc[i + 1]];
      front.flat([[a, ya], [b, yb], [b, P1], [a, P1]], W, (x, y) => S.green.uv(x + 1, y - SPRING));
      // Its wooden frame, standing out of the green and going back to the door.
      const [u, v] = [a / ARCH, (ya - SPRING) / ARCH];
      const [u2, v2] = [b / ARCH, (yb - SPRING) / ARCH];
      const n = norm([-(u + u2), -(v + v2), 0]);
      front.face([[a, ya, W + 0.05], [b, yb, W + 0.05], [b - u2 * 0.06, yb - v2 * 0.06, W + 0.05], [a - u * 0.06, ya - v * 0.06, W + 0.05]], [0, 0, 1], bit(S.wood, 0.3, 0.06));
      front.face([[a - u * 0.06, ya - v * 0.06, W + 0.05], [b - u2 * 0.06, yb - v2 * 0.06, W + 0.05], [b - u2 * 0.06, yb - v2 * 0.06, W - 0.24], [a - u * 0.06, ya - v * 0.06, W - 0.24]], n, bit(S.wood, 0.3, 0.3));
      front.face([[a, ya, W], [b, yb, W], [b, yb, W + 0.05], [a, ya, W + 0.05]], n.map((q) => -q), bit(S.wood, 0.3, 0.05));
    }
    front.glass([-ARCH, ARCH, SPRING, SPRING + ARCH], W - 0.22, S.glass);
    for (const s of [-1, 1]) front.box(...(s < 0 ? [-ARCH, -ARCH + 0.06] : [ARCH - 0.06, ARCH]), 0, SPRING, W, W + 0.05, S.wood, 'flr');
    way(front, [-ARCH, ARCH, 0, SPRING + 0.06], W, 0.24, S, { post: 0.07, side: 0, light: 0, frame: S.wood, leaf: S.wood });
  }
  put(to, front, 0, BACK);

  // The other three sides are blank: stone below, brick above.
  for (const q of [1, 2, 3]) {
    const [half2, deep] = q % 2 ? [D, X] : [X, D];
    const side = new Side().lay([-half2, half2, 1.02, LOW], deep, S.render, [-half2, 0]).lay([-half2, half2, LOW, 27.5], deep, S.brick, [-half2, LOW]);
    // (The street's corner stones stand at one end of each side wall.)
    side.band([[deep + 0.05, 0], [deep + 0.05, 0.98], [deep, 1.02]], -half2, half2, S.cream, deep);
    put(to, side, q, BACK);
  }
  // The street's two corners: a stone pier below, over it brick with stones set in, long and short by turns.
  for (const s of [-1, 1]) {
    const c = new Side();
    /** A pier's piece: `wide` along both walls from the corner, standing `out` before them. */
    const span = (wide, out) => (s < 0 ? [-X - out, wide - X - out] : [X + out - wide, X + out]);
    const block = (wide, out, y0, y1, patch, faces) => c.box(...span(wide, out), y0, y1, W + out - wide, W + out, patch, faces);
    const inner = s < 0 ? 'r' : 'l';
    block(0.73, 0.16, 0, LOW, S.render, 'flrb');
    block(0.79, 0.19, 0, 0.9, S.cream, 'flrbt');
    const top = LOW + 83 * COURSE;
    block(0.7, 0.13, LOW, top, S.far, `${inner}b`).lay([...span(0.7, 0.13), LOW, top], W + 0.13, S.brick, [span(0.7, 0.13)[0], LOW]);
    const x = s * (X + 0.13);
    for (const [y, y2, j] of cuts(LOW, top, STOREY, LOW)) {
      const at = onTile(S.brick, 0, LOW, 0, j);
      c.face([[x, y, W + 0.13], [x, y, W - 0.57], [x, y2, W - 0.57], [x, y2, W + 0.13]], [s, 0, 0], [at(0, y), at(0.7, y), at(0.7, y2), at(0, y2)]);
    }
    block(0.41, 0.16, LOW, top, S.cream, `${inner}b`);
    for (const [y, y2] of cuts(LOW, top, S.quoins.h, LOW)) {
      const [l, r] = span(0.41, 0.16);
      const part = [[0, 0], [0.41, 0], [0.41, y2 - y], [0, y2 - y]].map(([u, v]) => S.quoins.uv(u, v));
      c.face([[l, y, W + 0.16], [r, y, W + 0.16], [r, y2, W + 0.16], [l, y2, W + 0.16]], [0, 0, 1], part);
      const e = s * (X + 0.16);
      c.face([[e, y, W + 0.16], [e, y, W - 0.25], [e, y2, W - 0.25], [e, y2, W + 0.16]], [s, 0, 0], part);
    }
    for (let i = 0; i < 83; i += 2) block(0.7, 0.18, LOW + i * COURSE + (i ? 0.012 : 0), LOW + (i + 1) * COURSE, S.cream, 'flrbu');
    put(to, c, 0, BACK);
  }
  // The great cornice, all round, on its brackets; the roof behind it.
  for (let q = 0; q < 4; q++) {
    const [half2, deep] = q % 2 ? [D, X] : [X, D];
    const side = new Side().band([[0, 27.4], [0.08, 27.44], [0.08, 28.14], [0.36, 28.14], [0.36, 28.2], [0.5, 28.34], [0.57, 28.4], [0.57, 28.58], [-0.11, 28.58], [-0.11, 28.33]].map(([o, y]) => [deep + o, y]), -half2, half2, S.cream, deep);
    const n = q % 2 ? 12 : 14;
    for (let i = 0; i < n; i++) bracket(side, (i - (n - 1) / 2) * 1.143, 27.68, 28.14, deep + 0.08, 0.05, 0.24);
    put(to, side, q, BACK);
  }
  roof(to, X - 0.11, D - 0.11, BACK, 28.35, S.roof);

  // From far off.
  const far = new Piece('Midrise_lod');
  const flat = new Side();
  for (let k = 0; k < 5; k++) {
    const big = k < 3;
    const [w0, y0, y1] = big ? [BW / 2, FIRST + STEP * k, FIRST + STEP * k + BH] : [0.3, 17.8 + STEP * (k - 3), 19.36 + STEP * (k - 3)];
    const floor = k ? FIRST + STEP * k : LOW;
    const [under, over] = [big ? y0 : y0 - 0.15, big ? y1 + 0.21 : y1];
    const end = k === 4 ? 26.11 : FIRST + STEP * (k + 1);
    if (under > floor) flat.picture([-X, X, floor, under], W, S.far);
    const edge = [-X, ...columns.flatMap((c) => [c - w0, c + w0]), X];
    for (let i = 0; i < 7; i++) flat.picture([edge[i], edge[i + 1], under, over], W, i % 2 ? (big ? S[rooms[k][(i - 1) / 2]] : S.sash) : S.far);
    flat.picture([-X, X, over, end], W, S.far);
    if (!big) for (const c of columns) flat.picture([c - 0.75, c + 0.75, y1 + 0.26, y1 + 0.5], W + 0.1, S.cream);
  }
  flat.picture([-X, X, 26.11, 27.44], W, S.cream);
  for (const c of piers) flat.box(c - 0.535, c + 0.535, 7.4, 26.9, W, W + 0.19, S.far, 'flr');
  flat.picture([-X, X, 4.17, L0], W, S.cream);
  const edge = [-X, ...lights.flatMap((c) => [c - 0.6, c + 0.6]), X];
  for (let i = 0; i < 11; i++) flat.picture([edge[i], edge[i + 1], L0, L1], W, i % 2 ? S.light : S.cream);
  flat.box(-8.19, 8.19, L1, LOW, W - 0.6, W + 0.5, S.cream, 'flrtu');
  flat.picture([-ends, ends, 0, P0], W, S.green).picture([-ends, ends, P1, 4.17], W + 0.09, S.green);
  const shop = [-ends, ...panes.flatMap((c) => [Math.max(-ends, c - HP), Math.min(ends, c + HP)]), ends];
  for (let i = 0; i < shop.length - 1; i++) if (shop[i + 1] - shop[i] > 1e-6) flat.picture([shop[i], shop[i + 1], P0, P1], W, i % 2 ? S.shop : S.green);
  flat.picture([-ARCH, ARCH, 0, P1 - 0.2], W + 0.05, S.wood);
  for (const s of [-1, 1]) {
    const span = (wide, out) => (s < 0 ? [-X - out, wide - X - out] : [X + out - wide, X + out]);
    flat.box(...span(0.73, 0.16), 0, LOW, W - 0.57, W + 0.16, S.cream, 'flrb').box(...span(0.56, 0.17), LOW, 27.44, W - 0.39, W + 0.17, S.cream, 'flrb');
  }
  put(far, flat, 0, BACK);
  for (let q = 0; q < 4; q++) {
    const [half2, deep] = q % 2 ? [D, X] : [X, D];
    const side = new Side();
    if (q) side.picture([-half2, half2, 0, LOW], deep, S.cream).picture([-half2, half2, LOW, 27.44], deep, S.far);
    side.band([[0, 27.44], [0.08, 27.44], [0.08, 28], [0.57, 28.36], [0.57, 28.58], [-0.11, 28.58], [-0.11, 28.33]].map(([o, y]) => [deep + o, y]), -half2, half2, S.cream, deep);
    put(far, side, q, BACK);
  }
  roof(far, X - 0.11, D - 0.11, BACK, 28.35, { ...S.roof, w: 32, h: 32, uv: (x, y) => S.roof.uv(x / 8, y / 8) });
  return { name: 'city_midrise', sheet, near: to, far };
}

// ---------------------------------------------------------------- the office block

function highrise() {
  const S = common(DARK_BRICK);
  const { sheet } = S;
  // A storey of an office: three panes wide, a low row and a high one; on the top storey pairs of tall panes.
  const [OW, OH] = [3.6, 2.86];
  const glazed = (room) => windowPicture(OW, OH, { paint: IRON, frame: 0.07, xs: [[1.2, 0.06], [2.4, 0.06]], ys: [[1.14, 0.06]], room });
  S.offices = [
    sheet.patch([544, 0], OW, OH, 61, glazed(office(0, [1, 1, 0.55]))),
    sheet.patch([782, 0], OW, OH, 61, glazed(office(1, [1, 0.8, 1], { door: 0.36, floor: '#8b664c' }))),
    sheet.patch([544, 194], OW, OH, 61, glazed(office(0.8, [0.62, 1, 0.34], { door: 0.5, floor: '#a59d8c' }))),
    sheet.patch([782, 194], OW, OH, 61, glazed(office(0.45, [0.12, 0.3, 0.72], { door: 0.8, askew: 0.05 }))),
  ];
  const [GW, GH] = [2.4, 2.95];
  const high = (room) => windowPicture(GW, 2.6, { paint: IRON, frame: 0.1, xs: [[1.2, 0.06]], room, over: (x, y) => (y > 2.6 ? ironBand(GW, GH)(x, y) : null) });
  S.tops = [sheet.patch([776, 394], GW, GH, 42, high('dark')), sheet.patch([894, 394], GW, GH, 42, high(office(0.85, [1, 0.66], { door: 0.3 })))];
  S.panel = sheet.patch([776, 536], OW, 0.74, 62, (x, y) => mul(ironBand(OW, 0.74)(x, y), Math.abs(y - 0.1) < 0.012 || Math.abs(y - 0.62) < 0.012 ? 0.6 : y > 0.72 ? 1.2 : 1));
  S.sheets = sheet.patch([544, 394], 2 * HALF, 3.37, 80, ironSheets(2 * HALF, 3.37));
  S.olive = sheet.patch([864, 800], 1.2, 0.9, 96, stone(hex(OLIVE), 1.2, 0.9, 43));
  S.shop = sheet.patch([544, 698], 2.2, 0.9, 96, (x, y) => glassy(x / 2.2, 0.55 + y / 2));
  // Which office a bay shows, storey by storey, and which pair of panes stands at the top: no two neighbours alike.
  const seen = [[1, 2, 0, -3, 1], [-2, 3, 1, 1, 0], [0, -1, 2, 1, -2], [1, 0, -3, -2, 1], [3, 1, 1, 0, -1], [-1, 2, 0, -1, 3]];
  const tops = [1, -1, 1, 0, 1, 0, -1, 1, -1, 1];

  const [X, D, BACK] = [12, 9.6, 2.4];
  const [BAND, FIRST, STEP, TOP] = [6, 7.2, 3.6, 28.8];
  const to = new Piece('Office_Block');
  core(to, X - 0.45, D - 0.45, BACK, 33.2, S.far);

  /** Offices on the two sides that show them: brick piers, a storey's window and an iron panel over it in each bay. */
  const offices = (side, half, z) => {
    const bays = Math.round((2 * half) / 4.8);
    const middle = (i) => -half + 4.8 * (i + 0.5);
    const hole = 1.8;
    for (let i = 0; i <= bays; i++) {
      const [l, r] = [Math.max(-half, middle(i - 1) + hole), Math.min(half, middle(i) - hole)];
      side.lay([l, r, FIRST, TOP], z, S.brick, [l, FIRST]);
      if (i) side.face([[l, FIRST, z], [l, FIRST, z - 0.18], [l, TOP, z - 0.18], [l, TOP, z]], [-1, 0, 0], bit(S.far));
      if (i < bays) side.face([[r, FIRST, z - 0.18], [r, FIRST, z], [r, TOP, z], [r, TOP, z - 0.18]], [1, 0, 0], bit(S.far));
    }
    for (let i = 0; i < bays; i++) {
      for (let k = 0; k < 6; k++) {
        const [l, r, y] = [middle(i) - hole, middle(i) + hole, FIRST + STEP * k];
        side.picture([l, r, y, y + OH], z - 0.17, ...turned(S.offices, seen[k][i], [l, r, y, y + OH])).picture([l, r, y + OH, y + STEP], z - 0.06, S.panel);
        side.box(l, r, y + OH, y + STEP, z - 0.17, z - 0.06, S.iron, k < 5 ? 'tu' : 'u');
      }
    }
    for (let i = 0; i < bays * 2; i++) side.picture([-half + 2.4 * i, -half + 2.4 * (i + 1), 29.45, 32.4], z - 0.06, ...turned(S.tops, tops[i], [-half + 2.4 * i, -half + 2.4 * (i + 1), 29.45, 32.4]));
  };
  /** Panes on the ground floor, in pairs, with a light over them. */
  const panes = (side, x0, x1, y0, y1, z, light) => {
    const deep = z - 0.2;
    side.reveal([x0, x1, y0, y1], deep, z, S.iron);
    const n = 4;
    const at = (i) => x0 + ((x1 - x0) * i) / n;
    for (let i = 0; i < 2; i++) side.glass([at(2 * i), at(2 * i + 2), y0, y1], deep + 0.01, S.glass);
    for (let i = 0; i <= n; i++) {
      const w = i === 2 ? 0.07 : 0.035;
      side.box(Math.max(x0, at(i) - w), Math.min(x1, at(i) + w), y0, y1, deep, deep + (i === 2 ? 0.12 : 0.07), S.iron, 'flr');
    }
    side.box(x0, x1, y0, y0 + 0.07, deep, deep + 0.08, S.iron, 'ft');
    if (light) side.box(x0, x1, light, light + 0.09, deep, deep + 0.06, S.iron, 'ftu');
    side.box(x0 - 0.05, x1 + 0.05, y0 - 0.1, y0, z, z + 0.06, S.iron, 'flrtu');
  };

  // The street: iron from corner to corner, two groups of panes, a wooden way in.
  const front = new Side();
  const end = 11.7;
  const groups = [[-9.6, -4.8], [2.4, 7.2]];
  const door = [-2.4, 0];
  const iron = (side, r, z) => side.lay(r, z, S.sheets, [r[0], r[2]]);
  offices(front, X, D);
  let from = -end;
  for (const [l, r] of [groups[0], door, groups[1], [end, end]]) {
    if (l - from > 1e-6) {
      front.lay([from, l, 0.57, 3.94], D, S.sheets, [0, 0.57]).lay([from, l, 3.94, BAND], D, S.sheets, [0, 3.94]);
      front.box(from, l, 0, 0.57, D, D + 0.05, S.olive, 'ftlr');
    }
    from = r;
  }
  for (const [l, r] of groups) {
    panes(front, l, r, 0.6, 4.1, D, 3.52);
    panes(front, l, r, 5.42, BAND, D, 0);
    front.lay([l, r, 4.1, 5.42], D, S.sheets, [0, 3.94]).lay([l, r, 0, 0.6], D, S.olive, [l, 0]);
  }
  {
    const [l, r] = door;
    front.lay([l, r, 3.3, BAND], D, S.sheets, [0, 3.94 - 3.37]);
    way(front, [l + 0.32, r - 0.32, 0, 3.06], D, 0.3, S, { post: 0.05, side: 0.26, light: 0.38, frame: S.wood, leaf: S.wood });
    for (const [a, b] of [[l + 0.04, l + 0.32], [r - 0.32, r - 0.04]]) front.box(a, b, 0, 3.06, D, D + 0.09, S.wood, 'flr').box(a - 0.03, b + 0.03, 0, 0.3, D, D + 0.12, S.wood, 'flrt');
    front.box(l + 0.04, r - 0.04, 3.06, 3.36, D, D + 0.09, S.wood, 'flru').box(l - 0.06, r + 0.06, 3.36, 3.48, D, D + 0.17, S.wood, 'flru').box(l - 0.12, r + 0.12, 3.48, 3.6, D, D + 0.24, S.wood, 'flrtu');
  }
  put(to, front, 0, BACK);

  // The side with offices (-x): brick on the ground, two groups of panes between iron posts.
  const west = new Side();
  offices(west, D, X);
  const [G0, G1] = [2.555, 7.045];
  const inner = 9.3;
  west.lay([-inner, -G1, 0, BAND], X, S.brick, [-inner, 0]).lay([-G0, G0, 0, BAND], X, S.brick, [-2 * HALF, 0]).lay([G1, inner, 0, BAND], X, S.brick, [G1, 0]);
  for (const [l, r] of [[-G1, -G0], [G0, G1]]) {
    panes(west, l, r, 0.6, 3.5, X, 0);
    west.lay([l, r, 3.5, BAND], X, S.sheets, [l, 3.5]).lay([l, r, 0, 0.6], X, S.olive, [l, 0]);
  }
  for (const c of [-7.2, -2.4, 2.4, 7.2]) west.box(c - 0.155, c + 0.155, 0, BAND, X, X + 0.2, S.iron, 'flr').box(c - 0.19, c + 0.19, 0, 1.2, X, X + 0.24, S.iron, 'flrt');
  put(to, west, 3, BACK);
  // The other two are blank.
  for (const q of [1, 2]) {
    const [half, deep] = q % 2 ? [D, X] : [X, D];
    put(to, new Side().lay([-half, half, 0, BAND], deep, S.brick, [-half, 0]).lay([-half, half, FIRST, TOP], deep, S.brick, [-half, FIRST]).lay([-half, half, 29.4, 32.4], deep, S.brick, [-half, 29.4]), q, BACK);
  }
  // Iron round it: over the ground floor, under the top storey, along the top; a post at each corner.
  const bands = [
    [[0, BAND], [0.12, BAND], [0.12, 6.12], [0.06, 6.18], [0.06, 7], [0.12, 7.06], [0.12, FIRST], [0, FIRST]],
    [[0, TOP], [0.12, TOP], [0.12, 28.92], [0.06, 28.97], [0.06, 29.28], [0.12, 29.33], [0.12, 29.45], [-0.06, 29.45]],
    [[-0.06, 32.4], [0.12, 32.4], [0.12, 32.52], [0.06, 32.57], [0.06, 33.4], [0.12, 33.46], [0.12, 33.6], [-0.12, 33.6], [-0.12, 33.34]],
  ];
  for (let q = 0; q < 4; q++) {
    const [half, deep] = q % 2 ? [D, X] : [X, D];
    const side = new Side();
    for (const line of bands) side.band(line.map(([o, y]) => [deep + o, y]), -half, half, S.iron, deep);
    put(to, side, q, BACK);
  }
  const corner = (p, x, z, coarse = false) => {
    p.box(x - 0.3, x + 0.3, 0, 7, z - 0.3, z + 0.3, S.iron, 'flrb');
    if (!coarse) p.box(x - 0.34, x + 0.34, 0, 1.2, z - 0.34, z + 0.34, S.iron, 'flrbt').box(x - 0.33, x + 0.33, 6.86, 6.98, z - 0.33, z + 0.33, S.iron, 'flrbu');
    p.box(x - 0.386, x + 0.386, 6.98, 7.24, z - 0.386, z + 0.386, S.iron, 'flrbtu');
  };
  for (const x of [-X, X]) for (const z of [-D, D]) corner(to, x, z + BACK);
  roof(to, X - 0.12, D - 0.12, BACK, 33.36, S.roof);

  // From far off.
  const far = new Piece('Office_Block_lod');
  for (let q = 0; q < 4; q++) {
    const [half, deep] = q % 2 ? [D, X] : [X, D];
    const side = new Side();
    if (q === 0 || q === 3) {
      const bays = Math.round((2 * half) / 4.8);
      const edge = [-half, ...Array.from({ length: bays }, (_, i) => -half + 4.8 * (i + 0.5)).flatMap((c) => [c - 1.8, c + 1.8]), half];
      for (let i = 0; i < edge.length - 1; i++) {
        const [l, r] = [edge[i], edge[i + 1]];
        if (i % 2 === 0) side.picture([l, r, FIRST, TOP], deep, S.far);
        else for (let k = 0; k < 6; k++) side.picture([l, r, FIRST + STEP * k, FIRST + STEP * k + OH], deep, ...turned(S.offices, seen[k][(i - 1) / 2], [l, r, FIRST + STEP * k, FIRST + STEP * k + OH])).picture([l, r, FIRST + STEP * k + OH, FIRST + STEP * (k + 1)], deep, S.panel);
      }
      for (let i = 0; i < bays * 2; i++) side.picture([-half + 2.4 * i, -half + 2.4 * (i + 1), 29.45, 32.4], deep, ...turned(S.tops, tops[i], [-half + 2.4 * i, -half + 2.4 * (i + 1), 29.45, 32.4]));
    } else side.picture([-half, half, 0, BAND], deep, S.far).picture([-half, half, FIRST, TOP], deep, S.far).picture([-half, half, 29.45, 32.4], deep, S.far);
    if (q === 0) {
      const cut = [-half, ...groups.flat(), half];
      for (let i = 0; i < 5; i++) {
        const r = [cut[i], cut[i + 1]];
        if (i % 2) side.picture([...r, 0.6, 4.1], deep, S.glass).picture([...r, 4.1, 5.42], deep, S.iron).picture([...r, 5.42, BAND], deep, S.shop).picture([...r, 0, 0.6], deep, S.olive);
        else side.picture([...r, 0, 0.6], deep, S.olive).picture([...r, 0.6, BAND], deep, S.iron);
      }
      side.box(door[0], door[1], 0, 3.6, deep, deep + 0.12, S.wood, 'flrt');
    } else if (q === 3) {
      const cut = [-half, -G1, -G0, G0, G1, half];
      for (let i = 0; i < 5; i++) {
        const r = [cut[i], cut[i + 1]];
        if (i % 2) side.picture([...r, 0.6, 3.5], deep, S.glass).picture([...r, 3.5, BAND], deep, S.iron).picture([...r, 0, 0.6], deep, S.olive);
        else side.picture([...r, 0, BAND], deep, S.far);
      }
      for (const c of [-7.2, -2.4, 2.4, 7.2]) side.box(c - 0.17, c + 0.17, 0, BAND, deep, deep + 0.2, S.iron, 'flr');
    }
    for (const [y0, y1] of [[BAND, FIRST], [TOP, 29.45], [32.4, 33.6]]) side.band([[deep, y0], [deep + 0.1, y0], [deep + 0.1, y1], [deep - 0.12, y1], ...(y1 > 33 ? [[deep - 0.12, 33.34]] : [])], -half, half, S.iron, deep);
    put(far, side, q, BACK);
  }
  for (const x of [-X, X]) for (const z of [-D, D]) corner(far, x, z + BACK, true);
  roof(far, X - 0.12, D - 0.12, BACK, 33.36, { ...S.roof, w: 32, h: 32, uv: (x, y) => S.roof.uv(x / 8, y / 8) });
  return { name: 'city_highrise', sheet, near: to, far };
}

/** The buildings, each as a building's name → what draws it. */
export const BUILDINGS = { brownstone, midrise, highrise };

/** A building as a document of its own: the whole of it, and its coarse copy for far away. */
export async function cityBuilding(make, generator) {
  const { name, sheet, near, far } = make();
  far.extras = { lod: 1, distance: FAR };
  return { name, doc: await paintedDocument([near, far], sheet, { scene: name, picture: name, material: 'CityBuilding', generator, quality: 82 }) };
}
