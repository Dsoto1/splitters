// Leg joints re-seated from the skin (`fixes.seat`, on by default for a rigged download).
//
// Meshy's auto-rig places a download's hip joints out at the thighs' outer half and its ankle joints up the shin
// (about 9% of the body's height, against 5.8% on The Dapper's Mixamo skeleton, ahead of the shin's middle). The
// shared clips turn the legs about those joints, so wide hips stood every such body with its feet splayed and a high
// ankle tipped its soles toes up as the foot turned about a point in the shin (owner, 2026-12-01: "fix the skeletons").
// Here, in the download's own pose and before anything else is done to it:
// - each hip joint moves in toward the body's middle until the hips are HIP_SHARE of the leg's length apart, but no
//   further in than SOCKET of the way across its thigh (the thigh's slice just below the joint, from the inside) nor
//   by more than HIP_MOVE of its own distance from the middle (a broad body keeps broad hips), both sides alike;
// - each ankle joint goes down to ANKLE_AT of the body's height above its sole, in the middle of the shin: on the line
//   through the shin's centres a little above it (so a shoe's front doesn't pull it forward), and the skin the foot
//   held above its new place (eased over BAND either side) goes to the shin.
// Only a joint past its limit (hips more than HIP_MAX of the leg apart, an ankle higher than ANKLE_MAX) moves: a body
// already rigged on a human-like skeleton (The Dapper's) is left as it is. The skin doesn't move at rest: only the
// joints' places change, and the build skins each vertex from where the download holds it (its bind matrices), so the
// re-posing and the rig's joints follow the new places.

/** Hips wider apart than this share of the leg's length (hip to knee to ankle) are moved in. Dapper's 0.15; Meshy's 0.25-0.42. */
export const HIP_MAX = 0.21;
/** ...to this share. */
export const HIP_SHARE = 0.19;
/** ...but no further in than this share of the way across the thigh from its inside. */
export const SOCKET = 0.35;
/** (A thigh's slice counts at most this share of the body's height wide: wider is a coat or a skirt round it.) */
export const THIGH_WIDE = 0.12;
/** ...nor by more than this share of the joint's own distance from the middle. */
export const HIP_MOVE = 0.4;
/** Ankles higher than this share of the body's height above their sole come down... */
export const ANKLE_MAX = 0.07;
/** ...to this share (The Dapper's 0.058). */
export const ANKLE_AT = 0.06;
/** Half the height (share of the body's) over which the skin the foot held is eased to the shin about the new ankle. */
export const BAND = 0.015;

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/**
 * Re-seat the hip and ankle joints of a rigged download. `count` vertices at `at(v)` (world, the download's pose),
 * skinned by `J`/`W` (four influences, changed in place); `rest` the joints' world places (changed in place);
 * `rigOf` each joint's rig name (thigh_l, calf_l, foot_l, ball_l, ...). `opts` `{ hips, ankles }` (false skips one).
 * Returns what moved: `{ joint, from, to, why }` for each moved joint, and `measured` (the shares before).
 */
export function seatLegs({ count, at, J, W, rest, rigOf, opts = {} }) {
  const pos = Array.from({ length: count }, (_, v) => at(v));
  let lo = Infinity;
  let hi = -Infinity;
  for (const q of pos) (lo = Math.min(lo, q[1])), (hi = Math.max(hi, q[1]));
  const H = hi - lo;
  const idx = (n) => rigOf.indexOf(n);
  const major = (v) => {
    let b = 0;
    for (let k = 1; k < 4; k++) if (W[v * 4 + k] > W[v * 4 + b]) b = k;
    return J[v * 4 + b];
  };
  const majors = pos.map((_, v) => major(v));
  const sides = ['l', 'r'].map((s) => ({ s, thigh: idx(`thigh_${s}`), calf: idx(`calf_${s}`), foot: idx(`foot_${s}`), ball: idx(`ball_${s}`) }));
  const moved = [];
  const measured = {};
  if (sides.some((g) => g.thigh < 0 || g.calf < 0 || g.foot < 0)) return { moved, measured };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const legOf = (g) => dist(rest[g.thigh], rest[g.calf]) + dist(rest[g.calf], rest[g.foot]);
  const leg = (legOf(sides[0]) + legOf(sides[1])) / 2;
  /** The vertices mostly on these joints within `half` of height y. */
  const slice = (joints, y, half) => {
    const out = [];
    for (let v = 0; v < count; v++) if (joints.includes(majors[v]) && Math.abs(pos[v][1] - y) < half) out.push(pos[v]);
    return out;
  };
  const centre = (pts) => {
    const xs = pts.map((p) => p[0]);
    const zs = pts.map((p) => p[2]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
  };

  // Hips: the body's middle is half-way between the two hip joints.
  const [L, R] = sides;
  const apart = dist(rest[L.thigh], rest[R.thigh]) / leg;
  measured.hips = apart;
  if (opts.hips !== false && apart > HIP_MAX) {
    const mid = rest[L.thigh].map((x, k) => (x + rest[R.thigh][k]) / 2);
    const across = rest[L.thigh].map((x, k) => x - mid[k]);
    const half = Math.hypot(across[0], across[2]);
    const dir = [across[0] / half, 0, across[2] / half];
    const outOf = (g) => (p) => (g === L ? 1 : -1) * ((p[0] - mid[0]) * dir[0] + (p[2] - mid[2]) * dir[2]);
    // Where each side's joint may go; both go to the farther of the two, so the hips stay even.
    let to = (HIP_SHARE * leg) / 2;
    for (const g of sides) {
      const out = outOf(g);
      to = Math.max(to, out(rest[g.thigh]) * (1 - HIP_MOVE));
      // The thigh's slice from 3% to 8% of the height below the joint: the socket stays SOCKET of the way across it
      // from its inside (a coat's or a skirt's width counted as a thigh's at most).
      const pts = slice([g.thigh], rest[g.thigh][1] - 0.055 * H, 0.025 * H);
      if (pts.length >= 8) {
        const o = pts.map(out);
        const [inner, outer] = [Math.min(...o), Math.max(...o)];
        to = Math.max(to, inner + SOCKET * Math.min(outer - inner, THIGH_WIDE * H));
      }
    }
    for (const g of sides) {
      const sign = g === L ? 1 : -1;
      const was = rest[g.thigh];
      const by = outOf(g)(was) - to;
      if (by <= 0.002 * H) continue;
      rest[g.thigh] = [was[0] - sign * dir[0] * by, was[1], was[2] - sign * dir[2] * by];
      moved.push({ joint: rigOf[g.thigh], from: was, to: rest[g.thigh], why: `hips ${apart.toFixed(3)} of the leg apart` });
    }
  }

  // Ankles.
  for (const g of sides) {
    const feet = [g.foot, g.ball].filter((j) => j >= 0);
    let sole = Infinity;
    for (let v = 0; v < count; v++) if (feet.includes(majors[v])) sole = Math.min(sole, pos[v][1]);
    if (sole === Infinity) continue;
    const was = rest[g.foot];
    const high = (was[1] - sole) / H;
    measured[`ankle_${g.s}`] = high;
    if (opts.ankles === false || high <= ANKLE_MAX) continue;
    const y = sole + ANKLE_AT * H;
    // The shin's centre line: a straight line fitted through the centres of its slices from 9% to 17% of the height
    // above the sole (above a shoe's front); else straight down the bone from the knee.
    const shin = [g.calf, g.foot];
    const fits = [];
    for (let h = 0.09; h <= 0.171; h += 0.02) {
      const pts = slice(shin, sole + h * H, 0.006 * H);
      if (pts.length >= 6) fits.push([sole + h * H, ...centre(pts)]);
    }
    let xz;
    if (fits.length >= 3) {
      const my = fits.reduce((s, f) => s + f[0], 0) / fits.length;
      const line = [1, 2].map((k) => {
        const m = fits.reduce((s, f) => s + f[k], 0) / fits.length;
        const slope = fits.reduce((s, f) => s + (f[0] - my) * (f[k] - m), 0) / fits.reduce((s, f) => s + (f[0] - my) ** 2, 0);
        return m + slope * (y - my);
      });
      xz = line;
    } else {
      const knee = rest[g.calf];
      const t = (knee[1] - y) / (knee[1] - was[1]);
      xz = [knee[0] + (was[0] - knee[0]) * t, knee[2] + (was[2] - knee[2]) * t];
    }
    const to = [xz[0], y, xz[1]];
    rest[g.foot] = to;
    // The skin the foot held above its new place goes to the shin, eased over BAND either side.
    let handed = 0;
    for (let v = 0; v < count; v++) {
      let kf = -1;
      for (let k = 0; k < 4; k++) if (J[v * 4 + k] === g.foot && W[v * 4 + k] > 0) kf = k;
      if (kf < 0) continue;
      const s = smooth(y - BAND * H, y + BAND * H, pos[v][1]);
      if (s <= 1e-3) continue;
      const give = W[v * 4 + kf] * s;
      let kc = -1;
      for (let k = 0; k < 4; k++) if (J[v * 4 + k] === g.calf && W[v * 4 + k] > 0) kc = k;
      if (kc < 0) {
        if (s >= 0.999) {
          J[v * 4 + kf] = g.calf;
          handed++;
          continue;
        }
        let free = -1;
        for (let k = 0; k < 4; k++) if (k !== kf && !(W[v * 4 + k] > 0)) free = k;
        if (free < 0) {
          free = [0, 1, 2, 3].filter((k) => k !== kf).sort((p, q) => W[v * 4 + p] - W[v * 4 + q])[0];
          W[v * 4 + kf] += W[v * 4 + free];
        }
        J[v * 4 + free] = g.calf;
        W[v * 4 + free] = 0;
        kc = free;
      }
      W[v * 4 + kf] -= give;
      W[v * 4 + kc] += give;
      handed++;
    }
    moved.push({ joint: rigOf[g.foot], from: was, to, why: `ankle ${high.toFixed(3)} of the height above its sole`, handed });
  }
  return { moved, measured, height: H };
}
