// Optics by gun (owner, 2026-11-18, "Sights and scopes pass" (2): real optics by gun: red dot or holographic for close
// range, 2-3x for rifles and carbines, a full scope for snipers, each with its own reticle). content/optics.json says
// what each kind of optic is and which gun carries which; this tool checks it against the weapons and the sight fit
// and writes the table the client reads:
//   - every hand-held gun has an entry (`weapons`) or a reason for none (`none`); mounted guns, melee and tools have
//     neither;
//   - `irons` needs a sight fit (tools/content/sight-fit.mjs); a `model` housing needs the weapon's `view.optic`, an
//     `overlay` its `view.zoomFov`; a weapon's own zoom lies inside its kind's range (a zoom is a balance number: it
//     stays in the weapon file, and nothing here changes it);
//   - a `tube` or `frame` housing is built in code on the gun's top: the tool measures where from the model (the
//     mount: the rearmost flat stretch of the top, between the hand and the middle of the gun, that the rest of the gun
//     does not stand in front of), sizes it to the gun, and tests that the line from the eye through the glass is clear;
//   - a `model` or `overlay` kind may bring a scope of its own to stand on guns whose models have none (`scopeModel`:
//     one of our own scope models, its foot on the gun's rail at the weapon's hand-set `mount`); looked through
//     (`model`), the weapon's `view.optic` must be that scope's eyepiece where it stands.
//
//   node tools/content/optics.mjs            write packages/shared/src/content/optics.generated.ts
//   node tools/content/optics.mjs --check    fail when it is out of date or the data is wrong
//   node tools/content/optics.mjs --report   the table: per weapon its optic, zoom and mount
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { aimDepth, boundsOf, firstHit, fitAll, modelTriangles, readWeapons } from './sight-fit.mjs';
import { heightmap, seatAt, topOver } from './gun-top.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MODELS = join(ROOT, 'packages/client/public/models');
export const OPTICS_FILE = join(ROOT, 'content/optics.json');
export const OPTICS_TS = join(ROOT, 'packages/shared/src/content/optics.generated.ts');

/** The hip's vertical field of view (radians): the client's DEFAULT_FOV (view.ts; the client's optics test holds them equal). */
export const HIP_FOV = 1.35;
export const RETICLES = ['none', 'dot', 'ring', 'chevron', 'fine'];
export const HOUSINGS = ['none', 'tube', 'frame', 'magtube', 'model', 'overlay'];
/** Housings built in code on the gun's top (client game/opticHousing.ts): the red dot's tube, the holographic frame, the 2x optic's tube. */
export const BUILT = ['tube', 'frame', 'magtube'];
/** A housing built in code that magnifies: its view is the model optic's frame (client game/opticView.ts), its zoom the kind's `power`. */
export const MAGNIFIED_BUILT = 'magtube';
/** A gun's `hasSight` mark: what its model has of its own (an optical sight or sight box, iron sights only, none). */
export const SIGHT_MARKS = ['optic', 'irons', false];
/**
 * A sight's size from the gun it stands on (owner, 2026-12-10: "many sights are way too large"): a housing built in
 * code is scaled so a red dot's tube (REF_WIDTH across at scale 1) is SIGHT_TO_TOP times the width of the gun's top
 * under it (gun-top.mjs topOver: the top within 8 mm of its highest point), within its mount class's range: a handgun's
 * slide or a long gun's receiver. One scale for every housing the gun may carry (a holographic frame is then ~1.3x the
 * red dot's width, the 2x optic's objective ~0.95x).
 */
export const REF_WIDTH = 0.039;
export const SIGHT_TO_TOP = 1.5;
export const CLASS_SCALE = { handgun: [0.55, 0.75], long: [0.6, 1.1] };
/** The scale of a housing on a gun whose top is `width` wide (m); `long`: a long gun (else a handgun). */
export const sightScale = (width, long) => round(clamp((SIGHT_TO_TOP * width) / REF_WIDTH, ...CLASS_SCALE[long ? 'long' : 'handgun']), 100);
/** A housing's foot (width, length at scale 1: client game/opticHousing.ts), which must rest on the gun. */
export function footOf(glass, housing) {
  // (A holographic frame stands on a rail clamp as wide as the 2x optic's foot: opticHousing.ts FRAME_FOOT.)
  if (housing === 'frame') return { w: 0.026, l: glass.length * 0.9 };
  return { w: housing === 'magtube' ? 0.026 : 0.024, l: (glass.foot ?? glass.length) * (housing === 'magtube' ? 0.92 : 0.9) };
}
/** A foot is seated when at least this share of it is within 3 mm of the gun, and hangs off the top over at most AIR_MOST (a clamp a millimetre or two wider than a narrow top). */
const SEATED_LEAST = 0.45;
const AIR_MOST = 0.15;
/** The top under a housing's foot may vary this much (m): rails, ribs and seams. */
const FLAT = 0.006;
/** Cell of the top profile (m). */
const CELL = 0.002;
/** A scope model's eyepiece (`scopeModel.eye`, scaled to its mount) and the weapon's `view.optic.eye` may differ this much (m). */
const EYEPIECE_SLACK = 0.002;

/**
 * Where a kind's scope model (`scopeModel`: { model, foot, eye?, radius? } at scale 1, +Z forward) puts its eyepiece on a
 * gun whose `mount` ({ at, scale }) stands its foot: model space as `view.muzzleAt`.
 */
export function scopeEyepiece(scope, mount) {
  if (!scope.eye) return null;
  return { eye: [0, 1, 2].map((i) => round(mount.at[i] + (scope.eye[i] - scope.foot[i]) * mount.scale, 1e4)), radius: round(scope.radius * mount.scale, 1e4) };
}

/** The eye's distance behind a 2x optic's eyepiece (m): the client's DEFAULT_RELIEF (game/opticView.ts). */
const EYE_RELIEF = 0.12;

/** Scope feel's numbers (content/optics.json `feel`) and the range each may take. */
export const FEEL_KEYS = [
  ['sway', 0, 0.02],
  ['swayHeld', 0, 1],
  ['swaySpent', 1, 5],
  ['settle', 0, 2],
  ['breathSeconds', 0.5, 30],
  ['recoverSeconds', 0.5, 30],
  ['readyAt', 0.05, 1],
];
/** Zoom steps: shares of the aimed field of view, the first 1 (the zoom the gun comes up at), each smaller than the last. */
export const stepsOk = (s) => Array.isArray(s) && s.length >= 1 && s.length <= 4 && s[0] === 1 && s.every((v, i) => v >= 0.2 && v <= 1 && (i === 0 || v < s[i - 1]));

const round = (v, k = 1e5) => Math.round(v * k) / k || 0;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Magnification over the hip view of a vertical field of view (radians). */
export const magOf = (fov) => Math.tan(HIP_FOV / 2) / Math.tan(fov / 2);

/** Why a weapon needs no optic entry by its own nature (null: it is aimed in the hand). */
export function byNature(w) {
  if (w.slot === 0) return 'mounted: never held in the hand';
  if (w.kind === 'melee') return 'melee or a tool: no aiming down sights';
  return null;
}

/**
 * The top of the gun along its length, within `half` of the plane x = `cx`: per cell of z, the highest point.
 * Returns { top: Float64Array, zOf(i), n }.
 */
function topProfile(tris, cx, half, min, max) {
  const n = Math.max(2, Math.ceil((max[2] - min[2]) / CELL) + 1);
  const top = new Float64Array(n).fill(-Infinity);
  for (const [A, B, C] of tris) {
    if (Math.max(A[0], B[0], C[0]) < cx - half || Math.min(A[0], B[0], C[0]) > cx + half) continue;
    const L = Math.max(Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2]), Math.hypot(C[0] - B[0], C[1] - B[1], C[2] - B[2]));
    const k = Math.min(600, Math.max(1, Math.ceil(L / (CELL / 2))));
    for (let i = 0; i <= k; i++) {
      for (let j = 0; j <= k - i; j++) {
        const [u, v] = [i / k, j / k];
        const x = A[0] + (B[0] - A[0]) * u + (C[0] - A[0]) * v;
        if (x < cx - half || x > cx + half) continue;
        const y = A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v;
        const z = A[2] + (B[2] - A[2]) * u + (C[2] - A[2]) * v;
        const c = Math.round((z - min[2]) / CELL);
        if (y > top[c]) top[c] = y;
      }
    }
  }
  return { top, n, zOf: (i) => min[2] + i * CELL };
}

/**
 * Where a code-built housing stands on a gun: `at` (model space as `view.muzzleAt`: the middle of its foot, on the
 * gun's top) and `scale`. The foot wants a flat stretch of the top; of those between the hand and the middle of
 * the gun, the rearmost (nearest the eye: the biggest window) whose window nothing ahead of it stands in.
 * `glass`: the kind's { rise, half, length } at scale 1. Null when the gun has no such stretch.
 */
export function fitMount(tris, { grip, muzzle, glass, housing = 'tube', long = true }, hm = heightmap(tris)) {
  const [min, max] = boundsOf(tris);
  const foot0 = footOf(glass, housing);
  const span = (z0, z1, cx, half) => {
    const { top, n } = topProfile(tris, cx, half, min, max);
    let hi = -Infinity;
    for (let i = Math.max(0, Math.floor((z0 - min[2]) / CELL)); i <= Math.min(n - 1, Math.ceil((z1 - min[2]) / CELL)); i++) if (top[i] > hi) hi = top[i];
    return hi;
  };
  const from = Math.max(min[2] + foot0.l * 0.6, grip[2]);
  const to = Math.min(max[2] - foot0.l * 0.6, (grip[2] + muzzle[2]) / 2 + 0.06);
  let best = null;
  for (let z = from; z <= to; z += CELL) {
    // The top here: its width sizes the sight, its middle centres it.
    const top = topOver(hm, z, (foot0.l * CLASS_SCALE.long[1]) / 2);
    if (!top) continue;
    const scale = sightScale(top.width, long);
    const cx = round(top.mid, 1e3);
    const seat = seatAt(hm, cx, z, foot0.w * scale, foot0.l * scale);
    if (!seat || seat.seated < SEATED_LEAST || seat.air > AIR_MOST) continue;
    // Nothing ahead may stand in the lower half of the window (the glass's middle and up stay clear of the gun).
    const ahead = span(z + (foot0.l * scale) / 2, max[2], cx, glass.half[0] * scale * 0.6);
    const sill = seat.y + (glass.rise - glass.half[1] * 0.5) * scale;
    const at = [cx, round(seat.y), round(z)];
    if (ahead <= sill) return { at, scale };
    if (!best || seat.y > best.at[1]) best = { at, scale, blocked: true };
  }
  return best;
}

/**
 * A hand-set mount (content/optics.json `mount`: its `at` read off the model by a person, the z and the stretch it
 * names) seated as the fit seats one: the top's middle at that z for x, the highest point under the foot for y, the
 * scale from the top's width unless the entry gives its own. Returns { at, scale, moved } (`moved`: how far the seat
 * moved the hand-set point, m), or null off the gun.
 */
export function seatMount(hm, hand, glass, housing, long) {
  const foot0 = footOf(glass, housing);
  const z = hand.at[2];
  const top = topOver(hm, z, (foot0.l * CLASS_SCALE.long[1]) / 2, hand.at[0]);
  if (!top) return null;
  const scale = hand.scale ?? sightScale(top.width, long);
  const cx = round(top.mid, 1e3);
  const seat = seatAt(hm, cx, z, foot0.w * scale, foot0.l * scale);
  if (!seat) return null;
  return { at: [cx, round(seat.y), round(z)], scale, moved: Math.hypot(cx - hand.at[0], seat.y - hand.at[1]) };
}

/**
 * Whether the gun stands in the lower half of a housing's window at `mount` (one mount serves every housing a gun may
 * carry: those after the first are checked where the first stands).
 */
export function blockedAt(tris, mount, glass) {
  const [min, max] = boundsOf(tris);
  const { top, n } = topProfile(tris, mount.at[0], glass.half[0] * mount.scale * 0.6, min, max);
  const from = mount.at[2] + ((glass.foot ?? glass.length) * mount.scale) / 2;
  const sill = mount.at[1] + (glass.rise - glass.half[1] * 0.5) * mount.scale;
  for (let i = Math.max(0, Math.ceil((from - min[2]) / CELL)); i < n; i++) if (top[i] > sill + CELL) return true;
  return false;
}

/**
 * Whether the gun behind a housing at `mount` stands in the lower half of its window as the eye (model z `eyeZ`, on the
 * glass's line) sees it: the lines from the eye to the window above its lowest 15 % must pass over the gun between them.
 */
export function blockedBehind(tris, mount, glass, eyeZ, magnified = false) {
  const [min, max] = boundsOf(tris);
  const { top, n } = topProfile(tris, mount.at[0], glass.half[0] * mount.scale * 0.6, min, max);
  const centre = mount.at[1] + glass.rise * mount.scale;
  if (magnified) {
    // A 2x optic is looked through from its eyepiece (the tube's rear end), at the client's relief (game/opticView.ts
    // DEFAULT_RELIEF): nothing of the gun may stand over the eyepiece's lowest 15 % between the eye and the tube's rings.
    const eyepiece = mount.at[2] - (glass.length * mount.scale) / 2;
    const floor = centre - glass.half[1] * mount.scale * 0.7;
    const to = mount.at[2] - ((glass.foot ?? glass.length) * mount.scale) / 2;
    for (let i = 0; i < n; i++) {
      const z = min[2] + i * CELL;
      if (z >= eyepiece - EYE_RELIEF && z < to && top[i] > floor) return true;
    }
    return false;
  }
  // (Behind the housing the gun is near the eye and reads large: only the window's lowest 15 % may be covered.)
  const sill = mount.at[1] + (glass.rise - glass.half[1] * 0.7) * mount.scale;
  const to = mount.at[2] - ((glass.foot ?? glass.length) * mount.scale) / 2;
  for (let i = 0; i < n; i++) {
    const z = min[2] + i * CELL;
    if (z >= to || z <= eyeZ) continue;
    const y = centre + ((sill - centre) * (z - eyeZ)) / (mount.at[2] - eyeZ);
    if (top[i] > y) return true;
  }
  return false;
}

/**
 * Where the eye sits behind a 1x glass built on a long gun (owner, 2026-11-23, "that scope tho": a red dot drawn three
 * times its size filled the middle of the screen, the gun's rear a big black shape under it). The gun used to stand
 * wholly ahead of the eye (its rear end STOCK_AHEAD of it, as an unfitted gun), the glass 0.5-0.65 m off, so the view
 * drew the gun up to PICTURE_MAX times larger about the aim to bring the window to GLASS_SHARE of the screen: the housing,
 * its mount and the receiver behind it all grew with it. Now the eye comes to the glass, as it does to a real one: the
 * glass as near as it may be (from EYE_NEAREST) while nothing of the gun within NEAR_BAND of the eye shows in the aimed
 * view (the camera's near plane cuts what is nearer than 0.1 m: it must be out of the picture), the sight picture making
 * up the rest of the window's size. Returns the eye's model z (the glass's line is the view's axis), or null when no
 * place nearer than the gun's rear end STOCK_AHEAD works.
 * `glasses`: each 1x built kind's { rise, half } (at scale 1) the gun may carry; the eye must suit all of them.
 */
export const EYE_NEAREST = 0.3;
/** Points of the gun this near the eye (m, along the view) must be out of the aimed view: the near plane (0.1 m) and a margin for the kick. */
export const NEAR_BAND = 0.16;
/** The aimed view's vertical field of view (the hip's 1.35 × the sights' 0.72) and the narrowest screen it is drawn on. */
const AIM_TAN = Math.tan((HIP_FOV * 0.72) / 2);
const NARROW_ASPECT = 1.25;
/** The client's sight picture (game/optics.ts GLASS_SHARE, PICTURE_MAX): the window's half-height brought to this share of the screen's. */
const GLASS_SHARE = 0.13;
const PICTURE_MAX = 2;
const EYE_STEP = 0.005;

/** Points over a model's triangles, `step` apart (m). */
export function surfacePoints(tris, step = 0.004) {
  const out = [];
  for (const [A, B, C] of tris) {
    const L = Math.max(Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2]), Math.hypot(C[0] - B[0], C[1] - B[1], C[2] - B[2]));
    const n = Math.min(200, Math.max(1, Math.ceil(L / step)));
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= n - i; j++) {
        const [u, v] = [i / n, j / n];
        out.push([A[0] + (B[0] - A[0]) * u + (C[0] - A[0]) * v, A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v, A[2] + (B[2] - A[2]) * u + (C[2] - A[2]) * v]);
      }
    }
  }
  return out;
}

/** The client's sight picture for a glass of half-height `hh` at `depth` (m): optics.ts pictureScale. */
export const pictureAt = (hh, depth) => Math.max(1, Math.min(PICTURE_MAX, GLASS_SHARE / (hh / depth / AIM_TAN)));

/** Whether any of `pts` near the eye (model z `eyeZ`, at `eyeX`, `eyeY`) shows in the aimed view drawn `picture` times larger. */
export function nearShows(pts, eyeX, eyeY, eyeZ, picture) {
  for (const p of pts) {
    const d = p[2] - eyeZ;
    if (d <= -0.03 || d >= NEAR_BAND) continue;
    const dd = Math.max(d, 0.1);
    if ((picture * Math.abs(p[1] - eyeY)) / dd < AIM_TAN * 1.02 && (picture * Math.abs(p[0] - eyeX)) / dd < AIM_TAN * NARROW_ASPECT) return true;
  }
  return false;
}

/**
 * How low a sight's glass may stand on this gun (scale-1 m over its foot, its kind's `rise` the most): a red dot sits
 * almost flush, on a plate, and a 2x tube on short solid risers, unless the gun ahead of it or behind it would then stand in
 * its window or in the line through it, or its tube would touch the gun under it (lead review, 2026-12-10: "handgun red
 * dots stand on a tall mast", "a pole under a scope reads as broken"). The holographic box keeps its own height.
 */
export const LOWEST_OVER = { tube: 0.0045, magtube: 0.006, plate: 0.004 };
export function lowestRise(tris, hm, mount, glass, housing, eyeZ, far) {
  if (!(housing in LOWEST_OVER)) return glass.rise;
  const s = mount.scale;
  const r = glass.half[1];
  // The tube's widest radius: a red dot's tube with its rims, a 2x tube's objective bell.
  const out = housing === 'plate' ? r : housing === 'tube' ? r + 0.0025 + 0.002 : (r + 0.0028) * 1.3;
  const len = glass.length * s;
  let under = -Infinity;
  for (let z = mount.at[2] - len / 2; z <= mount.at[2] + len / 2; z += CELL) for (let x = mount.at[0] - out * s; x <= mount.at[0] + out * s; x += CELL) under = Math.max(under, hm.at(x, z));
  const least = Math.max(out + LOWEST_OVER[housing], (under - mount.at[1]) / s + out + 0.0015);
  for (let rise = round(least, 1000); rise < glass.rise; rise = round(rise + 0.001, 1000)) {
    const g = { ...glass, rise };
    const line = { eye: [mount.at[0], mount.at[1] + rise * s, eyeZ], glass: [mount.at[0], mount.at[1] + rise * s, mount.at[2]] };
    if (blockedAt(tris, mount, g)) continue;
    if (blockedBehind(tris, mount, g, eyeZ, housing === MAGNIFIED_BUILT)) continue;
    if (firstHit(tris, line.eye, [line.glass[0], line.glass[1], far]) !== null) continue;
    return rise;
  }
  return glass.rise;
}

/** The eye this near a long gun's 1x glass at most (m), and its window at least this share of the screen's at full aim. */
export const EYE_FARTHEST = 0.45;
export const WINDOW_LEAST = 0.105;
/** Whether an eye fitted at `eye` suits every 1x glass on `mount`: near enough, its window large enough. */
export function eyeSuits(eye, mount, ones, held = false) {
  if (eye === null) return false;
  const depth = mount.at[2] - eye;
  return (held || depth < EYE_FARTHEST) && ones.every((k) => (k.glass.half[1] * mount.scale * pictureAt(k.glass.half[1] * mount.scale, depth)) / depth / AIM_TAN > WINDOW_LEAST);
}

export function fitEye(pts, min, mount, glasses, viewOffsetZ) {
  const glassZ = mount.at[2];
  // The glass's depth as the gun stood before: its rear end STOCK_AHEAD of the eye (sight-fit.mjs aimDepth).
  const far = glassZ + aimDepth(viewOffsetZ, min[2]);
  for (let depth = EYE_NEAREST; depth < far - 1e-9; depth += EYE_STEP) {
    const eyeZ = glassZ - depth;
    if (glasses.every((g) => !nearShows(pts, mount.at[0], mount.at[1] + g.rise * mount.scale, eyeZ, pictureAt(g.half[1] * mount.scale, depth)))) return round(eyeZ);
  }
  return null;
}

/** The eye point and the glass's middle of a mounted optic (model space), as the client places them (game/optics.ts). */
export function mountedLine(w, min, mount, glass) {
  const y = mount.at[1] + glass.rise * mount.scale;
  return { eye: [mount.at[0], y, -aimDepth(w.view.viewOffset[2], min[2])], glass: [mount.at[0], y, mount.at[2]] };
}

export function readOpticsFile() {
  return JSON.parse(readFileSync(OPTICS_FILE, 'utf8'));
}

/** Every weapon's optics from content/optics.json, checked; `problems` says what is wrong. */
export async function buildOptics(file = readOpticsFile(), weapons = readWeapons()) {
  const problems = [];
  const { fits } = await fitAll();
  const kinds = file.kinds ?? {};
  for (const [id, k] of Object.entries(kinds)) {
    const at = `content/optics.json: kind ${id}`;
    if (typeof k.name !== 'string' || !k.name) problems.push(`${at} needs a name`);
    if (!RETICLES.includes(k.reticle)) problems.push(`${at}: reticle ${k.reticle} is not one of ${RETICLES.join(', ')}`);
    if (!HOUSINGS.includes(k.housing)) problems.push(`${at}: housing ${k.housing} is not one of ${HOUSINGS.join(', ')}`);
    const built = BUILT.includes(k.housing);
    const own = k.housing === 'model' || k.housing === 'overlay';
    const power = k.housing === MAGNIFIED_BUILT;
    const magnified = own || power;
    if (own ? !(Array.isArray(k.mag) && k.mag.length === 2 && k.mag[0] >= 1 && k.mag[1] > k.mag[0]) || k.adsFov !== undefined || k.power !== undefined : power ? !(k.power >= 1.5 && k.power <= 4) || k.adsFov !== undefined || k.mag !== undefined : !(k.adsFov > 0.3 && k.adsFov <= 1) || k.mag !== undefined || k.power !== undefined)
      problems.push(`${at}: ${own ? 'a magnified optic gives `mag` [least, most]' : power ? 'a magnified optic built in code gives `power` (its zoom over the hip view, 1.5-4)' : 'sights at 1x give `adsFov` (a share of the hip field of view)'}, and only that`);
    if (built && !(k.glass && k.glass.rise > 0 && Array.isArray(k.glass.half) && k.glass.half[0] > 0 && k.glass.half[1] > 0 && k.glass.length > 0 && k.glass.rise > k.glass.half[1] && (k.glass.foot === undefined || (k.glass.foot > 0 && k.glass.foot <= k.glass.length)))) problems.push(`${at}: a housing built in code needs glass { rise, half: [w, h], length, foot? }, the window clear of its foot`);
    if (built && !power && !(k.mark && k.mark.dot > 0 && k.mark.dot < 0.006 && (k.reticle !== 'ring' || (k.mark.ring > k.mark.dot && k.mark.ring < 0.05)))) problems.push(`${at}: its reticle needs mark { dot${k.reticle === 'ring' ? ', ring' : ''} } (tangents of the angle at the eye; a dot under 0.006)`);
    if (power && (k.mark || (k.reticle !== 'chevron' && k.reticle !== 'fine'))) problems.push(`${at}: a magnified optic built in code draws the HUD's reticle (chevron or fine) with holdover marks: no mark on a glass`);
    if (!built && (k.glass || k.mark)) problems.push(`${at}: only a housing built in code has glass and a mark`);
    if (magnified ? !stepsOk(k.steps) : k.steps !== undefined) problems.push(`${at}: ${magnified ? 'a magnified optic gives `steps`: its zoom steps as shares of the aimed field of view, the first 1, each smaller than the last, none under 0.2' : 'only a magnified optic has zoom steps'}`);
    if (power && (k.steps?.length ?? 0) > 1) problems.push(`${at}: a magnified optic built in code has one zoom: \`steps\` [1]`);
    if (k.scopeModel !== undefined) {
      const sm = k.scopeModel;
      const v3 = (a) => Array.isArray(a) && a.length === 3 && a.every((v) => typeof v === 'number');
      if (!own) problems.push(`${at}: only a scope looked through (\`model\`) or the full-screen scope (\`overlay\`) stands a scope model on the gun`);
      if (typeof sm.model !== 'string' || !existsSync(join(MODELS, sm.model))) problems.push(`${at}: its scopeModel.model (${sm.model}) is not a built model under packages/client/public/models`);
      else {
        const held = { medium: sm.model.replace(/\.glb$/, '.medium.glb'), high: sm.model.replace(/\.glb$/, '.high.glb') };
        if (existsSync(join(MODELS, held.medium)) && existsSync(join(MODELS, held.high))) sm.held = held;
      }
      if (!v3(sm.foot)) problems.push(`${at}: a scopeModel needs \`foot\` [x, y, z]: the middle of its base's underside at scale 1, which stands on the gun's mount`);
      if (k.housing === 'model' && !(v3(sm.eye) && sm.radius > 0)) problems.push(`${at}: a scope model looked through needs \`eye\` [x, y, z] (its eyepiece's middle at scale 1) and \`radius\` (its clear glass)`);
      if (k.housing === 'overlay' && (sm.eye !== undefined || sm.radius !== undefined)) problems.push(`${at}: the full-screen scope is not looked through: its scope model needs no eye or radius`);
    }
  }
  const feel = file.feel ?? {};
  for (const [key, lo, hi] of FEEL_KEYS) if (!(feel[key] >= lo && feel[key] <= hi)) problems.push(`content/optics.json: feel.${key} must be a number from ${lo} to ${hi}`);
  const out = {};
  const none = {};
  const report = [];
  for (const w of weapons) {
    const own = byNature(w);
    const entry = file.weapons?.[w.id];
    const reason = file.none?.[w.id];
    if (own) {
      none[w.id] = own;
      if (entry || reason) problems.push(`content/optics.json: ${w.id} needs no entry (${own})`);
      continue;
    }
    if (entry && reason) problems.push(`content/optics.json: ${w.id} has both an optic and a reason for none`);
    if (!entry) {
      if (typeof reason !== 'string' || reason.length < 12)
        problems.push(`${w.id} (${w.displayName}) has no optic: give it one in content/optics.json \`weapons\` ({ "default": kind, "allowed": [kinds] }) or a reason under \`none\`, then run node tools/content/optics.mjs and look at it on the sight sheet (?mode=sights; docs/GUNPLAY_SPEC.md §15, "Optics by gun")`);
      else none[w.id] = reason;
      if (reason && (w.view?.zoomFov || w.view?.optic)) problems.push(`content/optics.json: ${w.id} has a scope or an optic of its own (its weapon file), so it cannot be under \`none\``);
      continue;
    }
    const at = `content/optics.json: ${w.id}`;
    const allowed = entry.allowed;
    if (!Array.isArray(allowed) || !allowed.length || new Set(allowed).size !== allowed.length) {
      problems.push(`${at} needs \`allowed\`: the kinds it may carry, each once`);
      continue;
    }
    if (!allowed.includes(entry.default)) problems.push(`${at}: its default (${entry.default}) is not among its allowed optics`);
    // What the model carries of its own (owner, 2026-11-27, "two sights stacked"): a gun shows its own sight or an added
    // one, never both. `optic`: a scope, a red dot or holographic sight, or a sight box of its own: it aims down that
    // (irons, its `window`, its own tube or scope) and no housing is built on it; `irons`: iron sights only (a housing
    // built in code may stand on its top, seated, the sights under it); false: no sights at all.
    const has = entry.hasSight;
    if (!SIGHT_MARKS.includes(has)) problems.push(`${at} needs \`hasSight\`: what the model has of its own: "optic" (a scope, red dot, holographic sight or sight box), "irons" (iron sights only) or false (none), read off the model on the sight sheet (?mode=sights, __sights.inspect)`);
    if (has === 'optic') {
      for (const a of allowed) {
        const k = kinds[a];
        if (k && BUILT.includes(k.housing) && (!entry.window || k.housing === MAGNIFIED_BUILT)) problems.push(`${at}: its model has a sight of its own (hasSight "optic"), so it cannot also carry a code-built ${a} (two sights stacked): aim down its own sight (irons, or a \`window\` on it) and leave the ${a} out of \`allowed\``);
      }
    }
    if (entry.window && has !== 'optic') problems.push(`${at}: a \`window\` is the model's own sight: mark it hasSight "optic"`);
    if (w.view?.optic && has !== 'optic' && !kinds[entry.default]?.scopeModel) problems.push(`${at}: it aims through its model's own tube: mark it hasSight "optic"`);
    if (has === false && fits[w.id]) problems.push(`${at}: it has a sight fit (content/sight-fit.json), so its model has sights: hasSight "irons" or "optic"`);
    if (allowed.some((a) => kinds[a]?.housing === 'none') && has === false) problems.push(`${at}: iron sights need sights on the model: hasSight "irons" or "optic"`);
    const row = { default: entry.default, allowed: [...allowed] };
    let tris = null;
    let bounds = null;
    let hm = null;
    /** The mount every built housing of this gun stands on (found once). */
    let shared = null;
    for (const id of allowed) {
      const k = kinds[id];
      if (!k) {
        problems.push(`${at}: no optic kind ${id}`);
        continue;
      }
      if (k.housing === 'none' && !fits[w.id]) problems.push(`${at}: iron sights need a sight fit, and this gun has none (content/sight-fit.json)`);
      if (BUILT.includes(k.housing) && (w.view?.zoomFov || w.view?.optic)) problems.push(`${at}: it has a scope or an optic of its own in its weapon file, so it cannot also carry a ${id}`);
      if (k.housing === 'model' || k.housing === 'overlay') {
        const own = w.view?.zoomFov ? magOf(w.view.zoomFov) : w.view?.optic?.mag;
        if (!own) problems.push(`${at}: a ${id} needs the weapon's own zoom (\`view.zoomFov\`, or \`view.optic\` for the model's own tube)`);
        else {
          if (own < k.mag[0] || own > k.mag[1]) problems.push(`${at}: its zoom (${own.toFixed(2)}x) is outside a ${id}'s (${k.mag[0]}-${k.mag[1]}x): choose the kind that matches the zoom the gun has (a zoom change is a balance change: content/weapons)`);
          if (allowed.length > 1) problems.push(`${at}: a gun with a zoom of its own carries that optic only, for now`);
          row.mag = round(own, 100);
          if (entry.steps !== undefined) {
            if (!stepsOk(entry.steps)) problems.push(`${at}: \`steps\` are its zoom steps as shares of the aimed field of view: the first 1, each smaller than the last, none under 0.2`);
            else row.steps = [...entry.steps];
          }
          if (w.view?.optic && (row.steps ?? k.steps ?? [1]).length > 1) problems.push(`${at}: the model's own tube has one zoom: give it \`steps\` [1]`);
          if (w.view?.optic && (w.view.optic.reticle ?? 'duplex') !== k.reticle) problems.push(`${at}: its weapon file's view.optic.reticle (${w.view.optic.reticle ?? 'duplex'}) is not the ${id}'s (${k.reticle})`);
        }
        if (k.scopeModel) {
          // A scope of our own stands on the gun's rail: where (its foot's middle) and how large, read off the model by hand.
          const hand = entry.mount;
          if (has === 'optic') problems.push(`${at}: its model has a sight of its own (hasSight "optic"), so it cannot also carry the ${id}'s scope model (two sights stacked)`);
          if (!hand || !Array.isArray(hand.at) || hand.at.length !== 3 || !(hand.scale > 0.4 && hand.scale < 2) || typeof hand.reason !== 'string' || hand.reason.length < 8) problems.push(`${at}: a ${id} stands its scope model on the gun: give it a \`mount\` ({ at: [x, y, z] on the rail, scale, reason }) read off the model`);
          else {
            row.mount = { at: hand.at.map((v) => round(v)), scale: hand.scale, set: true };
            const piece = scopeEyepiece(k.scopeModel, row.mount);
            if (k.housing === 'model' && piece && w.view?.optic) {
              const off = Math.max(...piece.eye.map((v, i) => Math.abs(v - w.view.optic.eye[i])), Math.abs(piece.radius - w.view.optic.radius));
              if (off > EYEPIECE_SLACK) problems.push(`${at}: its view.optic is not the ${id}'s eyepiece where its scope stands: eye ${JSON.stringify(piece.eye)}, radius ${piece.radius} (content/weapons)`);
            }
          }
        }
      }
      if (BUILT.includes(k.housing) && k.housing !== MAGNIFIED_BUILT && entry.window) {
        // The model's own open sight: no housing is built, the glass goes in its window.
        const win = entry.window;
        if (typeof win.reason !== 'string' || win.reason.length < 8 || !Array.isArray(win.at) || win.at.length !== 3 || !Array.isArray(win.half) || !(win.half[0] > 0 && win.half[1] > 0)) problems.push(`${at}: a \`window\` needs \`at\` [x, y, z], \`half\` [w, h] and its reason`);
        else {
          tris ??= await modelTriangles(join(MODELS, w.view.model));
          bounds ??= boundsOf(tris);
          // The model's own glass (`lens`: the z range of a closed sight's lens and body, hidden by the window's clip
          // while aimed) is left out of the line; nothing else may stand in it.
          const lens = win.lens;
          if (lens !== undefined && !(Array.isArray(lens) && lens.length === 2 && lens[0] < lens[1] && lens[0] >= win.at[2])) problems.push(`${at}: a window's \`lens\` is the z range [from, to] of the model's own glass, ahead of the window's \`at\``);
          const clear = lens ? tris.filter((t) => !t.every((p) => p[2] >= lens[0] && p[2] <= lens[1] && Math.abs(p[0] - win.at[0]) <= win.half[0] * 1.6 && Math.abs(p[1] - win.at[1]) <= win.half[1] * 1.6)) : tris;
          if (firstHit(clear, [win.at[0], win.at[1], bounds[0][2] - 1], [win.at[0], win.at[1], bounds[1][2] + 1]) !== null) problems.push(`${at}: the model stands in the line along the barrel through its window's middle (${JSON.stringify(win.at)})`);
          // Every optic it may carry goes in that window: a 1x glass (a red dot's dot or a holographic ring), no housing.
          if (allowed.some((a) => !BUILT.includes(kinds[a]?.housing) || kinds[a]?.housing === MAGNIFIED_BUILT)) problems.push(`${at}: a gun with a sight window of its own carries only 1x glass in it (red dot, holographic)`);
          if (win.round !== undefined && win.round !== true) problems.push(`${at}: a window's \`round\` is true (a round eyepiece: the glass and its clip a disc of the half height) or left out`);
          row.window = { at: win.at.map((v) => round(v)), half: win.half.map((v) => round(v)), ...(win.round ? { round: true } : {}) };
        }
      } else if (BUILT.includes(k.housing) && k.glass && /\.glb$/.test(w.view?.model ?? '')) {
        tris ??= await modelTriangles(join(MODELS, w.view.model));
        bounds ??= boundsOf(tris);
        const [min, max] = bounds;
        const hand = entry.mount;
        if (hand && (typeof hand.reason !== 'string' || hand.reason.length < 8 || !Array.isArray(hand.at) || hand.at.length !== 3)) problems.push(`${at}: a hand-set mount needs \`at\` [x, y, z] and its reason`);
        // One mount serves every housing the gun may carry: the first built one's (its default when that is built),
        // found for that housing; the others are checked standing where it stands.
        const first = !shared;
        if (first) {
          const primary = kinds[[entry.default, ...allowed].find((a) => BUILT.includes(kinds[a]?.housing)) ?? id];
          const long = w.view.hold?.style === 'long';
          hm ??= heightmap(tris);
          if (hand?.at) {
            // A hand-set mount names the stretch: the sight is still sized from the top there and seated on it.
            shared = seatMount(hm, hand, primary.glass, primary.housing, long);
          } else shared = fitMount(tris, { grip: w.view.hold?.grip ?? [0, 0, min[2] + (max[2] - min[2]) * 0.3], muzzle: w.view.muzzleAt ?? [0, 0, max[2]], glass: primary.glass, housing: primary.housing, long }, hm);
          if (!shared) {
            problems.push(`${at}: no flat stretch on its top to stand a ${id} on: give it a \`mount\` ({ at, reason }) read off the model, or another optic`);
            shared = { failed: true };
            continue;
          }
          if (shared.blocked) problems.push(`${at}: the gun stands in a ${id}'s window wherever it is mounted (best: ${JSON.stringify(shared.at)}): give it a \`mount\` ({ at, reason }) read off the model, or another optic`);
          row.mount = { at: shared.at.map((v) => round(v)), scale: shared.scale, ...(hand?.at ? { set: true } : {}) };
        }
        if (shared.failed) continue;
        const mount = shared;
        if (!first && !hand?.at && blockedAt(tris, mount, k.glass)) problems.push(`${at}: the gun stands in a ${id}'s window at its mount (${JSON.stringify(mount.at)}, where the first built optic it may carry stands): give it a \`mount\` ({ at, reason }) read off the model, or leave the ${id} out of \`allowed\``);
        const line = mountedLine(w, min, mount, k.glass);
        if (!hand?.at && blockedBehind(tris, mount, k.glass, line.eye[2], k.housing === MAGNIFIED_BUILT)) problems.push(`${at}: the gun behind a ${id} stands in its window as the eye sees it (mount ${JSON.stringify(mount.at)}): give it a \`mount\` ({ at, reason }) read off the model, or leave the ${id} out of \`allowed\``);
        if (firstHit(tris, line.eye, [line.glass[0], line.glass[1], max[2] + 1]) !== null) problems.push(`${at}: the gun stands in the line from the eye through a ${id}'s glass (mount ${JSON.stringify(mount.at)}): give it a \`mount\` ({ at, reason }) read off the model`);
      }
    }
    // Each red dot and 2x tube as low on this gun as its window allows (lowestRise): `mount.rise`, by kind.
    const riseOf = {};
    if (row.mount && !entry.window) {
      tris ??= await modelTriangles(join(MODELS, w.view.model));
      bounds ??= boundsOf(tris);
      hm ??= heightmap(tris);
      const eyeZ = -aimDepth(w.view.viewOffset[2], bounds[0][2]);
      for (const a of allowed) {
        const k = kinds[a];
        if (!k?.glass || !(k.housing in LOWEST_OVER)) continue;
        const r = lowestRise(tris, hm, row.mount, k.glass, k.housing === 'tube' && w.view?.hold?.style !== 'long' ? 'plate' : k.housing, eyeZ, bounds[1][2] + 1);
        if (r < k.glass.rise) riseOf[a] = r;
      }
    }
    const lowered = (a) => (riseOf[a] !== undefined ? { ...kinds[a].glass, rise: riseOf[a] } : kinds[a].glass);
    // A long gun carrying a 1x glass on its top brings the eye to it (fitEye); a handgun is held out at arm's length.
    const ones = allowed.map((a) => kinds[a] && { ...kinds[a], id: a, glass: kinds[a].glass && lowered(a) }).filter((k) => k && BUILT.includes(k.housing) && k.housing !== MAGNIFIED_BUILT && k.glass);
    if (row.mount && ones.length && !entry.window) {
      const hand = entry.mount?.eye;
      if (hand !== undefined && (typeof hand !== 'number' || typeof entry.mount.reason !== 'string')) problems.push(`content/optics.json: ${w.id}: a hand-set \`mount.eye\` is the eye's model z behind the glass, with the mount's reason`);
      else if (hand !== undefined) row.mount.eye = round(hand);
      else if (w.view?.hold?.style === 'long') {
        tris ??= await modelTriangles(join(MODELS, w.view.model));
        bounds ??= boundsOf(tris);
        // (Only the triangles that can come within NEAR_BAND of an eye EYE_NEAREST or more behind the glass.)
        const reach = row.mount.at[2] - EYE_NEAREST + NEAR_BAND;
        const pts = surfacePoints(tris.filter((t) => Math.min(t[0][2], t[1][2], t[2][2]) < reach));
        // A sight sized to a narrow top can sit too low for the eye to come to it past the gun's rear, or show too
        // small a window at the sights: it grows, a step at a time up to its class's largest, until it does both.
        let eye = fitEye(pts, bounds[0], row.mount, ones.map((k) => k.glass), w.view.viewOffset[2]);
        // Lowered glasses come up a millimetre at a time first (back to their kinds' heights at most: the sight stays
        // its size), then the sight grows, a step at a time up to its class's largest.
        while (!eyeSuits(eye, row.mount, ones)) {
          const low = ones.filter((k) => riseOf[k.id] !== undefined);
          if (low.length) {
            for (const k of low) {
              riseOf[k.id] = round(riseOf[k.id] + 0.001, 1000);
              if (riseOf[k.id] >= kinds[k.id].glass.rise) delete riseOf[k.id];
              k.glass = lowered(k.id);
            }
          } else if (!entry.mount?.scale && row.mount.scale < CLASS_SCALE.long[1]) row.mount.scale = round(Math.min(CLASS_SCALE.long[1], row.mount.scale + 0.02), 100);
          else break;
          eye = fitEye(pts, bounds[0], row.mount, ones.map((k) => k.glass), w.view.viewOffset[2]);
        }
        if (eye !== null) row.mount.eye = eye;
      } else if (!entry.mount?.scale) {
        // A handgun held out at arm's length (the eye where the gun puts it): its sight grows until its window suits.
        tris ??= await modelTriangles(join(MODELS, w.view.model));
        bounds ??= boundsOf(tris);
        const eye = -aimDepth(w.view.viewOffset[2], bounds[0][2]);
        while (row.mount.scale < CLASS_SCALE.long[1] && !eyeSuits(eye, row.mount, ones, true)) row.mount.scale = round(Math.min(CLASS_SCALE.long[1], row.mount.scale + 0.02), 100);
      }
    }
    if (row.mount && Object.keys(riseOf).length) row.mount.rise = Object.fromEntries(Object.entries(riseOf).sort());
    // A handgun's red dot is a low plate sight on its slide (lead review, 2026-12-10: "RMR-style"), not a rifle's tube.
    if (row.mount && !entry.window && w.view?.hold?.style !== 'long') row.mount.plate = true;
    out[w.id] = row;
    const k = kinds[row.default];
    if (entry.steps !== undefined && !row.mag) problems.push(`${at}: only a magnified optic has zoom steps`);
    const zooms = row.mag && w.view?.zoomFov ? (row.steps ?? k?.steps ?? [1]).slice(1).map((s) => `${magOf(w.view.zoomFov * s).toFixed(2)}x`) : [];
    report.push(`| ${w.id} | ${k?.name ?? row.default} | ${row.mag ? `${row.mag.toFixed(2)}x${zooms.length ? `, ${zooms.join(', ')} on the wheel` : ''}` : k?.adsFov ? `${magOf(HIP_FOV * k.adsFov).toFixed(2)}x (sights)` : ''} | ${row.allowed.join(', ')} | ${row.mount ? `${JSON.stringify(row.mount.at)} x${row.mount.scale}${row.mount.set ? ' (set by hand)' : ''}${row.mount.eye !== undefined ? `, eye z ${row.mount.eye} (glass ${(row.mount.at[2] - row.mount.eye).toFixed(3)} m off)` : ''}` : row.window ? `the model's own window ${JSON.stringify(row.window.at)}` : '-'} |`);
  }
  for (const id of [...Object.keys(file.weapons ?? {}), ...Object.keys(file.none ?? {})]) if (!weapons.some((w) => w.id === id)) problems.push(`content/optics.json: no weapon ${id}`);
  return { kinds, weapons: out, none, feel, problems, report };
}

const q = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const list = (a) => `[${a.join(', ')}]`;

/** The generated table's TypeScript. */
export function opticsSource({ kinds, weapons, none, feel = {} }) {
  const kindLines = Object.entries(kinds).map(([id, k]) => {
    const parts = [`name: ${q(k.name)}`, `reticle: ${q(k.reticle)}`, `housing: ${q(k.housing)}`];
    if (k.adsFov !== undefined) parts.push(`adsFov: ${k.adsFov}`);
    if (k.mag) parts.push(`mag: ${list(k.mag)}`);
    if (k.power) parts.push(`power: ${k.power}`);
    if (k.steps) parts.push(`steps: ${list(k.steps)}`);
    if (k.glass) parts.push(`glass: { rise: ${k.glass.rise}, half: ${list(k.glass.half)}, length: ${k.glass.length}${k.glass.foot ? `, foot: ${k.glass.foot}` : ''} }`);
    if (k.mark) parts.push(`mark: { dot: ${k.mark.dot}${k.mark.ring ? `, ring: ${k.mark.ring}` : ''} }`);
    const sm = k.scopeModel;
    if (sm) parts.push(`scopeModel: { model: ${q(sm.model)}${sm.held ? `, held: { medium: ${q(sm.held.medium)}, high: ${q(sm.held.high)} }` : ''}, foot: ${list(sm.foot)}${sm.eye ? `, eye: ${list(sm.eye)}, radius: ${sm.radius}` : ''} }`);
    return `  ${id}: { ${parts.join(', ')} },`;
  });
  const weaponLines = Object.keys(weapons)
    .sort()
    .map((id) => {
      const w = weapons[id];
      const parts = [`default: ${q(w.default)}`, `allowed: ${list(w.allowed.map(q))}`];
      if (w.mag) parts.push(`mag: ${w.mag}`);
      if (w.steps) parts.push(`steps: ${list(w.steps)}`);
      if (w.mount) parts.push(`mount: { at: ${list(w.mount.at)}, scale: ${w.mount.scale}${w.mount.eye !== undefined ? `, eye: ${w.mount.eye}` : ''}${w.mount.plate ? ', plate: true' : ''}${w.mount.rise ? `, rise: { ${Object.entries(w.mount.rise).map(([k, v]) => `${k}: ${v}`).join(', ')} }` : ''} }`);
      if (w.window) parts.push(`window: { at: ${list(w.window.at)}, half: ${list(w.window.half)}${w.window.round ? ', round: true' : ''} }`);
      return `  ${q(id)}: { ${parts.join(', ')} },`;
    });
  const noneLines = Object.keys(none)
    .sort()
    .map((id) => `  ${q(id)}: ${q(none[id])},`);
  return `// Generated by tools/content/optics.mjs from content/optics.json, the weapons and the gun models. Do not edit by hand:
// run \`node tools/content/optics.mjs\` (pnpm content:check fails until you do). Loaded with the first weapon drawn in
// first person, not with the menu.

/** The optic kinds (content/optics.json \`kinds\`). */
export type OpticKindId = ${Object.keys(kinds).map(q).join(' | ')};
/** What an optic's aim mark is: none (iron sights), a dot or a ring and dot on its glass, a chevron or a fine crosshair with holdover marks. */
export type OpticReticle = ${RETICLES.map(q).join(' | ')};
/** How it is drawn: the gun's own sights, a housing built in code (a tube, a frame, a magnifying tube), the model's own scope tube (or a scope model stood on it), or the full-screen scope. */
export type OpticHousing = ${HOUSINGS.map(q).join(' | ')};

export interface OpticKind {
  name: string;
  reticle: OpticReticle;
  housing: OpticHousing;
  /** Sights at 1x: the aimed field of view as a share of the hip's. */
  adsFov?: number;
  /** A magnified optic: the least and most magnification over the hip view it covers (each weapon's own is \`WeaponOptics.mag\`). */
  mag?: readonly [number, number];
  /** A magnified optic built in code (\`magtube\`): its zoom over the hip view, the same on every gun that carries it. */
  power?: number;
  /** A magnified optic's zoom steps on the wheel: shares of the weapon's aimed field of view, the first 1 (a weapon may give its own). */
  steps?: readonly number[];
  /** A housing built in code (metres at scale 1): the window's middle over the mount, its half width and height, the housing's length, and its foot's (default: the length). */
  glass?: { rise: number; half: readonly [number, number]; length: number; foot?: number };
  /** Its mark's sizes: tangents of the angle at the eye. */
  mark?: { dot: number; ring?: number };
  /**
   * A scope of our own stood on the guns that carry it (their models have none), its foot on each gun's \`mount\`: the
   * model, its sharper copies for your own hands, its base's middle underneath and, looked through, its eyepiece's
   * middle and clear radius (metres at scale 1, +Z forward).
   */
  scopeModel?: { model: string; held?: { medium: string; high: string }; foot: readonly [number, number, number]; eye?: readonly [number, number, number]; radius?: number };
}

export const OPTIC_KINDS: Readonly<Record<OpticKindId, OpticKind>> = {
${kindLines.join('\n')}
};

/**
 * A weapon's optics: the one it carries by default and those a player may pick for it in their loadout (Profile →
 * Favourite loadout → Optics; docs/GUNPLAY_SPEC.md §15, "Optic choice"). \`mag\`: its own
 * magnification over the hip view (from its weapon file's \`view.zoomFov\` or \`view.optic\`). \`mount\`: where a
 * housing built in code, or its kind's scope model, stands (model space as \`view.muzzleAt\`: the middle of its foot on the gun's top) and its size:
 * every built housing the gun may carry stands there.
 */
export interface WeaponOptics {
  default: OpticKindId;
  allowed: readonly OpticKindId[];
  mag?: number;
  /** Its own zoom steps, where they differ from its kind's. */
  steps?: readonly number[];
  /** \`eye\`: on a long gun carrying a red dot or a holographic sight, the eye's model z behind the glass (the glass's line is the view's axis). */
  /** plate: a handgun's red dot built as a low plate sight. rise: a red dot's or 2x tube's glass height on this gun (scale-1 m over the foot), lower than its kind's (lowestRise). */
  mount?: { at: readonly [number, number, number]; scale: number; eye?: number; rise?: Readonly<Partial<Record<OpticKindId, number>>>; plate?: boolean };
  /** The model's own open sight instead (no housing is built): its window's middle and half width and height. */
  window?: { at: readonly [number, number, number]; half: readonly [number, number]; round?: boolean };
}

/** Per hand-held gun that carries an optic (iron sights included). */
export const WEAPON_OPTICS: Readonly<Record<string, WeaponOptics>> = {
${weaponLines.join('\n')}
};

/** The weapons without one, and why: they keep the aim they had (or never aim: mounted, melee, tools). */
export const OPTIC_NONE: Readonly<Record<string, string>> = {
${noneLines.join('\n')}
};

/**
 * Scope feel for every magnified optic (content/optics.json \`feel\`; the client's game/scopeFeel.ts): the sway's size
 * (radians of real aim), its multiples while holding breath and while out of breath, the seconds its size takes to
 * ease between them, how long a full breath holds, how long an empty one takes to refill, and how full it must be
 * after running out before it can be held again.
 */
export const SCOPE_FEEL = { ${FEEL_KEYS.map(([key]) => `${key}: ${feel[key]}`).join(', ')} } as const;
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await buildOptics();
  if (process.argv.includes('--report')) console.log(['| Weapon | Optic | Zoom | Allowed | Mount |', '|---|---|---|---|---|', ...result.report, '', 'None:', ...Object.keys(result.none).sort().map((id) => `- ${id}: ${result.none[id]}`)].join('\n'));
  const text = opticsSource(result);
  const problems = [...result.problems];
  if (process.argv.includes('--check')) {
    if (!existsSync(OPTICS_TS) || readFileSync(OPTICS_TS, 'utf8') !== text) problems.push('packages/shared/src/content/optics.generated.ts is out of date (run node tools/content/optics.mjs)');
  } else if (!problems.length && !process.argv.includes('--report')) writeFileSync(OPTICS_TS, text);
  for (const p of problems) console.error(p);
  if (problems.length) process.exit(1);
  console.log(`optics: ${Object.keys(result.weapons).length} weapons with an optic, ${Object.keys(result.none).length} without`);
}
