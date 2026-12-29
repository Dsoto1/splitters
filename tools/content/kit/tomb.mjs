// The tomb (kit-prop type `tomb`, docs/CONTENT_PIPELINE.md, "Kit props"; the camp and vessel kit, 2026-12-27): what lies in
// cellars, crypts and treasuries: coins, a sack of them, candles burned down, a skull. Nothing burns and nothing glows here;
// the coins carry no head, no letters and no country's mark.

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { cross, norm } from '../env/mesh.mjs';
import { Mesh, bare, board, box, clamp01, groundShade, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { along, fan, fill, ringAt, skin, tube } from './vessel.mjs';

const turn = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];

// ---------------------------------------------------------------- coins

/** One coin lying at `c`, radius `r`, `t` thick, tipped by `tip` toward `yaw`: its edge, its face with a rim. */
function coin(m, c, r, t, tip, yaw, colour, sides) {
  const n = norm([Math.sin(yaw) * Math.sin(tip), Math.cos(tip), Math.cos(yaw) * Math.sin(tip)]);
  const u = norm([n[1], -n[0], 0]);
  const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const ring = (k, h) => Array.from({ length: sides }, (_, i) => { const a = (-i / sides) * Math.PI * 2; return [0, 1, 2].map((j) => c[j] + (u[j] * Math.cos(a) + v[j] * Math.sin(a)) * r * k + n[j] * h); });
  skin(m, [ring(1, 0), ring(1, t)], (p, q) => colour(p, 0.8), { wrap: true });
  fan(m, ring(1, t), n, (p, q, mid) => colour(p, mid ? 0.92 : 1.12));
}

/**
 * Coins in stacks, and a few beside them. Settings `g`: `stacks` [[x, z, how many], …] in metres, `coin` [radius, thickness],
 * `loose`. `look`: `metal`, `worn` (its darker tone in the hollows), `mixed` (every so often a coin of this one).
 */
export function coinsMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const [R, T] = g.coin;
  const [metal, worn] = [hex(look.metal), hex(look.worn)];
  const other = look.mixed ? hex(look.mixed) : metal;
  const n1 = noise3(seed + 9);
  const shine = (p, tone, base) => scale3(mix3(worn, base, clamp01(0.72 + n1(p[0] * 19, p[1] * 19, p[2] * 19) * 0.5)), tone * groundShade(p[1], 0.05, 0.75));
  const sides = [10, 8, 6][level];
  for (const [x, z, count] of g.stacks) {
    if (level > 0) {
      const top = count * T;
      const rows = level === 1 ? [0, top * 0.34, top * 0.67, top] : [0, top];
      skin(m, rows.map((y, i) => ringAt(R * (i % 2 ? 1.03 : 0.99), y, sides, x * 9).map((p) => [p[0] + x, p[1], p[2] + z])), (p, n, b) => shine(p, b % 2 ? 0.82 : 0.95, metal), { wrap: true, hard: [1, 2] });
      fan(m, ringAt(R * 0.99, top, sides, x * 9).map((p) => [p[0] + x, p[1], p[2] + z]), [0, 1, 0], (p) => shine(p, 1.1, metal));
      continue;
    }
    // Each coin sits a little off the one below, so that its edge catches the light and its shadow falls on the next. A dark
    // core stands inside, so that no light shines through between two coins.
    skin(m, [0, count * T - 0.004].map((y) => ringAt(R * 0.82, y, 6).map((p) => [p[0] + x, p[1], p[2] + z])), () => scale3(worn, 0.3), { wrap: true });
    let [ox, oz] = [0, 0];
    const rows = [];
    const tones = [];
    for (let k = 0; k < count; k++) {
      ox = ox * 0.75 + r.jitter(0.007);
      oz = oz * 0.75 + r.jitter(0.007);
      const a = r.range(0, 1);
      for (const y of [k * T + 0.0012, (k + 1) * T - 0.0012]) rows.push(ringAt(R, y, sides, a).map((p) => [p[0] + x + ox, p[1], p[2] + z + oz]));
      tones.push([r.chance(0.18) ? other : metal, r.range(0.86, 1.06)]);
    }
    skin(m, rows, (p, n, b) => (b % 2 ? shine(p, 0.42, metal) : shine(p, tones[b / 2][1] * 0.95, tones[b / 2][0])), { wrap: true, hard: rows.map((_, i) => i) });
    fan(m, rows[rows.length - 1], [0, 1, 0], (p, n, mid) => shine(p, mid ? 0.95 : 1.15, tones[count - 1][0]));
  }
  // The ones that slid off lie round the foot, one or two leaning on a stack.
  for (let i = 0; i < (level === 2 ? 0 : level === 1 ? Math.ceil(g.loose / 2) : g.loose); i++) {
    const [x, z, lean] = g.lying[i % g.lying.length];
    const base = r.chance(0.3) ? other : metal;
    const tip = lean ? 0.95 : r.range(0, 0.12);
    coin(m, [x, lean ? R * 0.62 : 0.001 + (i % 3) * 0.002, z], R * r.range(0.94, 1), T * 0.8, tip, lean ? Math.atan2(-x, -z) + Math.PI : r.range(0, 6), (p, t) => shine(p, t, base), level ? 6 : sides);
  }
  return level === 2 ? m : fill(m, size); // (from afar only the stacks are left, no wider than they are)
}

/**
 * A sack that fell over, tied at the neck and burst open there, its coins run out towards −x. Settings `g`: `coins` how many,
 * `coin` [radius, thickness]. `look`: `cloth`, `dirt`, `rope`, `metal`, `worn`.
 */
export function coinBagMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const [cloth, dirt, rope, metal, worn] = [look.cloth, look.dirt, look.rope, look.metal, look.worn].map(hex);
  const n1 = noise3(seed + 5);
  const n2 = noise3(seed + 29);
  const cols = [14, 9, 6][level];
  // Rows along the sack from its bottom (+x) to its open mouth: [x, half width, height].
  const rows = [[0.772, 0.1, 0.1], [0.755, 0.24, 0.23], [0.68, 0.335, 0.33], [0.5, 0.386, 0.392], [0.26, 0.388, 0.4], [0.06, 0.33, 0.352], [-0.09, 0.235, 0.265], [-0.175, 0.145, 0.185], [-0.215, 0.105, 0.145], [-0.26, 0.15, 0.2], [-0.315, 0.175, 0.225]];
  const use = level === 0 ? rows : level === 1 ? [0, 2, 4, 6, 8, 10].map((i) => rows[i]) : [0, 3, 6, 10].map((i) => rows[i]);
  const ring = ([x, hw, top], k = 1) => Array.from({ length: cols }, (_, i) => {
    const a = (-i / cols) * Math.PI * 2;
    // It lies on the ground: flat below, slack above; gathered in folds towards the neck.
    const gather = level === 0 ? clamp01((0.3 - x) / 0.45) * 0.07 * Math.cos(a * 7) : 0;
    const slack = level === 0 ? 0.03 * n1(x * 4, Math.cos(a) * 2, Math.sin(a) * 2) : 0;
    const f = k * (1 + gather + slack);
    const y = top / 2 + (Math.sin(a) * top) / 2 * f;
    return [x, Math.max(0.002, y), Math.cos(a) * hw * f];
  });
  const linen = (p) => scale3(mix3(cloth, dirt, clamp01(0.75 - p[1] * 3.2 + n1(p[0] * 5, p[1] * 5, p[2] * 5) * 0.5)), (1 + 0.1 * n2(p[0] * 21, p[1] * 21, p[2] * 21)) * groundShade(p[1], 0.16, 0.7));
  skin(m, use.map((q) => ring(q)), (p) => linen(p), { wrap: true });
  fan(m, ring(use[0]), [1, 0, 0], (p) => linen(p));
  // The mouth: its rim turned in, dark behind (the cloth runs on past the dark: no light through the corner).
  const mouth = ring(use[use.length - 1]);
  const inner = ring([-0.27, 0.12, 0.17]);
  skin(m, [mouth, inner, ring([-0.225, 0.115, 0.165])], (p, n, b) => scale3(linen(p), 0.45), { wrap: true });
  fan(m, ring([-0.262, 0.128, 0.178]), [-1, 0, 0], scale3(dirt, 0.12));
  if (level === 0) {
    const neck = ring([-0.212, 0.112, 0.152]);
    tube(m, neck.filter((_, i) => i % 2 === 0).map((p) => [p[0], p[1] + 0.003, p[2]]), 0.012, 4, (p) => scale3(rope, groundShade(p[1], 0.12, 0.7)), { closed: true });
  }
  const shine = (p, tone) => scale3(mix3(worn, metal, clamp01(0.7 + n2(p[0] * 9, p[1] * 9, p[2] * 9) * 0.5)), tone * groundShade(p[1], 0.05, 0.75));
  // (From afar the coins are one patch of their colour.)
  if (level === 2) fan(m, Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return [-w / 2 + 0.2 - Math.cos(a) * 0.2, 0.012, Math.sin(a) * 0.13]; }), [0, 1, 0], (p) => shine(p, 0.8));
  const [R, T] = g.coin;
  const count = level === 0 ? g.coins : level === 1 ? 6 : 0;
  // They ran out in a fan, thick at the mouth and thin at its end: the farthest one gives the piece its length.
  for (let i = 0; i < count; i++) {
    const t = i === 0 ? 1 : ((i + r.jitter(0.4)) / count) ** 0.85;
    const x = -0.33 - t * (0.4415 - R - 0.0005);
    const z = (r.jitter(1) * 0.75 + (i % 2 ? 0.25 : -0.25)) * (0.06 + 0.2 * t);
    const near = t < 0.3;
    coin(m, [x, near ? 0.012 + r.range(0, 0.02) : 0.001 + i * 0.0008, z], R, T, near ? r.range(0.15, 0.5) : r.range(0, 0.06), r.range(0, 6), (p, k) => shine(p, k), level ? 6 : 10);
  }
  return fill(m, size);
}

// ---------------------------------------------------------------- candles

/**
 * Candles stood together on a stone and burned down unevenly, wax run down their sides into one pool. Their wicks are out
 * (as the old ones' were). Settings `g`: `candles` [[x, z, radius, height], …] in metres; `flame` (its height, m): they burn instead, a still
 * flame on each and the wax warm under it, all of it painted: no light, no flicker. `look`: `wax`, `old` (wax gone brown), `warm` (under a flame).
 */
export function candlesMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const [wax, old] = [hex(look.wax), hex(look.old)];
  const n1 = noise3(seed + 3);
  const tone = (p, k) => scale3(mix3(wax, old, clamp01(0.45 - p[1] * 1.9 + n1(p[0] * 12, p[1] * 7, p[2] * 12) * 0.35)), k * groundShade(p[1], 0.06, 0.8));
  const warm = g.flame ? hex(look.warm ?? '#ffc872') : null;
  /** The wax of a candle `H` high: lit through from its flame, down to 7 cm under it. */
  const lit = (p, k, H) => (warm ? mix3(tone(p, k), warm, 0.72 * clamp01(1 - (H - p[1]) / 0.07) ** 1.5) : tone(p, k));
  const seg = [16, 9, 7][level];
  const pool = Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2; const k = level === 0 ? 0.88 + 0.12 * Math.abs(Math.cos(a * 2.5 + seed)) : 1; return [Math.cos(a) * w * 0.5 * k, 0, Math.sin(a) * d * 0.5 * k]; });
  skin(m, [pool, pool.map((p) => [p[0] * 0.9, 0.014, p[2] * 0.9])], (p) => tone(p, 0.95), { wrap: true, hard: [0, 1] });
  fan(m, pool.map((p) => [p[0] * 0.9, 0.014, p[2] * 0.9]), [0, 1, 0], (p) => tone(p, 0.98));
  for (const [x, z, R, H] of level === 2 ? g.candles.slice(0, 4) : g.candles) {
    const sides = [9, 6, 4][level];
    const a = r.range(0, 1);
    const at = (k, y, run) => ringAt((q) => R * k * (1 + (run && level === 0 ? 0.09 * Math.max(0, Math.cos(q * 3 + a * 9)) : 0)), y, sides, a).map((p) => [p[0] + x, p[1], p[2] + z]);
    if (level > 0) {
      skin(m, [at(1.08, 0.012), at(0.97, H)], (p) => lit(p, 1, H), { wrap: true });
      fan(m, at(0.97, H), [0, 1, 0], (p) => lit(p, 1.08, H));
      if (g.flame) flame(m, x, H - 0.004, z, g.flame, level);
      continue;
    }
    // Foot, shaft with the wax that ran, the lip, and the hollow the flame left.
    const lip = r.range(0.004, 0.012);
    skin(m, [at(1.22, 0), at(1.04, 0.035, true), at(1, H * 0.62, true), at(0.96, H, false)], (p) => lit(p, 1, H), { wrap: true });
    skin(m, [at(0.96, H), at(0.6, H - lip - 0.008), at(0, H - lip - 0.01)], (p, n, b) => lit(p, b || p[1] < H - 0.004 ? 0.92 : 1.12, H), { wrap: true, hard: [0] });
    const top = Math.min(H - lip - 0.008 + 0.028, h - 0.001);
    tube(m, [[x, H - lip - 0.01, z], [x + 0.004, top, z + 0.003]], [0.0045, 0.0035], 3, () => scale3(hex('#1c1611'), 1), { caps: false });
    if (g.flame) flame(m, x + 0.003, H - lip + 0.002, z + 0.002, g.flame, 0);
  }
  return fill(m, size);
}

/** A still flame, its foot at `y`: a drop, orange at its foot and tip, pale in its belly. Painted: it gives no light. (Its normals look up, so no side of it lies in shade.) */
function flame(m, x, y, z, high, level) {
  const sides = [6, 4, 3][level];
  const colours = [hex('#f08a2c'), hex('#ffe9b0'), hex('#ffd074'), hex('#ffa63c')];
  const rows = [[0.12, 0], [0.19, 0.26], [0.13, 0.6], [0, 1]].filter((_, i) => level < 2 || i !== 2);
  bare(m, () => {
    const ids = rows.map(([k, t], i) => Array.from({ length: k ? sides : 1 }, (_, s) => {
      const a = (s / sides) * Math.PI * 2;
      return m.vertex([x + Math.cos(a) * k * high, y + t * high, z + Math.sin(a) * k * high], [0, 1, 0], [0, 0], colours[t < 1 ? i : 3]);
    }));
    for (let i = 0; i + 1 < rows.length; i++) for (let s = 0; s < sides; s++) {
      const [a, b] = [ids[i][s], ids[i][(s + 1) % sides]];
      if (ids[i + 1].length === 1) m.tri(a, ids[i + 1][0], b);
      else m.quad(a, ids[i + 1][s], ids[i + 1][(s + 1) % sides], b);
    }
  });
}

// ---------------------------------------------------------------- the skull

/**
 * A skull without its lower jaw, resting on its teeth and looking to +x: brow, eye sockets, the nose's hole, cheekbones.
 * Settings `g`: `rows` [[height, back, front, half width], …] in metres. `look`: `bone`, `stain` (in its hollows).
 */
export function skullMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const [bone, stain] = [hex(look.bone), hex(look.stain)];
  const n1 = noise3(seed + 7);
  const half = [[0, 8, 17, 27, 37, 50, 70, 95, 122, 150], [0, 27, 55, 95, 137], [0, 45, 105]][level];
  const angles = [...half, 180, ...half.slice(1).reverse().map((a) => 360 - a)].map((a) => (a * Math.PI) / 180);
  const rows = level === 0 ? g.rows : level === 1 ? [0, 2, 3, 5, 7, 9, 10].map((i) => g.rows[i]) : [0, 3, 7, 10].map((i) => g.rows[i]);
  const hollow = (y, a) => {
    // How deep the bone dips here: 1 in an eye socket, less in the nose.
    const side = Math.abs(((a * 180) / Math.PI + 180) % 360 - 180);
    const eye = clamp01(1.75 - Math.hypot((side - 25) / 11, (y - 0.099) / 0.0165));
    const nose = clamp01(1.5 - Math.hypot(side / 7.5, (y - 0.064) / 0.0135)) * 0.62;
    return Math.max(eye, nose);
  };
  const P = rows.map(([y, back, front, hw]) => angles.map((a) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const mid = (front + back) / 2 - 0.012;
    const x = mid + (c > 0 ? front - mid : mid - back) * Math.sign(c) * Math.abs(c) ** 0.9;
    const z = hw * s * (c > 0.35 ? 1 - 0.1 * (c - 0.35) : 1);
    const dip = level === 0 ? hollow(y, a) * 0.036 : 0;
    return [x - dip * c, y, z - dip * s * 0.8];
  }));
  const colour = (p, n, b, c) => {
    const a = angles[c % angles.length];
    const dark = level === 0 ? hollow(p[1], a) : 0;
    // Teeth: every second column of the lowest band a shade darker, from the front to the cheeks.
    const tooth = level === 0 && b === 0 && Math.cos(a) > 0.4 ? (c % 2 ? 0.66 : 1.12) : 1;
    const base = mix3(bone, stain, clamp01(0.3 - p[1] * 1.3 + 0.32 * n1(p[0] * 17, p[1] * 17, p[2] * 17)));
    return scale3(mix3(base, scale3(stain, 0.1), clamp01(dark * 1.3)), tooth * groundShade(p[1], 0.04, 0.82));
  };
  skin(m, P, colour, { wrap: true, hard: level === 0 ? [1] : [] });
  const crown = rows[rows.length - 1];
  fan(m, P[P.length - 1], [0, 1, 0], (p) => colour(p, null, 9, 8), [(crown[1] + crown[2]) / 2, h, 0]);
  return fill(m, size);
}

// ---------------------------------------------------------------- the coffin

/** An outline drawn in by `k` metres on every side, all of it lying round the middle. */
const drawnIn = (ring, k, [w, , d], y) => ring.map(([x, z]) => [x * (1 - (2 * k) / w), y, z * (1 - (2 * k) / d)]);
/** The same with every edge moved in by exactly `o` metres (counter-clockwise outline), so that a bevel between the two is flat on every side. */
function bevelled(ring, o, y) {
  const N = ring.length;
  const edge = (i) => { const [a, b] = [ring[i], ring[(i + 1) % N]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, u: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; };
  return ring.map((_, i) => {
    const [e, f] = [edge((i + N - 1) % N), edge(i)];
    // (Inward of an edge that runs counter-clockwise is to its left.)
    const at = ({ a, u }) => [a[0] - u[1] * o, a[1] + u[0] * o];
    const [p, q] = [at(e), at(f)];
    const det = e.u[0] * f.u[1] - e.u[1] * f.u[0];
    const s = ((q[0] - p[0]) * f.u[1] - (q[1] - p[1]) * f.u[0]) / det;
    return [p[0] + e.u[0] * s, y, p[1] + e.u[1] * s];
  });
}
/** A rivet or a nail's head: a low point on four sides, standing on `c`, facing `n`; `u`: one way across it. */
function rivet(m, c, n, u, r, high, colour) {
  const v = cross(n, u);
  const at = (a, b, k) => [0, 1, 2].map((j) => c[j] + u[j] * a + v[j] * b + n[j] * k);
  const [q0, q1, q2, q3, top] = [at(r, 0, 0), at(0, r, 0), at(-r, 0, 0), at(0, -r, 0), at(0, 0, high)];
  for (const [a, b] of [[q0, q1], [q1, q2], [q2, q3], [q3, q0]]) triN(m, a, b, top, [0, 1, 2].map((j) => a[j] + b[j] - 2 * c[j] + n[j] * 0.001), colour);
}

/**
 * A coffin, shut: six walls of two boards each, widest at the shoulders (its head lies towards −z), iron on its corners, a
 * foot moulding, an overhanging lid with a bevel all round and battens nailed across its boards, rope handles. Settings
 * `g`: `side` [[x, z], …], its outline on the +x side from the head to the foot in metres; `panel` [how far the bevel
 * goes in, how high the lid's boards lie]; `battens` [z, …]; `handles` [how far from the shoulder to the foot, …];
 * `boxes`. `look`: `wood`, `dark` (its other tone), `iron`, `rope`.
 */
export function coffinMesh(seed, size, g, look, level) {
  const [, h] = size;
  const r = rng(seed);
  const m = new Mesh();
  const [wood, dark, iron, rope] = [look.wood, look.dark, look.iron, look.rope].map(hex);
  const n1 = noise3(seed + 3);
  // Counter-clockwise from above: up the +x side, back down the other.
  const outline = [...g.side, ...[...g.side].reverse().map(([x, z]) => [-x, z])];
  const N = outline.length;
  const ring = (k, y) => drawnIn(outline, k, size, y);
  const tones = Array.from({ length: 64 }, () => r.range(0.12, 0.62));
  const board1 = (b, c) => tones[(b * 7 + c * 3) % 64];
  const timber = (p, t, k = 1) => scale3(mix3(wood, dark, clamp01(t + 0.3 * n1(p[0] * 7, p[1] * 11, p[2] * 7))), k * groundShade(p[1], 0.22, 0.68));
  const all = (list) => list.map((_, i) => i);
  if (level === 0) {
    // (The moulding's slope runs on into the wall, and the wall down behind it: no light through the corner. The gap between two boards is a dark line.)
    const moulding = [ring(0.004, 0), ring(0.004, 0.036), ring(0.056, 0.064)];
    skin(m, moulding, (p, n, b, c) => timber(p, board1(b, c), 0.82), { wrap: true, seam: () => true, hard: all(moulding) });
    const walls = [ring(0.034, 0.03), ring(0.0305, 0.203), ring(0.0304, 0.209), ring(0.026, 0.372)];
    skin(m, walls, (p, n, b, c) => timber(p, board1(b + 3, c), b === 1 ? 0.28 : 1), { wrap: true, seam: () => true, hard: all(walls) });
  } else {
    const walls = [ring(0.012, 0), ring(0.026, 0.372)];
    skin(m, walls, (p, n, b, c) => timber(p, board1(b, c)), { wrap: true, seam: () => true });
  }
  // The lid: its lip under and round, then the bevel up to its boards.
  const [bevel, ry] = g.panel;
  const panel = bevelled(outline, bevel, ry);
  const lip = level === 0 ? [ring(0.024, 0.372), ring(0, 0.38), ring(0, 0.448), ring(0.014, 0.468)] : level === 1 ? [ring(0.024, 0.372), ring(0, 0.38), ring(0.004, 0.462)] : [ring(0.026, 0.372), ring(0.002, 0.4), ring(0.004, 0.462)];
  const lid = [...lip, panel];
  // (The grain runs round the lid's edge, and along its boards.)
  const round = [0];
  for (let c = 1; c <= N; c++) round.push(round[c - 1] + Math.hypot(outline[c % N][0] - outline[c - 1][0], outline[c % N][1] - outline[c - 1][1]));
  skin(m, lid, (p, n, b, c) => timber(p, board1(b === lid.length - 2 ? 11 : 9, c) * 0.8, b === 0 ? 0.4 : 1.06), { wrap: true, seam: () => true, hard: all(lid), lay: (row, c) => [round[c], row * 0.06] });
  along(m, [0, 0, 1], () => fan(m, panel, [0, 1, 0], (p) => timber(p, 0.3, 1.04), [0, ry, 0]));
  // How far the lid's boards reach at a height along it.
  const reach = (z) => { let best = 0; for (let i = 0; i < N; i++) { const [a, b] = [panel[i], panel[(i + 1) % N]]; if ((a[2] - z) * (b[2] - z) <= 0 && a[2] !== b[2]) best = Math.max(best, a[0] + ((b[0] - a[0]) * (z - a[2])) / (b[2] - a[2])); } return best; };
  if (level < 2) {
    const ends = [Math.min(...panel.map((p) => p[2])), Math.max(...panel.map((p) => p[2]))];
    if (level === 0) along(m, [0, 0, 1], () => box(m, [-g.board, ry - 0.004, ends[0] + 0.002], [g.board, ry + 0.007, ends[1] - 0.002], (p) => timber(p, 0.5, 1.02), ['ny']));
    for (const z of g.battens) {
      const x = Math.min(reach(z - 0.04), reach(z + 0.04)) - 0.012;
      box(m, [-x, ry, z - 0.04], [x, h - (level ? 0 : 0.004), z + 0.04], (p) => timber(p, 0.8, 0.95), ['ny']);
      if (level === 0) for (const k of [-0.82, -0.3, 0.3, 0.82]) rivet(m, [x * k, h - 0.004, z + (Math.abs(k) > 0.5 ? 0.016 : -0.016)], [0, 1, 0], [0, 0, 1], 0.01, 0.004, scale3(iron, 1.4));
    }
  }
  if (level === 0) {
    // Iron round every corner, a strap on either wall.
    const [lo, hi] = [ring(0.0325, 0.062), ring(0.0265, 0.362)];
    for (let c = 0; c < N; c++) {
      for (const [k, s] of [[(c + 1) % N, 1], [(c + N - 1) % N, -1]]) {
        const along = norm([lo[k][0] - lo[c][0], 0, lo[k][2] - lo[c][2]]);
        const out = norm([along[2] * s, 0, -along[0] * s]);
        const mid = (p) => [p[0] + along[0] * 0.021, p[1], p[2] + along[2] * 0.021];
        board(m, mid(lo[c]), mid(hi[c]), along, out, 0.042, 0.005, (p) => scale3(mix3(iron, [0.2, 0.08, 0.03], clamp01(0.25 + n1(p[0] * 13, p[1] * 9, p[2] * 13) * 0.6)), groundShade(p[1], 0.2, 0.75)), { ends: false });
      }
    }
    // Rope handles along both sides, let through the upper board.
    const [head, foot] = [g.side[1], g.side[2]];
    for (const s of [-1, 1]) {
      for (const t of g.handles) {
        const at = (q, y, o) => { const k = t + q / Math.hypot(foot[0] - head[0], foot[1] - head[1]); return [s * (head[0] + (foot[0] - head[0]) * k - 0.03 + o), y, head[1] + (foot[1] - head[1]) * k]; };
        tube(m, [at(-0.085, 0.3, -0.01), at(-0.075, 0.27, 0.018), at(-0.035, 0.225, 0.024), at(0.035, 0.225, 0.024), at(0.075, 0.27, 0.018), at(0.085, 0.3, -0.01)], 0.011, 4, (p, n, b) => scale3(rope, (b % 2 ? 0.85 : 1) * groundShade(p[1], 0.3, 0.8)));
      }
    }
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

// ---------------------------------------------------------------- the chest

/**
 * A strongbox with a round lid, shut and locked, its front towards +z: planks with a gap between any two, a plinth, iron
 * bands that run up the front, over the lid and down the back, a hasp with a padlock, a drop handle at either end.
 * Settings `g`: `bands` [[x, half its width], …] on the +x side (both sides have them), `boards` how many high, `staves`
 * across the lid. `look`: `wood`, `dark` (its other tone), `iron`, `rust` 0–1, `lock`.
 */
export function chestMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const [wood, dark, iron, lock] = [look.wood, look.dark, look.iron, look.lock].map(hex);
  const n1 = noise3(seed + 3);
  const X = w / 2;
  const [back, front] = [-d / 2 + 0.013, d / 2 - 0.045]; // (the lock stands out in front, the bands at the back)
  const mid = (front + back) / 2;
  const deep = (front - back) / 2;
  const [foot, rim, spring] = [0.05, 0.47, 0.53]; // the plinth's top, where the lid begins, where its round begins
  const tones = Array.from({ length: 32 }, () => r.range(0.08, 0.6));
  const timber = (p, t, k = 1) => scale3(mix3(wood, dark, clamp01(t + 0.3 * n1(p[0] * 6, p[1] * 12, p[2] * 8))), k * groundShade(p[1], 0.2, 0.68));
  const metal = (p, k = 1) => scale3(mix3(iron, [0.17, 0.065, 0.025], clamp01(look.rust * (0.55 + 0.9 * n1(p[0] * 11, p[1] * 11, p[2] * 11)))), k * groundShade(p[1], 0.12, 0.75));
  // The box leans out a little towards its rim.
  const lean = (y) => 0.9 + 0.1 * clamp01(y / rim);
  const wall = (y, k = 0) => { const [x, z] = [(X - 0.03) * lean(y) - k, deep * lean(y) - k]; return [[x, y, mid - z], [x, y, mid + z], [-x, y, mid + z], [-x, y, mid - z]]; };
  const rows = [];
  const tone = [];
  const row = (y, k, t, shade) => { rows.push(wall(y, k)); tone.push([t, shade]); };
  if (level === 0) {
    const plinth = [wall(0, -0.012), wall(foot - 0.014, -0.012), wall(foot + 0.008, 0.016)]; // (its slope runs on into the wall, the wall down behind it)
    skin(m, plinth, (p, n, b, c) => timber(p, 0.85, b ? 1 : 0.85), { wrap: true, seam: () => true, hard: [0, 1, 2] });
    row(foot - 0.025, 0, 0.2, 1);
    for (let b = 0; b < g.boards; b++) {
      const [y0, y1] = [b, b + 1].map((k) => foot + ((rim - foot) * k) / g.boards);
      if (b) { row(y0 - 0.003, 0, 0.9, 0.3); row(y0 + 0.003, 0, tones[b], 1); } else tone[tone.length - 1] = [tones[0], 1];
      if (b === g.boards - 1) row(y1, 0, 0, 1);
    }
  } else { row(0, 0, 0.35, 1); row(rim, 0, 0, 1); }
  skin(m, rows, (p, n, b, c) => timber(p, tone[b][0] + (c % 2 ? 0.1 : 0), tone[b][1]), { wrap: true, seam: () => true, hard: rows.map((_, i) => i) });
  // The lid: a rim that shuts over the box, then staves on a round.
  const staves = [g.staves, 5, 3][level];
  const over = 0.012;
  const [lx, lz, high] = [X - 0.003, deep + over, h - spring - 0.012];
  const arc = (k, o = 0) => { const a = (k / staves) * Math.PI; return [spring + Math.sin(a) * (high + o), mid + Math.cos(a) * (lz + o)]; };
  const rimAt = (y, k = 0) => [[lx - k, y, mid - lz + k], [lx - k, y, mid + lz - k], [-lx + k, y, mid + lz - k], [-lx + k, y, mid - lz + k]];
  skin(m, level === 0 ? [rimAt(rim - 0.006, 0.02), rimAt(rim), rimAt(spring)] : [rimAt(rim), rimAt(spring)], (p, n, b) => timber(p, 0.75, level === 0 && b === 0 ? 0.35 : 1), { wrap: true, seam: () => true, hard: [0, 1, 2] });
  for (let k = 0; k < staves; k++) {
    // (k = 0 springs from the front.)
    const gap = level === 0 ? 0.03 : 0;
    const [[y0, z0], [y1, z1]] = [arc(k + (k ? gap : 0)), arc(k + 1 - (k < staves - 1 ? gap : 0))];
    const want = [0, y1 + y0 - 2 * spring, z0 + z1 - 2 * mid];
    quadN(m, [lx, y0, z0], [-lx, y0, z0], [-lx, y1, z1], [lx, y1, z1], want, (p) => timber(p, tones[(k * 5 + 3) % 32], 1.05));
    if (gap && k < staves - 1) { const [y2, z2] = arc(k + 1 + gap); quadN(m, [lx, y1, z1], [-lx, y1, z1], [-lx, y2, z2], [lx, y2, z2], want, (p) => timber(p, 0.95, 0.28)); }
  }
  for (const s of [-1, 1]) {
    const end = Array.from({ length: staves + 1 }, (_, k) => arc(k)).map(([y, z]) => [s * lx, y, z]);
    for (let k = 0; k < staves; k++) triN(m, end[k], end[k + 1], [s * lx, spring, mid], [s, 0, 0], (p) => timber(p, 0.55 + (Math.floor((p[1] - spring) / 0.09) % 2 ? 0.15 : 0), 0.96));
  }
  // Iron: every band is one strip, up the front, over the lid and down the back; those at the ends only cross the lid.
  const t = 0.012;
  for (const [x0, half, whole] of level === 2 ? [] : g.bands) {
    for (const s of [-1, 1]) {
      const path = [];
      const at = (y, z, ny, nz) => path.push([y + ny * t, z + nz * t]);
      if (whole) { at(foot, mid + deep * lean(foot), 0, 1); at(rim - 0.004, mid + deep, 0, 1); at(rim, mid + lz, 0, 1); }
      const n = staves;
      if (!whole) at(rim + 0.004, mid + lz, 0, 1);
      for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI; path.push([spring + Math.sin(a) * (high + t), mid + Math.cos(a) * (lz + t)]); }
      if (!whole) at(rim + 0.004, mid - lz, 0, -1);
      if (whole) { at(rim, mid - lz, 0, -1); at(rim - 0.004, mid - deep, 0, -1); at(foot, mid - deep * lean(foot), 0, -1); }
      const [a, b] = [s * x0 - half, s * x0 + half];
      const P = path.map(([y, z]) => [[a, y, z], [b, y, z]]);
      // The band's underside, square to it at every bend.
      const across = path.slice(1).map(([y, z], k) => norm([0, path[k][1] - z, y - path[k][0]]));
      const under = path.map(([y, z], k) => { const [p, q] = [across[Math.max(0, k - 1)], across[Math.min(across.length - 1, k)]]; const n = norm([0, p[1] + q[1], p[2] + q[2]]); return [y - n[1] * t, z - n[2] * t]; });
      for (let k = 0; k + 1 < P.length; k++) {
        const [p, q] = [P[k], P[k + 1]];
        const out = [0, q[0][2] < p[0][2] ? p[0][2] - q[0][2] : 0.001, q[0][1] - p[0][1]];
        quadN(m, p[0], p[1], q[1], q[0], out, (c) => metal(c));
        if (level > 0) continue;
        // Its two edges, down to the wood.
        const nl = norm(out);
        for (const e of [0, 1]) quadN(m, p[e], q[e], [q[e][0], ...under[k + 1]], [p[e][0], ...under[k]], [e ? 1 : -1, 0, 0], (v) => metal(v, 0.8));
        if (whole ? k % 2 === 0 : k % 2 === 1) { const c = [0, 1, 2].map((j) => (p[0][j] + p[1][j] + q[0][j] + q[1][j]) / 4); if (Math.hypot(q[0][1] - p[0][1], q[0][2] - p[0][2]) > 0.03) rivet(m, c, nl, [1, 0, 0], 0.011, 0.006, (v) => metal(v, 1.35)); }
      }
    }
  }
  if (level === 2) return fill(m, size);
  // The hasp comes down from the lid over a plate, a padlock hangs in its staple.
  const face = mid + deep;
  const brass = (p, k = 1) => scale3(lock, k * (0.9 + 0.25 * n1(p[0] * 15, p[1] * 15, p[2] * 15)));
  box(m, [-0.075, 0.3, face - 0.02], [0.075, 0.445, face + 0.008], (p) => metal(p), ['nz']);
  box(m, [-0.027, 0.4, face], [0.027, spring + 0.03, face + over + 0.012], (p) => metal(p, 1.1), ['nz']);
  const z1 = d / 2;
  box(m, [-0.045, 0.285, z1 - 0.032], [0.045, 0.372, z1], (p) => brass(p), level ? ['nz'] : []);
  if (level === 0) {
    box(m, [-0.008, 0.31, z1 - 0.004], [0.008, 0.342, z1 + 0.0008], [0.012, 0.01, 0.008], ['nz']);
    tube(m, [[-0.028, 0.37, z1 - 0.016], [-0.026, 0.405, z1 - 0.016], [0, 0.422, z1 - 0.016], [0.026, 0.405, z1 - 0.016], [0.028, 0.37, z1 - 0.016]], 0.0075, 4, (p) => metal(p, 1.3));
    for (const [x, y] of [[-0.06, 0.315], [0.06, 0.315], [-0.06, 0.43], [0.06, 0.43]]) rivet(m, [x, y, face + 0.008], [0, 0, 1], [1, 0, 0], 0.009, 0.005, (p) => metal(p, 1.35));
    // A drop handle at either end, on two eyes.
    for (const s of [-1, 1]) {
      const x = (y, o) => s * ((X - 0.03) * lean(y) + o);
      for (const z of [-0.075, 0.075]) box(m, [Math.min(x(0.36, 0), x(0.36, 0.022)), 0.335, mid + z - 0.016], [Math.max(x(0.36, 0), x(0.36, 0.022)), 0.372, mid + z + 0.016], (p) => metal(p), [s > 0 ? 'nx' : 'px']);
      tube(m, [[x(0.35, 0.013), 0.352, mid - 0.075], [x(0.28, 0.016), 0.28, mid - 0.066], [x(0.26, 0.017), 0.256, mid], [x(0.28, 0.016), 0.28, mid + 0.066], [x(0.35, 0.013), 0.352, mid + 0.075]], 0.009, 4, (p) => metal(p, 1.15));
    }
  }
  return fill(m, size);
}
