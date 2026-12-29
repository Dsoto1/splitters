// A tennis court's fence and net (kit-prop kind `tenniscourt`, family file content/kitprops/fence.json): the whole
// enclosure as one piece, because 30 chain-link panels and a net would be 31 props for one court.
//
// Game space, metres: x across the court, z along it, the net on z = 0. The two halves are the same shape: everything
// is made once and once more turned half round, so the two gateways stand at opposite corners by themselves.

import { noise3 } from '../env/noise.mjs';
import { Mesh, clamp01, groundShade, hex, mix3, scale3 } from './geom.mjs';
import { cross, norm, sub } from '../env/mesh.mjs';

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** A round tube from `p` to `q`, smooth round its `seg` sides, twice `flat` across them; `cap`: its far end closed. */
function tube(m, p, q, flat, seg, colour, cap = false) {
  const r = flat / Math.cos(Math.PI / seg);
  const dir = norm(sub(q, p));
  let side = cross([0, 1, 0], dir);
  if (Math.hypot(...side) < 1e-6) side = cross([1, 0, 0], dir);
  side = norm(side);
  const top = cross(dir, side);
  const ring = (o) =>
    Array.from({ length: seg }, (_, k) => {
      const a = ((k + 0.5) / seg) * Math.PI * 2;
      const n = [0, 1, 2].map((i) => side[i] * Math.cos(a) + top[i] * Math.sin(a));
      const at = add(o, n, r);
      return m.vertex(at, n, [0, 0], colour(at, n));
    });
  const a = ring(p);
  const b = ring(q);
  for (let k = 0; k < seg; k++) {
    const l = (k + 1) % seg;
    m.tri(a[k], a[l], b[l]);
    m.tri(a[k], b[l], b[k]);
  }
  if (!cap) return;
  const c = Array.from({ length: seg }, (_, k) => {
    const g = ((k + 0.5) / seg) * Math.PI * 2;
    const at = add(add(q, side, Math.cos(g) * r), top, Math.sin(g) * r);
    return m.vertex(at, dir, [0, 0], colour(at, dir));
  });
  for (let k = 1; k + 1 < seg; k++) m.tri(c[0], c[k], c[k + 1]);
}

/**
 * A wire: a flat strip `wd` wide across `side`, seen from both faces. Its two faces share their corners and are lit
 * alike, from above, as a round wire is: half the bytes of two strips back to back (geom.mjs `ribbon`), and the mesh
 * is as light on one side of the court as on the other.
 */
function wire(m, p, q, side, wd, colour) {
  const up = [0, 1, 0];
  const [a, b, c, d] = [add(p, side, -wd / 2), add(p, side, wd / 2), add(q, side, wd / 2), add(q, side, -wd / 2)].map((v) => m.vertex(v, up, [0, 0], colour(v, up)));
  m.tri(a, b, c);
  m.tri(a, c, d);
  m.tri(c, b, a);
  m.tri(d, c, a);
}

/**
 * Diamond mesh over the upright rectangle u0…u1, y0…y1 of the plane `P(u, y)`, its spacing fitted so that every wire
 * runs from edge to edge and meets the next one there, as woven mesh does: two wires share the two corners they turn
 * on, half the corners of a wire on its own.
 */
function diamonds(m, P, u0, y0, u1, y1, pitch, wd, colour) {
  const half = pitch * Math.SQRT1_2;
  const nu = Math.max(1, Math.round((u1 - u0) / half));
  const nv = Math.max(1, Math.round((y1 - y0) / half));
  const [du, dy] = [(u1 - u0) / nu, (y1 - y0) / nv];
  const w = wd * Math.SQRT1_2;
  const up = [0, 1, 0];
  const turns = new Map();
  // The two corners a wire turns on at edge point i, j: level on the top and bottom edges, upright on the sides.
  const turn = (i, j) => {
    const key = i * (nv + 1) + j;
    let at = turns.get(key);
    if (!at) {
      const [u, y] = [u0 + i * du, y0 + j * dy];
      const flat = j === 0 || j === nv;
      const pts = flat ? [[Math.max(u0, u - w), y], [Math.min(u1, u + w), y]] : [[u, y - w], [u, y + w]];
      turns.set(key, (at = pts.map(([a, b]) => ({ a, b, v: m.vertex(P(a, b), up, [0, 0], colour(P(a, b), up)) }))));
    }
    return at;
  };
  for (const s of [1, -1]) {
    // The lines i − s·j = c through the points where i + j is even, cut to 0…nu, 0…nv.
    for (let c = s > 0 ? -nv : 0; c <= nu + (s > 0 ? 0 : nv); c++) {
      if (c & 1) continue;
      const ja = s > 0 ? Math.max(0, -c) : Math.max(0, c - nu);
      const jb = s > 0 ? Math.min(nv, nu - c) : Math.min(nv, c);
      if (jb - ja < 1) continue;
      const left = (q) => (q.b - (y0 + ja * dy)) * du - s * (q.a - (u0 + (c + s * ja) * du)) * dy; // which side of the wire
      const [a, b] = [turn(c + s * ja, ja), turn(c + s * jb, jb)].map((e) => (left(e[0]) < left(e[1]) ? e : [e[1], e[0]]));
      const [p, q, r, o] = [a[0].v, a[1].v, b[1].v, b[0].v];
      m.tri(p, q, r);
      m.tri(p, r, o);
      m.tri(r, q, p);
      m.tri(o, r, p);
    }
  }
}

/**
 * The fence round a tennis court and its net. Settings `g` (m):
 * - `fence` [across, along]: between the middles of the corner posts; `top`: the top rail's middle, `mid`: the middle
 *   rail's; `post`, `rail`: their widths; `bays` [across, along]: how many bays a short side has, and a long side past
 *   its gateway;
 * - `gate` { `from`: the bay between the corner and the gateway, `clear`: its free width, `high`: its free height }: on
 *   each long side, its two leaves stand open, flat against the fence outside;
 * - `mesh` [[spacing, wire], …] and `cords` [[spacing, cord], …]: the fence's and the net's, one pair a level of detail;
 * - `net` { `span`: between its posts' middles, `ends`, `middle`: its height there, `post` }; bots keep 0.8 m from
 *   everything, so 2 m and more between a post and the fence, or they can't get round it;
 * - `bars`: how far apart the upright bars stand that it collides as between its posts.
 * `look`: `iron`, `cord`, `band` (hex), `grime`.
 *
 * Collision: the posts, upright bars `bars` apart between them, the leaves' frames and the net's band: no body fits
 * between two bars, nearly every round does. The rails (but those over the gateways) are drawn only, and so is the
 * leaves' middle one: a body finds its footing on level bars and climbs them like a ladder. A lattice to sight
 * (map/geometry.ts LATTICE_KIT_KINDS).
 */
export function tennisCourtMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const n = noise3(seed);
  const iron = hex(look.iron);
  const cordC = hex(look.cord);
  const bandC = hex(look.band);
  const grime = look.grime ?? 0.2;
  const paint = (base, k = 1) => (p, nn) => scale3(mix3(base, scale3(base, 0.7), clamp01(n(p[0] * 0.8, p[1] * 1.5, p[2] * 0.8) * 0.5 + 0.3)), k * groundShade(p[1], 0.35, 1 - grime) * (nn[1] > 0.7 ? 1.08 : 1));
  const [X, Z] = [g.fence[0] / 2, g.fence[1] / 2];
  const rp = g.post / 2;
  const rr = g.rail / 2;
  const low = 0.08;
  const header = g.gate.high + rr;
  const [pitch, wd] = g.mesh[Math.min(level, g.mesh.length - 1)];
  const [cell, cord] = g.cords[Math.min(level, g.cords.length - 1)];
  const [round, thin] = level === 0 ? [8, 6] : [4, 4];
  const metal = paint(iron);
  // Wires and cords cross in one plane, so all of them have one colour: nothing to flicker where two cross (z-fighting).
  const plain = (base) => () => scale3(base, 0.74);
  const wires = plain(iron);
  const boxes = [];
  if (level === 0) m.boxes = boxes;

  for (const turn of [1, -1]) {
    // This half's points and directions: the court's own for the first, half round for the second.
    const R = (x, y, z) => [turn * x, y, turn * z];
    const solid = (x0, y0, z0, x1, y1, z1) => {
      const [a, b] = [R(x0, y0, z0), R(x1, y1, z1)];
      boxes.push([Math.min(a[0], b[0]), y0, Math.min(a[2], b[2]), Math.max(a[0], b[0]), y1, Math.max(a[2], b[2])]);
    };
    const post = (x, z, high = h, r = rp) => {
      tube(m, R(x, 0, z), R(x, high, z), r, round, metal, true);
      solid(x - r, 0, z - r, x + r, high, z + r);
    };
    // The two sides of this half: the short one at the far end, and the long one with its gateway near that end.
    const short = { P: (u, y, v = 0) => R(u, y, Z + v), box: (u0, u1, y0, y1, t, v = 0) => solid(u0, y0, Z + v - t, u1, y1, Z + v + t) };
    const long = { P: (u, y, v = 0) => R(X + v, y, u), box: (u0, u1, y0, y1, t, v = 0) => solid(X + v - t, y0, u0, X + v + t, y1, u1) };
    // The fence's rails are drawn only. Were they solid, a body in the air beside one would stand on it from 0.2 m below its
    // top: whoever jumps at the fence from the net's band got over the top that way, rung by rung. The bars do the work.
    const rail = (s, u0, u1, y, r = rr, v = 0, hard = false) => {
      tube(m, s.P(u0, y, v), s.P(u1, y, v), r, thin, metal);
      if (hard) s.box(u0, u1, y - r, y + r, r, v);
    };
    const bars = (s, u0, u1, y0, y1, v = 0) => {
      const k = Math.max(1, Math.round((u1 - u0) / g.bars));
      for (let i = 1; i < k; i++) s.box(u0 + ((u1 - u0) * i) / k - 0.01, u0 + ((u1 - u0) * i) / k + 0.01, y0, y1, 0.01, v);
    };
    const web = (s, u0, u1, y0, y1, v = 0) => diamonds(m, (u, y) => s.P(u, y, v), u0, y0, u1, y1, pitch, wd, wires);

    // The short side, its corner posts with it (the other half brings the other two).
    const [nx, nz] = g.bays;
    for (let i = 0; i <= nx; i++) post(-X + (2 * X * i) / nx, Z);
    for (const y of [low, g.mid, g.top]) rail(short, -X, X, y);
    web(short, -X, X, low, g.top);
    for (let i = 0; i < nx; i++) bars(short, -X + (2 * X * i) / nx, -X + (2 * X * (i + 1)) / nx, low, g.top);

    // The long side: a bay, the gateway, the other bays.
    const g0 = Z - g.gate.from; // the gateway's post by the corner
    const g1 = g0 - g.gate.clear - g.post; // and its other one
    post(X, g0);
    const at = (i) => g1 + ((-Z - g1) * i) / nz;
    for (let i = 0; i < nz; i++) post(X, at(i));
    for (let i = 0; i < nz; i++) bars(long, at(i + 1), at(i), low, g.top);
    bars(long, g0, Z, low, g.top);
    // (Its rails end in the corner posts just short of the other side's: they would lie in one plane there.)
    for (const [u0, u1] of [[g0, Z], [-Z, g1]]) {
      for (const y of [low, g.mid]) rail(long, Math.max(u0, rr - Z), Math.min(u1, Z - rr), y);
      web(long, u0, u1, low, header);
    }
    for (const y of [header, g.top]) {
      rail(long, rr - Z, Z - rr, y);
      long.box(g1, g0, y - rr, y + rr, rr); // (over the gateway, out of everybody's reach)
    }
    web(long, -Z, Z, header, g.top);

    // Its two leaves, open, flat against the fence outside.
    const wide = (g.gate.clear - 0.04) / 2;
    const v = rp + 0.04;
    for (const [hinge, to] of [[g0 + 0.04, 1], [g1 - 0.04, -1]]) {
      const [u0, u1] = [Math.min(hinge, hinge + to * wide), Math.max(hinge, hinge + to * wide)];
      const [y0, y1] = [low + 0.02, g.gate.high - 0.03];
      const t = 0.022;
      for (const y of [y0, (y0 + y1) / 2, y1]) rail(long, u0, u1, y, t, v, y === y0 || y === y1);
      for (const u of [u0 + t, u1 - t]) {
        tube(m, long.P(u, y0, v), long.P(u, y1, v), t * 0.866, thin, metal);
        long.box(u - t, u + t, y0, y1, t, v);
      }
      web(long, u0 + t, u1 - t, y0, y1, v);
      bars(long, u0, u1, y0, y1, v);
      if (level === 0) for (const y of [0.45, 1.95]) tube(m, long.P(hinge - to * 0.04, y, rp * 0.5), long.P(hinge + to * t, y, v), 0.016, 4, metal);
    }

    // Half the net: from the strap in the middle up to its post.
    const N = g.net;
    const x1 = N.span / 2;
    post(x1, 0, N.ends + 0.03, N.post / 2);
    const topAt = (x) => N.middle + (N.ends - N.middle) * (x / x1);
    const foot = 0.03;
    const dark = plain(cordC);
    const count = Math.round(x1 / cell);
    for (let i = 0; i < count; i++) {
      const x = (x1 * (i + 0.5)) / count;
      wire(m, R(x, foot, 0), R(x, topAt(x) - 0.03, 0), R(1, 0, 0), cord, dark);
    }
    const rows = Math.max(1, Math.round(N.middle / cell));
    for (let j = 0; j < rows; j++) {
      const k = j / rows;
      wire(m, lerp3(R(0, foot, 0), R(0, topAt(0), 0), k), lerp3(R(x1, foot, 0), R(x1, topAt(x1), 0), k), [0, 1, 0], cord, dark);
    }
    // The band along its top, folded over the cable, and the strap that holds the middle down.
    const white = paint(bandC);
    const strip = (a, b, c, e, nn) => {
      const i = [a, b, c, e].map((p) => m.vertex(p, nn, [0, 0], white(p, nn)));
      m.tri(i[0], i[1], i[2]);
      m.tri(i[0], i[2], i[3]);
    };
    const [t, deep] = [0.014, 0.075];
    const [ya, yb] = [topAt(0), topAt(x1)];
    strip(R(0, ya - deep, t), R(x1, yb - deep, t), R(x1, yb, t), R(0, ya, t), R(0, 0, 1));
    strip(R(x1, yb - deep, -t), R(0, ya - deep, -t), R(0, ya, -t), R(x1, yb, -t), R(0, 0, -1));
    strip(R(0, ya, t), R(x1, yb, t), R(x1, yb, -t), R(0, ya, -t), [0, 1, 0]);
    strip(R(-0.03, 0.01, t + 0.004), R(0.03, 0.01, t + 0.004), R(0.03, ya + 0.004, t + 0.004), R(-0.03, ya + 0.004, t + 0.004), R(0, 0, 1));
    // It collides as its band, in three steps, and two bars under it.
    for (let i = 0; i < 3; i++) {
      const y = topAt((x1 * (i + 0.5)) / 3);
      solid((x1 * i) / 3, y - deep, -0.025, (x1 * (i + 1)) / 3, y, 0.025);
    }
    for (const y of [0.3, 0.6]) solid(0, y - 0.01, -0.01, x1, y + 0.01, 0.01);
  }
  // The piece fills its size: the leaves reach its sides, the posts its ends and its top.
  void w;
  void d;
  return m;
}
