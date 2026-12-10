// Attachment fit audit (owner, 2026-12-10: "many sights are way too large or not properly aligned or attached
// properly"; docs/ATTACHMENTS_FIT.md): every gun with every sight, muzzle, grip and magazine it can take, measured
// against the gun's own model. Reads the generated tables (optics.generated.ts, attachments.generated.ts) the game
// reads, so it measures what is drawn.
//
//   node tools/content/attach-audit.mjs              print the table
//   node tools/content/attach-audit.mjs --json F     also write every measure to F
//   node tools/content/attach-audit.mjs --md         the table as docs/ATTACHMENTS_FIT.md's rows
//
// Verdicts (thresholds below): `ok`, `too big` (the sight's body much wider than the gun's top under it, or a muzzle
// device much wider than the barrel), `off-centre` (its middle off the top's or the bore's middle), `floating` (its
// foot clear of the gun: no part of it touches), `sunk` (the gun stands up inside its body), `wrong place` (its foot
// hangs off the gun's top, or it stands over the stock behind the grip on a long gun).
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { modelTriangles, readWeapons } from './sight-fit.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MODELS = join(ROOT, 'packages/client/public/models');

/** Heightmap cell (m). */
const CELL = 0.001;

/**
 * The gun's top and bottom seen from above: per (x, z) cell the highest and lowest point of the model there.
 * Triangles are filled cell by cell (their plane's height at the cell's middle) and their corners and edges sampled
 * (so walls seen edge-on count too).
 */
export function heightmap(tris) {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const p of t) {
    x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
    z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]);
  }
  const nx = Math.ceil((x1 - x0) / CELL) + 1;
  const nz = Math.ceil((z1 - z0) / CELL) + 1;
  const top = new Float32Array(nx * nz).fill(-Infinity);
  const bot = new Float32Array(nx * nz).fill(Infinity);
  const put = (x, y, z) => {
    const i = Math.round((x - x0) / CELL);
    const k = Math.round((z - z0) / CELL);
    if (i < 0 || k < 0 || i >= nx || k >= nz) return;
    const c = k * nx + i;
    if (y > top[c]) top[c] = y;
    if (y < bot[c]) bot[c] = y;
  };
  for (const [A, B, C] of tris) {
    // Edges, sampled every half cell.
    for (const [P, Q] of [[A, B], [B, C], [C, A]]) {
      const n = Math.min(2000, Math.max(1, Math.ceil(Math.hypot(Q[0] - P[0], Q[2] - P[2]) / (CELL / 2))));
      for (let s = 0; s <= n; s++) put(P[0] + ((Q[0] - P[0]) * s) / n, P[1] + ((Q[1] - P[1]) * s) / n, P[2] + ((Q[2] - P[2]) * s) / n);
    }
    // The inside, cell by cell.
    const det = (B[0] - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (B[2] - A[2]);
    if (Math.abs(det) < 1e-12) continue;
    const i0 = Math.max(0, Math.floor((Math.min(A[0], B[0], C[0]) - x0) / CELL));
    const i1 = Math.min(nx - 1, Math.ceil((Math.max(A[0], B[0], C[0]) - x0) / CELL));
    const k0 = Math.max(0, Math.floor((Math.min(A[2], B[2], C[2]) - z0) / CELL));
    const k1 = Math.min(nz - 1, Math.ceil((Math.max(A[2], B[2], C[2]) - z0) / CELL));
    for (let k = k0; k <= k1; k++) {
      const z = z0 + k * CELL;
      for (let i = i0; i <= i1; i++) {
        const x = x0 + i * CELL;
        const u = ((x - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (z - A[2])) / det;
        const v = ((B[0] - A[0]) * (z - A[2]) - (x - A[0]) * (B[2] - A[2])) / det;
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        const y = A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v;
        const c = k * nx + i;
        if (y > top[c]) top[c] = y;
        if (y < bot[c]) bot[c] = y;
      }
    }
  }
  const at = (x, z) => {
    const i = Math.round((x - x0) / CELL);
    const k = Math.round((z - z0) / CELL);
    return i < 0 || k < 0 || i >= nx || k >= nz ? -Infinity : top[k * nx + i];
  };
  const under = (x, z) => {
    const i = Math.round((x - x0) / CELL);
    const k = Math.round((z - z0) / CELL);
    return i < 0 || k < 0 || i >= nx || k >= nz ? Infinity : bot[k * nx + i];
  };
  return { at, under, x0, x1, z0, z1 };
}

/**
 * The gun's top across the barrel at z: from the middle (x = `cx`) out each way while the top stays within `drop`
 * of the top at the middle (a rail's or a slide's flat). Returns { lo, hi, y } (x extent and the top's height).
 */
export function topAcross(hm, z, cx = 0, drop = 0.004) {
  // The middle's top: the highest within 3 mm of the middle (a rail's slots and seams).
  let y = -Infinity;
  for (let x = cx - 0.003; x <= cx + 0.003; x += CELL) y = Math.max(y, hm.at(x, z));
  if (y === -Infinity) return null;
  let lo = cx;
  let hi = cx;
  while (lo - CELL > hm.x0 && hm.at(lo - CELL, z) >= y - drop) lo -= CELL;
  while (hi + CELL < hm.x1 && hm.at(hi + CELL, z) >= y - drop) hi += CELL;
  return { lo, hi, y };
}

/** Median of a list (null when empty). */
const median = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((p, q) => p - q);
  return s[Math.floor(s.length / 2)];
};

/**
 * What a sight's housing is at scale 1 (client game/opticHousing.ts, measured from its parts): its foot (width, length:
 * what stands on the gun), its body (width, length, top over the foot), and the lowest part of the body over the foot
 * that the gun may not stand in (`clear`: under it a riser or open air the gun may fill).
 */
export function housingShape(kind) {
  const g = kind.glass;
  if (kind.housing === 'tube') {
    const out = g.half[1] + 0.0025;
    return { footW: 0.024, footL: g.length * 0.9, bodyW: out * 2, bodyL: g.length, top: g.rise + out, clear: g.rise - out };
  }
  if (kind.housing === 'frame') {
    const w = g.half[0] * 2 + 0.009;
    return { footW: w, footL: g.length, bodyW: w, bodyL: g.length, top: g.rise + g.half[1] + 0.0045, clear: 0.0 };
  }
  if (kind.housing === 'magtube') {
    const wall = g.half[1] + 0.0028;
    return { footW: 0.026, footL: (g.foot ?? g.length) * 0.92, bodyW: wall * 2.6, bodyL: g.length, top: g.rise + wall, clear: g.rise - wall };
  }
  return null;
}

/** A scope model's shape at scale 1, measured from its triangles about its foot. */
export function scopeShape(tris, foot) {
  let [bx0, bx1, by1, bz0, bz1] = [Infinity, -Infinity, -Infinity, Infinity, -Infinity];
  let [fx0, fx1, fz0, fz1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const t of tris) for (const p of t) {
    bx0 = Math.min(bx0, p[0]); bx1 = Math.max(bx1, p[0]); by1 = Math.max(by1, p[1]);
    bz0 = Math.min(bz0, p[2]); bz1 = Math.max(bz1, p[2]);
    if (p[1] < foot[1] + 0.004) {
      fx0 = Math.min(fx0, p[0]); fx1 = Math.max(fx1, p[0]);
      fz0 = Math.min(fz0, p[2]); fz1 = Math.max(fz1, p[2]);
    }
  }
  return { footW: fx1 - fx0, footL: fz1 - fz0, footZ: (fz0 + fz1) / 2 - foot[2], bodyW: bx1 - bx0, bodyL: bz1 - bz0, top: by1 - foot[1], clear: Infinity };
}

/** Thresholds (m or ratios). */
export const LIMITS = {
  /** A sight's body at most this many times the width of the gun's top under it (a red dot on a rail ~1.4, a holographic box ~2). */
  wide: { tube: 1.9, frame: 2.4, magtube: 1.9, model: 2.2 },
  /** Its middle at most this far off the middle of the gun's top. */
  centre: 0.0015,
  /** Its foot touching: the nearest point of the gun under it within this. */
  touch: 0.0015,
  /** Floating: under this share of its foot within `near` of the gun. */
  seated: 0.25,
  near: 0.003,
  /** Sunk: the gun stands this far into its body. */
  sunk: 0.003,
  /** Wrong place: over this share of its foot with no gun under it within 1.5 cm. */
  overhang: 0.2,
};

/** Measure one sight on one gun: `shape` (housingShape or scopeShape), `mount` { at, scale }, the gun's heightmap and its weapon. */
export function measureSight(hm, w, shape, mount, kindId) {
  const s = mount.scale;
  const [mx, my, mz] = mount.at;
  const footL = shape.footL * s;
  const footW = shape.footW * s;
  const zc = mz + (shape.footZ ?? 0) * s;
  const tops = [];
  const centres = [];
  for (let z = zc - footL / 2; z <= zc + footL / 2; z += 0.002) {
    const a = topAcross(hm, z, mx);
    if (!a) continue;
    tops.push(a.hi - a.lo);
    centres.push((a.hi + a.lo) / 2);
  }
  const topW = median(tops) ?? 0;
  const topC = median(centres) ?? 0;
  // The foot against the gun under it.
  let cells = 0;
  let near = 0;
  let air = 0;
  let touch = Infinity;
  for (let z = zc - footL / 2; z <= zc + footL / 2; z += CELL * 2) {
    for (let x = mx - footW / 2; x <= mx + footW / 2; x += CELL) {
      cells++;
      const h = hm.at(x, z);
      if (h < my - 0.015) air++;
      const gap = my - h;
      touch = Math.min(touch, Math.abs(gap));
      if (Math.abs(gap) <= LIMITS.near) near++;
    }
  }
  // The gun inside its body: over the body's footprint, how far the gun's top stands above the body's lowest solid part.
  let into = 0;
  const floor = my + Math.max(0, shape.clear) * s;
  for (let z = mz - (shape.bodyL * s) / 2; z <= mz + (shape.bodyL * s) / 2; z += CELL * 2) {
    for (let x = mx - (shape.bodyW * s) / 2; x <= mx + (shape.bodyW * s) / 2; x += CELL) {
      const h = hm.at(x, z);
      // Under the foot itself the gun is what it stands on (its top is the mount's height); elsewhere it must stay under the body.
      const underFoot = Math.abs(x - mx) <= footW / 2 && Math.abs(z - zc) <= footL / 2;
      const lim = underFoot ? my : shape.clear === Infinity ? my + shape.top * s : floor;
      if (h > lim) into = Math.max(into, h - lim);
    }
  }
  const muzzle = w.view.muzzleAt ?? [0, 0, 0];
  const grip = w.view.hold?.grip ?? null;
  const long = w.view.hold?.style === 'long';
  const m = {
    kind: kindId,
    scale: s,
    bodyW: shape.bodyW * s,
    footW,
    topW,
    ratio: topW > 0 ? (shape.bodyW * s) / topW : Infinity,
    offCentre: Math.max(Math.abs(mx - topC), Math.abs(mx - muzzle[0])),
    touch,
    seated: cells ? near / cells : 0,
    overhang: cells ? air / cells : 1,
    into,
    overBore: my + (shape.glassRise ?? shape.top / 2) * s - muzzle[1],
    behindGrip: long && grip ? grip[2] - (zc + footL / 2) : -1,
  };
  return { ...m, verdict: sightVerdict(m, shape.housing) };
}

export function sightVerdict(m, housing) {
  const v = [];
  if (m.ratio > (LIMITS.wide[housing] ?? 2)) v.push('too big');
  if (m.offCentre > LIMITS.centre) v.push('off-centre');
  if (m.touch > LIMITS.touch || m.seated < LIMITS.seated) v.push('floating');
  if (m.into > LIMITS.sunk) v.push('sunk');
  if (m.overhang > LIMITS.overhang || m.behindGrip > 0) v.push('wrong place');
  return v.length ? v : ['ok'];
}

/**
 * The barrel at the muzzle (the model's cross-section `back` behind `muzzle`'s z): the slice's points within 4 cm of the
 * muzzle point, split into pieces (points within 2.5 mm of each other join), and of those the one whose middle is
 * nearest the muzzle point, by its outline: { w, h, cx, cy } (a front sight or a gas block over the barrel is
 * another piece, so it doesn't stretch or lift the barrel).
 */
export function barrelAt(tris, muzzle, back = 0.002, depth = 0.012) {
  const [za, zb] = [muzzle[2] - back - depth, muzzle[2] - back];
  // Points over the model's surface within the slab, on a 1 mm grid across the barrel.
  const G = 0.001;
  const R = 40;
  const grid = new Uint8Array((2 * R + 1) ** 2);
  const put = (x, y) => {
    const i = Math.round((x - muzzle[0]) / G) + R;
    const j = Math.round((y - muzzle[1]) / G) + R;
    if (i >= 0 && j >= 0 && i <= 2 * R && j <= 2 * R) grid[j * (2 * R + 1) + i] = 1;
  };
  for (const [A, B, C] of tris) {
    if (Math.max(A[2], B[2], C[2]) < za || Math.min(A[2], B[2], C[2]) > zb) continue;
    const L = Math.max(Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2]), Math.hypot(C[0] - B[0], C[1] - B[1], C[2] - B[2]));
    const n = Math.min(300, Math.max(1, Math.ceil(L / (G / 2))));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const [u, v] = [i / n, j / n];
      const z = A[2] + (B[2] - A[2]) * u + (C[2] - A[2]) * v;
      if (z < za || z > zb) continue;
      put(A[0] + (B[0] - A[0]) * u + (C[0] - A[0]) * v, A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v);
    }
  }
  // Pieces (8-connected cells); the barrel is the piece nearest the muzzle point.
  const N = 2 * R + 1;
  const seen = new Uint8Array(grid.length);
  let best = null;
  for (let s = 0; s < grid.length; s++) {
    if (!grid[s] || seen[s]) continue;
    seen[s] = 1;
    const stack = [s];
    let [i0, i1, j0, j1] = [Infinity, -Infinity, Infinity, -Infinity];
    while (stack.length) {
      const c = stack.pop();
      const [i, j] = [c % N, Math.floor(c / N)];
      i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const [a2, b2] = [i + di, j + dj];
        if (a2 < 0 || b2 < 0 || a2 >= N || b2 >= N) continue;
        const k = b2 * N + a2;
        if (grid[k] && !seen[k]) {
          seen[k] = 1;
          stack.push(k);
        }
      }
    }
    const piece = { w: (i1 - i0 + 1) * G, h: (j1 - j0 + 1) * G, cx: muzzle[0] + ((i0 + i1) / 2 - R) * G, cy: muzzle[1] + ((j0 + j1) / 2 - R) * G };
    if (piece.w < 0.003 && piece.h < 0.003) continue;
    // Inside its outline counts as no distance.
    const dx = Math.max(0, Math.abs(piece.cx - muzzle[0]) - piece.w / 2);
    const dy = Math.max(0, Math.abs(piece.cy - muzzle[1]) - piece.h / 2);
    const d = Math.hypot(dx, dy) + 1e-3 * Math.hypot(piece.cx - muzzle[0], piece.cy - muzzle[1]);
    if (!best || d < best.d) best = { ...piece, d };
  }
  return best;
}

/** Muzzle limits: a device at most this many times the barrel's width (a suppressor ~2-2.5x a rifle's barrel), its axis within `centre` of the barrel's. */
export const MUZZLE = { wide: 3.2, centre: 0.002, narrow: 1.0 };

function readTs(file, name) {
  // The generated tables are plain object literals: read them as data (strip types, evaluate the literal).
  const src = readFileSync(file, 'utf8');
  const start = src.indexOf(`export const ${name}`);
  const eq = src.indexOf('= {', start);
  let depth = 0;
  let i = eq + 2;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) break;
  }
  return Function(`return (${src.slice(eq + 2, i + 1)})`)();
}

export async function audit() {
  const kinds = readTs(join(ROOT, 'packages/shared/src/content/optics.generated.ts'), 'OPTIC_KINDS');
  const optics = readTs(join(ROOT, 'packages/shared/src/content/optics.generated.ts'), 'WEAPON_OPTICS');
  const attKinds = readTs(join(ROOT, 'packages/shared/src/content/attachments.generated.ts'), 'ATTACHMENT_KINDS');
  const attGuns = readTs(join(ROOT, 'packages/shared/src/content/attachments.generated.ts'), 'WEAPON_ATTACHMENTS');
  const weapons = new Map(readWeapons().map((w) => [w.id, w]));
  const rows = [];
  const scopes = new Map();
  const cache = new Map();
  const gunOf = async (w) => {
    if (!cache.has(w.id)) {
      const tris = await modelTriangles(join(MODELS, w.view.model));
      cache.set(w.id, { tris, hm: heightmap(tris) });
    }
    return cache.get(w.id);
  };
  for (const [wid, o] of Object.entries(optics)) {
    const w = weapons.get(wid);
    if (!w || !o.mount) continue;
    for (const k of o.allowed) {
      const kind = kinds[k];
      if (!kind) continue;
      let shape = null;
      if (kind.scopeModel) {
        if (!scopes.has(kind.scopeModel.model)) scopes.set(kind.scopeModel.model, scopeShape(await modelTriangles(join(MODELS, kind.scopeModel.model)), kind.scopeModel.foot));
        shape = { ...scopes.get(kind.scopeModel.model), housing: 'model', glassRise: -kind.scopeModel.foot[1] };
      } else if (o.window) continue;
      else {
        const h = housingShape(kind);
        if (!h) continue;
        shape = { ...h, housing: kind.housing, glassRise: kind.glass.rise };
      }
      const { hm } = await gunOf(w);
      rows.push({ gun: wid, name: w.displayName, slot: 'sight', ...measureSight(hm, w, shape, o.mount, k) });
    }
  }
  for (const [wid, slots] of Object.entries(attGuns)) {
    const w = weapons.get(wid);
    if (!w) continue;
    const { tris, hm } = await gunOf(w);
    for (const [slot, g] of Object.entries(slots)) {
      for (const k of g.allowed) {
        const a = attKinds[k];
        const v = [];
        const m = { gun: wid, name: w.displayName, slot, kind: k, scale: g.scale };
        if (slot === 'muzzle') {
          const b = barrelAt(tris, g.at);
          const dw = Math.max(a.half[0], a.half[1]) * 2 * g.scale;
          m.deviceW = dw;
          m.barrelW = b ? Math.max(b.w, b.h) : null;
          m.ratio = b ? dw / Math.max(b.w, b.h) : null;
          m.offCentre = b ? Math.hypot(b.cx - g.at[0], b.cy - g.at[1]) : null;
          if (m.ratio > MUZZLE.wide) v.push('too big');
          if (m.ratio !== null && m.ratio < MUZZLE.narrow) v.push('too small');
          if (m.offCentre > MUZZLE.centre) v.push('off-centre');
        } else if (slot === 'underbarrel') {
          // Its top against the handguard's underside over it.
          const halfL = a.half[2] * g.scale;
          let gap = Infinity;
          let into = 0;
          for (let z = g.at[2] - halfL; z <= g.at[2] + halfL; z += 0.002) {
            const u = hm.under(0, z);
            if (u === Infinity) continue;
            gap = Math.min(gap, u - g.at[1]);
            into = Math.max(into, g.at[1] - u);
          }
          let hw = 0;
          for (let z = g.at[2] - 0.01; z <= g.at[2] + 0.01; z += 0.002) {
            let lo = 0;
            let hi = 0;
            while (hm.under(lo - CELL, z) < g.at[1] + 0.012 && lo > -0.05) lo -= CELL;
            while (hm.under(hi + CELL, z) < g.at[1] + 0.012 && hi < 0.05) hi += CELL;
            hw = Math.max(hw, hi - lo);
          }
          m.guardW = hw;
          m.deviceW = a.half[0] * 2 * g.scale;
          m.ratio = hw > 0 ? m.deviceW / hw : null;
          m.gap = gap;
          m.into = into;
          if (gap > LIMITS.touch) v.push('floating');
          if (m.ratio > 1.6) v.push('too big');
        } else if (slot === 'side') {
          m.deviceW = a.half[1] * 2 * g.scale;
          m.at = g.at;
        } else if (slot === 'magazine') {
          m.model = a.model ?? null;
        }
        rows.push({ ...m, verdict: v.length ? v : ['ok'] });
      }
    }
  }
  return rows;
}

const f3 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '-' : (v * 1000).toFixed(1));
const f2 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '-' : v.toFixed(2));

export function table(rows) {
  const L = [];
  L.push('| Gun | Attachment | Scale | Its width (mm) | Gun under it (mm) | Ratio | Off centre (mm) | Seated / gap (mm) | Into it (mm) | Over the bore (mm) | Verdict |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    if (r.slot === 'sight') L.push(`| ${r.name} | ${r.kind} | ${r.scale} | ${f3(r.bodyW)} | ${f3(r.topW)} | ${f2(r.ratio)} | ${f3(r.offCentre)} | ${Math.round(r.seated * 100)} % (${f3(r.touch)}) | ${f3(r.into)} | ${f3(r.overBore)} | ${r.verdict.join(', ')} |`);
    else if (r.slot === 'muzzle') L.push(`| ${r.name} | ${r.kind} | ${r.scale} | ${f3(r.deviceW)} | ${f3(r.barrelW)} (barrel) | ${f2(r.ratio)} | ${f3(r.offCentre)} | | | | ${r.verdict.join(', ')} |`);
    else if (r.slot === 'underbarrel') L.push(`| ${r.name} | ${r.kind} | ${r.scale} | ${f3(r.deviceW)} | ${f3(r.guardW)} (handguard) | ${f2(r.ratio)} | 0.0 | gap ${f3(r.gap)} | ${f3(r.into)} | | ${r.verdict.join(', ')} |`);
    else L.push(`| ${r.name} | ${r.kind} | ${r.scale} | ${f3(r.deviceW)} | | | | | | | ${r.verdict.join(', ')} |`);
  }
  return L.join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rows = await audit();
  const j = process.argv.indexOf('--json');
  if (j > 0) (await import('node:fs')).writeFileSync(process.argv[j + 1], JSON.stringify(rows, null, 1));
  console.log(table(rows));
  const bad = rows.filter((r) => r.verdict[0] !== 'ok');
  const by = {};
  for (const r of bad) for (const v of r.verdict) by[`${r.slot} ${v}`] = (by[`${r.slot} ${v}`] ?? 0) + 1;
  console.log(`\n${rows.length} pairs, ${bad.length} not ok:`, by);
}
