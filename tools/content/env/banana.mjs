// Banana plant (env.palm.banana; owner, 2026-12-13: "make in house banana plant"): an in-house plant in place of the
// Meshy community banana. A soft pseudostem of overlapping leaf sheaths (the outer ones dried brown and peeling, dark
// blotches on the green), a crown of 6–10 long paddle leaves on arching midribs, the youngest still a rolled "cigar"
// standing up, the oldest arching out and down, torn along their side veins into strips (deeper and more often the
// older the leaf), their margins browning; a few dead leaves hanging brown against the stem; on some looks a bunch of
// green bananas in hands on a hanging stalk that ends in the purple flower bud.
//
// The stem and its sheaths come from the species' seed; the leaves, tears, dead leaves and the bunch from the look's
// own `leafSeed`, so each look is a different plant of the same size (the look also says whether it bears a bunch and
// how torn it is). Everything is one vertex-coloured mesh (env.grass: no picture, both sides drawn). Levels of detail
// keep the same leaves with fewer rows and columns, fewer sheaths and a simpler bunch; tears stay on the middle level.
// Collision (shared): the pseudostem as one capsule that stops everything; leaves, bunch and dead leaves none.

import { rng } from './rng.mjs';
import { Mesh, add, cross, mul, norm, rotate, sub } from './mesh.mjs';
import { toLinear } from './tree.mjs';

const DEG = Math.PI / 180;
const GOLDEN = 137.5 * DEG;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scale3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/** The pseudostem (shared by every look and level): its axis, radii and sheaths. */
export function bananaSkeleton(seed, g) {
  const r = rng(seed);
  const az = r.next() * Math.PI * 2;
  const lean = r.range(g.lean[0], g.lean[1]) * DEG;
  const Hs = g.stem * r.range(0.95, 1.05);
  const out = [Math.cos(az), 0, Math.sin(az)];
  // The axis: a slight lean that eases off toward the crown.
  const axis = (y) => {
    const t = clamp01(y / Hs);
    const off = Math.sin(lean) * Hs * (t - 0.35 * t * t);
    return [out[0] * off, y, out[2] * off];
  };
  // Radius: a swollen foot (the corm), a long gentle taper to the crown.
  const radius = (y) => g.stemRadius * (1 + 0.2 * Math.exp(-Math.max(0, y) / 0.18)) * (1 - 0.34 * clamp01(y / Hs));
  const sr = r.fork('sheaths');
  const n = g.sheaths;
  const sheaths = [];
  for (let i = 0; i < n; i++) {
    // 0 outermost (shortest, driest) … n - 1 innermost (reaching the crown).
    const k = (i + 1) / n;
    const top = Hs * Math.min(1.02, 0.34 + 0.68 * k ** 0.85 + sr.jitter(0.04));
    const dry = i === 0 ? sr.range(0.75, 0.95) : i === 1 ? sr.range(0.35, 0.6) : i === 2 ? sr.range(0, 0.25) : 0;
    sheaths.push({ top, start: sr.next() * Math.PI * 2, cover: sr.range(1.55, 1.9) * Math.PI, grow: 1 + 0.028 * (n - 1 - i) + 0.01, dry, peel: i === 0 ? sr.range(0.03, 0.06) : i === 1 ? sr.range(0.005, 0.02) : 0, jag: sr.next() * 1000, blot: sr.next() * 1000 });
  }
  return { Hs, axis, radius, sheaths, top: axis(Hs), az, H: g.height };
}

/** A small hash noise in [0, 1) for (a, b, salt). */
function hash(a, b, salt) {
  const s = Math.sin(a * 127.1 + b * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/** The leaves, dead leaves and bunch of one look (the same for every level of that look). */
function crown(seed, sk, g, look) {
  const r = rng((seed * 7919 + (look.leafSeed ?? 0) * 104729) >>> 0);
  const n = r.int(g.leaves[0], g.leaves[1]);
  const leaves = [];
  let az = r.next() * Math.PI * 2;
  for (let k = 0; k < n; k++) {
    az += GOLDEN + r.jitter(0.18);
    // Age: 0 the youngest (upright), 1 the oldest (low, arching furthest, most torn).
    const age = n === 1 ? 0.5 : k / (n - 1);
    const lr = r.fork(`leaf${k}`);
    const elev = (g.elevation[1] + (g.elevation[0] - g.elevation[1]) * age + lr.jitter(7)) * DEG;
    const L = g.leafLength * lr.range(0.86, 1.08) * (age < 0.12 ? 0.82 : 1);
    const tears = [];
    for (const h of [-1, 1]) {
      // Tears run along the side veins, from the margin in; older leaves tear more often and deeper, to the midrib.
      const count = Math.round((look.tears ?? 0.5) * g.tears * (0.25 + 0.95 * age) * lr.range(0.6, 1.3));
      for (let c = 0; c < count; c++) {
        const deep = lr.chance(0.2 + 0.6 * age * (look.tears ?? 0.5));
        tears.push({ h, t: lr.range(0.12, 0.92), fc: deep ? 0.035 : lr.range(0.15, 0.6), e: (deep ? lr.range(0.06, 0.2) : lr.range(0.01, 0.06)) * L, gap: lr.range(0.3, 0.6) });
      }
    }
    leaves.push({
      az, age, elev, L,
      W: L * g.leafWidth * lr.range(0.88, 1.1),
      petiole: g.petiole * lr.range(0.8, 1.2) * (0.7 + 0.5 * age),
      droop: g.droop * (0.35 + 0.95 * age) * lr.range(0.8, 1.2),
      roll: lr.jitter(0.5) * (0.4 + age),
      asym: lr.jitter(0.08),
      fold: lr.range(0.16, 0.26),
      curl: lr.range(0.08, 0.2),
      wave: lr.range(0.008, 0.02) * L,
      wavePhase: lr.next() * 6.28,
      tone: lr.range(0.85, 1.12),
      shade: lr.int(0, 2),
      burn: (look.burn ?? 0.3) * age * lr.range(0.3, 1.2),
      base: sk.Hs - 0.06 - 0.22 * age,
      tears,
      e0: lr.range(0, 0.02) * L,
    });
  }
  const dead = [];
  const nd = look.deadLeaves ?? 2;
  for (let k = 0; k < nd; k++) dead.push({ az: r.next() * Math.PI * 2, y: sk.Hs - 0.18 - r.range(0, 0.3), L: g.leafLength * r.range(0.55, 0.8), W: r.range(0.1, 0.16), lean: r.range(6, 16) * DEG, tone: r.range(0.75, 1.1), crumple: r.next() * 1000 });
  const br = r.fork('bunch');
  const bunch = look.bunch
    ? { az: br.next() * Math.PI * 2, hands: br.int(3, 5), fingers: br.int(5, 7), spin: br.next() * Math.PI * 2, fl: br.range(0.18, 0.22), drop: br.range(0.85, 1.0) }
    : null;
  return { leaves, dead, bunch, cigar: { tilt: r.range(2, 9) * DEG, az: r.next() * Math.PI * 2, h: g.leafLength * r.range(0.42, 0.55) } };
}

/** One level of detail: { plant } (env.grass). lod = { sheaths, sides, rows, leafRows, cols, tears, dead, cigar, bunch, bud }. */
export function bananaMesh(seed, sk, g, lod, look) {
  const m = new Mesh();
  const H = g.height;
  const sway = (p) => clamp01(p[1] / H) ** 2 * 0.3;
  const stemCol = toLinear(look.stem);
  const sheathCol = toLinear(look.sheath);
  const blotCol = toLinear(look.blotch);
  const greens = look.leaves.map(toLinear);
  const young = toLinear(look.young);
  const rib = toLinear(look.rib);
  const deadCol = toLinear(look.dead);
  const fruit = toLinear(look.fruit);
  const budCol = toLinear(look.bud);
  const c = crown(seed, sk, g, look);

  // ------------------------------------------------------------ the pseudostem: overlapping sheaths
  const keep = sk.sheaths.slice(sk.sheaths.length - lod.sheaths);
  for (const [si, sh] of keep.entries()) {
    // A single sheath (the lightest level) stands for them all: the outer one's peel, a middle one's colour.
    const outer = lod.sheaths === 1 ? { ...sk.sheaths[0], dry: sk.sheaths[1].dry * 0.6 } : sh;
    const top = lod.sheaths === 1 ? sk.Hs : sh.top;
    const cover = lod.sheaths === 1 ? 2 * Math.PI : sh.cover;
    const cols = lod.sides;
    const rows = lod.rows;
    const ids = [];
    for (let k = 0; k <= rows; k++) {
      const v = k / rows;
      const row = [];
      for (let j = 0; j <= cols; j++) {
        const u = j / cols;
        const a = sh.start + cover * u;
        // The free top edge is ragged, and the sheath lips out a little where it opens into its leaf.
        const jag = k === rows ? (hash(j, sh.jag, 1) - 0.5) * 0.09 : 0;
        const y = -0.06 + (top + jag + 0.06) * v ** 0.92;
        const flare = 1 + (0.08 + outer.peel * 2.4) * clamp01((v - 0.7) / 0.3) ** 2;
        // The seam's edges stand off the sheath inside (peeling).
        const lip = 1 + outer.peel * (1 - Math.min(u, 1 - u) * 4 > 0 ? 1 - Math.min(u, 1 - u) * 4 : 0);
        const R = sk.radius(y) * (lod.sheaths === 1 ? 1.06 : sh.grow) * flare * lip;
        const ax = sk.axis(y);
        const dir = [Math.cos(a), 0, Math.sin(a)];
        const p = add(ax, mul(dir, R));
        // Colour: green, the outer sheaths dried brown from the top down; fine fibres along the stem, dark blotches.
        const dryHere = clamp01(outer.dry * (0.55 + 0.7 * v) + (v > 0.85 ? outer.dry * 0.4 : 0));
        let col = mix(stemCol, sheathCol, dryHere);
        const fibre = 0.88 + 0.22 * hash(j, si, 3);
        const blot = hash(Math.round(u * 7), Math.round(v * 5), outer.blot);
        if (blot > 0.72 && dryHere < 0.6) col = mix(col, blotCol, (blot - 0.72) * 2.2);
        const foot = y < 0.25 ? 0.72 + 1.1 * Math.max(0, y) : 1;
        col = scale3(col, fibre * foot * (0.9 + 0.15 * v));
        row.push(m.vertex(p, dir, [u, v], col, [sway(p), 0]));
      }
      ids.push(row);
    }
    for (let k = 0; k < rows; k++) for (let j = 0; j < cols; j++) m.quad(ids[k][j], ids[k + 1][j], ids[k + 1][j + 1], ids[k][j + 1]);
  }

  const top = sk.top;
  const swayTop = sway(top);

  // ------------------------------------------------------------ the rolled young leaf (the "cigar")
  if (lod.cigar) {
    const d = norm([Math.cos(c.cigar.az) * Math.sin(c.cigar.tilt), Math.cos(c.cigar.tilt), Math.sin(c.cigar.az) * Math.sin(c.cigar.tilt)]);
    const s0 = norm(cross(d, [1, 0, 0]));
    const sides = 4;
    const rings = [];
    for (let k = 0; k <= 3; k++) {
      const t = k / 3;
      const ctr = add(add(top, [0, -0.1, 0]), mul(d, c.cigar.h * t));
      const rad = 0.035 * (1 - 0.75 * t);
      const ring = [];
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        const dir = rotate(s0, d, a);
        const p = add(ctr, mul(dir, rad * (j === 0 ? 1.25 : 1)));
        ring.push(m.vertex(p, dir, [j / sides, t], scale3(young, 0.92 + 0.12 * t), [swayTop + 0.3 * t, 0.3 * t]));
      }
      rings.push(ring);
    }
    for (let k = 0; k < 3; k++) for (let j = 0; j < sides; j++) m.quad(rings[k][j], rings[k + 1][j], rings[k + 1][(j + 1) % sides], rings[k][(j + 1) % sides]);
  }

  // ------------------------------------------------------------ the leaves
  const F = lod.cols;
  const K = lod.leafRows;
  for (const lf of c.leaves) {
    const out = [Math.cos(lf.az), 0, Math.sin(lf.az)];
    const s0 = [-Math.sin(lf.az), 0, Math.cos(lf.az)];
    const stemR = sk.radius(lf.base);
    const root = add(sk.axis(lf.base), mul(out, stemR * 0.8));
    // The petiole: out and up, a short channel.
    let d = norm(add(mul(out, Math.cos(lf.elev)), [0, Math.sin(lf.elev), 0]));
    const petEnd = add(root, mul(d, lf.petiole));
    const baseCol = greens[lf.shade];
    const leafTone = lf.tone * (0.82 + 0.22 * (1 - lf.age));
    const green = mix(scale3(baseCol, leafTone), young, (1 - lf.age) ** 3 * 0.5);
    {
      const side = mul(s0, 0.042);
      const pts = [root, add(mix(root, petEnd, 0.5), [0, 0.01, 0]), petEnd];
      const ids = pts.map((p, k) => {
        const w = [swayTop + 0.05 * k, 0];
        const n = [0, 1, 0];
        const pc = mix(green, rib, 0.45);
        return [m.vertex(add(p, side), n, [0, 0], pc, w), m.vertex(add(p, [0, -0.03, 0]), n, [0.5, 0], scale3(pc, 0.8), w), m.vertex(sub(p, side), n, [1, 0], pc, w)];
      });
      for (let k = 0; k < 2; k++) {
        m.quad(ids[k][0], ids[k + 1][0], ids[k + 1][1], ids[k][1]);
        m.quad(ids[k][1], ids[k + 1][1], ids[k + 1][2], ids[k][2]);
      }
    }
    // The midrib: K + 1 points from the petiole's end, bending down more toward the tip.
    const mid = [petEnd];
    const along = [];
    let p = petEnd;
    for (let k = 0; k < K; k++) {
      const t = (k + 1) / K;
      along.push(d);
      d = norm(add(d, [0, (-lf.droop * 2.6 * t ** 1.2) / K, 0]));
      p = add(p, mul(d, lf.L / K));
      mid.push(p);
    }
    along.push(d);
    // Frame per row: side (across the blade, rolled a little along the leaf) and up (the blade's top face).
    const frame = mid.map((_, k) => {
      const t = k / K;
      const a = along[k];
      // Keep the side square to the midrib.
      let s = norm(sub(s0, mul(a, s0[0] * a[0] + s0[1] * a[1] + s0[2] * a[2])));
      s = rotate(s, a, lf.roll * t);
      const u = norm(cross(s, a));
      return { s, u: u[1] < 0 ? mul(u, -1) : u, a };
    });
    const halfAt = (t, h) => {
      const prof = Math.min(1, (t / 0.1) ** 0.5) * Math.min(1, ((1 - t) / 0.15) ** 0.6) * (1 - 0.1 * t);
      return (lf.W / 2) * prof * (1 + h * lf.asym);
    };
    // Base shape of a point (row k, column fraction f, half h) before tears, and its normal.
    const basePos = (k, f, h) => {
      const t = k / K;
      const { s, u } = frame[k];
      const half = halfAt(t, h);
      const drop = half * (lf.fold * f + lf.curl * f * f);
      const wave = f > 0.5 ? lf.wave * Math.sin(t * 19 + lf.wavePhase + h) * (f - 0.5) * 2 : 0;
      const ridge = f === 0 ? 0.012 : 0;
      return add(add(mid[k], mul(s, h * f * half)), mul(u, -drop + wave + ridge));
    };
    const normalAt = (k, f, h) => {
      const { s, u } = frame[k];
      const n = norm(add(u, mul(s, h * (lf.fold + 2 * lf.curl * f))));
      return n[1] < 0 ? mul(n, -1) : n;
    };
    const colourAt = (k, j, h, edgeRand) => {
      const t = k / K;
      const f = F[j];
      if (f === 0) return scale3(rib, 0.95 + 0.1 * t);
      // Paler by the midrib, a little darker toward the margin, the margin browning on older leaves.
      let col = scale3(green, (f < 0.1 ? 1.12 : 1) * (1 - 0.1 * f) * (0.94 + 0.12 * t));
      if (f < 0.1) col = mix(col, rib, 0.25);
      const burn = clamp01(lf.burn * (f > 0.6 ? (f - 0.6) * 2.5 : 0) * (0.5 + edgeRand) + (t > 0.9 ? lf.burn * 0.6 * (t - 0.9) * 10 * f : 0));
      return mix(col, deadCol, burn);
    };
    // Tears at this level: rounded to row boundaries, the deepest kept where two meet.
    for (const h of [-1, 1]) {
      const cuts = new Map();
      if (lod.tears)
        for (const tr of lf.tears.filter((x) => x.h === h)) {
          const k = Math.min(K - 1, Math.max(1, Math.round(tr.t * K)));
          const was = cuts.get(k);
          if (!was || tr.fc < was.fc) cuts.set(k, tr);
        }
      const bounds = [0, ...[...cuts.keys()].sort((a, b) => a - b), K];
      for (let si = 0; si + 1 < bounds.length; si++) {
        const k0 = bounds[si];
        const k1 = bounds[si + 1];
        const cutA = k0 > 0 ? cuts.get(k0) : null;
        const cutB = k1 < K ? cuts.get(k1) : null;
        // Columns past both ends' cuts hang free and droop a little more (a torn strip).
        const fFree = Math.max(cutA ? cutA.fc : 0, cutB ? cutB.fc : 0);
        const e = cutA ? cutA.e : lf.e0;
        const rowLen = lf.L / K;
        const ids = [];
        for (let k = k0; k <= k1; k++) {
          const row = [];
          const t = k / K;
          for (let j = 0; j < F.length; j++) {
            const f = F[j];
            let pos = basePos(k, f, h);
            const free = clamp01((f - fFree) / Math.max(0.05, 1 - fFree));
            pos = add(pos, mul(frame[k].u, -e * free ** 1.5));
            // The notch: the two sides of a cut stand apart at the margin, closing toward the tear's end.
            if (k === k0 && cutA && f > cutA.fc) pos = add(pos, mul(frame[k].a, rowLen * cutA.gap * ((f - cutA.fc) / (1 - cutA.fc))));
            if (k === k1 && cutB && f > cutB.fc) pos = add(pos, mul(frame[k].a, -rowLen * cutB.gap * ((f - cutB.fc) / (1 - cutB.fc))));
            // A ragged margin on older leaves.
            const er = hash(k, j * 13 + h, lf.az * 10);
            if (f === 1 && t > 0 && t < 1) pos = add(pos, mul(frame[k].s, -h * halfAt(t, h) * 0.07 * lf.age * er));
            const w = [swayTop + 0.6 * t ** 1.4 + 0.25 * free * t, 0.25 + 0.75 * t];
            row.push(m.vertex(pos, normalAt(k, f, h), [f, t], colourAt(k, j, h, er), w));
          }
          ids.push(row);
        }
        for (let k = 0; k < ids.length - 1; k++)
          for (let j = 0; j + 1 < F.length; j++) {
            // Wound so the front face looks up for either half.
            if (h > 0) m.quad(ids[k][j], ids[k + 1][j], ids[k + 1][j + 1], ids[k][j + 1]);
            else m.quad(ids[k][j], ids[k][j + 1], ids[k + 1][j + 1], ids[k + 1][j]);
          }
      }
    }
  }

  // ------------------------------------------------------------ dead leaves hanging against the stem
  for (const dl of c.dead.slice(0, lod.dead)) {
    const out = [Math.cos(dl.az), 0, Math.sin(dl.az)];
    const s = [-Math.sin(dl.az), 0, Math.cos(dl.az)];
    const R = sk.radius(dl.y);
    const root = add(sk.axis(dl.y), mul(out, R));
    const kink = add(root, add(mul(out, 0.16), [0, 0.06, 0]));
    const rows = Math.max(3, Math.round(lod.leafRows * 0.6));
    const ids = [];
    const col = scale3(deadCol, dl.tone);
    for (let k = 0; k <= rows; k++) {
      const t = k / rows;
      // Down from the kink, leaning out a little, shrivelled and crumpled.
      const dn = norm([out[0] * Math.sin(dl.lean), -Math.cos(dl.lean), out[2] * Math.sin(dl.lean)]);
      const ctr = add(kink, mul(dn, dl.L * t));
      const half = dl.W * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.15 + t))) * (0.75 + 0.5 * hash(k, 1, dl.crumple));
      const crumple = mul(out, (hash(k, 2, dl.crumple) - 0.5) * 0.08);
      const n = norm(add(out, [0, 0.2, 0]));
      const ccol = scale3(col, 0.8 + 0.35 * hash(k, 3, dl.crumple));
      const w = [sway(kink) + 0.12 * t, 0.15 * t];
      ids.push([m.vertex(add(add(ctr, mul(s, -half)), crumple), n, [0, t], ccol, w), m.vertex(add(ctr, mul(out, 0.02)), n, [0.5, t], scale3(ccol, 0.8), w), m.vertex(add(add(ctr, mul(s, half)), mul(crumple, -1)), n, [1, t], ccol, w)]);
    }
    // The bent petiole up to the kink.
    const pr = [root, kink].map((p) => m.vertex(p, [0, 1, 0], [0.5, 0], scale3(col, 0.85), [sway(p), 0]));
    const pl = m.vertex(add(root, mul(s, 0.03)), [0, 1, 0], [0, 0], scale3(col, 0.85), [sway(root), 0]);
    m.tri(pr[0], pl, pr[1]);
    for (let k = 0; k < rows; k++) {
      m.quad(ids[k][0], ids[k][1], ids[k + 1][1], ids[k + 1][0]);
      m.quad(ids[k][1], ids[k][2], ids[k + 1][2], ids[k + 1][1]);
    }
  }

  // ------------------------------------------------------------ the bunch and the flower bud
  if (c.bunch && lod.bunch) {
    const b = c.bunch;
    const out = [Math.cos(b.az), 0, Math.sin(b.az)];
    const base = add(top, [0, -0.08, 0]);
    // The stalk: out over the crown's edge, then hanging down.
    const elbow = add(base, add(mul(out, 0.34), [0, 0.02, 0]));
    const drop = b.drop;
    const stalk = [base, add(base, add(mul(out, 0.18), [0, 0.1, 0])), elbow, add(elbow, add(mul(out, 0.06), [0, -0.18, 0])), add(elbow, add(mul(out, 0.07), [0, -drop * 0.55, 0])), add(elbow, add(mul(out, 0.05), [0, -drop, 0]))];
    const sides = lod.bunch >= 2 ? 5 : 3;
    tube(m, stalk, (t) => 0.042 * (1 - 0.35 * t), sides, () => mix(stemCol, sheathCol, 0.3), (p) => [sway(p) + 0.15, 0]);
    // Hands of fingers along the hanging part, each finger curving up.
    const hangTop = stalk[3];
    const hangLen = drop * 0.5;
    for (let hi = 0; hi < b.hands; hi++) {
      const y = hangTop[1] - 0.04 - (hangLen * hi) / Math.max(1, b.hands - 1);
      const ctr = [hangTop[0] + out[0] * 0.01 * hi, y, hangTop[2] + out[2] * 0.01 * hi];
      const spread = (b.hands - hi) / b.hands;
      const nf = lod.bunch >= 2 ? b.fingers : Math.ceil(b.fingers / 2);
      for (let fi = 0; fi < nf; fi++) {
        const a = b.spin + hi * GOLDEN + ((fi / Math.max(1, nf - 1)) - 0.5) * 2.8;
        const radial = [Math.cos(a), 0, Math.sin(a)];
        const len = b.fl * (0.85 + 0.25 * spread) * (lod.bunch >= 2 ? 1 : 1.1);
        // Out from the stalk and curving up, packed side by side in the hand.
        const p0 = add(ctr, mul(radial, 0.035));
        const p1 = add(p0, add(mul(radial, len * 0.32), [0, len * 0.22, 0]));
        const p2 = add(p0, add(mul(radial, len * 0.46), [0, len * 0.86, 0]));
        const pts = lod.bunch >= 2 ? [p0, p1, p2] : [p0, p2];
        const r0 = lod.bunch >= 2 ? 0.034 : 0.04;
        tube(m, pts, (t) => r0 * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.7))), lod.bunch >= 2 ? 4 : 3, (t) => (t < 0.1 ? scale3(fruit, 0.8) : scale3(fruit, 0.95 + 0.1 * hash(hi, fi, 5))), (p) => [sway(p) + 0.15, 0.05], scale3(blotCol, 0.9));
      }
    }
    // The bud: a long purple teardrop at the stalk's end, two bracts lifting off it.
    const tipTop = stalk[stalk.length - 1];
    const budL = 0.32;
    const ring = lod.bud;
    const prof = (t) => 0.085 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.95)) ** 0.8 * (1 - 0.25 * t);
    const rings = [];
    const steps = Math.max(2, ring - 2);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const ctr = add(tipTop, [0, -budL * t, 0]);
      const rr = [];
      for (let j = 0; j < ring; j++) {
        const a = (j / ring) * Math.PI * 2;
        const dir = [Math.cos(a), 0.3 * (t - 0.5), Math.sin(a)];
        rr.push(m.vertex(add(ctr, mul([Math.cos(a), 0, Math.sin(a)], prof(t))), norm(dir), [j / ring, t], scale3(budCol, 0.8 + 0.35 * t), [sway(ctr) + 0.2, 0.05]));
      }
      rings.push(rr);
    }
    for (let k = 0; k < steps; k++) for (let j = 0; j < ring; j++) m.quad(rings[k][j], rings[k][(j + 1) % ring], rings[k + 1][(j + 1) % ring], rings[k + 1][j]);
    const tip = m.vertex(add(tipTop, [0, -budL - 0.03, 0]), [0, -1, 0], [0.5, 1], scale3(budCol, 1.1), [sway(tipTop) + 0.2, 0.05]);
    for (let j = 0; j < ring; j++) m.tri(rings[steps][j], rings[steps][(j + 1) % ring], tip);
    if (lod.bunch >= 2)
      for (const a of [b.az + 0.6, b.az + 2.9]) {
        // A bract curling up and away from the bud (its paler inside shows).
        const dir = [Math.cos(a), 0, Math.sin(a)];
        const s = [-Math.sin(a), 0, Math.cos(a)];
        const p0 = add(tipTop, add(mul(dir, 0.055), [0, -0.05, 0]));
        const p1 = add(p0, add(mul(dir, 0.07), [0, -0.09, 0]));
        const n = norm(add(dir, [0, -0.3, 0]));
        const inside = mix(budCol, [0.75, 0.3, 0.35], 0.45);
        const v = [m.vertex(add(p0, mul(s, -0.035)), n, [0, 0], budCol, [0.3, 0.1]), m.vertex(add(p0, mul(s, 0.035)), n, [1, 0], budCol, [0.3, 0.1]), m.vertex(add(p1, mul(s, 0.04)), n, [1, 1], inside, [0.35, 0.2]), m.vertex(add(p1, mul(s, -0.04)), n, [0, 1], inside, [0.35, 0.2])];
        m.quad(v[0], v[1], v[2], v[3]);
      }
  }
  return { plant: m };
}

/** A thin tube along `pts`: radius(t), `sides` around, colour(t), wind(p); closed at the far end with a point (in `tipCol` when given). */
function tube(m, pts, radius, sides, colour, wind, tipCol) {
  const rings = [];
  for (let k = 0; k < pts.length; k++) {
    const t = k / (pts.length - 1);
    const a = norm(sub(pts[Math.min(pts.length - 1, k + 1)], pts[Math.max(0, k - 1)]));
    const s0 = norm(cross(a, Math.abs(a[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const ring = [];
    for (let j = 0; j < sides; j++) {
      const dir = rotate(s0, a, (j / sides) * Math.PI * 2);
      ring.push(m.vertex(add(pts[k], mul(dir, radius(t))), dir, [j / sides, t], colour(t), wind(pts[k])));
    }
    rings.push(ring);
  }
  for (let k = 0; k + 1 < rings.length; k++) for (let j = 0; j < sides; j++) m.quad(rings[k][j], rings[k][(j + 1) % sides], rings[k + 1][(j + 1) % sides], rings[k + 1][j]);
  const last = pts[pts.length - 1];
  const dir = norm(sub(last, pts[pts.length - 2]));
  const tip = m.vertex(add(last, mul(dir, radius(1) * 0.8)), dir, [0.5, 1], tipCol ?? colour(1), wind(last));
  for (let j = 0; j < sides; j++) m.tri(rings[rings.length - 1][j], rings[rings.length - 1][(j + 1) % sides], tip);
}

/** Gameplay shapes (game space, scale 1): the pseudostem as one capsule that stops everything. */
export function bananaShapes(sk, g) {
  const a = sk.axis(0);
  const b = sk.axis(sk.Hs * 0.96);
  return [{ kind: 'capsule', a: [a[0], 0, a[2]], b, r: Math.max(g.minShapeRadius, sk.radius(sk.Hs * 0.4) * 1.05), blocks: 'all', surface: 'bark' }];
}
