// In-house stone (docs/CONTENT_PIPELINE.md, "Kit props"; families in content/kitprops/ruin.json): walls, columns and
// obelisks put together the way a mason puts them together. A piece is a list of stones, not a box with lines on it:
// every stone has its worked face, a worn edge that rounds down into the joint, its own tone and its own small lean, and
// stones that turn a corner carry on round it. The finish (`g.work`) is a way of working stone as much as a colour:
//
//   ashlar  squared blocks in level courses, fine joints (pale limestone; the mossy grey stone, its joints grown full)
//   rubble  rough stones fitted together in mortar between dressed corners (grey fieldstone)
//   bedded  long blocks rounded by wind, the softer beds of the stone standing back as darker bands (sandstone)
//
// (A column's shaft: `fluted`, `rubble` or `bedded`.) Everything is drawn in vertex colours (a joint is dark, an edge
// pale, the foot dirty) over the shared stone detail picture, so a piece reads the same on Low, where there are no
// shadows and no detail picture. The lighter levels are made from the same list of stones, as plain blocks in the tones
// the near model really shows there (shown()): a joint is about a pixel wide where they take over.

import { Mesh, clamp01, hex, mix3, scale3 } from './geom.mjs';
import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';

const unit = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const sum = (list) => list.reduce((a, b) => a + b, 0);

/** A vertex with its own place in the grain (the shared detail picture, in metres), so the grain stops at a stone's joints. */
function vertex(m, p, n, colour, u, v) {
  (m.detail ??= []).push(u, v);
  return m.vertex(p, n, [0, 0], colour);
}
/** How much finer than the shared picture's own size a stone's grain is laid. */
const FINE = 1.6;
/**
 * Where in the picture a stone's own grain starts, and how far it is turned there: every block was worked by itself, so its
 * grain never runs on in one line with its neighbours' (a few lie a quarter turned; a bedded stone keeps nearly level).
 * `g.fine`: how much finer still, for a piece that mostly stands at several times its size.
 */
function grain(rand, g) {
  const [u, v] = [rand.range(0, 1.6), rand.range(0, 1.6)];
  const [q, r] = [(u * 7.3 + v * 3.7) % 1, (u * 31.7 + v * 17.9) % 1];
  return [u, v, g.work === 'bedded' ? (r - 0.5) * 0.12 : (r - 0.5) * 0.5 + (q < 0.3 ? Math.PI / 2 : 0), g.fine];
}
/** The same for a drum that starts at `at` in the picture, turned up to `most` radians. */
const drumGrain = (at = 0, most) => [at, 0, (((at * 31.7) % 1) - 0.5) * most];
/** The place of a stone's point (u across, v up, in metres) in its own grain. */
const lay = ([u0, v0, turn = 0, much = 1], u, v, fine = FINE * much) => [u0 + (u * Math.cos(turn) - v * Math.sin(turn)) * fine, v0 + (u * Math.sin(turn) + v * Math.cos(turn)) * fine];

// ---------------------------------------------------------------- the sides stones are laid on

/** A flat side: `o` a point of it, `U` across and `V` up it (unit vectors at right angles). It faces U × V. */
function plane(o, U, V) {
  const N = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
  return {
    at: (u, v, w = 0) => [0, 1, 2].map((k) => o[k] + U[k] * u + V[k] * v + N[k] * w),
    dir: (a, b, c) => unit([0, 1, 2].map((k) => U[k] * a + V[k] * b + N[k] * c)),
  };
}

/**
 * How far out a round goes at angle `a`: a hair less between the axes and the diagonals (`eight`, a share of the radius),
 * so that a round shaft keeps inside boxes laid crosswise.
 */
const eased = (a, eight = 0) => 1 - eight * Math.sin(a * 4) ** 2;

/** The side of a round pier about the y axis, `r(v)` its radius at height v: `u` runs round it, in metres at radius `R`. */
function round(R, r, eight) {
  return {
    at: (u, v, w = 0) => {
      const a = u / R;
      const q = r(v) * eased(a, eight) + w;
      return [Math.sin(a) * q, v, Math.cos(a) * q];
    },
    dir: (a, b, c, u = 0) => {
      const s = Math.sin(u / R);
      const k = Math.cos(u / R);
      return unit([a * k + c * s, b, -a * s + c * k]);
    },
  };
}

// ---------------------------------------------------------------- what a stone's edge meets

// `in`: how far the worked face stops short of the edge; `out`, `w`: where the edge itself lies (in from the joint's
// middle, and under the face); `lean`: how far its normal turns away from the face (radians); `set`: how far behind this
// stone's face the next one's lies (under a coping, over a plinth); `even`: one straight line from corner to corner, moss
// or not (two stones that share no other corner meet in it); `whole`: no wear along it; `meet`: the sine and cosine of
// this side's lean, where the stone it joins leans another way and their joint goes in level.
//
// Two stones that share a joint must come down to the very same line in it, or one looks past them into the piece: every
// joint is as deep on the one as on the other, round the corners and full of moss too.

/** The next stone: `b` metres of worn edge down into a joint `d` deep, whose middle the two share; `gap`: half its open width. */
const joint = (b, d, gap = 0) => ({ in: gap + b, out: gap, w: -d, lean: 1.05 });
/** An outside corner, worn round to about `a` metres: the stone's other face shares the edge. `turn`: how far it turns there. */
const arris = (a, turn = Math.PI / 2) => {
  const s = 1 - Math.cos(turn / 2);
  return { in: a, out: a * s, w: (-a * s) / Math.tan(turn / 2), lean: turn / 2, arris: true };
};
/** Nothing: the ground, or a face that carries on. */
const OPEN = { in: 0, out: 0, w: 0, lean: 0, open: true };
/** A corner broken off: a slanting break `b` wide (`at`: { u, v }, where the corner was, unless mortar fills its place). */
const broken = (b, d, gap = 0) => ({ in: gap + b, out: gap, w: -d, lean: 0.75, broken: true });

/** The outline `c` ([u, v] corners, counter-clockwise) with the edge from corner k on moved in by off[k]. */
function inset(c, off) {
  const n = c.length;
  const nor = c.map((p, k) => {
    const q = c[(k + 1) % n];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
  });
  return c.map((p, k) => {
    const j = (k + n - 1) % n;
    const [a, b] = [nor[j], nor[k]];
    const det = a[0] * b[1] - a[1] * b[0];
    if (Math.abs(det) < 0.35) {
      // Nearly straight on: move square to it.
      const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
      const o = (off[j] + off[k]) / 2;
      return [p[0] + ((a[0] + b[0]) / l) * o, p[1] + ((a[1] + b[1]) / l) * o];
    }
    return [p[0] + (off[j] * b[1] - off[k] * a[1]) / det, p[1] + (off[k] * a[0] - off[j] * b[0]) / det];
  });
}

/**
 * One stone's face on side `S`. `cell`: its corners { u, v, e }, counter-clockwise, in the middle of the joints; `e` is
 * the edge from there to the next corner (an arris between two sides that lean has `up`, the cosine of their lean, and
 * `slant`, how much less far a knock goes along them than into them). A corner may also have `x` (worn back this much
 * further, m), `bite` (on an arris: knocked in this deep), `q` (where an arris meets a joint: how deep the joint is on the
 * stone's other face; `set`: how far the next stone's corner stands back from this one's there; `cover`: a stone drawn
 * whole lies over the joint that comes up to an arris here, so it runs on under it), `tip` (the very place [u, v, w] three
 * faces share at a corner that isn't square), `lift`/`tone` (a rib of the stone standing out, paler or darker), `kind` (its
 * place, for the ink) and `turn` (the edge goes on round a corner here, that way across). `o`: `grain` (where its grain
 * starts), `lift`, `tilt` [across, up] (how the face sits), `soft` (how far its edge leans over: a pillowed face; under 0 a
 * hollowed one), `mid` (a corner in the middle of the face, for its tone; `midKind` its kind, `run`: a line instead, this
 * long to either side, or `ends`: from here to there), `belly` (how far that stands out), `fill` (its own triangles between the corners, and any `more`
 * of them on its face), `moss(u, v)` (how full of moss its joints are, 0-1, where that isn't the ink's own `fill`) and
 * `brim` (how far over or under its face moss fills them, m).
 * `ink(kind, p, n, tone)`: the colour at a point: 'mid', 'face' (the face's edge), 'rim' (down in the joint), 'arris',
 * 'broken'.
 */
function stone(m, S, cell, o, ink) {
  const n = cell.length;
  const P = cell.map((c) => [c.u, c.v]);
  const E = cell.map((c) => c.e);
  const flat = inset(P, E.map((e) => e.in));
  const rim = inset(P, E.map((e) => e.out));
  const out = P.map((p, k) => {
    const q = P[(k + 1) % n];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
  });
  const cu = sum(flat.map((p) => p[0])) / n;
  const cv = sum(flat.map((p) => p[1])) / n;
  const [tu, tv] = o.tilt ?? [0, 0];
  const soft = o.soft ?? 0;
  const from = o.grain ?? [0, 0];
  const put = (u, v, w, a, b, c, kind, tone = 1) => {
    const p = S.at(u, v, w);
    const nn = S.dir(a, b, c, u);
    return vertex(m, p, nn, ink(kind, p, nn, tone), ...lay(from, u, v));
  };
  // Where moss grows in a joint, it fills it up to the stones' worn edges (those of the further back one of the two that meet
  // there, `set` behind this one).
  const grown = (u, v, w) => (o.moss ? o.moss(u, v) : ink.fill?.(S.at(u, v, w)) ?? 0);
  const full = (u, v, w, list) => {
    const t = grown(u, v, w);
    const set = Math.max(...list.map(([e]) => e.set ?? 0));
    return [w + ((o.brim ?? 0) - set - w) * t, 1 - 0.75 * t];
  };
  // Where the joint `e` with a stone that leans another way lies on this side, `d` deep.
  const seat = (e, k, d = -e.w) => [P[k][1] + Math.sign(flat[k][1] - P[k][1]) * d * e.meet[0], -d * e.meet[1]];
  const height = (u, v) => (o.lift ?? 0) + tu * (u - cu) + tv * (v - cv);
  // Which way is out at each corner, and the worked face's corners, worn back towards the middle where they say so.
  const ways = cell.map((c, k) => {
    const j = (k + n - 1) % n;
    const away = [c.turn ?? 0, 0];
    for (const [e, d] of [[E[j], out[j]], [E[k], out[k]]]) if (!e.open) for (const i of [0, 1]) away[i] += d[i];
    return away;
  });
  const G = flat.map(([u, v], k) => {
    const al = Math.hypot(ways[k][0], ways[k][1]) || 1;
    const worn = (cell[k].x ?? 0) + (cell[k].bite ?? 0) * 1.5;
    return [u - (ways[k][0] / al) * worn, v - (ways[k][1] / al) * worn];
  });
  // Two corners worn past each other along their edge meet half way instead (a broken corner, the top of a point).
  for (let k = 0; k < n; k++) {
    const l = (k + 1) % n;
    const d = [-out[k][1], out[k][0]];
    if ((G[l][0] - G[k][0]) * d[0] + (G[l][1] - G[k][1]) * d[1] > 0.002) continue;
    const mid = [(G[k][0] + G[l][0]) / 2, (G[k][1] + G[l][1]) / 2];
    G[k] = [mid[0] - d[0] * 0.001, mid[1] - d[1] * 0.001];
    G[l] = [mid[0] + d[0] * 0.001, mid[1] + d[1] * 0.001];
  }
  const F = [];
  const first = [];
  const second = [];
  for (let k = 0; k < n; k++) {
    const j = (k + n - 1) % n;
    const [a, b, c] = [E[j], E[k], cell[k]];
    const [fu, fv] = G[k];
    const away = ways[k];
    const al = Math.hypot(away[0], away[1]) || 1;
    const s = al > 0.1 ? soft / al : 0;
    F.push(put(fu, fv, height(fu, fv) + (c.lift ?? 0), away[0] * s - tu, away[1] * s - tv, 1, c.kind ?? (a.broken || b.broken ? 'broken' : 'face'), c.tone));
    // Where its edge goes down: one corner, or two where an outside corner of the stone meets a joint.
    const rimAt = (u, v, w, list, kind) => {
      let r = [0, 0];
      let lean = 0;
      for (const [e, d] of list) {
        r = [r[0] + d[0], r[1] + d[1]];
        lean = Math.max(lean, e.lean);
      }
      const l = Math.hypot(r[0], r[1]) || 1;
      // Round an outside corner both faces have the one normal, half way between them (or between all three).
      if (list[0][0].arris) return put(u, v, w, r[0] / (l > 1.9 ? l : 1) + (c.turn ?? 0), r[1] / (l > 1.9 ? l : 1), 1, kind, c.tone);
      const [level, k2] = kind === 'rim' || kind === 'broken' ? full(u, v, w, list) : [w, 1];
      return put(u, v, level, (r[0] / l) * Math.sin(lean * k2), (r[1] / l) * Math.sin(lean * k2), Math.cos(lean * k2), kind === 'corner' ? 'rim' : kind, c.tone);
    };
    if (a.open && b.open) {
      first.push(F[k]);
      second.push(F[k]);
    } else if (a.arris !== b.arris && !a.open && !b.open) {
      // The joint's edge runs on into the corner at its own depth, one straight line on the stones over and under it (full of
      // moss, it runs round the corner level with them); the arris starts level with the face's corner.
      const [e, d, f] = a.arris ? [a, out[j], b] : [b, out[k], a];
      const t = f.even || c.cover ? 0 : grown(c.u, c.v, 0);
      const deep = c.cover ? 0.0005 : (c.q ?? -f.w) * (1 - t) + (e.out + (c.set ?? 0)) * t;
      let level = f.w * (1 - t) + (e.w - (f.set ?? 0)) * t;
      let [p, r] = [[flat[k][0] + d[0] * (e.in - e.out), flat[k][1] + d[1] * (e.in - e.out)], [P[k][0] - d[0] * deep, P[k][1] - d[1] * deep]];
      if (e.up) {
        // On sides that lean, straight across from the corner's edge, so that both of its faces come to the same places.
        p = [P[k][0] + ((flat[k][1] - P[k][1]) * -d[1]) / d[0] + Math.sign(d[0]) * e.w * e.up, flat[k][1]];
        const [v, w] = seat(f, k);
        [r, level] = [[P[k][0] + Math.sign(d[0]) * f.w, v], w];
      } else if (f.meet) {
        const [v, w] = seat(f, k, -f.w * (1 - t) - e.w * t);
        [r, level] = [[P[k][0] - Math.sign(d[0]) * deep, v], w];
      }
      const onArris = rimAt(p[0], p[1], e.w, [[e, d]], 'arris');
      const inJoint = rimAt(r[0], r[1], level, [[f, a.arris ? out[k] : out[j]]], 'corner');
      first.push(a.arris ? onArris : inJoint);
      second.push(a.arris ? inJoint : onArris);
      // (Under a stone drawn whole, the end of the joint is closed up to its middle.)
      if (c.cover) {
        const [i, q, x] = [[...p, e.w], [...r, level], [P[k][0] - d[0] * e.out, P[k][1] - d[1] * e.out, e.w]].map((t) => put(...t, -d[0], -d[1], -0.2, 'rim'));
        if (a.arris) m.tri(q, i, x);
        else m.tri(i, q, x);
      }
    } else {
      const list = [];
      if (!a.open) list.push([a, out[j]]);
      if (!b.open) list.push([b, out[k]]);
      const edge = list[0][0].arris;
      if (c.tip) {
        const id = rimAt(...c.tip, list, 'arris');
        first.push(id);
        second.push(id);
        continue;
      }
      const even = [a, b].find((e) => e.even);
      const met = [a, b].find((e) => e.meet);
      if (met) {
        const t = even ? 0 : grown(P[k][0], P[k][1], 0);
        const id = rimAt(rim[k][0], ...seat(met, k, -met.w * (1 - t) - (o.brim ?? 0) * t), list, 'corner');
        first.push(id);
        second.push(id);
        continue;
      }
      const bite = (c.bite ?? 0) * 0.75;
      const w = (even ? even.w : Math.min(...list.map(([e]) => e.w))) - bite;
      const along = bite * (al < 1.9 ? 1 : 0.5) * (list[0][0].slant ?? 1);
      const id = rimAt(rim[k][0] - away[0] * along, rim[k][1] - away[1] * along, w, list, edge ? 'arris' : a.broken || b.broken ? 'broken' : even ? 'corner' : 'rim');
      first.push(id);
      second.push(id);
    }
  }
  for (let k = 0; k < n; k++) {
    const l = (k + 1) % n;
    if (first[k] !== second[k]) m.tri(first[k], second[k], F[k]);
    if (E[k].open) continue;
    m.quad(second[k], first[l], F[l], F[k]);
    // What is left of a corner that broke off: the stone goes on under it, down at the depth of the joints.
    const c = E[k].at;
    if (c) m.tri(...[P[k], [c.u, c.v], P[l]].map(([u, v]) => put(u, v, full(u, v, E[k].w, [[E[k]]])[0], 0, 0, 1, 'set')));
  }
  for (const c of o.more ?? []) F.push(put(c.u, c.v, height(c.u, c.v), -tu, -tv, 1, 'face'));
  if (o.fill) for (const t of o.fill) m.tri(F[t[0]], F[t[1]], F[t[2]]);
  else if (o.mid) {
    const [mu, mv] = [o.ends ? mean1(o.ends) : cu + o.mid[0], cv + o.mid[1]];
    const hub = (u) => put(u, mv, height(u, mv) + (o.belly ?? 0), -tu, -tv, 1, o.midKind ?? 'mid');
    const [l, r] = o.ends ? o.ends.map(hub) : o.run ? [hub(mu - o.run), hub(mu + o.run)] : Array(2).fill(hub(mu));
    const mine = G.map(([u]) => (u < mu ? l : r));
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      m.tri(mine[k], F[k], F[j]);
      if (mine[k] !== mine[j]) m.tri(mine[k], F[j], mine[j]);
    }
  } else for (const [a, b, c] of ears(G)) m.tri(F[a], F[b], F[c]);
  return G;
}

/**
 * The rough middle of a quarry-faced stone on side `S`, left standing up to `out` metres proud when its edges were dressed:
 * hewn facets from its outline `foot` ([u, v] corners on the dressed face, counter-clockwise from the bottom left) up to a
 * broken crown that comes out that far at its highest. `soft` (0-1): how far time has rounded the facets. `from`: where
 * the stone's grain starts (it runs on over the rough face).
 */
function boss(m, S, foot, out, soft, ink, from, rand) {
  const [us, vs] = [0, 1].map((k) => foot.map((p) => p[k]));
  const [u0, v0, w, h] = [Math.min(...us), Math.min(...vs), Math.max(...us) - Math.min(...us), Math.max(...vs) - Math.min(...vs)];
  const high = rand.int(0, 4);
  const n = foot.length;
  const crown = [[0.27, 0.36], [0.52, 0.24], [0.76, 0.34], [0.7, 0.72], [0.34, 0.76]].map(([a, b], k) => [u0 + (a + rand.jitter(0.06)) * w, v0 + (b + rand.jitter(0.07)) * h, out * (k === high ? 1 : rand.range(0.66, 0.97))]);
  const P = [...foot.map(([u, v]) => [u, v, 0]), ...crown];
  // Round the crown, each corner of the outline and of the crown in turn, whichever comes first.
  const turn = ([u, v]) => (Math.atan2((v - v0) / h - 0.5, (u - u0) / w - 0.5) + Math.PI * 3.25) % (Math.PI * 2);
  const [ring, top] = [foot.map((p, k) => k), crown.map((p, k) => n + k)].map((ids) => {
    const list = ids.sort((x, y) => turn(P[x]) - turn(P[y]));
    return list;
  });
  const faces = [];
  for (let i = 0, j = 0; i + j < ring.length + top.length; ) {
    const [a, b] = [ring[i % ring.length], top[j % top.length]];
    const [an, bn] = [ring[(i + 1) % ring.length], top[(j + 1) % top.length]];
    const [ta, tb] = [turn(P[an]) + (i + 1 >= ring.length ? Math.PI * 2 : 0), turn(P[bn]) + (j + 1 >= top.length ? Math.PI * 2 : 0)];
    if (j >= top.length || (i < ring.length && ta <= tb)) (faces.push([a, an, b]), i++);
    else (faces.push([a, bn, b]), j++);
  }
  faces.push([top[0], top[1], top[2]], [top[0], top[2], top[4]], [top[2], top[3], top[4]]);
  for (const f of faces) {
    const [a, b, c] = f.map((k) => P[k]);
    const f0 = unit([(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]);
    const tone = 1.03 + rand.jitter(0.1 * (1 - soft));
    m.tri(...f.map((k) => {
      const [u, v, d] = P[k];
      const at = S.at(u, v, d);
      // Each facet has its own light, softened towards the lie of the whole; at its foot it lies flat with the dressed
      // face, so that it swells out of it without a crease.
      const rim = k < n;
      const q = rim ? 1 : soft;
      const [lu, lv] = rim ? [0, 0] : [((u - u0) / w - 0.5) * 0.9, ((v - v0) / h - 0.5) * 0.9];
      const nn = S.dir(f0[0] * (1 - q) + lu * q, f0[1] * (1 - q) + lv * q, f0[2] * (1 - q) + q, u);
      return vertex(m, at, nn, rim ? ink('face', at, S.dir(0, 0, 1, u)) : ink('mid', at, nn, tone), ...lay(from, u, v));
    }));
  }
}

/** Triangles that fill the outline `p` ([u, v] corners, counter-clockwise, dents and all), the fattest first. */
function ears(p) {
  const side = (a, b, c) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]);
  const long = (a, b) => (p[b][0] - p[a][0]) ** 2 + (p[b][1] - p[a][1]) ** 2;
  const left = [...p.keys()];
  const list = [];
  while (left.length > 3) {
    let [best, most] = [0, -Infinity];
    for (let i = 0; i < left.length; i++) {
      const [a, b, c] = [left[(i + left.length - 1) % left.length], left[i], left[(i + 1) % left.length]];
      const s = side(a, b, c);
      const clear = s > 1e-9 && !left.some((q) => q !== a && q !== b && q !== c && side(a, b, q) >= 0 && side(b, c, q) >= 0 && side(c, a, q) >= 0);
      const fat = clear ? s / Math.max(long(a, b), long(b, c), long(c, a)) : -1;
      if (fat > most) [best, most] = [i, fat];
    }
    list.push([left[(best + left.length - 1) % left.length], left[best], left[(best + 1) % left.length]]);
    left.splice(best, 1);
  }
  list.push(left);
  return list;
}

/** How far the outline `c` ({ u, v } corners) turns at corner k (radians). */
function bend(c, k) {
  const [a, p, b] = [c[(k + c.length - 1) % c.length], c[k], c[(k + 1) % c.length]];
  const [x0, y0, x1, y1] = [p.u - a.u, p.v - a.v, b.u - p.u, b.v - p.v];
  return Math.abs(Math.atan2(x0 * y1 - y0 * x1, x0 * x1 + y0 * y1));
}

/**
 * A rough stone set in mortar: `cell`, its outline (corners { u, v }, counter-clockwise, in the middle of the joints).
 * Its corners are blunted (`blunt`, m), its edge goes under the mortar (`under`, m), and a smaller blunt face stands
 * `belly` proud, nowhere more than `most` (`top`: how much of the outline it takes; 0: the stone comes to one low crown).
 */
function boulder(m, S, cell, o, ink, rand) {
  const n = cell.length;
  const P = inset(cell.map((c) => [c.u, c.v]), cell.map(() => o.gap));
  const cu = sum(P.map((p) => p[0])) / n;
  const cv = sum(P.map((p) => p[1])) / n;
  const [tu, tv] = o.tilt ?? [0, 0];
  const from = grain(rand, {});
  const put = (u, v, w, lean, kind) => {
    const l = Math.hypot(u - cu, v - cv) || 1;
    const p = S.at(u, v, w);
    const nn = S.dir(((u - cu) / l) * Math.sin(lean) - tu, ((v - cv) / l) * Math.sin(lean) - tv, Math.cos(lean), u);
    return vertex(m, p, nn, ink(kind, p, nn, 1), ...lay(from, u, v));
  };
  // A corner that turns becomes two; a joint that only just bends the outline is left out.
  const rim = [];
  const corners = [];
  P.forEach((p, k) => {
    const a = P[(k + n - 1) % n];
    const b = P[(k + 1) % n];
    const [la, lb] = [Math.hypot(a[0] - p[0], a[1] - p[1]) || 1, Math.hypot(b[0] - p[0], b[1] - p[1]) || 1];
    const [da, db] = [[(a[0] - p[0]) / la, (a[1] - p[1]) / la], [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb]];
    const turns = bend(cell, k);
    if (turns > 0.7) {
      const [ra, rb] = [Math.min(la * 0.4, o.blunt * rand.range(0.6, 1.5)), Math.min(lb * 0.4, o.blunt * rand.range(0.6, 1.5))];
      corners.push({ at: p, from: rim.length });
      rim.push([p[0] + da[0] * ra, p[1] + da[1] * ra], [p[0] + db[0] * rb, p[1] + db[1] * rb]);
    } else if (turns > 0.25) rim.push(p);
  });
  const R = rim.map(([u, v]) => put(u, v, o.under, 0.6, 'set'));
  const r = R.length;
  if (!o.top || corners.length < 3) {
    const c = put(cu, cv, o.belly, 0, 'mid');
    for (let k = 0; k < r; k++) m.tri(c, R[k], R[(k + 1) % r]);
    return;
  }
  const top = corners.map(({ at }) => [cu + (at[0] - cu) * o.top * rand.range(0.88, 1.06), cv + (at[1] - cv) * o.top * rand.range(0.88, 1.06)]);
  const T = top.map(([u, v]) => put(u, v, Math.min(o.most, o.belly + tu * (u - cu) + tv * (v - cv)), o.soft ?? 0.3, 'face'));
  corners.forEach(({ from }, i) => {
    const j = (i + 1) % corners.length;
    const to = corners[j].from;
    m.tri(T[i], R[from], R[from + 1]);
    // Along the edge to the next corner: the first part hangs from this one, the rest from that, parted where it folds least.
    const span = (to - from - 1 + r) % r;
    const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const at = (k) => rim[(from + 1 + k) % r];
    let [half, most] = [0, -Infinity];
    for (let h = 0; h <= span; h++) {
      const least = Math.min(area(top[i], at(h), top[j]), ...Array.from({ length: span }, (_, k) => area(k < h ? top[i] : top[j], at(k), at(k + 1))));
      if (least > most) [half, most] = [h, least];
    }
    for (let k = 0; k < span; k++) m.tri(k < half ? T[i] : T[j], R[(from + 1 + k) % r], R[(from + 2 + k) % r]);
    m.tri(T[i], R[(from + 1 + half) % r], T[j]);
  });
  for (let k = 1; k + 1 < T.length; k++) m.tri(T[0], T[k], T[k + 1]);
}

// ---------------------------------------------------------------- the stone's colour

/**
 * The colours of a piece `H` metres tall. `look`: `stones` (the tones its blocks come in), `edge` (a worn edge), `joint`
 * (down in a joint), `mortar` (what rough stones are set in), `bed` (the softer beds of a bedded stone), `dirt` (what
 * gathers at the foot), `moss` [dark, light], `worn` (0–1: how pale the edges are worn), `jitter` (how far one stone's
 * tone strays). `g.moss` (0–1): how much of it is green; `g.filled` (0–1): how green a joint is before it grows full (the
 * lower, the more do). Returns `tone(rand)`, one stone's own tone; `ink(T)`, the colours of a stone of that tone by place;
 * `heart`, what shows behind the stones; and `fill(p)`, how full of moss a joint is there.
 */
function stoneInk(seed, look, g, H) {
  const nz = noise3(seed * 13 + 5);
  const tones = look.stones.map(hex);
  const [edge, seam, dirt, bed] = [look.edge, look.joint, look.dirt, look.bed ?? look.joint].map(hex);
  const moss = look.moss?.map(hex);
  const worn = look.worn ?? 0.5;
  const k = 4 / H;
  /** How green a point is, 0–1: in the joints and on what faces up first, more at the foot and under the coping. */
  const green = (kind, p, n) => {
    if (!moss) return 0;
    const patch = nz(p[0] * 1.3 * k + 11, p[1] * 1.1 * k, p[2] * 1.3 * k) * 0.9 + nz(p[0] * 4.3 * k, p[1] * 4.3 * k + 3, p[2] * 4.3 * k) * 0.55;
    const wet = 0.45 * clamp01(n[1]) + 0.42 * clamp01(1 - p[1] / (H * 0.24)) + 0.2 * smooth(0.7, 1, p[1] / H);
    const low = { rim: 0.55, face: 0.02, mid: -0.34, flute: 0.05, foot: 0.4, broken: 0.05 }[kind] ?? 0;
    return clamp01((patch + wet + low - (1 - g.moss)) * 1.5);
  };
  /** How full of moss a joint is at `p`, 0–1: the same for every stone that meets there. */
  const fill = moss && g.filled ? (p) => smooth(g.filled, g.filled + 0.3, green('rim', p, [0, 0, 0])) : undefined;
  const ink = (T, wash = 1) => Object.assign((kind, p, n, tone = 1) => {
    // Slow stains across the whole piece, and a little life within each stone.
    const slow = nz(p[0] * 0.75 * k + 3, p[1] * 0.9 * k, p[2] * 0.75 * k);
    const fine = nz(p[0] * 4.1 * k, p[1] * 4.1 * k + 9, p[2] * 4.1 * k);
    let c = scale3(T, wash * tone * (1 + 0.09 * slow + 0.08 * fine));
    if (kind === 'face' || kind === 'arris') c = mix3(c, scale3(edge, tone), worn * clamp01(0.55 + 0.7 * fine) * (kind === 'arris' ? 1 : 0.7));
    if (kind === 'broken') c = mix3(c, scale3(edge, 0.86), 0.55);
    if (kind === 'flute') c = scale3(c, 0.6);
    const foot = smooth(0.13 * H, 0, p[1]);
    c = mix3(c, dirt, 0.42 * foot * (0.75 + 0.5 * fine));
    if (kind === 'rim') c = mix3(seam, c, 0.16);
    if (kind === 'foot') c = mix3(seam, c, 0.5);
    if (kind === 'set') c = mix3(seam, c, 0.72);
    if (kind === 'bed') c = mix3(c, scale3(bed, tone), 0.62);
    if (moss) {
      const deep = kind === 'rim' ? 0.5 + 0.5 * (fill?.(p) ?? 0) : 1;
      c = mix3(c, scale3(mix3(moss[0], moss[1], clamp01(0.45 + 0.9 * fine)), deep), green(kind, p, n) * (kind === 'rim' || kind === 'foot' ? 0.95 : 0.72));
    }
    return c;
  }, { fill });
  // (Pale mortar only where stones are set in it: behind an open joint it would glint through as light specks.)
  const mortar = hex((g.mortar === undefined ? null : look.mortar) ?? look.joint);
  return {
    nz,
    moss,
    green,
    fill,
    ink,
    /** A stone's own tone: one of the finish's, strayed a little. `wash`: darker or paler (under a coping, say). */
    tone: (rand, wash = 1) => scale3(rand.pick(tones), wash * (1 + rand.jitter(look.jitter ?? 0.07))),
    /** What shows behind the stones: the dark in an open joint, or the mortar they are set in. */
    heart: (p, n) => {
      const c = scale3(mortar, 1 + 0.12 * nz(p[0] * 2.3 * k, p[1] * 2.3 * k, p[2] * 2.3 * k + 5));
      return mix3(mix3(c, dirt, 0.4 * smooth(0.13 * H, 0, p[1])), moss ? scale3(moss[0], 0.7) : c, 0.8 * green('rim', p, n));
    },
  };
}

// ---------------------------------------------------------------- laying courses

/**
 * Cut a course from x0 to x1 into `count` stones, their joints at least `lap` from the joints `under` them where that can be had.
 * `ends`: the first and last stone's own lengths (0: as it falls). Returns every joint, both ends included.
 */
function cut(rand, x0, x1, count, lap, under, ends = [0, 0], even = 0.6) {
  let best = null;
  let most = -Infinity;
  const inner = count - ends.filter(Boolean).length;
  for (let t = 0; t < 90; t++) {
    const w = Array.from({ length: inner }, () => even + rand.next());
    const k = (x1 - x0 - ends[0] - ends[1]) / sum(w);
    const xs = [x0];
    if (ends[0]) xs.push(x0 + ends[0]);
    for (const q of w) xs.push(xs[xs.length - 1] + q * k);
    if (ends[1]) xs.push(x1);
    xs[xs.length - 1] = x1;
    const joints = xs.slice(1, -1);
    const near = Math.min(9, ...joints.map((x) => Math.min(9, ...under.map((u) => Math.abs(u - x)))));
    const score = Math.min(1, near / lap) + rand.next() * 0.15;
    if (score > most) {
      most = score;
      best = xs;
    }
  }
  return best;
}

/** `total` split as `parts` say (their share of it), each strayed by up to `stray`. */
function heights(rand, parts, total, stray) {
  const w = parts.map((p) => p * (1 + rand.jitter(stray)));
  const k = total / sum(w);
  return w.map((p) => p * k);
}

// ---------------------------------------------------------------- the wall

/**
 * A wall of stone, `size` [length, height, depth]: a plinth, a body of courses set back from it and a coping of slabs
 * right through it. Its ends are finished corners (a stone through the wall, then two side by side, course about) and
 * flush, so two walls end to end meet in one more joint. `g`: `work` (the finish, above), `plinth` and `coping` (their
 * heights, m), `courses` (the body's, their share of its height), `set` (how far the body stands back, m), `stones`
 * [body, plinth, coping] (to a course), `quoin` [short, long] (the end stones' lengths, m), `edge` (worn edge, m),
 * `deep` (a joint's depth, m), `arris` (outside corners, m), `lean` (how unevenly the blocks sit, m), `soft` (how rounded
 * their faces are), `sink` (how far the coping's slabs have settled, m).
 * Wear: `wear` (0–1: how many outside corners are knocked), `dips` (places to a metre where a joint's edge is worn
 * back), `chips` (0–1: broken corners), `cracks` (0–1: long blocks cracked through), `mids` (blocks longer than this many
 * metres have a corner in the middle of their face); with moss `moss`, `filled` (stoneInk) and `fringe` (places to a metre
 * where it creeps over an edge). For bedded stone `ribs` (0–1: how many blocks stand in bands, the others are hollowed)
 * and `rib` (how far a soft bed stands back, m). For rubble `mortar` (how deep that lies, m) and `fill`: `stone` (their
 * length, m), `pairs` (0–1: two small ones for a large one), `stray` (how crooked, m), `gap`, `belly`, `blunt` (m), `top`
 * (the flat of a face, a share of it) and `small` (m²: smaller stones come to a low crown).
 * From far off `seam` (0–1: how bright a joint is beside the stones, for the lighter model; mortar shows its own colour).
 */
export function ruinWallMesh(seed, size, g, look, level) {
  const plan = wallPlan(seed, size, g, look);
  return level ? farWall(plan, wallStones(wallPlan(seed, size, g, look)), level) : wallStones(plan);
}

/** Where every stone of the wall lies, and its tone: every level of detail draws this one plan. */
function wallPlan(seed, size, g, look) {
  const [W, H, D] = size;
  const rand = rng(seed);
  const inks = stoneInk(seed, look, g, H);
  const [hx, hz] = [W / 2, D / 2];
  const body = heights(rand, g.courses, H - g.plinth - g.coping, 0.06);
  const [short, long] = g.quoin;
  const rows = [];
  const lay = (h, kind) => {
    const i = rows.length;
    const last = rows[i - 1];
    const under = (k) => last?.[k].slice(1, -1) ?? [];
    const count = g.stones[kind === 'body' ? 0 : kind === 'plinth' ? 1 : 2];
    const through = i % 2 === 1;
    const single = through || kind !== 'body' || g.work === 'rubble';
    const end = () => (through ? short * rand.range(0.88, 1.15) : long * rand.range(0.86, 1.14));
    const [l, r] = [end(), end()];
    const front = cut(rand, -hx, hx, count, 0.24, under('front'), kind === 'coping' ? [0, 0] : [l, r]);
    // A slab of the coping, and a stone through the wall, is as long on the back as on the front.
    const back = kind === 'coping' ? front.map((x) => -x).reverse() : cut(rand, -hx, hx, count, 0.24, under('back'), single && kind === 'body' ? [r, l] : [end(), end()]);
    const z = hz - (kind === 'body' ? g.set : 0);
    const pair = () => (single ? [-z, z] : [-z, rand.range(-0.05, 0.05), z]);
    const y0 = last?.y1 ?? 0;
    const row = { kind, y0, y1: kind === 'coping' ? H : y0 + h, z, front, back, right: pair(), left: pair() };
    // Under the coping the stone is darker: the rain runs off it there.
    const wash = kind === 'body' && i === g.courses.length ? 0.93 : 1;
    const tone = () => inks.tone(rand, wash);
    const n = front.length - 1;
    row.tones = { front: Array.from({ length: n }, tone), right: [], left: [] };
    row.tones.back = kind === 'coping' ? [...row.tones.front].reverse() : Array.from({ length: back.length - 1 }, tone);
    // The corner stones keep their tone round the corner: [the wall's end, its stones from the front round to the back].
    const T = row.tones;
    T.right = row.right.length > 2 ? [T.front[n - 1], T.back[0]] : [T.front[n - 1]];
    T.left = row.left.length > 2 ? [T.back[back.length - 2], T.front[0]] : [T.front[0]];
    if (single) [T.back[0], T.back[back.length - 2]] = [T.front[n - 1], T.front[0]];
    // Slabs settle by a little; one stands at the wall's full height.
    if (kind === 'coping') row.drop = front.slice(1).map((_, k) => (k === 1 ? 0 : -rand.range(0.15, 1) * g.sink));
    rows.push(row);
  };
  lay(g.plinth, 'plinth');
  for (const h of body) lay(h, 'body');
  lay(g.coping, 'coping');
  // Rough stones: between the corner stones of each course, on each face.
  const fill = g.work === 'rubble' ? { front: rubble(rand.fork('front'), inks, rows, 'front', g), back: rubble(rand.fork('back'), inks, rows, 'back', g) } : null;
  const face = {
    front: (z) => plane([0, 0, z], [1, 0, 0], [0, 1, 0]),
    back: (z) => plane([0, 0, -z], [-1, 0, 0], [0, 1, 0]),
    right: (x = hx) => plane([x, 0, 0], [0, 0, -1], [0, 1, 0]),
    left: (x = hx) => plane([-x, 0, 0], [0, 0, 1], [0, 1, 0]),
    top: (y) => plane([0, y, 0], [1, 0, 0], [0, 0, -1]),
  };
  return { rows, fill, face, inks, g, H, hx, hz, rand: rand.fork('wear') };
}

/**
 * Rough stones between the corner stones of a rubble wall: every course a row of stones of uneven length, about half of
 * them two small ones, one on the other, their beds and joints wandering (`stray`, m) but shared by the stones that
 * meet there. Returns [{ cell (corners { u, v }, counter-clockwise), tone }].
 */
function rubble(rand, inks, rows, name, g) {
  const f = g.fill;
  const body = rows.filter((r) => r.kind === 'body');
  const key = rand.range(0, 90);
  // The corner stones' inner edges: where the rubble of a course starts and stops.
  const reach = body.map((r) => [r[name][1], r[name][r[name].length - 2]]);
  const wander = (u, i, a) => {
    // Straight against the corner stones, the plinth and the coping.
    const near = Math.min(...[i - 1, i].filter((q) => q >= 0 && q < body.length).flatMap((q) => [u - reach[q][0], reach[q][1] - u]));
    return i === 0 || i === body.length ? 0 : a * smooth(0, 0.22, near) * inks.nz(u * 2.9 + key, i * 7.7, key) * 1.7;
  };
  const lines = body.map((r, i) => {
    const [a, b] = reach[i];
    return { a, b, y0: r.y0, y1: r.y1, joints: null };
  });
  const cells = [];
  let under = [];
  lines.forEach((l, i) => {
    const count = Math.max(2, Math.round((l.b - l.a) / f.stone));
    const xs = cut(rand, l.a, l.b, count, 0.13, under, [0, 0], 0.45);
    // Each joint leans: its foot and its head stray apart.
    l.joints = xs.map((u, k) => {
      const free = k > 0 && k < xs.length - 1 ? 1 : 0;
      const p = [u + free * rand.jitter(f.stray), u + free * rand.jitter(f.stray)];
      return { foot: { u: p[0], v: l.y0 + wander(p[0], i, f.stray) }, head: { u: p[1], v: l.y1 + wander(p[1], i + 1, f.stray) } };
    });
    // Which stones are two, one on the other, and where they part: never three in a row, nor level with the pair beside them.
    l.beds = [];
    for (let k = 0; k + 1 < xs.length; k++) {
      const [a, b] = [l.beds[k - 2] ?? 0, l.beds[k - 1] ?? 0];
      const pair = rand.chance(f.pairs) && !(a && b);
      const bed = 0.5 + rand.jitter(0.16);
      l.beds.push(!pair ? 0 : b && Math.abs(bed - b) < 0.13 ? b + (b > 0.5 ? -1 : 1) * rand.range(0.14, 0.24) : bed);
    }
    under = l.joints.slice(1, -1).map((j) => j.head.u);
  });
  const along = (j, t) => ({ u: j.foot.u + (j.head.u - j.foot.u) * t, v: j.foot.v + (j.head.v - j.foot.v) * t });
  lines.forEach((l, i) => {
    for (let k = 0; k + 1 < l.joints.length; k++) {
      const [L, R] = [l.joints[k], l.joints[k + 1]];
      // The joints of the courses below and above that meet this stone's beds, and its neighbours' beds that meet its joints.
      const feet = (lines[i - 1]?.joints.slice(1, -1) ?? []).map((j) => j.head).filter((p) => p.u > L.foot.u + 0.05 && p.u < R.foot.u - 0.05).sort((p, q) => p.u - q.u);
      const heads = (lines[i + 1]?.joints.slice(1, -1) ?? []).map((j) => j.foot).filter((p) => p.u > L.head.u + 0.05 && p.u < R.head.u - 0.05).sort((p, q) => q.u - p.u);
      const [bl, br] = [l.beds[k - 1] ?? 0, l.beds[k + 1] ?? 0];
      const bed = l.beds[k];
      const parts = bed ? [[0, bed], [bed, 1]] : [[0, 1]];
      for (const [t0, t1] of parts) {
        const side = (j, t) => (t > t0 + 0.12 && t < t1 - 0.12 ? [along(j, t)] : []);
        const cell = [t0 ? along(L, t0) : L.foot, ...(t0 ? [] : feet), t0 ? along(R, t0) : R.foot, ...(br ? side(R, br) : []), t1 < 1 ? along(R, t1) : R.head, ...(t1 < 1 ? [] : heads), t1 < 1 ? along(L, t1) : L.head, ...(bl ? side(L, bl) : [])];
        cells.push({ cell, tone: inks.tone(rand), belly: rand.range(0.4, 1) * f.belly, tilt: [rand.jitter(0.04), rand.jitter(0.04)] });
      }
    }
  });
  return cells;
}

/** How far coping slab `i` stands over slab `k` beside it (`drop`: how far each has settled); 0 at the wall's end. */
const step = (drop, i, k) => (drop[k] === undefined ? 0 : Math.max(0, drop[i] - drop[k]));

/** Where the middle of a hollowed face `w` × `h` lies, a little off centre: a line along a long one, a point on a short one. */
function middle(rand, w, h) {
  const run = Math.max(0, w - h * 0.9) / 2;
  return { run, mid: [rand.jitter(run ? h * 0.3 : w * 0.2), rand.jitter(h * 0.2)] };
}

/** The wall near by: every stone. */
function wallStones({ rows, fill, face, inks, g, H, hx, hz, rand }) {
  const m = new Mesh();
  const { edge: b, deep: d, set } = g;
  const J = joint(b, d);
  const A = arris(g.arris);
  // The foot of the coping and the head of the plinth reach back to the body behind them.
  const ledge = { ...joint(b * 1.2, d + set), set };
  // Behind the joints: the dark, or the mortar the stones are set in.
  const bed = g.mortar ?? d + 0.014;
  const top = H - g.sink - d - 0.008;
  const core = [hx - Math.max(bed, d + 0.004), hz - set - bed];
  heart(m, 0, top, core, core, g.mortar === undefined ? 0 : 0.028, inks);
  sheet(m, face.top(top), -core[0], -core[1], core[0], core[1], inks.heart);
  for (const name of fill ? ['front', 'back'] : [])
    for (const q of fill[name]) {
      const [us, vs] = [q.cell.map((c) => c.u), q.cell.map((c) => c.v)];
      const small = (Math.max(...us) - Math.min(...us)) * (Math.max(...vs) - Math.min(...vs)) < g.fill.small;
      boulder(m, face[name](hz - set), q.cell, { gap: g.fill.gap, under: -bed - 0.005, belly: q.belly * (small ? 0.8 : 1), tilt: q.tilt, top: small ? 0 : g.fill.top, blunt: g.fill.blunt, soft: 0.28, most: set - 0.002 }, inks.ink(q.tone), rand);
    }
  // How full of moss each bed is, one depth from end to end (and between two of them the joints go from the one to the other),
  // so that the stones that meet there meet in one line; its colour still comes and goes.
  const beds = inks.fill && [0, ...rows.map((r) => r.y1)].map((y) => mean1(Array.from({ length: 12 }, (_, q) => inks.fill([hx * ((q + 0.5) / 6 - 1), y, q % 2 ? hz : -hz]))));
  rows.forEach((row, i) => {
    const { kind, y0, y1, z, tones, drop } = row;
    const moss = beds && ((_, v) => beds[i + 1] + (beds[i] - beds[i + 1]) * (1 - (drop ? Math.round : clamp01)((v - y0) / (y1 - y0))));
    const n = row.front.length - 1;
    const flush = kind !== 'body';
    const V = flush ? { ...J, whole: true } : J;
    const [below, above] = [i === 0 ? OPEN : kind === 'coping' ? ledge : J, kind === 'plinth' ? ledge : J];
    // Where an outside corner is knocked: both faces of the stone share it (along it from the bottom, or from the left).
    const knocks = (len) => (rand.chance(g.wear * 0.9) ? [{ s: rand.range(0.2, 0.8) * len, bite: 0.006 + 0.026 * rand.next() ** 1.6 }] : []);
    const corner = { right: [knocks(y1 - y0), knocks(y1 - y0)], left: [knocks(y1 - y0), knocks(y1 - y0)] };
    const crest = drop?.map((_, k) => [knocks(row.front[k + 1] - row.front[k]), knocks(row.front[k + 1] - row.front[k])]);
    for (const [name, xs] of [['front', row.front], ['back', row.back]]) {
      const S = face[name](z);
      const full = inks.fill && ((u, v) => inks.fill(S.at(u, v)));
      const isBack = name === 'back';
      for (let k = 0; k + 1 < xs.length; k++) {
        if (fill && kind === 'body' && k > 0 && k + 2 < xs.length) continue;
        const [u0, u1] = [xs[k], xs[k + 1]];
        const [atL, atR] = [k === 0, k === xs.length - 2];
        // (Seen from behind, the wall's right end is on the left.)
        const slab = drop ? (isBack ? n - 1 - k : k) : 0;
        const t = y1 + (drop ? drop[slab] : 0);
        // How far this slab's top stands over the next one's, on its left and on its right.
        const [stepL, stepR] = drop ? (isBack ? [1, -1] : [-1, 1]).map((q) => step(drop, slab, slab + q)) : [0, 0];
        const [endL, endR] = isBack ? [corner.right[1], corner.left[1]] : [corner.left[0], corner.right[0]];
        // (`q`: on the wall's end the joints are as deep as anywhere, under the coping and over the plinth too.)
        const cell = [{ u: u0, v: y0, e: below, q: d }, { u: u1, v: y0, e: atR ? A : V, q: d }];
        if (atR) for (const q of endR) cell.push({ u: u1, v: y0 + q.s, e: A, bite: q.bite });
        cell.push({ u: u1, v: t, e: drop ? A : above, q: d + stepR, set: stepR });
        if (drop) for (const q of crest[slab][isBack ? 1 : 0]) cell.push({ u: isBack ? u1 - q.s : u0 + q.s, v: t, e: A, bite: q.bite });
        cell.push({ u: u0, v: t, e: atL ? A : V, q: d + stepL, set: stepL });
        if (atL) for (const q of endL) cell.push({ u: u0, v: y0 + q.s, e: A, bite: q.bite });
        const ink = inks.ink(tones[name][k]);
        const sit = () => ({
          lift: flush ? -rand.range(0, 0.003) : rand.range(-0.7, 0.35) * g.lean,
          tilt: flush ? [0, 0] : [rand.jitter(g.lean * 0.7), rand.jitter(g.lean * 1.1)],
          soft: g.soft,
          grain: grain(rand, g),
          brim: A.w,
          moss,
        });
        if (kind === 'body' && !atL && !atR && u1 - u0 > 0.85 && rand.chance(g.cracks ?? 0)) {
          for (const part of crack(rand, cell)) stone(m, S, worn(rand, part, g, full), sit(), ink);
          continue;
        }
        const o = sit();
        if (g.work === 'bedded' && kind === 'body') {
          // Some blocks stand in ribs, the others are hollowed by the wind.
          if (rand.chance(g.ribs)) {
            stone(m, S, ...ribs(rand, cell, g, o), ink);
            // (Its other face, round the corner, goes without their knocks too.)
            if (atL) endL.length = 0;
            if (atR) endR.length = 0;
          }
          else {
            const outline = worn(rand, cell, g);
            const face = { ...o, soft: -0.1, ...middle(rand, u1 - u0, t - y0), belly: -Math.min(g.rib * rand.range(0.6, 1.5), d + o.lift), midKind: rand.chance(0.6) ? 'bed' : 'mid' };
            // (A soft bed runs right across its stone; stopping short of its sides, it would look like a panel.)
            if (face.midKind === 'bed') face.ends = [u0 + b * 4, u1 - b * 4];
            stone(m, S, outline, face, ink);
          }
          continue;
        }
        if (kind === 'body' && !fill && u1 - u0 > g.mids) o.mid = [rand.jitter((u1 - u0) * 0.14), rand.jitter((t - y0) * 0.14)];
        stone(m, S, worn(rand, cell, g, full), o, ink);
      }
    }
    for (const name of ['right', 'left']) {
      const zs = row[name];
      for (let k = 0; k + 1 < zs.length; k++) {
        const t = y1 + (drop ? drop[name === 'right' ? n - 1 : 0] : 0);
        const [atL, atR] = [k === 0, k === zs.length - 2];
        // (The right end's left edge is the front corner; the left end's is the back one.)
        const [endL, endR] = name === 'right' ? corner.right : [corner.left[1], corner.left[0]];
        const foot = drop ? { q: d + set, set } : {};
        const head = kind === 'plinth' ? { q: d + set, set } : {};
        const [low, high] = [drop, kind === 'plinth'].map((q) => (q ? { ...J, in: ledge.in } : J));
        const cell = [{ u: zs[k], v: y0, e: i === 0 ? OPEN : low, ...(atL ? foot : {}) }, { u: zs[k + 1], v: y0, e: atR ? A : J, ...(atR ? foot : {}) }];
        if (atR) for (const q of endR) cell.push({ u: zs[k + 1], v: y0 + q.s, e: A, bite: q.bite });
        cell.push({ u: zs[k + 1], v: t, e: drop ? A : high, ...(atR ? head : {}) }, { u: zs[k], v: t, e: atL ? A : J, ...(atL ? head : {}) });
        if (atL) for (const q of endL) cell.push({ u: zs[k], v: y0 + q.s, e: A, bite: q.bite });
        stone(m, face[name](), cell, { lift: i % 3 === 0 ? 0 : -rand.range(0, 0.003), soft: g.soft, grain: grain(rand, g), brim: A.w, moss }, inks.ink(tones[name][k]));
      }
    }
    if (!drop) return;
    for (let k = 0; k < n; k++) {
      const [u0, u1] = [row.front[k], row.front[k + 1]];
      const [L, R] = [step(drop, k, k - 1), step(drop, k, k + 1)].map((s) => (s ? { ...J, w: -d - s, set: s } : J));
      const cell = [{ u: u0, v: -z, e: A, q: d }];
      for (const q of crest[k][0]) cell.push({ u: u0 + q.s, v: -z, e: A, bite: q.bite });
      cell.push({ u: u1, v: -z, e: k === n - 1 ? A : R, q: d }, { u: u1, v: z, e: A, q: d });
      for (const q of crest[k][1]) cell.push({ u: u0 + q.s, v: z, e: A, bite: q.bite });
      cell.push({ u: u0, v: z, e: k === 0 ? A : L, q: d });
      stone(m, face.top(H + drop[k]), cell, { mid: [rand.jitter(0.12), rand.jitter(0.05)], belly: -rand.range(0.002, 0.007), soft: g.soft, grain: grain(rand, g), brim: A.w, moss: moss && (() => beds[i + 1]) }, inks.ink(tones.front[k]));
    }
  });
  return m;
}

/**
 * The dark heart behind a piece's joints from `y0` (half its width and depth: `a`) up to `y1` (`b`), its corners cut off by
 * `c` where a knocked corner stone would bare it.
 */
function heart(m, y0, y1, a, b, c, inks) {
  const round = (y, [x, z]) => (c ? [[x - c, z], [x, z - c], [x, c - z], [x - c, -z], [c - x, -z], [-x, c - z], [-x, z - c], [c - x, z]] : [[x, z], [x, -z], [-x, -z], [-x, z]]).map(([u, v]) => [u, y, v]);
  const [low, high] = [round(y0, a), round(y1, b)];
  const from = m.I.length;
  low.forEach((p, i) => {
    const j = (i + 1) % low.length;
    const [q, t, r] = [low[j], high[j], high[i]];
    const n = unit([(q[2] - p[2]) * (r[1] - p[1]) * -1 + 0, 0, (q[0] - p[0]) * (r[1] - p[1])]);
    // (Mortar has a grain of its own, finer than a stone's.)
    m.quad(...[p, q, t, r].map((x) => vertex(m, x, n, inks.heart(x, n), (x[0] * n[2] - x[2] * n[0]) * FINE * 1.5, x[1] * FINE * 1.5)));
  });
  unseen(m, from);
}

/** The triangles from `from` on lie behind the stones (shown() leaves them out). */
const unseen = (m, from) => (m.hidden ??= []).push([from, m.I.length]);

/** A flat rectangle on side `S` from (u0, v0) to (u1, v1), `w` out from it, coloured by `colour(p, n)`. */
function sheet(m, S, u0, v0, u1, v1, colour, w = 0) {
  const n = S.dir(0, 0, 1);
  const i = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => {
    const p = S.at(u, v, w);
    return vertex(m, p, n, colour(p, n), u, v);
  });
  m.quad(i[0], i[1], i[2], i[3]);
}

/**
 * The weather's work on a stone's outline: corners and edges worn back, now and then a corner broken off. `full(u, v)`:
 * how full of moss a joint is there (0–1): it creeps in over the stone's edge in a ragged fringe.
 */
function worn(rand, cell, g, full) {
  const n = cell.length;
  const plain = (e) => !e.open && !e.arris;
  let list = cell.map((c) => (rand.chance(0.7) && !c.bite && !c.still ? { ...c, x: rand.next() ** 2 * g.edge * 2.4 } : c));
  // A corner between two joints breaks off: two take its place, with a slanting break between them.
  if (rand.chance(g.chips ?? 0)) {
    const free = [...cell.keys()].filter((k) => [cell[k].e, cell[(k + n - 1) % n].e].every((e) => plain(e) && !e.even && !e.whole) && !cell[k].hair);
    if (free.length) {
      const k = rand.pick(free);
      const c = cell[k];
      const back = (to, s) => {
        const l = Math.hypot(to.u - c.u, to.v - c.v);
        return { u: c.u + ((to.u - c.u) / l) * s, v: c.v + ((to.v - c.v) / l) * s };
      };
      const s = rand.range(0.02, 0.05);
      const slant = rand.range(0.6, 1.7);
      list = [...list.slice(0, k), { ...back(cell[(k + n - 1) % n], s * slant), e: { ...broken(rand.range(0.035, 0.08), g.deep), at: g.mortar === undefined ? { u: c.u, v: c.v } : undefined } }, { ...back(cell[(k + 1) % n], s / slant), e: c.e }, ...list.slice(k + 1)];
    }
  }
  // Long edges aren't ruled lines: here and there they are worn further back, and moss creeps down over them (never as far
  // as the stone's other edge).
  const thin = Math.min(...[cell.map((c) => c.u), cell.map((c) => c.v)].map((q) => Math.max(...q) - Math.min(...q)));
  const most = Math.max(0, thin - g.edge - g.arris) * 0.6;
  return list.flatMap((c, k) => {
    const q = list[(k + 1) % list.length];
    const long = Math.hypot(q.u - c.u, q.v - c.v);
    if (!plain(c.e) || c.e.broken || c.e.whole || c.hair || long < 0.25) return [c];
    const bed = q.u - c.u > Math.abs(q.v - c.v);
    const green = !bed && full && full(c.u + (q.u - c.u) / 2, c.v + (q.v - c.v) / 2) > 0.4;
    const count = Math.min(3, Math.floor(long * (green ? g.fringe : g.dips) + rand.next()));
    return [c, ...Array.from({ length: count }, (_, i) => {
      const s = (i + 0.5 + rand.jitter(count > 1 ? 0.3 : 0.32)) / count;
      return { u: c.u + (q.u - c.u) * s, v: c.v + (q.v - c.v) * s, e: c.e, x: Math.min((green ? 0.09 : 0.05) * rand.next() ** 1.6 + 0.005, most) };
    })];
  });
}

/**
 * A block of bedded stone: its softer beds weathered back, so the face stands in ribs. `cell`: four corners, from the
 * bottom left round (knocks on an outside corner are left out). `ends`: how far up its beds come out on its left and its
 * right side, filled in by the first face that asks: round an outside corner they run on. Returns stone()'s cell and its settings.
 */
function ribs(rand, cell, g, o, ends = [[], []]) {
  const [bl, br, tr, tl] = cell.filter((c) => !c.bite);
  const soft = rand.int(0, 1);
  // One thin soft bed between two hard ones, or a hard one between soft ones.
  const at = soft ? [rand.range(0.28, 0.42), rand.range(0.54, 0.72)] : [rand.range(0.2, 0.36), rand.range(0.62, 0.8)];
  const side = (a, b, t, e, i) => {
    const low = (i + soft) % 2 === 1;
    return { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t, e, lift: low ? -g.rib * rand.range(0.7, 1.25) : g.rib * 0.2, tone: low ? 0.9 : 1.05, kind: low ? 'bed' : undefined, x: low ? rand.range(0.006, 0.024) : 0 };
  };
  const slant = rand.jitter(0.05);
  const right = at.map((t, i) => side(br, tr, (ends[1][i] ??= t + slant), br.e, i));
  const left = at.map((t, i) => side(bl, tl, (ends[0][i] ??= t - slant), tl.e, i)).reverse();
  const list = [bl, br, ...right, tr, tl, ...left].map((c) => (c.x === undefined ? { ...c, x: rand.next() ** 1.5 * g.edge * 1.6 } : c));
  // Strips from side to side, bed by bed.
  const n = list.length;
  const row = (i) => [i === 0 ? 0 : n - i, i + 1];
  const fill = [];
  for (let i = 0; i <= at.length; i++) {
    const [l0, r0] = row(i);
    const [l1, r1] = row(i + 1);
    fill.push([l0, r0, r1], [l0, r1, l1]);
  }
  return [list, { ...o, fill }];
}

/** A stone cracked through from top to bottom: the two parts of `cell` (four corners, from the bottom left round), a hair apart. */
function crack(rand, [bl, br, tr, tl]) {
  const hair = joint(0.007, 0.014);
  const s = rand.range(0.32, 0.68);
  const at = (a, b, t) => ({ u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t });
  const foot = at(bl, br, s);
  const head = at(tl, tr, s + rand.jitter(0.14));
  const mid = at(foot, head, rand.range(0.35, 0.65));
  mid.u += rand.jitter(0.06);
  return [
    [bl, { ...foot, e: hair, hair: true }, { ...mid, e: hair, hair: true }, { ...head, e: tr.e, hair: true }, tl],
    [{ ...foot, e: bl.e, hair: true }, br, tr, { ...head, e: hair, hair: true }, { ...mid, e: hair, hair: true }],
  ];
}

/**
 * The wall from far off, in the tones the `near` model shows. Level 1: the same stones, flat, a few fingers apart over a
 * darker face (a true joint is a third of a pixel here: thin and black, it would come and go with every step). Level 2:
 * its bands.
 */
function farWall({ rows, fill, face, inks, g, H, hx, hz, rand }, near, level) {
  const m = new Mesh();
  const see = shown(near);
  const { set } = g;
  const [plinth, coping] = [rows[0], rows[rows.length - 1]];
  const body = rows.slice(1, -1);
  /** The outline `ps` ([u, v]) on side S, in the tone of a run, `wash` times as bright. */
  const flat = (S, ps, run, wash = 1) => plainFace(m, ps.map(([u, v]) => S.at(u, v)), S.dir(0, 0, 1), run.map((q) => ({ ...q, c: scale3(q.c, wash) })));
  const box = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const size = (ps) => sum(ps.map(([u, v], k) => u * ps[(k + 1) % ps.length][1] - v * ps[(k + 1) % ps.length][0])) / 2;
  /** Whether a point of the near wall is seen on a side `w` from its middle, across `U`: what lies under the mortar isn't. */
  const bare = (U, w) => (p) => !fill || w - Math.abs(p[0] * U[2] - p[2] * U[0]) < g.mortar;
  /** What the near wall shows on side S, `w` from its middle, within the outline `ps` (its joints as far as their middle). */
  const within = (S, w, ps) => {
    const [U, vs] = [S.dir(1, 0, 0), ps.map((p) => p[1])];
    const seen = bare(U, w);
    const inside = (p) => {
      if (!seen(p)) return false;
      const u = p[0] * U[0] + p[2] * U[2];
      return ps.reduce((odd, [a, b], k) => {
        const [c, d] = ps[(k + 1) % ps.length];
        return b > p[1] !== d > p[1] && u < a + ((c - a) * (p[1] - b)) / (d - b) ? !odd : odd;
      }, false);
    };
    return see(S.dir(0, 0, 1), Math.min(...vs), Math.max(...vs), { inside });
  };
  if (level > 1) {
    const half = Math.ceil(body.length / 2);
    const bands = [[plinth], body.slice(0, half), body.slice(half), [coping]].map((list) => [list[0].y0, list[list.length - 1].y1]);
    const ends = [[0, bands[1][1]], [bands[1][1], H]];
    for (const [name, list, x, w] of [['front', bands, hx, hz], ['back', bands, hx, hz], ['right', ends, hz, hx], ['left', ends, hz, hx]]) {
      const S = face[name](w);
      for (const [y0, y1] of list) flat(S, box(-x, y0, x, y1), see(S.dir(0, 0, 1), y0, y1));
    }
    flat(face.top(H), box(-hx, -hz, hx, hz), see([0, 1, 0], H - 0.06, H + 0.01));
    return m;
  }
  // (A joint in mortar shows as a line no wider than the mortar, a worn one as wide as its two edges.)
  const [gap, back] = [fill ? 0.02 : 0.034, 0.012];
  const [y0, y1] = [plinth.y1, coping.y0];
  /** The share of side `name`'s body, `x` to either side of its middle, that its stones take as they are drawn, a seam apart. */
  const stones = (name, x) => {
    const wide = (r) => (fill?.[name] ? r[name][1] - r[name][0] + r[name][r[name].length - 1] - r[name][r[name].length - 2] - 2 * gap : 2 * x);
    const rough = fill?.[name] ? sum(fill[name].map((q) => size(inset(q.cell.map((c) => [c.u, c.v]), q.cell.map(() => gap))))) : 0;
    return (rough + sum(body.map((r) => (r.y1 - r.y0 - 2 * gap) * wide(r)))) / (2 * x * (y1 - y0));
  };
  // The seams are `seam` times as bright as the stones. Mortar shows its own colour, the less of it the wider these seams
  // are than the true ones.
  const dark = g.seam;
  for (const [name, w, x] of [['front', hz - set, hx], ['back', hz - set, hx], ['right', hx, hz - set], ['left', hx, hz - set]]) {
    const S = face[name](w - back);
    const run = see(S.dir(0, 0, 1), y0, y1, { inside: bare(S.dir(1, 0, 0), w) });
    const much = fill && Math.min(1, Math.max(0, (1 - run.area / (2 * x * (y1 - y0))) / (1 - stones(name, x))));
    flat(S, box(-x + back, y0, x - back, y1), fill ? run.map((q) => ({ ...q, c: mix3(q.c, inks.heart(S.at(0, q.y), S.dir(0, 0, 1)), much) })) : run, fill ? 1 : dark);
  }
  // A stone is so much brighter than its place on the wall as the seams round it are darker.
  const lay = (name, w, place, drawn) => {
    const [S, seams] = [face[name](w), 1 - size(drawn) / size(place)];
    flat(S, drawn, within(S, w, place), fill ? 1 : (1 - seams * dark) / (1 - seams));
  };
  for (const row of rows) {
    const j = row.kind === 'body' ? gap : 0;
    // (No two joints are worn alike.)
    const worn = () => j * (fill ? 1 : rand.range(0.5, 1.5));
    for (const name of ['front', 'back', 'right', 'left']) {
      const wide = name === 'front' || name === 'back';
      const w = wide ? row.z : hx;
      const xs = wide ? row[name] : [row[name][0], row[name][row[name].length - 1]];
      const n = xs.length - 1;
      for (let k = 0; k < n; k++) {
        if (fill && j && n > 1 && k > 0 && k < n - 1) continue;
        lay(name, w, box(xs[k], row.y0, xs[k + 1], row.y1), box(xs[k] + (k ? worn() : 0), row.y0 + worn(), xs[k + 1] - (k < n - 1 ? worn() : 0), row.y1 - worn()));
      }
    }
  }
  // The rough stones' corners only, drawn in to leave the mortar showing.
  for (const name of fill ? ['front', 'back'] : [])
    for (const { cell } of fill[name]) {
      const place = cell.map((c) => [c.u, c.v]);
      lay(name, hz - set, place, inset(place, cell.map(() => gap)).filter((_, k, all) => all.length <= 4 || bend(cell, k) > 0.7));
    }
  coping.front.slice(1).forEach((u1, k) => {
    const u0 = coping.front[k];
    flat(face.top(H), box(u0, -hz, u1, hz), see([0, 1, 0], H - 0.06, H + 0.01, { inside: (p) => p[0] > u0 && p[0] < u1 }));
  });
  // The plinth's ledge, and the coping's underside.
  for (const [a, b] of [[-hz, -hz + set + back], [hz - set - back, hz]]) {
    flat(face.top(y0), box(-hx, a, hx, b), see([0, 1, 0], y0 - 0.03, y0 + 0.03));
    flat(plane([0, y1, 0], [1, 0, 0], [0, 0, 1]), box(-hx, a, hx, b), see([0, -1, 0], y1 - 0.03, y1 + 0.03));
  }
  return m;
}

const mean1 = (list) => sum(list) / list.length;
const mean = (list) => [0, 1, 2].map((k) => sum(list.map((c) => c[k])) / list.length);

// ---------------------------------------------------------------- square courses (a pier's plinth, an obelisk)

/** The four sides of a square course from `y0` (half as wide as `h0`) up to `y1` (`h1`): 0 front, then right, back, left. `v` runs up its slope, 0 to `run`. */
function stage(y0, y1, h0, h1) {
  const run = Math.hypot(y1 - y0, h1 - h0);
  const [up, out] = [(y1 - y0) / run, (h1 - h0) / run];
  const sides = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([c, s]) => {
    const turn = ([x, y, z]) => [x * c + z * s, y, -x * s + z * c];
    return plane(turn([0, y0, h0]), turn([1, 0, 0]), turn([0, up, out]));
  });
  return { run, sides, half: (v) => h0 + ((h1 - h0) * v) / run };
}

/**
 * One course of square stones: `y0`–`y1`, half as wide as `h0` at its bed and `h1` at its head. `cuts[k]`: the joints
 * across side k (as a share of its width, −1 to 1); `tones`: a tone for each part of each side. `below`, `above`: what
 * its bed and its head meet (an arris: the course's top shows). `o.whole`: no knocks; `o.sound`: no broken corners; `o.still`:
 * its head's corners stay where they are; `o.split`: its top has the joint of its two stones too (pairLid()). `o.boss`: how
 * far the rough middle of each face stands out, and how far to either side of the course's middle it may reach (m).
 * Returns the knocks on its head's corners, for the top.
 */
function course(m, { y0, y1, h0, h1, cuts = [[], [], [], []], tones, below, above }, g, inks, rand, o = {}) {
  const { run, sides, half } = stage(y0, y1, h0, h1);
  const full = inks.fill && sides.map((S) => (u, v) => inks.fill(S.at(u, v)));
  // (In the joints it runs straight from corner to corner of a side, so that two courses meet in one line.)
  const moss = full && sides.map((_, k) => {
    const [a, b, c, d] = [[-h0, 0], [h0, 0], [h1, run], [-h1, run]].map(([u, v]) => full[k](u, v));
    return (u, v) => {
      const [t, s] = [clamp01(v / run), clamp01(u / (half(v) - g.deep) / 2 + 0.5)];
      return (a + (b - a) * s) * (1 - t) + (d + (c - d) * s) * t;
    };
  });
  // (On a side that leans in, the corner it shares with the next lies a little further out along it.)
  const A = arris(g.arris);
  A.slant = (y1 - y0) / Math.hypot(run, h1 - h0);
  A.out *= A.slant;
  if (o.whole) A.up = (y1 - y0) / run;
  const J = joint(g.edge, g.deep);
  const knock = (len, much = 1) => (rand.chance(o.whole ? 0 : g.wear * 1.2 * much) ? [{ s: rand.range(0.22, 0.78) * len, bite: (0.25 + 0.75 * rand.next() ** 1.5) * g.bite }] : []);
  const corners = [0, 1, 2, 3].map(() => knock(run));
  const crest = [0, 1, 2, 3].map(() => (above.arris ? knock(h1 * 2) : []));
  // The corner at the right of side k's head, broken off here and there: the edges are whole again a little way along.
  crest.off = [0, 1, 2, 3].map(() => (above.arris && !o.whole && rand.chance(g.wear * 0.8) ? rand.range(0.6, 1.5) * g.bite : 0));
  crest.off.forEach((bite, k) => {
    if (!bite) return;
    const far = () => bite * rand.range(2, 3.6) + g.arris;
    corners[k].push({ s: run - Math.min(far(), run * 0.7), bite: 0 });
    crest[k].push({ s: h1 * 2 - far(), bite: 0 });
    crest[(k + 1) % 4].unshift({ s: far(), bite: 0 });
  });
  for (const list of [...corners, ...crest]) list.sort((a, b) => a.s - b.s);
  // Where the beds of a ribbed stone come to each corner.
  const beds = [[], [], [], []];
  // (tread() draws a course's top whole when it is one or two stones, and its underside always.)
  const [over, under] = [above.arris && !o.split && cuts.some((c) => !c.length), below.arris].map((q) => (q ? { cover: true } : {}));
  for (let k = 0; k < 4; k++) {
    const at = [-1, ...cuts[k], 1];
    const n = at.length - 1;
    for (let i = 0; i < n; i++) {
      const u = (e, v) => at[e] * half(v);
      // (Where the sides lean, the corner under an arris isn't square: all three faces take the one place.)
      const tip = (side, v, w, e) => (o.whole && e.arris && (side < 0 ? !i : i === n - 1) ? { tip: [side * (w - e.out), v, e.w] } : {});
      const cell = [{ u: u(i, 0), v: 0, e: below, ...(i ? under : {}), ...tip(-1, below.out, h0, below) }, { u: u(i + 1, 0), v: 0, e: i === n - 1 ? A : J, ...(i < n - 1 ? under : {}), ...tip(1, below.out, h0, below) }];
      if (i === n - 1) for (const q of corners[k]) cell.push({ u: half(q.s), v: q.s, e: A, bite: q.bite });
      const inside = (q) => q.s - h1 > u(i, run) + (i ? 0.05 : 0) && q.s - h1 < u(i + 1, run) - (i < n - 1 ? 0.05 : 0);
      cell.push({ u: u(i + 1, run), v: run, e: above, bite: i === n - 1 ? crest.off[k] : 0, ...(i < n - 1 ? over : {}), still: o.still, ...tip(1, run - above.out, h1, above) });
      for (const q of [...crest[k]].reverse()) if (inside(q)) cell.push({ u: q.s - h1, v: run, e: above, bite: q.bite });
      cell.push({ u: u(i, run), v: run, e: i ? J : A, bite: i ? 0 : crest.off[(k + 3) % 4], ...(i ? over : {}), still: o.still, ...tip(-1, run - above.out, h1, above) });
      if (!i) for (const q of [...corners[(k + 3) % 4]].reverse()) cell.push({ u: -half(q.s), v: q.s, e: A, bite: q.bite });
      const sit = { lift: o.flush ? 0 : -rand.range(0, 1) * g.lean, soft: g.soft, grain: grain(rand, g), brim: A.w, moss: moss?.[k] };
      if (o.boss) {
        // Its dressed edges, and the rough middle between two more corners at its foot and two at its head.
        const [l, r] = [Math.max(-o.boss[1], u(i, 0) + 0.05), Math.min(o.boss[1], u(i + 1, 0) - 0.05)];
        const nick = () => rand.range(0, 0.16) * (r - l);
        const top = cell.findIndex((c) => c.v === run);
        const list = [cell[0], { ...cell[0], u: l + nick(), bite: 0 }, { ...cell[0], u: r - nick(), bite: 0 }, ...cell.slice(1, top + 1), { ...cell[top], u: r - nick(), bite: 0 }, { ...cell[top], u: l + nick(), bite: 0 }, ...cell.slice(top + 1)];
        const [a, b, c, d] = [1, 2, top + 3, top + 4];
        const ink = inks.ink(tones[k][i]);
        // (Its sides break once on the way up: two more corners, on the dressed face.)
        const more = [r - nick() * 0.4, l + nick() * 0.4].map((q) => ({ u: q, v: run * rand.range(0.35, 0.65) }));
        const n = list.length;
        const span = (x, y) => Array.from({ length: y - x + 1 }, (_, q) => x + q);
        const spot = (q) => (q < n ? list[q] : more[q - n]);
        const flat = (ids) => ears(ids.map((q) => [spot(q).u, spot(q).v])).map((t) => t.map((q) => ids[q]));
        const G = stone(m, sides[k], list, { ...sit, more, fill: [...flat([...span(b, c), n]), ...flat([...span(d, n - 1), 0, a, n + 1])] }, ink);
        boss(m, sides[k], [G[a], G[b], [more[0].u, more[0].v], G[c], G[d], [more[1].u, more[1].v]], o.boss[0], g.round ?? 0.35, ink, sit.grain, rand);
      } else if (o.ribs && !above.arris) stone(m, sides[k], ...ribs(rand, cell, g, sit, [i ? [] : beds[(k + 3) % 4], i < n - 1 ? [] : beds[k]]), inks.ink(tones[k][i]));
      else {
        if (o.mid) sit.mid = [rand.jitter(h1 * 0.12), rand.jitter(run * 0.12)];
        stone(m, sides[k], worn(rand, cell, o.sound ? { ...g, chips: 0 } : g, full?.[k]), sit, inks.ink(tones[k][i]));
      }
    }
  }
  // (A knock at a joint of the head belongs to neither stone: leave it out of the top too.)
  const seen = crest.map((list, k) => list.filter((q) => cuts[k].every((c) => Math.abs(q.s - h1 - c * h1) > 0.05)));
  seen.off = crest.off;
  return seen;
}

/**
 * What shows of the top of a square course at height `y` (half as wide as `h`) round what stands on it (`hole`: half its
 * width; 0: nothing does): the same stones as its sides' (`cuts`, `tones`, `crest`: course()'s; a course of one or two stones is drawn
 * whole), darker towards the foot of the next. `down`: its underside, where it juts out over the course below. `turn`:
 * how far its edge turns down into its sides (a splay's less than square).
 */
function tread(m, y, h, hole, { cuts, tones }, crest, g, inks, rand, down = false, turn = undefined) {
  const A = arris(g.arris, turn);
  const J = joint(g.edge, g.deep);
  let marks = [[], [], [], []];
  if (down || cuts.some((c) => !c.length)) {
    // Drawn whole over a joint of its sides: its edge laps over theirs by a millimetre, so nothing shows between them, and
    // where theirs is knocked it comes back to its full height where theirs does, at the joint.
    if (cuts.some((c) => c.length)) [A.out, A.w] = [A.out - 0.001, A.w - 0.0005];
    if (!down) marks = cuts.map((list, k) => list.flatMap((c) => [-1, 1].filter((s) => crest[k].some((q) => q.bite && (q.s - h - c * h) * s > 0)).map((s) => ({ s: h + c * h + s * J.in, bite: 0 }))));
    [cuts, tones] = [[[], [], [], []], tones.map((t) => [mean(t)])];
  }
  const up = down ? 1 : -1;
  [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([c, s], k) => {
    const turn = ([x, z]) => [x * c + z * s, 0, -x * s + z * c];
    const S = plane([0, y, 0], turn([1, 0]), turn([0, up]));
    const at = [-1, ...cuts[k], 1];
    const n = at.length - 1;
    for (let i = 0; i < n; i++) {
      const [l, r] = [i > 0, i < n - 1];
      const outer = [{ u: at[i] * h, v: up * h, e: A, turn: l ? 0 : -1, bite: l || down ? 0 : crest.off[(k + 3) % 4] }];
      const edge = down ? [] : [...crest[k], ...marks[k]].sort((a, b) => a.s - b.s);
      for (const q of edge) if (q.s - h > at[i] * h && q.s - h < at[i + 1] * h) outer.push({ u: q.s - h, v: up * h, e: A, bite: q.bite });
      outer.push({ u: at[i + 1] * h, v: up * h, e: r ? J : OPEN, turn: r ? 0 : 1, bite: r || down ? 0 : crest.off[k] });
      const inner = hole ? [{ u: r ? at[i + 1] * h : hole, v: up * hole, e: OPEN, kind: 'foot' }, { u: l ? at[i] * h : -hole, v: up * hole, e: l ? J : OPEN, kind: 'foot' }] : [{ u: 0, v: 0, e: OPEN, kind: 'mid' }];
      // From below the corners run the other way round, so each edge's kind moves one corner on.
      const cell = down
        ? [{ ...inner[1], e: OPEN }, { ...inner[0], e: r ? J : OPEN }, { ...outer[outer.length - 1], e: A }, { ...outer[0], e: l ? J : OPEN }]
        : [...outer, ...inner];
      stone(m, S, cell, { grain: grain(rand, g), soft: 0.04 }, inks.ink(tones[k][i], down ? 0.8 : 1));
    }
  });
}

/** The whole top of a square course, one stone: height `y`, half as wide as `h`, its corners worn as its sides' are (`crest`). */
function lid(m, y, h, crest, T, g, inks, rand) {
  const A = arris(g.arris);
  const ends = [[-h, -h], [h, -h], [h, h], [-h, h]];
  const cell = ends.flatMap(([u, v], k) => {
    const [a, b] = ends[(k + 1) % 4];
    return [{ u, v, e: A, bite: crest.off[(k + 3) % 4] }, ...crest[k].map((q) => ({ u: u + ((a - u) * q.s) / (h * 2), v: v + ((b - v) * q.s) / (h * 2), e: A, bite: q.bite }))];
  });
  stone(m, plane([0, y, 0], [1, 0, 0], [0, 0, -1]), cell, { mid: [rand.jitter(h * 0.15), rand.jitter(h * 0.15)], belly: -g.lean, soft: g.soft, grain: grain(rand, g) }, inks.ink(T));
}

/**
 * The same top in two stones, side by side, their joint in one line with those in the front and the back (`cuts` and `tones`:
 * stones()'s for two parts).
 */
function pairLid(m, y, h, { cuts, tones }, crest, g, inks, rand) {
  const [A, J, S] = [arris(g.arris), joint(g.edge, g.deep), plane([0, y, 0], [1, 0, 0], [0, 0, -1])];
  const at = cuts[0][0] * h;
  const ends = [[-h, -h], [h, -h], [h, h], [-h, h]];
  // The whole outline, corner by corner, each side with its knocks; then each stone's half of it.
  const line = ends.flatMap(([u, v], k) => {
    const [a, b] = ends[(k + 1) % 4];
    return [{ u, v, e: A, bite: crest.off[(k + 3) % 4] }, ...crest[k].map((q) => ({ u: u + ((a - u) * q.s) / (h * 2), v: v + ((b - v) * q.s) / (h * 2), e: A, bite: q.bite }))];
  });
  for (const [way, T] of [[-1, tones[0][0]], [1, tones[0][1]]]) {
    const mine = line.filter((c) => (c.u - at) * way > 0);
    // (Counter-clockwise: the left stone's joint runs from front to back, the right one's from back to front.)
    const front = mine.filter((c) => c.v < -h + 1e-6);
    const rest = mine.filter((c) => c.v >= -h + 1e-6);
    const cell = way < 0
      ? [...front, { u: at, v: -h, e: J }, { u: at, v: h, e: A }, ...rest]
      : [{ u: at, v: -h, e: A }, ...front, ...rest, { u: at, v: h, e: J }];
    stone(m, S, cell, { mid: [rand.jitter(h * 0.08), rand.jitter(h * 0.15)], belly: -g.lean * rand.next(), soft: g.soft, grain: grain(rand, g) }, inks.ink(T));
  }
}

// ---------------------------------------------------------------- round courses

/**
 * A turned length of stone about the y axis: `rows` from the bottom up { y, r, lean (how far its normal looks up,
 * radians), kind, T (its tone), x, z (how far its drum has slid), dip [x, z] (its bed's slope, m) }, in `seg` sides; two
 * rows at one place make a sharp edge. `rough`: how uneven its round is (m); `eight`: eased()'s.
 */
function turned(m, rows, seg, inks, { rough = 0, turn = 0, eight = 0 } = {}) {
  let run = 0;
  const rings = rows.map((q, k) => {
    run += k ? Math.hypot(q.y - rows[k - 1].y, q.r - rows[k - 1].r) : 0;
    const v = run;
    return Array.from({ length: seg + 1 }, (_, i) => {
      const a = turn + ((i % seg) / seg) * Math.PI * 2;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const r = q.r * eased(a, eight) + (rough && q.kind !== 'rim' ? rough * inks.nz(s * 2.2 + 7, q.y * 4.5, c * 2.2) * 1.6 : 0);
      const n = unit([s * Math.cos(q.lean ?? 0), Math.sin(q.lean ?? 0), c * Math.cos(q.lean ?? 0)]);
      const p = [s * r + (q.x ?? 0), q.y + (q.dip ? q.dip[0] * s + q.dip[1] * c : 0), c * r + (q.z ?? 0)];
      return vertex(m, p, n, inks.ink(q.T)(q.kind ?? 'mid', p, n, q.tone), ...lay(drumGrain(q.grain, 0.12), (i / seg) * Math.PI * 2 * rows[0].r, v));
    });
  });
  for (let k = 0; k + 1 < rows.length; k++) {
    if (Math.abs(rows[k].y - rows[k + 1].y) < 1e-6 && Math.abs(rows[k].r - rows[k + 1].r) < 1e-6) continue;
    for (let i = 0; i < seg; i++) m.quad(rings[k][i], rings[k][i + 1], rings[k + 1][i + 1], rings[k + 1][i]);
  }
}

/**
 * A fluted shaft of `n` flutes: `rows` as in turned(), each with `cut` (how deep the flutes are there, m), `chip` (an
 * arris knocked back at the edge of a drum: metres for each of them, by its number) and `deep` (a joint's depth, m).
 */
function fluted(m, rows, n, inks, eight = 0) {
  const step = (Math.PI * 2) / n;
  const rings = rows.map((q) => {
    const lean = Math.atan2(q.cut * 3.4, q.r * step) * 0.95;
    const put = (a, inner, tip, kind) => {
      const [s, c] = [Math.sin(a), Math.cos(a)];
      // (A joint full of moss is filled up to the stone.)
      const r = inner * eased(a, eight) + (kind === 'rim' && q.deep ? q.deep * (inks.fill?.([s * q.r, q.y, c * q.r]) ?? 0) : 0);
      const p = [s * r + (q.x ?? 0), q.y, c * r + (q.z ?? 0)];
      const nn = unit([Math.sin(a + tip) * Math.cos(q.lean ?? 0), Math.sin(q.lean ?? 0), Math.cos(a + tip) * Math.cos(q.lean ?? 0)]);
      return vertex(m, p, nn, inks.ink(q.T)(kind, p, nn, q.tone), ...lay(drumGrain(q.grain, 0.4), a * rows[0].r, q.y, 1));
    };
    return Array.from({ length: n }, (_, k) => {
      const a = (q.turn ?? 0) + k * step;
      const [c0, c1] = [q.chip?.[k] ?? 0, q.chip?.[(k + 1) % n] ?? 0];
      const [edge, deep] = q.kind === 'face' ? ['arris', 'flute'] : [q.kind, q.kind];
      return [put(a, q.r - c0, lean, c0 > 0.008 && q.kind === 'face' ? 'broken' : edge), put(a + step / 2, q.r - q.cut, 0, deep), put(a + step, q.r - c1, -lean, c1 > 0.008 && q.kind === 'face' ? 'broken' : edge)];
    });
  });
  for (let i = 0; i + 1 < rows.length; i++)
    for (let k = 0; k < n; k++) {
      const [a, b] = [rings[i][k], rings[i + 1][k]];
      m.quad(a[0], a[1], b[1], b[0]);
      m.quad(a[1], a[2], b[2], b[1]);
    }
}

// ---------------------------------------------------------------- what a lighter model takes from the near one

/**
 * What the near model `m` shows, for the corners of a lighter one: `shown(m)(way, from, to, o)` looks at it from outside,
 * `way` being the way it looks back (a unit vector), and gives its faces between the heights `from` and `to` as a straight
 * run from foot to head: [{ c, up }, { c, up }], their mean colour and how far they lean up (a sine), joints, flutes and
 * hollows counted in, so a lighter model keeps the near one's tone in any light. `o.inside(p)`: only there. `o.courses`:
 * the dark of the level joints in it comes back as a darker foot and a paler head, so its courses still read.
 */
function shown(m) {
  // Its faces in pieces of a few centimetres: their heights by themselves, which leave most of them out, and PIECE numbers
  // for each: place, colour, lean, way out, size. (Plain numbers: a lighter wall looks through all of them for every stone.)
  const [faces, PIECE] = [[], 11];
  const corner = (i) => [m.P, m.N, m.C].map((A) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]]);
  for (let t = 0; t < m.I.length; t += 3) {
    if (m.hidden?.some(([a, b]) => t >= a && t < b)) continue;
    const q = [corner(m.I[t]), corner(m.I[t + 1]), corner(m.I[t + 2])];
    const [e, f] = [1, 2].map((k) => q[k][0].map((x, i) => x - q[0][0][i]));
    const face = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const area = Math.hypot(...face) / 2;
    if (area < 1e-8) continue;
    const k = Math.max(1, Math.ceil(Math.max(Math.hypot(...e), Math.hypot(...f), Math.hypot(...e.map((x, i) => x - f[i]))) / 0.05));
    faces.push({ q, k, out: unit(face), size: area / (k * k) });
  }
  const heights = new Float64Array(sum(faces.map((f) => f.k * f.k)));
  const all = new Float64Array(heights.length * PIECE);
  let n = 0;
  for (const { q: [q0, q1, q2], k, out, size } of faces)
    for (let i = 0; i < k; i++)
      for (let j = 0; i + j < k; j++)
        for (let o = 1; o < (i + j < k - 1 ? 3 : 2); o++, n++) {
          const [b, c] = [(i + o / 3) / k, (j + o / 3) / k];
          const at = (what, x) => q0[what][x] * (1 - b - c) + q1[what][x] * b + q2[what][x] * c;
          const p = n * PIECE;
          for (let x = 0; x < 3; x++) {
            all[p + x] = at(0, x);
            all[p + 3 + x] = at(2, x);
            all[p + 7 + x] = out[x];
          }
          all[p + 6] = at(1, 1) / (Math.hypot(at(1, 0), at(1, 1), at(1, 2)) || 1);
          all[p + 10] = size;
          heights[n] = all[p + 1];
        }
  return (way, from, to, { inside, courses } = {}) => {
    const sums = [0, 0, 0];
    const [v0, v1] = [[0, 0, 0, 0], [0, 0, 0, 0]];
    const seen = [];
    for (let k = 0; k < heights.length; k++) {
      const y = heights[k];
      if (y < from || y > to) continue;
      const b = k * PIECE;
      const w = all[b + 10] * (all[b + 7] * way[0] + all[b + 8] * way[1] + all[b + 9] * way[2]);
      if (w <= 0 || (inside && !inside([all[b], y, all[b + 2]]))) continue;
      const t = (y - from) / (to - from);
      sums[0] += w;
      sums[1] += w * t;
      sums[2] += w * (t * t);
      for (let i = 0; i < 4; i++) {
        v0[i] += w * all[b + 3 + i];
        v1[i] += w * t * all[b + 3 + i];
      }
      if (courses) seen.push([t, w, 0.3 * all[b + 3] + 0.59 * all[b + 4] + 0.11 * all[b + 5]]);
    }
    if (!sums[0]) return null;
    const middle = sums[1] / sums[0];
    const wide = sums[2] / sums[0] - middle ** 2;
    const mid = v0.map((x) => x / sums[0]);
    const slope = mid.map((x, i) => (wide > 1e-3 ? (v1[i] / sums[0] - middle * x) / wide : 0));
    const at = (t) => mid.map((x, i) => (i < 3 ? Math.min(x * 1.8, Math.max(x * 0.3, x + slope[i] * (t - middle))) : Math.min(0.6, Math.max(-0.6, x + slope[i] * (t - middle)))));
    // How far the light and dark of its joints stray from that straight run, height by height.
    let crisp = 0;
    if (courses) {
      const bins = Array.from({ length: 12 }, () => [0, 0]);
      const bright = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
      for (const [t, w, l] of seen) {
        const b = bins[Math.min(11, Math.floor(t * 12))];
        b[0] += w;
        b[1] += (w * l) / bright(at(t));
      }
      const full = bins.filter((b) => b[0]);
      const mean = sum(full.map((b) => b[1])) / sum(full.map((b) => b[0]));
      crisp = Math.min(0.9, courses * Math.sqrt((12 * sum(full.map((b) => b[0] * (b[1] / b[0] - mean) ** 2))) / sum(full.map((b) => b[0]))));
    }
    const run = [0, 1].map((t) => {
      const v = at(t);
      return { c: scale3(v, 1 + (t - 0.5) * crisp), up: v[3], y: t ? to : from };
    });
    // (How large it all looks from there, m².)
    run.area = sums[0];
    return run;
  };
}

/** A lighter model's face through the points `ps` ([x, y, z], counter-clockwise), coloured by a run of shown()'s: it leans the way the near one does; `round`: about the y axis. */
function plainFace(m, ps, way, run, round) {
  const [low, high] = run;
  const ids = ps.map((p) => {
    const t = high.y > low.y ? clamp01((p[1] - low.y) / (high.y - low.y)) : 0;
    const up = low.up + (high.up - low.up) * t;
    const out = round ? unit([p[0], 0, p[2]]) : way;
    const n = Math.abs(way[1]) > 0.5 ? way : unit([out[0] * Math.sqrt(1 - up * up), up, out[2] * Math.sqrt(1 - up * up)]);
    return vertex(m, p, n, mix3(low.c, high.c, t), Math.abs(way[1]) > 0.5 ? p[0] : p[0] * way[2] - p[2] * way[0], Math.abs(way[1]) > 0.5 ? p[2] : p[1]);
  });
  for (let k = 1; k + 1 < ids.length; k++) m.tri(ids[0], ids[k], ids[k + 1]);
}

/** A square course from far off, half as wide as `h0` at y0 and `h1` at y1, its four sides toned by the near model's. */
function plainBlock(m, see, y0, y1, h0, h1, o) {
  for (const [c, s] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const way = [s, 0, c];
    const run = see(way, o?.from ?? y0, o?.to ?? y1, o);
    if (run) plainFace(m, [[-h0, y0, h0], [h0, y0, h0], [h1, y1, h1], [-h1, y1, h1]].map(([x, y, z]) => [x * c + z * s, y, -x * s + z * c]), way, run);
  }
}

/** A flat square lid at height y, half as wide as `w`, looking up (or `down`). */
function plainLid(m, see, y, w, down) {
  const way = [0, down ? -1 : 1, 0];
  const run = see(way, y - 0.03, y + 0.03);
  if (run) plainFace(m, (down ? [[-w, -w], [w, -w], [w, w], [-w, w]] : [[-w, w], [w, w], [w, -w], [-w, -w]]).map(([x, z]) => [x, y, z]), way, run);
}

/**
 * A round length, its radius `r0` at y0 and `r1` at y1, in `n` sides, each toned by what the near model shows there (between
 * the heights `o.from` and `o.to`, if given). Rounds that stand on each other with the same corners meet without a gap.
 */
function plainRound(m, see, y0, y1, r0, r1, n, o) {
  const turn = Math.PI * 2;
  const at = (k, y, r) => [Math.sin((k / n) * turn) * r, y, Math.cos((k / n) * turn) * r];
  for (let k = 0; k < n; k++) {
    const mid = ((k + 0.5) / n) * turn;
    const way = [Math.sin(mid), 0, Math.cos(mid)];
    const run = see(way, o?.from ?? y0, o?.to ?? y1, { inside: (p) => Math.cos(Math.atan2(p[0], p[2]) - mid) > Math.cos(turn / 2 / n) });
    if (run) plainFace(m, [at(k, y0, r0), at(k + 1, y0, r0), at(k + 1, y1, r1), at(k, y1, r1)], way, run, true);
  }
}

/**
 * A fluted shaft from far off, in the lengths between the heights `at` (the first of them stands down to `from`, the last
 * goes up to `to`) and `n` flutes, the near one having `was`. A flute is one flat face, lit across as the near one's hollow
 * is, and dark to one side and pale to the other as its hollows are darker than its edges.
 */
function plainFlutes(m, see, at, { from, to, radius, cut, eight, was }, n) {
  const step = (Math.PI * 2) / n;
  const lean = Math.atan2(cut * 3.4, (radius(at[0]) * Math.PI * 2) / was) * 0.95;
  const r = (y) => radius(Math.min(at[at.length - 1], Math.max(at[0], y))) * (1 - eight / 2);
  for (let i = 0; i + 1 < at.length; i++) {
    const ys = [i ? at[i] : from, i + 2 < at.length ? at[i + 1] : to];
    for (let k = 0; k < n; k++) {
      const [a, b, mid] = [k * step, (k + 1) * step, (k + 0.5) * step];
      const tone = (deep) => see([Math.sin(mid), 0, Math.cos(mid)], at[i], at[i + 1], {
        inside: (p) => {
          const q = Math.atan2(p[0], p[2]);
          return Math.cos(q - mid) > Math.cos(step) && Math.cos(q * was) < 0 === deep;
        },
      });
      const [hollow, edge] = [tone(true), tone(false)];
      const put = (q, tip, side, j) => {
        const c = edge[j].c.map((x, e) => Math.max(0, (x + hollow[j].c[e]) / 2 + side * (x - hollow[j].c[e])));
        const up = (hollow[j].up + edge[j].up) / 2;
        const flat = Math.sqrt(1 - up * up);
        return vertex(m, [Math.sin(q) * r(ys[j]), ys[j], Math.cos(q) * r(ys[j])], [Math.sin(q + tip) * flat, up, Math.cos(q + tip) * flat], c, q * r(at[0]), ys[j]);
      };
      m.quad(put(a, lean, -SIDE, 0), put(b, -lean, SIDE, 0), put(b, -lean, SIDE, 1), put(a, lean, -SIDE, 1));
    }
  }
}

/**
 * Where to part the length from `from` to `to` in `n`, so that a straight run of tone in each comes nearest to what the
 * near model shows there: at the joints and bands that are seen from far off.
 */
function parted(see, from, to, n) {
  const slices = 42;
  const bright = Array.from({ length: slices }, (_, k) => {
    const [a, b] = [k, k + 1].map((q) => from + ((to - from) * q) / slices);
    const all = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]].map((way) => see(way, a, b)).filter(Boolean);
    // (A face that leans up is the brighter for it, under a high sun.)
    return sum(all.flat().map(({ c, up }) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) * (1 + up))) / (2 * all.length);
  });
  // How far slices a to b stray from their best straight run.
  const stray = (a, b) => {
    const [mx, my] = [(a + b - 1) / 2, sum(bright.slice(a, b)) / (b - a)];
    let [xy, xx] = [0, 0];
    for (let k = a; k < b; k++) [xy, xx] = [xy + (k - mx) * (bright[k] - my), xx + (k - mx) ** 2];
    let s = 0;
    for (let k = a; k < b; k++) s += (bright[k] - my - (xx ? xy / xx : 0) * (k - mx)) ** 2;
    return s;
  };
  let best = { s: Infinity };
  const go = (cuts, s) => {
    const last = cuts[cuts.length - 1];
    if (s >= best.s) return;
    if (cuts.length === n) {
      const all = s + stray(last, slices);
      if (all < best.s) best = { s: all, cuts };
      return;
    }
    for (let k = last + 3; k <= slices - 3 * (n - cuts.length); k++) go([...cuts, k], s + stray(last, k));
  };
  go([0], 0);
  return [...best.cuts, slices].map((k) => from + ((to - from) * k) / slices);
}

// ---------------------------------------------------------------- the column

/**
 * A column, `size` [width, height, width]: a square plinth and a square slab, a splayed course on the one and under the
 * other, and between them a shaft with a round at its foot and its neck. `g`: `boxes` (what it collides as, m; every
 * face of the column lies inside them, so a round strikes what is seen), `half` (half the width of the plinth and the
 * slab; the plinth's faces are left rough, their middles standing out to the full width), `plinth`, `slab` (their
 * heights, m), `splay` [height, half its narrow width], `base`, `head` (the heights of the rounds at foot and neck; 0:
 * none), `shaft` [radius at the foot, higher up], `flare` [how much wider it grows under the capital, over what height, m]
 * and `eight` (how much it draws in between the axes and the diagonals, as a share), `drums` (their
 * share of the shaft's height), `slip` (how far a drum has slid, m), `turn` (the sides a round is drawn in), `parts` (2:
 * plinth, slab and splays in two stones each), `bite` (how deep the square stones' corners are knocked, m), `round`
 * (0-1: how far the rough faces are worn smooth). `work` fluted: `flutes` and `cut` (how deep, m), `chips` (0-1: knocked
 * arrises at a drum's edge); bedded: `rib` (how far a soft bed stands back, m), `dip` (the beds' slope, m) and `rough`
 * (how uneven a drum is, m); rubble: the shaft in curved stones, `ring` to a course. `edge`, `deep`, `arris`, `wear`,
 * `dips`, `lean`, `soft`, `moss`, `filled`, `fringe`: as the wall's.
 */
export function ruinColumnMesh(seed, size, g, look, level) {
  const [W, H] = size;
  const h = W / 2;
  const rand = rng(seed);
  const inks = stoneInk(seed, look, g, H);
  const m = new Mesh();
  const tone = (wash) => inks.tone(rand, wash);
  const [rise, narrow] = g.splay;
  // The plinth's head and its splay's, the capital's foot and the slab's.
  const [p1, p2, c1, c2] = [g.plinth, g.plinth + rise, H - g.slab - rise, H - g.slab];
  const [foot, neck] = [p2 + g.base, c1 - g.head];
  const [plinth, slab] = [tone(), tone()];
  const drums = heights(rand, g.drums, neck - foot, 0.06).map((d) => ({ d, T: tone(), x: rand.jitter(g.slip ?? 0.003), z: rand.jitter(g.slip ?? 0.003), turn: rand.jitter(0.03) }));
  const radius = (y) => g.shaft[0] + (g.shaft[1] - g.shaft[0]) * clamp01((y - foot) / (neck - foot)) + g.flare[0] * clamp01(1 - (neck - y) / g.flare[1]) ** 1.5;
  const [base, cap] = [mix3(plinth, drums[0].T, 0.5), mix3(slab, drums[drums.length - 1].T, 0.5)];
  const r1 = g.shaft[0];
  const r2 = radius(neck);
  const pier = g.work === 'rubble' ? pierStones(rng(seed + 50000), drums.map((d) => d.T), g.ring, inks) : null;
  if (level > 0) return farColumn(m, ruinColumnMesh(seed, size, g, look, 0), { drums, radius, foot, neck, p2, c1, h, H }, g, level);
  m.boxes = g.boxes.map((b) => [...b]);

  // The square stones: the plinth, quarry-faced; the splays, each a stone of its own; the slab on top.
  const A = arris(g.arris);
  const J = joint(g.edge, g.deep);
  // (The splays share no corners with the plinth and the slab: their joints are straight lines, on both stones.)
  const L = { ...joint(g.edge, g.deep), even: true };
  const square = (y0, y1, h0, h1, T, below, above, k = 0, o = {}) => {
    const c = stones(rand, inks, T, g.parts ?? 1, k);
    return { ...c, crest: course(m, { y0, y1, h0, h1, ...c, below, above }, g, inks, rand, o) };
  };
  square(0, p1, g.half, g.half, plinth, OPEN, L, 0, { flush: true, boss: [h - g.half, 0.395] });
  const lean = Math.PI / 2 - Math.atan2(g.half - narrow, rise);
  const K = { ...L, meet: [Math.cos(lean), Math.sin(lean)] };
  const low = square(p1, p2, g.half, narrow, mix3(plinth, tone(), 0.6), K, arris(g.arris, lean), 1, { whole: true });
  const high = square(c1, c2, narrow, g.half, mix3(slab, tone(), 0.6), arris(g.arris, lean), K, 1, { whole: true });
  const top = square(c2, H, g.half, g.half, slab, L, A, 0, { flush: true, split: true });
  if (g.parts) pairLid(m, H, g.half, top, top.crest, g, inks, rand);
  else lid(m, H, g.half, top.crest, slab, g, inks, rand);
  // (What stands on them is round: the square left open in the middle lies inside it.)
  tread(m, p2, narrow, (g.base ? narrow : r1) * 0.6, low, low.crest, g, inks, rand, false, lean);
  tread(m, c1, narrow, (g.head ? narrow : r2) * 0.6, high, null, g, inks, rand, true, lean);
  // The dark behind their joints. (Two stones seldom have their corners at the same places along a joint, and there a
  // screen's pixels may leave a hair of it open: something must stand close behind it.)
  const dark = (y0, y1, a, b) => heart(m, y0, y1, [a - g.deep - 0.006, a - g.deep - 0.006], [b - g.deep - 0.006, b - g.deep - 0.006], g.bite, inks);
  dark(p1 - 0.05, p2 - 0.012, g.half, narrow);
  dark(c1 + 0.012, c2 + 0.05, narrow, g.half);
  if (g.parts) {
    // (Under the slab's own edges it leans in, clear of where they are chipped.)
    const [crown, shy] = [H - g.deep - 0.006, 0.035];
    dark(0, p1 - 0.05, g.half, g.half);
    dark(c2 + 0.05, crown - shy, g.half, g.half);
    dark(crown - shy, crown, g.half, g.half - shy);
    const w = g.half - g.deep - 0.006 - shy;
    const from = m.I.length;
    sheet(m, plane([0, crown, 0], [1, 0, 0], [0, 0, -1]), -w, -w, w, w, inks.heart);
    unseen(m, from);
  }

  // The rounds at the shaft's foot and under the capital, each one stone, let into the splays a little.
  const seg = g.turn;
  const wide = narrow - 0.008;
  const cut = g.cut ?? 0;
  const o = { grain: rand.range(0, 1.6) };
  if (g.base) turned(m, [
    { y: p2 - 0.012, r: wide * 0.955, lean: -0.6, kind: 'foot', T: base, ...o },
    { y: p2 + g.base * 0.32, r: wide, lean: -0.1, kind: 'mid', T: base, ...o },
    { y: p2 + g.base * 0.76, r: wide * 0.975, lean: 0.75, kind: 'face', T: base, ...o },
    { y: foot + 0.006, r: r1 - cut - 0.012, lean: 1.2, kind: 'foot', T: base, ...o },
  ], seg, inks, { rough: g.rough ?? 0 });
  if (g.head) turned(m, [
    { y: neck - 0.012, r: r2 - cut - 0.012, lean: -1.2, kind: 'foot', T: cap, ...o },
    { y: neck + g.head * 0.08, r: r2 + 0.012, lean: -0.5, kind: 'face', T: cap, ...o },
    { y: neck + g.head * 0.6, r: r2 + (wide - r2) * (cut ? 0.66 : 0.88), lean: cut ? -0.6 : -0.3, kind: 'mid', T: cap, ...o },
    { y: c1 + 0.012, r: wide * (cut ? 1 : 0.985), lean: cut ? -0.15 : 0.4, kind: cut ? 'face' : 'foot', T: cap, ...o },
  ], seg, inks, { rough: g.rough ?? 0 });

  // The shaft, drum on drum.
  const b = g.edge;
  let y = foot;
  if (g.work === 'fluted') {
    const n = g.flutes;
    const chips = () => Array.from({ length: n }, () => (rand.chance(g.chips) ? Math.min(rand.range(0.006, 0.02), g.deep * 0.85) : rand.range(0, 0.003)));
    const rows = [];
    drums.forEach((d, i) => {
      const [y0, y1] = [y, y + d.d];
      const o = { T: d.T, x: d.x, z: d.z, turn: d.turn };
      if (i) rows.push({ y: y0 + b, r: radius(y0), cut: g.cut, kind: 'face', lean: -0.3, chip: chips(), ...o });
      else rows.push({ y: y0 - g.base * 0.25, r: radius(y0) + 0.008, cut: g.cut, kind: 'foot', lean: 0.15, ...o });
      if (i < drums.length - 1) {
        rows.push({ y: y1 - b, r: radius(y1), cut: g.cut, kind: 'face', lean: 0.3, chip: chips(), ...o });
        const e = drums[i + 1];
        rows.push({ y: y1, r: radius(y1) - g.deep, cut: g.cut * 0.95, kind: 'rim', deep: g.deep, T: d.T, x: (d.x + e.x) / 2, z: (d.z + e.z) / 2, turn: (d.turn + e.turn) / 2 });
      } else rows.push({ y: y1 + g.head * 0.2, r: radius(y1), cut: g.cut, kind: 'foot', lean: -0.2, ...o });
      y = y1;
    });
    fluted(m, rows, n, inks, g.eight);
  } else if (g.work === 'rubble') {
    // Laid in curved stones between lines up the shaft: the corners of every course stand on them, so two courses meet
    // without a gap.
    const S = round(r1, radius, g.eight);
    const from = m.I.length;
    turned(m, [[foot - 0.05, r1], [neck + 0.05, g.shaft[1]]].map(([y, r]) => ({ y, r: r - g.deep - 0.015, kind: 'rim', T: drums[0].T })), 8, inks);
    unseen(m, from);
    const line = (k) => (pier.lines[k % PIER] + Math.floor(k / PIER)) * Math.PI * 2 * r1;
    const bed = (u, v) => ({ u, v, e: J, x: rand.next() ** 2 * 0.02 });
    drums.forEach((d, c) => {
      const { at, tones } = pier.courses[c];
      for (let i = 0; i + 1 < at.length; i++) {
        const parts = at[i + 1] - at[i];
        const low = Array.from({ length: parts + 1 }, (_, q) => bed(line(at[i] + q), y));
        const high = Array.from({ length: parts + 1 }, (_, q) => bed(line(at[i + 1] - q), y + d.d));
        const fill = Array.from({ length: parts }, (_, q) => [[q, q + 1, 2 * parts - q], [q, 2 * parts - q, 2 * parts + 1 - q]]).flat();
        stone(m, S, [...low, ...high], { lift: rand.range(-1, 0.4) * g.lean, soft: g.soft, fill, grain: grain(rand, g) }, inks.ink(tones[i]));
      }
      y += d.d;
    });
  } else {
    // Plain drums, their softer beds weathered back. (Like a fluted shaft, it stands down in the round at its foot and goes up
    // into the capital, so nothing shows between them.)
    const rows = [];
    drums.forEach((d, i) => {
      const [y0, y1] = [y, y + d.d];
      const o = { T: d.T, x: d.x, z: d.z, grain: rand.range(0, 1.6) };
      if (i) rows.push({ y: y0 + b, r: radius(y0) - 0.002, lean: -0.12, kind: 'face', ...o });
      else rows.push({ y: y0 - g.base * 0.25, r: radius(y0) + 0.004, lean: 0.1, kind: 'foot', ...o });
      // Two soft beds between harder ones, all dipping the way the stone lay in its quarry (and staying in their drum).
      const slope = [rand.jitter(g.dip), rand.jitter(g.dip)];
      const at = [rand.range(0.14, 0.24), rand.range(0.32, 0.42), rand.range(0.58, 0.68), rand.range(0.76, 0.86)];
      const room = Math.min(at[0], 1 - at[3]) * (y1 - y0) - b;
      const dip = slope.map((q) => q * Math.min(1, (room * 0.85) / (Math.hypot(...slope) || 1)));
      const soft = rand.int(0, 1) ? [0, 3] : [1, 2];
      at.forEach((t, k) => {
        const low = soft.includes(k);
        rows.push({ y: y0 + (y1 - y0) * t, r: radius(y0 + (y1 - y0) * t) + (low ? -g.rib * rand.range(0.7, 1.2) : g.rib * 0.35), lean: 0, tone: low ? 0.93 : 1.05, kind: low ? 'bed' : 'mid', dip, ...o });
      });
      if (i < drums.length - 1) {
        rows.push({ y: y1 - b, r: radius(y1) - 0.002, lean: 0.12, kind: 'face', ...o });
        rows.push({ y: y1, r: radius(y1) - g.deep, kind: 'rim', ...o });
      } else rows.push({ y: y1 + g.head * 0.2, r: radius(y1), lean: -0.1, kind: 'foot', ...o });
      y = y1;
    });
    turned(m, rows, seg, inks, { rough: g.rough, eight: g.eight });
  }
  return m;
}

/** How much of its joints' dark a lighter model's courses show, as a darker foot and a paler head (0-1). */
const COURSES = 0.45;

/** How many flutes a fluted shaft has from far off, and how much a flute's sides differ there. */
const FLUTES = 11;
const SIDE = 0.65;

/** The lines up a round pier that its stones' corners stand on. */
const PIER = 16;

/**
 * How a round pier is laid, `ring` stones to a course: its lines (as shares of the way round, a little uneven), and for
 * each course the lines its joints stand on (kept away from those of the course under it) and its stones' tones, the
 * first of them the course's own `T`.
 */
function pierStones(rand, courses, ring, inks) {
  const lines = Array.from({ length: PIER }, (_, k) => (k + rand.jitter(0.17)) / PIER);
  let under = [];
  const laid = courses.map((T) => {
    let [at, best] = [[], -1];
    for (let t = 0; t < 80; t++) {
      const wide = Array.from({ length: ring - 1 }, () => rand.int(3, 5));
      const last = PIER - sum(wide);
      if (last < 3 || last > 5) continue;
      const list = [rand.int(0, PIER - 1)];
      for (const w of [...wide, last]) list.push(list[list.length - 1] + w);
      const off = Math.min(2, ...list.flatMap((k) => under.map((u) => Math.min((k - u + PIER * 2) % PIER, (u - k + PIER * 2) % PIER))));
      const score = off + new Set(wide).size * 0.2 + rand.next() * 0.3;
      if (score > best) [at, best] = [list, score];
    }
    under = at.slice(1).map((k) => k % PIER);
    return { at, tones: at.slice(1).map((_, i) => (i ? inks.tone(rand) : T)) };
  });
  return { lines, courses: laid };
}

/**
 * The column from far off: its shaft drum by drum, or course by course (level 1), then in one plain length (level 2), all
 * of it in the tones the `near` model shows there.
 */
function farColumn(m, near, { drums, radius, foot, neck, p2, c1, h, H }, g, level) {
  const see = shown(near);
  // Plinth and slab, their splays taken in; the plinth's rough faces come out to its full width in the middle.
  const half = (g.half + g.splay[1]) / 2;
  for (const [c, s] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const way = [s, 0, c];
    const run = see(way, 0, p2);
    const at = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
    const [a, b, d, e, f] = [at(-g.half, 0, g.half), at(0, 0, h), at(g.half, 0, g.half), at(half, p2, half), at(-half, p2, half)];
    for (const t of [[a, b, f], [b, e, f], [b, d, e]]) plainFace(m, t, way, run);
  }
  plainLid(m, see, p2, half);
  plainBlock(m, see, c1, H, half, g.half);
  plainLid(m, see, H, g.half);
  plainLid(m, see, c1, half, true);
  // Drawn in few sides, a round is as wide as the stone on average: its corners stand a little further out, the middles of
  // its sides a little further in (a few centimetres: less than the shadows, which the near model casts for every level,
  // leave between a face and what may shade it).
  const out = (n) => ((1 - g.eight / 2) * Math.PI) / (n * Math.sin(Math.PI / n));
  if (level > 1) {
    plainRound(m, see, p2, c1, radius(foot) * out(6), radius(neck) * out(6), 6);
    return m;
  }
  // The round at its foot. (The one at its neck, a hand high in the slab's shade, is left out.)
  if (g.base) plainRound(m, see, p2, foot, half, radius(foot) * out(6), 6);
  // Drums and courses stand each as it is; a banded shaft is parted where its bands lie.
  const at = [foot];
  if (g.work === 'bedded') at.splice(0, 1, ...parted(see, foot, neck, 4));
  else for (const d of drums) at.push(at[at.length - 1] + d.d);
  if (g.work === 'fluted') {
    plainFlutes(m, see, at, { from: p2, to: c1, radius, cut: g.cut, eight: g.eight, was: g.flutes }, FLUTES);
    return m;
  }
  const n = g.work === 'rubble' ? 7 : 8;
  for (let i = 0; i + 1 < at.length; i++) {
    const top = i + 2 < at.length ? at[i + 1] : c1;
    plainRound(m, see, at[i], top, radius(at[i]) * out(n), radius(Math.min(neck, top)) * out(n), n, { from: at[i], to: at[i + 1] });
  }
  return m;
}

/**
 * How a square course is made: the joints across each of its sides (as shares of their half width) and each stone's tone.
 * `parts`: 1 whole (its tone `T`), 2 halves (their joint on two sides, turned a quarter by odd `k`), 4 round its corners.
 */
function stones(rand, inks, T, parts, k = 0) {
  const tones = [T, inks.tone(rand), inks.tone(rand), inks.tone(rand)];
  if (parts === 1) return { cuts: [[], [], [], []], tones: [[T], [T], [T], [T]] };
  if (parts === 2) {
    const a = rand.range(0.08, 0.3) * (rand.chance(0.5) ? 1 : -1);
    const [p, q] = tones;
    return { cuts: [0, 1, 2, 3].map((s) => (s % 2 === k % 2 ? [s < 2 ? a : -a] : [])), tones: k % 2 ? [[p], [p, q], [q], [q, p]] : [[p, q], [q], [q, p], [p]] };
  }
  return { cuts: [0, 1, 2, 3].map(() => [k % 2 ? rand.range(0.12, 0.34) : rand.range(-0.34, -0.12)]), tones: [0, 1, 2, 3].map((s) => [tones[(s + 3) % 4], tones[s]]) };
}

// ---------------------------------------------------------------- the obelisk

/**
 * An obelisk on a stepped base, `size` [width, height, width], built in courses: steps, a pedestal under a collar, a
 * shaft drawn in as it rises and its point. `g`: `boxes` (what it collides as, m), `steps` [[height, half its width],
 * …], `die` [its top, half its width], `collar` [its top, half its width], `shaft` [half its width at the foot, at the
 * head, the head's height], `courses` (the shaft's, their share of its height), `split` (how many of them, from the
 * bottom, are two stones, turned a quarter from course to course), `dieParts`, `collarParts` (stones in each), `tip`
 * (half the width of the point's end, m); `edge`, `deep`, `arris`, `bite`, `wear`, `dips`, `chips`, `lean`, `soft`,
 * `rib`, `moss`, `filled`, `fringe`: as the wall's and the column's; `fine`: how much finer its grain is than theirs. It
 * is placed at up to four times its size, so its joints and its grain are sized to hold at 10 m tall too.
 */
export function ruinObeliskMesh(seed, size, g, look, level) {
  const [W, H] = size;
  const h = W / 2;
  const rand = rng(seed);
  const inks = stoneInk(seed, look, g, H);
  const m = new Mesh();
  const tone = (wash) => inks.tone(rand, wash);
  const [s0, s1, head] = g.shaft;
  const lay = [];
  let y = 0;
  const add = (kind, y1, h0, h1, parts, k = 0) => {
    lay.push({ kind, y0: y, y1, h0, h1, ...stones(rand, inks, tone(), parts, k) });
    y = y1;
  };
  g.steps.forEach(([t, w], i) => add('step', t, w, w, i ? 2 : 4, i));
  add('die', g.die[0], g.die[1] + 0.006, g.die[1], g.dieParts ?? 1);
  add('collar', g.collar[0], g.collar[1], g.collar[1], g.collarParts ?? 1);
  const wide = (v) => s0 + ((s1 - s0) * (v - g.collar[0])) / (head - g.collar[0]);
  heights(rand, g.courses, head - g.collar[0], 0.05).forEach((c, i, all) => {
    const t = i === all.length - 1 ? head : y + c;
    add('shaft', t, wide(y), wide(t), i < g.split ? 2 : 1, i);
  });
  add('point', H, s1, g.tip ?? 0.02, 1);
  if (level > 0) return farObelisk(m, ruinObeliskMesh(seed, size, g, look, 0), lay, H, h, level);
  m.boxes = g.boxes.map((b) => [...b]);

  const A = arris(g.arris);
  const J = joint(g.edge, g.deep);
  // The dark behind the joints, close behind every course and nested, so that nothing shows light where two stones' corners
  // don't stand at the same places along a joint (see the column's).
  const back = g.deep + 0.006;
  const dark = (y0, y1, a, b, c = 0) => heart(m, y0, y1, [a - back, a - back], [b - back, b - back], c, inks);
  const [die, collar, point] = ['die', 'collar', 'point'].map((k) => lay.find((c) => c.kind === k));
  // (Steps and collar show their corners and edges, chipped here and there: the dark stays clear of those.)
  const shy = 0.02;
  for (const c of lay) if (c.kind === 'step') dark(0, c.y1 - back - shy, c.h0 - shy, c.h1 - shy);
  dark(die.y0 - 0.1, collar.y1 - back - shy, die.h1, die.h1);
  dark(collar.y0 + back, collar.y1 - back - shy, collar.h0 - shy, collar.h1 - shy);
  dark(collar.y1 - 0.06, head, s0, s1, g.bite);
  dark(head, head + 0.1, s1, s1 + ((point.h1 - s1) * 0.1) / (H - head), g.bite);
  lay.forEach((c, i) => {
    const shows = c.kind === 'step' || c.kind === 'collar';
    // (The point leans in far more than the shaft under it: their joint goes in level, one line on both.)
    const run = Math.hypot(c.y1 - c.y0, c.h0 - c.h1);
    const level = (way) => ({ ...J, meet: [(way * (c.h0 - c.h1)) / run, (c.y1 - c.y0) / run] });
    const [below, above] = [c.kind === 'point' ? level(1) : J, lay[i + 1]?.kind === 'point' ? level(-1) : J];
    const crest = course(m, { ...c, below: i === 0 ? OPEN : c.kind === 'collar' ? A : below, above: shows ? A : c.kind === 'point' ? OPEN : above }, g, inks, rand, { flush: i === 0 || c.kind === 'point', sound: shows, still: c.kind === 'point', ribs: g.work === 'bedded' && c.kind === 'shaft' });
    if (shows) tread(m, c.y1, c.h1, lay[i + 1].h0 - g.deep, c, crest, g, inks, rand);
    if (c.kind === 'collar') tread(m, c.y0, c.h0, lay[i - 1].h1 - g.deep - 0.004, c, null, g, inks, rand, true);
  });
  // Its blunt end, closed along the very line its four sides leave there.
  const { run, sides } = stage(point.y0, H, point.h0, point.h1);
  const flat = point.h1 - (g.arris * Math.hypot(run, point.h1 - point.h0)) / run;
  const ink = inks.ink(point.tones[0][0]);
  const end = sides.flatMap((S) => [...(flat > 0.002 ? [[-flat, 0], [flat, 0]] : [[0, 0]]), [point.h1 - (A.out * (H - point.y0)) / run, A.w]].map(([u, w]) => S.at(u, run, w))).map((p) => vertex(m, p, [0, 1, 0], ink('face', p, [0, 1, 0]), p[0], -p[2]));
  for (let k = 2; k < end.length; k++) m.tri(end[0], end[k - 1], end[k]);
  return m;
}

/**
 * The obelisk from far off: its courses as plain blocks (level 1), then base, collar, shaft and point (level 2), all in
 * the tones the `near` model shows there.
 */
function farObelisk(m, near, lay, H, h, level) {
  const see = shown(near);
  const steps = lay.filter((c) => c.kind === 'step');
  const [die, collar, point] = ['die', 'collar', 'point'].map((k) => lay.find((c) => c.kind === k));
  const shaft = lay.filter((c) => c.kind === 'shaft');
  const block = (c, last = c, o) => plainBlock(m, see, c.y0, last.y1, c.h0, last.h1, o);
  if (level === 1) {
    for (const c of steps) {
      block(c);
      plainLid(m, see, c.y1, c.h1);
    }
    block(die);
    plainLid(m, see, collar.y0, collar.h0, true);
    block(collar);
  } else {
    const last = steps[steps.length - 1];
    plainBlock(m, see, 0, last.y1, h, h);
    plainLid(m, see, last.y1, h);
    plainBlock(m, see, last.y1, collar.y1, collar.h0, collar.h1);
  }
  plainLid(m, see, collar.y1, collar.h1);
  // Level 1 keeps the shaft's courses, in four lengths at most (the top ones two and two).
  const groups = [[]];
  shaft.forEach((c, i) => {
    if (level === 1 && i && (i < 4 - (shaft.length - 4) || (i - shaft.length) % 2 === 0)) groups.push([]);
    groups[groups.length - 1].push(c);
  });
  for (const c of groups) block(c[0], c[c.length - 1], level === 1 ? { courses: COURSES } : {});
  // The point comes to its top.
  for (const [c, s] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const way = [s, 0, c];
    plainFace(m, [[-point.h0, point.y0, point.h0], [point.h0, point.y0, point.h0], [0, H, 0]].map(([x, y, z]) => [x * c + z * s, y, -x * s + z * c]), way, see(way, point.y0, H));
  }
  return m;
}
