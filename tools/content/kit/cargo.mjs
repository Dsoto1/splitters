// Cargo crates and road barriers (kit-prop kinds `plankcrate`, `cratestack`, `armycrate`, `ammocrates`,
// `castbarrier`, `waterbarrier`): the in-house pieces that play the Meshy crates and barriers (docs/PROP_QUALITY.md,
// "in-house rebuild"; owner, 2026-12-13: "start crates and barriers next"). Crisp geometry under the shared tiling
// detail pictures (wood, painted wood, concrete, plastic), vertex colours for paint, grain tone and wear:
//
// - plank crates: sheathing boards with seams inside a frame of battens on every face, an X or diagonal brace or
//   none, cross cleats on a long lid, skids, nail heads at the battens' ends, steel corner plates, stencils;
// - the army crate and the ammunition crates: painted plank chests between corner posts and rims, a lid line, latches,
//   handles (steel or rope), hinges, steel corner caps, stencils, the paint chipped to the wood at the edges;
// - the cast concrete barriers: one moulded profile drawn along the length, chamfered at the ends and along the top,
//   diagonal hazard stripes cut into the faces, lifting loops, rust running from them;
// - the water-filled plastic barrier: one moulded profile with ribs and reflective bands, interlocking lugs at the
//   ends, fill caps on top, forklift slots.
//
// Wear is tools/content/kit/wear.mjs: small soft patches at edges and corners, thin lines of edge wear. Every piece
// stands 1.35 mm inside its size (`IN`) so the wear laid on it (up to 2.75 mm off) stays within the 2 mm the size check allows; the
// collision is the size's box, or the boxes a generator gives (as the Meshy props it replaces had).
//
// Level 0 is the full piece; level 1 drops the wear, nails, stencils and board seams; level 2 is the outline. (Both
// types are far-look types: tools/content/kit/farLook.mjs bakes the lighter levels from level 0 where that is better.)

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { Mesh, bar, board, box, clamp01, cyl, groundShade, hex, mix3, quadN, scale3 } from './geom.mjs';
import { LIFT, TONES, edgeWear, face, faceQuad, scatter, stencil, stencilWidth } from './wear.mjs';

/** How far every piece stands inside its size (m): room for the wear laid on it. */
export const IN = 0.00135;
const PLATE = LIFT.edge;
const RIVET = LIFT.top;

const KEYS = ['x', 'y', 'z'];
const unitAxis = (k, s = 1) => {
  const v = [0, 0, 0];
  v[k] = s;
  return v;
};

/** Wood: a board's own tone, grime low down and a slow blotch, as a function of position. */
function woodFn(base, r, look, key) {
  const n = noise3(key);
  const tone = 1 + r.jitter(look.jitter ?? 0.1);
  const warm = r.jitter(0.035);
  const c = [base[0] * tone * (1 + warm), base[1] * tone, base[2] * tone * (1 - warm)];
  const grime = look.grime ?? 0.3;
  return (p) => {
    const g = groundShade(p[1], look.groundReach ?? 0.22, 1 - grime * 0.45);
    // Lengthwise streaks in the board and a slower blotch.
    // (Paint hides the grain: a fainter streak, a much fainter blotch.)
    const streak = 1 + (look.paint ? 0.025 : 0.06) * n(p[0] * 1.3, p[1] * 9, p[2] * 1.3);
    const blot = 1 - grime * (look.paint ? 0.07 : 0.22) * clamp01(n(p[0] * 2.2 + 5, p[1] * 2.2, p[2] * 2.2) * 0.5 + 0.5 - 0.3);
    return scale3(c, g * blot * streak);
  };
}

/** Patch kinds for a face of wood, plain or painted. */
function woodWear(look) {
  const bare = hex(look.bare ?? '#a88a62');
  const dirt = hex(look.dirt ?? '#3b342b');
  if (look.paint) return [
    { tone: TONES.chip(), colour: bare, weight: 3, scale: 0.55 },
    { tone: TONES.dirt(), colour: dirt, weight: 2 },
    { tone: TONES.scuff(), colour: scale3(hex(look.paint), 1.35), weight: 1, scale: 0.8 },
  ];
  return [
    { tone: TONES.dirt(), colour: dirt, weight: 3 },
    { tone: TONES.stain(), colour: dirt, weight: 2 },
    { tone: TONES.scuff(), colour: bare, weight: 1, scale: 0.7 },
  ];
}

/** A colour function that picks the rectangle a point lies in (u, v of a face) and asks its own. */
const lookup = (rects, toUV, fallback) => (p) => {
  const [u, v] = toUV(p);
  for (const q of rects) if (u >= q.u0 - 1e-6 && u <= q.u1 + 1e-6 && v >= q.v0 - 1e-6 && v <= q.v1 + 1e-6) return q.fn(p);
  return fallback(p);
};

// ---------------------------------------------------------------- the plank box (cargo crates, the stack's crates)

/**
 * A closed plank crate filling `lo`–`hi` (less IN). `o`: `batten`, `thick`, `plank`, `brace` ('x', 'diagonal',
 * 'none'), `skids` (m), `cleats` (cross battens on the top, how many), `corners` (steel plates), `stencils` [{ face:
 * 'front' | 'back' | 'left' | 'right' | 'top', text, h, at: 'panel' | 'batten' }], `look` (`wood`, `batten`, `paint`,
 * `paintBatten`, `steel`, `stencil`, `wear` 0–1, `edge` 0–1, `jitter`, `grime`), `seed`.
 */
export function plankBox(m, lo0, hi0, o, level) {
  const lo = [lo0[0] + IN, lo0[1], lo0[2] + IN];
  const hi = [hi0[0] - IN, hi0[1] - IN, hi0[2] - IN];
  const look = o.look;
  const r = rng(o.seed);
  const nz = noise3(o.seed + 17);
  const wood = hex(look.paint ?? look.wood);
  const batten = hex(look.paint ? (look.paintBatten ?? look.paint) : (look.batten ?? look.wood));
  const steel = hex(look.steel ?? '#3d3f40');
  const t = o.thick;
  const sk = o.skids ?? 0;
  const W = hi[0] - lo[0];
  const D = hi[2] - lo[2];
  if (level >= 2) {
    box(m, [lo[0], lo[1] + sk, lo[2]], hi, (p, n) => (n[1] > 0.5 ? scale3(batten, 0.95) : scale3(mix3(wood, batten, 0.4), groundShade(p[1] - lo[1], 0.3, 0.8))), ['ny']);
    if (sk > 0) box(m, [lo[0] + W * 0.08, lo[1], lo[2] + 0.02], [hi[0] - W * 0.08, lo[1] + sk, hi[2] - 0.02], scale3(batten, 0.55), ['ny', 'py']);
    return;
  }
  // Skids: two runners along the long axis.
  if (sk > 0) {
    const longX = W >= D;
    const sw = Math.min(o.batten * 1.1, (longX ? D : W) * 0.16);
    for (const s of [-1, 1]) {
      const col = woodFn(batten, r, { ...look, grime: (look.grime ?? 0.3) + 0.25 }, o.seed + 11 + s);
      if (longX) {
        const zc = s * (D / 2 - sw * 0.9) + (lo[2] + hi[2]) / 2;
        box(m, [lo[0], lo[1], zc - sw / 2], [hi[0], lo[1] + sk, zc + sw / 2], col, ['py', 'ny']);
      } else {
        const xc = s * (W / 2 - sw * 0.9) + (lo[0] + hi[0]) / 2;
        box(m, [xc - sw / 2, lo[1], lo[2]], [xc + sw / 2, lo[1] + sk, hi[2]], col, ['py', 'ny']);
      }
    }
  }
  const blo = [lo[0], lo[1] + sk, lo[2]];
  if (level === 1) {
    // The middle level: the body as its faces, each painted as its frame round its panel (flat), the cleats too.
    for (const [k, s] of [[2, 1], [2, -1], [0, 1], [0, -1], [1, 1]]) {
      const [ua, va] = k === 0 ? [2, 1] : k === 1 ? [0, 2] : [0, 1];
      const plane = s > 0 ? hi[k] : blo[k];
      const want = unitAxis(k, s);
      const P = (u, v) => {
        const p = [0, 0, 0];
        p[ua] = u;
        p[va] = v;
        p[k] = plane;
        return p;
      };
      const [u0, u1, v0, v1] = [blo[ua], hi[ua], blo[va], hi[va]];
      const bw = Math.min(o.batten, (u1 - u0) / 3, (v1 - v0) / 3);
      const fr = woodFn(batten, r, look, o.seed + 900 + k * 2 + s);
      const pn = woodFn(scale3(wood, 0.86), r, look, o.seed + 950 + k * 2 + s);
      const q = (a, b, c, d, col) => quadN(m, P(a, b), P(c, b), P(c, d), P(a, d), want, col);
      q(u0, v0, u1, v0 + bw, fr);
      q(u0, v1 - bw, u1, v1, fr);
      q(u0, v0 + bw, u0 + bw, v1 - bw, fr);
      q(u1 - bw, v0 + bw, u1, v1 - bw, fr);
      q(u0 + bw, v0 + bw, u1 - bw, v1 - bw, pn);
    }
    return;
  }
  const names = { '2,1': 'front', '2,-1': 'back', '0,1': 'right', '0,-1': 'left', '1,1': 'top' };
  for (const [k, s] of [[2, 1], [2, -1], [0, 1], [0, -1], [1, 1], [1, -1]]) {
    const [ua, va] = k === 0 ? [2, 1] : k === 1 ? [0, 2] : [0, 1];
    // z faces get the full width, x faces sit inside them, y faces inside both: no two boards share a seen plane.
    const inset = (axis) => ((k === 0 && axis === 2) || (k === 1 && axis !== 1) ? t : 0);
    const u0 = blo[ua] + inset(ua);
    const u1 = hi[ua] - inset(ua);
    const v0 = blo[va] + inset(va);
    const v1 = hi[va] - inset(va);
    const outer = s > 0 ? hi[k] : blo[k];
    const inner = outer - s * t;
    const want = unitAxis(k, s);
    const P = (u, v, n) => {
      const p = [0, 0, 0];
      p[ua] = u;
      p[va] = v;
      p[k] = n;
      return p;
    };
    const q2 = (a, b, c, d, col) => quadN(m, a, b, c, d, want, col);
    if (k === 1 && s < 0) {
      q2(P(u0, v0, outer), P(u1, v0, outer), P(u1, v1, outer), P(u0, v1, outer), scale3(batten, 0.4));
      continue;
    }
    const bw = Math.min(o.batten, (u1 - u0) / 3, (v1 - v0) / 3);
    // The frame: two battens along u (full length), two along v between them.
    const rects = [
      { u0, v0, u1, v1: v0 + bw },
      { u0, v0: v1 - bw, u1, v1 },
      { u0, v0: v0 + bw, u1: u0 + bw, v1: v1 - bw },
      { u0: u1 - bw, v0: v0 + bw, u1, v1: v1 - bw },
    ];
    // Cross cleats on a long top: battens across the short way.
    if (k === 1 && (o.cleats ?? 0) > 0) {
      const n = o.cleats;
      for (let i = 1; i <= n; i++) {
        const c = u0 + ((u1 - u0) * i) / (n + 1);
        rects.push({ u0: c - bw / 2, v0: v0 + bw, u1: c + bw / 2, v1: v1 - bw });
      }
    }
    for (const q of rects) {
      q.fn = woodFn(batten, r, look, o.seed + 101 + m.vertexCount);
      const bl = P(q.u0, q.v0, Math.min(inner, outer));
      const bh = P(q.u1, q.v1, Math.max(inner, outer));
      box(m, bl, bh, q.fn, [`${s > 0 ? 'n' : 'p'}${KEYS[k]}`]);
    }
    // Sheathing: boards across the longer in-plane axis (the sides' boards lie level), seams between them.
    const iu0 = u0 + bw;
    const iu1 = u1 - bw;
    const iv0 = v0 + bw;
    const iv1 = v1 - bw;
    const alongU = k === 1 ? (W >= D ? ua === 0 : ua === 2) : true;
    const span = alongU ? iv1 - iv0 : iu1 - iu0;
    const n = level >= 1 ? 1 : Math.max(1, Math.round(span / (o.plank * (1 + r.jitter(0.12)))));
    const sw = level >= 1 ? 0 : Math.min(0.007, span / n / 8);
    const cuts = [0];
    for (let i = 1; i < n; i++) cuts.push((i + r.jitter(0.16)) / n);
    cuts.push(1);
    const boards = [];
    for (let i = 0; i < n; i++) {
      const a = cuts[i] + (i ? sw / span / 2 : 0);
      const c = cuts[i + 1] - (i < n - 1 ? sw / span / 2 : 0);
      const fn = woodFn(wood, r, look, o.seed + 7 * i + 31 * k + s);
      const q = alongU ? { u0: iu0, u1: iu1, v0: iv0 + a * span, v1: iv0 + c * span, fn } : { u0: iu0 + a * span, u1: iu0 + c * span, v0: iv0, v1: iv1, fn };
      boards.push(q);
      q2(P(q.u0, q.v0, inner), P(q.u1, q.v0, inner), P(q.u1, q.v1, inner), P(q.u0, q.v1, inner), fn);
      if (i < n - 1 && sw > 0) {
        const seam = scale3(wood, 0.28);
        const m0 = cuts[i + 1] - sw / span / 2;
        const m1 = cuts[i + 1] + sw / span / 2;
        if (alongU) q2(P(iu0, iv0 + m0 * span, inner), P(iu1, iv0 + m0 * span, inner), P(iu1, iv0 + m1 * span, inner), P(iu0, iv0 + m1 * span, inner), seam);
        else q2(P(iu0 + m0 * span, iv0, inner), P(iu0 + m1 * span, iv0, inner), P(iu0 + m1 * span, iv1, inner), P(iu0 + m0 * span, iv1, inner), seam);
      }
    }
    // Braces on the sides.
    const brace = k === 1 ? 'none' : (o.brace ?? 'none');
    if (brace !== 'none') {
      const dirs = brace === 'x' ? [1, -1] : [((o.seed + k + (s > 0 ? 1 : 0)) % 2) ? 1 : -1];
      dirs.forEach((dir, j) => {
        const a = P(iu0, dir > 0 ? iv0 : iv1, inner);
        const c = P(iu1, dir > 0 ? iv1 : iv0, inner);
        const L = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
        const side = [0, 0, 0];
        side[ua] = -(c[va] - a[va]) / L;
        side[va] = (c[ua] - a[ua]) / L;
        const lift = j * 0.003;
        const a2 = [...a];
        const c2 = [...c];
        a2[k] += s * lift;
        c2[k] += s * lift;
        board(m, a2, c2, side, want, bw * 0.9, t * 0.8, woodFn(batten, r, look, o.seed + 503 + j + 13 * k), { ends: false });
      });
    }
    // Faces to weather: the frame's outer plane (whole face, for the edge lines), each batten, the panel.
    const toUV = (p) => [p[ua], p[va]];
    const frameF = face(P(u0, v0, outer), unitAxis(ua), unitAxis(va), want, u1 - u0, v1 - v0, lookup(rects, toUV, rects[0].fn));
    if (level === 0) {
      // Steel corner plates: one on each face at each corner of the frame.
      if (o.corners) {
        const cs = Math.min(bw * 1.15, 0.11);
        for (const [cu, cv] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
          if (k !== 1 && cv === 0 && sk > 0) continue;
          const a = cu ? u1 - u0 - cs : 0;
          const b = cv ? v1 - v0 - cs : 0;
          faceQuad(m, frameF, a, b, a + cs, b + cs, PLATE, (p) => scale3(steel, 0.9 + 0.2 * (nz(p[0] * 14, p[1] * 14, p[2] * 14) * 0.5 + 0.5)));
          // Two nail heads (rivets) on the plate.
          for (const f of [0.3, 0.7]) {
            const nu = a + cs * (cu ? f : 1 - f);
            const nv = b + cs * (cv ? 1 - f : f);
            faceQuad(m, frameF, nu - 0.006, nv - 0.006, nu + 0.006, nv + 0.006, RIVET, scale3(steel, 0.55));
          }
        }
      }
      // Nail heads: two at each end of every batten along u, one near each end of those along v.
      const nail = scale3(hex(look.nail ?? '#4a4642'), 1);
      const nails = [];
      for (const q of rects.slice(0, 2)) for (const e of [q.u0 + bw * 0.5, q.u1 - bw * 0.5]) for (const f of [0.3, 0.7]) nails.push([e, q.v0 + (q.v1 - q.v0) * f]);
      for (const q of rects.slice(2)) for (const f of [0.18, 0.82]) nails.push([(q.u0 + q.u1) / 2, q.v0 + (q.v1 - q.v0) * f]);
      const cs = o.corners ? Math.min(bw * 1.15, 0.11) : 0;
      for (const [nu, nv] of o.nails === false ? [] : nails) {
        const fu = nu - u0;
        const fv = nv - v0;
        // Not under a corner plate.
        if (cs && (fu < cs + 0.01 || fu > u1 - u0 - cs - 0.01) && (fv < cs + 0.01 || fv > v1 - v0 - cs - 0.01)) continue;
        faceQuad(m, frameF, fu - 0.0055, fv - 0.0055, fu + 0.0055, fv + 0.0055, LIFT.stencil, (p) => mix3(nail, hex('#6b3d22'), clamp01(nz(p[0] * 40, p[1] * 40, p[2] * 40) * 0.6 + 0.2)));
      }
      // Wear on each batten and the panel; edge lines along the face's top and side edges.
      const wear = (look.wear ?? 0.5) * (o.wearScale ?? 1);
      const kinds = woodWear(look);
      for (const q of rects) {
        const F = face(P(q.u0, q.v0, outer), unitAxis(ua), unitAxis(va), want, q.u1 - q.u0, q.v1 - q.v0, q.fn);
        const area = F.lu * F.lv;
        scatter(m, F, Math.round(wear * area * 40 * (0.7 + r.next() * 0.6)), kinds, r, nz, { edgeBias: 0.85, scale: 0.75 });
      }
      const panel = face(P(iu0, iv0, inner), unitAxis(ua), unitAxis(va), want, iu1 - iu0, iv1 - iv0, lookup(boards, toUV, boards[0].fn));
      scatter(m, panel, Math.round(wear * panel.lu * panel.lv * 9), kinds, r, nz, { edgeBias: 0.8, weights: k === 1 ? [1, 1, 1, 1] : [3, 1, 0.4, 1] });
      const edgeCol = hex(look.paint ? (look.bare ?? '#a88a62') : (look.edgeWood ?? '#c8a77a'));
      const amount = (look.edge ?? 0.5) * (o.edgeScale ?? 1);
      // The top edge (v = lv on the sides; all four on the top) and the two upright edges.
      const edges = k === 1 ? [0, 1, 2, 3] : [1, 2, 3];
      for (const e of edges) {
        // Clear of the corner plates.
        const len = e % 2 ? frameF.lv : frameF.lu;
        const keep = cs ? (cs + 0.004) / len : 0;
        edgeWear(m, frameF, e, 0.009, edgeCol, amount, nz, k * 13 + s * 5 + e, { from: keep, to: 1 - keep });
      }
      // Stencils.
      for (const st of o.stencils ?? []) {
        if (st.face !== names[`${k},${s}`]) continue;
        const target = st.at === 'batten' ? face(P(rects[1].u0, rects[1].v0, outer), unitAxis(ua), unitAxis(va), want, rects[1].u1 - rects[1].u0, rects[1].v1 - rects[1].v0, rects[1].fn) : panel;
        const h = st.h;
        const w = stencilWidth(st.text, h);
        const su = (target.lu - w) / 2 + (st.du ?? 0);
        const sv = st.at === 'batten' ? (target.lv - h) / 2 : target.lv * (st.v ?? 0.5) - h / 2;
        // On a face we see from outside with u running to the viewer's left, the letters run the other way.
        const flipped = (s > 0) !== (k === 0);
        const F2 = flipped ? face(onFaceAt(target, target.lu, 0), scale3(target.U, -1), target.V, target.N, target.lu, target.lv, target.under) : target;
        stencil(m, F2, st.text, su, sv, h, hex(look.stencil ?? '#1f1d1a'), look.stencilWear ?? 0.25, nz, st.text.length * 3.7 + k);
      }
    }
  }
}

const onFaceAt = (F, u, v) => [F.o[0] + F.U[0] * u + F.V[0] * v, F.o[1] + F.U[1] * u + F.V[1] * v, F.o[2] + F.U[2] * u + F.V[2] * v];

/** The plank crate kind: one plank box filling the size. */
export function plankCrateMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  plankBox(m, [-w / 2, 0, -d / 2], [w / 2, h, d / 2], { ...g, look, seed }, level);
  return m;
}

/**
 * A stack of plank crates (`g.crates`: [{ lo, hi, brace, plank, batten, tone, stencil }] in metres, the family's
 * collision boxes the same), each a little different in tone.
 */
export function crateStackMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const r = rng(seed);
  g.crates.forEach((c, i) => {
    const k = 1 + (c.tone ?? 0) + r.jitter(0.06);
    const tone = (h) => {
      const v = hex(h);
      const s = (x) => Math.round(255 * Math.min(1, (x * k) ** (1 / 2.2)));
      return `#${[s(v[0]), s(v[1]), s(v[2])].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
    };
    const cl = { ...look, wood: tone(look.wood), batten: tone(look.batten ?? look.wood), ...(look.paint && c.painted !== false ? {} : { paint: undefined, paintBatten: undefined }) };
    plankBox(m, c.lo, c.hi, { batten: c.batten ?? g.batten, thick: c.thick ?? g.thick, plank: c.plank ?? g.plank, brace: c.brace ?? 'none', corners: c.corners ?? g.corners, cleats: c.cleats, stencils: c.stencils, wearScale: g.wearScale, edgeScale: g.edgeScale, nails: g.nails, look: cl, seed: seed * 7 + i * 101 }, level);
  });
  if (level === 0) m.boxes = g.crates.map((c) => [...c.lo, ...c.hi]);
  return m;
}

// ---------------------------------------------------------------- painted chests (the army crate, the ammo crates)

/**
 * A painted plank chest filling `lo`–`hi` (less IN): corner posts and rims (`post` across, `rim` high) stand proud of
 * the plank panels by `recess`; a lid line at `lid` of the height; on the front (+z) `latches`, on the back hinges,
 * on the ends (±x) `handles` ('steel' or 'rope'); steel caps on the corners; stencils. `look`: `paint`, `post`
 * (natural wood posts if set), `steel`, `rope`, `bare`, `stencil`, `wear`, `edge`, `grime`, `jitter`.
 */
export function chestBox(m, lo0, hi0, o, level) {
  const lo = [lo0[0] + IN, lo0[1], lo0[2] + IN];
  const hi = [hi0[0] - IN, hi0[1] - IN, hi0[2] - IN];
  const look = o.look;
  const r = rng(o.seed);
  const nz = noise3(o.seed + 29);
  const paint = hex(look.paint);
  const postC = hex(look.post ?? look.paint);
  const steel = hex(look.steel ?? '#36383a');
  const W = hi[0] - lo[0];
  const H = hi[1] - lo[1];
  const D = hi[2] - lo[2];
  const pc = Math.min(o.post, W / 5, D / 5);
  const rim = Math.min(o.rim, H / 6);
  const rc = o.recess;
  const lidY = lo[1] + H * o.lid;
  const paintLook = { ...look, wood: look.paint };
  if (level >= 2) {
    box(m, lo, hi, (p, n) => (n[1] > 0.5 ? scale3(paint, 0.95) : scale3(mix3(paint, postC, 0.25), groundShade(p[1] - lo[1], 0.3, 0.8))), ['ny']);
    return;
  }
  const postFn = (key) => woodFn(postC, r, look.post ? { ...look, wood: look.post } : paintLook, key);
  // Corner posts, full height; rims (top and bottom) between them on every side; the top's rim round the lid.
  const posts = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const fn = postFn(o.seed + 40 + sx * 3 + sz);
    const a = [sx > 0 ? hi[0] - pc : lo[0], lo[1], sz > 0 ? hi[2] - pc : lo[2]];
    const b = [sx > 0 ? hi[0] : lo[0] + pc, hi[1], sz > 0 ? hi[2] : lo[2] + pc];
    box(m, a, b, fn, ['ny']);
    posts.push({ a, b, fn, sx, sz });
  }
  const rims = [];
  for (const [y0, y1] of [[lo[1], lo[1] + rim], [hi[1] - rim, hi[1]]]) {
    for (const sz of [-1, 1]) {
      const fn = woodFn(paint, r, paintLook, o.seed + 60 + y0 * 10 + sz);
      const a = [lo[0] + pc, y0, sz > 0 ? hi[2] - rc : lo[2]];
      const b = [hi[0] - pc, y1, sz > 0 ? hi[2] : lo[2] + rc];
      box(m, a, b, fn, ['nx', 'px', ...(y0 === lo[1] ? ['ny'] : [])]);
      rims.push({ a, b, fn, k: 2, s: sz });
    }
    for (const sx of [-1, 1]) {
      const fn = woodFn(paint, r, paintLook, o.seed + 70 + y0 * 10 + sx);
      const a = [sx > 0 ? hi[0] - rc : lo[0], y0, lo[2] + pc];
      const b = [sx > 0 ? hi[0] : lo[0] + rc, y1, hi[2] - pc];
      box(m, a, b, fn, ['nz', 'pz', ...(y0 === lo[1] ? ['ny'] : [])]);
      rims.push({ a, b, fn, k: 0, s: sx });
    }
  }
  // Panels: planks lying level between the posts and rims, `rc` in; the top: planks between the rims, a step down.
  const panels = [];
  const plank = o.plank;
  const side = (k, s) => {
    const [ua, va] = k === 0 ? [2, 1] : [0, 1];
    const plane = (s > 0 ? hi[k] : lo[k]) - s * rc;
    const u0 = (k === 0 ? lo[2] : lo[0]) + pc;
    const u1 = (k === 0 ? hi[2] : hi[0]) - pc;
    const v0 = lo[1] + rim;
    const v1 = hi[1] - rim;
    const want = unitAxis(k, s);
    const P = (u, v) => {
      const p = [0, 0, 0];
      p[ua] = u;
      p[va] = v;
      p[k] = plane;
      return p;
    };
    const n = level >= 1 ? 1 : Math.max(2, Math.round((v1 - v0) / plank));
    const boards = [];
    const gap = level >= 1 ? 0 : 0.006;
    for (let i = 0; i < n; i++) {
      let a = v0 + ((v1 - v0) * i) / n;
      let b = v0 + ((v1 - v0) * (i + 1)) / n;
      // The lid line falls on a seam: the board under it ends there.
      const fn = woodFn(paint, r, paintLook, o.seed + 200 + 17 * i + 5 * k + s);
      const q = { u0, u1, v0: a + (i ? gap / 2 : 0), v1: b - (i < n - 1 ? gap / 2 : 0), fn };
      boards.push(q);
      quadN(m, P(u0, q.v0), P(u1, q.v0), P(u1, q.v1), P(u0, q.v1), want, fn);
      if (i < n - 1 && gap) quadN(m, P(u0, q.v1), P(u1, q.v1), P(u1, q.v1 + gap), P(u0, q.v1 + gap), want, scale3(paint, 0.3));
      void a;
      void b;
    }
    // The sides of the posts and rims round the panel's recess.
    const rimIn = scale3(paint, 0.62);
    const recessSide = (a, b, dir) => {
      const ao = [...a];
      const bo = [...b];
      ao[k] += s * rc;
      bo[k] += s * rc;
      quadN(m, a, b, bo, ao, dir, rimIn);
    };
    recessSide(P(u0, v0), P(u1, v0), unitAxis(1, 1));
    recessSide(P(u0, v1), P(u1, v1), unitAxis(1, -1));
    recessSide(P(u0, v0), P(u0, v1), unitAxis(ua, 1));
    recessSide(P(u1, v0), P(u1, v1), unitAxis(ua, -1));
    const F = face(P(u0, v0), unitAxis(ua), unitAxis(va), want, u1 - u0, v1 - v0, lookup(boards, (p) => [p[ua], p[va]], boards[0].fn));
    panels.push({ k, s, F, P, u0, u1, v0, v1, plane, ua });
  };
  for (const [k, s] of [[2, 1], [2, -1], [0, 1], [0, -1]]) side(k, s);
  // The top: planks along the long axis between the rims, flush with the rims' top less a step.
  {
    const y = hi[1] - 0.004;
    const x0 = lo[0] + rc;
    const x1 = hi[0] - rc;
    const z0 = lo[2] + rc;
    const z1 = hi[2] - rc;
    const n = level >= 1 ? 1 : Math.max(2, Math.round((z1 - z0) / plank));
    const boards = [];
    for (let i = 0; i < n; i++) {
      const a = z0 + ((z1 - z0) * i) / n + (i && level === 0 ? 0.003 : 0);
      const b = z0 + ((z1 - z0) * (i + 1)) / n - (i < n - 1 && level === 0 ? 0.003 : 0);
      const fn = woodFn(paint, r, paintLook, o.seed + 300 + i);
      boards.push({ u0: x0, u1: x1, v0: a, v1: b, fn });
      quadN(m, [x0, y, a], [x1, y, a], [x1, y, b], [x0, y, b], [0, 1, 0], fn);
      if (i < n - 1 && level === 0) quadN(m, [x0, y, b], [x1, y, b], [x1, y, b + 0.006], [x0, y, b + 0.006], [0, 1, 0], scale3(paint, 0.25));
    }
    // The step from the rims' top down to the lid planks.
    const st = scale3(paint, 0.7);
    quadN(m, [x0, y, z0], [x1, y, z0], [x1, hi[1], z0], [x0, hi[1], z0], [0, 0, 1], st);
    quadN(m, [x0, y, z1], [x1, y, z1], [x1, hi[1], z1], [x0, hi[1], z1], [0, 0, -1], st);
    quadN(m, [x0, y, z0], [x0, y, z1], [x0, hi[1], z1], [x0, hi[1], z0], [1, 0, 0], st);
    quadN(m, [x1, y, z0], [x1, y, z1], [x1, hi[1], z1], [x1, hi[1], z0], [-1, 0, 0], st);
    panels.push({ k: 1, s: 1, F: face([x0, y, z0], [1, 0, 0], [0, 0, 1], [0, 1, 0], x1 - x0, z1 - z0, lookup(boards, (p) => [p[0], p[2]], boards[0].fn)) });
  }
  // The lid line: a dark groove round the four sides (on the panels, posts' faces and rims are above or below it).
  const groove = scale3(paint, 0.18);
  for (const pn of panels.filter((p) => p.k !== 1)) {
    const v = lidY - pn.v0;
    if (v > 0.01 && v < pn.F.lv - 0.01) faceQuad(m, pn.F, 0, v - 0.0035, pn.F.lu, v + 0.0035, RIVET, groove);
  }
  for (const p of posts) {
    for (const [k, s] of [[0, p.sx], [2, p.sz]]) {
      const out = s > 0 ? p.b[k] : p.a[k];
      const ua = k === 0 ? 2 : 0;
      const F = face([k === 0 ? out : p.a[0], lo[1], k === 2 ? out : p.a[2]], unitAxis(ua), [0, 1, 0], unitAxis(k, s), pc, H, p.fn);
      faceQuad(m, F, 0, lidY - lo[1] - 0.0035, pc, lidY - lo[1] + 0.0035, RIVET, groove);
    }
  }
  if (level >= 1) {
    if (o.boxesOut) o.boxesOut.push([...lo0, ...hi0]);
    return;
  }
  // Hardware.
  const steelFn = (p) => scale3(mix3(steel, hex('#5e3a24'), clamp01(nz(p[0] * 30, p[1] * 30, p[2] * 30) * 0.7 - 0.1)), 0.85 + 0.25 * (nz(p[0] * 9, p[1] * 9, p[2] * 9) * 0.5 + 0.5));
  const front = panels.find((p) => p.k === 2 && p.s > 0);
  const back = panels.find((p) => p.k === 2 && p.s < 0);
  const ends = panels.filter((p) => p.k === 0);
  const plateBox = (pn, u, v, w, h, t, col) => {
    // A box standing on the panel at (u, v) of its face, `t` off it.
    const a = pn.P(pn.u0 + u - w / 2, pn.v0 + v - h / 2);
    const b = pn.P(pn.u0 + u + w / 2, pn.v0 + v + h / 2);
    const k = pn.k;
    const lo2 = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])];
    const hi2 = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2])];
    if (pn.s > 0) hi2[k] += t;
    else lo2[k] -= t;
    box(m, lo2, hi2, col, [`${pn.s > 0 ? 'n' : 'p'}${KEYS[k]}`]);
  };
  const lv = lidY - front.v0;
  // Latches: a hasp plate on the lid, a catch plate below with its lever, on the front.
  for (const f of o.latches ?? []) {
    const u = front.F.lu * f;
    plateBox(front, u, lv + 0.045, 0.06, 0.075, 0.004, steelFn);
    plateBox(front, u, lv - 0.04, 0.07, 0.06, 0.004, steelFn);
    plateBox(front, u, lv - 0.012, 0.022, 0.07, Math.min(rc - 0.002, 0.014), scale3(steel, 0.8));
  }
  // Hinges on the back, across the lid line.
  for (const f of [0.22, 0.78]) plateBox(back, back.F.lu * f, lidY - back.v0, 0.09, 0.1, 0.004, steelFn);
  // Handles on the ends.
  for (const pn of ends) {
    const u = pn.F.lu / 2;
    const v = Math.min(pn.F.lv * 0.62, lidY - pn.v0 - 0.06);
    if (o.handles === 'rope') {
      // Two cleats with a rope loop hanging between them.
      const ropeC = hex(look.rope ?? '#a89470');
      for (const du of [-0.09, 0.09]) plateBox(pn, u + du, v, 0.05, 0.08, Math.min(rc - 0.002, 0.022), postFn(o.seed + 900 + du * 100));
      const k = pn.k;
      const off = pn.s * Math.min(rc - 0.003, 0.016);
      const at = (du, dv) => {
        const p = pn.P(pn.u0 + u + du, pn.v0 + v + dv);
        p[k] += off;
        return p;
      };
      const pts = [at(-0.09, 0.0), at(-0.07, -0.07), at(0, -0.095), at(0.07, -0.07), at(0.09, 0.0)];
      for (let i = 0; i < pts.length - 1; i++) bar(m, pts[i], pts[i + 1], 0.018, (p) => scale3(ropeC, 0.85 + 0.3 * (nz(p[0] * 60, p[1] * 60, p[2] * 60) * 0.5 + 0.5)), { up: unitAxis(k) });
    } else {
      for (const du of [-0.085, 0.085]) plateBox(pn, u + du, v, 0.035, 0.06, 0.004, steelFn);
      const k = pn.k;
      const out = pn.s * Math.min(rc - 0.0105, 0.02);
      const at = (du, dv, o2) => {
        const p = pn.P(pn.u0 + u + du, pn.v0 + v + dv);
        p[k] += o2;
        return p;
      };
      const pts = [at(-0.085, 0, pn.s * 0.004), at(-0.085, 0, out), at(0.085, 0, out), at(0.085, 0, pn.s * 0.004)];
      for (let i = 0; i < 3; i++) bar(m, pts[i], pts[i + 1], 0.014, scale3(steel, 0.75), { up: [0, 1, 0] });
    }
  }
  // Steel caps on the eight corners: a plate on each of the three faces there.
  const cap = Math.min(pc * 1.6, 0.1);
  for (const p of o.caps === false ? [] : posts) {
    for (const yEnd of [0, 1]) {
      const y0 = yEnd ? hi[1] - cap : lo[1];
      for (const [k, s] of [[0, p.sx], [2, p.sz]]) {
        const out = s > 0 ? hi[k] : lo[k];
        const along = k === 0 ? 2 : 0;
        const sa = k === 0 ? p.sz : p.sx;
        const e = sa > 0 ? hi[along] : lo[along];
        const F = face([k === 0 ? out : Math.min(e, e - sa * cap), y0, k === 2 ? out : Math.min(e, e - sa * cap)], unitAxis(along), [0, 1, 0], unitAxis(k, s), cap, cap, p.fn);
        faceQuad(m, F, 0, 0, cap, cap, PLATE, steelFn);
        faceQuad(m, F, cap * 0.5 - 0.006, yEnd ? cap * 0.35 - 0.006 : cap * 0.65 - 0.006, cap * 0.5 + 0.006, yEnd ? cap * 0.35 + 0.006 : cap * 0.65 + 0.006, RIVET, scale3(steel, 0.5));
      }
      if (yEnd) {
        const x0 = p.sx > 0 ? hi[0] - cap : lo[0];
        const z0 = p.sz > 0 ? hi[2] - cap : lo[2];
        const F = face([x0, hi[1], z0], [1, 0, 0], [0, 0, 1], [0, 1, 0], cap, cap, p.fn);
        faceQuad(m, F, 0, 0, cap, cap, PLATE, steelFn);
      }
    }
  }
  // Stencils.
  for (const st of o.stencils ?? []) {
    const pn = st.face === 'front' ? front : st.face === 'back' ? back : st.face === 'top' ? panels.find((p) => p.k === 1) : ends.find((p) => (st.face === 'right' ? p.s > 0 : p.s < 0));
    const F = pn.F;
    const flipped = pn.k === 1 ? false : (pn.s > 0) !== (pn.k === 0);
    const F2 = flipped ? face(onFaceAt(F, F.lu, 0), scale3(F.U, -1), F.V, F.N, F.lu, F.lv, F.under) : F;
    const w = stencilWidth(st.text, st.h);
    stencil(m, F2, st.text, (F.lu - w) / 2 + (st.du ?? 0), F.lv * st.v - st.h / 2, st.h, hex(look.stencil ?? '#e8e2cc'), look.stencilWear ?? 0.3, nz, st.text.length * 5.1 + pn.k);
  }
  // Wear: chipped paint and dirt on the panels, the posts and rims; edge lines down the posts and round the top.
  const wear = (look.wear ?? 0.5) * (o.wearScale ?? 1);
  const kinds = woodWear({ ...look, paint: look.paint });
  const postKinds = look.post ? woodWear({ ...look, paint: undefined }) : kinds;
  for (const pn of panels) scatter(m, pn.F, Math.round(wear * pn.F.lu * pn.F.lv * 10), kinds, r, nz, { edgeBias: 0.85, weights: pn.k === 1 ? [1, 1, 1, 1] : [3, 1, 0.5, 1], scale: 0.8 });
  const bare = hex(look.post && !look.postPainted ? (look.edgeWood ?? '#cdb08a') : (look.bare ?? '#a88a62'));
  for (const p of posts) {
    for (const [k, s] of [[0, p.sx], [2, p.sz]]) {
      const out = s > 0 ? p.b[k] : p.a[k];
      const along = k === 0 ? 2 : 0;
      const F = face([k === 0 ? out : p.a[0], lo[1], k === 2 ? out : p.a[2]], unitAxis(along), [0, 1, 0], unitAxis(k, s), pc, H, p.fn);
      scatter(m, F, Math.round(wear * 2.5 + r.next() * 1.5), postKinds, r, nz, { edgeBias: 0.9, scale: 0.45 });
      // The outer corner of the post: which edge of this face is the chest's corner.
      const cornerEdge = (along === 2 ? p.sz : p.sx) > 0 ? 1 : 3;
      edgeWear(m, F, cornerEdge, 0.008, bare, look.edge ?? 0.5, nz, p.sx * 3 + p.sz * 7 + k, { from: (cap + 0.004) / H, to: 1 - (cap + 0.004) / H });
    }
  }
  for (const q of rims) {
    const k = q.k;
    const out = q.s > 0 ? q.b[k] : q.a[k];
    const along = k === 0 ? 2 : 0;
    const F = face([k === 0 ? out : q.a[0], q.a[1], k === 2 ? out : q.a[2]], unitAxis(along), [0, 1, 0], unitAxis(k, q.s), q.b[along] - q.a[along], q.b[1] - q.a[1], q.fn);
    scatter(m, F, Math.round(wear * F.lu * 3 + 0.5), kinds, r, nz, { edgeBias: 0.9, scale: 0.5 });
    if (q.a[1] > lo[1]) edgeWear(m, F, 2, 0.007, bare, look.edge ?? 0.5, nz, q.a[1] * 31 + k + q.s);
  }
}

/** The army crate kind: one painted chest filling the size. */
export function armyCrateMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  chestBox(m, [-w / 2, 0, -d / 2], [w / 2, h, d / 2], { ...g, look, seed }, level);
  return m;
}

/**
 * Ammunition crates: painted chests stacked (`g.chests`: [{ lo, hi, handles, latches, stencils, lid }]), the family's
 * collision their boxes.
 */
export function ammoCratesMesh(seed, size, g, look, level) {
  const m = new Mesh();
  g.chests.forEach((c, i) => chestBox(m, c.lo, c.hi, { post: g.post, rim: g.rim, recess: g.recess, plank: g.plank, lid: c.lid ?? g.lid, handles: c.handles ?? g.handles, latches: c.latches, caps: c.caps, stencils: c.stencils, wearScale: g.wearScale, look, seed: seed * 5 + i * 37 }, level));
  if (level === 0) m.boxes = g.chests.map((c) => [...c.lo, ...c.hi]);
  return m;
}

// ---------------------------------------------------------------- cast and moulded barriers

/** Clip a convex polygon [[x, t], …] to the half-plane a·x + b·t ≥ c. */
function clipHalf(poly, a, b, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const fp = a * p[0] + b * p[1] - c;
    const fq = a * q[0] + b * q[1] - c;
    if (fp >= 0) out.push(p);
    if ((fp >= 0) !== (fq >= 0)) {
      const s = fp / (fp - fq);
      out.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]);
    }
  }
  return out;
}

/** A profile's points offset inward by `c` (the bottom row stays on the ground), for an end's chamfer. */
function insetProfile(prof, c) {
  const n = prof.length;
  return prof.map(([z, y], i) => {
    if (i === 0) return [z - c, y];
    const [z0, y0] = prof[i - 1];
    const [z1, y1] = i < n - 1 ? prof[i + 1] : [-z, y];
    // Inward normals of the two segments meeting here (the profile runs up the +z side, then the top to the axis).
    const n0 = norm2([-(y - y0), z - z0]);
    const n1 = norm2([-(y1 - y), z1 - z]);
    const b = norm2([n0[0] + n1[0], n0[1] + n1[1]]);
    const k = c / Math.max(0.35, b[0] * n0[0] + b[1] * n0[1]);
    return [z + b[0] * k, y + b[1] * k];
  });
}
const norm2 = ([a, b]) => {
  const l = Math.hypot(a, b) || 1;
  return [a / l, b / l];
};

/**
 * A barrier drawn along x from a profile: `prof` [[z, y], …] up the +z side from the ground to the top's middle row
 * (mirrored to −z), `len` long, its ends chamfered (`chamfer`, m) all round but the ground. `paint(seg, side)`: the
 * colour function for a face (`seg` the profile segment's index), or { stripes: [a, b], width, slant, base } for
 * hazard stripes. `wear(F, seg, side)` weathers each long face. Returns the faces made.
 */
function extrude(m, prof, x0, x1, chamfers, paintOf, level, onFace2) {
  // Rows: the profile at each chamfer step from the ends in (the last the full profile).
  const steps = [...chamfers];
  const rows = [];
  let acc = 0;
  for (let i = steps.length - 1; i >= 0; i--) acc += steps[i];
  // Positions from x0 inward: inset by the remaining chamfer.
  const levels = [];
  let left = acc;
  let x = 0;
  levels.push({ dx: 0, inset: left });
  for (const c of steps) {
    x += c;
    left -= c;
    levels.push({ dx: x, inset: left });
  }
  for (const l of levels) rows.push({ dx: l.dx, prof: l.inset > 0 ? insetProfile(prof, l.inset) : prof });
  const full = rows[rows.length - 1].prof;
  const L0 = x0 + acc;
  const L1 = x1 - acc;
  const mirror = (pts, side) => pts.map(([z, y]) => [z * side, y]);
  // The long faces: each segment of the full profile on both sides (the top meets itself at z = 0).
  const yTop = Math.max(...full.map((p) => p[1]));
  for (const side of [1, -1]) {
    for (let i = 0; i < full.length - 1; i++) {
      const [za, ya] = full[i];
      const [zb, yb] = full[i + 1];
      const isTop = zb === 0 && ya === yb;
      const A = [za * side, ya];
      const Bz = zb * side;
      const n = norm2([(yb - ya) * side, -(Bz - A[0]) * side]);
      const want = [0, n[1], n[0]];
      const P = (xx, t) => [xx, ya + (yb - ya) * t, A[0] + (Bz - A[0]) * t];
      const paint = paintOf(i, side, isTop);
      if (paint.stripes && level <= 1) {
        // Diagonal bands: boundaries x = k·w + slant·y (turned with the side, so both read alike from in front).
        const w = paint.width;
        const sl = paint.slant * side;
        const kmin = Math.floor((L0 - Math.max(sl * ya, sl * yb)) / w) - 1;
        const kmax = Math.ceil((L1 - Math.min(sl * ya, sl * yb)) / w) + 1;
        for (let k = kmin; k <= kmax; k++) {
          // In (x, t): x − sl·(yb − ya)·t ≥ k·w + sl·ya, and < (k + 1)·w + sl·ya.
          let poly = [[L0, 0], [L1, 0], [L1, 1], [L0, 1]];
          poly = clipHalf(poly, 1, -sl * (yb - ya), k * w + sl * ya);
          poly = clipHalf(poly, -1, sl * (yb - ya), -((k + 1) * w + sl * ya));
          if (poly.length < 3) continue;
          const col = ((k % 2) + 2) % 2 ? paint.a : paint.b;
          const pts = poly.map(([xx, t]) => P(xx, t));
          for (let j = 1; j < pts.length - 1; j++) triFaced(m, pts[0], pts[j], pts[j + 1], want, col);
        }
      } else {
        const col = paint.stripes ? paint.base : paint;
        quadN(m, P(L0, 0), P(L1, 0), P(L1, 1), P(L0, 1), want, col);
      }
      if (onFace2) onFace2({ P, N: want, len: L1 - L0, seglen: Math.hypot(Bz - A[0], yb - ya), x0: L0, seg: i, side, isTop, under: paint.stripes ? stripeFn(paint, side) : paint, ya, yb });
    }
  }
  // The ends: chamfer bands between rows, then the end face (as level strips: the profile is one interval per height).
  for (const end of [-1, 1]) {
    const xAt = (dx) => (end < 0 ? x0 + dx : x1 - dx);
    for (let r = 0; r < rows.length - 1; r++) {
      const a = rows[r];
      const b = rows[r + 1];
      for (const side of [1, -1]) {
        const pa = mirror(a.prof, side);
        const pb = mirror(b.prof, side);
        for (let i = 0; i < pa.length - 1; i++) {
          const q = [[xAt(a.dx), pa[i][1], pa[i][0]], [xAt(a.dx), pa[i + 1][1], pa[i + 1][0]], [xAt(b.dx), pb[i + 1][1], pb[i + 1][0]], [xAt(b.dx), pb[i][1], pb[i][0]]];
          const mid = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2, (q[0][2] + q[2][2]) / 2];
          const out = [end, (mid[1] - yTop * 0.5) * 1.2, mid[2] * 2.5];
          quadN(m, q[0], q[1], q[2], q[3], out, paintOf(i, side, false, true));
        }
      }
    }
    const e = rows[0].prof;
    const xe = xAt(0);
    for (let i = 0; i < e.length - 1; i++) {
      const [za, ya] = e[i];
      const [zb, yb] = e[i + 1];
      quadN(m, [xe, ya, za], [xe, yb, zb], [xe, yb, -zb], [xe, ya, -za], [end, 0, 0], paintOf(i, 1, false, true));
    }
  }
}

function triFaced(m, a, b, c, want, col) {
  const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
  const flip = n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0;
  const l = Math.hypot(...n) || 1;
  const nn = flip ? n.map((v) => -v / l) : n.map((v) => v / l);
  const f = typeof col === 'function' ? col : () => col;
  const i = [a, b, c].map((p) => m.vertex(p, nn, [0, 0], f(p)));
  if (flip) m.tri(i[0], i[2], i[1]);
  else m.tri(i[0], i[1], i[2]);
}

const stripeFn = (paint, side) => (p) => {
  const k = Math.floor((p[0] - paint.slant * side * p[1]) / paint.width);
  return ((k % 2) + 2) % 2 ? (typeof paint.a === 'function' ? paint.a(p) : paint.a) : typeof paint.b === 'function' ? paint.b(p) : paint.b;
};

/** A concrete colour: mottled, darker low down and at the ground. */
function concreteFn(base, look, key) {
  const n = noise3(key);
  const grime = look.grime ?? 0.35;
  return (p) => {
    const g = groundShade(p[1], 0.25, 1 - grime * 0.5);
    const mott = 1 + 0.07 * n(p[0] * 3, p[1] * 3, p[2] * 3) + 0.04 * n(p[0] * 11, p[1] * 11, p[2] * 11);
    // Rain-darkened streaks from the top.
    const streak = 1 - grime * 0.18 * clamp01(n(p[0] * 7, 0.3, p[2] * 2) * 0.8 + 0.1) * clamp01((p[1] - 0.2) * 2);
    return scale3(base, g * mott * streak);
  };
}

/**
 * Cast concrete barrier (the Jersey barrier, the hazard block): `g.profile` [[z, y], …] up the +z side to the top's
 * middle (the size's depth and height less IN; `loops` the lifting loops' height above it), `chamfer`, `stripes`
 * { from, to } (the profile segments painted), `width`, `slant`, `loops` (how many), `slots` (drain slots), `boxes`
 * (collision, m). `look`: `concrete`, `stripeA`, `stripeB` (none: plain), `grime`, `wear`, `edge`, `rust`.
 */
export function castBarrierMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const m = new Mesh();
  const r = rng(seed);
  const nz = noise3(seed + 3);
  const concrete = hex(look.concrete);
  const cf = concreteFn(concrete, look, seed + 1);
  const loopH = g.loops ? g.loopHeight : 0;
  const top = h - IN - loopH;
  const prof = g.profile.map(([z, y], i, a) => [z - (i < a.length - 1 ? IN : 0), y * (top / g.profile[g.profile.length - 1][1])]);
  const striped = !!look.stripeA;
  const sA = striped ? hex(look.stripeA) : null;
  const sB = striped ? hex(look.stripeB) : null;
  const paintFn = (c) => {
    const n = noise3(seed + 77);
    return (p) => scale3(c, groundShade(p[1], 0.2, 0.82) * (1 + 0.05 * n(p[0] * 6, p[1] * 6, p[2] * 6)));
  };
  const paintA = striped ? paintFn(sA) : null;
  const paintB = striped ? paintFn(sB) : null;
  const paintOf = (seg, side, isTop, end) => {
    if (!end && striped && seg >= g.stripes[0] && seg <= g.stripes[1] && !isTop) return { stripes: true, width: g.width, slant: g.slant, a: paintA, b: paintB, base: paintA };
    return cf;
  };
  const x0 = -w / 2 + IN;
  const x1 = w / 2 - IN;
  if (level >= 2) {
    const simple = [prof[0], prof[Math.floor(prof.length / 2)], prof[prof.length - 1]];
    extrude(m, simple, x0, x1, [], () => (striped ? scale3(mix3(sA, sB, 0.5), 0.9) : cf), 2, null);
    return m;
  }
  const faces = [];
  extrude(m, prof, x0, x1, level === 0 ? g.chamfer : [g.chamfer.reduce((a, b) => a + b, 0)], paintOf, level, (f) => faces.push(f));
  // Lifting loops: rebar hoops standing on the top.
  const loopX = [];
  if (g.loops) {
    const rust = hex(look.rust ?? '#5a3a26');
    for (let i = 0; i < g.loops; i++) {
      const x = g.loops === 1 ? 0 : -w * 0.28 + (w * 0.56 * i) / (g.loops - 1);
      loopX.push(x);
      const y0 = top - 0.01;
      const y1 = h - IN - 0.007;
      const hw = 0.06;
      const col = (p) => scale3(rust, 0.8 + 0.4 * (nz(p[0] * 50, p[1] * 50, p[2] * 50) * 0.5 + 0.5));
      const pts = [[x - hw, y0, 0], [x - hw, y1 - 0.012, 0], [x - hw + 0.015, y1, 0], [x + hw - 0.015, y1, 0], [x + hw, y1 - 0.012, 0], [x + hw, y0, 0]];
      for (let j = 0; j < pts.length - 1; j++) bar(m, pts[j], pts[j + 1], 0.014, col, { up: [0, 0, 1] });
    }
  }
  if (g.boxes && level === 0) m.boxes = g.boxes;
  if (level >= 1) return m;
  // Drain slots through the foot: dark openings on the bottom face rows.
  if (g.slots) {
    const footFaces = faces.filter((f) => f.seg === 0);
    for (const f of footFaces) {
      for (const sx of g.slots) {
        const F = face(f.P(f.x0, 0), [1, 0, 0], norm3(sub3(f.P(f.x0, 1), f.P(f.x0, 0))), f.N, f.len, f.seglen, f.under);
        const u = sx - f.x0;
        faceQuad(m, F, u - 0.12, 0, u + 0.12, Math.min(f.seglen * 0.8, 0.06), LIFT.stencil, scale3(concrete, 0.12));
      }
    }
  }
  // The upper long face of each side (rust runs down it from the loops).
  const upperSeg = faces.filter((f) => !f.isTop && f.seglen > 0.12).reduce((a, f) => (f.yb > a.yb ? f : a), { yb: -1, seg: -1 }).seg;
  // Wear: grime low and at the ends, chips at the edges (concrete under the paint on stripes), rust run below the loops.
  const wear = look.wear ?? 0.5;
  const chip = hex(look.chip ?? '#c8c4b8');
  for (const f of faces) {
    if (f.seglen < 0.03) continue;
    const V = norm3(sub3(f.P(f.x0, 1), f.P(f.x0, 0)));
    const F = face(f.P(f.x0, 0), [1, 0, 0], V, f.N, f.len, f.seglen, f.under);
    const isStripe = striped && f.seg >= g.stripes[0] && f.seg <= g.stripes[1] && !f.isTop;
    const kinds = [
      { tone: TONES.dirt(), colour: hex('#3e3b35'), weight: 3 },
      { tone: TONES.chip(), colour: isStripe ? concrete : chip, weight: isStripe ? 3 : 2, scale: 0.5 },
      { tone: TONES.scuff(), colour: scale3(concrete, 1.25), weight: 1, scale: 0.8 },
    ];
    scatter(m, F, Math.round(wear * F.lu * F.lv * 12 + 1), kinds, r, nz, { edgeBias: 0.85, weights: [3, 2, 1.2, 2], scale: 0.85 });
    // Rust run below each loop on the top faces of the sides.
    if (g.loops && f.seg === upperSeg && look.rust !== false) {
      for (const x of loopX) {
        const u = x - f.x0 + r.jitter(0.03);
        const rr = 0.03 + r.next() * 0.02;
        rustRun(m, F, u, F.lv - rr * 1.6, rr, hex(look.rustStain ?? '#7a4a2a'), nz, x * 13 + f.side);
      }
    }
    // Edge lines along the face's upper edge (chamfers and arrises), and the ends.
    edgeWear(m, F, 2, 0.008, chip, look.edge ?? 0.45, nz, f.seg * 7 + f.side * 3);
    edgeWear(m, F, 1, 0.007, chip, (look.edge ?? 0.45) * 0.8, nz, f.seg * 5 + f.side * 11 + 1);
    edgeWear(m, F, 3, 0.007, chip, (look.edge ?? 0.45) * 0.8, nz, f.seg * 9 + f.side * 2 + 2);
  }
  return m;
}

/** A rust run: a streak down from (u, v) on face F, narrowing, soft at its edges. */
function rustRun(m, F, u, v, r, colour, nz, key) {
  // Two overlapping long patches: a darker core run and a paler tail (layers A and B).
  const tone = TONES.rust();
  const lenV = Math.min(v, F.lv * 0.9);
  patchLong(m, F, u, v - lenV * 0.35, r, lenV * 0.5, tone, colour, LIFT.patchA, nz, key);
}

function patchLong(m, F, cu, cv, rw, rl, tone, colour, lift, nz, key) {
  // A patch stretched along V (rl long, rw wide), its outline wobbling.
  const seg = 10;
  const clipU = (u) => Math.min(F.lu - 0.0005, Math.max(0.0005, u));
  const clipV = (v) => Math.min(F.lv - 0.0005, Math.max(0.0005, v));
  const vtx = (u, v, c) => {
    const p = [F.o[0] + F.U[0] * u + F.V[0] * v + F.N[0] * lift, F.o[1] + F.U[1] * u + F.V[1] * v + F.N[1] * lift, F.o[2] + F.U[2] * u + F.V[2] * v + F.N[2] * lift];
    return m.vertex(p, F.N, [0, 0], c(p));
  };
  const iC = vtx(clipU(cu), clipV(cv), (p) => tone.core(F.under(p), colour));
  const mid = [];
  const out = [];
  for (let t = 0; t < seg; t++) {
    const a = (t / seg) * Math.PI * 2;
    const w1 = 1 + 0.35 * nz(Math.cos(a) * 2 + key, Math.sin(a) * 2, key);
    // Narrower toward the bottom of the run.
    const taper = Math.sin(a) < 0 ? 0.55 : 1;
    const u = (k) => clipU(cu + Math.cos(a) * rw * k * w1 * taper);
    const v = (k) => clipV(cv + Math.sin(a) * rl * k * w1);
    mid.push(vtx(u(0.5), v(0.5), (p) => tone.rim(F.under(p), colour)));
    out.push(vtx(u(1), v(1), (p) => F.under(p)));
  }
  const tri = (a, b, c) => (F.flip ? m.tri(a, c, b) : m.tri(a, b, c));
  for (let t = 0; t < seg; t++) {
    const t1 = (t + 1) % seg;
    tri(iC, mid[t], mid[t1]);
    tri(mid[t], out[t], out[t1]);
    tri(mid[t], out[t1], mid[t1]);
  }
}

const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm3 = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/**
 * The water-filled plastic barrier: `g.profile` (as the cast barrier's), `bands` [[from, to]] profile segments in the
 * band colour (reflective strips), `lug` (how far the interlocking lugs stand out at each end, m), `lugsPlus` and
 * `lugsMinus` ([[y0, y1]] of each end's lugs), `caps` (fill caps on top: their x), `capR`, `slots` (forklift slots:
 * their x), `chamfer`. `look`: `plastic`, `band`, `cap`, `grime`, `wear`, `fade`.
 */
export function waterBarrierMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const nz = noise3(seed + 5);
  const plastic = hex(look.plastic);
  const bandC = hex(look.band ?? look.plastic);
  const capC = hex(look.cap ?? '#2a2a2a');
  const capH = g.capHeight;
  const top = h - IN - capH;
  const lug = g.lug;
  const prof = g.profile.map(([z, y], i, a) => [z - (i < a.length - 1 ? IN : 0), y * (top / g.profile[g.profile.length - 1][1])]);
  const pn = noise3(seed + 9);
  const fade = look.fade ?? 0.15;
  const plasticFn = (c) => (p) => {
    const g2 = groundShade(p[1], 0.18, 1 - (look.grime ?? 0.3) * 0.5);
    // Sun-faded toward the top; a faint mottle in the moulding.
    const f = fade * clamp01((p[1] - 0.3) / 0.7);
    return scale3(mix3(c, [0.85, 0.83, 0.8], f), g2 * (1 + 0.035 * pn(p[0] * 4, p[1] * 4, p[2] * 4)));
  };
  const body = plasticFn(plastic);
  const band = plasticFn(bandC);
  const inBand = (seg) => (g.bands ?? []).some(([a, b]) => seg >= a && seg <= b);
  const paintOf = (seg, side, isTop, end) => (!end && inBand(seg) ? band : body);
  const x0 = -w / 2 + IN + lug;
  const x1 = w / 2 - IN - lug;
  if (level >= 2) {
    const simple = [prof[0], prof[Math.floor(prof.length / 2)], prof[prof.length - 1]];
    extrude(m, simple, x0, x1, [], () => body, 2, null);
    return m;
  }
  const faces = [];
  extrude(m, prof, x0, x1, level === 0 ? g.chamfer : [g.chamfer.reduce((a, b) => a + b, 0)], paintOf, level, (f) => faces.push(f));
  // The lugs: rounded blocks standing out of each end (+x the pair, −x the one between them), a pin hole on top.
  const lugBox = (end, y0, y1) => {
    const xa = end > 0 ? x1 - 0.02 : -w / 2 + IN;
    const xb = end > 0 ? w / 2 - IN : x0 + 0.02;
    const zh = g.lugDepth / 2;
    const c = 0.012;
    // A section in x–z with its outer corners cut, extruded from y0 to y1 (its inner end is inside the body).
    const ox = end > 0 ? xb : xa;
    const ix = end > 0 ? xa : xb;
    const ring = [[ix, -zh], [ox - end * c, -zh], [ox, -zh + c], [ox, zh - c], [ox - end * c, zh], [ix, zh]];
    for (let i = 0; i < ring.length - 1; i++) {
      const [ax, az] = ring[i];
      const [bx, bz] = ring[i + 1];
      const out = [(ax + bx) / 2 - (xa + xb) / 2, 0, (az + bz) / 2];
      quadN(m, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], out, body);
    }
    for (const [y, dir] of [[y0, -1], [y1, 1]]) {
      const pts = ring.map(([x, z]) => [x, y, z]);
      for (let j = 1; j < pts.length - 1; j++) triFaced(m, pts[0], pts[j], pts[j + 1], [0, dir, 0], body);
    }
    if (level === 0) {
      const xc = end > 0 ? xb - 0.035 : xa + 0.035;
      const F = face([xc - 0.012, y1, -0.012], [1, 0, 0], [0, 0, 1], [0, 1, 0], 0.024, 0.024, body);
      faceQuad(m, F, 0, 0, 0.024, 0.024, LIFT.stencil, scale3(plastic, 0.15));
    }
  };
  for (const [y0, y1] of g.lugsPlus) lugBox(1, y0 * top, y1 * top);
  for (const [y0, y1] of g.lugsMinus) lugBox(-1, y0 * top, y1 * top);
  // Fill caps on the top: a ribbed cap on a collar.
  for (const x of g.caps) {
    const seg = level === 0 ? 12 : 8;
    cyl(m, 1, 0, x, top - 0.006, top + capH * 0.35, g.capR * 1.18, seg, body, { caps: '1' });
    cyl(m, 1, 0, x, top + capH * 0.35, h - IN, g.capR, seg, (p) => scale3(capC, 0.85 + 0.15 * (nz(p[0] * 40, p[1] * 40, p[2] * 40) * 0.5 + 0.5)), { caps: '1' });
  }
  if (level >= 1) return m;
  // Forklift slots: dark recesses through the foot (on the lowest sloped rows of both sides).
  for (const f of faces.filter((x) => x.seg === 0)) {
    const F = face(f.P(f.x0, 0), [1, 0, 0], norm3(sub3(f.P(f.x0, 1), f.P(f.x0, 0))), f.N, f.len, f.seglen, f.under);
    for (const sx of g.slots) faceQuad(m, F, sx - f.x0 - 0.16, 0, sx - f.x0 + 0.16, f.seglen * 0.85, LIFT.stencil, scale3(plastic, 0.1));
  }
  // Wear: scuffs (pale), dirt low down, a few chips; edge lines on the ribs and the top.
  const wear = look.wear ?? 0.5;
  for (const f of faces) {
    if (f.seglen < 0.03) continue;
    const V = norm3(sub3(f.P(f.x0, 1), f.P(f.x0, 0)));
    const F = face(f.P(f.x0, 0), [1, 0, 0], V, f.N, f.len, f.seglen, f.under);
    const kinds = [
      { tone: TONES.dirt(), colour: hex('#4a4237'), weight: f.ya < 0.35 ? 4 : 1 },
      { tone: TONES.scuff(), colour: hex('#e6e0d4'), weight: 3, scale: 0.7, aspect: 2.2 },
      { tone: TONES.stain(), colour: hex('#5a5045'), weight: 1 },
    ];
    scatter(m, F, Math.round(wear * F.lu * F.lv * 10 + 1), kinds, r, nz, { edgeBias: 0.8, weights: [3, 1.5, 1, 1.5], scale: 0.8 });
    edgeWear(m, F, 2, 0.006, hex('#e8e4dc'), (look.edge ?? 0.35), nz, f.seg * 3 + f.side * 7);
  }
  void d;
  return m;
}
