// Beds (kit-prop family `bed`; docs/PROCEDURAL_ENVIRONMENT.md §11 Phase 6 part 6): a double bed (a frame on short
// legs, a headboard, a mattress, pillows leaning on the headboard, a blanket turned back) and a bunk bed (two bunks
// between four broad posts, a head and a foot board each, a rail along one side, a ladder at the foot). Each fills its
// bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2]; the head is at −z.
//
// Both collide as finer boxes, as the pieces they replace did (a generator's `boxes`: tools/content/kitprops.mjs).
// The double bed: its deck, floor to mattress, and the headboard with the pillows against it. The bunk bed: the four
// posts, each bunk's slab, its head (the board and the pillow) and its foot rail, and the rail along the −x side of
// each; rounds pass under the lower bunk, between the bunks and between the ladder's rungs.
//
// Level 1 keeps the outline (frame, mattress and blanket as blocks); level 2 is the deck and the headboard, or the
// posts and the two slabs.

import { rng } from '../env/rng.mjs';
import { Mesh, box, groundShade, hex, pad, quadN, scale3, triN } from './geom.mjs';
import { woodTone } from './crate.mjs';
import { face, stencil, stencilWidth } from './wear.mjs';

/** Bedding: lighter on top, darker at the sides. */
const linen = (c, k = 1) => (p, n) => scale3(c, k * (n[1] > 0.5 ? 1.08 : Math.abs(n[0]) > 0.5 ? 0.86 : 0.92) * groundShade(p[1], 0.2, 0.9));

/**
 * A pillow leaning on the headboard: `x0`–`x1` wide, standing on `y0` up to `y1`, its back at `zb`, `bt` thick at its
 * foot and `tt` at its top. Its front, top and two sides.
 */
function leaning(m, x0, x1, y0, y1, zb, bt, tt, colour) {
  const a = [x0, y0, zb + bt];
  const b = [x1, y0, zb + bt];
  const c = [x1, y1, zb + tt];
  const e = [x0, y1, zb + tt];
  quadN(m, a, b, c, e, [0, 0.2, 1], colour);
  quadN(m, e, c, [x1, y1, zb], [x0, y1, zb], [0, 1, 0], colour);
  quadN(m, a, e, [x0, y1, zb], [x0, y0, zb], [-1, 0, 0], colour);
  quadN(m, b, c, [x1, y1, zb], [x1, y0, zb], [1, 0, 0], colour);
}

/**
 * A bed. Settings `g`: `style` ('double' or 'bunk') and that style's own (below). `look`: `wood`, `sheet` (hex: the
 * mattress and pillows), `blanket` (hex; none: a bare mattress), `blanket2` (hex: the upper bunk's, default the
 * same), `fold` (hex: the blanket's turned-back edge, default the sheet), `head` (hex: an upholstered headboard
 * panel), `runner` (hex: a runner across the double bed's blanket), `jitter`, `grime`.
 */
export function bedMesh(seed, size, g, look, level) {
  if (g.style === 'bunk' && g.chest) return halfTurn(bunkChestMesh(seed, size, g, look, level));
  return g.style === 'bunk' ? bunkMesh(seed, size, g, look, level) : doubleMesh(seed, size, g, look, level);
}

/** A mesh turned half round about y (x and z negated, collision boxes too): the same shape from the other end. */
function halfTurn(m) {
  for (let i = 0; i < m.P.length; i += 3) {
    m.P[i] = -m.P[i];
    m.P[i + 2] = -m.P[i + 2];
    m.N[i] = -m.N[i];
    m.N[i + 2] = -m.N[i + 2];
  }
  if (m.boxes) m.boxes = m.boxes.map((b) => [-b[3], b[1], -b[5], -b[0], b[4], -b[2]]);
  return m;
}

/**
 * A bunk bed with a footlocker at its foot (St. Jasper's dorm rooms, owner 2026-11-21: "one black chest with grey edging at
 * the foot of each bunk"; folded into the bunk so a room gains no prop). `chest`: [width, height, depth] of the trunk,
 * `chestGap` (m between the bunk's foot and the trunk). The bunk is the plain bunk (`size` less the trunk and the gap
 * along z) at the −z end; the trunk stands on the floor centred on x at +z, its back to the ladder. `look.chest`,
 * `look.edge`, `look.latch`: the trunk's body, its edging along the lid seam and corners, its three latches. Collides as
 * the bunk's boxes and the trunk's. Built so, then turned half round (`halfTurn`, asset version 2; owner 2026-11-25):
 * the prop's +z end is the bunk's head, the end that goes snug into a room's corner, and the footlocker stands at its
 * −z (open) end, the ladder on the bunk's −x side.
 */
function bunkChestMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [cw, ch, cd] = g.chest;
  const gap = g.chestGap ?? 0.04;
  const db = d - cd - gap - 0.018;
  const dz = -(d - db) / 2;
  const bunk = bunkMesh(seed, [w, h, db], g, look, level);
  const m = new Mesh();
  const o = m.vertexCount;
  for (let i = 0; i < bunk.P.length; i += 3) m.P.push(bunk.P[i], bunk.P[i + 1], bunk.P[i + 2] + dz);
  m.N.push(...bunk.N);
  m.UV.push(...bunk.UV);
  m.C.push(...bunk.C);
  m.W.push(...bunk.W);
  for (const i of bunk.I) m.I.push(i + o);
  // (The edging and latches stand 18 mm proud of the trunk's front: it is that far inside the prop's bounds.)
  const z1 = d / 2 - 0.018;
  const z0 = z1 - cd;
  const X = cw / 2;
  const body = hex(look.chest ?? '#1c1d20');
  const edge = hex(look.edge ?? '#8d9096');
  const latch = hex(look.latch ?? '#c9ccd1');
  if (bunk.boxes) m.boxes = [...bunk.boxes.map((b) => [b[0], b[1], b[2] + dz, b[3], b[4], b[5] + dz]), [-X, 0, z0, X, ch, z1]];
  // The trunk: its body, the lid a little proud over the seam.
  const seam = ch * 0.72;
  box(m, [-X, 0, z0], [X, seam, z1], (p, n) => scale3(body, n[1] > 0.5 ? 1.1 : 0.9 + 0.1 * groundShade(p[1], 0.15, 0.8)), ['ny']);
  box(m, [-X, seam, z0], [X, ch, z1], scale3(body, 1.08), ['ny']);
  if (level >= 2) return m;
  // Edging: a band round the lid seam, the four upright corners and round the lid's top edge.
  const e = 0.022;
  const p = 0.006;
  box(m, [-X - p, seam - e / 2, z0 - p], [X + p, seam + e / 2, z1 + p], edge, ['ny', 'py']);
  if (level === 0) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x0 = sx < 0 ? -X - p : X - e;
      const zz0 = sz < 0 ? z0 - p : z1 - e;
      box(m, [x0, 0, zz0], [x0 + e + p, ch + p, zz0 + e + p], edge, ['ny']);
    }
    box(m, [-X - p, ch - e, z0 - p], [X + p, ch + p, z0 + e], edge, ['ny']);
    box(m, [-X - p, ch - e, z1 - e], [X + p, ch + p, z1 + p], edge, ['ny']);
    // Three latches on the front (+z): a plate over the seam each.
    for (const k of [-0.6, 0, 0.6]) box(m, [k * X - 0.035, seam - 0.06, z1 + p], [k * X + 0.035, seam + 0.035, z1 + p + 0.012], latch, ['nz']);
    if (g.kept) keptThings(m, { X, ch, z0, z1, seam, p });
  }
  return m;
}

/**
 * What a cadet keeps at the bunk's foot (`g.kept`; level 0 only): the company stencilled on the trunk's front, a dress cap on its
 * lid, a pair of polished boots beside it. All inside the bunk's own footprint; nothing of it collides.
 */
function keptThings(m, { X, ch, z0, z1, seam, p }) {
  const white = hex('#d9d6cc');
  const black = hex('#141518');
  const h = 0.1;
  const text = 'CO B'; // short: in a cadet's room the washstand hides one end of the trunk
  const wide = stencilWidth(text, h);
  // (Read toward -x: the game turns a kit prop's x round, kit/keepsakes.mjs `letters`.)
  stencil(m, face([wide / 2, seam * 0.42 - h / 2, z1 + 0.001], [-1, 0, 0], [0, 1, 0], [0, 0, 1], wide, h, () => white), text, 0, 0, h, white, 0, () => 1, 0);
  // The cap: a white crown, higher at the front, over a maroon band with a gilt cord, a brass badge and a peak that shines a little
  // (black on the black trunk it would be lost).
  const [cx, cy, cz] = [X * 0.42, ch + p, (z0 + z1) / 2 - 0.02];
  const [band, cord, peak] = [hex('#6d1f2b'), hex('#c9a23a'), hex('#3a3c42')];
  const ring = (r, y, lift = 0, n = 10) => Array.from({ length: n }, (_, i) => [cx + r * Math.sin((i / n) * Math.PI * 2), y + lift * Math.cos((i / n) * Math.PI * 2), cz + r * Math.cos((i / n) * Math.PI * 2)]);
  const rings = [ring(0.092, cy), ring(0.094, cy + 0.045), ring(0.096, cy + 0.055), ring(0.14, cy + 0.105, 0.022)];
  const skin = [band, cord, white];
  for (let i = 0; i < 10; i++) {
    const j = (i + 1) % 10;
    const a = ((i + 0.5) / 10) * Math.PI * 2;
    skin.forEach((c, k) => quadN(m, rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i], [Math.sin(a), k === 2 ? -0.5 : 0.1, Math.cos(a)], c));
    if (i > 0 && i < 9) triN(m, rings[3][0], rings[3][i], rings[3][i + 1], [0, 1, 0], scale3(white, 1.05));
  }
  quadN(m, [cx - 0.085, cy + 0.03, cz + 0.055], [cx + 0.085, cy + 0.03, cz + 0.055], [cx + 0.055, cy + 0.012, cz + 0.155], [cx - 0.055, cy + 0.012, cz + 0.155], [0, 1, 0.3], peak);
  quadN(m, [cx - 0.022, cy + 0.045, cz + 0.112], [cx + 0.022, cy + 0.045, cz + 0.112], [cx + 0.022, cy + 0.092, cz + 0.137], [cx - 0.022, cy + 0.092, cz + 0.137], [0, -0.3, 1], cord);
  // The boots, toes out, by the trunk's side.
  for (const k of [0, 1]) {
    const x = -X - 0.018 - 0.072 * (k + 0.5);
    box(m, [x - 0.034, 0, z1 - 0.3], [x + 0.034, 0.075, z1 - 0.02], black, ['ny']);
    box(m, [x - 0.032, 0.075, z1 - 0.3], [x + 0.032, 0.24, z1 - 0.18], scale3(black, 1.2), ['ny']);
  }
}

/**
 * The double bed. Settings: `legs` (leg height, m), `rail` (the frame's top), `mattress` (the mattress's top),
 * `board` (the headboard's thickness), `headboard` ('cap': a cap along its top; 'plain'), `pillows` (leaning on the
 * headboard), and its collision, the same for every variant:
 * `deck` (the top of the block from the floor) and `head` (the depth of the headboard's block, pillows included).
 */
function doubleMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const wood = hex(look.wood);
  const sheet = hex(look.sheet ?? '#d9d4c6');
  const blanket = look.blanket ? hex(look.blanket) : null;
  const zh = -d / 2 + g.board;
  if (level >= 2) {
    // The deck and the headboard: a bed's outline, not its bounds.
    const m = new Mesh();
    box(m, [-w / 2, 0, -d / 2], [w / 2, h, zh], scale3(wood, 0.85), ['ny']);
    box(m, [-w / 2, 0, zh], [w / 2, g.mattress, d / 2], scale3(blanket ?? sheet, 0.85), ['ny', 'nz']);
    return m;
  }
  const r = rng(seed);
  const m = new Mesh();
  const tone = (c, k) => woodTone(c, r, look, seed + k);
  // Solid: the deck from the floor, and the headboard with the pillows against it.
  m.boxes = [
    [-w / 2, 0, -d / 2, w / 2, g.deck, d / 2],
    [-w / 2, g.deck, -d / 2, w / 2, h, -d / 2 + g.head],
  ];
  const legs = level === 0 ? g.legs : 0;
  const rail = g.rail;
  const body = tone(wood, 1);
  if (level === 0) {
    const f = 0.08;
    const legC = tone(scale3(wood, 0.8), 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(m, [sx < 0 ? -w / 2 : w / 2 - f, 0, sz < 0 ? -d / 2 : d / 2 - f], [sx < 0 ? -w / 2 + f : w / 2, legs, sz < 0 ? -d / 2 + f : d / 2], legC, ['ny', 'py']);
  }
  // The frame, the headboard from the floor to the top, a foot board a little above the frame.
  box(m, [-w / 2, legs, zh], [w / 2, rail, d / 2], body, ['nz']);
  box(m, [-w / 2, legs, -d / 2], [w / 2, h, zh], tone(scale3(wood, 0.96), 3), level === 0 ? [] : ['ny']);
  const foot = Math.min(g.deck, rail + 0.1);
  if (level === 0) box(m, [-w / 2, rail, d / 2 - 0.035], [w / 2, foot, d / 2], tone(scale3(wood, 1.04), 4), ['ny']);
  // The mattress inside the frame, the blanket over it and down its sides, turned back below the pillows.
  const in0 = 0.035;
  const x0 = -w / 2 + in0;
  const x1 = w / 2 - in0;
  const z1 = d / 2 - (level === 0 ? 0.04 : 0);
  const top = g.mattress;
  const lap = 0.012;
  const zf = zh + (z1 - zh) * 0.3;
  box(m, [x0, rail, zh], [x1, top - (blanket ? lap : 0), blanket ? zf : z1], linen(sheet), ['ny', 'nz', ...(blanket ? ['pz'] : [])]);
  if (blanket) {
    const cover = linen(blanket);
    box(m, [x0 - lap, rail + 0.01, zf], [x1 + lap, top, z1], cover, ['ny', ...(level === 0 ? [] : ['nz'])]);
    if (level === 0) {
      const fold = linen(hex(look.fold ?? look.sheet ?? '#d9d4c6'), 1.04);
      box(m, [x0 - lap, top - 0.03, zf - 0.16], [x1 + lap, top + 0.002, zf], fold, ['ny', 'pz']);
    }
  }
  // Pillows leaning on the headboard (inside its block).
  const n = Math.max(1, g.pillows ?? 2);
  const zt = top - (blanket ? lap : 0);
  const reach = g.head - g.board;
  const pt = Math.min(h - 0.05, top + 0.14);
  const white = linen(sheet, 1.06);
  for (let i = 0; i < (level === 0 ? n : 1); i++) {
    const k = level === 0 ? n : 1;
    const xa = x0 + 0.06 + ((x1 - x0 - 0.12) * i) / k + 0.02;
    const xb = x0 + 0.06 + ((x1 - x0 - 0.12) * (i + 1)) / k - 0.02;
    leaning(m, xa, xb, zt, pt, zh, reach, reach * 0.45, white);
  }
  if (level >= 1) return m;
  // The headboard's face above the pillows: an upholstered panel, or a cap along the top.
  if (look.head) box(m, [-w / 2 + 0.03, top, zh], [w / 2 - 0.03, h - 0.015, zh + 0.012], linen(hex(look.head)), ['nz', 'ny']);
  else if ((g.headboard ?? 'cap') === 'cap') box(m, [-w / 2, h - 0.04, zh], [w / 2, h, zh + 0.014], tone(scale3(wood, 1.08), 10), ['nz']);
  if (blanket && look.runner) {
    // A runner across the blanket near the foot.
    const zr = z1 - (z1 - zf) * 0.36;
    box(m, [x0 - lap - 0.003, rail + 0.03, zr], [x1 + lap + 0.003, top + 0.003, zr + (z1 - zf) * 0.2], linen(hex(look.runner)), ['ny', 'nz', 'pz']);
  }
  return m;
}

/**
 * The bunk bed. Settings: `low` and `high` (each bunk's underside, m), `slab` (a bunk's height: frame, mattress and
 * bedding), `post` [width, depth] (the four posts, as broad as they are in the ends' plane), `rail` (thickness of the
 * side rail's block), `lowRail` and `topRail` [from, to] (the rail along the −x side of each bunk), `headLow` and
 * `headHigh` [to, depth] (each head's block: the board between the posts and the pillow), `footRail` (height of each
 * foot rail's block above its slab), `ladder` (the ladder's width, at the foot, from the +x post), `rungs`. All but
 * the last two are its collision too, the same for every variant.
 */
function bunkMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const wood = hex(look.wood);
  const sheet = hex(look.sheet ?? '#d9d4c6');
  const [pw, pd] = g.post;
  const slab = g.slab;
  const bunks = [g.low, g.high];
  const posts = (m, colour, skip) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(m, [sx < 0 ? -w / 2 : w / 2 - pw, 0, sz < 0 ? -d / 2 : d / 2 - pd], [sx < 0 ? -w / 2 + pw : w / 2, h, sz < 0 ? -d / 2 + pd : d / 2], colour, skip);
  };
  if (level >= 2) {
    const m = new Mesh();
    posts(m, scale3(wood, 0.85), ['ny', 'py']);
    for (const [i, y] of bunks.entries()) box(m, [-w / 2, y, -d / 2 + pd], [w / 2, y + slab, d / 2 - pd], scale3(hex((i ? look.blanket2 : null) ?? look.blanket ?? look.sheet ?? '#d9d4c6'), 0.85), ['ny']);
    return m;
  }
  const r = rng(seed);
  const m = new Mesh();
  const tone = (c, k) => woodTone(c, r, { ...look, groundReach: 0.2 }, seed + k);
  const xi = w / 2 - pw;
  const zb = -d / 2 + pd;
  // Solid: the posts; each bunk's slab, its head (board and pillow) and foot rail; the rail along −x of each.
  m.boxes = [];
  for (const sx of [1, -1]) for (const sz of [-1, 1]) m.boxes.push([sx < 0 ? -w / 2 : xi, 0, sz < 0 ? -d / 2 : d / 2 - pd, sx < 0 ? -xi : w / 2, h, sz < 0 ? zb : d / 2]);
  const heads = [g.headLow, g.headHigh];
  const rails = [g.lowRail, g.topRail];
  for (const [i, y] of bunks.entries()) {
    m.boxes.push([-w / 2, y, zb, w / 2, y + slab, d / 2]);
    m.boxes.push([i ? -w / 2 : -xi, y, -d / 2, xi, heads[i][0], -d / 2 + heads[i][1]]);
    m.boxes.push([-w / 2, rails[i][0], zb, -w / 2 + g.rail, rails[i][1], d / 2]);
    m.boxes.push([-w / 2, y + slab, d / 2 - pd, xi, y + slab + g.footRail, d / 2]);
  }
  posts(m, tone(scale3(wood, 0.95), 1), ['ny']);
  const bt = 0.03;
  const z1 = d / 2 - pd;
  for (const [i, y] of bunks.entries()) {
    const frame = tone(wood, 10 + i);
    const fh = slab * 0.4;
    const top = y + slab;
    // The side rails, the board under the mattress, the head and foot boards between the posts.
    for (const sx of [-1, 1]) box(m, [sx < 0 ? -w / 2 : w / 2 - bt, y, zb], [sx < 0 ? -w / 2 + bt : w / 2, y + fh, z1], frame, ['nz', 'pz']);
    quadN(m, [-w / 2 + bt, y + 0.02, zb], [w / 2 - bt, y + 0.02, zb], [w / 2 - bt, y + 0.02, z1], [-w / 2 + bt, y + 0.02, z1], [0, -1, 0], tone(scale3(wood, 0.7), 20 + i));
    box(m, [-xi, y, -d / 2 + 0.01], [xi, heads[i][0], -d / 2 + 0.01 + bt], tone(scale3(wood, 1.04), 30 + i), ['nx', 'px']);
    box(m, [-xi, y, d / 2 - 0.03 - bt], [xi, top + g.footRail, d / 2 - 0.03], tone(scale3(wood, 1.04), 40 + i), ['nx', 'px']);
    // The rail along −x, between the end posts.
    const [ra, rb] = rails[i];
    box(m, [-w / 2, Math.max(ra, top), zb], [-w / 2 + bt, rb, z1], tone(scale3(wood, 1.02), 50 + i), ['nz', 'pz']);
    // The mattress, the blanket turned back below the pillow, the pillow.
    const x0 = -w / 2 + bt + 0.005;
    const x1 = w / 2 - bt - 0.005;
    const za = zb + 0.005;
    const zc = z1 - 0.005;
    const blanketHex = (i ? look.blanket2 : null) ?? look.blanket;
    const lap = 0.012;
    const mt = top - 0.02;
    const zf = za + (zc - za) * 0.3;
    if (level >= 1) {
      box(m, [x0, y + fh, za], [x1, mt, zc], linen(hex(blanketHex ?? look.sheet ?? '#d9d4c6')), ['ny']);
      continue;
    }
    box(m, [x0, y + fh, za], [x1, mt - (blanketHex ? lap : 0), blanketHex ? zf : zc], linen(sheet), ['ny', ...(blanketHex ? ['pz'] : [])]);
    if (blanketHex) {
      box(m, [x0, y + fh, zf], [x1, mt, zc], linen(hex(blanketHex)), ['ny', 'nz']);
      // The turned-back edge stands 3 mm proud of the sheet's sides (they were one plane: z-fighting, owner 2026-11-28).
      box(m, [x0 - 0.003, mt - 0.03, zf - 0.12], [x1 + 0.003, mt + 0.002, zf], linen(hex(look.fold ?? look.sheet ?? '#d9d4c6'), 1.04), ['ny', 'pz']);
    }
    // The pillow on the sheet, 2 mm clear of it (its underside was the sheet's top).
    const pz0 = -d / 2 + 0.01 + bt + 0.01;
    pad(m, [-xi + 0.05, mt - (blanketHex ? lap : 0) + 0.002, pz0], [xi - 0.05, mt + 0.077, pz0 + 0.32], 0.03, linen(sheet, 1.06));
  }
  // The ladder at the foot, proud of the foot boards: a stile, rungs from it to the +x post.
  const lx = xi - (g.ladder ?? 0.4);
  const st = 0.035;
  const lz0 = d / 2 - 0.028;
  const lz1 = d / 2;
  const ladder = tone(scale3(wood, 1.06), 60);
  const ly1 = bunks[1] + slab + g.footRail;
  box(m, [lx - st, 0, lz0], [lx, ly1, lz1], ladder, ['ny', ...(level === 0 ? [] : ['py'])]);
  const rungs = Math.max(2, g.rungs ?? 5);
  for (let k = 0; k < rungs; k++) {
    const y = (ly1 * (k + 0.7)) / (rungs + 0.4);
    box(m, [lx, y, lz0 + 0.004], [xi, y + 0.03, lz1 - 0.004], ladder, ['nx', 'px', ...(level === 0 ? [] : ['nz'])]);
  }
  return m;
}
