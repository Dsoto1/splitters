// Bedroom pieces (kit-prop type `bedroom`, docs/CONTENT_PIPELINE.md, "Kit props"; 2026-12-27): a single and a king-size
// bed in a wooden or an iron bedstead, a bunk bed, a crew bunk for ships and stations, a nightstand, a dresser and a long
// chest of drawers. Bedding is cloth over a mattress: a sheet, a blanket turned back below the pillow, a throw across it.
//
// They are cover, so each has the size, the boxes and about the outline of the piece it stands in for
// (tools/content/compare-pieces.mts). The head of a bed is at −z; drawers open to +z.
//
// A throw is a sheet without a thickness, drawn from both sides: a round finds no way out of it and stops, as in the pieces
// these stand in for.

import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, box, clamp01, groundShade, hex, quadN, scale3 } from './geom.mjs';
import { woodTone } from './crate.mjs';
import { fan, fill, plan, sheet, skin, tube } from './vessel.mjs';
import { apart, layerStep } from './coplanar.mjs';


// ---------------------------------------------------------------- cloth

/** Cloth: the look's colour, a little uneven, darker down its sides and towards the floor. */
function cloth(seed, colour, reach = 0.35) {
  const n = noise3(seed + 11);
  return (p, k = 1) => scale3(colour, k * (0.95 + 0.09 * n(p[0] * 3.1, p[1] * 3.1, p[2] * 3.1)) * groundShade(p[1], reach, 0.72));
}

/**
 * The line of a bed's edge from the head's left corner round the foot to its right one: [x, z, out x, out z] for each
 * point, `side` stretches along each long side, `corner` points round each foot corner of radius `r`.
 */
function edge(hx, z0, z1, r, side, corner) {
  const out = [];
  for (let i = 0; i < side; i++) out.push([hx, z0 + ((z1 - r - z0) * i) / side, 1, 0]);
  for (let i = 0; i < corner; i++) {
    const a = corner === 1 ? Math.PI / 4 : (i / (corner - 1)) * (Math.PI / 2);
    const k = corner === 1 ? Math.SQRT2 : 1;
    out.push([hx - r + Math.cos(a) * r * k, z1 - r + Math.sin(a) * r * k, Math.cos(a), Math.sin(a)]);
  }
  const left = out.map(([x, z, nx, nz]) => [-x, z, -nx, nz]).reverse();
  return [...out, ...left];
}

/**
 * The bedding of one bed. `b`: `x` [middle, half width], `z` [head, foot], `y` [the mattress's underside, its top], `hem` (how far the blanket
 * hangs), `fold` [z, how broad] (where the blanket is turned back), `pillows` [[middle x, half width, z0, z1, y0, y1], …], `throw`
 * [z0, z1, hem at −x, hem at +x, half width] or none. `look`: `sheet`, `blanket`, `turn` (the turned-back edge), `pillow`, `throw`, `stripe`.
 */
function bedding(m, b, look, seed, level) {
  const [cx, hx] = b.x;
  const [z0, z1] = b.z;
  const [y0, y1] = b.y;
  const sheets = cloth(seed, hex(look.sheet), 0.5);
  const wool = cloth(seed + 3, hex(look.blanket), 0.5);
  const turn = cloth(seed + 5, hex(look.turn ?? look.sheet), 0.5);
  const at = (x, y, z) => [cx + x, y, z];
  const [zf, wide] = b.fold;
  if (level === 2) {
    box(m, at(-hx, b.hem, z0), at(hx, y1, zf), (p) => sheets(p, 0.92), ['ny', 'pz']);
    box(m, at(-hx, b.hem, zf), at(hx, y1, z1), (p) => wool(p, 0.92), ['ny', 'nz']);
    for (const [px, hw, pz0, pz1, , py1] of b.pillows) box(m, at(px - hw * 0.86, y1, pz0 + 0.05), at(px + hw * 0.86, py1 - 0.03, pz1 - 0.05), (p) => sheets(p, 1.02), ['ny']);
    return;
  }
  // Inside it a plain block nobody sees: the sun's shadow map draws every face pulled in along its normal, and would shine through the seams.
  box(m, at(-hx + 0.035, y0 + 0.01, z0 + 0.04), at(hx - 0.035, y1 - 0.016, z1 - 0.04), (p) => wool(p, 0.5), ['ny']);
  // The mattress, seen only from the head to where the blanket begins.
  const mr = 0.06;
  const corner = level === 0 ? 2 : 1;
  const inset = [[y0, 0.006], [y1 - 0.055, 0], [y1 - 0.018, 0.014], [y1, 0.05]];
  const mat = level === 0 ? inset : [inset[0], inset[1], inset[3]];
  skin(m, mat.map(([y, i]) => plan(y, hx - 0.012 - i, z0 + i, zf + 0.06, mr, corner).map(([x, yy, z]) => at(x, yy, z))), (p) => sheets(p), { wrap: true });
  const [ty, ti] = mat[mat.length - 1];
  quadN(m, at(-hx + 0.012 + ti, ty, z0 + ti), at(hx - 0.012 - ti, ty, z0 + ti), at(hx - 0.012 - ti, ty, zf + 0.06), at(-hx + 0.012 + ti, ty, zf + 0.06), [0, 1, 0], (p) => sheets(p, 1.05));
  // The blanket: over the edge and down three sides, its hem in soft folds.
  const lap = 0.014;
  const E = edge(hx - 0.006, zf, z1, 0.09, level === 0 ? 6 : 1, level === 0 ? 3 : 1);
  const wave = noise3(seed + 21);
  const roll = (s) => wave(s * 0.83, 0.4, 2.2);
  const row = (y, out, fold = 0) => E.map(([x, z, nx, nz], s) => {
    const w = fold ? (roll(s) - 0.5) * fold : 0;
    return at(x + nx * (out + w), y + (fold ? (roll(s + 40) - 0.5) * 0.03 : 0), z + nz * (out + w));
  });
  const down = level === 0 ? [row(b.hem, lap * 0.4, 0.016), row(b.hem + (y1 - b.hem) * 0.45, lap * 0.6, 0.012), row(y1 - 0.05, lap * 0.5), row(y1 - 0.006, -0.014), row(y1 + lap, -0.075)] : [row(b.hem, lap * 0.4), row(y1 - 0.045, lap * 0.4), row(y1 + lap, -0.07)];
  skin(m, down, (p, n, band) => wool(p, band === 0 ? 0.94 : 1), {});
  // Its top: two halves with a soft rise in the middle.
  const top = down[down.length - 1];
  const half = top.length / 2;
  const ridge = Array.from({ length: half }, (_, i) => at((roll(i + 7) - 0.5) * 0.05, y1 + lap + (level === 0 ? 0.012 + (roll(i + 90) - 0.5) * 0.012 : 0.008), top[i][2]));
  for (let i = 0; i < half - 1; i++) {
    const [r0, r1] = [top[i], top[i + 1]];
    const [l0, l1] = [top[top.length - 1 - i], top[top.length - 2 - i]];
    quadN(m, ridge[i], r0, r1, ridge[i + 1], [0, 1, 0], (p) => wool(p, 1.05));
    quadN(m, l0, ridge[i], ridge[i + 1], l1, [0, 1, 0], (p) => wool(p, 1.05));
  }
  // The edge turned back over it: across the bed and down both sides.
  if (level === 0) {
    const w = hx - 0.006 + lap * 0.5 + 0.006;
    const across = [[-w, b.hem + 0.012], [-w, y1 - 0.045], [-w + 0.024, y1 + 0.004], [-w + 0.08, y1 + lap + 0.012], [0, y1 + lap + 0.02], [w - 0.08, y1 + lap + 0.012], [w - 0.024, y1 + 0.004], [w, y1 - 0.045], [w, b.hem + 0.012]];
    for (let i = 0; i < across.length - 1; i++) {
      const [a, c] = [across[i], across[i + 1]];
      const n = [-(c[1] - a[1]), c[0] - a[0], 0];
      quadN(m, at(a[0], a[1], zf - 0.012), at(c[0], c[1], zf - 0.012), at(c[0], c[1], zf + wide), at(a[0], a[1], zf + wide), n, (p) => turn(p, 1.02));
      // (Its loose edge has a thickness.)
      const under = ([x, y]) => (Math.abs(x) >= w - 1e-6 ? [x - Math.sign(x) * 0.008, y] : [x, y - 0.012]);
      quadN(m, at(a[0], a[1], zf + wide), at(c[0], c[1], zf + wide), at(...under(c), zf + wide + 0.004), at(...under(a), zf + wide + 0.004), [0, 0, 1], (p) => turn(p, 0.72));
      quadN(m, at(a[0], a[1], zf - 0.012), at(c[0], c[1], zf - 0.012), at(...under(c), zf - 0.016), at(...under(a), zf - 0.016), [0, 0, -1], (p) => turn(p, 0.8));
    }
  }
  for (const [i, p] of b.pillows.entries()) cushion(m, cx, p, cloth(seed + 31 + i, hex(look.pillow ?? look.sheet), 0.4), level);
  if (b.throw) thrown(m, b, look, seed, level);
}

/** A pillow, plump in the middle and thin at its corners, leaning a little on the head: [middle x, half width, z0, z1, y0, y1]. */
function cushion(m, cx, [px, hw, z0, z1, y0, y1], colour, level) {
  const seg = level === 0 ? 12 : 8;
  const hz = (z1 - z0) / 2;
  const cz = (z0 + z1) / 2;
  const high = y1 - y0;
  const ring = (k, h, p) => Array.from({ length: seg }, (_, s) => {
    const a = ((s + 0.5) / seg) * Math.PI * 2;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    const x = Math.sign(c) * Math.abs(c) ** (2 / p) * hw * k;
    const z = Math.sign(n) * Math.abs(n) ** (2 / p) * hz * k;
    // (Its head side lies higher than its front: `lean` of its height.)
    return [cx + px + x, y0 + high * (h - 0.16 * (z / hz + 1) * h), cz + z];
  });
  const rows = level === 0 ? [ring(0.93, 0.02, 4.2), ring(1, 0.42, 4), ring(0.9, 0.82, 3.4), ring(0.52, 1, 2.8)] : [ring(0.95, 0.02, 4), ring(1, 0.45, 4), ring(0.66, 1, 3)];
  skin(m, rows, (p, n, band) => colour(p, band === 0 ? 0.86 : 1.02), { wrap: true });
  sheet(m, rows[rows.length - 1], [0, 1, 0], (p) => colour(p, 1.06));
}

/** A throw across the bed, hanging down both sides in folds, a stripe near each end. */
function thrown(m, b, look, seed, level) {
  const [cx, hx] = b.x;
  const [z0, z1, left, right, wide] = b.throw;
  const w = level === 0 ? wide : wide + 0.012; // (Clear of the rail it hangs over, seen from further off too: `apart` leaves bent skins alone.)
  const y1 = b.y[1] + 0.014;
  const base = cloth(seed + 41, hex(look.throw), 0.3);
  const line = cloth(seed + 43, hex(look.stripe ?? look.throw), 0.3);
  const wave = noise3(seed + 51);
  const cols = level === 0 ? 4 : 1;
  const zs = Array.from({ length: cols + 1 }, (_, c) => z0 + ((z1 - z0) * c) / cols);
  const shoulder = [level === 0 ? hx - 0.004 : w, y1 - 0.05];
  // Over the bed, from its left edge to its right one: seen from above alone.
  const over = level === 0 ? [[-shoulder[0], shoulder[1]], [-hx + 0.03, y1 - 0.002], [-hx + 0.09, y1 + 0.01], [0, y1 + 0.022], [hx - 0.09, y1 + 0.01], [hx - 0.03, y1 - 0.002], shoulder] : [[-shoulder[0], shoulder[1]], [-hx + 0.05, y1 + 0.01], [0, y1 + 0.022], [hx - 0.05, y1 + 0.01], shoulder];
  skin(m, over.map(([x, y]) => zs.map((z) => [cx + x, y, z])).reverse(), (p) => base(p, 1.03));
  // Down each side to its hem, which slants a little: seen from both sides.
  for (const [s, hem] of [[-1, left], [1, right]]) {
    const rows = level === 0 ? [[shoulder[0], shoulder[1], 0], [w - 0.004, hem + 0.13, 0.7], [w - 0.002, hem + 0.1, 0.85], [w, hem, 1]] : [[shoulder[0], shoulder[1], 0], [w, hem, 0]];
    const P = rows.map(([x, y, f], k) => zs.map((z, c) => {
      const d = level === 0 ? f * Math.min(0.008, 0.001 + 0.016 * Math.abs(wave(c * 1.7 + s, k * 0.35, 5.1) - 0.5)) : 0;
      return [cx + s * (x - d), y + (k ? 0.07 * (c / cols) : 0), z];
    }));
    skin(m, s > 0 ? P : P.reverse(), (p, n, band) => (level === 0 && band === 1 ? line(p, 1.02) : base(p, 0.93)), { back: () => 0 });
  }
}

// ---------------------------------------------------------------- bedsteads

/** Painted or bare iron: its colour, lighter towards the top. */
const iron = (c) => (p, k = 1) => scale3(c, k * (0.82 + 0.18 * clamp01(p[1] / 0.8)));

/**
 * A bed with its bedstead. Settings `g`: `frame` [half width, half length], `post` [across, along] (a post's section), `head` and `foot`
 * (how high the posts stand), `rail` [y0, y1] (the side rails, and the base under the mattress), `style` ('wood': square posts and slats; 'iron': round posts,
 * bars and knobs), `bars` in the head, `bed` (its bedding, above), `boxes`. `look`: `frame`, `knob`, and the bedding's.
 */
export function bedsteadMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [hx, hz] = g.frame;
  const [pw, pd] = g.post;
  const [r0, r1] = g.rail;
  const r = rng(seed);
  const metal = g.style === 'iron';
  const c = hex(look.frame);
  const tone = metal ? () => iron(c) : (k) => woodTone(scale3(c, k), r, { jitter: 0.06, grime: 0.25, groundReach: 0.25 }, seed + 7);
  if (level === 2) {
    const flat = (p) => scale3(c, 0.9 * groundShade(p[1], 0.3, 0.75));
    for (const s of [-1, 1]) {
      box(m, [s < 0 ? -hx : hx - pw, 0, -hz], [s < 0 ? -hx + pw : hx, g.head, -hz + pd], flat, ['ny']);
      box(m, [s < 0 ? -hx : hx - pw, 0, hz - pd], [s < 0 ? -hx + pw : hx, g.foot, hz], flat, ['ny']);
    }
    box(m, [-hx + pw, g.head - 0.05, -hz + pd * 0.2], [hx - pw, g.head, -hz + pd * 0.8], flat, ['nx', 'px']);
    box(m, [-hx, r0, -hz + pd], [hx, r1, hz - pd], flat, ['py', 'pz', 'nz']);
    bedding(m, g.bed, look, seed, 2);
    return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
  }
  const body = tone(1);
  // Posts.
  for (const [sz, h] of [[-1, g.head], [1, g.foot]]) for (const sx of [-1, 1]) {
    const x = sx * (hx - pw / 2);
    const z = sz * (hz - pd / 2);
    if (metal) {
      const rad = pw / 2;
      tube(m, [[x, 0, z], [x, h - (level === 0 ? 0.05 : 0), z]], rad, level === 0 ? 8 : 5, (p) => body(p), { caps: true, up: [0, 0, 1] });
      if (level === 0) knob(m, [x, h - 0.05, z], rad * 1.25, 0.05, hex(look.knob ?? look.frame));
    } else {
      const col = tone(1 + r.jitter(0.05));
      const foot = level === 0 ? 0.72 : 1;
      const box4 = (y, k) => [[pw / 2, pd / 2], [-pw / 2, pd / 2], [-pw / 2, -pd / 2], [pw / 2, -pd / 2]].map(([a, d]) => [x + a * k, y, z + d * k]);
      const rows = level === 0 ? [box4(0, foot), box4(r0, 1), box4(h - 0.012, 1), box4(h, 0.72)] : [box4(0, 1), box4(h, 1)];
      skin(m, rows, (p) => col(p), { wrap: true, seam: () => true, hard: [1, 2] });
      sheet(m, rows[rows.length - 1], [0, 1, 0], (p) => col(p));
    }
  }
  const inner = hx - pw;
  const back = -hz + pd / 2;
  const front = hz - pd / 2;
  // Side rails and the base the mattress lies on, seen from below as boards.
  const t = 0.03;
  for (const s of [-1, 1]) {
    const col = tone(0.97);
    const x = s * (hx - 0.004);
    box(m, [Math.min(x, x - s * t), r0, -hz + pd], [Math.max(x, x - s * t), r1, hz - pd], (p) => col(p), ['nz', 'pz']);
  }
  quadN(m, [-hx + t, r0 + 0.012, -hz + pd * 0.5], [hx - t, r0 + 0.012, -hz + pd * 0.5], [hx - t, r0 + 0.012, hz - pd * 0.5], [-hx + t, r0 + 0.012, hz - pd * 0.5], [0, -1, 0], (p) => scale3(body(p), 0.55));
  // (And its upper side: seen as a dark line beside the mattress, and no sun comes through there.)
  quadN(m, [-hx + 0.006, r1 - 0.022, -hz + pd * 0.4], [hx - 0.006, r1 - 0.022, -hz + pd * 0.4], [hx - 0.006, r1 - 0.022, hz - pd * 0.4], [-hx + 0.006, r1 - 0.022, hz - pd * 0.4], [0, 1, 0], (p) => scale3(body(p), 0.4));
  if (metal) {
    // The head: a top rail, one under it, bars down to the base; the foot: its rail alone.
    const bar = level === 0 ? 7 : 4;
    const [ty, my] = [g.head - 0.03 - 0.05, r1 + (g.head - r1) * 0.5];
    tube(m, [[-inner, ty, back], [inner, ty, back]], 0.014, bar, (p) => body(p, 1.04), { up: [0, 1, 0] });
    tube(m, [[-inner, r1 - 0.03, back], [inner, r1 - 0.03, back]], 0.014, bar, (p) => body(p));
    tube(m, [[-inner, g.foot - 0.07, front], [inner, g.foot - 0.07, front]], 0.014, bar, (p) => body(p, 1.04));
    tube(m, [[-inner, r0 + 0.02, front], [inner, r0 + 0.02, front]], 0.014, bar, (p) => body(p));
    const n = level === 0 ? g.bars : Math.ceil(g.bars / 2);
    for (let i = 0; i < n; i++) {
      const x = -inner + (2 * inner * (i + 1)) / (n + 1);
      tube(m, [[x, r1 - 0.03, back], [x, ty, back]], 0.008, level === 0 ? 5 : 3, (p) => body(p), { up: [0, 0, 1] });
      if (level === 0 && i % 3 === 1) knob(m, [x, my + 0.07, back], 0.016, 0.032, hex(look.knob ?? look.frame));
    }
  } else {
    // Wood: a top rail with a rounded back and slats below it; a board across the foot.
    const rail = tone(1.03);
    const zb = [-hz + pd * 0.18, -hz + pd * 0.82];
    const ty = g.head - 0.028;
    box(m, [-inner, ty - 0.06, zb[0]], [inner, ty, zb[1]], (p) => rail(p), ['nx', 'px']);
    const low = tone(0.96);
    box(m, [-inner, r0, zb[0]], [inner, r1 + 0.03, zb[1]], (p) => low(p), ['nx', 'px']);
    const n = level === 0 ? g.bars : 0;
    for (let i = 0; i < n; i++) {
      const x = -inner + (2 * inner * (i + 1)) / (n + 1);
      const col = tone(0.98);
      box(m, [x - 0.018, r1 + 0.03, -hz + pd * 0.34], [x + 0.018, ty - 0.06, -hz + pd * 0.6], (p) => col(p), ['ny', 'py']);
    }
    const end = tone(1.02);
    box(m, [-inner, r0, hz - pd * 0.82], [inner, g.foot - 0.03, hz - pd * 0.18], (p) => end(p), ['nx', 'px']);
  }
  bedding(m, g.bed, look, seed, level);
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
}

/** A round knob of radius `r`, `h` high, on `at`. */
function knob(m, [x, y, z], r, h, colour) {
  const seg = 6;
  const ring = (k, t) => Array.from({ length: seg }, (_, s) => { const a = ((s + 0.5) / seg) * Math.PI * 2; return [x + Math.cos(a) * r * k, y + h * t, z + Math.sin(a) * r * k]; });
  const rows = [ring(0.55, 0), ring(1, 0.42), ring(0.62, 0.86)];
  skin(m, rows, () => colour, { wrap: true });
  fan(m, rows[2], [0, 1, 0], () => scale3(colour, 1.1), [x, y + h, z]);
}

// ---------------------------------------------------------------- bunk

/**
 * Two beds one over the other in a frame of square tubes or posts, a leaning ladder at its −x side. Settings `g`: `frame` [x0, x1, half length],
 * `post` [across, along], `tiers` [[y0, y1] of the side rails and the base, …], `head` and `foot` (how high the posts stand), `bars` over
 * the upper mattress at the head, `ladder` [z0, z1, x at the floor, x at its head, its height, rungs], `beds` (the bedding of each), `boxes`. `look`: `frame`,
 * `ladder`, `cap`, and the bedding's (`blanket2`: the upper bed's).
 */
export function bunkBedMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [x0, x1, hz] = g.frame;
  const [pw, pd] = g.post;
  const r = rng(seed);
  const metal = g.style !== 'wood';
  const c = hex(look.frame);
  const tone = metal ? () => iron(c) : (k) => woodTone(scale3(c, k), r, { jitter: 0.05, grime: 0.2, groundReach: 0.25 }, seed + 7);
  const ends = [[-hz, -hz + pd, g.head], [hz - pd, hz, g.foot]];
  for (const [z0, z1, h] of ends) for (const s of [0, 1]) {
    const col = tone(0.98);
    const x = s ? x1 - pw : x0;
    box(m, [x, 0, z0], [x + pw, h, z1], (p) => col(p), ['ny']);
    if (level === 0 && metal) box(m, [x - 0.004, h, z0 - 0.002], [x + pw + 0.004, h + 0.003, z1 + 0.002], hex(look.cap ?? '#1f2123'), ['ny']);
  }
  const xi = [x0 + pw, x1 - pw];
  for (const [i, [y0, y1]] of g.tiers.entries()) {
    const col = tone(1);
    const t = 0.028;
    for (const s of [0, 1]) box(m, s ? [x1 - t, y0, -hz + pd] : [x0, y0, -hz + pd], s ? [x1, y1, hz - pd] : [x0 + t, y1, hz - pd], (p) => col(p), ['nz', 'pz']);
    for (const [z0, z1] of ends) box(m, [xi[0], y0, z0 + pd * 0.25], [xi[1], y1, z1 - pd * 0.25], (p) => col(p, 0.97), ['nx', 'px']);
    // The base from below: boards on wood, a sprung mesh's straps on steel.
    const under = (p) => scale3(col(p), 0.5);
    if (level < 2) quadN(m, [x0 + 0.006, y1 - 0.022, -hz + pd * 0.4], [x1 - 0.006, y1 - 0.022, -hz + pd * 0.4], [x1 - 0.006, y1 - 0.022, hz - pd * 0.4], [x0 + 0.006, y1 - 0.022, hz - pd * 0.4], [0, 1, 0], (p) => scale3(col(p), 0.4));
    quadN(m, [x0 + t, y0 + 0.012, -hz + pd], [x1 - t, y0 + 0.012, -hz + pd], [x1 - t, y0 + 0.012, hz - pd], [x0 + t, y0 + 0.012, hz - pd], [0, -1, 0], under);
    if (level === 0) for (let k = 0; k < 4; k++) {
      const z = -hz + pd + ((2 * hz - 2 * pd) * (k + 1)) / 5;
      quadN(m, [x0 + t, y0 + 0.004, z - 0.035], [x1 - t, y0 + 0.004, z - 0.035], [x1 - t, y0 + 0.004, z + 0.035], [x0 + t, y0 + 0.004, z + 0.035], [0, -1, 0], (p) => scale3(col(p), 0.8));
    }
    if (level === 2) box(m, [x0 + t, y1, -hz + pd], [x1 - t, g.beds[i].y[1], g.beds[i].fold[0]], (p) => cloth(seed, hex(look.sheet), 0.5)(p, 0.92), ['ny', 'pz']);
  }
  // The rails across each end at the top; bars over the upper mattress at the head.
  const n = level === 0 ? 7 : 4;
  for (const [z0, z1, h] of ends) {
    const z = (z0 + z1) / 2;
    if (metal && level < 2) tube(m, [[xi[0], h - 0.014, z], [xi[1], h - 0.014, z]], 0.012, n, (p) => tone(1.03)(p));
    else box(m, [xi[0], h - 0.04, z - 0.012], [xi[1], h, z + 0.012], (p) => tone(1)(p), ['nx', 'px']);
    if (level === 0) box(m, [xi[0], 0.012, z - 0.012], [xi[1], 0.036, z + 0.012], (p) => tone(0.95)(p), ['nx', 'px']);
  }
  if (level === 0) for (let i = 0; i < g.bars; i++) {
    const x = xi[0] + ((xi[1] - xi[0]) * (i + 1)) / (g.bars + 1);
    const z = -hz + pd / 2;
    if (metal) tube(m, [[x, g.tiers[1][1], z], [x, g.head - 0.02, z]], 0.007, 4, (p) => tone(1)(p), { up: [0, 0, 1] });
    else box(m, [x - 0.018, g.tiers[1][1], z - 0.008], [x + 0.018, g.head - 0.04, z + 0.008], (p) => tone(1)(p), ['ny', 'py']);
  }
  for (const [i, b] of g.beds.entries()) {
    const own = i && look.blanket2 ? { ...look, blanket: look.blanket2 } : look;
    if (level < 2) bedding(m, b, own, seed + 200 * i, level);
    else {
      const [cx, hx] = b.x;
      box(m, [cx - hx, b.hem, b.fold[0]], [cx + hx, b.y[1], b.z[1]], (p) => cloth(seed, hex(own.blanket), 0.5)(p, 0.92), ['ny', 'nz']);
      for (const [px, hw, pz0, pz1, , py1] of b.pillows) box(m, [cx + px - hw * 0.86, b.y[1], pz0 + 0.05], [cx + px + hw * 0.86, py1 - 0.03, pz1 - 0.05], (p) => cloth(seed, hex(look.sheet), 0.5)(p, 1.02), ['ny']);
    }
  }
  // The ladder: two stiles leaning on the upper rail, its rungs between them.
  const [lz0, lz1, lx0, lx1, lh, rungs] = g.ladder;
  const lad = metal ? iron(hex(look.ladder ?? look.frame)) : woodTone(hex(look.ladder ?? look.frame), r, { jitter: 0.04, grime: 0.2 }, seed + 9);
  const at = (y) => lx0 + ((lx1 - lx0) * y) / lh;
  const st = 0.015;
  for (const z of [lz0 + st, lz1 - st]) {
    const ring = (y) => [[st, st], [-st, st], [-st, -st], [st, -st]].map(([a, d]) => [at(y) + a, y, z + d]);
    skin(m, [ring(0), ring(lh)], (p) => lad(p), { wrap: true, seam: () => true });
    sheet(m, ring(lh), [0, 1, 0], (p) => lad(p));
  }
  if (level < 2) for (let i = 0; i < rungs; i++) {
    const y = lh * ((i + 1.41) / (rungs + 1));
    if (level === 0) box(m, [at(y) - 0.012, y - 0.014, lz0 + 2 * st], [at(y) + 0.012, y + 0.014, lz1 - 2 * st], (p) => lad(p, 1.04), ['nz', 'pz']);
    else quadN(m, [at(y), y - 0.014, lz0 + 2 * st], [at(y), y - 0.014, lz1 - 2 * st], [at(y), y + 0.014, lz1 - 2 * st], [at(y), y + 0.014, lz0 + 2 * st], [-1, 0, 0], (p) => lad(p, 1.04));
  }
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
}

// ---------------------------------------------------------------- drawers

/**
 * A nightstand, a dresser or a chest of drawers. Settings `g`: `body` [half width, y0, y1, z0, z1], `top` [half width, y0, y1, z0, z1, bevel],
 * `legs` ['taper' | 'splay' | 'plinth', …] ('taper': half its section at the head, at the floor, x and z of its middle; 'splay': radius at the head, at the
 * floor, x and z at the head, at the floor, and `apron` [half width, y0, y1, half depth]; 'plinth': half width, half depth, height), `fronts` [[x0, x1, y0, y1], …], `proud` (how far they
 * stand out), `pulls` [[x, y, 'knob' | half width of a bar], …], `boxes` or none. `look`: `wood`, `front`, `top`, `pull`.
 */
export function drawersMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  const own = { jitter: 0.04, grime: 0.2, groundReach: 0.3 };
  const wood = woodTone(hex(look.wood), r, own, seed + 1);
  const upper = woodTone(hex(look.top ?? look.wood), r, own, seed + 2);
  const [hx, y0, y1, z0, z1] = g.body;
  box(m, [-hx, y0, z0], [hx, y1, z1], (p, n) => scale3(wood(p), n[1] < -0.5 ? 0.55 : 1), ['py']);
  // The top with a bevelled edge.
  const [tx, ty0, ty1, tz0, tz1, bevel] = g.top;
  const ring = (y, i) => plan(y, tx - i, tz0 + i, tz1 - i, 0, 1);
  const rows = level === 0 ? [ring(ty0, bevel * 0.5), ring(ty0 + bevel * 0.5, 0), ring(ty1 - bevel, 0), ring(ty1, bevel)] : [ring(ty0, 0), ring(ty1, 0)];
  skin(m, rows, (p) => upper(p), { wrap: true, seam: () => true, hard: rows.map((_, i) => i) });
  sheet(m, rows[rows.length - 1], [0, 1, 0], (p) => scale3(upper(p), 1.06));
  if (tx > hx + 0.004) sheet(m, rows[0], [0, -1, 0], (p) => scale3(upper(p), 0.55));
  // Legs, or a plinth.
  const [kind, ...l] = g.legs;
  if (kind === 'plinth') {
    const [px, pz, ph] = l;
    box(m, [-px, 0, -pz], [px, ph, pz], (p) => scale3(wood(p), 0.6), ['ny', 'py']);
  } else for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const col = woodTone(hex(look.leg ?? look.wood), r, own, seed + 3);
    if (kind === 'taper') {
      const [k1, k0, lx, lz] = l;
      const q = (y, k) => [[k, k], [-k, k], [-k, -k], [k, -k]].map(([a, d]) => [sx * lx + a, y, sz * lz + d]);
      skin(m, [q(0, k0), q(y0 + 0.01, k1), ...(level === 0 ? [q(y1, k1)] : [])], (p) => col(p), { wrap: true, seam: () => true });
    } else {
      const [r1, r0, [ax, az], [bx, bz], [ahx, ay0, ay1, ahz]] = l;
      const seg = [7, 4, 3][level];
      tube(m, [[sx * bx, 0, sz * bz], [sx * ax, ay0 + 0.02, sz * az]], [r0, r1], seg, (p) => col(p), { up: [0, 0, 1] });
      if (sx > 0 && sz > 0) box(m, [-ahx, ay0, -ahz], [ahx, ay1, ahz], (p, n) => scale3(wood(p), n[1] < -0.5 ? 0.5 : 0.82), ['py']);
    }
  }
  // The drawers: each front stands proud of the carcass, a dark line round it.
  const out = g.proud ?? 0.01;
  if (level < 2) for (const [i, [a, b, c, d]] of g.fronts.entries()) {
    const face = woodTone(hex(look.front ?? look.wood), r, own, seed + 20 + i);
    const gap = 0.006;
    if (level === 0) quadN(m, [a - gap, c - gap, z1 + 0.0015], [b + gap, c - gap, z1 + 0.0015], [b + gap, d + gap, z1 + 0.0015], [a - gap, d + gap, z1 + 0.0015], [0, 0, 1], () => scale3(hex(look.wood), 0.25));
    box(m, [a, c, z1], [b, d, z1 + out], (p) => scale3(face(p), 1.03), ['nz']);
  } else for (const [a, b, c, d] of g.fronts) quadN(m, [a, c, z1 + out], [b, c, z1 + out], [b, d, z1 + out], [a, d, z1 + out], [0, 0, 1], (p) => woodTone(hex(look.front ?? look.wood), rng(seed), own, seed + 20)(p));
  if (level < 2) for (const [x, y, w] of g.pulls) {
    const pull = hex(look.pull);
    const zp = z1 + out;
    if (w === 'knob') {
      const ringOf = (k, t) => Array.from({ length: level === 0 ? 8 : 4 }, (_, s) => { const q = (s / (level === 0 ? 8 : 4)) * Math.PI * 2; return [x + Math.cos(q) * 0.028 * k, y - Math.sin(q) * 0.028 * k, zp + 0.034 * t]; });
      const kn = [ringOf(0.45, 0), ringOf(0.45, 0.35), ringOf(1, 0.62), ringOf(0.7, 1)];
      skin(m, kn.map((q) => q.slice().reverse()), () => pull, { wrap: true });
      sheet(m, kn[3], [0, 0, 1], () => scale3(pull, 1.12));
    } else {
      box(m, [x - w, y - 0.011, zp + 0.016], [x + w, y + 0.011, zp + 0.032], (p, nn) => scale3(pull, nn[1] > 0.5 ? 1.15 : 0.95));
      if (level === 0) for (const s of [-1, 1]) box(m, [x + s * (w - 0.03) - 0.008, y - 0.008, zp], [x + s * (w - 0.03) + 0.008, y + 0.008, zp + 0.017], scale3(pull, 0.8), ['nz', 'pz']);
    }
  }
  return Object.assign(fill(apart(m, layerStep(size, level)), size), g.boxes ? { boxes: g.boxes } : {});
}

// ---------------------------------------------------------------- crew bunk

/**
 * A crew's double bunk of a ship or a station: one moulded shell on two broad feet, open below, two mattresses let into it with a headrest each.
 * Settings `g`: `shell` [[x, y], …] (its outline from the outer foot over the shoulder to the top's edge, the +x half), `under` [x, y] (the opening below), `half` (half its length),
 * `beds` [[x0, x1], …], `deep` (how far the mattresses' tops lie under the rim), `ribs` across each mattress. `look`: `shell`, `trim`, `pad`, `rest`, `mark`.
 */
export function crewBunkMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const n = noise3(seed + 3);
  const hull = hex(look.shell);
  const col = (p, k = 1) => scale3(hull, k * (0.97 + 0.05 * n(p[0] * 2, p[1] * 2, p[2] * 2)) * groundShade(p[1], 0.3, 0.8));
  const trim = hex(look.trim);
  const pads = cloth(seed, hex(look.pad), 0.4);
  const rest = cloth(seed + 5, hex(look.rest), 0.4);
  const outline = level === 0 ? g.shell : g.shell.filter((_, i) => i === 0 || i === g.shell.length - 1 || i % 2 === 1);
  const [ux, uy] = g.under;
  const hz = g.half;
  const top = outline[outline.length - 1][1];
  // Both flanks, from the floor over the shoulder to the top's edge.
  for (const s of [-1, 1]) {
    const rows = outline.map(([x, y]) => [[s * x, y, -s * hz], [s * x, y, s * hz]]);
    skin(m, rows, (p, nn, band) => (level === 0 && band === 1 ? scale3(trim, 1) : col(p, band === 0 ? 0.94 : 1.02)), { hard: outline.map((_, i) => i) });
    // The foot's inner side.
    quadN(m, [s * ux, 0, -hz], [s * ux, 0, hz], [s * ux, uy, hz], [s * ux, uy, -hz], [-s, 0, 0], (p) => col(p, 0.62));
  }
  quadN(m, [-ux, uy, -hz], [ux, uy, -hz], [ux, uy, hz], [-ux, uy, hz], [0, -1, 0], (p) => col(p, 0.5));
  // The two ends: the shell's section, drawn as strips beside and over the opening.
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) for (let i = 0; i < outline.length - 1; i++) {
      const [a, b] = [outline[i], outline[i + 1]];
      const inner = (y) => (y <= uy ? ux : 0);
      if (a[1] < uy && b[1] <= uy + 1e-6) quadN(m, [k * ux, a[1], s * hz], [k * a[0], a[1], s * hz], [k * b[0], b[1], s * hz], [k * inner(b[1]), b[1], s * hz], [0, 0, s], (p) => col(p, 0.96));
      else quadN(m, [0, a[1], s * hz], [k * a[0], a[1], s * hz], [k * b[0], b[1], s * hz], [0, b[1], s * hz], [0, 0, s], (p) => (level === 0 && i === 1 ? col(p, 0.96) : col(p, 0.99)));
    }
    if (level === 0) {
      // A locker's door in the end over the opening, with a grip and a mark.
      for (const k of [-1, 1]) {
        const [a, b] = [k * ux * 0.52 - 0.34, k * ux * 0.52 + 0.34];
        const z = s * (hz + 0.002);
        quadN(m, [a, uy + 0.035, z], [b, uy + 0.035, z], [b, top - 0.045, z], [a, top - 0.045, z], [0, 0, s], (p) => col(p, 0.8));
        quadN(m, [a + 0.008, uy + 0.043, z + s * 0.001], [b - 0.008, uy + 0.043, z + s * 0.001], [b - 0.008, top - 0.053, z + s * 0.001], [a + 0.008, top - 0.053, z + s * 0.001], [0, 0, s], (p) => col(p, 1.05));
        quadN(m, [k * ux * 0.52 - 0.06, uy + 0.1, z + s * 0.002], [k * ux * 0.52 + 0.06, uy + 0.1, z + s * 0.002], [k * ux * 0.52 + 0.06, uy + 0.12, z + s * 0.002], [k * ux * 0.52 - 0.06, uy + 0.12, z + s * 0.002], [0, 0, s], () => hex(look.mark));
      }
    }
  }
  // The top: a rim round the two mattresses and a ridge between them.
  const ex = outline[outline.length - 1][0];
  const rim = 0.05;
  if (level === 2) {
    quadN(m, [-ex, top, -hz], [ex, top, -hz], [ex, top, hz], [-ex, top, hz], [0, 1, 0], (p) => pads(p, 0.95));
    return Object.assign(fill(apart(m, layerStep(size, level)), size), g.boxes ? { boxes: g.boxes } : {});
  }
  const face = (a, b, c, d) => quadN(m, [a, top, c], [b, top, c], [b, top, d], [a, top, d], [0, 1, 0], (p) => col(p, 1.06));
  face(-ex, ex, -hz, -hz + rim);
  face(-ex, ex, hz - rim, hz);
  const xs = [-ex, ...g.beds.flat(), ex];
  for (let i = 0; i < xs.length; i += 2) face(xs[i], xs[i + 1], -hz + rim, hz - rim);
  for (const [a, b] of g.beds) {
    const y = top - g.deep;
    const [c, d] = [-hz + rim, hz - rim];
    // The hollow's sides run on below the mattress.
    for (const [x, w] of [[a, 1], [b, -1]]) quadN(m, [x, y - 0.05, c], [x, y - 0.05, d], [x, top, d], [x, top, c], [w, 0, 0], (p) => col(p, 0.55));
    for (const [z, w] of [[c, 1], [d, -1]]) quadN(m, [a, y - 0.05, z], [b, y - 0.05, z], [b, top, z], [a, top, z], [0, 0, w], (p) => col(p, 0.55));
    // Below the mattress a plain sheet, 3 cm wider than the hollow: no sun through the quilting's seams.
    quadN(m, [a - 0.03, y - 0.03, c - 0.03], [b + 0.03, y - 0.03, c - 0.03], [b + 0.03, y - 0.03, d + 0.03], [a - 0.03, y - 0.03, d + 0.03], [0, 1, 0], (p) => pads(p, 0.4));
    // The mattress in quilted panels, the headrest at −z.
    const head = c + 0.42;
    const k = level === 0 ? g.ribs : 1;
    const e = 0.012;
    for (let i = 0; i < k; i++) {
      const [p0, p1] = [head + ((d - head) * i) / k, head + ((d - head) * (i + 1)) / k];
      if (level === 0) {
        const lift = (x, z) => [x, y + 0.012, z];
        const [q0, q1, q2, q3] = [lift(a + e + 0.03, p0 + 0.03), lift(b - e - 0.03, p0 + 0.03), lift(b - e - 0.03, p1 - 0.03), lift(a + e + 0.03, p1 - 0.03)];
        const [o0, o1, o2, o3] = [[a - 0.004, y - 0.012, p0], [b + 0.004, y - 0.012, p0], [b + 0.004, y - 0.012, p1], [a - 0.004, y - 0.012, p1]];
        quadN(m, q0, q1, q2, q3, [0, 1, 0], (p) => pads(p, 1.04));
        for (const [u, v, w, x, nn] of [[o0, o1, q1, q0, [0, 1, -1]], [o1, o2, q2, q1, [1, 1, 0]], [o2, o3, q3, q2, [0, 1, 1]], [o3, o0, q0, q3, [-1, 1, 0]]]) quadN(m, u, v, w, x, nn, (p) => pads(p, 0.8));
      } else quadN(m, [a, y, p0], [b, y, p0], [b, y, p1], [a, y, p1], [0, 1, 0], (p) => pads(p, 1));
    }
    const rh = top - 0.002;
    quadN(m, [a + 0.02, rh, c + 0.02], [b - 0.02, rh, c + 0.02], [b - 0.02, rh - 0.008, head - 0.05], [a + 0.02, rh - 0.008, head - 0.05], [0, 1, 0], (p) => rest(p, 1.05));
    quadN(m, [a + 0.02, rh - 0.008, head - 0.05], [b - 0.02, rh - 0.008, head - 0.05], [b - 0.02, y - 0.014, head + 0.01], [a + 0.02, y - 0.014, head + 0.01], [0, 0.5, 1], (p) => rest(p, 0.85));
    for (const [x, w] of [[a + 0.02, -1], [b - 0.02, 1]]) quadN(m, [x, y - 0.014, c], [x, rh, c + 0.02], [x, rh - 0.008, head - 0.05], [x, y - 0.014, head + 0.01], [w, 0, 0], (p) => rest(p, 0.7));
  }
  return Object.assign(fill(apart(m, layerStep(size, level)), size), g.boxes ? { boxes: g.boxes } : {});
}
