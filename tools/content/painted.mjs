// Drawing in code for the city's own files (city-fronts.mjs, city-buildings.mjs): a painted sheet cut into patches, the
// surfaces on it (brick, stone, plaster, panes), and pieces put together from flat faces. Nothing is downloaded.
import { Document } from '@gltf-transform/core';
import sharp from 'sharp';

/** Half a bay's width and a storey's height, in metres. */
export const HALF = 4 / 3;
export const STOREY = 4;

export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const mul = (a, k) => a.map((v) => v * k);
export const mod = (a, n) => ((a % n) + n) % n;
export const ease = (t) => t * t * (3 - 2 * t);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const hash = (a, b = 0, c = 0) => {
  let n = Math.imul(a + 1013, 374761393) ^ Math.imul(b + 57, 668265263) ^ Math.imul(c + 7, 2147483647);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise 0..1 that repeats after w across and h up, in `nx` by `ny` cells: neighbours and storeys meet without a step. */
export const noise = (x, y, w, h, nx, ny, salt) => {
  const [u, v] = [(x / w) * nx, (y / h) * ny];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const at = (a, b) => hash(mod(i + a, nx), mod(j + b, ny), salt);
  const [f, g] = [ease(u - i), ease(v - j)];
  return (at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - g) + (at(0, 1) * (1 - f) + at(1, 1) * f) * g;
};

/**
 * The painted picture of one file: raw RGB, `size` pixels a side, cut into patches. A patch is `w` by `h` metres at `at`
 * (pixels, its gutter's corner), `d` pixels a metre, painted by a colour for each place on it.
 */
export class Sheet {
  constructor(size = 1024) {
    this.size = size;
    this.pixels = Buffer.alloc(size * size * 3);
    this.taken = [];
  }
  patch(at, w, h, d, paint, gutter = 8) {
    const { size, pixels } = this;
    const [px, py] = [at[0] + gutter, at[1] + gutter];
    const [pw, ph] = [Math.round(w * d), Math.round(h * d)];
    const box = [at[0], at[1], at[0] + pw + 2 * gutter, at[1] + ph + 2 * gutter];
    if (box[2] > size || box[3] > size) throw new Error(`patch off the sheet: ${box}`);
    for (const o of this.taken) if (box[0] < o[2] && o[0] < box[2] && box[1] < o[3] && o[1] < box[3]) throw new Error(`patches overlap: ${box} and ${o}`);
    this.taken.push(box);
    for (let j = box[1]; j < box[3]; j++) for (let i = box[0]; i < box[2]; i++) {
      const c = [0, 0, 0];
      for (const [a, b] of [[0.17, 0.17], [0.5, 0.17], [0.83, 0.17], [0.17, 0.5], [0.5, 0.5], [0.83, 0.5], [0.17, 0.83], [0.5, 0.83], [0.83, 0.83]]) {
        const p = paint((i + a - px) / d, h - (j + b - py) / d);
        for (let k = 0; k < 3; k++) c[k] += p[k] / 9;
      }
      for (let k = 0; k < 3; k++) pixels[(j * size + i) * 3 + k] = Math.round(clamp(c[k], 0, 255));
    }
    /** `uv`: where a place on it (metres from its lower left corner) lies on the sheet. */
    return { w, h, uv: (x, y) => [(px + x * d) / size, (py + (h - y) * d) / size] };
  }
  /** A small patch of one plain colour with a little grain. */
  swatch(at, base, salt) {
    return this.patch(at, 0.5, 0.5, 144, stone(hex(base), 0.5, 0.5, salt));
  }
  async picture(quality) {
    return new Uint8Array(await sharp(this.pixels, { raw: { width: this.size, height: this.size, channels: 3 } }).jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer());
  }
}

// ---------------------------------------------------------------- surfaces

const COURSE = STOREY / 48;
export const BRICK = (2 * HALF) / 12;
/**
 * Bricks in stretching bond, 22 cm by 7 cm with quiet joints: mostly one tone (between `from` and `to`), some `dark`,
 * a few `light`. The patch is a bay wide and a storey high, and goes on from bay to bay.
 */
export const bricksIn = ({ joint, dark, light, from, to }) => (x, y) => {
  const row = Math.floor(y / COURSE);
  const fy = y / COURSE - row;
  const across = x / BRICK + (mod(row, 2) ? 0.5 : 0);
  const i = Math.floor(across);
  const fx = across - i;
  const [r, k] = [mod(row, 48), mod(i, 12)];
  const cloud = noise(x, y, 2 * HALF, STOREY, 4, 6, 11) - 0.5;
  const grain = hash(Math.round(x * 150), Math.round(y * 150), 5) - 0.5;
  if (fy < 0.14 || fx < 0.052) return mul(hex(joint), 1 + 0.1 * cloud + 0.12 * grain);
  const pick = hash(k, r, 1);
  const tone = pick < 0.12 ? hex(dark) : pick > 0.92 ? hex(light) : mix(hex(from), hex(to), hash(k, r, 2));
  // Its upper edge takes the light, its lower edge is in its own shade.
  const edge = fy > 0.9 ? 1.1 : fy < 0.25 ? 0.86 : fx < 0.1 ? 0.95 : 1;
  return mul(tone, edge * (0.98 + 0.14 * cloud + 0.1 * grain + 0.06 * (noise(x, y, 2 * HALF, STOREY, 40, 60, 3) - 0.5)));
};
export const RED = { joint: '#7d7062', dark: '#5f4036', light: '#855844', from: '#6b4639', to: '#774e3f' };
export const stone = (base, w, h, salt, spread = 1) => (x, y) =>
  mul(base, 0.97 + 0.1 * spread * (noise(x, y, w, h, 8, Math.max(1, Math.round(h * 4)), salt) - 0.5) + 0.05 * (noise(x, y, w, h, 40, Math.max(1, Math.round(h * 18)), salt + 1) - 0.5) + 0.05 * (hash(Math.round(x * 140), Math.round(y * 140), salt) - 0.5));
/** Dressed blocks half a metre high, one over the other, for the corner columns. */
export const blocks = (base, w, h, salt) => (x, y) => {
  const row = Math.floor(y / 0.5);
  const fy = y - row * 0.5;
  return mul(stone(base, w, h, salt)(x, y), fy < 0.014 ? 0.7 : fy > 0.485 ? 1.06 : 0.97 + 0.06 * hash(mod(row, 8), 1, salt));
};
/** What a pane shows (0..1 across and up): the sky over what stands across the street on its upper part, a dark room below, one soft slanting light. */
export const pane = (u, v) => {
  const over = 0.5 + 0.07 * Math.sin(u * 5.1 + 0.6) + 0.035 * Math.sin(u * 13.7);
  const sky = ease(clamp((v - over + 0.2) / 0.4));
  const light = Math.exp(-(((u * 0.8 + v * 0.45 - 0.75) / 0.2) ** 2));
  return mix(mix(hex('#1c2227'), hex('#2a3339'), v), mix(hex('#4f5d66'), hex('#73848d'), v), 0.62 * sky + 0.1 * light);
};

// ---------------------------------------------------------------- pieces

/** A face laps this far over its neighbours', whose places are rounded apart; the sides behind it stand back, so none lies in a plane with a frame. */
export const LAP = 0.001;
export const IN = 0.005;

/** How a surface takes its patch: laid flat in metres (bricks go on from bay to bay), or drawn over the whole face. */
export const flat = (patch, ox = HALF, oy = 0) => (a, b) => patch.uv(clamp(a + ox, 0, patch.w), clamp(b - oy, 0, patch.h));

export class Piece {
  constructor(name) {
    Object.assign(this, { name, pos: [], nrm: [], uvs: [], idx: [] });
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
  body(tall, skin, z, front = 0) {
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

export function norm(v) {
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
}

/** `pieces` as nodes of one document, all in one material with `sheet` as its picture. */
export async function paintedDocument(pieces, sheet, { scene: title, picture: name, material: called, generator, quality = 86 }) {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene(title);
  const picture = doc.createTexture(name).setImage(await sheet.picture(quality)).setMimeType('image/jpeg');
  const material = doc.createMaterial(called).setBaseColorTexture(picture).setMetallicFactor(0).setRoughnessFactor(0.85);
  const list = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  for (const p of pieces) {
    const prim = doc.createPrimitive().setMaterial(material).setIndices(list('SCALAR', new Uint16Array(p.idx)));
    prim.setAttribute('POSITION', list('VEC3', new Float32Array(p.pos))).setAttribute('NORMAL', list('VEC3', new Float32Array(p.nrm))).setAttribute('TEXCOORD_0', list('VEC2', new Float32Array(p.uvs)));
    const node = doc.createNode(p.name).setMesh(doc.createMesh(p.name).addPrimitive(prim));
    if (p.extras) node.setExtras(p.extras);
    scene.addChild(node);
  }
  doc.getRoot().getAsset().generator = generator;
  return doc;
}
