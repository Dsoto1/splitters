// The shop's fittings, drawn again (KIT-REFRESH, docs/coordination/2026-12-29-kit-refresh.md): shelving, the market stall and the upright freezers. Size,
// solid and how each breaks are the first versions' (they were kit/shop.mjs and kit/cabinet.mjs); goods are kit/goods.mjs. The looks of a piece differ in
// their parts too (`set`). Steel, canvas and goods show no wood grain (`bare`).
//
// Game space, metres; each fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2].

import { norm } from '../env/mesh.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, bare, box, groundShade, hex, mix3, quadN, scale3, standIn, triN } from './geom.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { woodTone } from './crate.mjs';
import { litInside, stock } from './goods.mjs';
import { engrave } from './lettering.mjs';
import { slab } from './roomseats.mjs';
import { along, fill, sheet } from './vessel.mjs';

const lerp = (p, q, t) => p + (q - p) * t;
const PALE = hex('#e6e2d6');
/** Enamel or painted steel: lighter above, darker below, at its sides and towards the floor. */
export const steel = (c, grime = 0.2, k = 1) => (p, n) => scale3(c, k * groundShade(p[1], 0.25, 1 - grime * 0.5) * (n[1] > 0.5 ? 1.06 : n[1] < -0.5 ? 0.6 : Math.abs(n[0]) > 0.5 ? 0.84 : 1));
/** A plate at `z` facing `s` (±z), a flat one facing up at `y`. */
export const face = (m, x0, y0, x1, y1, z, s, c) => quadN(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, s], c);
export const flat = (m, x0, x1, z0, z1, y, c, up = 1) => quadN(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, up, 0], c);

// ---------------------------------------------------------------- shelving

/**
 * Shop shelving on a base; it collides as its spine, its base and each tier of goods (`boxes`). Settings `g`: `sides` (2: stocked both ways from a spine
 * down the middle; 1: a back panel at −z), `spine` (its thickness, m), `base` (height), `tiers` (shelves a side above the base), `reach` [bottom, top] (how
 * far a shelf reaches, as a part of the half depth), `stock` (how tall the goods may stand, as a part of the gap between tiers), `goods` (kit/goods.mjs),
 * `fill` (0–1), `head`: `board` (a sign the length of the shelf) or `arched` (its middle stands up), `word` (on it). `look`: `frame`, `panel`, `shelf`, `header`, `rail`
 * (the strip for prices along each shelf), `grime`.
 */
export function shelfMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const frame = hex(look.frame);
  const panel = hex(look.panel ?? look.frame);
  if (level >= 2) return standIn(size, scale3(frame, 0.9), scale3(panel, 0.8));
  const m = new Mesh();
  const fine = level === 0;
  const two = (g.sides ?? 2) === 2;
  const grime = look.grime ?? 0.2;
  const tiers = Math.max(1, g.tiers ?? 3);
  const { base, spine: sp } = g;
  const X = w / 2;
  const zMid = two ? 0 : -d / 2 + sp / 2;
  const half = two ? d / 2 : d - sp / 2;
  const sidesZ = two ? [-1, 1] : [1];
  const header = look.header ? hex(look.header) : null;
  const headH = header ? 0.16 : 0;
  const gap = (h - headH - base) / (tiers + 1);
  const room = gap * (g.stock ?? 0.7);
  const reachOf = (k) => half * lerp(g.reach?.[0] ?? 0.85, g.reach?.[1] ?? 0.6, tiers > 1 ? (k - 1) / (tiers - 1) : 0);
  // Solid: the spine, the base, each tier's shelf and goods (the same for every variant of a family).
  m.boxes = [[-X, 0, zMid - sp / 2, X, h, zMid + sp / 2], [-X, 0, -d / 2, X, base, d / 2]];
  const up = 0.05;
  const deck = steel(hex(look.shelf ?? look.frame), grime);
  const post = steel(scale3(frame, 0.88), grime);
  const rail = hex(look.rail ?? look.header ?? look.frame);
  bare(m, () => {
    // The base: a deck with a lip over a kick set back in its shadow.
    const kick = fine ? 0.1 : 0;
    const [b0, b1] = [-d / 2, d / 2];
    if (fine) {
      box(m, [-X + 0.02, 0, two ? b0 + 0.05 : b0], [X - 0.02, kick, b1 - 0.05], scale3(frame, 0.22), ['ny', 'py']);
      // (Only the lips' undersides where the base is deep: a face right across under the deck would let a round out there.)
      for (const [z0, z1] of two ? [[b0, b0 + 0.05], [b1 - 0.05, b1]] : [[b0, b1]]) flat(m, -X, X, z0, z1, kick, scale3(frame, 0.2), -1);
    }
    box(m, [-X, kick, b0], [X, base, b1], deck, ['ny']);
    // The spine: a panel between two posts, the sign along its top.
    const panelC = steel(panel, grime, 0.94);
    for (const s of [-1, 1]) face(m, -X + up, base, X - up, h - headH, two || s > 0 ? zMid + s * 0.02 : -d / 2, s, panelC);
    for (const sx of [-1, 1]) box(m, [sx < 0 ? -X : X - up, base, zMid - sp / 2], [sx < 0 ? -X + up : X, header ? h - headH : h, zMid + sp / 2], post, header ? ['ny', 'py'] : ['ny']);
    if (header) {
      const c = steel(header, 0.1);
      if (fine && g.head === 'arched') {
        const line = [[-X, h - headH], [X, h - headH], [X, h - 0.09], [X * 0.55, h - 0.02], [X * 0.2, h], [-X * 0.2, h], [-X * 0.55, h - 0.02], [-X, h - 0.09]];
        for (const s of [-1, 1]) sheet(m, line.map(([x, y]) => [x, y, zMid + s * (sp / 2)]), [0, 0, s], c);
        for (let i = 1; i < line.length; i++) { const [a, b] = [line[i], line[(i + 1) % line.length]]; if (b[1] > h - headH || i === 1) quadN(m, [a[0], a[1], zMid - sp / 2], [b[0], b[1], zMid - sp / 2], [b[0], b[1], zMid + sp / 2], [a[0], a[1], zMid + sp / 2], [a[1] - b[1] ? Math.sign(a[0] + b[0]) : 0, 1, 0], scale3(header, 0.8)); }
      } else box(m, [-X, h - headH, zMid - sp / 2], [X, h, zMid + sp / 2], c);
      // A clean pale line along its foot; a plain word where the look has one.
      if (fine) for (const s of sidesZ) {
        const z = zMid + s * (sp / 2 + 0.004);
        face(m, -X + 0.03, h - headH + 0.018, X - 0.03, h - headH + 0.034, z, s, scale3(PALE, 0.95));
        if (g.word) engrave(g.word, [0, h - headH + 0.052, z], [-s, 0, 0], 0.07, (...q) => quadN(m, ...q, [0, 0, s], PALE));
      }
    }
  });
  for (const s of sidesZ) {
    const shelfAt = (k) => {
      const y = k ? base + gap * k : base;
      const out = zMid + s * (k ? reachOf(k) : half);
      const inner = zMid + s * (sp / 2);
      bare(m, () => {
        if (k) {
          // The shelf: a board, the strip for prices along its front, a bracket under each end.
          const a = zMid + s * 0.02;
          flat(m, -X, X, Math.min(a, out), Math.max(a, out), y, deck);
          flat(m, -X, X, Math.min(a, out), Math.max(a, out), y - 0.03, scale3(frame, 0.42), -1);
          if (!fine) {
            face(m, -X, y - 0.03, X, y, out, s, scale3(rail, 0.9));
            for (const sx of [-1, 1]) quadN(m, [sx * X, y - 0.03, inner], [sx * X, y - 0.03, out], [sx * X, y, out], [sx * X, y, inner], [sx, 0, 0], post);
          } else for (const sx of [-1, 1]) quadN(m, [sx * X, y - 0.1, inner], [sx * X, y - 0.03, out], [sx * X, y, out], [sx * X, y, inner], [sx, 0, 0], post);
        }
        if (fine) {
          const [y0, y1] = k ? [y - 0.034, y + 0.012] : [base - 0.05, base - 0.002];
          face(m, -X, y0, X, y1, out + (k ? 0 : s * 0.003), s, scale3(rail, 1));
          if (k) face(m, -X, y0, X, y1, out - s * 0.002, -s, scale3(rail, 0.6));
          const q = rng(seed * 17 + k * 5 + s);
          for (let i = 0; i < 2; i++) {
            const x = lerp(-X, X, (i + 0.5) / 2) + q.jitter(0.25);
            face(m, x - 0.035, y0 + 0.007, x + 0.035, y1 - 0.007, out + s * 0.006, s, hex(i === 1 && k === 2 ? '#d8b43a' : '#e6e2d6'));
          }
        }
      });
      const lip = fine && k ? 0.012 : 0;
      stock(m, seed * 131 + k * 7 + (s > 0 ? 3 : 0), { x0: -X + (k ? 0.012 : up), x1: X - (k ? 0.012 : up), y, room, zb: inner, zf: out - s * (0.02 + lip), s, kind: g.goods, fill: g.fill ?? 0.9, turn: k + (s > 0 ? 1 : 0) }, level);
      if (k && (s === sidesZ[0] || two)) m.boxes.push([-X, y - 0.03, s > 0 ? inner : out, X, y + room, s > 0 ? out : inner]);
    };
    for (let k = 0; k <= tiers; k++) shelfAt(k);
  }
  const boxes = m.boxes;
  const done = fill(apart(m, layerStep(size, level)), size);
  done.boxes = boxes;
  return done;
}

// ---------------------------------------------------------------- the market stall

const PRODUCE = [['#a8302a', '#b8402c'], ['#d08a26', '#d9a02e'], ['#5f8a3a', '#6f9a44'], ['#c8662a', '#d4772f'], ['#5f3f66', '#6f4a72'], ['#c9b25a', '#d6c06a'], ['#8a9a4a', '#9aa858'], ['#8a5a34', '#9a6a40']];

/**
 * Round things lying in a crate (fruit, rolls): `rows` of tops of radius `R`, every other row set over by half a place, standing on `y(x)`; `tones`: two
 * colours they vary between. Six faces each, whose corners lean the way a ball's do, so each shades round. `fill` (0–1), `high` (a top's height, in R).
 */
export function fruit(m, [x0, z0, x1, z1], y, R, rows, tones, r, { fill: full = 1, high = 0.62 } = {}) {
  const n = Math.max(2, Math.round((z1 - z0) / (R * 2.05)));
  const dz = (z1 - z0 - 2 * R) / (n - 0.5);
  for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) {
    const [cx, cz] = [lerp(x0 + R, x1 - R, rows > 1 ? i / (rows - 1) : 0.5), z0 + R + (j + (i % 2) * 0.5) * dz + r.jitter(0.006)];
    const c = scale3(tones[r.int(0, 1)], r.range(0.9, 1.06));
    const [k0, turn, there] = [r.range(0.9, 1), r.next() * 6.28, r.next()];
    if (there > full) continue;
    const base = y(cx);
    const at = (a, q, up, n, k) => m.vertex([cx + Math.cos(turn + a) * q, base + up, cz + Math.sin(turn + a) * q], n, [0, 0], scale3(c, k));
    // Four corners at its foot, a short ridge on top: from no side does it come to a point.
    const foot = [0.72, 2.42, 3.86, 5.56].map((a) => at(a, R * 1.12, -0.012, norm([Math.cos(turn + a), -0.2, Math.sin(turn + a)]), 0.8));
    const [e, f] = [0, Math.PI].map((a) => at(a, R * 0.42, R * high * k0, norm([Math.cos(turn + a) * 0.45, 1, Math.sin(turn + a) * 0.45]), 1));
    m.tri(e, foot[1], foot[0]);
    m.tri(e, f, foot[1]);
    m.tri(f, foot[2], foot[1]);
    m.tri(f, foot[3], foot[2]);
    m.tri(f, e, foot[3]);
    m.tri(e, foot[0], foot[3]);
  }
}

/** A box with its upright edges and its upper ones cut by `e`, flat shaded; `under`: its lower ones too, and a floor. */
export function eased(m, lo, hi, e, colour, { under = false } = {}) {
  const ring = (y, i) => [[lo[0] + e + i, lo[2] + i], [hi[0] - e - i, lo[2] + i], [hi[0] - i, lo[2] + e + i], [hi[0] - i, hi[2] - e - i], [hi[0] - e - i, hi[2] - i], [lo[0] + e + i, hi[2] - i], [lo[0] + i, hi[2] - e - i], [lo[0] + i, lo[2] + e + i]].map(([x, z]) => [x, y, z]);
  const k = e * 0.7;
  const rows = [...(under ? [ring(lo[1], k), ring(lo[1] + k, 0)] : [ring(lo[1], 0)]), ring(hi[1] - k, 0), ring(hi[1], k)];
  const away = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  for (let q = 0; q + 1 < rows.length; q++) for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    const up = q === rows.length - 2 ? 0.8 : under && q === 0 ? -0.8 : 0;
    quadN(m, rows[q][i], rows[q][j], rows[q + 1][j], rows[q + 1][i], [away[i][0], up, away[i][1]], colour);
  }
  sheet(m, rows[rows.length - 1], [0, 1, 0], colour);
  if (under) sheet(m, rows[0], [0, -1, 0], colour);
}

/**
 * A market stall; it collides as its table, legs, poles and canopy (`boxes`). Settings `g`: `table` [half width, top height, thickness] (it runs the full
 * depth), `leg` (width), `pole` (the two end poles' width), `eaves` (the canopy's lowest edge, m), `stripes` (a side), `hem`: how the canvas ends:
 * `scallops`, `points` or `straight`; `crates` (a side). `look`: `wood`, `canvas`, `stripe` (every other panel), `goods` (0: a bare table), `jitter`, `grime`.
 */
export function stallMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const wood = hex(look.wood);
  const canvas = hex(look.canvas);
  const stripe = look.stripe ? hex(look.stripe) : null;
  const r = rng(seed);
  const m = new Mesh();
  const tone = (c, k) => woodTone(c, r, look, seed + k);
  const [tw, ty, tt] = g.table;
  const { eaves, pole, leg } = g;
  const fine = level === 0;
  // Solid: the table and its legs, the poles, the canopy's hanging edge and its slopes as four steps, each as wide as the slope at its foot (the goods stay
  // drawn only: fruit stops no round).
  const [lx, lz] = [tw - leg * 1.5, Z - leg * 2];
  const [rise, drop] = [h - eaves, 0.16];
  const edge = eaves + drop;
  const span = (s, a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
  m.boxes = [[-tw, ty - tt, -Z, tw, ty, Z]];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const [[x0, x1], [z0, z1]] = [span(sx, lx, lx - leg), span(sz, lz, lz - leg)]; m.boxes.push([x0, 0, z0, x1, ty - tt, z1]); }
  for (const s of [-1, 1]) { const [z0, z1] = span(s, Z, Z - pole); m.boxes.push([-pole / 2, ty, z0, pole / 2, h, z1]); }
  m.boxes.push([-X, eaves, -Z, X, edge, Z]);
  for (let k = 0; k < 4; k++) m.boxes.push([-X * (1 - k / 4), edge + ((rise - drop) * k) / 4, -Z, X * (1 - k / 4), edge + ((rise - drop) * (k + 1)) / 4, Z]);
  // The table: boards along it on legs that taper, rails under them.
  if (fine) {
    const n = 3;
    along(m, [0, 0, 1], () => {
      for (let k = 0; k < n; k++) {
        const [a, b] = [lerp(-tw, tw, k / n) + (k ? 0.003 : 0), lerp(-tw, tw, (k + 1) / n) - (k < n - 1 ? 0.003 : 0)];
        box(m, [a, ty - tt / 2, -Z], [b, ty, Z], tone(wood, 1 + k), ['ny', ...(k ? ['nx'] : []), ...(k < n - 1 ? ['px'] : [])]);
      }
      flat(m, -tw, tw, -Z, Z, ty - tt / 2, scale3(wood, 0.4), -1);
      flat(m, -tw + 0.01, tw - 0.01, -Z + 0.01, Z - 0.01, ty - 0.012, scale3(wood, 0.3));
      for (const s of [-1, 1]) { const [a, b] = span(s, lx - 0.015, lx - 0.04); box(m, [a, ty - tt, -lz], [b, ty - tt / 2, lz], tone(scale3(wood, 0.86), 9), ['py', 'nz', 'pz', s > 0 ? 'nx' : 'px']); }
    });
    along(m, [1, 0, 0], () => { for (const s of [-1, 1]) { const [a, b] = span(s, lz - 0.015, lz - 0.04); box(m, [-lx, ty - tt, a], [lx, ty - tt / 2, b], tone(scale3(wood, 0.86), 10), ['py', 'nx', 'px', s > 0 ? 'nz' : 'pz']); } });
  } else box(m, [-tw, ty - tt, -Z], [tw, ty, Z], tone(wood, 1));
  if (level < 2) along(m, [0, 1, 0], () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const [[x0, x1], [z0, z1]] = [span(sx, lx, lx - leg), span(sz, lz, lz - leg)];
      const t = fine ? 0.012 : 0;
      slab(m, [x0 + t, z0 + t, x1 - t, z1 - t, 0], [x0, z0, x1, z1, ty - tt / 2], tone(scale3(wood, 0.92), 12), ['py']);
    }
    for (const s of [-1, 1]) { const [z0, z1] = span(s, Z - 0.012, Z - pole); box(m, [-pole / 2, ty, z0], [pole / 2, h - 0.03, z1], tone(scale3(wood, 0.85), 13), ['ny', 'py']); }
  });
  // The canopy: canvas over a ridge, hanging a little between ridge and eaves, its panels in two colours; a hem all round.
  const panels = fine || stripe ? Math.max(2, g.stripes ?? 6) : 1;
  const sag = fine && level === 0 ? 0.035 : 0;
  const colourOf = (k) => (stripe && k % 2 ? stripe : canvas);
  const lines = sag ? [[0, h], [X * 0.52, lerp(h, edge, 0.52) - sag], [X, edge]] : [[0, h], [X, edge]];
  const hem = g.hem ?? 'scallops';
  /** One hanging piece from `a` to `b` (points on the eaves), facing `n`: its lower edge as `hem` has it. */
  const hang = (a, b, n, c) => {
    const at = (t, y) => [lerp(a[0], b[0], t), y, lerp(a[2], b[2], t)];
    const line = hem === 'points' ? [at(1, eaves + 0.07), at(0.5, eaves), at(0, eaves + 0.07)] : hem === 'straight' ? [at(1, eaves), at(0, eaves)] : [at(1, eaves + 0.06), at(0.74, eaves), at(0.26, eaves), at(0, eaves + 0.06)];
    sheet(m, [at(0, edge), at(1, edge), ...line], n, (p) => scale3(c, lerp(0.74, 0.92, (p[1] - eaves) / drop)));
  };
  bare(m, () => {
    for (const s of [-1, 1]) {
      for (let k = 0; k < panels; k++) {
        const [za, zb] = [lerp(-Z, Z, k / panels), lerp(-Z, Z, (k + 1) / panels)];
        const c = colourOf(k);
        for (let i = 0; i + 1 < lines.length; i++) {
          const [[xa, ya], [xb, yb]] = [lines[i], lines[i + 1]];
          quadN(m, [s * xa, ya, za], [s * xa, ya, zb], [s * xb, yb, zb], [s * xb, yb, za], [s * 0.5, 1, 0], (p) => scale3(c, 0.84 + 0.18 * ((p[1] - eaves) / rise)));
        }
        if (level < 2) fine ? hang([s * X, 0, za], [s * X, 0, zb], [s, 0, 0], c) : quadN(m, [s * X, eaves, za], [s * X, eaves, zb], [s * X, edge, zb], [s * X, edge, za], [s, 0, 0], scale3(c, 0.8));
      }
      // The gable, and under it a hem of its own.
      const z = s * Z;
      const gable = (p) => scale3(canvas, 0.68 + 0.14 * ((p[1] - eaves) / rise));
      const [top, ...rest] = lines;
      triN(m, [0, top[1], z], [rest[0][0], rest[0][1], z], [-rest[0][0], rest[0][1], z], [0, 0, s], gable);
      if (rest.length > 1) quadN(m, [-rest[1][0], rest[1][1], z], [rest[1][0], rest[1][1], z], [rest[0][0], rest[0][1], z], [-rest[0][0], rest[0][1], z], [0, 0, s], gable);
      if (fine) {
        const n = 3;
        for (let k = 0; k < n; k++) hang([lerp(-X, X, k / n), 0, z], [lerp(-X, X, (k + 1) / n), 0, z], [0, 0, s], stripe && k % 2 === 0 ? stripe : canvas);
      }
      // From below: the canvas's shaded side.
      if (level < 2) {
        const o = 0.01;
        for (let i = 0; i + 1 < lines.length; i++) {
          const [[xa, ya], [xb, yb]] = [lines[i], lines[i + 1]];
          quadN(m, [s * xa, ya - o, -Z], [s * xa, ya - o, Z], [s * xb, yb - o, Z], [s * xb, yb - o, -Z], [-s * 0.5, -1, 0], scale3(stripe ? mix3(canvas, stripe, 0.35) : canvas, 0.5));
        }
        if (fine) {
          quadN(m, [s * (X - o), edge, -Z], [s * (X - o), edge, Z], [s * (X - o), eaves + 0.05, Z], [s * (X - o), eaves + 0.05, -Z], [-s, 0, 0], scale3(canvas, 0.45));
          quadN(m, [-X, edge, z - s * o], [X, edge, z - s * o], [X, eaves + 0.05, z - s * o], [-X, eaves + 0.05, z - s * o], [0, 0, -s], scale3(canvas, 0.45));
          triN(m, [-X, edge, z - s * o], [X, edge, z - s * o], [0, h - 0.02, z - s * o], [0, 0, -s], scale3(canvas, 0.5));
        }
      }
    }
  });
  // On the table: crates of fruit in two rows, each tipped towards its buyer, a price on a card in some.
  const n = Math.round((look.goods ?? 0.7) > 0 ? (g.crates ?? 2) : 0);
  if (n && level === 1) {
    // From afar: a block in the colour of what lies in each crate.
    const at = rng(seed * 7 + 1).int(0, PRODUCE.length - 1);
    for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
      const kind = PRODUCE[(at + k * 3 + (s > 0 ? 1 : 0) * (n + 1)) % PRODUCE.length];
      const [x0, x1] = span(s, 0.08, tw - 0.07);
      box(m, [x0, ty, lerp(-Z + 0.16, Z - 0.16, k / n) + 0.02], [x1, ty + 0.16, lerp(-Z + 0.16, Z - 0.16, (k + 1) / n) - 0.02], (p, q) => (q[1] > 0.5 ? scale3(hex(kind[0]), 0.8) : scale3(wood, 0.95)), ['ny']);
    }
  }
  if (n && fine) {
    const q = rng(seed * 7 + 1);
    const [z0, z1] = [-Z + 0.16, Z - 0.16];
    const at = q.int(0, PRODUCE.length - 1);
    for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
      const [a, b] = [lerp(z0, z1, k / n) + 0.02, lerp(z0, z1, (k + 1) / n) - 0.02];
      const [xi, xo] = [s * 0.08, s * (tw - 0.07)];
      const c = tone(scale3(mix3(wood, hex('#c9a26a'), 0.5), 0.95), 30 + k);
      const [yi, yo] = [ty + 0.2, ty + 0.11];
      const up = (x) => lerp(yi, yo, (x - xi) / (xo - xi));
      along(m, [0, 0, 1], () => {
        quadN(m, [xo, ty, a], [xo, ty, b], [xo, yo, b], [xo, yo, a], [s, 0, 0], c);
        quadN(m, [xi, ty + 0.06, a], [xi, ty + 0.06, b], [xi, yi, b], [xi, yi, a], [-s, 0, 0], c);
      });
      along(m, [1, 0, 0], () => { for (const [z, e] of [[a, -1], [b, 1]]) quadN(m, [xi, ty, z], [xo, ty, z], [xo, yo, z], [xi, yi, z], [0, 0, e], c); });
      const kind = PRODUCE[(at + k * 3 + (s > 0 ? 1 : 0) * (n + 1)) % PRODUCE.length];
      bare(m, () => {
        quadN(m, [xi, yi - 0.02, a], [xo, yo - 0.02, a], [xo, yo - 0.02, b], [xi, yi - 0.02, b], [0, 1, 0], scale3(hex(kind[0]), 0.3));
        const big = (at + k + (s > 0 ? 1 : 0)) % 3 === 0;
        const [x0, x1] = [Math.min(xi, xo) + 0.01, Math.max(xi, xo) - 0.01];
        fruit(m, [x0, a + 0.01, x1, b - 0.01], (x) => up(x) - 0.03, big ? 0.155 : 0.135, big ? 2 : 3, kind.map(hex), q);
      });
    }
  }
  const boxes = m.boxes;
  const done = level < 2 ? fill(apart(m, layerStep(size, level)), size) : m;
  done.boxes = boxes;
  return done;
}

// ---------------------------------------------------------------- upright freezers

/**
 * A bank of upright shop freezers; it collides as its box. An enamelled case on a dark kick with a grille, a sign that leans out over a row of framed glass
 * doors (the glass itself isn't drawn), lit shelves of goods behind them. Its front is +z; the handles' faces are the box's front. Settings `g`: `doors`,
 * `shelves`, `foot` (the kick's height, m), `header` (the sign's height), `proud` (how far doors and handles stand out of the case), `depth` (the
 * cavity's), `goods` (kit/goods.mjs), `gaps` (0–1: how much is sold out), `word` (on the sign). `look`: `paint`, `trim` (the door frames), `handle`,
 * `header`, `inside`, `dark`, `grime`. Nothing glows: the light inside is paint.
 */
export function freezerMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const paint = hex(look.paint);
  const inside = hex(look.inside ?? '#b9c6cc');
  if (level >= 2) return standIn(size, paint, scale3(mix3(paint, inside, 0.35), 0.85));
  const m = new Mesh();
  const fine = level === 0;
  const grime = look.grime ?? 0.2;
  const enamel = steel(paint, grime);
  const dark = hex(look.dark ?? '#1e2022');
  const trim = hex(look.trim ?? '#3c3d40');
  const handleC = hex(look.handle ?? '#a8adb0');
  const headC = hex(look.header ?? look.paint);
  const foot = g.foot ?? 0.1;
  const head = g.header ?? 0.24;
  const doors = Math.max(2, g.doors ?? 4);
  const shelves = Math.max(1, g.shelves ?? 3);
  const zb = Z - (g.proud ?? 0.05);
  const zd = zb + (g.proud ?? 0.05) * 0.5;
  const [ya, yt] = [foot + 0.06, h - head];
  const zc = zb - (g.depth ?? 0.42);
  const xi = X - 0.04;
  const lit = (k = 1) => litInside(inside, ya, yt, k);
  const levels = Array.from({ length: shelves + 1 }, (_, k) => [lerp(ya, yt, k / (shelves + 1)), lerp(ya, yt, (k + 1) / (shelves + 1)) - (k < shelves ? 0.02 : 0.03)]);
  // The kick, set back, a grille in it; the case, open in front near by.
  box(m, [-X, 0, -Z], [X, foot, zb - 0.04], scale3(dark, 0.9), ['ny', 'py']);
  box(m, [-X, foot, -Z], [X, h, zb], enamel, fine ? ['pz'] : ['ny']);
  if (fine) {
    for (let i = 0; i < 2; i++) face(m, -X + 0.12, foot * (0.3 + i * 0.32), X - 0.12, foot * (0.42 + i * 0.32), zb - 0.037, 1, scale3(mix3(dark, handleC, 0.35), 0.8));
    face(m, -X, foot, X, ya, zb, 1, enamel);
    for (const s of [-1, 1]) face(m, ...(s < 0 ? [-X, ya, -xi, yt] : [xi, ya, X, yt]), zb, 1, enamel);
    face(m, -xi, ya, xi, yt, zc, 1, lit());
    flat(m, -xi, xi, zc, zb, ya, lit(0.9));
    flat(m, -xi, xi, zc, zb, yt, lit(1.15), -1);
    for (const s of [-1, 1]) quadN(m, [s * xi, ya, zc], [s * xi, ya, zb], [s * xi, yt, zb], [s * xi, yt, zc], [-s, 0, 0], lit(0.85));
    for (let k = 1; k <= shelves; k++) {
      const y = levels[k][0];
      flat(m, -xi, xi, zc, zb - 0.02, y, lit(0.95));
      flat(m, -xi, xi, zc, zb - 0.02, y - 0.02, lit(0.45), -1);
      face(m, -xi, y - 0.032, xi, y + 0.006, zb - 0.02, 1, scale3(hex('#e6e2d6'), 0.95));
    }
    // The sign: a coloured face that leans out from the case to the doors' plane, a pale line along its foot, a plain word.
    const [y0, y1, z0, z1] = [yt + 0.045, h - 0.03, zb + 0.004, Z - 0.012];
    const sign = (x, t, o = 0) => [x, lerp(y0, y1, t), lerp(z0, z1, t) + o];
    const [xa, xb] = [-X, X];
    const n = norm([0, z0 - z1, y1 - y0]);
    quadN(m, sign(xa, 0), sign(xb, 0), sign(xb, 1), sign(xa, 1), n, (p) => scale3(headC, lerp(0.85, 1.08, (p[1] - y0) / (y1 - y0))));
    quadN(m, sign(xa, 1), sign(xb, 1), [xb, y1, zb], [xa, y1, zb], [0, 1, 0], scale3(headC, 0.7));
    for (const x of [xa, xb]) triN(m, sign(x, 0), sign(x, 1), [x, y1, zb], [Math.sign(x), 0, 0], scale3(headC, 0.6));
    face(m, -X, h - 0.03, X, h, zb, 1, enamel);
    face(m, -X, yt, X, y0, zb, 1, enamel);
    quadN(m, sign(xa, 0.06, 0.003), sign(xb, 0.06, 0.003), sign(xb, 0.16, 0.003), sign(xa, 0.16, 0.003), n, scale3(hex('#e6e2d6'), 1));
    if (g.word) {
      const th = 0.085;
      const base = lerp(y0, y1, 0.36);
      engrave(g.word, [0, base, 0], [-1, 0, 0], th, (...q) => quadN(m, ...q.map(([x, y]) => [x, y, lerp(z0, z1, (y - y0) / (y1 - y0)) + 0.004]), n, scale3(hex('#e6e2d6'), 1)));
    }
  } else face(m, -X + 0.02, yt + 0.045, X - 0.02, h - 0.03, zb + 0.004, 1, headC);
  // The doors: a frame each with its edges eased, a bar on two posts where it opens; the goods seen through it.
  const fw = 0.05;
  const [y0, y1] = [foot + 0.02, yt + 0.03];
  for (let i = 0; i < doors; i++) {
    const xa = lerp(-X + 0.01, X - 0.01, i / doors) + 0.003;
    const xb = lerp(-X + 0.01, X - 0.01, (i + 1) / doors) - 0.003;
    const hx = i % 2 === 0 ? xb - fw / 2 : xa + fw / 2;
    const ym = lerp(y0, y1, 0.5);
    if (!fine) {
      const frame = (p, n) => scale3(trim, n[2] > 0.5 ? 1 : 0.7);
      box(m, [xa, y0, zb], [xb, y1, zd], frame, ['nz', 'ny', 'py']);
      face(m, xa + fw, y0 + fw, xb - fw, y1 - fw, zd + 0.002, 1, lit(0.8));
      levels.forEach(([lo, hi], k) => {
        const q = new Mesh();
        stock(q, seed * 131 + i * 53 + k * 7, { x0: xa, x1: xb, y: lo, room: hi - lo, zb: zc, zf: zb, kind: g.goods, turn: k }, 1);
        const c = [0, 1, 2].map((a) => { let s = 0; for (let v = a; v < q.C.length; v += 3) s += q.C[v]; return (s * 3) / q.C.length; });
        face(m, xa + fw + 0.01, Math.max(lo, y0 + fw), xb - fw - 0.01, lerp(lo, hi, 0.7), zd + 0.004, 1, scale3(c, 1.1));
      });
      face(m, hx - 0.013, ym - 0.3, hx + 0.013, ym + 0.3, Z, 1, handleC);
      continue;
    }
    const ring = (i0, z) => [[xa + i0, y0 + i0, z], [xb - i0, y0 + i0, z], [xb - i0, y1 - i0, z], [xa + i0, y1 - i0, z]];
    const [a, b, c, e] = [ring(0, zb), ring(0.006, zd), ring(fw, zd), ring(fw + 0.004, zb - 0.004)];
    const away = [[0, -1, 0], [1, 0, 0], [0, 1, 0], [-1, 0, 0]];
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      quadN(m, a[k], a[j], b[j], b[k], away[k], scale3(trim, k === 2 ? 1.5 : 0.75));
      quadN(m, b[k], b[j], c[j], c[k], [0, 0, 1], scale3(trim, 1.1));
      quadN(m, c[k], c[j], e[j], e[k], away[k].map((v) => -v), scale3(k === 0 ? handleC : trim, k === 0 ? 0.7 : 0.45));
    }
    box(m, [hx - 0.012, ym - 0.32, Z - 0.014], [hx + 0.012, ym + 0.32, Z], (p, n) => scale3(handleC, n[2] > 0.5 ? 1.05 : 0.6), ['nz']);
    for (const y of [ym - 0.27, ym + 0.25]) box(m, [hx - 0.008, y, zd], [hx + 0.008, y + 0.02, Z - 0.014], scale3(handleC, 0.5), ['nz', 'pz']);
    levels.forEach(([lo, hi], k) => stock(m, seed * 131 + i * 53 + k * 7, { x0: xa + fw + 0.002, x1: xb - fw - 0.002, y: lo, room: (hi - lo) * 0.92, zb: zc + 0.01, zf: zb - 0.045, kind: g.goods, fill: 1 - (g.gaps ?? 0.06), turn: k, most: 3 }));
  }
  return fill(apart(m, layerStep(size, level)), size);
}
