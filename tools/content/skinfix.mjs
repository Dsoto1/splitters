// A look's own skin-weight fixes (manifest `fixes.skin`), for the faults its hands and cloth show on a gun that the
// shared weighting leaves (docs/CHARACTERS.md, "A look's own skin weights"). Opt-in per look: a look without
// `fixes.skin` is weighted exactly as before.
//
// Three parts:
// - hard parts bound whole to one joint (`rigid`, `bindRigid` below), in the download's own pose before the build turns
//   its arms out to the rig's T-pose (prepare-meshy-characters.mjs `pose`): a back pack the download's rig held partly
//   by the arms, the neck and the head came out of that turn already pulled out of shape, and bent with them in play
//   (Starfarer's). Only a build from the download applies it (rehand-built.mjs keeps what the file has);
// - the fingers, weighted by hands.mjs `fitHands` with the look's options (`tips`, `knuckle`, `joints`, `lanes`,
//   `fingers`, each for both hands or under `l` / `r`); fitHands shares the hand's weights out afresh every run, so
//   these are applied on every build and rehand alike;
// - the body (here, after the hands): `hops` drops the influences of joints further than that many steps along the
//   skeleton from a vertex's own joint (a belly vertex held by a thigh and a collarbone at once, stretched between
//   them when the arm rises: Croakley's), `clamp` drops influences under that weight, and `smooth` evens the weights
//   of the vertices a joint pattern holds with their neighbours' (`{ joints: "<regex>", passes }`: a tabard's skin
//   flipping from one thigh to the other between neighbouring vertices: the Iron Knight's); `wrist`
//   (`{ until, band }`, shares of the hand's length past the wrist joint) puts the skin up to `until` on the forearm
//   alone, easing back to the hand over `band` (a cuff or bracelet that twisted with the hand: the Wealthy Otter's);
//   `hinge` (`['legs']`, `['legs', 'arms']`) skins a mechanical look's limbs rigid: each vertex of a leg below the hip
//   rides one bone alone (thigh, shin, foot or toes, cut at each joint by a plane), and of an arm (upper arm or
//   forearm, cut at the elbow), so metal plates hinge at the joints instead of bending like rubber (Botboy's shins).
// Apart from `wrist`, vertices held by a hand chain (hand, fingers, thumb) are left to fitHands.
//
// The body part is not idempotent (smoothing twice smooths more), so a file records the body fixes it was given
// (`extras.skinFix` on its skin) and rehand-built.mjs does not apply the same ones again.

// Beside `rigid`, in the same pose and with the same boxes: two layers of cloth lying on each other (a cape over a
// dress) made to move as one (`near`, `evenNear` below; Cleopatra's).

const HAND_CHAIN = /^(hand|index|middle|ring|pinky|thumb)_/;

/** The options fitHands takes from a look's `fixes.skin` (finger weighting). */
export function fingerSkin(skin) {
  if (!skin) return {};
  const pick = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => ['tips', 'knuckle', 'joints', 'lanes', 'fingers'].includes(k)));
  return { ...pick(skin), ...(skin.l ? { l: pick(skin.l) } : {}), ...(skin.r ? { r: pick(skin.r) } : {}) };
}

/**
 * `fixes.skin.rigid`: hard parts bound whole to one joint, on a download's skin in its own pose. Each region is
 * `{ joint, box, blend?, except? }`:
 * - `joint`: the rig joint the part rides (`spine_03`, the chest);
 * - `box`: one box `[x0, y0, z0, x1, y1, z1]` or a list of them, in shares of the download's height in its own pose,
 *   feet at y = 0, x and z from its origin, +x its left and +z its front (the manifest's `landmarks` frame): every
 *   vertex inside is held by `joint` alone;
 * - `blend` (a share of the height, 0.03 unless set): outside the boxes, a vertex this close eases from its own
 *   weights to `joint` (smoothstep by its distance), so the skin round the part has no hard edge;
 * - `except`: a pattern of rig joints; a vertex held most by one is left as it is (the helmet's back where a pack's
 *   tank sits against it: `^Head$`).
 * `at(v)` is vertex v's place in the download's pose; `J`/`W` (four per vertex, the download's joint indices) are
 * changed in place; `rigOf[j]` is source joint j's rig joint. Returns { bound, eased } per region.
 */
export function bindRigid({ count, at, J, W, rigOf, regions }) {
  const pos = new Float64Array(count * 3);
  let low = Infinity;
  let high = -Infinity;
  for (let v = 0; v < count; v++) {
    const p = at(v);
    pos[v * 3] = p[0];
    pos[v * 3 + 1] = p[1];
    pos[v * 3 + 2] = p[2];
    low = Math.min(low, p[1]);
    high = Math.max(high, p[1]);
  }
  const H = high - low;
  const report = [];
  for (const region of regions) {
    const target = rigOf.indexOf(region.joint);
    if (target < 0) throw new Error(`fixes.skin.rigid: the download has no joint for ${region.joint}`);
    const boxes = (Array.isArray(region.box[0]) ? region.box : [region.box]).map((b) => [b[0] * H, low + b[1] * H, b[2] * H, b[3] * H, low + b[4] * H, b[5] * H]);
    const blend = (region.blend ?? 0.03) * H;
    const except = region.except ? new RegExp(region.except) : null;
    // Distance from a point to the nearest box (0 inside one).
    const away = (x, y, z) => {
      let best = Infinity;
      for (const b of boxes) {
        const dx = Math.max(b[0] - x, 0, x - b[3]);
        const dy = Math.max(b[1] - y, 0, y - b[4]);
        const dz = Math.max(b[2] - z, 0, z - b[5]);
        best = Math.min(best, Math.hypot(dx, dy, dz));
      }
      return best;
    };
    let bound = 0;
    let eased = 0;
    for (let v = 0; v < count; v++) {
      const d = away(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      if (d >= blend && d > 0) continue;
      let own = 0;
      for (let q = 1; q < 4; q++) if (W[v * 4 + q] > W[v * 4 + own]) own = q;
      if (except && except.test(rigOf[J[v * 4 + own]] ?? '')) continue;
      // Inside: the joint alone. Within the blend: eased toward it.
      const k = d <= 0 ? 1 : 1 - ((t) => t * t * (3 - 2 * t))(d / blend);
      const acc = new Map();
      for (let q = 0; q < 4; q++) if (W[v * 4 + q] > 0) acc.set(J[v * 4 + q], (acc.get(J[v * 4 + q]) ?? 0) + W[v * 4 + q] * (1 - k));
      acc.set(target, (acc.get(target) ?? 0) + k);
      const top = [...acc].filter(([, w]) => w > 1e-6).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = top.reduce((s, [, w]) => s + w, 0);
      for (let q = 0; q < 4; q++) {
        J[v * 4 + q] = top[q]?.[0] ?? 0;
        W[v * 4 + q] = top[q] ? top[q][1] / sum : 0;
      }
      if (d <= 0) bound++;
      else eased++;
    }
    report.push({ joint: region.joint, bound, eased });
  }
  return report;
}

/**
 * `fixes.skin.near`: layers of cloth that lie on each other made to move together, on a download's skin in its own
 * pose. A download's rig weights each layer by itself, so a dress's back rode the trailing leg a few centimetres
 * further than the cape over it and came through (Cleopatra's, running and crouching). `smooth` can't mend that: it
 * evens a vertex with its neighbours along the surface, and the two layers share none there. Each region is
 * `{ box, reach?, cover? }` (`cover`: `cutCovered` below): `box` as in `bindRigid`; every vertex inside takes the mean weights of all the vertices within
 * `reach` (a share of the height, 0.04 unless set) of it, nearer ones counting more, whichever layer they are on (a
 * distance front to back counts a quarter), so layers behind one another get nearly the same weights. Vertices in the outer `reach` of the box ease back to their own.
 * `at`, `J`, `W` as in `bindRigid`; returns how many vertices each region evened.
 */
export function evenNear({ count, at, J, W, regions }) {
  const pos = Array.from({ length: count }, (_, v) => at(v));
  const low = pos.reduce((m, p) => Math.min(m, p[1]), Infinity);
  const H = pos.reduce((m, p) => Math.max(m, p[1]), -Infinity) - low;
  /** How much of a distance front to back counts: a cape's layers lie behind one another. */
  const DEPTH = 0.25;
  const report = [];
  for (const region of regions) {
    const reach = (region.reach ?? 0.04) * H;
    const boxes = (Array.isArray(region.box[0]) ? region.box : [region.box]).map((b) => [b[0] * H, low + b[1] * H, b[2] * H, b[3] * H, low + b[4] * H, b[5] * H]);
    // How deep a point lies in the deepest of the boxes (under 0 outside them all).
    const depth = (p) => Math.max(...boxes.map((b) => Math.min(p[0] - b[0], b[3] - p[0], p[1] - b[1], b[4] - p[1], p[2] - b[2], b[5] - p[2])));
    const inside = pos.map(depth);
    // Only vertices within reach of the region can count: a cell grid of them, one reach wide.
    const cells = new Map();
    const key = (x, y, z) => `${x},${y},${z}`;
    const cell = (p) => [Math.floor(p[0] / reach), Math.floor(p[1] / reach), Math.floor((p[2] * DEPTH) / reach)];
    for (let v = 0; v < count; v++) {
      if (inside[v] < -reach / DEPTH) continue;
      const k = key(...cell(pos[v]));
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(v);
    }
    const J0 = J.slice();
    const W0 = W.slice();
    let evened = 0;
    for (let v = 0; v < count; v++) {
      if (inside[v] <= 0) continue;
      const share = Math.min(1, inside[v] / reach);
      const mean = new Map();
      let total = 0;
      const [cx, cy, cz] = cell(pos[v]);
      for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++) {
        for (const o of cells.get(key(x, y, z)) ?? []) {
          const d = Math.hypot(pos[o][0] - pos[v][0], pos[o][1] - pos[v][1], (pos[o][2] - pos[v][2]) * DEPTH) / reach;
          if (d >= 1) continue;
          const w = (1 - d * d) ** 2;
          total += w;
          for (let q = 0; q < 4; q++) if (W0[o * 4 + q] > 0) mean.set(J0[o * 4 + q], (mean.get(J0[o * 4 + q]) ?? 0) + w * W0[o * 4 + q]);
        }
      }
      const acc = new Map([...mean].map(([j, w]) => [j, (w / total) * share]));
      for (let q = 0; q < 4; q++) if (W0[v * 4 + q] > 0) acc.set(J0[v * 4 + q], (acc.get(J0[v * 4 + q]) ?? 0) + W0[v * 4 + q] * (1 - share));
      const top = [...acc].filter(([, w]) => w > 1e-6).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const sum = top.reduce((s, [, w]) => s + w, 0);
      for (let q = 0; q < 4; q++) {
        J[v * 4 + q] = top[q]?.[0] ?? 0;
        W[v * 4 + q] = top[q] ? top[q][1] / sum : 0;
      }
      evened++;
    }
    report.push(evened);
  }
  return report;
}

/**
 * The `cover` of a `fixes.skin.near` region: the inner layer cut away where the outer one hides it (a dress's back under
 * a cape), so nothing is left to come through where the cloth folds behind a bent knee. A vertex in the region is hidden
 * when a surface lies behind it (toward -z, the download's back) within `cover` (a share of the height) and that surface
 * faces back too; a triangle that faces back goes when its corners and those beside them are hidden, which leaves a rim
 * of the inner layer under the outer one's edge. What faces front (the cape's lining, the dress's inside, seen between
 * the legs) stays. Returns the triangles kept.
 */
export function cutCovered({ count, at, indices, regions }) {
  const pos = Array.from({ length: count }, (_, v) => at(v));
  const low = pos.reduce((m, p) => Math.min(m, p[1]), Infinity);
  const H = pos.reduce((m, p) => Math.max(m, p[1]), -Infinity) - low;
  const spot = pos.map((p) => p.map((c) => Math.round(c * 1e4)).join());
  let kept = Array.from(indices);
  for (const region of regions) {
    if (!region.cover) continue;
    const boxes = (Array.isArray(region.box[0]) ? region.box : [region.box]).map((b) => [b[0] * H, low + b[1] * H, b[2] * H, b[3] * H, low + b[4] * H, b[5] * H]);
    const within = (p) => boxes.some((b) => p[0] >= b[0] && p[0] <= b[3] && p[1] >= b[1] && p[1] <= b[4] && p[2] >= b[2] && p[2] <= b[5]);
    // The triangles facing back, in columns one cell wide.
    const cell = 0.02 * H;
    const columns = new Map();
    const facing = (i) => {
      const [a, b, c] = [pos[kept[i]], pos[kept[i + 1]], pos[kept[i + 2]]];
      return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    };
    for (let i = 0; i < kept.length; i += 3) {
      const [a, b, c] = [pos[kept[i]], pos[kept[i + 1]], pos[kept[i + 2]]];
      const area = facing(i);
      if (area >= -1e-12) continue;
      for (let x = Math.floor(Math.min(a[0], b[0], c[0]) / cell); x <= Math.floor(Math.max(a[0], b[0], c[0]) / cell); x++) {
        for (let y = Math.floor(Math.min(a[1], b[1], c[1]) / cell); y <= Math.floor(Math.max(a[1], b[1], c[1]) / cell); y++) {
          const k = `${x},${y}`;
          if (!columns.has(k)) columns.set(k, []);
          columns.get(k).push([a, b, c, area]);
        }
      }
    }
    const hidden = new Map();
    for (let v = 0; v < count; v++) {
      if (hidden.has(spot[v]) || !within(pos[v])) continue;
      const [x, y, z] = pos[v];
      hidden.set(spot[v], (columns.get(`${Math.floor(x / cell)},${Math.floor(y / cell)}`) ?? []).some(([a, b, c, area]) => {
        const u = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area;
        const w = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area;
        if (u < 0 || w < 0 || u + w > 1) return false;
        const gap = z - (u * a[2] + w * b[2] + (1 - u - w) * c[2]);
        return gap > 0.002 * H && gap < region.cover * H;
      }));
    }
    // A vertex beside one that shows keeps its triangles.
    const rim = new Set();
    for (let i = 0; i < kept.length; i += 3) {
      const t = [spot[kept[i]], spot[kept[i + 1]], spot[kept[i + 2]]];
      if (t.some((k) => !hidden.get(k))) for (const k of t) rim.add(k);
    }
    const out = [];
    for (let i = 0; i < kept.length; i += 3) if (facing(i) >= 0 || [0, 1, 2].some((q) => rim.has(spot[kept[i + q]]))) out.push(kept[i], kept[i + 1], kept[i + 2]);
    kept = out;
  }
  return new Uint32Array(kept);
}

/**
 * `fixes.rejoint`: joints of a download's rig moved along their bone toward their parent (or out past their place), in the download's own pose,
 * with the skin past the new place handed from the parent to the joint. Meshy's rig put The Hollow Pilgrim's
 * shoulders out at its robe's dropped shoulder seam (upper arm 9.7 cm, the arm a sixth of its height), so its hands
 * could not reach a rifle's handguard; the shoulder moved in along the collarbone gives the arm its length.
 * - `moves`: `{ <rig joint>: share }`, the share (0.3–1) of the way from the parent's joint to its own it then sits at,
 *   or past it (1–1.6: out along the bone beyond its own place; the skin it held inside the new place goes back to the
 *   parent: Freaky Frida's rig held her back under the vest's straps on the upper arms, 2026-11-19);
 *   a joint named without its side (`upperarm`) moves on both sides. Or `{ <rig joint>: { share, radius } }`: the
 *   limb's radius set (metres at a 1.8 m body) instead of measured, where the measure takes in more than the limb
 *   (Warrior Sentinel's big gauntlets made it 19.6 cm and handed his vest's back and front to the upper arms).
 * - The skin: a vertex the parent holds, past the new place along the bone (eased over BAND of the bone's length either
 *   side of it) and within the limb's radius of the bone's line (eased out to 1.5 radii: a robe's side under the arm
 *   stays with the body), goes to the joint by that share of the parent's weight. The radius is what the joint and its
 *   child hold (90th percentile of their vertices' distance from the line).
 * `rest[j]` (world, the download's pose) is changed in place, as are `J`/`W` (four per vertex); `at(v)` is vertex v's
 * place in that pose; `rigOf[j]` is source joint j's rig joint. Returns one report per joint moved.
 */
export function moveJoints({ count, at, J, W, rest, parent, rigOf, moves }) {
  const BAND = 0.15;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const smooth = (e0, e1, x) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  const pos = Array.from({ length: count }, (_, v) => at(v));
  const major = (v) => {
    let b = 0;
    for (let k = 1; k < 4; k++) if (W[v * 4 + k] > W[v * 4 + b]) b = k;
    return J[v * 4 + b];
  };
  const report = [];
  let lo = Infinity;
  let hi = -Infinity;
  for (const q of pos) (lo = Math.min(lo, q[1])), (hi = Math.max(hi, q[1]));
  const perMetre = (hi - lo) / 1.8;
  for (const [name, move] of Object.entries(moves)) {
    const share = typeof move === 'number' ? move : move.share;
    const setRadius = typeof move === 'number' ? undefined : move.radius;
    const targets = /_[lr]$/.test(name) ? [name] : [`${name}_l`, `${name}_r`];
    for (const target of targets) {
      const j = rigOf.indexOf(target);
      const p = j >= 0 ? parent[j] : -1;
      if (j < 0 || p < 0) throw new Error(`fixes.rejoint.${name}: no joint ${target} with a parent in the download's rig`);
      const child = parent.findIndex((q) => q === j);
      const a = rest[p];
      const was = rest[j];
      const bone = sub(was, a);
      const L = Math.hypot(...bone);
      const dir = bone.map((x) => x / L);
      const to = a.map((x, k) => x + dir[k] * L * share);
      // The limb's radius, from what the joint and its child hold about the bone's line beyond the new place.
      const off = (q) => {
        const r = sub(q, to);
        const t = dot(r, dir);
        return Math.hypot(r[0] - dir[0] * t, r[1] - dir[1] * t, r[2] - dir[2] * t);
      };
      const ds = [];
      for (let v = 0; v < count; v++) if (major(v) === j || (child >= 0 && major(v) === child && dot(sub(pos[v], was), dir) < L)) ds.push(off(pos[v]));
      ds.sort((x, y) => x - y);
      const R = setRadius !== undefined ? setRadius * perMetre : ds.length ? ds[Math.floor(0.9 * (ds.length - 1))] : L;
      let moved = 0;
      if (share > 1) {
        // Out past its own place: the skin the joint holds inside the new place along the bone (eased over BAND either
        // side of it) goes back to the parent, whatever its distance from the bone's line (inside a shoulder that is the
        // body: the back and chest under a vest's straps, which the upper arm held and dragged with it).
        for (let v = 0; v < count; v++) {
          let kj = -1;
          for (let k = 0; k < 4; k++) if (J[v * 4 + k] === j && W[v * 4 + k] > 0) kj = k;
          if (kj < 0) continue;
          const t = dot(sub(pos[v], a), dir) / L;
          const s = 1 - smooth(share - BAND, share + BAND, t);
          if (s <= 1e-3) continue;
          const give = W[v * 4 + kj] * s;
          let kp = -1;
          for (let k = 0; k < 4; k++) if (J[v * 4 + k] === p && W[v * 4 + k] > 0) kp = k;
          if (kp < 0) {
            if (s >= 0.999) {
              J[v * 4 + kj] = p;
              moved++;
              continue;
            }
            let free = -1;
            for (let k = 0; k < 4; k++) if (k !== kj && !(W[v * 4 + k] > 0)) free = k;
            if (free < 0) {
              free = [0, 1, 2, 3].filter((k) => k !== kj).sort((x, y) => W[v * 4 + x] - W[v * 4 + y])[0];
              W[v * 4 + kj] += W[v * 4 + free];
            }
            J[v * 4 + free] = p;
            W[v * 4 + free] = 0;
            kp = free;
          }
          W[v * 4 + kj] -= give;
          W[v * 4 + kp] += give;
          moved++;
        }
        rest[j] = to;
        report.push({ joint: target, from: was, to, radius: R, moved });
        continue;
      }
      for (let v = 0; v < count; v++) {
        let kp = -1;
        for (let k = 0; k < 4; k++) if (J[v * 4 + k] === p && W[v * 4 + k] > 0) kp = k;
        if (kp < 0) continue;
        const t = dot(sub(pos[v], a), dir) / L;
        const s = smooth(share - BAND, share + BAND, t) * (1 - smooth(R, 1.5 * R, off(pos[v])));
        if (s <= 1e-3) continue;
        const give = W[v * 4 + kp] * s;
        let kj = -1;
        for (let k = 0; k < 4; k++) if (J[v * 4 + k] === j && W[v * 4 + k] > 0) kj = k;
        if (kj < 0 && s >= 0.999) {
          J[v * 4 + kp] = j;
          moved++;
          continue;
        }
        if (kj < 0) {
          // A free slot, or the smallest other influence handed to the parent first.
          let free = -1;
          for (let k = 0; k < 4; k++) if (k !== kp && !(W[v * 4 + k] > 0)) free = k;
          if (free < 0) {
            free = [0, 1, 2, 3].filter((k) => k !== kp).sort((x, y) => W[v * 4 + x] - W[v * 4 + y])[0];
            W[v * 4 + kp] += W[v * 4 + free];
          }
          J[v * 4 + free] = j;
          W[v * 4 + free] = 0;
          kj = free;
        }
        W[v * 4 + kp] -= give;
        W[v * 4 + kj] += give;
        moved++;
      }
      rest[j] = to;
      report.push({ joint: target, from: was, to, radius: R, moved });
    }
  }
  return report;
}

/** The body part of a look's `fixes.skin`, or null when it has none. */
export function bodySkin(skin) {
  if (!skin) return null;
  const out = {};
  for (const k of ['hops', 'clamp', 'smooth', 'wrist', 'hinge']) if (skin[k] !== undefined) out[k] = skin[k];
  return Object.keys(out).length ? out : null;
}

/** Steps between two joints along the skeleton (`parentOf` maps a joint name to its parent's). */
function hopsBetween(a, b, parentOf) {
  const up = (n) => {
    const chain = [];
    for (let x = n; x; x = parentOf.get(x)) chain.push(x);
    return chain;
  };
  const ca = up(a);
  const cb = up(b);
  const ib = new Map(cb.map((n, i) => [n, i]));
  for (let i = 0; i < ca.length; i++) if (ib.has(ca[i])) return i + ib.get(ca[i]);
  return Infinity;
}

/** Write a vertex's influences (a Map joint -> weight) back: the four largest, normalised. */
function put(m, v, acc) {
  const top = [...acc].filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = top.reduce((x, [, w]) => x + w, 0);
  if (!(sum > 0)) return;
  for (let q = 0; q < 4; q++) {
    m.J[v * 4 + q] = top[q]?.[0] ?? 0;
    m.W[v * 4 + q] = top[q] ? top[q][1] / sum : 0;
  }
}

const influences = (m, v) => {
  const acc = new Map();
  for (let q = 0; q < 4; q++) {
    const w = m.W[v * 4 + q];
    if (w > 0) acc.set(m.J[v * 4 + q], (acc.get(m.J[v * 4 + q]) ?? 0) + w);
  }
  return acc;
};
const strongest = (acc) => [...acc].sort((a, b) => b[1] - a[1])[0]?.[0];

/**
 * Neighbours of every vertex through the triangles, with vertices at the same place (texture seams) joined, so
 * smoothing runs across seams as the skin does.
 */
function neighbours(m) {
  const n = m.pos.length / 3;
  const key = new Map();
  const weld = new Int32Array(n);
  for (let v = 0; v < n; v++) {
    const k = `${Math.round(m.pos[v * 3] * 1e5)},${Math.round(m.pos[v * 3 + 1] * 1e5)},${Math.round(m.pos[v * 3 + 2] * 1e5)}`;
    if (!key.has(k)) key.set(k, v);
    weld[v] = key.get(k);
  }
  const nb = new Map();
  const link = (a, b) => {
    if (a === b) return;
    if (!nb.has(a)) nb.set(a, new Set());
    nb.get(a).add(b);
  };
  const idx = m.idx;
  for (let i = 0; i + 2 < idx.length; i += 3) {
    const t = [weld[idx[i]], weld[idx[i + 1]], weld[idx[i + 2]]];
    for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
      link(a, b);
      link(b, a);
    }
  }
  return { weld, nb };
}

/**
 * Skin of one hand up to `until` (a share of the hand's length past the wrist joint, along the forearm) goes to the
 * forearm alone, easing back to the hand over `band`. `world` maps joint name to bind { q, t }; `hand` is the hand's
 * measurement (extras.hand: its length). Returns the vertices changed.
 */
function wristToForearm(meshes, jointNames, world, hand, s, { until = 0.08, band = 0.08 }) {
  const lower = jointNames.indexOf(`lowerarm_${s}`);
  const E = world.get(`lowerarm_${s}`)?.t;
  const H = world.get(`hand_${s}`)?.t;
  if (lower < 0 || !E || !H || !hand?.length) return 0;
  const d = [H[0] - E[0], H[1] - E[1], H[2] - E[2]];
  const len = Math.hypot(...d);
  const dir = d.map((x) => x / len);
  const chain = new RegExp(`^(hand|index|middle|ring|pinky|thumb)(_0\\d)?_${s}$`);
  const inChain = jointNames.map((n) => chain.test(n));
  const a = until * hand.length;
  const b = Math.max(1e-4, band * hand.length);
  let n = 0;
  for (const m of meshes) for (let v = 0; v < m.pos.length / 3; v++) {
    const u = (m.pos[v * 3] - H[0]) * dir[0] + (m.pos[v * 3 + 1] - H[1]) * dir[1] + (m.pos[v * 3 + 2] - H[2]) * dir[2];
    if (u >= a + b || u < -len) continue;
    const keep = u <= a ? 0 : ((t) => t * t * (3 - 2 * t))((u - a) / b);
    const acc = influences(m, v);
    let moved = 0;
    for (const [j, w] of [...acc]) if (inChain[j]) {
      acc.set(j, w * keep);
      moved += w * (1 - keep);
    }
    if (moved < 1e-4) continue;
    acc.set(lower, (acc.get(lower) ?? 0) + moved);
    put(m, v, acc);
    n++;
  }
  return n;
}

/** The limbs `hinge` can skin rigid: each a chain of rig joints (per side) cut at its inner joints. */
export const HINGE_LIMBS = { legs: ['thigh', 'calf', 'foot', 'ball'], arms: ['upperarm', 'lowerarm'] };

/**
 * A mechanical look's limbs skinned rigid (`fixes.skin.hinge`): every vertex a limb's joint holds most (and no hand
 * joint holds) rides the one bone of that limb whose stretch it lies in, cut at each inner joint by a plane: at the
 * knee and elbow the plane halving the bend, at the ankle square to the shin (all below it is foot), at the ball square
 * to the foot. The weight the limb's joints had moves onto that bone; weight on joints outside the limb (the pelvis on a
 * thigh's top, a collarbone on an upper arm's) stays, so the hip and shoulder still blend. From the knee down (and the
 * forearm) the other side's limb lets go too (legs modelled pressed together). `world` maps joint name to its bind
 * { t } (bind space, as the meshes). Returns the vertices changed.
 */
function hingeLimbs(meshes, jointNames, world, limbs, isHand) {
  const index = new Map(jointNames.map((n, i) => [n, i]));
  const dir = (a, b) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const l = Math.hypot(...d) || 1;
    return d.map((x) => x / l);
  };
  const chains = [];
  for (const limb of limbs) for (const s of ['l', 'r']) {
    const names = HINGE_LIMBS[limb].map((j) => `${j}_${s}`);
    if (!names.every((n) => index.has(n) && world.get(n)?.t)) continue;
    const P = names.map((n) => world.get(n).t);
    // Bone directions (the last bone, with no child here, goes on as the one before it does: the forearm toward the hand).
    const hand = limb === 'arms' ? world.get(`hand_${s}`)?.t : null;
    const D = P.map((p, i) => (i + 1 < P.length ? dir(p, P[i + 1]) : hand ? dir(p, hand) : null));
    for (let i = D.length - 1; i >= 0; i--) if (!D[i]) D[i] = D[i - 1];
    // Plane normals at the inner joints: the knee/elbow halves the bend; past it, square to the bone before.
    const N = P.map((_, i) => {
      if (i === 0) return null;
      if (i > 1) return D[i - 1];
      const h = D[0].map((x, k) => x + D[1][k]);
      const l = Math.hypot(...h) || 1;
      return h.map((x) => x / l);
    });
    const other = HINGE_LIMBS[limb].map((j) => index.get(`${j}_${s === 'l' ? 'r' : 'l'}`)).filter((x) => x !== undefined);
    chains.push({ ids: names.map((n) => index.get(n)), P, N, other: new Set(other) });
  }
  const chainOf = new Map();
  for (const c of chains) for (const id of c.ids) chainOf.set(id, c);
  let n = 0;
  for (const m of meshes) for (let v = 0; v < m.pos.length / 3; v++) {
    const acc = influences(m, v);
    if ([...acc.keys()].some((j) => isHand[j])) continue;
    const own = strongest(acc);
    const c = chainOf.get(own);
    if (!c) continue;
    const x = [m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]];
    let seg = 0;
    for (let i = 1; i < c.P.length; i++) {
      const d = (x[0] - c.P[i][0]) * c.N[i][0] + (x[1] - c.P[i][1]) * c.N[i][1] + (x[2] - c.P[i][2]) * c.N[i][2];
      if (d > 0) seg = i;
      else break;
    }
    const target = c.ids[seg];
    let moved = 0;
    for (const [j, w] of [...acc]) if (j !== target && (c.ids.includes(j) || (seg > 0 && c.other.has(j)))) {
      moved += w;
      acc.delete(j);
    }
    if (moved < 1e-4) continue;
    acc.set(target, (acc.get(target) ?? 0) + moved);
    put(m, v, acc);
    n++;
  }
  return n;
}

/**
 * The body part of a look's skin fixes, on meshes in bind space ({ pos, J, W, idx }; J indexes `jointNames`).
 * `parentOf` maps joint name to its parent's name. Returns a short report.
 */
export function fixBodySkin({ meshes, jointNames, parentOf, fix, world = null, hands = {}, log = () => {} }) {
  if (!fix) return null;
  const isHand = jointNames.map((n) => HAND_CHAIN.test(n));
  const report = { hops: 0, clamp: 0, smooth: 0, wrist: 0, hinge: 0 };
  if (fix.wrist && world) for (const s of ['l', 'r']) report.wrist += wristToForearm(meshes, jointNames, world, hands[s], s, fix.wrist);
  const re = fix.smooth ? new RegExp(fix.smooth.joints) : null;
  const near = new Map();
  const within = (a, b) => {
    const k = a * 4096 + b;
    if (!near.has(k)) near.set(k, hopsBetween(jointNames[a], jointNames[b], parentOf));
    return near.get(k);
  };
  for (const m of meshes) {
    const n = m.pos.length / 3;
    const handHeld = (v) => [0, 1, 2, 3].some((q) => m.W[v * 4 + q] > 0 && isHand[m.J[v * 4 + q]]);
    for (let v = 0; v < n; v++) {
      if (handHeld(v)) continue;
      const acc = influences(m, v);
      let changed = false;
      if (fix.hops !== undefined) {
        const own = strongest(acc);
        for (const j of [...acc.keys()]) if (j !== own && within(own, j) > fix.hops) {
          acc.delete(j);
          changed = true;
          report.hops++;
        }
      }
      if (fix.clamp !== undefined) {
        const own = strongest(acc);
        for (const [j, w] of [...acc]) if (j !== own && w < fix.clamp) {
          acc.delete(j);
          changed = true;
          report.clamp++;
        }
      }
      if (changed) put(m, v, acc);
    }
    if (re && m.idx) {
      const { weld, nb } = neighbours(m);
      const passes = fix.smooth.passes ?? 2;
      const chosen = [];
      for (let v = 0; v < n; v++) {
        if (weld[v] !== v || handHeld(v)) continue;
        const own = strongest(influences(m, v));
        if (own !== undefined && re.test(jointNames[own])) chosen.push(v);
      }
      for (let p = 0; p < passes; p++) {
        const next = new Map();
        for (const v of chosen) {
          const mine = influences(m, v);
          const around = [...(nb.get(v) ?? [])];
          if (!around.length) continue;
          const acc = new Map([...mine].map(([j, w]) => [j, w * 0.5]));
          for (const u of around) for (const [j, w] of influences(m, u)) acc.set(j, (acc.get(j) ?? 0) + (0.5 * w) / around.length);
          next.set(v, acc);
        }
        for (const [v, acc] of next) put(m, v, acc);
      }
      // Seam copies take their welded vertex's weights.
      for (let v = 0; v < n; v++) if (weld[v] !== v) for (let q = 0; q < 4; q++) {
        m.J[v * 4 + q] = m.J[weld[v] * 4 + q];
        m.W[v * 4 + q] = m.W[weld[v] * 4 + q];
      }
      report.smooth += chosen.length;
    }
  }
  if (fix.hinge && world) report.hinge = hingeLimbs(meshes, jointNames, world, fix.hinge, isHand);
  log(`skin fixes: ${Object.entries(report).filter(([k]) => fix[k] !== undefined).map(([k, x]) => `${k} ${x}`).join(', ')}`);
  return report;
}
