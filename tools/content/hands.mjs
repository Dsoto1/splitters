// Hands measured from the mesh, and finger weights so they close on a grip (prepare-meshy-characters.mjs
// at import, rehand-built.mjs on characters already built).
//
// Meshy hands come in every size and shape (a titan's open slabs, a gauntlet's fist, a cat's paw), and
// carry no finger weights. For each hand this:
// - measures it in the hand joint's own space: the finger direction, the palm centre, the length from
//   the wrist joint to the fingertips, the width across the knuckles and the thickness of the palm;
// - moves the rig's finger joints onto it (knuckles on the measured knuckle line, each finger's two
//   further joints along it, the thumb scaled from the rig's), keeping the rig's joint orientations so
//   the clips mean the same; the game builds its grip frame from these joints;
// - weights the fingers to the rig's finger chains: the vertices past the knuckle line are split into
//   index, middle, ring and pinky by where they sit across the hand (when the gaps between the fingers
//   show), blended into the hand at the knuckles and along each finger at its joints. A mitten or claw
//   whose fingers can't be told apart curls as one wide finger (the middle finger's chain). A hand that is already closed
//   (a fist, a gauntlet) is left rigid: curling it would fold it in two;
// - returns the measurements for the game (CharacterAnimator puts the measured palm, not the rig's, on
//   the grip, and sets the grip's offset from the hand's thickness), written as `extras.hand` on the
//   hand joints.
// The thumb stays on the hand joint (the game never curls it; its joints move to fit the hand).
// A hand whose download brought its own finger chains and weights (`fixes.fingers: own`, `keep` below) is measured
// only: its joints and weights stay the download's.
// Manifest overrides (`fixes.hands`: palm, curl, scale, wrist, or per side under l / r) cover the odd model.
// `together` (0-1) is written on the hand for the game: as the hand closes its fingers come in toward the middle
// finger by that share of their spread (a download's own fingers can be fanned wide: Frost Viking's 23 degrees from
// index to little finger closed into a claw round the grip).
// A look's own finger weighting (`fixes.skin`, skinfix.mjs: tips, knuckle, joints, lanes, fingers) changes how the
// fingers are weighted, for that look only; without it every hand is weighted as before.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => scale(a, 1 / (Math.hypot(...a) || 1));
const qinv = (q) => [-q[0], -q[1], -q[2], q[3]];
const qrot = (q, v) => {
  const t = scale(cross(q, v), 2);
  return add(add(v, scale(t, q[3])), cross(q, t));
};
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0 || 1e-9)));
  return t * t * (3 - 2 * t);
};
/** The p-th percentile (0–100) of numbers. */
function pct(xs, p) {
  if (!xs.length) return 0;
  const s = Float64Array.from(xs).sort();
  const i = Math.min(s.length - 1, Math.max(0, (p / 100) * (s.length - 1)));
  const lo = Math.floor(i);
  return s[lo] + (s[Math.min(s.length - 1, lo + 1)] - s[lo]) * (i - lo);
}
const round = (x) => Math.round(x * 1e4) / 1e4;

export const FINGERS = ['index', 'middle', 'ring', 'pinky'];
/** Where a finger's middle and end joints sit along it (the rig's proportions). */
const FINGER_JOINTS = [0.38, 0.69, 1];
/** The knuckle line and the palm centre, as shares of the hand's span from wrist end to fingertips (measured on the rig's mannequin). */
const KNUCKLE_AT = 0.53;
const PALM_AT = 0.22;
/**
 * Thickness against span: an open hand is thin (the mannequin's 0.12); a Meshy hand modelled relaxed, its
 * fingers a little bent, measures 0.3 to 0.45 and still closes on a grip; a fist or gauntlet is thicker.
 */
const OPEN = 0.35;
const CLOSED = 0.6;
/**
 * Only a compact block is already closed (curling would only crumple it): thick for its span AND about as long
 * as it is wide (an open hand is twice as long as wide; Hector's relaxed hand, 0.38 thick for its span and 1.75
 * times as long as wide, was taken for a fist and left flat on the gun).
 */
const FIST_THICK = 0.5;
const FIST_LONG = 1.5;
/** ...or a block this thick for its span, whatever its width. */
const FIST_BLOCK = 0.65;
/** The most a hand's curl grows for fingers longer than the rig's. */
const LONG_CURL = 1.5;
/** A hand whose own flat agrees less than this with the rig's palm is turned on its joint (a quarter turn: palm forward). */
const TURNED = 0.7;
/** Vertices further than this from the hand's centre, in multiples of the 80th percentile, are strays (a strap, a cape's edge). */
const STRAY = 1.6;
/** A finger gap: a run of cells across the fingers holding at most this share of the fullest cell. */
const GAP = 0.18;

/** The side's joint names. */
const names = (s) => ({
  hand: `hand_${s}`,
  lower: `lowerarm_${s}`,
  fingers: FINGERS.map((f) => [1, 2, 3].map((i) => `${f}_0${i}_${s}`).concat(`${f}_04_leaf_${s}`)),
  thumb: [1, 2, 3].map((i) => `thumb_0${i}_${s}`).concat(`thumb_04_leaf_${s}`),
});

/**
 * The rig's own hand, the reference every hand is measured against: in the
 * rig hand joint's space, its finger direction (+y), across (pinky to index),
 * the side the thumb is on, and its finger and thumb joints. `rig` maps joint
 * name to rest world { q, t } (the rig's own, unfitted).
 */
export function rigHand(rig, s) {
  const n = names(s);
  const h = rig.get(n.hand);
  const local = (name) => qrot(qinv(h.q), sub(rig.get(name).t, h.t));
  const along = [0, 1, 0];
  const flat = (v) => sub(v, scale(along, dot(v, along)));
  const across = norm(flat(sub(local(n.fingers[0][0]), local(n.fingers[3][0]))));
  const t = flat(local(n.thumb[1]));
  const palmSide = norm(sub(t, scale(across, dot(t, across))));
  return { along, across, palmSide, fingers: n.fingers.map((c) => c.map(local)), thumb: n.thumb.map(local), knuckle: local(n.fingers[1][0]) };
}

/** Influence of one side's hand chain (hand, fingers, thumb) on a vertex. */
function chainWeight(J, W, v, chain) {
  let w = 0;
  for (let k = 0; k < 4; k++) if (chain.has(J[v * 4 + k])) w += W[v * 4 + k];
  return w;
}

/** The thinnest direction of a cloud of points (the normal of its best-fit plane). */
function thinnest(pts) {
  const c = scale(pts.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / pts.length);
  const C = [0, 0, 0, 0, 0, 0];
  for (const p of pts) {
    const [x, y, z] = sub(p, c);
    C[0] += x * x;
    C[1] += y * y;
    C[2] += z * z;
    C[3] += x * y;
    C[4] += x * z;
    C[5] += y * z;
  }
  // The smallest eigenvector: power iteration on (trace - C).
  const tr = C[0] + C[1] + C[2];
  let v = norm([0.31, 0.53, 0.79]);
  for (let i = 0; i < 100; i++) v = norm(sub(scale(v, tr), [C[0] * v[0] + C[3] * v[1] + C[4] * v[2], C[3] * v[0] + C[1] * v[1] + C[5] * v[2], C[4] * v[0] + C[5] * v[1] + C[2] * v[2]]));
  return v;
}

/**
 * The hand's core: its centre and how far from it a vertex may be (further: a stray, a strap, a cape's edge or
 * a hem the skinning left on the hand).
 */
export function handCore(pts) {
  const centre = scale(pts.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / Math.max(1, pts.length));
  const d = pts.map((p) => Math.hypot(...sub(p, centre)));
  return { centre, reach: pts.length < 12 ? Infinity : pct(d, 80) * STRAY };
}

/**
 * Measure one hand. `pts` are its vertices in the hand joint's space; `ref`
 * is rigHand() for this side; `front` the body's front (+z of the model) in
 * that space. Returns the hand's frame and size, in that space.
 */
export function measureHand(all, ref, override = {}, front = null, cuffChecked = false) {
  if (all.length < 12) return null;
  const body = handCore(all);
  const pts = all.filter((p) => Math.hypot(...sub(p, body.centre)) <= body.reach);
  if (pts.length < 12) return null;
  if (!cuffChecked) {
    // A cuff the skinning left on the hand (King Aldric's fur cuffs) is measured out: the hand starts past it.
    // Dense and as wide as the hand, it held the knuckle line inside itself, so the cuff took the finger weights
    // and curled into flaps.
    const from = cuffEnd(pts, ref);
    if (from !== null) {
      const m = measureHand(pts.filter((p) => dot(p, ref.along) >= from), ref, override, front, true);
      // The cuff stays in the hand's core (it goes back on the hand joint, rigid).
      if (m) return { ...m, cuff: from, core: body };
    }
  }
  const ys = pts.map((p) => p[1]);
  // The finger direction: from the wrist end of the hand to its far end (kept within 45° of the forearm's line).
  const lo = pct(ys, 30);
  const hi = pct(ys, 70);
  const mean = (list) => scale(list.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / Math.max(1, list.length));
  let along = norm(sub(mean(pts.filter((p) => p[1] >= hi)), mean(pts.filter((p) => p[1] <= lo))));
  if (dot(along, ref.along) < Math.SQRT1_2 || !Number.isFinite(along[0])) along = ref.along;
  // Palm side from the rig's, square to the finger direction (most Meshy hands sit as the rig's do, palm down in
  // the T-pose)... unless the hand's own flat says it is turned on its joint (the dapper's, the Knight's: a quarter
  // turn): then its flat, the palm facing the body's front (a T-pose hand turned a quarter is thumb up, palm forward).
  const rigPalm = norm(sub(ref.palmSide, scale(along, dot(ref.palmSide, along))));
  const own = thinnest(pts);
  const flat = norm(sub(own, scale(along, dot(own, along))));
  const turned = !override.palm && front && Number.isFinite(flat[0]) && Math.abs(dot(flat, rigPalm)) < TURNED;
  const palmSide = turned ? scale(flat, dot(flat, front) >= 0 ? 1 : -1) : rigPalm;
  // Across (pinky to index) with the rig's handedness.
  const hand = dot(cross(ref.palmSide, ref.along), ref.across) < 0 ? -1 : 1;
  const c = scale(norm(cross(palmSide, along)), hand);
  const uvt = pts.map((p) => [dot(p, along), dot(p, c), dot(p, palmSide)]);
  const us = uvt.map((x) => x[0]);
  // From the wrist end (a cuff or sleeve the skinning left on the hand, far behind the wrist joint, doesn't count) to the fingertips.
  const u1 = Math.max(0.02, pct(us, 97));
  const u0 = Math.min(u1 - 0.02, Math.max(pct(us, 3), -0.15 * u1));
  const span = u1 - u0;
  const slab = uvt.filter((x) => x[0] >= u0 + 0.15 * span && x[0] <= u0 + 0.55 * span);
  const use = slab.length >= 6 ? slab : uvt;
  const vs = use.map((x) => x[1]);
  // The core of the palm across (the thumb and any cuff stick out at the sides).
  const vLo = pct(vs, 20);
  const vHi = pct(vs, 80);
  const core = use.filter((x) => x[1] >= vLo && x[1] <= vHi);
  const ts = (core.length >= 4 ? core : use).map((x) => x[2]);
  const thickness = Math.max(0.008, pct(ts, 92) - pct(ts, 8));
  const width = Math.max(0.015, pct(vs, 95) - pct(vs, 5));
  const uP = u0 + PALM_AT * span;
  const vP = pct(vs, 50);
  const tP = (pct(ts, 92) + pct(ts, 8)) / 2;
  const at = (u, v, t) => add(add(scale(along, u), scale(c, v)), scale(palmSide, t));
  const palm = override.palm ?? at(uP, vP, tP);
  // Open or closed: thickness against span, and a fist is as long as it is wide.
  const open = 1 - smooth(OPEN, CLOSED, thickness / span);
  const fist = thickness / span > FIST_BLOCK || (thickness / span > FIST_THICK && span / width < FIST_LONG);
  return { along, across: c, palmSide, u0, u1, span, width, thickness, uP, vP, tP, palm, open, fist, turned, core: body, at, uvt };
}

/** A slice across the hand this round (thick through the palm against wide across it) is a cuff, not a hand. */
const CUFF_ROUND = 0.75;
/** ...and a cuff takes at most this share of the hand's length (past it: a fist, a block, left alone). */
const CUFF_MOST = 0.55;
/** ...and holds this many times as many vertices for its length as the hand past it. */
const CUFF_DENSE = 3;
/**
 * Where a cuff at the wrist end of a hand ends (along the rig's finger direction, the hand joint's space), or
 * null. The hand is cut into slices along its length; from the wrist end, slices as thick through the palm as
 * they are wide across (a ring round the wrist) are the cuff, the flat ones the hand.
 */
export function cuffEnd(pts, ref) {
  const across = ref.across;
  const palm = ref.palmSide;
  const us = pts.map((p) => dot(p, ref.along));
  const lo = pct(us, 2);
  const hi = pct(us, 98);
  const N = 10;
  const step = (hi - lo) / N;
  if (!(step > 0)) return null;
  let end = null;
  for (let i = 0; i < N; i++) {
    const slice = pts.filter((_, k) => us[k] >= lo + i * step && us[k] < lo + (i + 1) * step);
    if (slice.length < 6) break;
    const vs = slice.map((p) => dot(p, across));
    const ts = slice.map((p) => dot(p, palm));
    const v = pct(vs, 92) - pct(vs, 8);
    const t = pct(ts, 92) - pct(ts, 8);
    // Round whichever way the hand lies on its joint (a hand turned a quarter is wide through the rig's palm).
    if (Math.min(t, v) < CUFF_ROUND * Math.max(t, v, 1e-6)) break;
    end = lo + (i + 1) * step;
  }
  if (end === null || end - lo > CUFF_MOST * (hi - lo)) return null;
  // ...and much denser than the hand past it (a wrist is round too, but no denser than the palm: a cuff the cut
  // kept detailed beside a hand it left a few dozen vertices, as on King Aldric's).
  const past = us.filter((u) => u >= end).length;
  const before = us.filter((u) => u >= lo && u < end).length;
  if (past < 12 || before / (end - lo) < CUFF_DENSE * (past / Math.max(1e-6, hi - end))) return null;
  return end;
}

/**
 * Split the finger part of a hand into index, middle, ring and pinky by the
 * gaps across it, or null when the fingers can't be told apart (a mitten, a
 * claw, fused fingers). Returns the boundaries across, index side first.
 */
export function fingerGaps(uvt, uK, u1) {
  const mid = uvt.filter((x) => x[0] >= uK + 0.2 * (u1 - uK) && x[0] <= uK + 0.75 * (u1 - uK));
  if (mid.length < 24) return null;
  const vs = mid.map((x) => x[1]);
  const a = pct(vs, 2);
  const b = pct(vs, 98);
  const N = Math.min(28, Math.max(10, Math.floor(mid.length / 6)));
  const cells = new Float64Array(N);
  for (const v of vs) cells[Math.min(N - 1, Math.max(0, Math.floor(((v - a) / (b - a || 1)) * N)))]++;
  // Light smoothing only where the sampling is dense enough to need none of it to show a finger.
  const sm = mid.length > N * 12 ? cells : cells.map((x, i) => (cells[Math.max(0, i - 1)] + 2 * x + cells[Math.min(N - 1, i + 1)]) / 4);
  const top = Math.max(...sm);
  // Runs of low cells inside the fingers' extent are gaps; each gap's middle is a boundary.
  const gaps = [];
  let start = -1;
  for (let i = 1; i < N - 1; i++) {
    const low = sm[i] <= GAP * top;
    if (low && start < 0) start = i;
    if ((!low || i === N - 2) && start >= 0) {
      const end = low ? i : i - 1;
      gaps.push(a + (((start + end) / 2 + 0.5) / N) * (b - a));
      start = -1;
    }
  }
  // Four fingers make three gaps (three fingers, as on some paws and claws, two: the ring finger goes unused).
  if (gaps.length !== 3 && gaps.length !== 2) return null;
  return gaps.sort((x, y) => y - x);
}

/** Where a finger's band of skin is weighed for its lane: its near half (from the knuckles) and its far half. */
const BANDS = [
  [0.15, 0.5],
  [0.5, 0.97],
];
/** A lane's centre moves at most this share of a lane's width from its even place across the fingers. */
const LANE_MOVE = 0.35;
/** Lanes blend into their neighbours this share of a lane's width either side of the line between them (fused fingers). */
const LANE_BLEND = 0.3;

/**
 * The neighbours of each of `verts` (vertex indices) through the triangles `idx`, as indices into `verts`; vertices at
 * the same place (a texture seam splits the surface into copies) are one (`pos`: xyz per vertex).
 */
export function graphOf(idx, verts, pos) {
  const key = (v) => `${Math.round(pos[v * 3] * 1e4)},${Math.round(pos[v * 3 + 1] * 1e4)},${Math.round(pos[v * 3 + 2] * 1e4)}`;
  const group = new Map();
  const at = new Map();
  verts.forEach((v, i) => {
    const k = key(v);
    if (!group.has(k)) group.set(k, []);
    group.get(k).push(i);
    at.set(v, i);
  });
  const nbrs = verts.map(() => []);
  for (const list of group.values()) for (const i of list) for (const j of list) if (i !== j) nbrs[i].push(j);
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const t = [at.get(idx[i]), at.get(idx[i + 1]), at.get(idx[i + 2])];
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) if (x !== y && t[x] !== undefined && t[y] !== undefined) nbrs[t[x]].push(t[y]);
  }
  return nbrs;
}

/** 1D k-means: `k` centres over `vs`, from `init`, each kept within `most` of its start. */
function centresOf(vs, init, most) {
  const c = init.slice();
  for (let it = 0; it < 12; it++) {
    const sum = c.map(() => 0);
    const n = c.map(() => 0);
    for (const v of vs) {
      let best = 0;
      for (let k = 1; k < c.length; k++) if (Math.abs(v - c[k]) < Math.abs(v - c[best])) best = k;
      sum[best] += v;
      n[best]++;
    }
    for (let k = 0; k < c.length; k++) if (n[k]) c[k] = Math.min(init[k] + most, Math.max(init[k] - most, sum[k] / n[k]));
  }
  return c;
}

/** How full the emptiest-looking line between lanes is: the fullest of the boundary cells against the fullest cell (0: clean gaps). */
function gapScore(vs, bounds, lo, hi) {
  const N = Math.min(28, Math.max(10, Math.floor(vs.length / 5)));
  const cells = new Float64Array(N);
  const cell = (v) => Math.min(N - 1, Math.max(0, Math.floor(((v - lo) / (hi - lo || 1)) * N)));
  for (const v of vs) cells[cell(v)]++;
  const sm = cells.map((x, i) => (cells[Math.max(0, i - 1)] + 2 * x + cells[Math.min(N - 1, i + 1)]) / 4);
  const top = Math.max(...sm) || 1;
  return Math.max(...bounds.map((b) => sm[cell(b)] / top));
}

/**
 * The fingers as the mesh shapes them: the skin past a level along the hand, split into the pieces its triangles join
 * (`nbrs[i]`: the points sharing a triangle with point i). From the fingertips down, separate fingers stay separate
 * pieces until their webs join them; the level kept is the lowest with the most pieces (at most four) across the
 * fingers' own extent (`lo`..`hi`; a piece out past `hi` is the thumb's tip). A fused hand (fingers modelled as one
 * surface) shows one piece; a glove with finger shapes, its fingers. Returns { level, web, pieces } with each piece's
 * points (indices into `uvt`) and middle across, index side first, or null.
 */
export function fingerPieces(uvt, nbrs, uK, u1, lo, hi) {
  const L = u1 - uK;
  const fw = hi - lo;
  const STEPS = 20;
  const levels = [];
  for (let i = 1; i <= STEPS; i++) {
    const level = u1 - (i / STEPS) * 1.15 * L;
    const inside = (k) => uvt[k][0] > level;
    const seen = new Int32Array(uvt.length).fill(-1);
    const pieces = [];
    for (let k = 0; k < uvt.length; k++) {
      if (seen[k] >= 0 || !inside(k)) continue;
      const members = [];
      const stack = [k];
      seen[k] = pieces.length;
      while (stack.length) {
        const x = stack.pop();
        members.push(x);
        for (const y of nbrs[x] ?? []) if (seen[y] < 0 && inside(y)) (seen[y] = pieces.length), stack.push(y);
      }
      pieces.push(members);
    }
    const total = pieces.reduce((n, m) => n + m.length, 0);
    const big = pieces
      .filter((m) => m.length >= Math.max(3, 0.03 * total))
      .map((m) => ({ members: m, v: m.reduce((x, k) => x + uvt[k][1], 0) / m.length, top: Math.max(...m.map((k) => uvt[k][0])), low: Math.min(...m.map((k) => uvt[k][0])) }))
      // (Across the fingers, not the thumb's tip out past them; reaching well up the fingers and a finger's length of
      // its own: a mitten's fingertip bumps are not fingers.)
      .filter((p) => p.v <= hi + 0.05 * fw && p.v >= lo - 0.1 * fw && p.top > uK + 0.6 * L && p.top - p.low >= 0.2 * L)
      .sort((x, y) => y.v - x.v);
    levels.push({ level, pieces: big });
  }
  const most = Math.max(0, ...levels.map((x) => x.pieces.length).filter((n) => n <= 4));
  if (most < 2) return null;
  // The lowest level with that many, and the web: the first level down where the fingers are one piece (the lowest web).
  let at = -1;
  for (let i = 0; i < levels.length; i++) if (levels[i].pieces.length === most) at = i;
  let joined = at + 1;
  while (joined < levels.length - 1 && levels[joined].pieces.length > 1) joined++;
  const best = { level: levels[at].level, pieces: levels[at].pieces, web: levels[Math.min(levels.length - 1, joined)].level };
  if (!best || best.pieces.length < 2) return null;
  return best;
}

/**
 * The fingers' layout on a hand (`uvt`: its points as [along, across, through the palm] in the hand's frame; `uK` the
 * knuckle line, `u1` the fingertips), or null where there is too little past the knuckles to tell. The fingers' own
 * extent across is read past the thumb (the thumb and the palm's heel widen the hand, not its fingers: a hand's middle
 * across set by its palm put a mitten's finger joints 3-5 cm toward the thumb from its fingers). Each finger is a lane:
 * centres found (k-means) in the near and far half of the fingers apart, so a fanned hand's lanes follow its fingers.
 * `kind`: 'gaps' where the lines between lanes are (nearly) empty (separate fingers), else 'lanes' (fused fingers:
 * the skin is shared at the lines). `count`: 4, or 3 where `opts.count` says (a three-fingered paw).
 * `shape` is the fullness of the far half at the lines between lanes (0 clean gaps, 1 a solid lump).
 */
export function fingerLayout(uvt, uK, u1, opts = {}) {
  const L0 = u1 - uK;
  if (!(L0 > 0.01)) return null;
  const extent = (k0) => {
    const top = uvt.filter((x) => x[0] >= k0 + 0.3 * (u1 - k0) && x[0] <= u1).map((x) => x[1]);
    return top.length < 8 ? null : [pct(top, 2), pct(top, 98)];
  };
  const ext = extent(uK);
  if (!ext) return null;
  // The pieces the mesh splits the fingers into (fingerPieces), and the knuckle line from where their webs join: a
  // knuckle sits a quarter of the finger's length below its web (the hand's proportions put it there only roughly).
  const pieces = opts.nbrs ? fingerPieces(uvt, opts.nbrs, uK, u1, ext[0], ext[1]) : null;
  const uK0 = uK;
  if (pieces && opts.knuckle !== false) uK = Math.min(uK + 0.12 * L0, Math.max(uK - 0.12 * L0, pieces.web - 0.25 * (u1 - pieces.web)));
  // (Where the moved knuckle line leaves too few points to lay the lanes out, the line where it was: a low-poly hand's
  // fingers are a few points at the knuckles and tips. The Female Pirate's.)
  const retry = () => (uK !== uK0 ? fingerLayout(uvt, uK0, u1, { ...opts, knuckle: false }) : null);
  const L = u1 - uK;
  const [lo, hi] = extent(uK) ?? ext;
  const fw = hi - lo;
  if (fw < 0.01) return retry();
  const inF = (x) => x[0] >= uK + BANDS[0][0] * L && x[0] <= u1;
  const F = uvt.filter(inF);
  if (F.length < 12) return retry();
  const bandOf = (x) => BANDS.findIndex(([a, b]) => x[0] >= uK + a * L && x[0] < uK + b * L);
  const bands = BANDS.map((_, i) => F.filter((x) => bandOf(x) === i));
  // (A low-poly hand's fingers can be points at their tips and little between: the far band's lanes for both, the
  // fingers straight. Outlaw Ranger's left hand.)
  let thin = -1;
  for (const [a, b] of [[0, 1], [1, 0]]) if (bands[a].length < 4 && bands[b].length >= 12) (bands[a] = bands[b]), (thin = a);
  if (bands.some((b) => b.length < 4)) return retry();
  // Four lanes (three for a three-fingered paw), each finger's, laid out by the pieces where the mesh has them.
  const K = opts.count === 3 ? 3 : 4;
  // Each piece's span across (its 5th to 95th percentile). Pieces that overlap across are not fingers side by side
  // (a mitten's shell with fingertip shells on it: Crew Alchemist's glove): left out, the lanes spread as on a fused hand.
  let P = pieces?.pieces ?? [];
  const spans = P.map((p) => {
    const vs = p.members.map((i) => uvt[i][1]);
    return [pct(vs, 5), pct(vs, 95)];
  });
  const overlap = spans.some(([a0, a1], i) => spans.some(([b0, b1], j) => j > i && Math.min(a1, b1) - Math.max(a0, b0) > 0.5 * Math.min(a1 - a0, b1 - b0)));
  if (overlap) P = [];
  const usePieces = P.length >= 2 && P.length <= K;
  // The lanes over the fingers' width (k-means near their even places; index first, the highest across).
  const init = Array.from({ length: K }, (_, k) => hi - ((k + 0.5) / K) * fw);
  const spread = bands.map((b) => centresOf(b.map((x) => x[1]), init, (LANE_MOVE * fw) / K));
  // With pieces (two to four), each takes as many lanes as it is fingers wide (at least one: a piece of two fused
  // fingers takes two), and the lanes left over go to the skin outside the pieces (a short little finger the pieces
  // missed keeps its own lane), to the widest stretch first.
  let pieceLanes = null;
  let regions = null;
  if (usePieces) {
    const laneW = fw / K;
    // (A finger's piece is narrower than its lane, the lanes taking the gaps between: a piece four fifths of a lane wide
    // is one finger.)
    const n = spans.map(([a0, a1]) => Math.max(1, Math.round((a1 - a0) / (0.8 * laneW))));
    while (n.reduce((x, y) => x + y, 0) > K) {
      let w = n.findIndex((x) => x > 1);
      if (w < 0) break;
      for (let i = 0; i < n.length; i++) if (n[i] > 1 && (spans[i][1] - spans[i][0]) / n[i] < (spans[w][1] - spans[w][0]) / n[w]) w = i;
      n[w]--;
    }
    // The stretches outside the pieces: above the first (index side), between, below the last.
    const gaps = P.map((_, i) => [i === 0 ? hi : spans[i - 1][0], spans[i][1]]);
    gaps.push([spans[P.length - 1][0], lo]);
    const m = gaps.map(() => 0);
    for (let left = K - n.reduce((x, y) => x + y, 0); left > 0; left--) {
      let w = 0;
      for (let i = 1; i < gaps.length; i++) if ((gaps[i][0] - gaps[i][1]) / (m[i] + 1) > (gaps[w][0] - gaps[w][1]) / (m[w] + 1)) w = i;
      m[w]++;
    }
    let k = 0;
    pieceLanes = [];
    regions = [];
    gaps.forEach((g, i) => {
      if (m[i]) regions.push({ from: k, n: m[i], hi: g[0], lo: g[1] });
      k += m[i];
      if (i < P.length) {
        pieceLanes.push([k, k + n[i] - 1]);
        k += n[i];
      }
    });
  }
  const fitK = () => {
    const centres = BANDS.map((_, b) => {
      const c = spread[b].slice();
      // (A lane outside the pieces: the middle of the skin in its stretch, else of the stretch.)
      if (usePieces)
        for (const r of regions) {
          const vs = bands[b].map((x) => x[1]).filter((v) => v < r.hi && v > r.lo);
          const a0 = vs.length >= 2 * r.n ? pct(vs, 98) : r.hi;
          const a1 = vs.length >= 2 * r.n ? pct(vs, 2) : r.lo;
          for (let j = 0; j < r.n; j++) c[r.from + j] = a0 - ((j + 0.5) / r.n) * (a0 - a1);
        }
      if (usePieces)
        P.forEach((p, i) => {
          const [k0, k1] = pieceLanes[i];
          const n = k1 - k0 + 1;
          const vs = p.members.filter((j) => bandOf(uvt[j]) === b).map((j) => uvt[j][1]);
          const all = p.members.map((j) => uvt[j][1]);
          const use = vs.length >= 2 * n ? vs : all;
          if (n === 1) c[k0] = use.reduce((x, v) => x + v, 0) / use.length;
          else {
            const a0 = pct(use, 98);
            const a1 = pct(use, 2);
            centresOf(use, Array.from({ length: n }, (_, k) => a0 - ((k + 0.5) / n) * (a0 - a1)), ((a0 - a1) * LANE_MOVE) / n).forEach((x, k) => (c[k0 + k] = x));
          }
        });
      return c.sort((x, y) => y - x);
    });
    const bounds = centres.map((c) => c.slice(1).map((x, k) => (c[k] + x) / 2));
    const score = gapScore(bands[1].map((x) => x[1]), bounds[1], lo, hi);
    return { K, centres, bounds, score };
  };
  const pick = fitK();
  const four = usePieces && P.length === K;
  const kind = opts.kind ?? (four || pick.score <= GAP ? 'gaps' : 'lanes');
  const uB = bands.map((b) => b.reduce((a, x) => a + x[0], 0) / b.length);
  if (thin >= 0) uB[thin] = uK + ((BANDS[thin][0] + BANDS[thin][1]) / 2) * L;
  /** Where along the hand a point sits between the bands' middles (0 the near band's, 1 the far one's). */
  const f = (u) => Math.min(1, Math.max(0, (u - uB[0]) / (uB[1] - uB[0] || 1e-6)));
  const bound = (k, u) => pick.bounds[0][k] + (pick.bounds[1][k] - pick.bounds[0][k]) * f(u);
  // Lanes in finger order (index, middle, ring, pinky); three fingers skip the ring.
  const order = pick.K === 4 ? [0, 1, 2, 3] : [0, 1, 3];
  /** The lane a point (along, across) falls in (0..K-1, index first), among lanes `from`..`to`. */
  const laneOf = (u, v, from = 0, to = pick.K - 1) => {
    let k = from;
    while (k < to && v < bound(k, u)) k++;
    return k;
  };
  // A piece's points keep to its lanes, so a finger's skin never goes to the finger beside it across a gap.
  const lanesOfPoint = new Map();
  if (usePieces) P.forEach((p, i) => p.members.forEach((k) => lanesOfPoint.set(k, pieceLanes[i])));
  /** Point i's lanes (a piece's [from, to]) where the mesh says, else all. */
  const lanesOf = (i) => (i === undefined ? null : (lanesOfPoint.get(i) ?? null));
  // Each lane's finger: a base at the knuckle line and a tip, through the middle of its skin.
  const laneOfPoint = (x, i) => {
    const r = lanesOf(i);
    return r ? laneOf(x[0], x[1], r[0], r[1]) : laneOf(x[0], x[1]);
  };
  const lanes = uvt.map((x, i) => (inF(x) ? laneOfPoint(x, i) : -1));
  const fingers = order.map((finger, k) => {
    const mine = F.length ? uvt.filter((x, i) => lanes[i] === k) : [];
    const near = mine.filter((x) => x[0] < uK + 0.5 * L);
    const far = mine.filter((x) => x[0] >= uK + 0.5 * L);
    const mean = (xs, i, d) => (xs.length ? xs.reduce((a, x) => a + x[i], 0) / xs.length : d);
    const tipU = mine.length >= 3 ? Math.max(uK + 0.2 * L, pct(mine.map((x) => x[0]), 97)) : u1;
    const c0 = pick.centres[0][k];
    const c1 = pick.centres[1][k];
    // The lane's middle across, carried to the knuckle line and the tip along the line through the bands' middles.
    // (Not carried below the near band's middle or past the far one's: a fanned finger's line run back to the knuckles
    // left its knuckle joint off its skin, and run on to the tip, its tip joint.)
    const vAt = (u) => c0 + ((c1 - c0) * (Math.min(uB[1], Math.max(u, uB[0])) - uB[0])) / (uB[1] - uB[0] || 1e-6);
    const tNear = mean(near, 2, mean(mine, 2, 0));
    const tFar = mean(far, 2, tNear);
    const tAt = (u) => tNear + ((tFar - tNear) * (u - uB[0])) / (uB[1] - uB[0] || 1e-6);
    return { finger, lane: k, base: [uK, vAt(uK), tAt(uK)], tip: [tipU, vAt(tipU), tAt(tipU)], count: mine.length };
  });
  return { kind, count: pick.K, score: round(pick.score), shape: round(pick.score), pieces: P.length, uK, lo, hi, width: fw, spacing: fw / pick.K, fingers, bound, laneOf, lanesOf, order };
}

/**
 * The thumb on a hand (`uvt` as fingerLayout's), or null where none stands out: the skin below the knuckle line out
 * past the fingers' side (`hi`, the index finger's outer edge), its line (the cloud's long axis) from where it leaves
 * the palm to its tip, and its radius. A thumb skinned rigid to the hand stands where the T-pose put it whatever the
 * hold does to it (Dale's stood up beside the slide).
 */
export function thumbLayout(uvt, uK, u1, lo, hi, span) {
  const fw = hi - lo;
  const T = uvt.filter((x) => x[0] < uK + 0.1 * (u1 - uK) && x[1] > hi + 0.08 * fw);
  if (T.length < 6) return null;
  const c = scale(T.reduce((a, p) => add(a, p), [0, 0, 0]), 1 / T.length);
  const C = [0, 0, 0, 0, 0, 0];
  for (const p of T) {
    const [x, y, z] = sub(p, c);
    C[0] += x * x;
    C[1] += y * y;
    C[2] += z * z;
    C[3] += x * y;
    C[4] += x * z;
    C[5] += y * z;
  }
  // The largest eigenvector (power iteration), pointing out along the fingers and away from the palm's middle.
  let a = norm([0.6, 0.8, 0]);
  for (let i = 0; i < 60; i++) a = norm([C[0] * a[0] + C[3] * a[1] + C[4] * a[2], C[3] * a[0] + C[1] * a[1] + C[5] * a[2], C[4] * a[0] + C[5] * a[1] + C[2] * a[2]]);
  if (a[0] + a[1] < 0) a = scale(a, -1);
  const ss = T.map((p) => dot(sub(p, c), a));
  const sTip = pct(ss, 97);
  // Where its line crosses the fingers' side (it leaves the palm there), else the cloud's near end.
  const sBase = a[1] > 0.2 ? Math.max(pct(ss, 0), Math.min(sTip - 0.1 * span, (hi - c[1]) / a[1])) : pct(ss, 3);
  const len = sTip - sBase;
  if (len < 0.12 * span || len > 0.6 * span) return null;
  const lateral = (p) => Math.hypot(...sub(sub(p, c), scale(a, dot(sub(p, c), a))));
  const r = Math.max(0.006, pct(T.filter((p, i) => ss[i] > sBase).map(lateral), 50));
  return { c, a, sBase, sTip, len, r, lateral, s: (p) => dot(sub(p, c), a), at: (s) => add(c, scale(a, s)) };
}
/**
 * The thumb by the mesh (`nbrs` as fingerPieces'): from its tip (the point below the knuckle line furthest out to the
 * thumb's side and along the hand), the skin grown back over the surface a few millimetres at a time; the thumb ends
 * where the grown ring widens into the palm. Returns thumbLayout's shape (its line from where it leaves the palm to
 * its tip) or null where no thumb stands out (a thumb modelled against the palm: the ring widens at once).
 */
export function thumbByMesh(uvt, nbrs, uK, span, u1 = uK + span) {
  // (A little past the knuckle line too: a long thumb's tip reaches it, and a point lower down its side grew a thumb
  // along the palm's edge: Crew Alchemist's glove.)
  const below = uvt.map((x, i) => i).filter((i) => uvt[i][0] < uK + 0.2 * (u1 - uK));
  if (below.length < 12) return null;
  let tip = below[0];
  for (const i of below) if (0.5 * uvt[i][0] + uvt[i][1] > 0.5 * uvt[tip][0] + uvt[tip][1]) tip = i;
  // Distances over the surface from the tip (Dijkstra; a few hundred points).
  const n = uvt.length;
  const dist = new Float64Array(n).fill(Infinity);
  const done = new Uint8Array(n);
  dist[tip] = 0;
  for (;;) {
    let a = -1;
    for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (a < 0 || dist[i] < dist[a])) a = i;
    if (a < 0 || dist[a] > 0.7 * span) break;
    done[a] = 1;
    for (const b of nbrs[a] ?? []) {
      const d = dist[a] + Math.hypot(...sub(uvt[a], uvt[b]));
      if (d < dist[b]) dist[b] = d;
    }
  }
  // (Rings at least an edge wide: on a low-poly thumb narrower rings caught a point or two each, their sizes noise,
  // and the first full ring looked wide: Dale's right thumb ended a third of the way down.)
  const edges = [];
  for (let i = 0; i < n; i++) if (dist[i] < 0.4 * span) for (const b of nbrs[i] ?? []) if (b > i && dist[b] < 0.4 * span) edges.push(Math.hypot(...sub(uvt[i], uvt[b])));
  const STEP = Math.max(0.004, 0.03 * span, edges.length >= 6 ? 0.8 * pct(edges.filter((e) => e > 1e-5), 50) : 0);
  const rings = [];
  for (let d = 0; d < 0.6 * span; d += STEP) {
    const ring = [];
    // (Each ring two steps deep, overlapping the next: a sparse surface's ring then still goes round the thumb.)
    for (let i = 0; i < n; i++) if (dist[i] >= d && dist[i] < d + 2 * STEP) ring.push(uvt[i]);
    if (ring.length < 2) {
      rings.push(null);
      continue;
    }
    const c = scale(ring.reduce((x, p) => add(x, p), [0, 0, 0]), 1 / ring.length);
    rings.push({ d, c, size: Math.max(...ring.map((p) => Math.hypot(...sub(p, c)))) });
  }
  // The thumb's end: the first ring much wider than the thumb's rings so far.
  let end = -1;
  // (Not before a fifth of the hand's span: a tip's first rings are small, and the next merely a thumb's width.)
  for (let k = 3; k < rings.length; k++) {
    if (!rings[k] || rings[k].d < 0.2 * span) continue;
    const before = rings.slice(1, k).filter((r) => r && r.d >= 0.04 * span).map((r) => r.size);
    if (before.length < 2) continue;
    if (rings[k].size > 1.8 * pct(before, 50)) {
      end = k;
      break;
    }
  }
  // (A thumb that joins the palm gradually, no ring much wider than the last: it ends where a thumb does, under half
  // the hand's span from its tip. Dale's right.)
  if (end < 0) end = rings.findIndex((r) => r && r.d >= 0.45 * span);
  if (end < 0) return null;
  const base = rings[end - 1] ?? rings[end];
  const tipP = uvt[tip];
  const axis = sub(tipP, base.c);
  const len = Math.hypot(...axis);
  if (len < 0.12 * span || len > 0.6 * span) return null;
  const a = scale(axis, 1 / len);
  const c = base.c;
  const ringsOn = rings.slice(0, end).filter(Boolean);
  const r = Math.max(0.006, pct(ringsOn.map((x) => x.size), 50));
  const lateral = (p) => Math.hypot(...sub(sub(p, c), scale(a, dot(sub(p, c), a))));
  // (Its middle line: the rings' middles, not the tip's skin: the tip is on its surface.)
  return { c, a, sBase: 0, sTip: len, len, r, lateral, s: (p) => dot(sub(p, c), a), at: (s) => add(c, scale(a, s)), dist, reach: base.d + STEP, tip };
}
/** The thumb's joints along its line, as shares of its length past where it leaves the palm (01 inside the palm). */
const THUMB_JOINTS = [-0.35, 0.1, 0.55, 1];
/** The skin within this many thumb radii of its line is the thumb's. */
const THUMB_TUBE = 1.6;

/**
 * Fit both hands of a skinned character. `meshes` are its meshes in the
 * skeleton's rest (bind) space, each { pos (xyz per vertex), J, W (four
 * influences per vertex, joint indices into `jointNames`) }, the first the one
 * measured. `world` maps joint name to fitted rest world { q, t } (rotations
 * the rig's); `rig` the same for the rig itself. `overrides` is the manifest's
 * `fixes.hands`, `skin` its `fixes.skin` finger options (skinfix.mjs fingerSkin), `sides` the hands to fit (both
 * unless set). Weights are rewritten in place (J, W); returns the new world
 * positions of the moved finger joints and the measurements per side.
 * `keep`: sides whose finger joints and weights are the download's own (prepare-meshy-characters.mjs, `fixes.fingers`):
 * measured only (`fingers: 'own'` in the measurements), nothing moved or re-weighted (a `scale` override still applies).
 */
export function fitHands({ meshes, jointNames, world, rig, overrides = {}, skin = {}, sides = ['l', 'r'], keep = [], log = () => {} }) {
  const index = new Map(jointNames.map((n, i) => [n, i]));
  const moved = new Map();
  const data = {};
  for (const s of sides) {
    const n = names(s);
    const H = world.get(n.hand);
    if (!H || !n.fingers.flat().every((f) => world.has(f))) continue;
    const o = { ...overrides, ...(overrides[s] ?? {}) };
    delete o.l;
    delete o.r;
    // This look's finger weighting (fixes.skin; defaults: as every other look's).
    const sk = { ...skin, ...(skin?.[s] ?? {}) };
    const toLocal = (p) => qrot(qinv(H.q), sub(p, H.t));
    const toWorld = (p) => add(H.t, qrot(H.q, p));
    const chain = new Set([n.hand, ...n.fingers.flat(), ...n.thumb].map((x) => index.get(x)).filter((x) => x !== undefined));
    const hi = index.get(n.hand);
    const lower = index.get(n.lower);
    const ref = rigHand(rig, s);
    // Scale the hand about the wrist first (a hand too big for the grip).
    if (o.scale && o.scale !== 1) {
      for (const m of meshes) {
        for (let v = 0; v < m.pos.length / 3; v++) {
          const w = chainWeight(m.J, m.W, v, chain);
          if (!w) continue;
          const p = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]];
          const k = 1 + (o.scale - 1) * w;
          m.pos.set(toWorld(scale(toLocal(p), k)), v * 3);
        }
      }
    }
    // The hand's vertices: those its chain mostly holds (a hand left on the forearm by the skinning: the forearm's past the wrist).
    const pick = (m, loose) => {
      const out = [];
      for (let v = 0; v < m.pos.length / 3; v++) {
        const w = chainWeight(m.J, m.W, v, chain);
        const p = toLocal([m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]]);
        if (w >= 0.5 || (loose && p[1] > 0 && [0, 1, 2, 3].some((k) => m.J[v * 4 + k] === lower && m.W[v * 4 + k] >= 0.5))) out.push(v);
      }
      return out;
    };
    const main = meshes[0];
    let loose = false;
    let verts = pick(main, false);
    if (verts.length < 30) {
      loose = true;
      verts = pick(main, true);
    }
    const pts = verts.map((v) => toLocal([main.pos[v * 3], main.pos[v * 3 + 1], main.pos[v * 3 + 2]]));
    const hand = measureHand(pts, ref, o, qrot(qinv(H.q), [0, 0, 1]));
    if (!hand) {
      log(`hand_${s}: too few vertices to measure (${pts.length}); left as it was`);
      continue;
    }
    const { along, across, palmSide, u0, u1, span, width, thickness, vP, tP, at } = hand;
    const uK = u0 + KNUCKLE_AT * span;
    const closed = hand.fist && o.curl === undefined;
    // The fingers' layout (fingerLayout): each finger's lane of skin, past the thumb, so each finger's skin follows its
    // own chain; a solid glove with no finger shape is split into four lanes all the same (its fingers bend apart, as
    // a gloved hand's do). A hand with no layout to find (too little past the knuckles) or `mitten` (the manifest's: the
    // fingers bend together, as one) curls as one wide finger on the middle finger's chain. (`fixes.skin.fingers`: 'lanes' fused fingers split into four lanes whatever the gaps say,
    // 'three' a three-fingered paw.)
    const kindOpt = sk.fingers === 'lanes' ? { kind: 'lanes', count: 4 } : sk.fingers === 'three' ? { count: 3 } : {};
    // The hand's own points in its frame, with the triangles that join them (the fingers' pieces: fingerPieces).
    const uvtV = verts.map((v) => {
      const p = toLocal([main.pos[v * 3], main.pos[v * 3 + 1], main.pos[v * 3 + 2]]);
      return [dot(p, along), dot(p, across), dot(p, palmSide)];
    });
    const nbrs = main.idx ? graphOf(main.idx, verts, main.pos) : null;
    // The thumb by the mesh first: its skin is left out of the fingers' layout (a thumb reaching past the knuckle line
    // widened the fingers' extent and took the index finger's lane).
    const thumbMesh = closed || o.thumb === false || !nbrs ? null : thumbByMesh(uvtV, nbrs, uK, span, u1);
    const uvtF = thumbMesh ? uvtV.map((x, i) => (thumbMesh.dist[i] < thumbMesh.reach ? [-Infinity, x[1], x[2]] : x)) : uvtV;
    const found = closed || o.mitten || sk.fingers === 'mitten' ? null : fingerLayout(uvtF, uK, u1, { ...kindOpt, nbrs });
    const layout = found;
    const mode = closed ? 'none' : layout ? (layout.kind === 'gaps' ? 'split' : 'lanes') : 'mitten';
    // The thumb (thumbLayout): its own chain where it stands out from the palm (not on a fist).
    const thumb = closed || o.thumb === false ? null : (thumbMesh ?? thumbLayout(hand.uvt, uK, u1, found?.lo ?? vP - width / 2, found?.hi ?? vP + width / 2, span));
    // How far the fingers close in the game: open hands all the way. A mitten curls as one wide finger, at the
    // knuckle line and at the two joints along it (bent once at the knuckles, as it was, it stood out from the gun
    // as a flat paddle: the support hands under a handguard, King Aldric's, Dusty Colt's).
    // (Even a thick hand that isn't a fist closes some way: a block that can't curl lies flat on the gun.)
    // Long fingers (a frog's, a monkey's) curl further, so their tips come round to the grip rather than stand
    // open past it: by their length against the rig's, up to LONG_CURL.
    const fingerLen = u1 - uK;
    const rigFinger = Math.hypot(...ref.fingers[1][3]) - Math.hypot(...ref.fingers[1][0]);
    const long = Math.min(LONG_CURL, Math.max(1, fingerLen / Math.max(1e-6, rigFinger)));
    const curl = o.curl ?? (closed ? 0 : round(Math.max(0.5, hand.open) * long));
    if (keep.includes(s)) {
      // The download's own fingers (`fixes.fingers: own`): its finger joints and weights stay as they came; only the
      // measurements (palm, frame, size, curl) are taken for the game. A scaled hand's finger and thumb joints are
      // scaled about the wrist with its skin (left where they were, the fingers curled about points past the
      // knuckles: Frost Viking's at 0.8, 2026-11-06).
      if (o.scale && o.scale !== 1) for (const name of [...n.fingers.flat(), ...n.thumb]) if (world.has(name)) moved.set(name, toWorld(scale(toLocal(world.get(name).t), o.scale)));
      data[s] = { palm: hand.palm.map(round), dir: along.map(round), across: across.map(round), palmSide: palmSide.map(round), length: round(u1), width: round(width), thickness: round(thickness), curl, fingers: 'own', ...(o.together ? { together: o.together } : {}) };
      log(`hand_${s}: ${pts.length} vertices, ${(span * 100).toFixed(1)} cm long, ${(width * 100).toFixed(1)} wide, ${(thickness * 100).toFixed(1)} thick${hand.turned ? ', turned on its joint' : ''}: own fingers (the download's joints and weights), curl ${curl}`);
      continue;
    }
    // Joints. With a layout: each finger's knuckle on the knuckle line in the middle of its own skin, its further joints
    // along the line to its tip (the finger's own direction, a fanned hand's fingers apart), through the skin's middle.
    // Without (a mitten): across the fingers' own width (else the hand's), at the palm's middle.
    // (The knuckle line where the fingers' webs put it, with a layout.)
    const uKf = layout?.uK ?? uK;
    // (A mitten's: the width its fingers take, past the thumb, else the hand's: the hand's width with the thumb put the
    // index finger's joints off the skin.)
    const own = found ? null : (() => {
      const top = uvtF.filter((x) => x[0] >= uK + 0.3 * (u1 - uK) && x[0] <= u1).map((x) => x[1]);
      return top.length >= 8 ? [pct(top, 2), pct(top, 98)] : null;
    })();
    const vMid = found ? (found.lo + found.hi) / 2 : own ? (own[0] + own[1]) / 2 : vP;
    const wMid = found ? found.width : own ? own[1] - own[0] : width;
    const fingerLine = FINGERS.map((_, f) => {
      const lane = layout?.fingers.find((x) => x.finger === f);
      if (lane) return { base: at(...lane.base), tip: at(...lane.tip) };
      // A three-fingered layout's ring finger: between the middle and little fingers' (its chain holds no skin).
      if (layout && f === 2) {
        const [m, p] = [1, 3].map((g) => layout.fingers.find((x) => x.finger === g));
        return { base: at(...m.base.map((x, i) => (x + p.base[i]) / 2)), tip: at(...m.tip.map((x, i) => (x + p.tip[i]) / 2)) };
      }
      const v = vMid + [0.375, 0.125, -0.125, -0.375][f] * wMid;
      return { base: at(uKf, f === 1 ? vMid : v, tP), tip: at(u1, f === 1 ? vMid : v, tP) };
    });
    n.fingers.forEach((jointsOf, f) => {
      const { base, tip } = fingerLine[f];
      moved.set(jointsOf[0], toWorld(base));
      FINGER_JOINTS.forEach((k, i) => moved.set(jointsOf[i + 1], toWorld(add(base, scale(sub(tip, base), k)))));
    });
    // The thumb: on its own line where one was found; else the rig's, scaled to this hand's span and set on this palm.
    const k = span / Math.max(1e-6, ref.fingers[1][3][1] - 0);
    const refPalm = scale(ref.knuckle, PALM_AT / KNUCKLE_AT);
    const toFrame = (p) => {
      const r = sub(p, refPalm);
      return add(hand.palm, add(add(scale(along, dot(r, ref.along) * k), scale(across, dot(r, ref.across) * k)), scale(palmSide, dot(r, ref.palmSide) * k)));
    };
    if (thumb) n.thumb.forEach((name, i) => moved.set(name, toWorld(at(...thumb.at(thumb.sBase + THUMB_JOINTS[i] * thumb.len)))));
    else n.thumb.forEach((name, i) => moved.set(name, toWorld(toFrame(ref.thumb[i]))));

    // Weights: what the hand chain holds is shared out again, so running this twice gives the same.
    const fingerIdx = n.fingers.map((c) => c.slice(0, 3).map((x) => index.get(x)));
    const thumbIdx = n.thumb.slice(0, 3).map((x) => index.get(x));
    const band = (sk.knuckle ?? 0.1) * span;
    /** Each finger's share of a point past the knuckles: its lane's, blended with the next lane's near the line between them where the fingers are fused (or `fixes.skin.lanes`), so they bend apart without tearing. */
    const sharesOf = (u, v, i) => {
      if (!layout) return [[1, 1]];
      // (`fixes.skin.lanes` shares the lines between lanes whatever the pieces: its blend across gaps too.)
      const r = sk.lanes === undefined ? layout.lanesOf(i) : null;
      // A finger the mesh shapes on its own: all its skin on its chain.
      if (r && r[0] === r[1]) return [[layout.order[r[0]], 1]];
      const k = r ? layout.laneOf(u, v, r[0], r[1]) : layout.laneOf(u, v);
      const f = layout.order[k];
      const blend = sk.lanes ?? (layout.kind === 'lanes' || (r && r[1] > r[0]) ? LANE_BLEND : 0);
      if (!blend) return [[f, 1]];
      const reach = blend * layout.spacing;
      for (const [kb, other] of [[k - 1, k - 1], [k, k + 1]]) {
        if (kb < 0 || other >= layout.count || (r && (other < r[0] || other > r[1]))) continue;
        const d = Math.abs(v - layout.bound(kb, u));
        if (d < reach) {
          const share = 0.5 * (1 - smooth(0, reach, d));
          return [[f, 1 - share], [layout.order[other], share]];
        }
      }
      return [[f, 1]];
    };
    /** A point's place along a finger's line, 0 at its knuckle, 1 at its tip. */
    const alongFinger = (f, p) => {
      const { base, tip } = fingerLine[f];
      const d = sub(tip, base);
      return dot(sub(p, base), d) / Math.max(1e-9, dot(d, d));
    };
    let weighted = 0;
    let thumbed = 0;
    for (const m of meshes) {
      const mine = m === main ? verts : pick(m, loose);
      for (let vi = 0; vi < mine.length; vi++) {
        const v = mine[vi];
        const p = toLocal([m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]]);
        const u = dot(p, along);
        const vv = dot(p, across);
        const tt = dot(p, palmSide);
        // A stray keeps its weights (armweights.mjs gives it to the body it hangs from)... except (`fixes.skin.tips`)
        // past the knuckle line, no further out than this share of the hand's span past the fingertips: a long
        // fingertip measured out as a stray stayed on the hand while the rest of its finger curled (Zombie Soldier
        // A's needle).
        // (Nor the thumb's own skin as grown over the mesh: a long thumb's tip measured out as a stray stood up off the
        // laid thumb, Dale's right, 8 cm over the slide.)
        const onThumb = thumb?.dist && m === main && thumb.dist[vi] <= thumb.reach;
        if (!onThumb && Math.hypot(...sub(p, hand.core.centre)) > hand.core.reach && !(sk.tips && mode !== 'none' && u > uK && u < u1 + sk.tips * span)) continue;
        const acc = new Map();
        let held = 0;
        for (let q = 0; q < 4; q++) {
          const j = m.J[v * 4 + q];
          const w = m.W[v * 4 + q];
          if (!w) continue;
          // (`wrist`: the skin past the wrist joint rides the hand alone, none of it eased into the forearm: a stubby
          // paw blended into its forearm folds at the wrist when the hand turns hard onto a gun pointed at the ground.)
          if (chain.has(j) || ((loose || o.wrist) && j === lower && u > 0)) held += w;
          else acc.set(j, (acc.get(j) ?? 0) + w);
        }
        const put = (j, w) => w > 1e-4 && acc.set(j, (acc.get(j) ?? 0) + w);
        // The thumb's share: the skin in a tube round its line, eased in from inside the palm to where it leaves it.
        let th = 0;
        if (thumb) {
          const q3 = [u, vv, tt];
          // (On the mesh the thumb was grown over, by the distance over its surface from the tip; else by its line.)
          const byMesh = thumb.dist && m === main;
          const st = byMesh ? 1 - thumb.dist[vi] / thumb.reach : (thumb.s(q3) - thumb.sBase) / thumb.len;
          if (st > THUMB_JOINTS[0] && st < 1.3 && (byMesh || thumb.lateral(q3) < THUMB_TUBE * thumb.r)) th = smooth(THUMB_JOINTS[0] + 0.05, 0.05, st);
          // (Not the index finger's skin past the knuckles: the thumb's tube can graze it.)
          if (th && u > uKf && found && vv < found.hi) th = 0;
          if (th > 0) {
            const b = 0.08;
            const s2 = smooth(THUMB_JOINTS[1] - b, THUMB_JOINTS[1] + b, st);
            const s3 = smooth(THUMB_JOINTS[2] - b, THUMB_JOINTS[2] + b, st);
            const h = held * th;
            put(thumbIdx[0], h * (1 - s2));
            put(thumbIdx[1], h * s2 * (1 - s3));
            put(thumbIdx[2], h * s2 * s3);
            thumbed++;
          }
        }
        const rest = held * (1 - th);
        const past = mode === 'none' ? 0 : smooth(uKf - band, uKf + band, u);
        put(hi, rest * (1 - past));
        if (past > 0) {
          for (const [f, share] of sharesOf(u, vv, m === main ? vi : undefined)) {
            // (`fixes.skin.joints`: a wider blend at each finger joint, so a long thin finger bends round, not in kinks.)
            const b = sk.joints ?? 0.08;
            const a = alongFinger(f, p);
            const s2 = smooth(FINGER_JOINTS[0] - b, FINGER_JOINTS[0] + b, a);
            const s3 = smooth(FINGER_JOINTS[1] - b, FINGER_JOINTS[1] + b, a);
            const h = rest * past * share;
            put(fingerIdx[f][0], h * (1 - s2));
            put(fingerIdx[f][1], h * s2 * (1 - s3));
            put(fingerIdx[f][2], h * s2 * s3);
          }
          weighted++;
        }
        const top = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4);
        const sum = top.reduce((x, [, w]) => x + w, 0) || 1;
        for (let q = 0; q < 4; q++) {
          m.J[v * 4 + q] = top[q]?.[0] ?? 0;
          m.W[v * 4 + q] = top[q] ? top[q][1] / sum : 0;
        }
      }
    }
    data[s] = {
      palm: hand.palm.map(round),
      dir: along.map(round),
      across: across.map(round),
      palmSide: palmSide.map(round),
      length: round(u1),
      width: round(width),
      thickness: round(thickness),
      curl,
      fingers: mode,
      thumb: thumb ? 'own' : 'rigid',
      ...(o.together ? { together: o.together } : {}),
    };
    log(`hand_${s}: ${pts.length} vertices${loose ? ' (some taken from the forearm)' : ''}, ${(span * 100).toFixed(1)} cm long, ${(width * 100).toFixed(1)} wide, ${(thickness * 100).toFixed(1)} thick${hand.turned ? ', turned on its joint' : ''}${hand.cuff !== undefined ? ', a cuff at the wrist left out' : ''}: ${mode}${mode === 'none' ? ' (already closed)' : `, curl ${curl}, ${weighted} vertices on the fingers`}${layout ? ` (${layout.count} lanes, ${layout.pieces} pieces, gaps ${layout.score}, knuckles ${((layout.uK - uK) * 100).toFixed(1)} cm)` : ''}, thumb ${thumb ? `own (${thumbed} vertices)` : 'rigid'}`);
  }
  return { moved, data };
}
