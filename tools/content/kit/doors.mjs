// Door leaves (kit-prop kind `doorleaf`, families kit.door.leaf_*; docs/design/2026-12-28-modular-doors.md): what swings
// in a doorway, without its frame, for the doors that are put together from parts (the owner's MODULAR-DOORS, 28 December
// 2026). All generated here from seeds: nothing downloaded, nothing drawn from a photograph.
//
// A LEAF (`doorleaf`) stands in the plane z = 0, centred like every kit piece: its HINGE EDGE IS AT x = −w/2, its latch edge at
// x = +w/2, its foot at y = 0. Both faces are alike, mirrored through the leaf (z → −z), so the same leaf turned half round is
// the other hand's: one model hangs on either post, and the two leaves of a double door are one model twice. It comes without
// its handle and its great hinges, which are pieces of their own, so a door's hardware can be changed. All leaves are 8 cm thick:
// 'dorm' (framed, six raised panels, a kick plate; the rail at 1.68–1.86 m is left plain for the room's number; with `glass` the four panels over the lock rail are frosted panes), 'entrance'
// (framed oak planks, a small barred window), 'chapel' (planks under half an arch that springs at `spring`: a round head where
// the leaf rises above that by its width, a pointed one where it rises higher; a nailed border along the curve), 'gym' (a steel frame round one tall pane and a panel),
// 'utility' (sheet steel, two pressed fields, a louvred vent).
//
// HARDWARE (`doorhardware`, kit.hardware.*) sits on both faces of an 8 cm leaf, in one piece; y = 0 is the door's foot, z = 0 the
// leaf's middle. From the hinge edge (x = 0, reaching to +x): 'straps' (three plain ones), 'straps_chapel' (two great ones with
// scrolls), 'straps_gothic' (the same lower down, under an arch that springs at 1 m). From the latch edge (x = 0, reaching to −x, so one piece fits every width): 'knob', 'ring', 'pull', 'lever',
// 'push_bar'. Parts of a door only: MapMaker doesn't offer them by themselves (content/retiredProps.ts).
//
// Level 1 keeps panels, straps and panes as flat fields; level 2 is a slab in a few fields of colour.

import { rng } from '../env/rng.mjs';
import { Mesh, bare, clamp01, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { woodTone } from './crate.mjs';

const FRONT = [0, 0, 1];
/** Every leaf from face to face, m: its hardware is made to sit on it. */
const THICK = 0.08;

/** Draws `half` (everything at z ≥ 0) on `m`, and once more mirrored to z ≤ 0. */
function bothFaces(m, half) {
  const h = new Mesh();
  half(h);
  for (const side of [1, -1]) {
    const from = m.vertexCount;
    const f = new Mesh();
    f.append(h);
    if (side < 0) {
      for (let i = 2; i < f.P.length; i += 3) {
        f.P[i] = -f.P[i];
        f.N[i] = -f.N[i];
      }
      for (let i = 0; i < f.I.length; i += 3) [f.I[i + 1], f.I[i + 2]] = [f.I[i + 2], f.I[i + 1]];
    }
    m.append(f);
    for (const [a, b] of h.bare ?? []) (m.bare ??= []).push([a + from, b + from]);
  }
}

/** A flat field [x0, x1] × [y0, y1] at `z`, facing out. */
const field = (m, x0, x1, y0, y1, z, colour) => quadN(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], FRONT, colour);

/** The four slopes between an outer rectangle at `z0` and one drawn in by `inset` at `z1` (a moulding, a bevel). */
function slopes(m, x0, x1, y0, y1, z0, inset, z1, colour) {
  const o = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const i = [[x0 + inset, y0 + inset], [x1 - inset, y0 + inset], [x1 - inset, y1 - inset], [x0 + inset, y1 - inset]];
  for (let k = 0; k < 4; k++) {
    const l = (k + 1) % 4;
    quadN(m, [...o[k], z0], [...o[l], z0], [...i[l], z1], [...i[k], z1], FRONT, colour);
  }
}

/** A raised block: its field at `z1`, sides down to `z0`, bevelled by `inset`. */
function raised(m, x0, x1, y0, y1, z0, z1, inset, colour) {
  slopes(m, x0, x1, y0, y1, z0, inset, z1, colour);
  field(m, x0 + inset, x1 - inset, y0 + inset, y1 - inset, z1, colour);
}

/** The leaf's four edges (its foot left out), from z = 0 to its face at `z`: `bothFaces` makes them whole. */
function edges(m, w, h, z, colour) {
  const X = w / 2;
  quadN(m, [-X, 0, 0], [-X, h, 0], [-X, h, z], [-X, 0, z], [-1, 0, 0], colour);
  quadN(m, [X, 0, 0], [X, h, 0], [X, h, z], [X, 0, z], [1, 0, 0], colour);
  quadN(m, [-X, h, 0], [X, h, 0], [X, h, z], [-X, h, z], [0, 1, 0], colour);
}

/** Bare metal in vertex colours: lit from above, a bright glint where the surface looks up and out. */
const metal = (c, shine = 0.35) => (p, n) => {
  const up = clamp01(n[1] * 0.75 + Math.abs(n[2]) * 0.45 - n[0] * 0.2);
  return mix3(scale3(c, 0.55 + 0.6 * up), [1, 1, 1], shine * up ** 6);
};

/** A turned piece about the axis z through (cx, cy): the profile [[radius, z], …] outward, smooth but for the rows in `hard`. */
function turned(m, cx, cy, profile, seg, colour, hard = []) {
  const normals = profile.slice(1).map(([r1, z1], i) => {
    const [r0, z0] = profile[i];
    const L = Math.hypot(r1 - r0, z1 - z0) || 1;
    return [(z1 - z0) / L, -(r1 - r0) / L];
  });
  for (let b = 0; b < normals.length; b++) {
    const nAt = (row) => {
      const other = row === b ? b - 1 : b + 1;
      if (hard.includes(row) || !normals[other]) return normals[b];
      const n = [normals[b][0] + normals[other][0], normals[b][1] + normals[other][1]];
      const L = Math.hypot(n[0], n[1]) || 1;
      return [n[0] / L, n[1] / L];
    };
    const ring = (row) => {
      const [r, z] = profile[row];
      const [nr, nz] = nAt(row);
      return Array.from({ length: seg + 1 }, (_, s) => {
        const a = (s / seg) * Math.PI * 2;
        const p = [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z];
        const n = [Math.cos(a) * nr, Math.sin(a) * nr, nz];
        return m.vertex(p, n, [0, 0], colour(p, n));
      });
    };
    const [lo, hi] = [ring(b), ring(b + 1)];
    for (let s = 0; s < seg; s++) {
      if (profile[b][0] > 1e-6) m.tri(lo[s], lo[s + 1], hi[s + 1]);
      if (profile[b + 1][0] > 1e-6) m.tri(lo[s], hi[s + 1], hi[s]);
    }
  }
}

/** A ridged strip along the polyline `pts` ([[x, y], …]), `wide` at its start and `narrow` at its end, its spine `rise` over `z`. */
function strap(m, pts, wide, narrow, z, rise, colour, { point = 0 } = {}) {
  const n = pts.length;
  const sideAt = (i) => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(n - 1, i + 1)]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  };
  const rail = pts.map(([x, y], i) => {
    const w = (wide + ((narrow - wide) * i) / (n - 1)) / 2;
    const [sx, sy] = sideAt(i);
    return { l: [x + sx * w, y + sy * w, z], r: [x - sx * w, y - sy * w, z], s: [x, y, z + rise] };
  });
  for (let i = 0; i + 1 < n; i++) {
    const [a, b] = [rail[i], rail[i + 1]];
    quadN(m, a.l, b.l, b.s, a.s, FRONT, colour);
    quadN(m, a.r, b.r, b.s, a.s, FRONT, colour);
  }
  // Its forged point: a leaf shape past the end.
  if (point) {
    const e = pts[n - 1];
    const [sx, sy] = sideAt(n - 1);
    const [dx, dy] = [sy, -sx];
    const at = (d, s, up) => [e[0] + dx * d + sx * s, e[1] + dy * d + sy * s, z + up];
    const spine = at(point * 0.45, 0, rise);
    const rim = [at(0, -narrow / 2, 0), at(point * 0.4, -point * 0.36, 0), at(point, 0, 0), at(point * 0.4, point * 0.36, 0), at(0, narrow / 2, 0), at(0, 0, rise)];
    for (let k = 0; k < rim.length; k++) triN(m, rim[k], rim[(k + 1) % rim.length], spine, FRONT, colour);
  }
}

/** A nail's head: a low four-sided point. */
function stud(m, x, y, z, r, colour) {
  const rim = [[x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z]];
  for (let k = 0; k < 4; k++) triN(m, rim[k], rim[(k + 1) % 4], [x, y, z + r * 0.8], FRONT, colour);
}

/** A ring handle hanging from its plate, a keyhole's plate under it. */
function ringHandle(m, x, y, z, colour, fine) {
  raised(m, x - 0.05, x + 0.05, y - 0.07, y + 0.07, z, z + 0.012, 0.012, colour);
  const n = fine ? 10 : 6;
  const pts = Array.from({ length: n + 1 }, (_, i) => [x + Math.sin((i / n) * Math.PI * 2) * 0.07, y - 0.055 + Math.cos((i / n) * Math.PI * 2) * 0.07]);
  strap(m, pts, 0.024, 0.024, z + 0.018, 0.012, colour);
  if (fine) raised(m, x - 0.022, x + 0.022, y - 0.24, y - 0.16, z, z + 0.008, 0.008, colour);
}

/** Three butt hinges on the hinge edge: the knuckle of each, a six-sided pin seen from the face. */
function butts(m, w, z, ys, colour) {
  const x = -w / 2;
  for (const y of ys) {
    const [y0, y1] = [y - 0.06, y + 0.06];
    const s = [[x, z], [x + 0.004, z + 0.012], [x + 0.022, z + 0.012], [x + 0.028, z]];
    for (let k = 0; k < 3; k++) quadN(m, [s[k][0], y0, s[k][1]], [s[k + 1][0], y0, s[k + 1][1]], [s[k + 1][0], y1, s[k + 1][1]], [s[k][0], y1, s[k][1]], [k - 1, 0, 0.7], colour);
    for (const [yy, up] of [[y0, -1], [y1, 1]]) quadN(m, ...s.map(([a, b]) => [a, yy, b]), [0, up, 0], colour);
  }
}

// ---------------------------------------------------------------- the leaves

/** The two rows of panels over the lock rail: where a half-glazed leaf has its panes. */
const LIGHTS = [[1.15, 1.68], [1.86, 2.36]];
/** Frosted glass: pale and even, a little lighter toward its top. No gleam: it scatters what falls on it. */
const frosted = (c, y0, y1) => (p) => scale3(c, 0.86 + 0.14 * clamp01((p[1] - y0) / (y1 - y0)));

/** A frosted pane in its bead, in place of a raised panel. Drawn on the leaf, not a hole in it: nothing is seen through it. */
function frostedLight(m, x0, x1, y0, y1, z, fine, bead, glass) {
  const inset = fine ? 0.03 : 0.04;
  slopes(m, x0, x1, y0, y1, z, inset, z - 0.016, bead);
  bare(m, () => field(m, x0 + inset, x1 - inset, y0 + inset, y1 - inset, z - 0.016, frosted(glass, y0, y1)));
}

function dorm(m, ctx) {
  const { w, h, z, level, wood, tone, brass, look } = ctx;
  const X = w / 2;
  const fine = level === 0;
  const [st, mid] = [0.17, 0.15];
  const rails = [[0, 0.24], [0.95, 1.15], [1.68, 1.86], [2.36, h]];
  edges(m, w, h, z, tone(scale3(wood, 0.8), 1));
  if (level >= 2) {
    field(m, -X, X, 0, h, z, scale3(wood, 0.92));
    if (look.glass) bare(m, () => LIGHTS.forEach(([a, b]) => field(m, -X + st, X - st, a, b, z + 0.004, frosted(hex(look.glass), a, b))));
    return;
  }
  field(m, -X, -X + st, 0, h, z, tone(wood, 2));
  field(m, X - st, X, 0, h, z, tone(wood, 3));
  rails.forEach(([a, b], i) => field(m, -X + st, X - st, a, b, z, tone(wood, 4 + i)));
  for (let r = 0; r < 3; r++) {
    const [a, b] = [rails[r][1], rails[r + 1][0]];
    field(m, -mid / 2, mid / 2, a, b, z, tone(wood, 8 + r));
    for (const [x0, x1] of [[-X + st, -mid / 2], [mid / 2, X - st]]) {
      if (r && look.glass) {
        frostedLight(m, x0, x1, a, b, z, fine, scale3(wood, 0.6), hex(look.glass));
        continue;
      }
      const c = tone(scale3(wood, 0.94), 12 + r * 2 + (x0 > 0 ? 1 : 0));
      const deep = (p) => scale3(c(p), 0.62);
      if (fine) {
        slopes(m, x0, x1, a, b, z, 0.022, z - 0.018, deep);
        slopes(m, x0 + 0.022, x1 - 0.022, a + 0.022, b - 0.022, z - 0.018, 0.05, z - 0.006, c);
        field(m, x0 + 0.072, x1 - 0.072, a + 0.072, b - 0.072, z - 0.006, c);
      } else {
        slopes(m, x0, x1, a, b, z, 0.05, z - 0.016, deep);
        field(m, x0 + 0.05, x1 - 0.05, a + 0.05, b - 0.05, z - 0.016, c);
      }
    }
  }
  bare(m, () => {
    const c = metal(brass);
    if (fine) {
      butts(m, w, z, [0.3, h / 2, h - 0.3], c);
      // A kick plate along the foot.
      raised(m, -X + 0.06, X - 0.06, 0.035, 0.2, z, z + 0.004, 0.004, c);
    } else {
      field(m, -X + 0.06, X - 0.06, 0.035, 0.2, z + 0.004, scale3(brass, 0.95));
    }
  });
}

/**
 * Planks from x0 to x1 with a groove between them; their tops at `top(x)`, or one height. `shut`: the grooves' ends are closed, for planks
 * set in a frame. (Open, one saw through the hollow leaf there: a row of light dots under the entrance's top rail.)
 */
function planks(m, x0, x1, y0, top, z, n, wood, tone, { groove = 0.012, deep = 0.012, bends = null, k0 = 20, shut = false } = {}) {
  const topOf = typeof top === 'function' ? top : () => top;
  const step = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const [a, b] = [x0 + step * i, x0 + step * (i + 1)];
    const [ga, gb] = [i ? groove : 0, i < n - 1 ? groove : 0];
    const c = tone(wood, k0 + i);
    const dark = (p) => scale3(c(p), 0.5);
    // The plank's face: its foot, then its top from right to left along the curve.
    const xs = [b - gb, ...(bends ?? []).filter((x) => x > a + ga + 1e-4 && x < b - gb - 1e-4).sort((p, q) => q - p), a + ga];
    const P = [[a + ga, y0, z], [b - gb, y0, z], ...xs.map((x) => [x, topOf(x), z])];
    for (let k = 1; k + 1 < P.length; k++) triN(m, P[0], P[k], P[k + 1], FRONT, c);
    if (ga) quadN(m, [a, y0, z - deep], [a + ga, y0, z], [a + ga, topOf(a + ga), z], [a, topOf(a), z - deep], [-1, 0, 1], dark);
    if (gb) quadN(m, [b - gb, y0, z], [b, y0, z - deep], [b, topOf(b), z - deep], [b - gb, topOf(b - gb), z], [1, 0, 1], dark);
    if (!shut || !gb) continue;
    triN(m, [b - gb, y0, z], [b, y0, z - deep], [b + groove, y0, z], [0, 1, 0], dark);
    triN(m, [b - gb, topOf(b - gb), z], [b + groove, topOf(b + groove), z], [b, topOf(b), z - deep], [0, -1, 0], dark);
  }
}

function entrance(m, ctx) {
  const { w, h, z, level, wood, tone, iron } = ctx;
  const X = w / 2;
  const fine = level === 0;
  const st = 0.13;
  edges(m, w, h, z, tone(scale3(wood, 0.78), 1));
  if (level >= 2) {
    field(m, -X, X, 0, h, z, scale3(wood, 0.9));
    bare(m, () => field(m, -0.17, 0.17, 1.52, 1.94, z + 0.004, scale3(iron, 0.9)));
    return;
  }
  const inner = z - 0.016;
  field(m, -X, -X + st, 0, h, z, tone(wood, 2));
  field(m, X - st, X, 0, h, z, tone(wood, 3));
  field(m, -X + st, X - st, 0, 0.22, z, tone(wood, 4));
  field(m, -X + st, X - st, h - 0.16, h, z, tone(wood, 5));
  slopes(m, -X + st, X - st, 0.22, h - 0.16, z, 0.012, inner, tone(scale3(wood, 0.55), 6));
  if (fine) planks(m, -X + st + 0.012, X - st - 0.012, 0.232, h - 0.172, inner, 6, wood, tone, { shut: true });
  else field(m, -X + st + 0.012, X - st - 0.012, 0.232, h - 0.172, inner, tone(wood, 20));
  bare(m, () => {
    const c = metal(iron, 0.12);
    // A small window with a grate, at eye height.
    const [gx0, gx1, gy0, gy1] = [-0.13, 0.13, 1.56, 1.9];
    raised(m, gx0 - 0.045, gx1 + 0.045, gy0 - 0.045, gy1 + 0.045, inner, z + 0.006, 0.01, c);
    field(m, gx0, gx1, gy0, gy1, z + 0.01, (p) => mix3([0.012, 0.016, 0.022], [0.05, 0.065, 0.085], clamp01((p[1] - gy0) / (gy1 - gy0))));
    if (fine) {
      for (const x of [gx0 + 0.087, gx1 - 0.087]) strap(m, [[x, gy0], [x, gy1]], 0.026, 0.026, z + 0.014, 0.012, c);
      strap(m, [[gx0, (gy0 + gy1) / 2], [gx1, (gy0 + gy1) / 2]], 0.026, 0.026, z + 0.016, 0.014, c);
    }
    if (fine) butts(m, w, z, [0.3, h / 2, h - 0.3], c);
    if (fine) for (const x of [-X + 0.065, X - 0.065]) for (const y of [0.11, h - 0.08]) stud(m, x, y, z, 0.018, scale3(iron, 1.7));
  });
}

/**
 * The arc a leaf under an arch ends on: from its hinge edge at `spring` to its latch edge at the leaf's height, upright where it
 * springs. As high above `spring` as the leaf is wide it is half a round head; higher, half a pointed one, whose middle lies past
 * the latch edge. `r` its radius, `x` its middle (its height is `spring`), `turn` the angle it goes through, `top` its height at an x.
 */
const headArc = (w, h, spring) => {
  const r = (w * w + (h - spring) ** 2) / (2 * w);
  const x = r - w / 2;
  return { r, x, turn: Math.acos((r - w) / r), top: (at) => spring + Math.sqrt(Math.max(0, r * r - (x - at) ** 2)) };
};

function chapel(m, ctx) {
  const { w, h, z, level, wood, tone, iron, spring } = ctx;
  const X = w / 2;
  const { r, x: mid, turn, top } = headArc(w, h, spring);
  const fine = level === 0;
  // The curve in steps of its angle, so it is as round at the hinge as at the crown.
  const n = [9, 5, 3][level];
  const curve = Array.from({ length: n + 1 }, (_, i) => mid - r * Math.cos((i / n) * turn));
  const along = (x) => {
    // (On the drawn polygon, not the circle: planks that end between two corners share its edge.)
    const i = Math.min(n - 1, Math.max(0, curve.findIndex((c, k) => k < n && x <= curve[k + 1] + 1e-9)));
    const t = (x - curve[i]) / (curve[i + 1] - curve[i]);
    return top(curve[i]) + (top(curve[i + 1]) - top(curve[i])) * t;
  };
  const edge = tone(scale3(wood, 0.72), 1);
  quadN(m, [-X, 0, 0], [-X, spring, 0], [-X, spring, z], [-X, 0, z], [-1, 0, 0], edge);
  quadN(m, [X, 0, 0], [X, top(X), 0], [X, top(X), z], [X, 0, z], [1, 0, 0], edge);
  for (let i = 0; i < n; i++) quadN(m, [curve[i], top(curve[i]), 0], [curve[i + 1], top(curve[i + 1]), 0], [curve[i + 1], top(curve[i + 1]), z], [curve[i], top(curve[i]), z], [-1, 1, 0], edge);
  planks(m, -X, X, 0, along, z, [7, 1, 1][level], wood, tone, { bends: curve.slice(1, -1) });
  if (level >= 2) {
    return;
  }
  // A border board along the curve, nailed: from the springing to the crown, its inner edge drawn in towards the arch's centre.
  const wide = 0.13;
  const inward = (x, d) => {
    const [dx, dy] = [mid - x, spring - top(x)];
    const L = Math.hypot(dx, dy);
    const px = x + (dx / L) * d;
    // (Under a point the arc's middle lies past the latch edge: the board is cut off upright there.)
    return px > X + 1e-9 ? [X, spring + Math.sqrt((r - d) ** 2 - (mid - X) ** 2)] : [px, top(x) + (dy / L) * d];
  };
  const rise = z + 0.012;
  const rim = tone(scale3(wood, 0.9), 40);
  for (let i = 0; i < n; i++) {
    const [o0, o1] = [curve[i], curve[i + 1]].map((x) => [x, top(x)]);
    const [i0, i1] = [inward(curve[i], wide), inward(curve[i + 1], wide)];
    quadN(m, [...o0, z], [...o1, z], [...o1, rise], [...o0, rise], [-1, 1, 0], edge);
    quadN(m, [...o0, rise], [...o1, rise], [...i1, rise], [...i0, rise], FRONT, rim);
    quadN(m, [...i0, rise], [...i1, rise], [...i1, z], [...i0, z], [mid - o0[0], spring - o0[1] - 1e-3, 0.2], (p) => scale3(rim(p), 0.55));
  }
  bare(m, () => {
    if (fine) for (let i = 1; i < n; i += 2) stud(m, ...inward(curve[i], wide / 2), rise, 0.017, scale3(iron, 1.7));
  });
}

/** Painted steel or wood: even, a little darker toward the foot, worn lighter along the edges it is touched at. */
const paint = (c, grime = 0.2) => (p) => scale3(c, 1 - grime * 0.6 * (1 - clamp01(p[1] / 0.5)) ** 2);

/** A pane: dark, the sky's light in its upper part and one broad slanting gleam. */
const glass = (c, y0, y1, w) => (p) => {
  const t = clamp01((p[1] - y0) / (y1 - y0));
  const gleam = Math.max(0, 1 - Math.abs(p[0] / w + 0.28 - (t - 0.5) * 0.7) / 0.16);
  return mix3(scale3(c, 0.55 + 0.6 * t), [0.72, 0.8, 0.86], 0.3 * gleam);
};

function gym(m, ctx) {
  const { w, h, z, level, look } = ctx;
  const X = w / 2;
  const fine = level === 0;
  const c = hex(look.paint);
  const steel = hex(look.steel ?? '#b9bdc1');
  const pane = hex(look.glass ?? '#41606e');
  edges(m, w, h, z, paint(scale3(c, 0.8)));
  const [st, bot, rail, head] = [0.14, 0.3, [0.92, 1.14], h - 0.15];
  if (level >= 2) {
    field(m, -X, X, 0, h, z, paint(scale3(c, 0.95)));
    bare(m, () => field(m, -X + st, X - st, rail[1], head, z + 0.004, scale3(pane, 0.9)));
    return;
  }
  field(m, -X, -X + st, 0, h, z, paint(c));
  field(m, X - st, X, 0, h, z, paint(c));
  for (const [a, b] of [[0, bot], rail, [head, h]]) field(m, -X + st, X - st, a, b, z, paint(c));
  // The lower field: a pressed steel panel.
  slopes(m, -X + st, X - st, bot, rail[0], z, 0.02, z - 0.014, paint(scale3(c, 0.72)));
  field(m, -X + st + 0.02, X - st - 0.02, bot + 0.02, rail[0] - 0.02, z - 0.014, paint(scale3(c, 0.94)));
  // The pane in its black bead, drawn in a grid so its gleam has corners to stand on.
  const [px0, px1, py0, py1] = [-X + st, X - st, rail[1], head];
  slopes(m, px0, px1, py0, py1, z, 0.024, z - 0.016, scale3(c, 0.22));
  bare(m, () => {
    const g = glass(pane, py0, py1, w);
    const [nx, ny] = fine ? [4, 5] : [1, 2];
    const at = (lo, hi, i, n) => lo + ((hi - lo) * i) / n;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) field(m, at(px0 + 0.024, px1 - 0.024, i, nx), at(px0 + 0.024, px1 - 0.024, i + 1, nx), at(py0 + 0.024, py1 - 0.024, j, ny), at(py0 + 0.024, py1 - 0.024, j + 1, ny), z - 0.016, g);
    const s = metal(steel, 0.3);
    // The kick plate.
    if (fine) raised(m, -X + 0.04, X - 0.04, 0.03, bot - 0.05, z, z + 0.004, 0.004, s);
    else field(m, -X + 0.04, X - 0.04, 0.03, bot - 0.05, z + 0.004, scale3(steel, 0.9));
    if (fine) butts(m, w, z, [0.3, h / 2, h - 0.3], s);
  });
}

function utility(m, ctx) {
  const { w, h, z, level, look } = ctx;
  const X = w / 2;
  const fine = level === 0;
  const c = hex(look.paint);
  const steel = hex(look.steel ?? '#a9adb1');
  const [vx, vy0, vy1] = [0.46, 0.3, 0.86];
  edges(m, w, h, z, paint(scale3(c, 0.8)));
  if (level >= 2) {
    field(m, -X, X, 0, h, z, paint(scale3(c, 0.95)));
    field(m, -vx, vx, vy0, vy1, z + 0.004, scale3(c, 0.5));
    return;
  }
  // The sheet round the vent and round two pressed fields over it.
  const [fx, fy0, fy1, fm] = [X - 0.2, 1.24, h - 0.2, 0.06];
  field(m, -X, X, 0, vy0, z, paint(c));
  field(m, -X, -vx, vy0, vy1, z, paint(c));
  field(m, vx, X, vy0, vy1, z, paint(c));
  field(m, -X, X, vy1, fy0, z, paint(c));
  field(m, -X, -fx, fy0, fy1, z, paint(c));
  field(m, fx, X, fy0, fy1, z, paint(c));
  field(m, -X, X, fy1, h, z, paint(c));
  field(m, -fm, fm, fy0, fy1, z, paint(c));
  for (const [a, b] of [[-fx, -fm], [fm, fx]]) {
    slopes(m, a, b, fy0, fy1, z, 0.03, z - 0.012, paint(scale3(c, 0.82)));
    field(m, a + 0.03, b - 0.03, fy0 + 0.03, fy1 - 0.03, z - 0.012, paint(scale3(c, 0.97)));
  }
  // The louvres: each slat leans out at its foot, dark under it.
  const n = fine ? 7 : 4;
  slopes(m, -vx, vx, vy0, vy1, z, 0.012, z - 0.02, scale3(c, 0.4));
  const [y0, y1] = [vy0 + 0.012, vy1 - 0.012];
  for (let i = 0; i < n; i++) {
    const [a, b] = [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n];
    const lip = a + (b - a) * 0.28;
    const x = vx - 0.012;
    quadN(m, [-x, lip, z - 0.002], [x, lip, z - 0.002], [x, b, z - 0.02], [-x, b, z - 0.02], [0, 0.4, 1], paint(scale3(c, 1.02)));
    quadN(m, [-x, a, z - 0.02], [x, a, z - 0.02], [x, lip, z - 0.002], [-x, lip, z - 0.002], [0, -1, 0.4], scale3(c, 0.16));
  }
  bare(m, () => {
    const s = metal(steel, 0.3);
    if (fine) {
      raised(m, -X + 0.05, X - 0.05, 0.03, 0.2, z, z + 0.004, 0.004, s);
      butts(m, w, z, [0.3, h / 2, h - 0.3], s);
      // Rivets round the vent.
      for (const px of [-vx - 0.03, vx + 0.03]) for (const py of [vy0 + 0.02, (vy0 + vy1) / 2, vy1 - 0.02]) stud(m, px, py, z, 0.01, scale3(steel, 0.8));
    } else {
      field(m, -X + 0.05, X - 0.05, 0.03, 0.2, z + 0.004, scale3(steel, 0.9));
    }
  });
}

const LEAVES = { dorm, entrance, chapel, gym, utility };

/**
 * A door's leaf (`doorleaf`). Settings `g`: `leaf` (see above), `spring` (chapel: how high its arch springs; its size says whether the head is round or pointed). `look`: `wood`, `iron`,
 * `brass` or `paint`, `steel`, `glass` (hex), `jitter`, `grime`. Collides as its slab; under an arch as upright boxes up to the curve.
 */
export function doorLeafMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const m = new Mesh();
  const r = rng(seed);
  const T = THICK;
  const wood = hex(look.paint ?? look.wood ?? '#7a5232');
  // Under paint every part of a leaf has the one colour; bare wood differs from board to board.
  const tone = look.paint ? (c) => paint(c, look.grime) : (c, k) => woodTone(c, r, look, seed + k);
  const ctx = { w, h, z: T / 2, level, look, wood, tone, iron: hex(look.iron ?? '#26282b'), brass: hex(look.brass ?? '#b48a3a'), spring: g.spring ?? h - w };
  bothFaces(m, (half) => LEAVES[g.leaf](half, ctx));
  if (level === 0) {
    if (g.leaf !== 'chapel') m.boxes = [[-w / 2, 0, -T / 2, w / 2, h, T / 2]];
    else {
      // Uprights in even steps of the arch's rise, five under a round head: none stands more than a step (a third of a metre) over the curve.
      const steps = Math.ceil((h - ctx.spring) / 0.33);
      const arc = headArc(w, h, ctx.spring);
      const at = (i) => arc.x - Math.sqrt(Math.max(0, arc.r ** 2 - ((h - ctx.spring) * (i / steps)) ** 2));
      m.boxes = Array.from({ length: steps }, (_, i) => [at(i), 0, -T / 2, at(i + 1), ctx.spring + ((h - ctx.spring) * (i + 1)) / steps, T / 2]);
    }
  }
  return m;
}

// ---------------------------------------------------------------- the hardware

/** Straps of plain iron from the hinge edge: a forged point, nails along each. */
function straps(m, z, level, c, nail) {
  for (const y of [0.42, 1.25, 2.18]) {
    if (level >= 2) {
      field(m, 0, 1.02, y - 0.045, y + 0.045, z + 0.005, c([0, 0, 0], [0, 0.3, 1]));
      continue;
    }
    strap(m, [[0, y], [0.93, y]], 0.11, 0.06, z + 0.003, 0.012, c, { point: level ? 0.13 : 0.17 });
    if (!level) for (const x of [0.11, 0.39, 0.67]) stud(m, x, y, z + 0.013, 0.017, nail);
  }
}

/** Two great hinges: a strap with a forged point, and on either side of it a branch that curls back on itself. The strap begins a little in from the edge: where the upper one sits, the arch has already left it. */
const scrolled = (heights) => (m, z, level, c, nail) => {
  for (const y of heights) {
    if (level >= 2) {
      field(m, 0.016, 1.2, y - 0.05, y + 0.05, z + 0.005, c([0, 0, 0], [0, 0.3, 1]));
      continue;
    }
    const fine = level === 0;
    strap(m, [[0.016, y], [1.125, y]], 0.12, 0.055, z + 0.003, 0.014, c, { point: fine ? 0.2 : 0.16 });
    for (const s of [-1, 1]) {
      const scroll = (x, r, turns, k) => Array.from({ length: k + 1 }, (_, i) => {
        // Out of the strap, up (or down) and round: a spiral that closes to a third of its size.
        const a = (i / k) * turns * Math.PI * 2;
        const q = r * (1 - 0.62 * (i / k));
        return [x + Math.sin(a) * q * 1.15, y + s * (0.02 + r - Math.cos(a) * q)];
      });
      strap(m, scroll(0.28, 0.17, 0.95, fine ? 9 : 5), 0.05, 0.022, z + 0.002, 0.009, c);
      if (fine) strap(m, scroll(0.765, 0.115, 0.95, 8), 0.04, 0.02, z + 0.002, 0.008, c);
    }
    if (fine) for (const x of [0.11, 0.51, 0.9]) stud(m, x, y, z + 0.015, 0.018, nail);
  }
};

/** From far off a fitting is one small field of its colour. */
const speck = (m, x0, x1, y0, y1, z, c) => field(m, x0, x1, y0, y1, z + 0.05, c([0, 0, 0], [0, 0.3, 1]));

/** A turned knob on its rose, a keyhole's plate under it. */
function knob(m, z, level, c) {
  const x = -0.085;
  if (level >= 2) return speck(m, x - 0.032, x + 0.032, 1.018, 1.082, z, c);
  if (level) {
    raised(m, x - 0.032, x + 0.032, 1.018, 1.082, z, z + 0.05, 0.012, c);
    return;
  }
  turned(m, x, 1.05, [[0.044, z], [0.044, z + 0.006], [0.014, z + 0.01], [0.013, z + 0.034], [0.031, z + 0.044], [0.033, z + 0.056], [0.02, z + 0.066], [0, z + 0.068]], 8, c, [1, 2]);
  raised(m, x - 0.014, x + 0.014, 0.93, 0.98, z, z + 0.005, 0.005, c);
}

/** A lever on a long plate, its grip away from the door's edge. */
function lever(m, z, level, c) {
  const x = -0.085;
  if (level >= 2) return speck(m, x - 0.135, x + 0.02, 1.03, 1.07, z, c);
  raised(m, x - 0.026, x + 0.026, 0.92, 1.12, z, z + 0.008, 0.006, c);
  if (!level) turned(m, x, 1.05, [[0.012, z + 0.006], [0.012, z + 0.036], [0.014, z + 0.038]], 8, c);
  raised(m, x - 0.135, x + 0.014, 1.036, 1.064, z + (level ? 0.008 : 0.034), z + 0.056, 0.008, c);
}

/** A ring hanging from its plate. */
function ring(m, z, level, c) {
  if (level >= 2) raised(m, -0.225, -0.085, 0.97, 1.13, z, z + 0.02, 0.05, c);
  else ringHandle(m, -0.155, 1.1, z, c, !level);
}

/** A bar to pull on two feet, a lock's round plate over it. */
function pull(m, z, level, c) {
  const x = -0.1;
  if (level >= 2) return speck(m, x - 0.02, x + 0.02, 0.92, 1.2, z, c);
  if (level) {
    raised(m, x - 0.018, x + 0.018, 0.92, 1.2, z, z + 0.056, 0.006, c);
    return;
  }
  for (const y of [0.95, 1.17]) raised(m, x - 0.014, x + 0.014, y - 0.014, y + 0.014, z, z + 0.04, 0.001, c);
  raised(m, x - 0.018, x + 0.018, 0.92, 1.2, z + 0.036, z + 0.058, 0.007, c);
  turned(m, x, 1.33, [[0.034, z], [0.03, z + 0.01], [0.012, z + 0.012], [0, z + 0.012]], 10, c, [1]);
}

/** A bar to push: two housings and the bar between them. */
function pushBar(m, z, level, c, _nail, base) {
  const [y, x0, x1] = [1.03, -1.27, -0.17];
  if (level >= 2) return speck(m, x0, x1, y - 0.035, y + 0.035, z, c);
  if (level) {
    raised(m, x0, x1, y - 0.035, y + 0.035, z, z + 0.066, 0.01, c);
    return;
  }
  for (const x of [x0, x1 - 0.13]) raised(m, x, x + 0.13, y - 0.05, y + 0.05, z, z + 0.07, 0.012, scale3(base, 0.42));
  // Its section: up the back, over the front, down again.
  const sec = [[-0.032, 0.022], [-0.032, 0.052], [-0.014, 0.066], [0.014, 0.066], [0.032, 0.052], [0.032, 0.022]];
  for (let k = 0; k < sec.length; k++) {
    const [a, b] = [sec[k], sec[(k + 1) % sec.length]];
    quadN(m, [x0 + 0.12, y + a[0], z + a[1]], [x1 - 0.12, y + a[0], z + a[1]], [x1 - 0.12, y + b[0], z + b[1]], [x0 + 0.12, y + b[0], z + b[1]], [0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.044], c);
  }
}

const HARDWARE = { straps, straps_chapel: scrolled([0.6, 1.8]), straps_gothic: scrolled([0.58, 1.2]), knob, lever, ring, pull, push_bar: pushBar };

/** A door's hardware (`doorhardware`). Settings `g`: `part` (see above). `look`: `metal` (hex), `shine`. Collides as nothing: the leaf does. */
export function doorHardwareMesh(_seed, _size, g, look, level) {
  const m = new Mesh();
  const base = hex(look.metal);
  bothFaces(m, (half) => bare(half, () => HARDWARE[g.part](half, THICK / 2, level, metal(base, look.shine ?? 0.3), scale3(base, 1.5), base)));
  return m;
}
