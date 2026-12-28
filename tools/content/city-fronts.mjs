// The city's fronts for rooms (docs/CONTENT_PIPELINE.md, "City fronts"): brick, plaster and shop front, modelled and
// painted here in code; nothing is downloaded. tools/content/prepare-packs.mjs writes them to
// packages/client/public/packs/facades_city.glb with the packs' own fronts.
//
// One node a piece, by the names FACADE_SETS asks for (packages/shared/src/map/geometry.ts): a bay is 2.667 m wide, a
// storey 4 m, a band or a cornice 1.333 m tall; its origin at the bottom middle of the street face, facing +Z. Every
// panel is a closed body 31 cm deep (our wall stands 32 cm behind the face), so nobody looks in from beside, below or
// above. All pieces share one painted sheet and one material: a piece is one draw however many bays use it.
import { Document } from '@gltf-transform/core';
import sharp from 'sharp';

const HALF = 4 / 3;
const STOREY = 4;
const BAND = 4 / 3;
/** How far a panel goes back from its face. */
const BACK = -0.31;
/** The pale lines along the top of a brick front: a string course and the coping's stone. False: neither, the coping in the wall's brick (what stands in the way stays as it is). Then write the file again (prepare-packs.mjs). */
const STONE_LINES = true;
/** A face laps this far over its neighbours', whose places are rounded apart; the sides behind it stand back, so none lies in a plane with a frame. */
const LAP = 0.001;
const IN = 0.005;

// ---------------------------------------------------------------- the sheet: one picture, a patch a surface

const SHEET = 1024;
const pixels = Buffer.alloc(SHEET * SHEET * 3);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mul = (a, k) => a.map((v) => v * k);
const mod = (a, n) => ((a % n) + n) % n;
const ease = (t) => t * t * (3 - 2 * t);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const hash = (a, b = 0, c = 0) => {
  let n = Math.imul(a + 1013, 374761393) ^ Math.imul(b + 57, 668265263) ^ Math.imul(c + 7, 2147483647);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise 0..1 that repeats after w across and h up, in `nx` by `ny` cells: neighbours and storeys meet without a step. */
const noise = (x, y, w, h, nx, ny, salt) => {
  const [u, v] = [(x / w) * nx, (y / h) * ny];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const at = (a, b) => hash(mod(i + a, nx), mod(j + b, ny), salt);
  const [f, g] = [ease(u - i), ease(v - j)];
  return (at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - g) + (at(0, 1) * (1 - f) + at(1, 1) * f) * g;
};

/** A patch: `w` by `h` metres at `at` (pixels, its gutter's corner), `d` pixels a metre, painted by a colour for each place on it. */
class Patch {
  static all = [];
  constructor(at, w, h, d, paint, gutter = 8) {
    Object.assign(this, { w, h, d, x: at[0] + gutter, y: at[1] + gutter });
    const [pw, ph] = [Math.round(w * d), Math.round(h * d)];
    const box = [at[0], at[1], at[0] + pw + 2 * gutter, at[1] + ph + 2 * gutter];
    if (box[2] > SHEET || box[3] > SHEET) throw new Error(`patch off the sheet: ${box}`);
    for (const o of Patch.all) if (box[0] < o[2] && o[0] < box[2] && box[1] < o[3] && o[1] < box[3]) throw new Error(`patches overlap: ${box} and ${o}`);
    Patch.all.push(box);
    for (let j = box[1]; j < box[3]; j++) for (let i = box[0]; i < box[2]; i++) {
      const c = [0, 0, 0];
      for (const [a, b] of [[0.17, 0.17], [0.5, 0.17], [0.83, 0.17], [0.17, 0.5], [0.5, 0.5], [0.83, 0.5], [0.17, 0.83], [0.5, 0.83], [0.83, 0.83]]) {
        const p = paint((i + a - this.x) / d, h - (j + b - this.y) / d);
        for (let k = 0; k < 3; k++) c[k] += p[k] / 9;
      }
      for (let k = 0; k < 3; k++) pixels[(j * SHEET + i) * 3 + k] = Math.round(clamp(c[k], 0, 255));
    }
  }
  /** Where a place on it (metres from its lower left corner) lies on the sheet. */
  uv(x, y) {
    return [(this.x + x * this.d) / SHEET, (this.y + (this.h - y) * this.d) / SHEET];
  }
}

const COURSE = STOREY / 48;
const BRICK = (2 * HALF) / 12;
/** Bricks in stretching bond, 22 cm by 7 cm with quiet joints: mostly one red, some darker, a few lighter. */
const brickwork = (x, y) => {
  const row = Math.floor(y / COURSE);
  const fy = y / COURSE - row;
  const across = x / BRICK + (mod(row, 2) ? 0.5 : 0);
  const i = Math.floor(across);
  const fx = across - i;
  const [r, k] = [mod(row, 48), mod(i, 12)];
  const cloud = noise(x, y, 2 * HALF, STOREY, 4, 6, 11) - 0.5;
  const grain = hash(Math.round(x * 150), Math.round(y * 150), 5) - 0.5;
  if (fy < 0.14 || fx < 0.052) return mul(hex('#7d7062'), 1 + 0.1 * cloud + 0.12 * grain);
  const pick = hash(k, r, 1);
  const tone = pick < 0.12 ? hex('#5f4036') : pick > 0.92 ? hex('#855844') : mix(hex('#6b4639'), hex('#774e3f'), hash(k, r, 2));
  // Its upper edge takes the light, its lower edge is in its own shade.
  const edge = fy > 0.9 ? 1.1 : fy < 0.25 ? 0.86 : fx < 0.1 ? 0.95 : 1;
  return mul(tone, edge * (0.98 + 0.14 * cloud + 0.1 * grain + 0.06 * (noise(x, y, 2 * HALF, STOREY, 40, 60, 3) - 0.5)));
};
const stone = (base, w, h, salt, spread = 1) => (x, y) =>
  mul(base, 0.97 + 0.1 * spread * (noise(x, y, w, h, 8, Math.max(1, Math.round(h * 4)), salt) - 0.5) + 0.05 * (noise(x, y, w, h, 40, Math.max(1, Math.round(h * 18)), salt + 1) - 0.5) + 0.05 * (hash(Math.round(x * 140), Math.round(y * 140), salt) - 0.5));
/** Dressed blocks half a metre high, one over the other, for the corner columns. */
const blocks = (base, w, h, salt) => (x, y) => {
  const row = Math.floor(y / 0.5);
  const fy = y - row * 0.5;
  return mul(stone(base, w, h, salt)(x, y), fy < 0.014 ? 0.7 : fy > 0.485 ? 1.06 : 0.97 + 0.06 * hash(mod(row, 8), 1, salt));
};
/** What a pane shows (0..1 across and up): the sky over what stands across the street on its upper part, a dark room below, one soft slanting light. */
const pane = (u, v) => {
  const over = 0.5 + 0.07 * Math.sin(u * 5.1 + 0.6) + 0.035 * Math.sin(u * 13.7);
  const sky = ease(clamp((v - over + 0.2) / 0.4));
  const light = Math.exp(-(((u * 0.8 + v * 0.45 - 0.75) / 0.2) ** 2));
  return mix(mix(hex('#1c2227'), hex('#2a3339'), v), mix(hex('#4f5d66'), hex('#73848d'), v), 0.62 * sky + 0.1 * light);
};

const LIME = hex('#b9ae92');
const RENDER = hex('#beb497');
const P = {
  brick: new Patch([0, 0], 2 * HALF, STOREY, 192, brickwork, 16),
  column: new Patch([544, 0], 0.9, STOREY, 160, blocks(LIME, 0.9, STOREY, 21), 8),
  render: new Patch([704, 0], 2 * HALF, STOREY, 112, stone(RENDER, 2 * HALF, STOREY, 31, 0.3), 10),
  lime: new Patch([0, 800], 2 * HALF, 0.6, 192, stone(LIME, 2 * HALF, 0.6, 41), 8),
  shop: new Patch([704, 468], 2.2, 2.6, 128, (x, y) => pane(x / 2.2, y / 2.6), 8),
  pane: new Patch([544, 800], 1, 2, 96, (x, y) => pane(x, y / 2), 8),
};
const swatch = (n, base, salt) => new Patch([660 + (n % 4) * 88, 826 + Math.floor(n / 4) * 96], 0.5, 0.5, 144, stone(hex(base), 0.5, 0.5, salt), 8);
Object.assign(P, {
  white: swatch(0, '#bdb7a6', 51),
  steel: swatch(1, '#46433f', 52),
  steelLight: swatch(2, '#5a5650', 53),
  green: swatch(3, '#3f5243', 54),
  greenLight: swatch(4, '#4b604e', 55),
  dark: swatch(5, '#1c1e20', 56),
  black: swatch(6, '#2a2825', 57),
  olive: swatch(7, '#a89d81', 58),
});

// ---------------------------------------------------------------- the pieces

/** How a surface takes its patch: laid flat in metres (bricks go on from bay to bay), or drawn over the whole face. */
const flat = (patch, ox = HALF, oy = 0) => (a, b) => patch.uv(clamp(a + ox, 0, patch.w), clamp(b - oy, 0, patch.h));

class Piece {
  static all = [];
  constructor(name) {
    Object.assign(this, { name, pos: [], nrm: [], uvs: [], idx: [] });
    Piece.all.push(this);
  }
  /** One flat face: its corners in order round it (either way), where it looks, and each corner's place on the sheet. */
  face(corners, n, uvs) {
    const [a, b, c] = corners;
    const [u, v] = [b.map((q, i) => q - a[i]), c.map((q, i) => q - a[i])];
    const front = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0;
    const base = this.pos.length / 3;
    const order = corners.map((_, i) => i);
    if (!front) order.reverse();
    for (const i of order) {
      this.pos.push(...corners[i]);
      this.nrm.push(...n);
      this.uvs.push(...uvs[i]);
    }
    for (let i = 1; i + 1 < corners.length; i++) this.idx.push(base, base + i, base + i + 1);
    return this;
  }
  /**
   * A box, its faces named: f(ront), b(ack), l(eft), r(ight), t(op), u(nderside). `skin` is a patch drawn over each face
   * (paint, plain stone), or a function of metres: along the bay or into the depth, and up.
   */
  box(x0, x1, y0, y1, z0, z1, skin, faces = 'flrtu') {
    const lay = (w, h) => (typeof skin === 'function' ? null : [[0, 0], [w, 0], [w, h], [0, h]].map(([a, b]) => skin.uv(Math.min(a, skin.w), Math.min(b, skin.h))));
    const uv = (list, w, h) => (typeof skin === 'function' ? list.map(([a, b]) => skin(a, b)) : lay(w, h));
    const d = z1 - z0;
    const put = {
      f: () => this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], uv([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], x1 - x0, y1 - y0)),
      b: () => this.face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], uv([[x1, y0], [x0, y0], [x0, y1], [x1, y1]], x1 - x0, y1 - y0)),
      l: () => this.face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], uv([[x0 + d, y0], [x0, y0], [x0, y1], [x0 + d, y1]], d, y1 - y0)),
      r: () => this.face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], uv([[x1, y0], [x1 - d, y0], [x1 - d, y1], [x1, y1]], d, y1 - y0)),
      t: () => this.face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], uv([[x0, y1 - d], [x1, y1 - d], [x1, y1], [x0, y1]], x1 - x0, d)),
      u: () => this.face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], uv([[x0, y0 + d], [x1, y0 + d], [x1, y0], [x0, y0]], x1 - x0, d)),
    };
    for (const f of faces) put[f]();
    return this;
  }
  /** A panel's body behind its face: sides, top, underside and back; its top and underside meet the neighbours' and go 5 mm into our wall (a front without a cornice is looked at from above). */
  body(tall, skin, z = BACK, front = 0) {
    return this.box(-HALF + IN, HALF - IN, IN, tall - IN, z, front, skin, 'blr').box(-HALF - LAP, HALF + LAP, IN, tall - IN, z - 0.015, front, skin, 'tu');
  }
  /** The face of a wall, with one opening at the most. Its outer corners are the bay's, so neighbours share them. */
  wall(tall, skin, hole = null, z = 0) {
    const [L, T] = [HALF + LAP, tall + LAP];
    const p = (x, y) => [x, y, z];
    const n = [0, 0, 1];
    const put = (...c) => this.face(c.map(([x, y]) => p(x, y)), n, c.map(([x, y]) => skin(x, y)));
    if (!hole) return put([-L, 0], [L, 0], [L, T], [-L, T]);
    const [x0, x1, y0, y1] = hole;
    put([-L, 0], [L, 0], [x1, y0], [x0, y0]);
    put([L, 0], [L, T], [x1, y1], [x1, y0]);
    put([L, T], [-L, T], [x0, y1], [x1, y1]);
    return put([-L, T], [-L, 0], [x0, y0], [x0, y1]);
  }
  /** The four sides of an opening from the face at z1 back to z0. */
  reveal([x0, x1, y0, y1], z0, z1, skin) {
    const d = z1 - z0;
    const at = (list, w, h) => (typeof skin === 'function' ? list.map(([a, b]) => skin(a, b)) : [[0, 0], [w, 0], [w, h], [0, h]].map(([a, b]) => skin.uv(Math.min(a, skin.w), Math.min(b, skin.h))));
    this.face([[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], [1, 0, 0], at([[x0 - d, y0], [x0, y0], [x0, y1], [x0 - d, y1]], d, y1 - y0));
    this.face([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [-1, 0, 0], at([[x1, y0], [x1 + d, y0], [x1 + d, y1], [x1, y1]], d, y1 - y0));
    this.face([[x0, y1, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1]], [0, -1, 0], at([[x0, y1 + d], [x0, y1], [x1, y1], [x1, y1 + d]], x1 - x0, d));
    return this.face([[x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0]], [0, 1, 0], at([[x0, y0], [x0, y0 - d], [x1, y0 - d], [x1, y0]], x1 - x0, d));
  }
  /** A pane at z: the whole picture of it over `of` (the window it is part of), so the bars don't break the light on it. */
  glass([x0, x1, y0, y1], z, patch, of = [x0, x1, y0, y1]) {
    const at = (x, y) => patch.uv(((x - of[0]) / (of[1] - of[0])) * patch.w, ((y - of[2]) / (of[3] - of[2])) * patch.h);
    return this.face([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [0, 0, 1], [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)]);
  }
  /** A frame round an opening: its face at z1, its inner sides back to the glass at z0. */
  frame([x0, x1, y0, y1], w, z0, z1, skin) {
    const [a, b, c, d] = [x0 + w, x1 - w, y0 + w, y1 - w];
    const s = (x, y) => skin.uv(clamp((x - x0) / 5, 0, skin.w), clamp((y - y0) / 5, 0, skin.h));
    const put = (...q) => this.face(q.map(([x, y]) => [x, y, z1]), [0, 0, 1], q.map(([x, y]) => s(x, y)));
    put([x0, y0], [x1, y0], [b, c], [a, c]);
    put([x1, y0], [x1, y1], [b, d], [b, c]);
    put([x1, y1], [x0, y1], [a, d], [b, d]);
    put([x0, y1], [x0, y0], [a, c], [a, d]);
    return this.reveal([a, b, c, d], z0, z1, skin);
  }
  /** A shape seen from the side, drawn along the bay: `line` goes round it from the lower back (z, y), its ends shut. */
  drawn(line, x0, x1, skin) {
    let along = 0;
    line.forEach(([z, y], i) => {
      const [z2, y2] = line[(i + 1) % line.length];
      const len = Math.hypot(z2 - z, y2 - y);
      // (Out of the shape: it is walked with its inside on the left.)
      const n = [0, (z - z2) / len, (y2 - y) / len];
      const s = (x, a) => skin.uv(clamp(x + HALF, 0, skin.w), clamp(mod(a, skin.h), 0, skin.h));
      const [a, b] = along + len > skin.h ? [0, Math.min(len, skin.h)] : [along, along + len];
      this.face([[x0, y, z], [x1, y, z], [x1, y2, z2], [x0, y2, z2]], n, [s(x0, a), s(x1, a), s(x1, b - 1e-6), s(x0, b - 1e-6)]);
      along = along + len > skin.h ? 0 : along + len;
    });
    // Its two ends, a triangle at a time (an ear is a corner with nothing of the shape inside it).
    const left = line.map((_, i) => i);
    const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const s = ([z, y]) => skin.uv(clamp(z + 0.6, 0, skin.w), clamp(y * 0.4, 0, skin.h));
    while (left.length > 2) {
      const k = left.findIndex((_, i) => {
        const [a, b, c] = [left.at(i - 1), left[i], left[(i + 1) % left.length]].map((j) => line[j]);
        return turn(a, b, c) > 1e-9 && !left.some((j) => ![a, b, c].includes(line[j]) && turn(a, b, line[j]) >= 0 && turn(b, c, line[j]) >= 0 && turn(c, a, line[j]) >= 0);
      });
      if (k < 0) throw new Error(`${this.name}: an outline that crosses itself`);
      const ear = [left.at(k - 1), left[k], left[(k + 1) % left.length]].map((j) => line[j]);
      for (const [x, n] of [[x0, -1], [x1, 1]]) this.face(ear.map(([z, y]) => [x, y, z]), [n, 0, 0], ear.map(s));
      left.splice(k, 1);
    }
    return this;
  }
}

const bricks = flat(P.brick);
const render = flat(P.render);
const DEEP = -0.16;

/** A sash window in its opening: a frame, the upper half a little before the lower one, a bar down the middle. */
function sash(p, [x0, x1, y0, y1], deep, paint, { bars = 1 } = {}) {
  const mid = (y0 + y1) / 2;
  const w = 0.06;
  p.frame([x0, x1, y0, y1], w, deep - 0.05, deep, paint);
  const [a, b, c, d] = [x0 + w, x1 - w, y0 + w, y1 - w];
  const whole = [a, b, c, d];
  p.glass([a, b, c, mid], deep - 0.05, P.pane, whole).glass([a, b, mid, d], deep - 0.03, P.pane, whole);
  p.box(a, b, mid - 0.035, mid + 0.035, deep - 0.05, deep - 0.005, paint, 'ftu');
  for (let i = 1; i <= bars; i++) {
    const x = a + ((b - a) * i) / (bars + 1);
    p.box(x - 0.016, x + 0.016, c, mid - 0.035, deep - 0.05, deep - 0.03, paint, 'flr');
    p.box(x - 0.016, x + 0.016, mid + 0.035, d, deep - 0.03, deep - 0.01, paint, 'flr');
  }
  return p;
}

// Brick.
new Piece('Brick_Plain_3').wall(STOREY, bricks).body(STOREY, bricks);
new Piece('Brick_Plain_1').wall(BAND, bricks).body(BAND, bricks);
// Beside the end of a facade: pieces drawn a third to half a metre wide, with bricks that are right at that width. The
// plate across an end is seen from both sides, the other goes on to a column that stands farther out.
const narrow = (patch, wide, oy = 0) => (x, y) => patch.uv(clamp(((x + HALF) / (2 * HALF)) * wide, 0, patch.w), clamp(y + oy, 0, patch.h));
const plate = (name, skin) => {
  const at = [[-HALF, 0], [HALF, 0], [HALF, BAND], [-HALF, BAND]];
  const p = new Piece(name);
  for (const n of [1, -1]) p.face(at.map(([x, y]) => [x, y, 0]), [0, 0, n], at.map(([x, y]) => skin(x, y)));
};
plate('Brick_End', narrow(P.brick, 2 * BRICK));
new Piece('Brick_Beside').wall(BAND, narrow(P.brick, 2 * BRICK)).body(BAND, narrow(P.brick, 2 * BRICK));
{
  const p = new Piece('Brick_Window_Trim_Single');
  const hole = [-0.52, 0.52, 0.96, 2.96];
  p.wall(STOREY, bricks, hole).body(STOREY, bricks).reveal(hole, DEEP, 0, bricks);
  sash(p, hole, DEEP, P.white);
  // A stone sill (1 cm over the opening's lower edge, so no two faces lie in one plane), and over the opening a flat arch with its keystone.
  p.box(-0.68, 0.68, 0.83, 0.97, DEEP, 0.07, P.lime, 'flrtu');
  const wedge = (a, b, c, d, y0, y1, z) => {
    const s = (x, y) => P.lime.uv(clamp(x + HALF, 0, P.lime.w), clamp(y - y0, 0, P.lime.h));
    p.face([[a, y0, z], [b, y0, z], [d, y1, z], [c, y1, z]], [0, 0, 1], [s(a, y0), s(b, y0), s(d, y1), s(c, y1)]);
    for (const [x, x2, n] of [[a, c, -1], [b, d, 1]]) p.face([[x, y0, 0], [x, y0, z], [x2, y1, z], [x2, y1, 0]], norm([n * (y1 - y0), -(x2 - x) * n, 0]), [s(0, y0), s(z, y0), s(z, y1), s(0, y1)]);
    p.face([[c, y1, z], [d, y1, z], [d, y1, 0], [c, y1, 0]], [0, 1, 0], [s(c, y0), s(d, y0), s(d, y0 + z), s(c, y0 + z)]);
    p.face([[a, y0, 0], [b, y0, 0], [b, y0, z], [a, y0, z]], [0, -1, 0], [s(a, y0), s(b, y0), s(b, y0 + z), s(a, y0 + z)]);
  };
  wedge(-0.6, -0.1, -0.74, -0.14, 2.96, 3.24, 0.045);
  wedge(0.1, 0.6, 0.14, 0.74, 2.96, 3.24, 0.045);
  wedge(-0.1, 0.1, -0.15, 0.15, 2.93, 3.34, 0.07);
}
{
  // Upstairs over a shop: a wide window in a dark frame, plain stone over and under it.
  const p = new Piece('Brick_Window_Square_Single');
  const hole = [-0.74, 0.74, 0.96, 2.72];
  p.wall(STOREY, bricks, hole).body(STOREY, bricks).reveal(hole, DEEP, 0, bricks);
  sash(p, hole, DEEP, P.black, { bars: 1 });
  p.box(-0.88, 0.88, 0.84, 0.97, DEEP, 0.07, P.lime, 'flrtu').box(-0.88, 0.88, 2.72, 2.95, 0, 0.045, P.lime, 'flrtu');
}
{
  // Between the windows of a ground floor: the wall goes on, with a low stone at its foot (as wide as a window with its stones).
  const p = new Piece('Brick_BottomTrim');
  p.wall(STOREY, bricks).body(STOREY, bricks);
  p.box(-0.96, 0.96, 0, 0.32, 0, 0.05, P.lime, 'flrt');
}
{
  // The parapet: a wall 4 cm thick to the roof's side, a string course, a coping of stone that reaches back to our wall.
  const p = new Piece('Cornice_Brick_Center');
  const L = HALF + LAP;
  p.wall(1.067, bricks).box(-L, L, 0, 1.067, -0.04, 0, bricks, 'blru');
  if (STONE_LINES) p.box(-L, L, 0.3, 0.42, 0, 0.05, P.lime, 'flrtu');
  p.box(-L, L, 0.95, 1.067, 0, 0.035, bricks, 'flrtu');
  p.box(-L, L, 1.067, 1.333, -0.533, 0.045, STONE_LINES ? P.lime : bricks, 'fblrtu');
}
function norm(v) {
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
}

// Shop fronts.
/** A shop's ground floor: posts, a low panel, tall panes with a light over them, a sign board and its moulding. */
function shop(name, paint, light, { panel, panes, head = 3.0, post = 0.16 }) {
  const p = new Piece(name);
  const L = HALF + LAP;
  const skin = (x, y) => paint.uv(clamp((x + HALF) / 6, 0, 0.5), clamp(y / 9, 0, 0.5));
  const hole = [-HALF + post, HALF - post, panel, head];
  const deep = -0.2;
  p.wall(STOREY, skin, hole).body(STOREY, paint).reveal(hole, deep, 0, paint);
  // The panes, with bars between them and a rail under the light.
  const [x0, x1] = [hole[0], hole[1]];
  p.frame(hole, 0.05, deep, deep + 0.05, light);
  const [a, b, c, d] = [x0 + 0.05, x1 - 0.05, panel + 0.05, head - 0.05];
  p.glass([a, b, c, d], deep, P.shop);
  for (let i = 1; i < panes; i++) {
    const x = a + ((b - a) * i) / panes;
    p.box(x - 0.03, x + 0.03, c, d, deep, deep + 0.05, light, 'flr');
  }
  p.box(a, b, head - 0.62, head - 0.56, deep, deep + 0.045, light, 'ftu');
  // Under the panes: a sill, and a field in the panel.
  p.box(x0 - 0.05, x1 + 0.05, panel - 0.06, panel + 0.01, deep, 0.05, light, 'flrtu');
  if (panel > 0.5) p.box(x0 + 0.1, x1 - 0.1, 0.16, panel - 0.16, 0, 0.02, light, 'flrtu');
  // The sign board between two mouldings, along the whole row.
  p.box(-L, L, head + 0.12, head + 0.2, 0, 0.06, light, 'flrtu');
  p.box(-L, L, head + 0.2, STOREY - 0.14, 0, 0.03, light, 'flr');
  p.box(-L, L, STOREY - 0.14, STOREY, 0, 0.1, paint, 'flrtu');
  return p;
}
shop('Metal_FullWindow', P.steel, P.steelLight, { panel: 0.3, panes: 2 });
shop('Metal_FirstFloor_Window', P.steel, P.steelLight, { panel: 0.8, panes: 3 });
{
  const skin = (x, y) => P.steel.uv(clamp((x + HALF) / 6, 0, 0.5), clamp(y / 9, 0, 0.5));
  new Piece('Metal_Plain_1').wall(BAND, skin).body(BAND, P.steel);
  plate('Metal_End', skin);
}

// Plaster.
new Piece('Trim_Plain_3').wall(STOREY, render).body(STOREY, render);
new Piece('Trim_Plain_1').wall(BAND, render).body(BAND, render);
plate('Trim_End', narrow(P.render, 0.45));
{
  const p = new Piece('Trim_Window');
  const hole = [-0.6, 0.6, 0.92, 2.8];
  p.wall(STOREY, render, hole).body(STOREY, render).reveal(hole, DEEP, 0, render);
  sash(p, hole, DEEP, P.black, { bars: 1 });
  // A plain surround, a sill on it, a hood over it.
  for (const s of [-1, 1]) p.box(...(s < 0 ? [-0.76, -0.6] : [0.6, 0.76]), 0.92, 2.8, 0, 0.035, P.white, 'flr');
  p.box(-0.76, 0.76, 2.8, 2.98, 0, 0.035, P.white, 'flru');
  p.box(-0.84, 0.84, 2.98, 3.08, 0, 0.09, P.white, 'flrtu');
  p.box(-0.84, 0.84, 0.8, 0.93, DEEP, 0.09, P.white, 'flrtu');
}
{
  const p = new Piece('Trim_FirstFloor_Wall');
  const L = HALF + LAP;
  p.wall(STOREY, render).body(STOREY, render);
  p.box(-L, L, 3.12, 3.2, 0, 0.06, P.greenLight, 'flrtu');
  p.box(-L, L, 3.2, STOREY - 0.14, 0, 0.03, P.greenLight, 'flr');
  p.box(-L, L, STOREY - 0.14, STOREY, 0, 0.1, P.green, 'flrtu');
  p.box(-L, L, 0.5, 0.6, 0, 0.05, P.greenLight, 'flrtu').box(-L, L, 0, 0.5, 0, 0.02, P.green, 'flrt');
  const field = [-0.95, 0.95, 0.85, 2.85];
  p.frame(field, 0.07, 0, 0.03, P.white);
  p.box(field[0], field[1], field[2], field[3], 0, 0.03, P.white, 'lrtu');
}
shop('Trim_FirstFloor_Window_001', P.green, P.greenLight, { panel: 0.6, panes: 2 });

// Cornices of the shop front and the plaster front, seen from the side (z, y), from the lower back round the front.
new Piece('Cornice_Metal_Center').drawn([[-0.06, 0], [0.133, 0], [0.133, 0.11], [0.067, 0.15], [0.067, 1.18], [0.133, 1.22], [0.133, 1.333], [-0.133, 1.333], [-0.133, 0.8], [-0.06, 0.8]], -HALF - LAP, HALF + LAP, P.steel);
{
  const p = new Piece('Cornice_Trim_Center');
  p.drawn([[-0.133, 0], [0.09, 0], [0.09, 0.6], [0.2, 0.64], [0.2, 0.8], [0.42, 0.84], [0.42, 0.97], [0.62, 1.02], [0.667, 1.1], [0.667, 1.331], [-0.133, 1.331]], -HALF - LAP, HALF + LAP, P.lime);
  // Its brackets hang under it.
  for (let i = 0; i < 4; i++) {
    const x = -HALF + ((i + 0.5) * 2 * HALF) / 4;
    p.drawn([[0.08, 0.26], [0.15, 0.3], [0.22, 0.52], [0.38, 0.68], [0.38, 0.85], [0.08, 0.85]], x - 0.09, x + 0.09, P.lime);
  }
}

// Corner columns: square, all four sides alike.
function column(name, r, skin) {
  const p = new Piece(name);
  const round = [[-r, r], [r, r], [r, -r], [-r, -r]];
  round.forEach(([x, z], i) => {
    const [x2, z2] = round[(i + 1) % 4];
    p.face([[x, 0, z], [x2, 0, z2], [x2, STOREY, z2], [x, STOREY, z]], norm([(x + x2) / 2, 0, (z + z2) / 2]), [skin(0, 0), skin(2 * r, 0), skin(2 * r, STOREY), skin(0, STOREY)]);
  });
  for (const [y, n] of [[STOREY, 1], [0, -1]]) p.face(round.map(([x, z]) => [x, y, z]), [0, n, 0], round.map(([x, z]) => skin(x + r, z + r)));
}
column('Trim_Column_Center', 0.448, (x, y) => P.column.uv(clamp(x, 0, 0.9), y));
column('Metal_Column_Center', 0.332, (x, y) => P.steel.uv(clamp(x / 2, 0, 0.5), y / 8));

// ---------------------------------------------------------------- the file

/** The sheet as a picture (raw RGB, SHEET a side), for looking at. */
export const sheet = { pixels, size: SHEET };

/** Every piece as a node of one document, all in one material. */
export async function cityFronts(generator) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('facades');
  const image = await sharp(pixels, { raw: { width: SHEET, height: SHEET, channels: 3 } }).jpeg({ quality: 86, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer();
  const picture = doc.createTexture('city_fronts').setImage(new Uint8Array(image)).setMimeType('image/jpeg');
  const material = doc.createMaterial('CityFronts').setBaseColorTexture(picture).setMetallicFactor(0).setRoughnessFactor(0.85);
  const list = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  for (const p of Piece.all) {
    const prim = doc.createPrimitive().setMaterial(material).setIndices(list('SCALAR', new Uint16Array(p.idx)));
    prim.setAttribute('POSITION', list('VEC3', new Float32Array(p.pos))).setAttribute('NORMAL', list('VEC3', new Float32Array(p.nrm))).setAttribute('TEXCOORD_0', list('VEC2', new Float32Array(p.uvs)));
    scene.addChild(doc.createNode(p.name).setMesh(doc.createMesh(p.name).addPrimitive(prim)));
  }
  doc.getRoot().getAsset().generator = generator;
  return doc;
}
